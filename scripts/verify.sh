#!/bin/bash
# Types, lint and tests at the same time. Prints only what failed.
set -uo pipefail
source "$(dirname "$0")/env.sh"

names=(typecheck lint test)
pids=()
for name in "${names[@]}"; do
  npm run --silent "$name" > ".tools/$name.log" 2>&1 &
  pids+=($!)
done
status=0
for i in "${!names[@]}"; do
  if wait "${pids[$i]}"; then
    echo "ok      ${names[$i]}"
  else
    echo "FAILED  ${names[$i]}"
    head -60 ".tools/${names[$i]}.log"
    status=1
  fi
done
exit $status
