#!/usr/bin/env bash
set -Eeuo pipefail
tools_dir=$(cd "$(dirname "$0")" && pwd -P)
source "$tools_dir/release-web.sh"
box=$(mktemp -d);trap 'rm -rf "$box"' EXIT
root="$box/releases";unit_dir="$box/units";record="$box/receipt";target=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
pointer="$box/receipt.last"
runtime="$box/runtime";mkdir -p "$runtime"
ln -s "$tools_dir/web_release.py" "$runtime/web_release.py"
ln -s "$tools_dir/../../deploy/oracle/releases/breathing-widget.json" "$runtime/manifest.json"
mkdir -p "$unit_dir" "$record" "$root/old/apps/web" "$root/new/apps/web";touch "$root/old/package.json" "$root/old/apps/web/package.json" "$root/new/package.json" "$root/new/apps/web/package.json"
ln -s "$root/old" "$box/current";old="$box/current/apps/web";next="$root/new/apps/web";echo "$old" > "$record/previous";realpath "$old" > "$record/previous.real";echo "$old" > "$box/working"
prior='~galaxiora-scd2-d26556aa-HD5IVC0V.conf'
printf '[Service]\nWorkingDirectory=%s\n' "$old" > "$unit_dir/$prior"
mkdir -p "$root/new/tools";touch "$root/new/tools/next-launch.mjs"
sudo(){ [[ $1 == -n ]];shift;"$@"; };unit_dir_now(){ cat "$box/working"; }
web_property(){
 case "$1.$2" in
 Unit.DropInPaths) printf '{"type":"as","data":["%s/%s"]}\n' "$unit_dir" "$prior";;
 Service.ExecStartEx) printf '{"type":"a(sasasttttuii)","data":[["/usr/bin/node",["/usr/bin/node","%s/tools/next-launch.mjs","start"],[],0,0,0,0,0,0,0]]}\n' "$root/old";;
 *) return 1;; esac
}
systemctl(){
 case $1 in
 daemon-reload) local last;last=$(ls "$unit_dir"/*.conf |LC_ALL=C sort|tail -1);sed -n 's/^WorkingDirectory=//p' "$last" > "$box/working";;
 restart) [[ "$2" == "$web" ]] && echo "$2" >> "$box/restarts";;
 *) return 1;; esac
}
ready(){ return 0; };health(){ return 0; };match_baseline(){ return 0; }
[[ "$(web_root "$old")" == "$root/old" ]]
planned=$(select_drop)
node=$(pinned_node "$root/old")
switch_args=("$old" "$next" "$planned" "$root/old" "$root/new" "$node")
touch "$unit_dir/~~new settings.conf"
if (activate "${switch_args[@]}");then exit 4;fi
[[ ! -e "$pointer" && ! -e "$box/restarts" ]]
rm -- "$unit_dir/~~new settings.conf"
activate "${switch_args[@]}";[[ "$(unit_dir_now "$web")" == "$next" ]];drop=$(<"$record/drop")
grep -Fxq "ExecStart=/usr/bin/node $root/new/tools/next-launch.mjs start" "$drop"
echo "$root/later" > "$box/working";if restore;then exit 2;fi;[[ -f "$drop" ]];echo "$next" > "$box/working"
echo '# different owner' >> "$drop";if restore;then exit 3;fi;cp "$record/override.conf" "$drop"
restore;[[ "$(unit_dir_now "$web")" == "$old" && ! -e "$drop" && -f "$unit_dir/$prior" && $(wc -l < "$box/restarts") == 2 ]];echo 'PASS guarded switch and rollback, symlink, prior override, concurrent release'

# Reuse the GA62 direct launcher with separate private configuration, not a root .env.
mkdir -p "$root/new/node_modules/next/dist/bin";touch "$root/new/node_modules/next/dist/bin/next"
direct_root='/opt/galaxiora/releases/academy-level-iii-AbCd1234'
direct_env="$direct_root/.ga62-config/web.env"
direct_next="$root/new"
# Activation mock uses an exact validated command from pinned-node.
pinned_node(){ printf 'direct:/usr/bin/env NODE_ENV=production WEB_PORT=3000 INTERNAL_API_ORIGIN=http://127.0.0.1:4000 NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED=1 /usr/bin/node --env-file=%s %s/node_modules/next/dist/bin/next start %s/apps/web -H 127.0.0.1 -p 3000\n' "$direct_env" "$root/old" "$root/old"; }
node=$(pinned_node "$root/old");planned=$(select_drop)
activate "$old" "$next" "$planned" "$root/old" "$direct_next" "$node"
drop=$(<"$record/drop")
grep -Fxq "ExecStart=/usr/bin/env NODE_ENV=production WEB_PORT=3000 INTERNAL_API_ORIGIN=http://127.0.0.1:4000 NEXT_PUBLIC_ACADEMY_CATALOG_ENABLED=1 /usr/bin/node --env-file=$direct_env $direct_next/node_modules/next/dist/bin/next start $direct_next/apps/web -H 127.0.0.1 -p 3000" "$drop"
restore;[[ "$(unit_dir_now "$web")" == "$old" && ! -e "$drop" && $(wc -l < "$box/restarts") == 4 ]]
echo 'PASS direct GA62 web-only switch and rollback; original env path retained'

# GSR1 checks that a service is never silently restarted behind an unchanged directory.
printf '%032d' 1 > "$box/web-id";printf '%032d' 2 > "$box/api-id"
systemctl(){
 case "$1" in
  show) if [[ "$2" == "$web" ]];then cat "$box/web-id";else cat "$box/api-id";fi;;
  is-active) return 0;;
  *) return 1;;
 esac
}
curl(){ [[ ! -f "$box/proxy-failure" ]]; }
sleep(){ :; }
wid=$(invocation "$web");aid=$(invocation "$api")
stable_window "$wid" "$aid"
touch "$box/proxy-failure";if stable_window "$wid" "$aid";then exit 8;fi
rm "$box/proxy-failure"
printf '%032d' 3 > "$box/api-id";if stable_window "$wid" "$aid";then exit 9;fi
printf '%s' "$aid" > "$box/api-id"
printf '%032d' 4 > "$box/web-id";if stable_window "$wid" "$aid";then exit 10;fi
echo 'PASS GSR1 rejects proxy failure, API restart and web restart loop'
