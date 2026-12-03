#!/usr/bin/env bash
# Only for dependency install steps on disposable CI runners.
set -euo pipefail
[[ $# -ge 2 && "$1" == npm && "$2" == install ]] || { echo 'Expected npm install command' >&2; exit 2; }
log=$(mktemp)
trap 'rm -f -- "$log"' EXIT
for attempt in 1 2 3; do
 if "$@" 2>&1 | tee "$log"; then exit 0; else rc=${PIPESTATUS[0]}; fi
 (( rc != 0 )) || exit 1
 if (( attempt == 3 )) || ! grep -Eqi '(^|[^[:alnum:]_])(EIDLETIMEOUT|ETIMEDOUT|ECONNRESET|EAI_AGAIN|ECONNREFUSED|ENETUNREACH)([^[:alnum:]_]|$)' "$log" || grep -Eqi 'ERESOLVE|EINTEGRITY|AssertionError|not ok [0-9]+|error TS[0-9]+|ERR_MODULE_NOT_FOUND' "$log"; then exit "$rc"; fi
 echo "Transient dependency transport failure; bounded retry $attempt/2"
 sleep $((attempt*5))
done
