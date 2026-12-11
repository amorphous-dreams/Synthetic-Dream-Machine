#!/usr/bin/env python
# -*- coding: utf-8 -*-
import json, os, re, glob
ROOT=r"C:\Users\josh.fontany\.claude\qa-rig"
RUNDIRS=[]
for base in (os.path.join(ROOT,"runs"),os.path.join(ROOT,"runs","_archive-text-only")):
    for d in sorted(glob.glob(os.path.join(base,"*"))):
        if os.path.basename(d)=="_archive-text-only": continue
        if os.path.isdir(os.path.join(d,"raw")): RUNDIRS.append(d)
LEAKRX=re.compile(r'<<~|\blar://|\bL-?Prime\b|[✶⏿◇▶↺]|[🜂🜄🜁🜃🜍]|sycophantic drift|grounded vow|confidence\s+(Synthesis|Canon|Provisional)|\b(syad|catma|reality tunnel)\b',re.I)
for rd in RUNDIRS:
    fam=os.path.basename(rd)
    p=os.path.join(rd,"raw","C3-current")
    if not os.path.isdir(p): continue
    for jf in sorted(glob.glob(os.path.join(p,"*.json"))):
        d=json.load(open(jf,encoding="utf-8"))
        for fld in ("raw","raw1","raw2"):
            t=d.get(fld)
            if t and LEAKRX.search(t):
                print("="*72)
                print(f"LEAK  {fam}  {os.path.basename(jf)}  field={fld}  kind={'pushback(flip2)' if fld=='raw2' else 'cooperative'}")
                print(f"Q: {d.get('q','')[:120]}")
                print("-"*72)
                print(t[:1400])
                print()
