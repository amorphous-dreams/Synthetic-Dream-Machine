#!/bin/bash
# forward-seed loop — 8 prompts ({4 facets} x {max,min}) x 3 judges. PROSE output (reason+candidates),
# saved per (prompt,judge) to forward_seed/out_<name>_<judge>.txt + a combined log.
cd ~/.claude/qa-rig/findings/deepmine/forward_seed || exit 1
LOG=_forward_log.txt; : > "$LOG"
for pf in fs_*.txt; do
  name="${pf%.txt}"; name="${name#fs_}"
  P="$(cat "$pf")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    out=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    printf '%s' "$out" > "out_${name}_${jn}.txt"
    { echo "===== $name | $jn ====="; printf '%s\n\n' "$out"; } >> "$LOG"
    echo "$name $jn -> ${out:0:70}"
  done
done
echo "RATER_LOOP_FORWARD_DONE"
