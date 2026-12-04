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
prior='zz~partner settings.conf'
printf '[Service]\nWorkingDirectory=%s\n' "$old" > "$unit_dir/$prior"
sudo(){ [[ $1 == -n ]];shift;"$@"; };unit_dir_now(){ cat "$box/working"; }
web_drop_paths(){
 python3 -Ic 'import json,pathlib,sys;print(json.dumps({"type":"as","data":[str(p) for p in pathlib.Path(sys.argv[1]).glob("*.conf")]}))' "$unit_dir"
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
touch "$unit_dir/zz~~newer.conf"
if (activate "$old" "$next" "$planned");then exit 4;fi
[[ ! -e "$pointer" && ! -e "$box/restarts" ]]
rm -- "$unit_dir/zz~~newer.conf"
activate "$old" "$next" "$planned";[[ "$(unit_dir_now "$web")" == "$next" ]];drop=$(<"$record/drop")
echo "$root/later" > "$box/working";if restore;then exit 2;fi;[[ -f "$drop" ]];echo "$next" > "$box/working"
echo '# different owner' >> "$drop";if restore;then exit 3;fi;cp "$record/override.conf" "$drop"
restore;[[ "$(unit_dir_now "$web")" == "$old" && ! -e "$drop" && -f "$unit_dir/$prior" && $(wc -l < "$box/restarts") == 2 ]];echo 'PASS guarded switch and rollback, symlink, prior override, concurrent release'
