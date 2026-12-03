#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
export STATE="$tmp/count"
export PATH="$tmp:$PATH"
cat > "$tmp/npm" <<'FAKE'
#!/bin/bash
n=$(cat "$STATE" 2>/dev/null || echo 0); n=$((n+1)); echo "$n" > "$STATE"
case "$SCENARIO" in
 transient) if ((n<2)); then echo 'npm error code EIDLETIMEOUT'; exit 17; fi;;
 persistent) echo 'npm error code ECONNRESET'; exit 17;;
 integrity) echo 'npm error code EINTEGRITY'; exit 19;;
 mixed) echo 'npm error code EIDLETIMEOUT'; echo 'npm error code ERESOLVE'; exit 19;;
 unknown) echo 'unexpected failure'; exit 23;;
 immediate) ;;
 *) exit 24;;
esac
FAKE
printf '#!/bin/bash\nexit 0\n' > "$tmp/sleep"
chmod +x "$tmp/npm" "$tmp/sleep"
check(){
 local scenario=$1 expected=$2 attempts=$3 rc
 rm -f "$STATE"
 if SCENARIO="$scenario" bash "$root/tools/ci/retry-npm-install.sh" npm install --no-audit --no-fund; then rc=0; else rc=$?; fi
 [[ "$rc" == "$expected" && $(cat "$STATE") == "$attempts" ]] || { echo "FAIL: $scenario rc=$rc"; exit 1; }
 echo "PASS: $scenario attempts=$attempts"
}
check transient 0 2
check persistent 17 3
check integrity 19 1
check mixed 19 1
check unknown 23 1
check immediate 0 1
