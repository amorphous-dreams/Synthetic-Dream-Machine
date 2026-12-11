#!/usr/bin/env bash
# residue pass 4 (operator, 2026-11-29): the prior house and the older hearths/asides burn; any sealed-only words in them
# are accepted as the cost of the unstable alpha, moving toward a stable beta via catfooding.
set -u
du -sh ~/.lares-prior-2026-11-29 ~/.lares-scratch/hearth-before-loop-fix-2026-11-23 ~/.lares-scratch/hearth-before-restart-2026-11-22 ~/lares-aside-2026-11-19 ~/lares-identity-aside-2026-11-20 2>/dev/null
rm -rf ~/.lares-prior-2026-11-29
rm -rf ~/.lares-scratch/hearth-before-loop-fix-2026-11-23 ~/.lares-scratch/hearth-before-restart-2026-11-22
rm -rf ~/lares-aside-2026-11-19 ~/lares-identity-aside-2026-11-20
echo "burned: the prior house, two older hearths, two asides"
