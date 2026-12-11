#!/bin/bash
# Private-ladder backward-lens loop — 5 PD texts spanning Private 0->20, rubric UNCHANGED, all 5 facets.
cd ~/.claude/qa-rig/findings/deepmine || exit 1
RAW=_rater_raw_ladder.tsv
: > "$RAW"
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r')
  idx=$(printf '%s' "$idx" | tr -d '\r')
  [ -f "rater_prompts_ladder/$idx.txt" ] || continue
  P="$(cat "rater_prompts_ladder/$idx.txt")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do  # gpt4.1 dropped: returns empty on long rubric prompts
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "$gid $jn -> ${js:0:60}"
  done
done < rater_manifest_ladder.tsv
echo "RATER_LOOP_LADDER_DONE"
