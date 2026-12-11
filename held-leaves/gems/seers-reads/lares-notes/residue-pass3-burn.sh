#!/usr/bin/env bash
# residue pass 3 (2026-11-29): landed or superseded only. Read each line before running.
set -u
cd /home/joshu/Synthetic-Dream-Machine || exit 1
# worktrees whose branch landed on develop (0 commits ahead), plus the retired door worktree (familiar-land carries the door now)
for w in ~/.lares-scratch/clocks-decide-nothing ~/.lares-scratch/founding-heal .worktrees/floor-gate; do [ -d "$w" ] && git worktree remove --force "$w" && echo "removed $w"; done
git worktree prune
# remote branches: landed (0 ahead), or relanded under a new head (canon-follows → canon-follows-relanded, raise-waits-readiness → raise-waits-relanded)
for b in spirit/clocks-decide-nothing spirit/founding-heal spirit/dam-founding spirit/canon-follows spirit/raise-waits-readiness; do git push -q origin --delete "$b" 2>/dev/null && echo "deleted origin/$b"; done
# the old house's second pūlama (exited 28 h) and its image; the new house runs its own keeper
docker rm lares-surface-pulama-b-1 && docker rmi lares-surface:rev-5abb2114fc42
