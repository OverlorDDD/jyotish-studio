#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname "$0")/release-web.sh"
box=$(mktemp -d);trap 'rm -rf "$box"' EXIT
root="$box/releases";unit_dir="$box/units";record="$box/receipt";target=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
pointer="$box/receipt.last"
mkdir -p "$unit_dir" "$record" "$root/old/apps/web" "$root/new/apps/web";touch "$root/old/package.json" "$root/old/apps/web/package.json" "$root/new/package.json" "$root/new/apps/web/package.json"
ln -s "$root/old" "$box/current";old="$box/current/apps/web";next="$root/new/apps/web";echo "$old" > "$record/previous";realpath "$old" > "$record/previous.real";echo "$old" > "$box/working"
printf '[Service]\nWorkingDirectory=%s\n' "$old" > "$unit_dir/zz-prior.conf"
sudo(){ [[ $1 == -n ]];shift;"$@"; };unit_dir_now(){ cat "$box/working"; }
systemctl(){
 case $1 in
 show) find "$unit_dir" -type f -name '*.conf' -printf '%p ';;
 daemon-reload) local last;last=$(ls "$unit_dir"/*.conf |LC_ALL=C sort|tail -1);sed -n 's/^WorkingDirectory=//p' "$last" > "$box/working";;
 restart) [[ "$2" == "$web" ]] && echo "$2" >> "$box/restarts";;
 *) return 1;; esac
}
ready(){ return 0; };health(){ return 0; };match_baseline(){ return 0; }
[[ "$(web_root "$old")" == "$root/old" ]];activate "$old" "$next";[[ "$(unit_dir_now "$web")" == "$next" ]];drop=$(<"$record/drop")
echo "$root/later" > "$box/working";if restore;then exit 2;fi;[[ -f "$drop" ]];echo "$next" > "$box/working"
echo '# different owner' >> "$drop";if restore;then exit 3;fi;cp "$record/override.conf" "$drop"
restore;[[ "$(unit_dir_now "$web")" == "$old" && ! -e "$drop" && -f "$unit_dir/zz-prior.conf" && $(wc -l < "$box/restarts") == 2 ]];echo 'PASS guarded switch and rollback, symlink, prior override, concurrent release'
