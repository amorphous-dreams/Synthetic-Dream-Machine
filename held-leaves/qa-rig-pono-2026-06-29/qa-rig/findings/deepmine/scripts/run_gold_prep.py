#!/usr/bin/env python3
"""GOLD/LADDER PREP — read a gold tsv (gold_id,expected_facets,source,text), write panel prompts
(v0.1 keeper codebook + each text) + manifest + a guru sheet. $0.
Usage: run_gold_prep.py [tsv_file] [suffix]   (default gold_known_groups.tsv / gold)"""
import sys, os, csv
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
TSV=sys.argv[1] if len(sys.argv)>1 else "gold_known_groups.tsv"
SUF=sys.argv[2] if len(sys.argv)>2 else "gold"
CB =sys.argv[3] if len(sys.argv)>3 else "facet-codebook.md"
CODEBOOK=(DEEP/CB).read_text(encoding="utf-8")
gold=[]
with open(DEEP/TSV,encoding="utf-8") as f:
    for row in csv.DictReader(f,delimiter="\t"): gold.append(row)
pd_dir=DEEP/f"rater_prompts_{SUF}"; pd_dir.mkdir(exist_ok=True)
with open(DEEP/f"rater_manifest_{SUF}.tsv","w",encoding="utf-8") as mf:
    for i,g in enumerate(gold):
        prompt=CODEBOOK+"\n\n=== TEXT TO RATE ===\n"+g["text"]+"\n=== END TEXT ===\nReturn ONLY the JSON object, no prose."
        (pd_dir/f"{i}.txt").write_text(prompt,encoding="utf-8")
        mf.write(f"{i}\t{g['gold_id']}\n")
with open(DEEP/f"guru_{SUF}_sheet.csv","w",encoding="utf-8",newline="") as f:
    w=csv.writer(f); w.writerow(["gold_id","expected_facets","philosopher","poet","satirist","humorist","private","source","text"])
    for g in gold: w.writerow([g["gold_id"],g["expected_facets"],"","","","","",g["source"],g["text"][:400]])
print(f"prepped {len(gold)} prompts -> rater_prompts_{SUF}/ + rater_manifest_{SUF}.tsv + guru_{SUF}_sheet.csv")
