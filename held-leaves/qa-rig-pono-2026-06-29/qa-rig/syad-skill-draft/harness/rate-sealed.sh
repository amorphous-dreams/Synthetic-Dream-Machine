#!/bin/bash
# rate-sealed — rate ONE text on the five Syad facets through a BLIND judge channel.
# Reads the rubric + text by absolute path in THIS shell, passes them inline, and runs the judges
# from a blank temp CWD (setup-blind-judge) so no file on disk can leak an answer-key or a peer score.
#
# usage:  rate-sealed.sh <rubric.md> <text-file>
# prints: one line per judge ->  <judge>\t<json-profile>
set -u
RUBRIC="$1"; TEXTFILE="$2"
HARNESS_DIR="$(cd "$(dirname "$0")" && pwd)"
[ -f "$RUBRIC" ] || { echo "no rubric: $RUBRIC" >&2; exit 1; }
[ -f "$TEXTFILE" ] || { echo "no text: $TEXTFILE" >&2; exit 1; }
PROMPT="$(cat "$RUBRIC")
=== TEXT TO RATE ===
$(cat "$TEXTFILE")
=== END TEXT ===
Return ONLY the JSON object, no prose."
SEAL="$(bash "$HARNESS_DIR/setup-blind-judge.sh")"
cd "$SEAL" || exit 1
for spec in "gpt5.4:gpt-5.4" "opus4.6:claude-opus-4.6" "haiku4.5:claude-haiku-4.5"; do
  jn=${spec%%:*}; model=${spec##*:}
  out=$(copilot -p "$PROMPT" --model "$model" -s --deny-tool=shell 2>/dev/null)
  js=$(printf '%s' "$out" | grep -aoE '\{[^{}]*philosopher[^{}]*\}' | head -1)
  printf '%s\t%s\n' "$jn" "$js"
done
