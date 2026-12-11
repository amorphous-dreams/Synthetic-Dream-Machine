#!/bin/bash
# v0.3 judge loop — Mal-2 source + golden-principles (rationale-before-score). tail -1 grabs the FINAL
# JSON after the reasoning. same 4-judge panel, same texts. -> _rater_raw_v3.tsv
cd ~/.claude/qa-rig/findings/deepmine || exit 1
RAW=_rater_raw_v3.tsv
: > "$RAW"
while IFS=$'\t' read -r idx tid; do
  tid=$(printf '%s' "$tid" | tr -d '\r')
  [ -f "rater_prompts_v3/$idx.txt" ] || continue
  P="$(cat "rater_prompts_v3/$idx.txt")"
  for spec in "gpt5.4:gpt-5.4" "gpt4.1:gpt-4.1" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | tail -1)
    printf '%s\t%s\t%s\n' "$tid" "$jn" "$js" >> "$RAW"
    echo "$tid $jn -> ${js:0:55}"
  done
done < rater_manifest_v3.tsv
echo "RATER_LOOP_V3_DONE"
