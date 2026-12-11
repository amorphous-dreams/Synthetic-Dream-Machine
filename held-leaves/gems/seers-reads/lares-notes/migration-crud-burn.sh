#!/usr/bin/env bash
# migration-crud 2026-11-29 : BURN rows only. Read each line before running.
set -u
cd /home/joshu/Synthetic-Dream-Machine || exit 1
S=$HOME/.lares-scratch
SP=/tmp/claude-1000/-home-joshu-Synthetic-Dream-Machine/5bbead2c-50c8-49fe-a4d1-0fd98e24591e/scratchpad

# B2, B8 (B4 only after you confirm the heal landed: uncomment)
for w in rehearse-ws clocks-decide-nothing; do git worktree remove --force "$S/$w" && echo "removed $w"; done
# git worktree remove --force "$S/founding-heal"
git worktree prune

# B3, B10, B11, B13
rm -rf "$S"/rehearse-house "$S"/rehearse-home "$S"/rehearse-tools "$S"/homes-read \
       "$S"/refound-rehearsal-20261120T213337-2851256 "$S"/flat-ash-2026-11-21

# B5 (final.md read); leaves face-wake-1, dam-shim-1, dam-shim-head.txt
rm -rf "$S"/bulk-delete-seats/{dam-founding-1,dam-shim-p1,dam-shim-p2,founding-scout,terra-1}

# B15: landed gate and rite logs (keeps kukulu-heal*, kukulu-lit, kukulu-swap, founding-heal*)
cd "$HOME/lares-notes" && rm -f floor-gate-*.log kukulu-skew*.log kukulu-oldrite.log kukulu-next*.log \
  raise-now.log main-build.log gf-rebake.log skew-bridge.log nalu-*.log provision-*.log
cd /home/joshu/Synthetic-Dream-Machine

# B17
rm -f "$SP"/*.sh "$SP"/friction-backlog.txt

# B18 (no container uses these; the running pair uses lares-surface:local)
docker rmi lares-surface:rev-fedbd90965f4 lares-surface:rev-9cb0bd3ba714 \
           lares-founding-heal:e262312f1 lares-surface:rev-e262312f1257

# B19: only after the operator's word
# docker rm lares-surface-pulama-b-1 && docker rmi lares-surface:rev-5abb2114fc42
