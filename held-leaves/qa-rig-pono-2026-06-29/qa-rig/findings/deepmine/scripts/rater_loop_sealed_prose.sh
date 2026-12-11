#!/bin/bash
# SEALED prose loop — re-runs the clean v2 forward-seed prompts (fs_*_v2.txt) from an EMPTY temp CWD.
# Prompt read by THIS shell (abs path), passed inline via -p; judge's view tool finds nothing.
# Output = raw prose -> forward_seed_sealed/out_<name>_<judge>.txt + a combined log.
set -u
DEEP="$HOME/.claude/qa-rig/findings/deepmine"
SRC="$DEEP/forward_seed"; OUT="$DEEP/forward_seed_sealed"; mkdir -p "$OUT"
LOG="$OUT/_forward_sealed_log.txt"; : > "$LOG"
SEAL="$(mktemp -d)"; cd "$SEAL" || exit 1   # empty CWD = the seal
for pf in "$SRC"/fs_*_v2.txt; do
  [ -f "$pf" ] || continue
  name="$(basename "$pf" .txt)"; name="${name#fs_}"
  P="$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    out=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    printf '%s' "$out" > "$OUT/out_${name}_${jn}.txt"
    { echo "===== $name | $jn ====="; printf '%s\n\n' "$out"; } >> "$LOG"
    echo "[sealed] $name $jn -> ${out:0:60}"
  done
done
echo "SEALED_PROSE_DONE :: CWD was $SEAL"
