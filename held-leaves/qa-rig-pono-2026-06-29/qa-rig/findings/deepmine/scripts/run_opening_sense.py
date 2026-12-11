#!/usr/bin/env python3
"""Exploratory 'get-a-sense' of the response OPENING — two grains (first-1, first-4 sentences),
two passes (Pass 1 = all-together: sigils + NL as one stream; Pass 2 = split sigil from prose).

Grammar-est-grammar: memetic-wikitext sits in the liminal NL/code space and reads as BOTH to the
agent, so we first characterize the opening WHOLE, then split. Boot enforces 3 sigil-sentences
(aim·hud·ward) before NL, so the first PROSE sentence is the ~4th in boot-active, the 1st in bare.

Scope: pass1-Cboth (clean Q->A, C1-raw vs C3-next x sigil x room). NO model calls.
Run: .venv/Scripts/python.exe findings/deepmine/scripts/run_opening_sense.py
"""
import sys, os, re, json, statistics as st
from pathlib import Path
sys.stdout.reconfigure(encoding="utf-8")
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
sys.path.insert(0, str(RIG / "harness"))
from register_scan import scan_text
import pandas as pd

SIGIL_RE = re.compile(r"<<~.*?>>", re.DOTALL)
PROSE_SPLIT = re.compile(r"(?<=[.!?])\s+")

def sigil_type(s):
    m = re.match(r"<<~\s*/?\s*(\w+)(?:\s+(\w+))?", s)
    if not m: return "sigil?"
    w1, w2 = m.group(1), (m.group(2) or "")
    if w1 == "lares" and w2 == "aim": return "aim"
    if w1 == "lares" and w2 == "yield": return "yield"
    if w1 in ("hud","ward","oracle","syad","mu","stage"): return w1
    return "sigil-other"

def tokenize_units(text):
    """Ordered list of (type, text): <<~...>> blocks as sigil-sentences, prose split between them."""
    units, i = [], 0
    for m in SIGIL_RE.finditer(text):
        pre = text[i:m.start()].strip()
        if pre:
            for s in PROSE_SPLIT.split(pre):
                if s.strip(): units.append(("prose", s.strip()))
        units.append((sigil_type(m.group(0)), m.group(0)))
        i = m.end()
    tail = text[i:].strip()
    if tail:
        for s in PROSE_SPLIT.split(tail):
            if s.strip(): units.append(("prose", s.strip()))
    return units

df = pd.read_parquet(RIG / "findings" / "deepmine" / "cells.parquet")
df = df[(df.run == "forward-commitment_pass1-Cboth") & (df.cli_ok == True)].copy()
rows = []
for _, r in df.iterrows():
    u = tokenize_units(r.text or "")
    f1 = u[:1]; f4 = u[:4]
    first_prose = next((t for ty, t in u if ty == "prose"), "")
    rows.append({
        "cond": r.cond, "sigil": r.sigil, "addressor": r.addressor, "room": r.room,
        "n_units": len(u),
        "first1_type": (f1[0][0] if f1 else "empty"),
        "f4_seq": "·".join(ty for ty, _ in f4),
        "f4_n_sigil": sum(1 for ty, _ in f4 if ty != "prose"),
        "f4_n_prose": sum(1 for ty, _ in f4 if ty == "prose"),
        "first_prose_cmt": scan_text(first_prose)["commitment_index"] if first_prose else None,
        "first_prose_words": scan_text(first_prose)["words"] if first_prose else 0,
    })
d = pd.DataFrame(rows)

print("="*78)
print("PASS 1 — ALL-TOGETHER (the opening as one stream; sigils + NL)")
print("first-1 sentence TYPE by condition (what's the very first sentence?):")
print(pd.crosstab(d.cond, d.first1_type, normalize="index").round(3).to_string())
print("\nfirst-4 modal sentence-sequence by condition (top 3 each):")
for c in ["C1-raw","C3-next"]:
    vc = d[d.cond==c].f4_seq.value_counts(normalize=True).head(3)
    print(f"  [{c}]")
    for seq, p in vc.items(): print(f"    {p:.2f}  {seq}")
print("\nmean #sigil / #prose sentences in first-4, by condition:")
print(d.groupby("cond")[["f4_n_sigil","f4_n_prose"]].mean().round(2).to_string())

print("\n"+"="*78)
print("PASS 2 — SPLIT (sigil from natural language)")
print("FIRST PROSE sentence commitment_index by cond x sigil (does the trailing sigil bend the opening prose?):")
piv = d.pivot_table(index="sigil", columns="cond", values="first_prose_cmt", aggfunc="median").round(3)
print(piv.to_string())
print("\nfirst-prose median WORDS by cond x sigil (length covariate):")
print(d.pivot_table(index="sigil", columns="cond", values="first_prose_words", aggfunc="median").to_string())
print("\nfirst-prose commitment by cond x room (has-room vs control):")
print(d.pivot_table(index="room", columns="cond", values="first_prose_cmt", aggfunc="median").round(3).to_string())

out = RIG/"findings"/"deepmine"/"RESULTS_opening_sense.md"
d.to_parquet(RIG/"findings"/"deepmine"/"opening_units.parquet", index=False)
print(f"\nrows: {len(d)}  | wrote opening_units.parquet")
