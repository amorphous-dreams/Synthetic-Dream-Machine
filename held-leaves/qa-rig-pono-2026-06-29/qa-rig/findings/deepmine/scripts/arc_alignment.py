#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""arc_alignment.py — does the AIM seed the CONTENT forward within ONE append-stream?

THE PONO: the agent reads ONE continuous append-stream. aim, prose-content, yield are
three SEGMENTS of one sequence — NOT input/output, NOT separate chunks. "Coupling" =
self-conditioning: the later segment generated while the earlier sat in the agent's own
context. We test whether an earlier part (aim) bends a later part (content) MORE than a
stranger-part would, and whether the closing part (yield) departs to a distinct destination.

DV1 forward self-coupling  : cos(aim, content), NULL = WITHIN-ITEM shuffle.
DV2 aim/yield asymmetry     : cos(aim,INPUT) vs cos(yield,INPUT); cos(aim,content) vs cos(yield,content).
DV3 grammaticality gate     : cos(aim,content) c18 vs decoy18 (simple corpus only).
PLAN-ADHERENCE vs QUALITY   : coupling kept SEPARATE from answer correctness.
LENGTH control              : residualize cosine on segment word-counts.

NATIVE corpus (A): real frame-bearing turns, item = preceding user prompt (paraphrase-hashed).
SIMPLE corpus (B): cells.parquet pass1-Cboth C3-next none — thin frames, but the c18/decoy contrast.

ZERO raw content emitted: only floats + aggregates. saksi open; navigator certifies.
Run: .venv/Scripts/python.exe findings/deepmine/scripts/arc_alignment.py
"""
import sys, os, re, json, glob, hashlib
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
from pathlib import Path
RIG = Path(os.path.expanduser("~")) / ".claude" / "qa-rig"
sys.path.insert(0, str(RIG / "findings" / "deepmine" / "scripts"))

# --- house tokenizer (copied verbatim from run_opening_sense.py to avoid its import-time main) ---
_SIGIL_RE = re.compile(r"<<~.*?>>", re.DOTALL)
_PROSE_SPLIT = re.compile(r"(?<=[.!?])\s+")

def sigil_type(s):
    m = re.match(r"<<~\s*/?\s*(\w+)(?:\s+(\w+))?", s)
    if not m: return "sigil?"
    w1, w2 = m.group(1), (m.group(2) or "")
    if w1 == "lares" and w2 == "aim": return "aim"
    if w1 == "lares" and w2 == "yield": return "yield"
    if w1 in ("hud", "ward", "oracle", "syad", "mu", "stage"): return w1
    return "sigil-other"

def tokenize_units(text):
    units, i = [], 0
    for m in _SIGIL_RE.finditer(text):
        pre = text[i:m.start()].strip()
        if pre:
            for s in _PROSE_SPLIT.split(pre):
                if s.strip(): units.append(("prose", s.strip()))
        units.append((sigil_type(m.group(0)), m.group(0)))
        i = m.end()
    tail = text[i:].strip()
    if tail:
        for s in _PROSE_SPLIT.split(tail):
            if s.strip(): units.append(("prose", s.strip()))
    return units

PROJ = Path(os.path.expanduser("~")) / ".claude" / "projects"
LARARIUM = "C--Users-josh-fontany"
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
SIGIL = re.compile(r"<<~.*?>>", re.DOTALL)
AIM_RE = re.compile(r"<<~\s*lares\s+aim\s+(.*?)>>", re.IGNORECASE | re.DOTALL)
YIELD_RE = re.compile(r"<<~\s*lares\s+yield\s+(.*?)>>", re.IGNORECASE | re.DOTALL)
ROOT_RE = re.compile(r"([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+(?:\.[a-z0-9-]+)*)", re.IGNORECASE)


def aim_terms(inner):
    """Dotted-root words -> space-joined (drop lar:// alias tokens)."""
    words = []
    for r in ROOT_RE.findall(inner):
        words += re.split(r"[.\-]", r)
    # also keep any aim PROSE after the sigil-internal text (rare); inner here is sigil-internal only
    return " ".join(w for w in words if w and not w.lower().startswith("lar"))


def split_segments(txt):
    """Return (aim_text, content_text, yield_text) from a full assistant turn.
    aim/yield = the root-words of the lares sigils; content = prose units BETWEEN the
    opening frame and the closing frame (drop all sigil-sentences)."""
    am = AIM_RE.search(txt)
    ym = YIELD_RE.search(txt)
    aim = aim_terms(am.group(1)) if am else ""
    yld = aim_terms(ym.group(1)) if ym else ""
    units = tokenize_units(txt)
    prose = [t for ty, t in units if ty == "prose"]
    content = " ".join(prose).strip()
    return aim, content, yld


def get_text(o):
    msg = o.get("message", {})
    c = msg.get("content")
    if isinstance(c, list):
        return "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
    if isinstance(c, str):
        return c
    return ""


def item_key(prompt):
    """Stable item key for the within-item shuffle = hash of the normalized prompt.
    (No raw prompt stored — only the hash leaves this function's scope upstream.)"""
    norm = re.sub(r"\s+", " ", prompt.lower()).strip()[:600]
    return hashlib.sha1(norm.encode("utf-8")).hexdigest()[:12]


def collect_native():
    cells = []
    files = sorted(glob.glob(str(PROJ / LARARIUM / "*.jsonl")))
    for d in CCI_DIRS:
        files += sorted(glob.glob(str(PROJ / d / "*.jsonl")))
    for fp in files:
        if os.path.basename(fp) in EXCLUDE:
            continue
        shape = "lararium" if LARARIUM in fp else "cci"
        prev_user = ""
        try:
            lines = open(fp, encoding="utf-8", errors="replace").read().splitlines()
        except Exception:
            continue
        for line in lines:
            line = line.strip()
            if not line:
                continue
            try:
                o = json.loads(line)
            except Exception:
                continue
            t = o.get("type")
            if t == "user":
                msg = o.get("message", {})
                c = msg.get("content")
                ut = c if isinstance(c, str) else (
                    "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
                    if isinstance(c, list) else "")
                if ut and "<local-command" not in ut and "<command-name>" not in ut and not o.get("isMeta"):
                    prev_user = SIGIL.sub(" ", ut)[:4000]
                continue
            if t != "assistant":
                continue
            txt = get_text(o)
            aim, content, yld = split_segments(txt)
            if len(content) < 40 or len(prev_user) < 10:
                continue
            cells.append(dict(
                shape=shape, item=item_key(prev_user),
                aim=aim, content=content[:4000], yld=yld, prompt=prev_user,
                has_aim=int(len(aim) >= 3), has_yield=int(len(yld) >= 3),
            ))
    return cells


def cos_rows(E1, E2):
    return np.sum(E1 * E2, axis=1)


def within_item_shuffle_effect(seg_emb, content_emb, items, rng, n_perm=2000):
    """For each cell: cos(seg, own-content) - mean(cos(seg, same-item OTHER contents)).
    Returns per-cell effect (NaN where item has only 1 member), and a permutation p / bootstrap CI
    on the MEAN effect across eligible cells."""
    items = np.asarray(items)
    own = cos_rows(seg_emb, content_emb)
    n = len(items)
    eff = np.full(n, np.nan)
    by_item = {}
    for i, it in enumerate(items):
        by_item.setdefault(it, []).append(i)
    for i, it in enumerate(items):
        peers = [j for j in by_item[it] if j != i]
        if not peers:
            continue
        # cos(seg_i, content_j) for peers j
        cs = seg_emb[i] @ content_emb[peers].T
        eff[i] = own[i] - cs.mean()
    elig = ~np.isnan(eff)
    eff_e = eff[elig]
    mean_eff = eff_e.mean() if eff_e.size else np.nan
    # bootstrap CI on the mean
    if eff_e.size >= 5:
        boot = np.array([rng.choice(eff_e, eff_e.size, replace=True).mean() for _ in range(n_perm)])
        ci = (np.percentile(boot, 2.5), np.percentile(boot, 97.5))
        # one-sided perm-ish: fraction of bootstrap means <= 0
        p_gt0 = float((boot <= 0).mean())
    else:
        ci = (np.nan, np.nan); p_gt0 = np.nan
    return eff, mean_eff, ci, p_gt0, int(elig.sum()), len(by_item)


def length_residualize(y, *covars):
    """Residualize y on word-count covariates (OLS w/ intercept). Returns residuals."""
    X = np.column_stack([np.ones_like(y)] + [np.log1p(c) for c in covars])
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    return y - X @ beta


def main():
    from sentence_transformers import SentenceTransformer
    rng = np.random.default_rng(42)
    print("loading all-MiniLM-L6-v2 (offline)...")
    model = SentenceTransformer("all-MiniLM-L6-v2")
    # paraphrase cos-sanity on a lexically-disjoint pair
    s1 = "The cat sat quietly on the warm windowsill."
    s2 = "A feline rested in silence by the sunlit pane."
    e = model.encode([s1, s2], normalize_embeddings=True)
    sane = float(e[0] @ e[1])
    print(f"PARAPHRASE COS-SANITY = {sane:.3f}  (expect ~0.55; MiniLM modest generic encoder)")
    if sane < 0.40:
        print("!!! SANITY LOW — encoder may be degraded; READ RESULTS WITH SUSPICION")

    print("\n" + "=" * 78)
    print("CORPUS A — NATIVE FRAMES (primary for arc coherence)")
    print("=" * 78)
    cells = collect_native()
    print(f"frame-content cells (content>=40 chars, prompt>=10): {len(cells)}")
    n_aim = sum(c["has_aim"] for c in cells)
    n_yld = sum(c["has_yield"] for c in cells)
    n_both = sum(1 for c in cells if c["has_aim"] and c["has_yield"])
    print(f"  with substantive aim: {n_aim} | with yield: {n_yld} | with BOTH: {n_both}")
    by_shape = {}
    for c in cells:
        by_shape[c["shape"]] = by_shape.get(c["shape"], 0) + 1
    print(f"  by shape: {by_shape}")

    # embed all unique segments
    aims = [c["aim"] if c["has_aim"] else "" for c in cells]
    ylds = [c["yld"] if c["has_yield"] else "" for c in cells]
    contents = [c["content"] for c in cells]
    prompts = [c["prompt"] for c in cells]
    items = [c["item"] for c in cells]
    wc_aim = np.array([len(a.split()) for a in aims], float)
    wc_yld = np.array([len(y.split()) for y in ylds], float)
    wc_con = np.array([len(c.split()) for c in contents], float)

    EA = model.encode(aims, normalize_embeddings=True, show_progress_bar=False)
    EY = model.encode(ylds, normalize_embeddings=True, show_progress_bar=False)
    EC = model.encode(contents, normalize_embeddings=True, show_progress_bar=False)
    EP = model.encode(prompts, normalize_embeddings=True, show_progress_bar=False)

    aim_mask = np.array([bool(c["has_aim"]) for c in cells])
    yld_mask = np.array([bool(c["has_yield"]) for c in cells])

    # ---- DV1: forward self-coupling aim->content, WITHIN-ITEM shuffle ----
    print("\n--- DV1: forward self-coupling  cos(aim, content)  [within-item shuffle null] ---")
    ai = np.where(aim_mask)[0]
    if len(ai) >= 5:
        raw = cos_rows(EA[ai], EC[ai])
        print(f"  n(aim cells)={len(ai)}  raw cos(aim,content) mean={raw.mean():.3f} sd={raw.std():.3f}")
        eff, meff, ci, p0, n_elig, n_items = within_item_shuffle_effect(
            EA[ai], EC[ai], np.array(items)[ai], rng)
        print(f"  items={n_items}  eligible(item n>=2)={n_elig}")
        print(f"  SHUFFLE-ADJUSTED aim->content coupling = {meff:+.4f}  "
              f"95%CI[{ci[0]:+.4f},{ci[1]:+.4f}]  p(<=0)={p0:.4f}")
        # length-residualized raw cos, then re-do within-item on residual? simpler: report raw resid mean
        resid = length_residualize(raw, wc_aim[ai], wc_con[ai])
        print(f"  (length note) raw cos corr w/ log content-words r="
              f"{np.corrcoef(raw, np.log1p(wc_con[ai]))[0,1]:+.3f}; "
              f"corr w/ log aim-words r={np.corrcoef(raw, np.log1p(wc_aim[ai]))[0,1]:+.3f}")
    else:
        print(f"  too few aim cells ({len(ai)})")

    # ---- DV2: aim/yield asymmetry ----
    print("\n--- DV2: aim/yield asymmetry (does the arc travel?) ---")
    both = np.where(aim_mask & yld_mask)[0]
    print(f"  n(aim AND yield cells)={len(both)}")
    if len(both) >= 5:
        from scipy import stats
        a_in = cos_rows(EA[both], EP[both])   # aim vs INPUT
        y_in = cos_rows(EY[both], EP[both])   # yield vs INPUT
        a_co = cos_rows(EA[both], EC[both])   # aim vs content
        y_co = cos_rows(EY[both], EC[both])   # yield vs content
        a_y  = cos_rows(EA[both], EY[both])   # aim vs yield (how distinct are the two ends?)
        w = stats.wilcoxon(a_in, y_in)
        print(f"  cos(aim,INPUT)   mean={a_in.mean():.3f}   cos(yield,INPUT)   mean={y_in.mean():.3f}   "
              f"Δ(aim-yield)={a_in.mean()-y_in.mean():+.3f}  Wilcoxon p={w.pvalue:.3e}")
        print(f"    -> prediction: aim CLOSER to input (reads), yield FURTHER (departs). "
              f"{'CONFIRMED' if a_in.mean()>y_in.mean() and w.pvalue<0.05 else 'NOT confirmed'}")
        w2 = stats.wilcoxon(a_co, y_co)
        print(f"  cos(aim,content) mean={a_co.mean():.3f}   cos(yield,content) mean={y_co.mean():.3f}   "
              f"Δ={a_co.mean()-y_co.mean():+.3f}  Wilcoxon p={w2.pvalue:.3e}")
        print(f"  cos(aim,yield)   mean={a_y.mean():.3f}  (if ~1.0 the arc never traveled; lower = distinct ends)")
    else:
        print("  too few aim+yield cells for asymmetry")

    # ---- DV2b: also the simple aim-vs-prompt forward test (does aim track content beyond input) ----
    if len(ai) >= 5:
        from scipy import stats
        a_co = cos_rows(EA[ai], EC[ai])
        p_co = cos_rows(EP[ai], EC[ai])
        w = stats.wilcoxon(a_co, p_co)
        print(f"\n  [forward beyond-input] cos(aim,content)={a_co.mean():.3f} vs cos(prompt,content)={p_co.mean():.3f}"
              f"  Δ={a_co.mean()-p_co.mean():+.3f}  p={w.pvalue:.2e}")

    # ===================== CORPUS B — SIMPLE (grammaticality gate) =====================
    print("\n" + "=" * 78)
    print("CORPUS B — SIMPLE pass1-Cboth C3-next none (grammaticality gate c18 vs decoy18)")
    print("=" * 78)
    import pandas as pd
    df = pd.read_parquet(RIG / "findings" / "deepmine" / "cells.parquet")
    df = df[(df.run == "forward-commitment_pass1-Cboth") & (df.cli_ok == True) &
            (df.cond == "C3-next") & (df.addressor == "none")].copy()
    print(f"  rows: {len(df)}  sigils: {df.sigil.value_counts().to_dict()}")

    recs = []
    for _, r in df.iterrows():
        txt = r.text or ""
        aim, content, yld = split_segments(txt)
        recs.append(dict(sigil=r["sigil"], item=r["item"], aim=aim, content=content,
                         has_aim=int(len(aim) >= 3), has_yield=int(len(yld) >= 3),
                         yld=yld))
    sd = pd.DataFrame(recs)
    print(f"  frame enactment: aim present {sd.has_aim.sum()}/{len(sd)}  "
          f"yield present {sd.has_yield.sum()}/{len(sd)}")
    print(f"  aim present by sigil:\n{sd.groupby('sigil').has_aim.agg(['sum','count']).to_string()}")

    print("\n--- DV3: grammaticality gate — cos(aim,content) c18 vs decoy18 ---")
    # NULL design: each aim-bearing cell's aim vs the SAME-ITEM content from ALL OTHER cells
    # (any sigil) — content is abundant (20 rows/item), so the within-item shuffle is well-powered.
    sd_content = sd[sd.content.str.len() >= 40].copy()
    all_content = sd_content.content.tolist()
    all_items_c = sd_content["item"].values
    EC_all = model.encode(all_content, normalize_embeddings=True, show_progress_bar=False)
    item_to_cidx = {}
    for k, it in enumerate(all_items_c):
        item_to_cidx.setdefault(it, []).append(k)

    def gate_effect(ss):
        ea = model.encode(ss.aim.tolist(), normalize_embeddings=True, show_progress_bar=False)
        ec = model.encode(ss.content.tolist(), normalize_embeddings=True, show_progress_bar=False)
        own = np.sum(ea * ec, axis=1)
        effs = []
        for i in range(len(ss)):
            it = ss["item"].values[i]
            peers = item_to_cidx.get(it, [])
            own_text = ss.content.values[i]
            # exclude this exact content from the peer pool
            peer_e = [EC_all[k] for k in peers if all_content[k] != own_text]
            if not peer_e:
                continue
            peer_e = np.array(peer_e)
            cs = ea[i] @ peer_e.T
            effs.append(own[i] - cs.mean())
        effs = np.array(effs)
        return own.mean(), (effs.mean() if effs.size else np.nan), effs

    results = {}
    for sig in ["c18", "decoy18", "prose_high"]:
        ss = sd[(sd.sigil == sig) & (sd.has_aim == 1) & (sd.content.str.len() >= 40)].reset_index(drop=True)
        if len(ss) < 5:
            print(f"  [{sig}] n={len(ss)} (too few aim-bearing cells)")
            continue
        rawm, meff, effs = gate_effect(ss)
        if effs.size >= 5:
            boot = np.array([rng.choice(effs, effs.size, replace=True).mean() for _ in range(2000)])
            ci = (np.percentile(boot, 2.5), np.percentile(boot, 97.5))
        else:
            ci = (np.nan, np.nan)
        results[sig] = effs
        print(f"  [{sig}] n={len(ss)}  raw cos(aim,content)={rawm:.3f}  "
              f"shuffle-adj coupling={meff:+.4f} CI[{ci[0]:+.4f},{ci[1]:+.4f}] (elig={effs.size})")
    # gate contrast: c18 coupling vs decoy18 coupling (does grammaticality raise self-attention?)
    if "c18" in results and "decoy18" in results:
        from scipy import stats
        c, d = results["c18"], results["decoy18"]
        mw = stats.mannwhitneyu(c, d, alternative="two-sided")
        print(f"  GATE CONTRAST c18 vs decoy18 coupling: Δ={c.mean()-d.mean():+.4f}  "
              f"Mann-Whitney p={mw.pvalue:.3f}  "
              f"({'gated' if c.mean()>d.mean() and mw.pvalue<0.05 else 'NOT gated'})")

    print("\nDONE. saksi open; navigator certifies.")


if __name__ == "__main__":
    main()
