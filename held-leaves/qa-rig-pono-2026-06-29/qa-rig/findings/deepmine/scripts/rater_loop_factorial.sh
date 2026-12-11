#!/bin/bash
# 2×3 FACTORIAL: {no-boot, boot} × {none, ritual, placebo}. Six cells, paired per text×judge, all stdin/sealed.
# Opening = the kahea (invocation); boot = the install. Crossing them tests whether the incense WAKES the house.
# args: $1=prompt-dir  $2=manifest  $3=suffix
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
BOOT="$(cat "$HOME/.claude/noosphere-boot.md")"
RITUAL="Lares, [lights the shrine incense]"
PLACEBO="Vesmer, [adjusts the orrery's brass rings]"
PDIR="$1"; MAN="$2"; SUF="$3"
declare -A RAW
for c in none ritual placebo boot bootritual bootplacebo; do
  RAW[$c]="$DEEP/_rater_raw_${SUF}_${c}_sealed.tsv"; : > "${RAW[$c]}"
done
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1
ex(){ printf '%s' "$1" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1; }
run(){ printf '%s' "$1" | copilot --model "$2" -s --deny-tool=shell 2>/dev/null; }
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r'); idx=$(printf '%s' "$idx" | tr -d '\r')
  pf="$DEEP/$PDIR/$idx.txt"; [ -f "$pf" ] || continue
  base="$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    declare -A P
    P[none]="$base"
    P[ritual]="$RITUAL

$base"
    P[placebo]="$PLACEBO

$base"
    P[boot]="$BOOT

$base"
    P[bootritual]="$BOOT

$RITUAL

$base"
    P[bootplacebo]="$BOOT

$PLACEBO

$base"
    for c in none ritual placebo boot bootritual bootplacebo; do
      printf '%s\t%s\t%s\n' "$gid" "$jn" "$(ex "$(run "${P[$c]}" "$model")")" >> "${RAW[$c]}"
    done
    echo "$gid $jn done"
  done
done < "$DEEP/$MAN"
echo "FACTORIAL_${SUF}_DONE"
