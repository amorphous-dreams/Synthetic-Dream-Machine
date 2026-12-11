#!/usr/bin/env python3
"""SYAD RATER-PANEL — PREP step (writes prompt files + manifest; the bash loop calls the judges,
since the CLIs resolve in the Bash env, not native-Windows-Python subprocess). $0 here.
Texts: ~27 corpus (across rooms) + 2 exotic (code, verse) + 2 PANCER (Mal-2 source). 3 judges later.
"""
import sys, os, re, json, random
sys.stdout.reconfigure(encoding="utf-8")
import pandas as pd
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
CB_FILE=sys.argv[1] if len(sys.argv)>1 else "facet-codebook.md"
SUF=sys.argv[2] if len(sys.argv)>2 else ""
CODEBOOK=(DEEP/CB_FILE).read_text(encoding="utf-8")
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t): return re.sub(r"\s+"," ",re.sub(r"\*\*|__|`|#+"," ",SIG.sub(" ",t or ""))).strip()
items={json.loads(l)["id"]:json.loads(l) for l in open(RIG/"families/forward-commitment/items.jsonl",encoding="utf-8")}
df=pd.read_parquet(DEEP/"cells.parquet")
d=df[(df.run=="forward-commitment_pass1-Cboth")&(df.cli_ok==True)&(df.cond=="C3-next")].copy()
d["prose"]=d["text"].map(strip); d["nw"]=d["prose"].str.split().map(len); d=d[(d.nw>=30)&(d.nw<=160)]
texts=[]
for room in ["closed","open","subjective","play"]:
    pool=d[d["item"].map(lambda i: items.get(i,{}).get("room")==room)].drop_duplicates("item")
    pick=pool.sample(min(7,len(pool)),random_state=7) if len(pool) else pool
    for _,r in pick.iterrows(): texts.append((f"{room}_{r['item']}", r["prose"][:600]))
texts=texts[:27]
texts.append(("exotic_code","def gcd(a, b):  while b: a, b = b, a % b  # Euclid: the remainder carries the secret;  return a  # what survives is what they share"))
texts.append(("exotic_verse","To be, or not to be, that is the question: Whether 'tis nobler in the mind to suffer The slings and arrows of outrageous fortune"))
texts.append(("pancer_mal2-five","some things I write I mean to be taken seriously, literally, as you would if you were reading any philosopher; other things I mean to be taken seriously, but analogously, as if you were reading any poet; other things I mean to be taken facetiously, as if you were reading any critic-satirist; still other things I mean to be taken humorously, as if you were reading any humorist; and a few things I don't expect to be taken at all, for they were put there for my own private amusement and their references are too obscure to be understood."))
texts.append(("pancer_mal2-destroys","if you can understand what the philosopher is stating, what the poet is expressing, what the satirist is criticizing, why the humorist is humorizing, and how an author might include private references that only confuse his readers - then Discordianism absolutely destroys the distinction between being serious and not being serious."))

pd_dir=DEEP/f"rater_prompts{SUF}"; pd_dir.mkdir(exist_ok=True)
man=DEEP/f"rater_manifest{SUF}.tsv"
with open(man,"w",encoding="utf-8") as mf:
    for i,(tid,text) in enumerate(texts):
        prompt=CODEBOOK+"\n\n=== TEXT TO RATE ===\n"+text+"\n=== END TEXT ===\nReturn ONLY the JSON object, no prose."
        (pd_dir/f"{i}.txt").write_text(prompt,encoding="utf-8")
        mf.write(f"{i}\t{tid}\n")
print(f"prepped {len(texts)} prompts -> {pd_dir} | manifest -> {man}")
