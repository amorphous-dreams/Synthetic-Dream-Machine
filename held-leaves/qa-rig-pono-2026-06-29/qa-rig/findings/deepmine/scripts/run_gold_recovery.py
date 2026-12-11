#!/usr/bin/env python3
"""GOLD RECOVERY — does the panel grade each recognized-expert passage high on its EXPECTED facets?
known-groups validity: author-identity = ground truth. Reads _rater_raw_gold.tsv + gold_known_groups.tsv. $0."""
import sys, os, json, csv
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
DEEP=Path(os.path.expanduser("~"))/".claude"/"qa-rig"/"findings"/"deepmine"
FACETS=["philosopher","poet","satirist","humorist","private"]
GL={"philosopher":"🏛️","poet":"🌊","satirist":"🗡️","humorist":"🎭","private":"🔮"}
KEEP={"gpt5.4","gpt4.1","opus4.6","haiku4.5"}
exp={}
with open(DEEP/"gold_known_groups.tsv",encoding="utf-8") as f:
    for row in csv.DictReader(f,delimiter="\t"): exp[row["gold_id"]]=row["expected_facets"]
# panel grades per gold
prof={}; data=open(DEEP/"_rater_raw_gold.tsv","rb").read().decode("utf-8","replace").replace("\r","")
acc={}
for ln in data.split("\n"):
    p=[x.strip() for x in ln.split("\t")]
    if len(p)<3 or p[1] not in KEEP or not p[2]: continue
    try:
        o=json.loads(p[2])
        if all(f in o for f in FACETS): acc.setdefault(p[0],[]).append([float(o[f]) for f in FACETS])
    except: continue
print(f"{'gold_id':<24}{'expected':<32}  panel mean profile (sorted)         recovery")
print("-"*112)
for gid,exp_str in exp.items():
    if gid not in acc: print(f"  {gid:<24}{exp_str:<32}  (no clean grades)"); continue
    m=np.mean(acc[gid],axis=0)
    order=sorted(range(5),key=lambda i:-m[i])
    prof_s=" ".join(f"{GL[FACETS[i]]}{m[i]:.0f}" for i in order)
    exp_facets=set(exp_str.replace("+"," ").split())
    top=set(FACETS[i] for i in order[:len(exp_facets)])  # top-k where k=#expected
    if "philosopher+poet+satirist+humorist+private" in exp_str or len(exp_facets)==5:
        hit = "HIT (all ≥12)" if all(x>=12 for x in m) else f"partial (min={m.min():.0f})"
    else:
        hit = "HIT" if exp_facets<=top else f"miss (top={[FACETS[i] for i in order[:len(exp_facets)]]})"
    print(f"  {gid:<24}{exp_str:<32}  {prof_s:<34}  {hit}")
print("\nknown-groups validity: author-identity is the ground truth; HIT = panel recovered the expected facet(s).")
print("watch PD-whole (expect all-five-high = CQ2 co-occurrence) and twain (expect satirist-top — the contextual-facet test with a master who self-contains the target).")
