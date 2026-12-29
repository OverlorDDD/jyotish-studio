#!/usr/bin/env bash
# The settings tool with fake systemctl and curl: allowed values only, automatic return when the API does not start.
set -Eeuo pipefail
here=$(cd "$(dirname "$0")" && pwd -P);box=$(mktemp -d);trap 'rm -rf "$box"' EXIT
export HOME="$box/home" BOX="$box";mkdir -p "$HOME" "$box/bin"
printf '#!/bin/sh\nshift; shift; echo restart >> "$BOX/restarts"; exit 0\n' > "$box/bin/sudo"
printf '#!/bin/sh\nif [ -f "$BOX/strict" ] && grep -q EXPERTS_MODE=live "$HOME/.galaxiora-business.env"; then exit 7; fi\necho "{\\"status\\":\\"ok\\"}"\n' > "$box/bin/curl"
printf '#!/bin/sh\nexit 0\n' > "$box/bin/sleep";chmod +x "$box"/bin/*;export PATH="$box/bin:$PATH"
f="$HOME/.galaxiora-business.env"
if bash "$here/business-mode.sh" 2>/dev/null;then exit 1;fi
printf 'EXPERTS_MODE=preview\nBILLING_MODE=preview\n' > "$f";chmod 600 "$f"
for bad in BILLING_MODE=live CONSULTATIONS_MODE=live 'EXPERTS_MODE=live;id' MONO_ACQUIRING_TOKEN=x;do if bash "$here/business-mode.sh" "$bad" 2>/dev/null;then echo "accepted $bad";exit 1;fi;done
[[ ! -e "$box/restarts" && "$(ls -A "$HOME")" == .galaxiora-business.env ]]
bash "$here/business-mode.sh" EXPERTS_MODE=live CONSULTATIONS_MODE=requests | grep -q EXPERTS_MODE=live
[[ "$(grep -c EXPERTS_MODE "$f")" == 1 && "$(stat -c %a "$f")" == 600 && "$(wc -l < "$box/restarts")" == 1 ]]
bash "$here/business-mode.sh" EXPERTS_MODE=preview >/dev/null;touch "$box/strict"
if bash "$here/business-mode.sh" EXPERTS_MODE=live 2> "$box/err";then exit 1;fi
grep -q 'previous settings restored' "$box/err" && grep -q EXPERTS_MODE=preview "$f"
# The first settings file never opens sales, and an existing file is kept.
rm "$f";record="$box/record";mkdir "$record";source "$here/business-pair.sh";business_settings
! grep -q '=live' "$f" && [[ "$(stat -c %a "$f")" == 600 ]];echo '# mine' >> "$f";business_settings;grep -q '# mine' "$f"
grep -Fxq "EnvironmentFile=$f" "$record/api-override.conf";chmod 644 "$f";if business_settings;then exit 1;fi
echo 'PASS business settings: allowlist, single restart, automatic return'
