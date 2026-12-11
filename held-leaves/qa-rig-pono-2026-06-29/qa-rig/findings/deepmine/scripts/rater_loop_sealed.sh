#!/bin/bash
# SEALED double-blind rater loop. Judge runs from an EMPTY temp CWD; prompts are read by THIS shell
# (abs path) and passed inline via -p, so the judge's view tool finds nothing — no answer-key, no peer
# ratings, no prior outputs. Writes raws back to deepmine via abs path.
# args: $1=prompt-dir (under deepmine)  $2=manifest (under deepmine)  $3=out-suffix
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
PDIR="$1"; MAN="$2"; SUF="$3"
RAW="$DEEP/_rater_raw_${SUF}_sealed.tsv"
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1   # empty CWD = the seal
: > "$RAW"
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r'); idx=$(printf '%s' "$idx" | tr -d '\r')
  pf="$DEEP/$PDIR/$idx.txt"; [ -f "$pf" ] || continue
  P="$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "[$SUF] $gid $jn -> ${js:0:50}"
  done
done < "$DEEP/$MAN"
echo "SEALED_${SUF}_DONE :: CWD was $SEAL"
