#!/bin/bash
# rate-trajectory — the PERMAINAN (the flow-lens, judge-rated). Segment a text at an Aperture grain and rate EACH
# segment on the five Syad facets through the sealed blind-judge channel (rate-sealed.sh), in reading order. Emits
# the per-segment profiles; trajectory-analyze.py turns them into the langkah-PATH + flow metrics. This is the
# validated bridge for larescope's PROXY `permainan` (F81): same flow model, the real LLM-judge instead of the proxy.
#
# usage:  rate-trajectory.sh <rubric.md> <text-file> [grain]
#   grain ∈ pulse | beat | measure | arc | theme   (the 5 canonical Aperture bands; default measure)
set -u
RUBRIC="$1"; TEXTFILE="$2"; GRAIN="${3:-measure}"
HD="$(cd "$(dirname "$0")" && pwd)"
[ -f "$RUBRIC" ] || { echo "no rubric: $RUBRIC" >&2; exit 1; }
[ -f "$TEXTFILE" ] || { echo "no text: $TEXTFILE" >&2; exit 1; }
PY="$HOME/.claude/qa-rig/.venv/Scripts/python.exe"; [ -x "$PY" ] || PY=python
TMP="$(mktemp -d)"
# segment via larescope.segment — the same 5 Aperture bands the rig uses
N=$("$PY" - "$TEXTFILE" "$GRAIN" "$TMP" <<'PYEOF'
import sys; sys.path.insert(0, "qa-rig/harness")
import larescope as L
text = open(sys.argv[1], encoding="utf-8", errors="replace").read()
segs = L.segment(text, sys.argv[2]); d = sys.argv[3]
for i, s in enumerate(segs): open(f"{d}/seg_{i:04d}.txt", "w", encoding="utf-8").write(s)
print(len(segs))
PYEOF
)
echo "segmented into $N units at grain=$GRAIN"
RAW="${TEXTFILE%.txt}.trajectory.tsv"; : > "$RAW"
i=0
for sf in "$TMP"/seg_*.txt; do
  [ -f "$sf" ] || continue
  while IFS=$'\t' read -r jn js; do
    printf '%s\t%s\t%s\n' "$i" "$jn" "$js" >> "$RAW"
  done < <(bash "$HD/rate-sealed.sh" "$RUBRIC" "$sf")
  i=$((i + 1))
done
echo "=== trajectory ratings -> $RAW ($i segments) ==="
"$PY" "$HD/trajectory-analyze.py" "$RAW"
