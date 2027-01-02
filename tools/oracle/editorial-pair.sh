# Sourced by release-web.sh for ED2 and the read-only web environment helper in GSR1 under its shared lock.
api_unit_dir=/etc/systemd/system/galaxiora-api.service.d
pair_property(){
 busctl --system --json=short get-property org.freedesktop.systemd1 \
  /org/freedesktop/systemd1/unit/galaxiora_2dapi_2eservice "org.freedesktop.systemd1.$1" "$2"
}
pair_select_drop(){
 local d="$api_unit_dir" limit
 [[ -d "$d" ]] || d=$(dirname -- "$d")
 limit=$(getconf NAME_MAX "$d") || return 1
 { pair_property Unit DropInPaths || return 1;printf '\0';if sudo -n test -d "$api_unit_dir";then sudo -n find "$api_unit_dir" -maxdepth 1 -name '*.conf' -printf '%f\0' || return 1;fi; } | run_check api-drop-name "$target" "$limit"
}
pair_live_env(){
 local unit=$1 port pid group
 if [[ "$unit" == "$api" ]];then port=4000;else port=3000;fi
 group=$(systemctl show "$unit" -p ControlGroup --value)
 [[ "$group" == /* && "$group" != / ]] || return 1
 pid=$(sudo -n ss -H -ltnp "sport = :$port" | python3 -c 'import re,sys;p=set(re.findall(r"pid=(\d+)",sys.stdin.read())); assert len(p)==1; print(p.pop())') || return 1
 sudo -n cat "/proc/$pid/cgroup" | python3 -c 'import sys;g=sys.argv[1];assert any((p:=l.rstrip().split(":",2)[-1])==g or p.startswith(g+"/") for l in sys.stdin)' "$group" || return 1
 sudo -n cat "/proc/$pid/environ"
}
pair_prepare(){
 local current=$1 old next planned needed modules free suffix launcher
 old=$(realpath -e -- "$current") || fail 'Invalid API working directory'
 old=${old%/apps/api}
 [[ "$old" == "$root/"* && -f "$old/apps/api/package.json" ]] || fail 'Unrecognized API workspace'
 [[ "$(systemctl show "$api" -p User --value)" == "$(id -un)" ]] || fail 'API service user differs from release user; refusing unverified file permissions'
 launcher=$(pair_property Service ExecStartEx | python3 -I "$runtime/editorial_pair.py" launcher "$old") || fail 'API launcher preflight'
 [[ -f "$old/$launcher" && ! -L "$old/$launcher" ]] || fail 'API launcher file missing or unsafe'
 printf 'PASS active API launcher: %s\n' "$launcher"
 planned=$(pair_select_drop) || fail 'Cannot select API override'
 needed=$(sudo -n du -sk --exclude=.git --exclude=node_modules --exclude=.next "$old" | awk '{print $1}')
 modules=$(du -sk "$(realpath -e -- "$old/node_modules")"|awk '{print $1}')
 free=$(df -Pk "$root"|awk 'END{print $4}')
 ((free>needed+modules+262144)) || fail 'Insufficient space for isolated API release'
 next=$(sudo -n mktemp -d "$root/api-ed2-${target:0:8}-XXXXXXXX");sudo -n chown "$(id -u):$(id -g)" "$next";chmod --reference="$old" "$next"
 stage_workspace "$old" "$next" news4:/usr/bin/node
 run_check api-overlay "$target" "$next"
 if with_database;then
  business_collect "$next" && business_db plan || fail 'Database plan stopped, nothing changed'
  business_generate "$next" > "$record/api-generate.log" 2>&1 || { tail -15 "$record/api-generate.log";fail 'Prisma client generation failed'; }
 fi
 if [[ "$release" == site-cleanup || "$release" == natal-book || "$release" == site-book || "$release" == d60-chapter || "$release" == blog-authors || "$release" == news-desk ]];then report_renderer "$next" || fail 'PDF renderer cannot load the birth report';fi
 (cd "$next"; /usr/bin/node --input-type=module -e 'import sharp from "sharp"; if(!sharp.versions.webp)process.exit(1)'; /usr/bin/node node_modules/typescript/bin/tsc -p apps/api/tsconfig.json) > "$record/api-build.log" 2>&1 || { tail -30 "$record/api-build.log";fail 'API candidate typecheck failed'; }
 if sudo -n test -f "$old/.env";then
  sudo -n cmp -s "$old/.env" "$next/.env" || fail 'API dotenv changed while staging'
  if sudo -n test -L "$old/.env";then ln -s "$(sudo -n realpath -e "$old/.env")" "$next/.env.link";mv -Tf "$next/.env.link" "$next/.env";fi
 fi
 pair_live_env "$api" | python3 -I "$runtime/editorial_pair.py" runtime "$old" "$next" "$launcher" || fail 'API candidate launcher configuration failed'
 suffix=$(realpath -e -- "$current");suffix=${suffix#"$old"}
 printf '%s\n' "$current" > "$record/api-previous";printf '%s\n' "$next$suffix" > "$record/api-next";printf '%s\n' "$planned" > "$record/api-name"
 printf '%s\n' "$launcher" > "$record/api-launcher"
 printf '[Service]\nWorkingDirectory=%s\nExecStart=\nExecStart=/usr/bin/python3 %s/%s api %s /usr/bin/node\n' "$next$suffix" "$next" "$launcher" "$next" > "$record/api-override.conf"
 if with_database;then { [[ "$release" != business-flow ]] || business_settings; } || fail 'Business settings file is unsafe';printf 'PASS staged independent API candidate; database not changed yet\n'
 else printf 'PASS staged independent API candidate; no DB migration\n';fi
}
# The PDF renderer of the diplomas must also be able to build the birth report, tested on the staged files only.
report_renderer(){
 pair_live_env "$api" | python3 -I -c '
import os,subprocess,sys
env={os.fsdecode(k):os.fsdecode(v) for r in sys.stdin.buffer.read().split(b"\0") if b"=" in r for k,v in [r.split(b"=",1)]}
tool=env.get("ACADEMY_PDF_PYTHON","")
if not os.path.isabs(tool): sys.exit("ACADEMY_PDF_PYTHON is not set")
code="import runpy,sys;m=runpy.run_path(sys.argv[1]);sys.exit(0 if callable(m[\"build\"]) else 1)"
sys.exit(subprocess.run([tool,"-c",code,sys.argv[1]],env={"PATH":env.get("PATH","/usr/bin:/bin")},stdout=subprocess.DEVNULL,timeout=30).returncode)' "$1/apps/api/src/natal-report-pdf.py"
}
# A guest never receives a report, and the sale button stays hidden until the owner opens payments.
report_verify(){
 local code
 code=$(curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$1/api/v1/natal-report/00000000-0000-4000-8000-000000000000")
 [[ "$code" == 401 ]] || { echo "Guest received $code from the report" >&2;return 1; }
 curl -fsS --max-time 20 "$1/api/v1/experts/menu" | python3 -I -c 'import json,sys;sys.exit(0 if "report" in json.load(sys.stdin) else 1)' || return 1
 echo "PASS birth report is closed to guests $1"
}
pair_check_web(){ python3 -I "$runtime/editorial_pair.py" web "$1"; }
# The reading release must show its own texts, calculated for an invented birth.
pair_feature(){
 if [[ "$release" == reading-texts ]];then python3 -I "$runtime/editorial_pair.py" reading "$1" || return 1;fi
 if [[ "$release" == site-cleanup || "$release" == natal-book || "$release" == site-book || "$release" == d60-chapter || "$release" == blog-authors || "$release" == news-desk ]];then report_verify "$1" || return 1;fi
 if [[ "$release" == site-book || "$release" == d60-chapter || "$release" == blog-authors || "$release" == news-desk ]];then python3 -I "$runtime/editorial_pair.py" book "$1" || return 1;fi
 if [[ "$release" == business-flow ]];then { business_verify "$1" && business_db verify; } || return 1;fi
 if [[ "$release" == news-desk ]];then { news_desk_verify "$1" && business_db verify; } || return 1;fi
}
pair_verify(){ python3 -I "$runtime/editorial_pair.py" api "$1";pair_feature "$1";pair_check_web "$1"; }
pair_activate(){
 local name drop tmp current launcher next
 current=$(unit_dir_now "$api")
 [[ "$current" == "$(<"$record/api-previous")" ]] || fail 'API moved during preparation'
 local old
 old=$(realpath -e "$current");old=${old%/apps/api}
 launcher=$(pair_property Service ExecStartEx | python3 -I "$runtime/editorial_pair.py" launcher "$old") || fail 'API launcher changed before switch'
 [[ "$launcher" == "$(<"$record/api-launcher")" ]] || fail 'API launcher changed during build'
 next=$(<"$record/api-next"); next=${next%/apps/api}
 pair_live_env "$api" | python3 -I "$runtime/editorial_pair.py" runtime "$old" "$next" "$launcher" || fail 'API runtime changed during web build'
 name=$(pair_select_drop) || fail 'Cannot recheck API override'
 [[ "$name" == "$(<"$record/api-name")" ]] || fail 'API drop-in order changed'
 sudo -n mkdir -p "$api_unit_dir"
 drop="$api_unit_dir/$name";printf '%s\n' "$drop" > "$record/api-drop"
 tmp=$(sudo -n mktemp "$api_unit_dir/.ed2-api-XXXXXXXX")
 sudo -n install -m0644 "$record/api-override.conf" "$tmp"
 sudo -n ln "$tmp" "$drop" || { sudo -n rm -f "$tmp";fail 'API override ownership conflict'; }
 pair_switching=1;sudo -n rm -f "$tmp"
 sudo -n systemctl daemon-reload
 [[ "$(unit_dir_now "$api")" == "$(<"$record/api-next")" ]] || fail 'Candidate API override did not take effect'
 [[ "$(pair_property Service ExecStartEx | python3 -I "$runtime/editorial_pair.py" launcher "$next")" == "$launcher" ]] || fail 'Candidate API launcher did not take effect'
 sudo -n systemctl restart "$api"
 for i in $(seq 1 45);do if health http://127.0.0.1:4000 2>/dev/null;then break;fi;sleep 1;done
 health http://127.0.0.1:4000 || fail 'API candidate unhealthy'
 python3 -I "$runtime/editorial_pair.py" api http://127.0.0.1:4000
 pair_feature http://127.0.0.1:4000
}
pair_rollback_guard(){
 local drop active
 [[ -s "$record/api-drop" && -s "$record/api-previous" && -s "$record/api-next" ]] || return 1
 drop=$(<"$record/api-drop");active=$(unit_dir_now "$api")
 [[ "$(dirname "$drop")" == "$api_unit_dir" && "$(basename "$drop")" == *"-api-${target:0:12}.conf" ]] || return 1
 [[ "$active" == "$(<"$record/api-next")" || "$active" == "$(<"$record/api-previous")" ]] || return 1
 if sudo -n test -e "$drop";then sudo -n cmp -s "$record/api-override.conf" "$drop" || return 1;fi
}
pair_restore(){
 local drop
 pair_rollback_guard || return 1
 drop=$(<"$record/api-drop")
 if sudo -n test -e "$drop";then sudo -n rm -- "$drop" || return 1;fi
 sudo -n systemctl daemon-reload || return 1
 [[ "$(unit_dir_now "$api")" == "$(<"$record/api-previous")" ]] || return 1
 sudo -n systemctl restart "$api" || return 1
 for i in $(seq 1 45);do if health http://127.0.0.1:4000 2>/dev/null;then echo 'PASS EDITORIAL_API_ROLLBACK';return 0;fi;sleep 1;done
 return 1
}
