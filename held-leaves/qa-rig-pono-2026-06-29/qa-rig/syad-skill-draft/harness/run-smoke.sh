#!/bin/bash
# run-smoke — re-validate the skill STANDALONE. Rates smoke-gold.tsv through the sealed channel against
# RUBRIC.md, then scores α + n_eff. Proves the package runs and the rubric still discriminates, even if the
# deep-mine research is gone. usage: bash run-smoke.sh
set -u
HD="$(cd "$(dirname "$0")" && pwd)"
RUBRIC="$HD/../RUBRIC.md"
RAW="$HD/_smoke_raw.tsv"; : > "$RAW"
TMP="$(mktemp -d)"
while IFS=$'\t' read -r gid exp text; do
  [ "$gid" = "gold_id" ] && continue
  gid=$(printf '%s' "$gid" | tr -d '\r'); text=$(printf '%s' "$text" | tr -d '\r')
  [ -z "$gid" ] && continue
  tf="$TMP/$gid.txt"; printf '%s' "$text" > "$tf"
  while IFS=$'\t' read -r jn js; do
    printf '%s\t%s\t%s\n' "$gid" "$jn" "$js" >> "$RAW"
    echo "$gid $jn -> ${js:0:50}"
  done < <(bash "$HD/rate-sealed.sh" "$RUBRIC" "$tf")
done < "$HD/smoke-gold.tsv"
echo "=== smoke ratings -> $RAW ==="
PY="$HOME/.claude/qa-rig/.venv/Scripts/python.exe"
if [ -x "$PY" ]; then "$PY" "$HD/score-alpha.py" "$RAW"; else python "$HD/score-alpha.py" "$RAW"; fi
echo "SMOKE_DONE"
