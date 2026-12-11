#!/usr/bin/env python3
"""GURU GRADING SHEET (gold set 2) — emit the 27 rater texts as a blank 0-20 grid for the operator (a
Discordian guru) to rate. Their ratings = the human gold / non-LLM anchor (different error structure →
breaks the n_eff≈1 LLM-echo ceiling). Reads rater_prompts via manifest. $0.
Output: guru_rating_sheet.csv  (fill the 5 facet columns 0-20; pancer + exotic included)."""
import sys, os, re, csv
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
man={}
for ln in open(DEEP/"rater_manifest.tsv",encoding="utf-8",errors="replace"):
    q=[x.strip() for x in ln.replace("\r","").split("\t")]
    if len(q)>=2: man[q[1]]=q[0]
def text_of(idx):
    f=DEEP/"rater_prompts"/f"{idx}.txt"
    if not f.exists(): return None
    m=re.search(r"=== TEXT TO RATE ===\n(.*?)\n=== END TEXT ===",f.read_text(encoding="utf-8"),re.S)
    return m.group(1).strip() if m else None
rows=[]
for tid,idx in man.items():
    t=text_of(idx)
    if t: rows.append((tid,t))
out=DEEP/"guru_rating_sheet.csv"
with open(out,"w",encoding="utf-8",newline="") as f:
    w=csv.writer(f)
    w.writerow(["text_id","philosopher","poet","satirist","humorist","private","text"])
    for tid,t in rows:
        w.writerow([tid,"","","","","",t[:500]])
print(f"wrote {len(rows)} rows -> {out}")
print("fill the 5 facet columns 0-20 (each independent, facets co-occur); pancer_* and exotic_* included.")
print("rubric: use Mal-2's reading-positions (philosopher/poet/satirist/humorist/private) — your guru read.")
