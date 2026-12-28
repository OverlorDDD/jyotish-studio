#!/usr/bin/env bash
# Frees disk space taken by old release copies. Removes only what can be rebuilt: node_modules and .next.
# Never touches databases, receipts, configuration, Academy files, or a folder that anything on the server uses.
# Usage: clean-releases.sh plan|apply
set -uo pipefail
R=${RR:-/opt/galaxiora/releases}
mode=${1:-plan}
say(){ echo "$(date +%H:%M:%S) $*"; }
stop(){ echo "STOP: $*"; exit 1; }
[[ "$mode" == plan || "$mode" == apply ]] || stop 'unknown mode'
say "Connected. Load: $(cut -d' ' -f1-3 /proc/loadavg)"
df -h --output=size,used,avail,pcent "$R" || stop 'no releases folder'
lock="/tmp/galaxiora-growth-oracle-$(id -u).lock"
exec 9>"$lock"
flock -w 5 9 || { sudo -n timeout 10 fuser -v "$lock" </dev/null 2>&1; stop 'another release or cleanup is still running (listed above)'; }
keep=''
# Each probe has a time limit. An unfinished probe means unknown usage, so nothing may be removed.
probe(){
 local label=$1 out status; shift; say "Check: $label"
 # Only folder names leave the pipe: environments and command lines are never printed or stored.
 out=$(set -o pipefail; timeout -k 5 120 "$@" </dev/null 2>/dev/null 9>&- | { grep -oE "$R/[A-Za-z0-9._-]+" || true; } | sort -u); status=$?
 ((status!=124 && status!=137)) || stop "check timed out: $label"
 keep+=$'\n'"$out"
}
folder(){
 local p; p=$(systemctl show "$1" -p WorkingDirectory --value) && p=$(realpath -e -- "$p") || return 1
 [[ "$p" == "$R"/* ]] || return 1; p=${p#"$R/"}; echo "$R/${p%%/*}"
}
web=$(folder galaxiora-web.service) && api=$(folder galaxiora-api.service) || stop 'active site folders not found'
fields='-p WorkingDirectory -p ExecStart -p ExecStartPre -p EnvironmentFiles'
probe 'loaded services' bash -c "systemctl list-units --all --plain --no-legend --type=service | awk '{print \$1}' | xargs -r systemctl show $fields"
probe 'installed services' bash -c "systemctl list-unit-files --no-legend --type=service | awk '\$1!~/@\\./{print \$1}' | xargs -r systemctl show $fields"
probe 'running programs' sudo -n sh -c 'for p in /proc/[0-9]*; do readlink $p/cwd $p/exe; tr "\0" "\n" <$p/cmdline; tr "\0" "\n" <$p/environ; done; true'
probe 'loaded libraries' sudo -n sh -c 'cat /proc/[0-9]*/maps; true'
probe 'Caddy and schedules' sudo -n sh -c 'cat /etc/caddy/* /etc/cron*/* /etc/crontab /var/spool/cron/crontabs/*; true'
probe 'links outside releases' sudo -n find /opt/galaxiora /home/ubuntu -maxdepth 3 -path "$R" -prune -o -type l -printf '%l\n'
# A copy whose node_modules is a link needs the folder it points to.
probe 'links between copies' sudo -n bash -c "find '$R' -mindepth 2 -maxdepth 2 -type l -printf '%h %l\n' | awk '{h=\$1; l=\$2; if(index(l,h\"/\")!=1) print l}'"
probe 'latest copies for rollback' bash -c "ls -1dt '$R'/web-*/ | head -4; ls -1dt '$R'/api-*/ | head -2"
keep=$(sort -u <<< "$keep" | sed '/^$/d')
for d in "$web" "$api"; do grep -qxF -- "$d" <<< "$keep" || stop "active folder is not protected: $d"; done
say 'Looking for old libraries and builds'
found=$(sudo -n timeout 180 find "$R" -mindepth 2 -maxdepth 4 -xdev -type d \( -name node_modules -o -name .next \) -prune -print </dev/null) || stop 'could not list old copies'
list=(); names=''
while IFS= read -r p; do
 [[ "$p" =~ ^"$R"/([A-Za-z0-9._-]+)/(apps/(web|api)/)?(node_modules|\.next)$ ]] || continue
 name=${BASH_REMATCH[1]}
 grep -qxF -- "$R/$name" <<< "$keep" && continue
 list+=("$p"); names+="$name"$'\n'
done <<< "$found"
echo '--- PROTECTED, not touched:'
while IFS= read -r k; do [[ -d "$k" ]] && echo "${k##*/}"; done <<< "$keep"
echo '--- OLD, libraries and builds can be removed:'
printf '%s' "$names" | sort -u
echo "--- old copies: $(printf '%s' "$names" | sort -u | wc -l), folders to remove: ${#list[@]}"
if [[ "$mode" == plan ]]; then echo 'PLAN READY, nothing was removed'; exit 0; fi
i=0
for p in ${list[@]+"${list[@]}"}; do
 i=$((i+1)); say "$i/${#list[@]} $(basename "${p#"$R/"}") of $(cut -d/ -f1 <<< "${p#"$R/"}")"
 sudo -n rm -rf --one-file-system -- "$p" </dev/null || stop "could not remove $p"
done
df -h --output=size,used,avail,pcent "$R"
for u in galaxiora-web.service galaxiora-api.service; do systemctl is-active --quiet "$u" || stop "service is not active: $u"; done
curl -fsS --max-time 30 -o /dev/null https://galaxiora.com/uk/panchanga && curl -fsS --max-time 30 -o /dev/null https://galaxiora.com/api/health || stop 'the site did not answer'
echo 'PASS CLEANUP, site works'
