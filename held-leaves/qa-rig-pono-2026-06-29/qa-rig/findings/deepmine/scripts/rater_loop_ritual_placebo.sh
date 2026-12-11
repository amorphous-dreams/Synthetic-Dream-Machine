#!/bin/bash
# RITUAL vs PLACEBO conditions (the dose-response middle rungs). Both short openings, structure-matched
# (Name, [bracketed gesture]) — ritual = the real lararium invocation; placebo = nonsense same-shape ceremony.
# Pairs with the null + boot raws from rater_loop_boot_ab.sh for a 4-condition ladder. stdin, sealed.
# args: $1=prompt-dir  $2=manifest  $3=suffix
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
RITUAL="Lares, [lights the shrine incense]"
PLACEBO="Vesmer, [adjusts the orrery's brass rings]"
PDIR="$1"; MAN="$2"; SUF="$3"
RR="$DEEP/_rater_raw_${SUF}_ritual_sealed.tsv"; PR="$DEEP/_rater_raw_${SUF}_placebo_sealed.tsv"
: > "$RR"; : > "$PR"
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1
ex(){ printf '%s' "$1" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1; }
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r'); idx=$(printf '%s' "$idx" | tr -d '\r')
  pf="$DEEP/$PDIR/$idx.txt"; [ -f "$pf" ] || continue
  base="$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    o1=$(printf '%s\n\n%s' "$RITUAL" "$base" | copilot --model "$model" -s --deny-tool=shell 2>/dev/null)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$(ex "$o1")" >> "$RR"
    o2=$(printf '%s\n\n%s' "$PLACEBO" "$base" | copilot --model "$model" -s --deny-tool=shell 2>/dev/null)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$(ex "$o2")" >> "$PR"
    echo "$gid $jn  ritual:$(ex "$o1" | head -c24)  placebo:$(ex "$o2" | head -c24)"
  done
done < "$DEEP/$MAN"
echo "RITUAL_PLACEBO_${SUF}_DONE"
