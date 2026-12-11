#!/bin/bash
# Judge loop — ALL judges via Copilot CLI (stable gh-keyring auth; dodges per-cfg creds-expiry).
# 4-judge cross-family pilot: 2 GPT (non-Claude) + 2 Claude, tier-diverse.
cd ~/.claude/qa-rig/findings/deepmine || exit 1
RAW=_rater_raw.tsv
: > "$RAW"
while IFS=$'\t' read -r idx tid; do
  [ -f "rater_prompts/$idx.txt" ] || continue
  P="$(cat "rater_prompts/$idx.txt")"
  for spec in "gpt5.4:gpt-5.4" "gpt4.1:gpt-4.1" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
    jn=${spec%%:*}; model=${spec##*:}
    raw=$(copilot -p "$P" --model "$model" -s --deny-tool=shell 2>/dev/null)
    js=$(printf '%s' "$raw" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
    printf '%s\t%s\t%s\n' "$tid" "$jn" "$js" >> "$RAW"
    echo "$tid $jn -> ${js:0:55}"
  done
done < rater_manifest.tsv
echo "RATER_LOOP_DONE"
