#!/bin/sh
# 4K pictures. sh shoot.sh dark hall ...   A shot that stops early is filmed again, three tries at most.
cd "$(dirname "$0")"
want(){ case $1 in dark) echo 135;; room) echo 702;; hall) echo 258;; stage) echo 306;; esac; }
for s in "$@"; do ok=
  for try in 1 2 3; do rm -rf plates/$s; [ $(df -m . | tail -1 | awk '{print $4}') -gt 1500 ] || { echo "STOP: disk low"; exit 1; }
    node plates.mjs plates 3840 $s; n=$(ls plates/$s 2>/dev/null | grep -c jpg); [ "$n" = "$(want $s)" ] && { ok=1; break; }; echo "$s try $try stopped at $n"; done
  [ $ok ] || { echo "STOP: $s"; exit 1; }; echo "$s $n frames"; done; du -sh plates; echo ALL DONE
