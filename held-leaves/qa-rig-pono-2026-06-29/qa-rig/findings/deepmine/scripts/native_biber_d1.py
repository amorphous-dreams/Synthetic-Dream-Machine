#!/usr/bin/env python3
"""NATIVE-corpus Biber D1 replication check (cross-corpus, NOT paired).

Q: does adding the boot frame's Informational-pole signature (est. -1.52 z, C3-next vs
C1-raw, paired) ALSO show in 588 real native lararium turns? Native has NO no-frame
control (all framed) -> cannot pair. Best feasible: pool native framed prose +
forward-commitment C1-raw + C3-next prose into ONE Biber feature space, z-score across
the pool, project D1 (factor_1, +Involved / -Informational), compare distributions.

$0 (local spaCy/pybiber only). Caches feature matrix to parquet before any analysis.
"""
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np, pandas as pd, polars as pl, spacy
from pathlib import Path
from pybiber import PybiberPipeline

RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
DEEP = RIG / "findings" / "deepmine"
PROJ = Path("C:/Users/josh.fontany/.claude/projects")
OUT = []
def w(s=""): OUT.append(s); print(s, flush=True)

MINW = 30
SIG = re.compile(r"<<~.*?>>", re.S)
def strip(t):
    t = SIG.sub(" ", t or ""); t = re.sub(r"\*\*|__|`|#+", " ", t); return re.sub(r"\s+", " ", t).strip()

# ---- mirror parse_frames.py selection exactly ----
LARARIUM_DIR = "C--Users-josh-fontany"
CCI_DIRS = [
    "c--Users-josh-fontany-source-repos-CCI-AppDev-CCI-QA-BaseAutomation",
    "c--Users-josh-fontany-source-repos-CCI-AppDev-CCI-QA-CommerceAPI-AutomatedTests",
    "c--Users-josh-fontany-source-repos",
]
EXCLUDE = {
    "0d6805fe-5240-4462-a13c-6bc413ed06ca.jsonl",
    "e83204bd-b45b-4b4b-9579-067ce8000d5b.jsonl",
    "e5f02ea9-c8c4-47f6-924d-b6fa89da539e.jsonl",
}
AIM_RE = re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>", re.I | re.S)
YIELD_RE = re.compile(r"<<~\s*lares\s+yield\b", re.I)
HUD_RE = re.compile(r"<<~\s*hud\b(.*?)>>", re.I | re.S)
WARD_RE = re.compile(r"<<~\s*ward\b(.*?)>>", re.I | re.S)
ORACLE_RE = re.compile(r"<<~\s*oracle\b(.*?)>>", re.S)

def harvest_file(fp, shape):
    rows = []
    fname = os.path.basename(fp)
    try:
        lines = open(fp, encoding="utf-8", errors="replace").read().splitlines()
    except Exception:
        return rows
    turn_idx = 0
    for line in lines:
        line = line.strip()
        if not line: continue
        try: o = json.loads(line)
        except Exception: continue
        if o.get("type") != "assistant": continue
        msg = o.get("message", {}); c = msg.get("content"); txt = ""
        if isinstance(c, list):
            txt = "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
        elif isinstance(c, str):
            txt = c
        if not txt.strip(): continue
        turn_idx += 1
        has_frame = bool(AIM_RE.search(txt) or HUD_RE.search(txt) or WARD_RE.search(txt)
                         or ORACLE_RE.search(txt) or YIELD_RE.search(txt))
        if not has_frame: continue
        rows.append(dict(file=fname, shape=shape, turn=turn_idx,
                         model=msg.get("model", ""), prose=strip(txt)))
    return rows

w("harvesting native prose (mirroring parse_frames.py selection) ...")
nat = []
for fp in sorted(glob.glob(os.path.join(str(PROJ), LARARIUM_DIR, "*.jsonl"))):
    if os.path.basename(fp) in EXCLUDE: continue
    nat += harvest_file(fp, "lararium")
for d in CCI_DIRS:
    for fp in sorted(glob.glob(os.path.join(str(PROJ), d, "*.jsonl"))):
        if os.path.basename(fp) in EXCLUDE: continue
        nat += harvest_file(fp, "cci")
N = pd.DataFrame(nat)
N["nw"] = N["prose"].str.split().map(len)
w(f"harvested native frame-turns: {len(N)} (target 588 from native_frames.csv)")

# cross-check against the metadata CSV count by model
meta = pd.read_csv(DEEP / "native_frames.csv")
w(f"  native_frames.csv n={len(meta)}; harvested n={len(N)}")
w(f"  harvested model counts: {N['model'].value_counts().to_dict()}")
N = N[N["nw"] >= MINW].copy()
w(f"  native >= {MINW}w: {len(N)}")

# ---- forward-commitment C1-raw / C3-next prose (same source as run_biber_unity) ----
fc = pd.read_parquet(DEEP / "cells.parquet")
d = fc[(fc.run == "forward-commitment_pass1-Cboth") & (fc.cli_ok == True)
       & (fc.cond.isin(["C1-raw", "C3-next"]))].copy()
d["prose"] = d["text"].map(strip); d["nw"] = d["prose"].str.split().map(len)
d = d[d["nw"] >= MINW].copy()
keycols = ["item", "seed", "addressor", "sigil"]
d["pk"] = d[keycols].astype(str).agg("|".join, axis=1)
both = d.groupby("pk")["cond"].nunique(); keep = both[both == 2].index
d = d[d["pk"].isin(keep)].copy()
w(f"forward-commitment paired docs (>= {MINW}w, both conds): {len(d)} "
  f"= {d['pk'].nunique()} pairs x 2  split={d.cond.value_counts().to_dict()}")

# ---- build pooled corpus ----
N = N.reset_index(drop=True)
N["doc_id"] = [f"NAT__{r.model}__{r.file}__t{r.turn}" for _, r in N.iterrows()]
N["grp"] = "native:" + N["model"]
d = d.reset_index(drop=True)
d["doc_id"] = [f"FC__{r.cond}__{i}__{r.pk}" for i, r in d.iterrows()]
d["grp"] = d["cond"]

pool = pd.concat([
    N[["doc_id", "prose", "grp", "model"]].rename(columns={"prose": "text"}),
    d[["doc_id", "prose", "grp"]].rename(columns={"prose": "text"}).assign(model=""),
], ignore_index=True)
w(f"pooled corpus: {len(pool)} docs ({pool['grp'].value_counts().to_dict()})")

CACHE = DEEP / "biber_feats_native.parquet"
if CACHE.exists():
    w(f"loading cached feature matrix {CACHE.name} ...")
    feats = pl.read_parquet(CACHE)
    feats = feats.filter(pl.col("doc_id").is_in(pool["doc_id"].tolist()))
    if feats.height != len(pool):
        w(f"  cache mismatch ({feats.height} != {len(pool)}); re-parsing ...")
        CACHE.unlink()
if not CACHE.exists():
    w("parsing pooled corpus with spaCy (slow) ...")
    nlp = spacy.load("en_core_web_sm")
    pipe = PybiberPipeline(nlp)
    corpus = pl.DataFrame({"doc_id": pool["doc_id"].tolist(), "text": pool["text"].tolist()})
    feats = pipe.run(corpus)
    feats.write_parquet(CACHE)
    w(f"cached -> {CACHE.name}")
w(f"feature matrix: {feats.shape}")

F = feats.to_pandas().set_index("doc_id")
featcols = [c for c in F.columns if c.startswith("f_")]

L = pd.read_csv(glob.glob(str(RIG / ".venv/**/pybiber/data/biber_loadings.csv"), recursive=True)[0])
fc1 = "factor_1"; featkey = "feature"
Z = (F[featcols] - F[featcols].mean()) / (F[featcols].std(ddof=0) + 1e-9)
TH = 0.35
pos = [f for f in L[L[fc1] >= TH][featkey].tolist() if f in Z.columns]
neg = [f for f in L[L[fc1] <= -TH][featkey].tolist() if f in Z.columns]
D1 = Z[pos].sum(axis=1) - Z[neg].sum(axis=1)
w(f"D1 (factor_1): +{len(pos)} loaders (Involved), -{len(neg)} loaders (Informational); "
  f"higher = more Involved, lower = more Informational")

res = pd.DataFrame({"D1": D1})
res = res.join(pool.set_index("doc_id")[["grp", "model"]])

w("\n" + "=" * 72)
w("POOLED D1 by group (z-scored across the WHOLE pool -> common scale)")
w("=" * 72)
order = ["FC C1-raw", "FC C3-next"] + sorted([g for g in res["grp"].unique() if g.startswith("native")])
def show(label, mask):
    s = res.loc[mask, "D1"]
    if len(s) == 0: return
    w(f"  {label:<26} n={len(s):>4}  D1 mean={s.mean():+.3f}  median={s.median():+.3f}  sd={s.std():.3f}")
show("FC C1-raw (no frame)", res["grp"] == "C1-raw")
show("FC C3-next (framed)", res["grp"] == "C3-next")
show("NATIVE all (framed)", res["grp"].str.startswith("native"))
for m in sorted(res.loc[res["grp"].str.startswith("native"), "model"].unique()):
    show(f"  native {m}", (res["grp"].str.startswith("native")) & (res["model"] == m))

# the established displacement, recomputed in THIS pooled scale, for context
c1 = res.loc[res["grp"] == "C1-raw", "D1"].mean()
c3 = res.loc[res["grp"] == "C3-next", "D1"].mean()
nat_all = res.loc[res["grp"].str.startswith("native"), "D1"].mean()
w("\n" + "-" * 72)
w(f"C3 - C1 (unpaired, pooled-scale means): {c3 - c1:+.3f} z")
w(f"native - C1 (the cross-corpus contrast): {nat_all - c1:+.3f} z")
w(f"native - C3: {nat_all - c3:+.3f} z")
w("NOTE: pooled-scale C3-C1 is UNPAIRED; the established -1.52 z is the PAIRED within-pair stat.")

res.reset_index().to_csv(DEEP / "scripts" / "native_biber_d1_perdoc.csv", index=False)
(DEEP / "scripts" / "_native_biber_d1_raw.txt").write_text("\n".join(OUT), encoding="utf-8")
w("\nDONE.")
