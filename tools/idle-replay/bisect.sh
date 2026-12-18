#!/usr/bin/env bash
cd /home/joshu/Synthetic-Dream-Machine/.claude/worktrees/agent-ae77cb79c00a42367
S=/tmp/claude-1000/s/473914110650/scratchpad; B=tools/idle-replay/prefix-bisect.mjs
hw(){ node $B prefix $S/changes.bin $1 $S/pre/x.am && node $B load $S/pre/x.am | sed -E 's/.*"highWaterMiB":([0-9.]+).*/\1/'; }
for range in "$@"; do lo=${range%-*}; hi=${range#*-}; hlo=$(hw $lo); hhi=$(hw $hi)
  while [ $((hi-lo)) -gt 1 ]; do mid=$(((lo+hi)/2)); hm=$(hw $mid); echo "  [$lo $hi] mid=$mid hw=$hm (lo=$hlo hi=$hhi)"
    if awk "BEGIN{exit !(($hm-$hlo) > ($hhi-$hm))}"; then hi=$mid; hhi=$hm; else lo=$mid; hlo=$hm; fi; done
  echo "JUMP: prefix $lo -> $hi (adds change index $lo): $hlo -> $hhi MiB"; done
