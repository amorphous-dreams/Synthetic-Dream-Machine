#!/bin/bash
# GOLD recovery loop — 4-judge panel rates the recognized-expert gold passages (v0.1 codebook). -> _rater_raw_gold.tsv
cd ~/.claude/qa-rig/findings/deepmine || exit 1
RAW=_rater_raw_gold.tsv
: > "$RAW"
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r')
  [ -f "rater_prompts_gold/$idx.txt" ] || continue
  P="$(cat "rater_prompts_gold/$idx.txt")"
  for spec in "gpt5.4:gpt-5.4" "gpt4.1:gpt-4.1" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "$gid $jn -> ${js:0:55}"
  done
done < rater_manifest_gold.tsv
echo "RATER_LOOP_GOLD_DONE"
