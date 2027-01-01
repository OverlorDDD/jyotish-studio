#!/usr/bin/env bash
# Noninteractive Oracle worker for Release-Web.ps1, also sourced by isolated regression tests.
set -Eeuo pipefail
umask 077
root=/opt/galaxiora/releases
web=galaxiora-web.service
api=galaxiora-api.service
unit_dir=/etc/systemd/system/galaxiora-web.service.d
backups="$HOME/.galaxiora-release-backups"
public=https://galaxiora.com
local_web=http://127.0.0.1:3000
preview_url=http://127.0.0.1:3114
record='' preview_pid='' switching=0 stage=preflight pair_switching=0 pair_enabled=0 live_web=0
fail(){ echo "FAIL $stage: $*" >&2; exit 1; }
# Web-only profiles that reuse the listener's environment and require stable service invocations.
web_guarded(){ [[ "$release" == gsr1-recovery || "$release" == iq1-index-quality || "$release" == horoscope-v4 || "$release" == start-passport || "$release" == account-birth || "$release" == horoscopes-full || "$release" == horoscopes-next || "$release" == own-news || "$release" == auto-news || "$release" == news-full || "$release" == news-front || "$release" == visitor-stats || "$release" == first-screen || "$release" == result-first || "$release" == your-day || "$release" == page-bottom || "$release" == index-focus || "$release" == panchanga-day || "$release" == varga-guide || "$release" == my-universe || "$release" == share-cards || "$release" == horoscope-cards || "$release" == brand-home ]]; }
# Profiles that also switch the API service: reviewed API files, own receipt, guarded rollback of both.
paired(){ [[ "$release" == ed2-editorial || "$release" == reading-texts || "$release" == business-flow || "$release" == site-cleanup || "$release" == natal-book || "$release" == site-book || "$release" == d60-chapter || "$release" == article-reads || "$release" == blog-authors || "$release" == news-desk ]]; }
# Of these, the ones that add tables first. Everyone else never touches the database.
with_database(){ [[ "$release" == business-flow || "$release" == news-desk ]]; }
unit_dir_now(){ systemctl show "$1" -p WorkingDirectory --value; }
web_root(){
 local path; path=$(realpath -e -- "$1") || return 1
 [[ "$path" == "$root/"* ]] || return 1
 path=${path%/apps/web}
 [[ -f "$path/package.json" && -f "$path/apps/web/package.json" ]] || return 1
 printf '%s\n' "$path"
}
ready(){
 local url=$1 i
 for i in $(seq 1 45); do
  if curl -fsS -o /dev/null --max-time 4 "$url/en/yoga" 2>/dev/null; then return 0; fi
  sleep 1
 done
 return 1
}
health(){ curl -fsS --max-time 15 "$1/api/health" | python3 -I -c 'import json,sys; d=json.load(sys.stdin);sys.exit(0 if d.get("status")=="ok" and d.get("database")=="connected" else 1)'; }
run_check(){ python3 -I "$runtime/web_release.py" "$1" "$runtime/manifest.json" "${@:2}"; }
web_property(){
 busctl --system --json=short get-property org.freedesktop.systemd1 \
  /org/freedesktop/systemd1/unit/galaxiora_2dweb_2eservice "org.freedesktop.systemd1.$1" "$2"
}
drop_paths(){
 web_property Unit DropInPaths || return 1
 printf '\0'
 if sudo -n test -d "$unit_dir";then
  sudo -n find "$unit_dir" -maxdepth 1 -name '*.conf' -printf '%f\0' || return 1
 fi
}
select_drop(){
 local path="$unit_dir" limit
 [[ -d "$path" ]] || path=$(dirname -- "$path")
 limit=$(getconf NAME_MAX "$path") || return 1
 drop_paths | run_check drop-name "$target" "$limit"
}
pinned_node(){ web_property Service ExecStartEx | run_check pinned-node "$1"; }
stop_preview(){
 if [[ -n "$preview_pid" ]]; then kill "$preview_pid" 2>/dev/null || true;wait "$preview_pid" 2>/dev/null || true;preview_pid='';fi
}
match_baseline(){ run_check baseline "$1" > "$record/baseline.check" && cmp -s "$record/baseline.json" "$record/baseline.check"; }
restore(){
 local previous next drop actual
 previous=$(<"$record/previous");next=$(<"$record/next");drop=$(<"$record/drop");actual=$(unit_dir_now "$web")
 [[ "$(dirname -- "$drop")" == "$unit_dir" && "$(basename -- "$drop")" == *"-web-${target:0:12}.conf" ]] || return 1
 [[ "$(realpath -e -- "$previous")" == "$(<"$record/previous.real")" ]] && web_root "$previous" >/dev/null || return 1
 [[ "$actual" == "$next" || "$actual" == "$previous" ]] || return 1
 if sudo -n test -e "$drop"; then
  sudo -n cmp -s "$drop" "$record/override.conf" || return 1
  sudo -n rm -- "$drop" || return 1
 fi
 sudo -n systemctl daemon-reload || return 1
 [[ "$(unit_dir_now "$web")" == "$previous" ]] || return 1
 if [[ -f "$record/touched" ]]; then sudo -n systemctl restart "$web" || return 1; fi
 ready "$local_web" && health "$public" && match_baseline "$public" || return 1
 echo "PASS ORACLE_WEB_ROLLBACK $previous"
}
finish(){
 local status=$?;trap - EXIT INT TERM;stop_preview
 if [[ -n "$record" ]];then rm -f "$record/web-preview.env";fi
 if ((status!=0));then
  echo "FAIL stage=$stage release=$release target=$target record=${record:-none}" >&2
  if ((pair_switching));then pair_restore || echo "FAIL API rollback requires inspection: $record" >&2;fi
  if ((switching));then restore || echo "FAIL rollback requires inspection: $record" >&2;fi
 fi
 exit "$status"
}
activate(){
 local previous=$1 next=$2 planned=$3 previous_root=$4 next_root=$5 planned_node=$6 name node drop tmp
 [[ "$(unit_dir_now "$web")" == "$previous" && "$(realpath -e -- "$previous")" == "$(<"$record/previous.real")" ]] || fail 'Active web release moved during preflight'
 name=$(select_drop) || fail 'Could not read or order effective systemd web drop-ins'
 [[ "$name" == "$planned" ]] || fail 'Systemd web drop-in priority changed during build'
 node=$(pinned_node "$previous_root") || fail 'Could not verify the current web launcher'
 [[ "$node" == "$planned_node" ]] || fail 'Web launcher changed during build'
 sudo -n test -d "$unit_dir" || sudo -n mkdir -p "$unit_dir"
 drop="$unit_dir/$name"
 printf '%s\n' "$drop" > "$record/drop";printf '%s\n' "$next" > "$record/next"
 printf '[Service]\nWorkingDirectory=%s\n' "$next" > "$record/override.conf"
 if [[ "$node" == direct:* ]];then
  local direct=${node#direct:}
  direct=${direct//"$previous_root/node_modules/next/dist/bin/next"/"$next_root/node_modules/next/dist/bin/next"}
  direct=${direct//"$previous_root/apps/web"/"$next_root/apps/web"}
  [[ -f "$next_root/node_modules/next/dist/bin/next" ]] || fail 'Candidate Next launcher missing'
  printf 'ExecStart=\nExecStart=%s\n' "$direct" >> "$record/override.conf"
 elif [[ "$node" == news4:/usr/bin/node ]];then
  [[ -f "$next_root/.news4-service-launch.py" ]] || fail 'Candidate NEWS4 launcher missing'
  printf 'ExecStart=\nExecStart=/usr/bin/python3 %s/.news4-service-launch.py web %s /usr/bin/node\n' "$next_root" "$next_root" >> "$record/override.conf"
 elif [[ -n "$node" ]];then
  [[ -f "$next_root/tools/next-launch.mjs" ]] || fail 'Candidate web launcher missing'
  printf 'ExecStart=\nExecStart=%s %s/tools/next-launch.mjs start\n' "$node" "$next_root" >> "$record/override.conf"
 fi
 tmp=$(sudo -n mktemp "$unit_dir/.web-release-XXXXXXXX");sudo -n install -m0644 "$record/override.conf" "$tmp"
 # Hard-link without replacing another release's file. From here a failure triggers guarded rollback.
 sudo -n ln "$tmp" "$drop" || { sudo -n rm -- "$tmp";fail 'Override already owned by another release'; }
 switching=1;touch "$record/touched";sudo -n rm -- "$tmp"
 printf '%s\n' "$record" > "$record/last";mv -f "$record/last" "$pointer"
 sudo -n systemctl daemon-reload
 [[ "$(unit_dir_now "$web")" == "$next" ]] || fail 'New working directory did not take effect'
 sudo -n systemctl restart "$web"
}
stage_workspace(){
 local old=$1 new=$2 direct=${3:-}
 sudo -n tar -C "$old" --exclude='./.git' --exclude='./.env' --exclude='./.ga62-config' --exclude='./.ga53-config' --exclude='./node_modules' --exclude='.next' --exclude='./apps/api/dist' --exclude='./test-results' --exclude='./qa-artifacts' -cf - . | tar -C "$new" --no-same-owner -xf -
 cp -a --reflink=auto "$(realpath -e -- "$old/node_modules")" "$new/node_modules"
 if [[ "$direct" != direct:* ]];then
  if sudo -n test -f "$old/.env";then sudo -n cat -- "$old/.env" > "$new/.env";chmod 600 "$new/.env";
  elif [[ "$direct" != news4:* ]];then fail 'Active dotenv missing';fi
 fi
}
# One line a minute, so a long build does not look frozen and the SSH channel stays active.
# It must not hold the release lock or keep the channel open after the worker ends.
progress(){
 exec 9>&-;local n=0
 while sleep 60 >/dev/null 2>&1 && kill -0 "$$" 2>/dev/null;do n=$((n+1));echo "Oracle: still working, $n min";done
}
# Check a systemd invocation, not just a directory that survives a crash loop.
invocation(){
 local id
 id=$(systemctl show "$1" -p InvocationID --value) || return 1
 [[ "$id" =~ ^[0-9a-f]{32}$ && "$id" != 00000000000000000000000000000000 ]] || return 1
 systemctl is-active --quiet "$1" || return 1
 printf '%s' "$id"
}
stable_window(){
 local expected_web=$1 expected_api=$2 i
 for i in 1 2 3;do
  [[ "$(invocation "$api")" == "$expected_api" && "$(invocation "$web")" == "$expected_web" ]] || return 1
  curl -fsS --max-time 8 -o /dev/null "$local_web/uk/astrology/jyotish" || return 1
  curl -fsS --max-time 8 --resolve galaxiora.com:443:127.0.0.1 -o /dev/null "$public/en/panchanga" || return 1
  if [[ "$i" != 3 ]];then sleep 2;fi
 done
 health "$public" && [[ "$(invocation "$api")" == "$expected_api" && "$(invocation "$web")" == "$expected_web" ]]
}
release_main(){
 local mode=${1:?operation} target=${2:?commit} release=${3:?name} current real old next suffix api_dir pointer free needed modules_size build_size planned_drop planned_node
 # The trap and rollback read these two values even after the main function exits.
 declare -g target="$target" release="$release"
 [[ "$target" =~ ^[a-f0-9]{40}$ && "$release" =~ ^[a-z0-9][a-z0-9-]{0,60}$ ]] || fail 'Invalid pinned revision or profile'
 runtime=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P);pointer="$backups/web-$release-$target.last"
 if paired;then
  [[ -f "$runtime/editorial-pair.sh" && -f "$runtime/editorial_pair.py" ]] || fail 'Missing reviewed pair worker'
  source "$runtime/editorial-pair.sh";pair_enabled=1;live_web=1
  if with_database;then
   [[ -f "$runtime/business-pair.sh" && -f "$runtime/db_migrate.py" ]] || fail 'Missing reviewed database worker'
   source "$runtime/business-pair.sh"
  fi
 elif web_guarded;then
  # Reuse the web listener's environment. Never enable API preparation or activation.
  source "$runtime/editorial-pair.sh";live_web=1
 fi
 trap finish EXIT;trap 'exit 130' INT TERM
 echo 'Oracle: checking the running site before any change'
 mkdir -p -m0700 "$backups";exec 9>"/tmp/galaxiora-growth-oracle-$(id -u).lock";flock -n 9 || fail 'Another Oracle release is running'
 current=$(unit_dir_now "$web");old=$(web_root "$current") || fail "Unrecognized web workspace: $current"
 real=$(realpath -e -- "$current");suffix=${real#"$old"};api_dir=$(unit_dir_now "$api")
 if [[ -f "$pointer" ]];then record=$(<"$pointer");[[ "$record" == "$backups/"* && "$(realpath -e -- "$record")" == "$record" ]] || fail 'Invalid release receipt';fi
 if [[ "$mode" == rollback ]];then
  [[ -n "$record" && "$current" == "$(<"$record/next")" ]] || fail 'A different release is active; leaving it in place'
  if ((pair_enabled));then
   local wd;wd=$(<"$record/drop");sudo -n cmp -s "$wd" "$record/override.conf" || fail 'Web override no longer owned by this receipt'
   pair_rollback_guard || fail 'API release is no longer owned by this receipt';pair_restore || fail 'API rollback failed'
  fi
  restore || fail 'Rollback ownership or postcheck failed';return
 fi
 [[ "$mode" == deploy || "$mode" == verify ]] || fail 'Unknown operation'
 health http://127.0.0.1:4000 && health "$public" || fail 'API or database health check failed'
 if [[ "$mode" == verify || ( -n "$record" && -f "$record/next" && "$current" == "$(<"$record/next")" ) ]];then
  run_check smoke "$local_web" "$old";run_check smoke "$public" "$old";if ((pair_enabled));then pair_verify "$local_web";pair_verify "$public";fi;echo "PASS ORACLE_WEB_FEATURE_VERIFIED $release $target Active=$current";return
 fi
 for unit in "$web" "$api" caddy.service postgresql.service;do systemctl is-active --quiet "$unit" || fail "Inactive $unit";done
 planned_drop=$(select_drop) || fail 'Could not read or order effective systemd web drop-ins'
 planned_node=$(pinned_node "$old") || fail 'Could not verify the current web launcher'
 local envfile envhash prior_web prior_api started_web
 if web_guarded;then
  [[ "$planned_node" == news4:/usr/bin/node ]] || fail 'This profile requires the reviewed ED2 web launcher'
  prior_web=$(invocation "$web") || fail 'Web invocation unavailable'
  prior_api=$(invocation "$api") || fail 'API invocation unavailable'
  stable_window "$prior_web" "$prior_api" || fail 'Unstable baseline, services untouched'
 fi
 if [[ "$planned_node" == direct:* ]];then
  [[ "$planned_node" =~ --env-file=([^[:space:]]+) ]] || fail 'Missing direct web configuration'
  envfile=${BASH_REMATCH[1]}
  [[ -r "$envfile" && ! -L "$envfile" && "$(stat -c %a "$envfile")" == 600 ]] || fail 'Direct web configuration unreadable or unsafe'
  envhash=$(sha256sum "$envfile")
 elif [[ "$planned_node" != news4:* ]];then
  sudo -n test -r "$old/.env" || fail "Active configuration unreadable: $old/.env"
 fi
 [[ -d "$old/node_modules" && -s "$old/apps/web/.next/BUILD_ID" ]] || fail 'Active build or dependencies missing'
 record=$(mktemp -d "$backups/web-${release}-XXXXXXXX");mkdir "$record/runtime"
 cp "$runtime/release-web.sh" "$runtime/web_release.py" "$runtime/manifest.json" "$record/runtime/"
 if ((live_web));then cp "$runtime/editorial-pair.sh" "$record/runtime/";fi
 if ((pair_enabled));then cp "$runtime/editorial_pair.py" "$record/runtime/";fi
 if with_database;then cp "$runtime/business-pair.sh" "$runtime/db_migrate.py" "$record/runtime/";fi
 printf '%s\n' "$current" > "$record/previous";printf '%s\n' "$real" > "$record/previous.real"
 run_check baseline "$public" > "$record/baseline.json";match_baseline "$local_web" || fail 'Active web and public baseline differ'
 if ((pair_enabled));then stage=api-candidate;pair_prepare "$api_dir";fi
 needed=$(sudo -n du -sk --exclude=.git --exclude=node_modules --exclude=.next "$old" | awk '{print $1}')
 modules_size=$(du -sk "$(realpath -e -- "$old/node_modules")" | awk '{print $1}')
 build_size=$(du -sk "$(realpath -e -- "$old/apps/web/.next")" | awk '{print $1}')
 free=$(df -Pk "$root" | awk 'END{print $4}')
 ((free>needed+modules_size+build_size+262144)) || fail 'Insufficient space for an isolated copy and build'
 echo 'Oracle: copying the site into a separate folder, a few minutes'
 progress & beat=$!
 stage=candidate;next=$(sudo -n mktemp -d "$root/web-${release}-${target:0:8}-XXXXXXXX");sudo -n chown "$(id -u):$(id -g)" "$next";chmod --reference="$old" "$next"
 stage_workspace "$old" "$next" "$planned_node";run_check overlay "$target" "$next"
 stage=build;echo 'Oracle: building the candidate, usually several minutes. The website keeps working.'
 (cd "$next"
  case "$(run_check dependencies)" in
   ci) npm ci --no-audit --no-fund || exit 1;;
   install) npm install --no-audit --no-fund || exit 1;;
   none) ;;
   *) exit 1;;
  esac
  if [[ "$(run_check core)" == yes ]];then npm run build -w @jyotish/core || exit 1;fi
  if [[ "$planned_node" == news4:/usr/bin/node ]];then
   if ((live_web));then
    pair_live_env "$web" | GX_RELEASE_LIVE_ENV=1 python3 -I "$runtime/web_release.py" news4-build "$runtime/manifest.json" "$next"
   else python3 -I "$runtime/web_release.py" news4-build "$runtime/manifest.json" "$next";fi
  elif [[ "$planned_node" == direct:* ]];then printf '%s\n' "$planned_node" | run_check academy-build "$next";else npm run build -w @jyotish/web;fi
 ) > "$record/build.log" 2>&1 || { kill "$beat" 2>/dev/null || true;tail -25 "$record/build.log";fail 'Candidate build failed'; }
 kill "$beat" 2>/dev/null || true;echo 'Oracle: build ready, checking the candidate'
 stage=preview;python3 -I -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",3114)); s.close()' || fail 'Preview port 3114 is occupied'
 if [[ "$planned_node" == news4:/usr/bin/node ]];then
  if ((live_web));then
   # Store the exact effective environment in a private receipt only long enough to launch the preview.
   pair_live_env "$web" > "$record/web-preview.env"
   exec 8<"$record/web-preview.env";rm -f "$record/web-preview.env"
   GX_RELEASE_LIVE_ENV=1 python3 -I "$runtime/web_release.py" news4-preview "$runtime/manifest.json" "$next" <&8 > "$record/preview.log" 2>&1 & preview_pid=$!
   exec 8<&-
  else python3 -I "$runtime/web_release.py" news4-preview "$runtime/manifest.json" "$next" > "$record/preview.log" 2>&1 & preview_pid=$!;fi
 elif [[ "$planned_node" == direct:* ]];then
  python3 -I "$runtime/web_release.py" academy-preview "$runtime/manifest.json" "$next" <<< "$planned_node" > "$record/preview.log" 2>&1 & preview_pid=$!
 else
  (cd "$next/apps/web" && exec node --env-file="$next/.env" "$next/node_modules/next/dist/bin/next" start -H 127.0.0.1 -p 3114) > "$record/preview.log" 2>&1 & preview_pid=$!
 fi
 ready "$preview_url" && kill -0 "$preview_pid" || fail 'Candidate did not start'
 run_check smoke "$preview_url" "$next";match_baseline "$preview_url" || fail 'An existing route changed during candidate build'
 if ((pair_enabled));then pair_check_web "$preview_url";fi;stop_preview
 if [[ "$planned_node" == direct:* ]];then
  [[ "$(sha256sum "$envfile")" == "$envhash" ]] || fail 'Direct web configuration changed during build'
 elif [[ "$planned_node" == news4:* ]] && ! sudo -n test -e "$old/.env";then
  [[ ! -e "$next/.env" && ! -L "$next/.env" ]] || fail 'Candidate unexpected dotenv'
 else
 sudo -n cmp -s "$old/.env" "$next/.env" || fail 'Active environment changed during build'
 if [[ -L "$old/.env" ]];then ln -s -- "$(sudo -n realpath -e -- "$old/.env")" "$next/.env.link";mv -Tf -- "$next/.env.link" "$next/.env";
 else sudo -n chown --reference="$old/.env" "$next/.env";sudo -n chmod --reference="$old/.env" "$next/.env";fi
 fi
 [[ "$(unit_dir_now "$api")" == "$api_dir" ]] || fail 'API release moved during preflight'
 if with_database;then
  stage=database;echo 'Oracle: backing up the database, then adding the new tables. The website keeps working.'
  business_db apply || fail 'Database step stopped. The site was not switched'
  business_probe "$(sed 's#/apps/api$##' "$record/api-next")" || fail 'New API code cannot read the new tables'
 fi
 if ((pair_enabled));then stage=api-switch;pair_activate;api_dir=$(unit_dir_now "$api");fi
 if web_guarded;then
  stable_window "$prior_web" "$prior_api" || fail 'Service changed during preview, switch cancelled'
 fi
 stage=switch;activate "$current" "$next$suffix" "$planned_drop" "$old" "$next" "$planned_node"
 if web_guarded;then
  started_web=$(invocation "$web") || fail 'No web invocation after switch'
  [[ "$started_web" != "$prior_web" && "$(pinned_node "$next")" == "$planned_node" ]] || fail 'New web launcher not active'
 fi
 stage=postcheck;ready "$local_web" || fail 'Active website did not start';run_check smoke "$local_web" "$next"
 curl -fsS --resolve galaxiora.com:443:127.0.0.1 --max-time 20 -o /dev/null "$public/en/yoga"
 run_check smoke "$public" "$next";match_baseline "$public" || fail 'Existing public route changed';health "$public" || fail 'Public health failed'
 [[ "$(unit_dir_now "$web")" == "$next$suffix" && "$(unit_dir_now "$api")" == "$api_dir" ]] || fail 'Active services changed during postcheck'
 if ((pair_enabled));then pair_verify "$local_web";pair_verify "$public";pair_switching=0;fi
 if web_guarded;then
  stable_window "$started_web" "$prior_api" || fail 'Web or API unstable after switch'
  echo "PASS $release web invocation stable, API invocation unchanged"
 fi
 switching=0;printf 'Previous web: %s\nReceipt: %s\nPASS ORACLE_WEB_RELEASE_VERIFIED %s %s\n' "$current" "$record" "$release" "$target"
}
if [[ ${BASH_SOURCE[0]} == "$0" ]];then release_main "$@";fi
