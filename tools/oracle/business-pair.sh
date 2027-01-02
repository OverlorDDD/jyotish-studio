# Sourced by release-web.sh for the profiles with a database step: business-flow and news-desk.
business_env="$HOME/.galaxiora-business.env"
business_db(){ pair_live_env "$api" | python3 -I "$runtime/db_migrate.py" "$1" "$record/migrations" "$record"; }
# The reviewed SQL comes from the pinned commit; its Git hashes are already checked by the API overlay.
# The reviewed migrations of the release and the models its new code must be able to read.
business_tables(){
 case "$release:$1" in
  business-flow:migrations) echo 20261228170000_billing_core 20261228190000_expert_profiles 20261229120000_consultations_referrals;;
  business-flow:models) echo BillingOrder ExpertProfile Consultation ReferralBinding;;
  news-desk:migrations) echo 20270101180000_news_desk;;
  news-desk:models) echo NewsDeskStory NewsDeskVersion;;
  *) return 1;;
 esac
}
business_collect(){
 local folder=$1 name
 mkdir -p "$record/migrations"
 for name in $(business_tables migrations);do
  cp "$folder/apps/api/prisma/migrations/$name/migration.sql" "$record/migrations/$name.sql" || return 1
 done
}
business_generate(){
 (cd "$1";/usr/bin/node node_modules/prisma/build/index.js generate --schema=apps/api/prisma/schema.prisma
  /usr/bin/node --input-type=module -e 'import {Prisma} from "@prisma/client";if(!process.argv.slice(1).every(m=>Prisma.ModelName[m]))process.exit(1)' $(business_tables models))
}
# First start: only the administrator sees the new pages, clients are never asked for money.
business_settings(){
 if [[ ! -e "$business_env" ]];then
  (umask 077;printf 'EXPERTS_MODE=preview\nCONSULTATIONS_MODE=requests\nREFERRALS_MODE=preview\nBILLING_MODE=preview\n' > "$business_env.new" && mv -n "$business_env.new" "$business_env") || return 1
 fi
 [[ -f "$business_env" && ! -L "$business_env" && -O "$business_env" && "$(stat -c %a "$business_env")" == 600 ]] || return 1
 printf 'EnvironmentFile=%s\n' "$business_env" >> "$record/api-override.conf"
}
# The new code must read the new tables before the switch, using the live address, and write nothing.
business_probe(){
 local folder=$1
 pair_live_env "$api" | (cd "$folder";python3 -I -c '
import os,sys
env={os.fsdecode(k):os.fsdecode(v) for r in sys.stdin.buffer.read().split(b"\0") if b"=" in r for k,v in [r.split(b"=",1)]}
code="import {PrismaClient} from \"@prisma/client\";const p=new PrismaClient({log:[]});const names=process.argv.slice(1);if(!names.length)process.exit(1);await Promise.all([...names.map(n=>p[n[0].toLowerCase()+n.slice(1)].count()),p.user.count()]);await p.$disconnect();console.log(\"PASS new API code reads the new tables\")"
os.execve("/usr/bin/node",["/usr/bin/node","--input-type=module","-e",code,*sys.argv[1:]],{k:env[k] for k in ("DATABASE_URL","PATH","HOME") if k in env})' $(business_tables models)) 2>"$record/probe.log"
}
business_status(){ curl -sS -o /dev/null -w '%{http_code}' --max-time 20 "$1$2"; }
# Guests: menu answers, private lists refuse, closed pages stay closed unless the owner opened them.
business_verify(){
 local site=$1 path code
 [[ "$(business_status "$site" /api/v1/experts/menu)" == 200 ]] || return 1
 for path in billing/admin/summary consultations/admin referrals/admin experts/admin consultations/mine experts/me;do
  code=$(business_status "$site" "/api/v1/$path");[[ "$code" == 401 ]] || { echo "Guest received $code from $path" >&2;return 1; }
 done
 pair_live_env "$api" | python3 -I -c '
import sys
env=dict(r.split("=",1) for r in sys.stdin.buffer.read().decode(errors="replace").split("\0") if "=" in r)
want=dict(r.strip().split("=",1) for r in open(sys.argv[1]) if "=" in r)
sys.exit(0 if all(env.get(k)==v for k,v in want.items()) else 1)' "$business_env" || { echo 'API did not take the business settings' >&2;return 1; }
 echo "PASS business pages and private lists $site"
}
# Guests read the open news and nothing of the desk itself.
news_desk_verify(){
 local site=$1 code
 curl -fsS --max-time 20 "$site/api/v1/news-desk/public" | python3 -I -c 'import json,sys;d=json.load(sys.stdin);sys.exit(0 if d["v"]==1 and isinstance(d["items"],list) else 1)' || return 1
 code=$(business_status "$site" '/api/v1/news-desk/list');[[ "$code" == 401 ]] || { echo "Guest received $code from the news desk" >&2;return 1; }
 echo "PASS news desk is closed to guests $site"
}
