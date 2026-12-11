#!/bin/bash
# kupono rubric on the 12 gold texts — 3 responsive judges, all 5 facets.
cd ~/.claude/qa-rig/findings/deepmine || exit 1
RAW=_rater_raw_goldkupono.tsv
: > "$RAW"
while IFS=$'\t' read -r idx gid; do
  gid=$(printf '%s' "$gid" | tr -d '\r'); idx=$(printf '%s' "$idx" | tr -d '\r')
  [ -f "rater_prompts_goldkupono/$idx.txt" ] || continue
  P="$(cat "rater_prompts_goldkupono/$idx.txt")"
  for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "$gid $jn -> ${js:0:60}"
  done
done < rater_manifest_goldkupono.tsv
echo "RATER_LOOP_GOLDKUPONO_DONE"
