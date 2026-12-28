#!/usr/bin/env bash
# GA9. Owner package contains reviewed files from the merge, no checkout on production.
set -Eeuo pipefail
umask 077
runtime=$(cd "$(dirname "$0")" && pwd -P)
source "$runtime/release-web.sh"
source "$runtime/editorial-pair.sh"
release=academy-ga9
target=$(<"$runtime/commit")
mode=$1
access=$2
pointer="$backups/$release-$target.last"
beat=''
started=0
edge_started=0
failed=0
ga(){ python3 -I "$runtime/guard.py" "$@"; }
edge(){ python3 -I "$runtime/edge.py" "$@"; }
db(){ pair_live_env "$api" | python3 -I "$runtime/data_guard.py" "$1" "$record"; }
# Same manifest, drop ordering and smoke probes as the versioned web runner.
run_check(){
 case "$1" in
  api-overlay) ga apply api "$3";;
  overlay) ga apply web "$3";;
  *) python3 -I "$runtime/web_release.py" "$1" "$runtime/manifest.json" "${@:2}";;
 esac
}
phase(){ stage=$1;echo "STAGE $stage"; }
stable(){
 [[ "$(unit_dir_now "$web")" == "$current" && "$(unit_dir_now "$api")" == "$api_dir" ]] || fail 'Service moved during release'
 [[ "$(invocation "$web")" == "$old_web_id" && "$(invocation "$api")" == "$old_api_id" ]] || fail 'Service restarted during release'
}
# The web unit requires the API unit, so systemd restarts the web together with the API.
# Accept that one restart only: same folder, files and settings, started after the new API. Anything else stops the release.
web_after_api(){
 local id deps web_start api_start
 ready "$local_web" || fail 'Web did not return after the API switch'
 [[ "$(unit_dir_now "$web")" == "$current" ]] || fail 'Web moved during API activation'
 id=$(invocation "$web") || fail 'Web inactive after API activation'
 if [[ "$id" != "$old_web_id" ]];then
  deps=" $(systemctl show "$web" -p Requires -p BindsTo -p PartOf --value | tr '\n' ' ') "
  [[ "$deps" == *" $api "* ]] || fail 'Web restarted during API activation for another reason'
  web_start=$(systemctl show "$web" -p ExecMainStartTimestampMonotonic --value)
  api_start=$(systemctl show "$api" -p ExecMainStartTimestampMonotonic --value)
  [[ "$web_start" =~ ^[0-9]+$ && "$api_start" =~ ^[0-9]+$ ]] && ((web_start>=api_start)) || fail 'Web restarted before the new API'
  echo 'PASS WEB_RESTARTED_WITH_API as its unit requires'
 fi
 ga pre web "$old"
 pair_live_env "$web" | ga unchanged web "$record"
}
owned(){
 [[ "$record" == "$backups"/ga9-???????? && -d "$record" && -O "$record" && ! -L "$record" ]] || return 1
 [[ "$(<"$record/target")" == "$target" && "$(unit_dir_now "$web")" == "$(<"$record/next")" && "$(unit_dir_now "$api")" == "$(<"$record/api-next")" ]] || return 1
 sudo -n cmp -s "$record/override.conf" "$(<"$record/drop")" && pair_rollback_guard && sudo -n cmp -s "$record/api-override.conf" "$(<"$record/api-drop")" && edge owns "$record"
}
revert(){
 local result=0
 echo 'STAGE GUARDED_ROLLBACK'
 if ((pair_switching));then pair_restore || result=1;fi
 if ((switching));then restore || result=1;fi
 if ((edge_started)) && [[ -e "$record/edge-touched" ]];then edge restore "$record" || result=1;fi
 if ((result==0));then
  ready "$local_web" && health "$public" && match_baseline "$public" || result=1
  if [[ -s "$record/progress.json" ]];then db after-rollback || result=1;fi
 fi
 if ((result==0));then touch "$record/rolled-back";echo 'PASS PREVIOUS_SERVICES_AND_HTTPS_RESTORED';else echo "STOP ROLLBACK_REQUIRES_REVIEW $record";return 1;fi
}
endga(){
 local rc=$?;trap - EXIT;trap '' INT TERM HUP
 stop_preview
 if [[ -n "$beat" ]];then kill "$beat" 2>/dev/null || true;fi
 if ((rc!=0));then
  echo "STOP stage=$stage code=$rc receipt=$record"
  if ((started));then revert || echo "STOP inspect $record";else echo 'NO_SWITCH_BY_THIS_RUN';fi
  if [[ -n "$record" && -f "$record/previous" ]];then echo "Previous Web: $(<"$record/previous")";fi
  echo "Current Web: $(unit_dir_now "$web")";echo "Current API: $(unit_dir_now "$api")"
 fi
 exit "$rc"
}
preview(){
 stage=preview
 python3 -I -c 'import socket; s=socket.socket();s.bind(("127.0.0.1",3114));s.close()'
 # Feed exactly the live web environment plus two approved media settings on fd 8.
 exec 8< <(pair_live_env "$web" | ga stream web "$record")
 GX_RELEASE_LIVE_ENV=1 python3 -I "$runtime/web_release.py" news4-preview "$runtime/manifest.json" "$next" <&8 > "$record/preview.log" 2>&1 & preview_pid=$!
 exec 8<&-
 ready "$preview_url" && kill -0 "$preview_pid" || fail "Candidate failed to start, see preview.log"
 run_check smoke "$preview_url" "$next"
 match_baseline "$preview_url" || fail 'Non-Academy preview changed'
 ga smoke "$preview_url"
 kill -0 "$preview_pid" || fail 'Preview exited'
 stop_preview
}
post(){
 local runningweb runningapi wanted_api wanted_web
 runningweb=$(web_root "$(unit_dir_now "$web")")
 runningapi=$(realpath -e "$(unit_dir_now "$api")");runningapi=${runningapi%/apps/api}
 wanted_api=$(invocation "$api");wanted_web=$(invocation "$web")
 ga verify web "$runningweb";ga verify api "$runningapi"
 pair_live_env "$api" | ga live api "$record" "$runningapi"
 pair_live_env "$web" | ga live web "$record" "$runningweb"
 for site in "$local_web" "$public";do
  run_check smoke "$site" "$runningweb";ga smoke "$site";ga privacy "$site"
  health "$site";match_baseline "$site" || fail 'Unrelated route changed'
 done
 edge verify "$record"
 stable_window "$wanted_web" "$wanted_api" || fail 'Services are not stable'
 db after
 owned || fail 'Lost release ownership'
 echo "ACCESS=$(<"$record/access")"
}
trap endga EXIT
trap 'exit 130' INT TERM HUP
[[ "$target" =~ ^[a-f0-9]{40}$ && "$mode" =~ ^(Deploy|Verify|Rollback)$ && "$access" =~ ^(preview|students)$ ]] || fail 'Arguments'
[[ "$(id -un)" == ubuntu && "$(uname -m)" == aarch64 && "$HOME" == /home/ubuntu ]] || fail 'Expected Oracle ARM64'
mkdir -p -m0700 "$backups";exec 9>"/tmp/galaxiora-growth-oracle-$(id -u).lock"
flock -n 9 || fail 'Another release is running'
progress & beat=$!
phase ORACLE_SELFTEST
python3 -I "$runtime/test_guard.py"
for c in curl caddy flock pg_dump pg_restore psql /usr/bin/node npm python3 sudo ss busctl tar;do command -v "$c" >/dev/null || fail "Missing $c";done
sudo -n true
for svc in "$web" "$api" caddy.service postgresql.service;do systemctl is-active --quiet "$svc" || fail "Inactive $svc";done
current=$(unit_dir_now "$web");old=$(web_root "$current");real=$(realpath -e "$current");suffix=${real#"$old"}
api_dir=$(unit_dir_now "$api");oldapi=$(realpath -e "$api_dir");oldapi=${oldapi%/apps/api}
[[ "$oldapi" == "$root/"* && -d "$oldapi/apps/api/src" && "$old" != "$root" ]] || fail 'Unknown services'
echo "Web=$old API=$oldapi"
if [[ -s "$pointer" ]];then
 record=$(<"$pointer")
 [[ "$record" =~ ^/home/ubuntu/\.galaxiora-release-backups/ga9-[A-Za-z0-9]{8}$ && -O "$record" && ! -L "$record" ]] || fail 'Unexpected receipt'
 if [[ ! -e "$record/rolled-back" ]];then
  echo "RECEIPT=$record";owned || fail 'Another release is active, nothing overwritten'
  if [[ "$mode" == Rollback ]];then
   db ready
   pair_switching=1;switching=1;edge_started=1
   revert || fail 'Check manual rollback'
   echo "PASS GA9_ROLLBACK_VERIFIED $target";exit 0
  fi
  if [[ "$mode" == Deploy && "$access" != "$(<"$record/access")" ]];then fail 'Already deployed with a different access mode';fi
  post
  echo "PASS GA9_PRODUCTION_VERIFIED $target";exit 0
 fi
fi
[[ "$mode" == Deploy ]] || fail 'No active GA9 release'
record=$(mktemp -d "$backups/ga9-XXXXXXXX")
echo "RECEIPT=$record"
printf '%s\n' "$target" > "$record/target"
printf '%s\n' "$current" > "$record/previous"
printf '%s\n' "$real" > "$record/previous.real"
phase ACTIVE_SITE_BEFORE_RELEASE
old_api_id=$(invocation "$api");old_web_id=$(invocation "$web")
stable_window "$old_web_id" "$old_api_id" || fail 'Baseline unstable'
[[ "$(systemctl show "$web" -p User --value)" == "$(id -un)" ]] || fail 'Web user mismatch'
planned_node=$(pinned_node "$old");[[ "$planned_node" == news4:/usr/bin/node ]] || fail 'Unsupported Web launcher'
planned_drop=$(select_drop)
pair_property Service ExecStartEx | python3 -I "$runtime/editorial_pair.py" launcher "$oldapi" >/dev/null
health http://127.0.0.1:4000
run_check baseline "$public" > "$record/baseline.json";match_baseline "$local_web" || fail 'Public and active site differ'
ga pre api "$oldapi";ga pre web "$old"
db check
edge plan "$record"
phase CAPACITY_AND_FILES
free=$(df -Pk "$root"|awk 'END{print $4}')
estimate=600000
for tree in "$old" "$oldapi";do
 chunk=$(sudo -n du -sk --exclude=.git --exclude=node_modules --exclude=.next "$tree" |awk '{print $1}')
 mods=$(du -sk "$(realpath -e "$tree/node_modules")"|awk '{print $1}')
 estimate=$((estimate+chunk+mods))
done
built=$(du -sk "$(realpath -e "$old/apps/web/.next")"|awk '{print $1}')
((free>estimate+built)) || fail "Disk available ${free}KiB, need more than $((estimate+built))KiB. Nothing removed."
ga assets "$record" "$access"
pair_live_env "$web" | ga capture web "$record"
pair_live_env "$api" | ga capture api "$record"
phase ISOLATED_API_BUILD
pair_prepare "$api_dir"
anext=$(<"$record/api-next");anext=${anext%/apps/api}
printf 'EnvironmentFile=%s/api.academy.env\n' "$record" >> "$record/api-override.conf"
ga verify api "$anext"
pair_live_env "$api" | ga candidate api "$record" "$anext" "$oldapi"
phase ISOLATED_WEB_BUILD
next=$(sudo -n mktemp -d "$root/web-ga9-XXXXXXXX");sudo -n chown "$(id -u):$(id -g)" "$next";chmod --reference="$old" "$next"
stage_workspace "$old" "$next" "$planned_node"
run_check overlay "$target" "$next"
pair_live_env "$web" | ga candidate web "$record" "$next"
ga seal "$next" "$record"
(cd "$next";pair_live_env "$web" | ga stream web "$record" | GX_RELEASE_LIVE_ENV=1 python3 -I "$runtime/web_release.py" news4-build "$runtime/manifest.json" "$next") > "$record/build.log" 2>&1 || fail 'Web build failed, see private build.log'
ga unseal "$next" "$record";ga verify web "$next"
preview
phase BACKUP_AND_FINAL_GATE
stable
db backup
stable
ga pre api "$oldapi";ga pre web "$old"
pair_live_env "$web" | ga unchanged web "$record"
pair_live_env "$api" | ga unchanged api "$record"
if sudo -n test -f "$old/.env";then
 sudo -n cmp -s "$old/.env" "$next/.env" || fail 'Web configuration changed'
 if sudo -n test -L "$old/.env";then ln -s "$(sudo -n realpath -e "$old/.env")" "$next/.env.link";mv -Tf "$next/.env.link" "$next/.env";fi
fi
phase ADD_PUBLIC_LEVEL_I_MEDIA
edge install "$runtime/public-media"
db ready
started=1;edge_started=1
edge publish "$record"
stable
phase SWITCH_API
db ready
pair_activate
pair_live_env "$api" | ga live api "$record" "$anext"
ga privacy http://127.0.0.1:4000
phase SWITCH_WEB
web_after_api
activate "$current" "$next$suffix" "$planned_drop" "$old" "$next" "$planned_node"
phase VERIFY_SERVICES_HTTPS_AND_PROGRESS
ready "$local_web" || fail 'Web startup'
post
touch "$record/complete"
started=0;switching=0;pair_switching=0;edge_started=0
echo "PASS GA9_PRODUCTION_VERIFIED $target"
