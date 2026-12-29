#!/usr/bin/env bash
# Shows or changes who sees the shop, experts, consultations and the partner programme. One API restart, guarded.
set -Eeuo pipefail
umask 077
file="$HOME/.galaxiora-business.env"
fail(){ echo "STOP $*" >&2;exit 1; }
up(){ local i;for i in $(seq 1 60);do if curl -fsS --max-time 5 http://127.0.0.1:4000/api/health 2>/dev/null | grep -q '"status":"ok"' && curl -fsS -o /dev/null --max-time 8 http://127.0.0.1:3000/en/yoga 2>/dev/null;then return 0;fi;sleep 1;done;return 1; }
[[ -f "$file" && ! -L "$file" && -O "$file" ]] || fail 'Run the business-flow release first'
if (($#));then
 exec 9>"/tmp/galaxiora-growth-oracle-$(id -u).lock";flock -n 9 || fail 'A release is running'
 new=$(mktemp "$file.XXXXXX");cp "$file" "$new"
 for pair in "$@";do
  case "$pair" in
   EXPERTS_MODE=off|EXPERTS_MODE=preview|EXPERTS_MODE=live|CONSULTATIONS_MODE=off|CONSULTATIONS_MODE=requests|REFERRALS_MODE=off|REFERRALS_MODE=preview|REFERRALS_MODE=live|BILLING_MODE=off|BILLING_MODE=preview) ;;
   *) rm -f "$new";fail "Not allowed: $pair";;
  esac
  sed -i "/^${pair%%=*}=/d" "$new";printf '%s\n' "$pair" >> "$new"
 done
 up || { rm -f "$new";fail 'The site is not healthy, nothing changed'; }
 cp -p "$file" "$file.previous";mv -f "$new" "$file"
 sudo -n systemctl restart galaxiora-api.service || true
 if ! up;then
  cp -p "$file.previous" "$file";sudo -n systemctl restart galaxiora-api.service || true
  if up;then fail 'New settings did not start, previous settings restored';fi
  fail 'Site needs inspection, previous settings restored'
 fi
 echo 'PASS settings applied, API, database and website answer'
fi
grep -E '^(EXPERTS|CONSULTATIONS|REFERRALS|BILLING)_MODE=[a-z]+$' "$file" | sort
