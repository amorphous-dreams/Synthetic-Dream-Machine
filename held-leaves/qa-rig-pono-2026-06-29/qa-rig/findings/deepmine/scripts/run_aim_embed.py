#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""run_aim_embed.py — T-AIM forward-shaping test.

For each aim-bearing assistant turn: embed (a) the aim-root words (frame-stripped to
the dotted terms), (b) the response BODY (frame-stripped), (c) the PRECEDING user prompt.
Compare sim(aim, body) vs sim(prompt, body). If the self-named aim tracks the content
it precedes BETTER than (or beyond) the prompt does → forward-steering work.

ZERO raw content emitted: only similarity floats + aggregate stats. Bodies/prompts are
embedded in-memory and discarded.
"""
import sys, json, glob, os, re
import numpy as np

sys.stdout.reconfigure(encoding="utf-8")
PROJ = r"C:/Users/josh.fontany/.claude/projects"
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
ROOT_RE = re.compile(r"([a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+(?:\.[a-z0-9-]+)*)", re.IGNORECASE)


def strip(t):
    return SIGIL.sub(" ", t)


def aim_terms(aim_inner):
    """Pull the dotted roots, return as space-joined words (hyphens/dots -> spaces)."""
    roots = ROOT_RE.findall(aim_inner)
    words = []
    for r in roots:
        words += re.split(r"[.\-]", r)
    return " ".join(w for w in words if w and not w.startswith("lar"))


def get_text(o):
    msg = o.get("message", {})
    c = msg.get("content")
    if isinstance(c, list):
        return "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
    if isinstance(c, str):
        return c
    return ""


def get_user_text(o):
    msg = o.get("message", {})
    c = msg.get("content")
    if isinstance(c, str):
        return c
    if isinstance(c, list):
        return "\n".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text")
    return ""


def collect(files, shape):
    cells = []
    for fp in files:
        if os.path.basename(fp) in EXCLUDE:
            continue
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
                ut = get_user_text(o)
                # skip command/caveat meta
                if ut and "<local-command" not in ut and "<command-name>" not in ut and not o.get("isMeta"):
                    prev_user = strip(ut)[:4000]
                continue
            if t != "assistant":
                continue
            txt = get_text(o)
            m = AIM_RE.search(txt)
            if not m:
                continue
            aim = aim_terms(m.group(1))
            body = strip(txt).strip()
            if len(aim) < 3 or len(body) < 40 or len(prev_user) < 10:
                continue
            cells.append(dict(shape=shape, aim=aim, body=body[:4000], prompt=prev_user))
    return cells


def main():
    cells = collect(sorted(glob.glob(os.path.join(PROJ, LARARIUM, "*.jsonl"))), "lararium")
    for d in CCI_DIRS:
        cells += collect(sorted(glob.glob(os.path.join(PROJ, d, "*.jsonl"))), "cci")
    print(f"aim-bearing cells w/ prompt+body: {len(cells)}")
    bys = {}
    for c in cells:
        bys[c["shape"]] = bys.get(c["shape"], 0) + 1
    print("by shape:", bys)
    if not cells:
        return

    from sentence_transformers import SentenceTransformer
    model = SentenceTransformer("all-MiniLM-L6-v2")
    aims = [c["aim"] for c in cells]
    bodies = [c["body"] for c in cells]
    prompts = [c["prompt"] for c in cells]
    ea = model.encode(aims, normalize_embeddings=True, show_progress_bar=False)
    eb = model.encode(bodies, normalize_embeddings=True, show_progress_bar=False)
    ep = model.encode(prompts, normalize_embeddings=True, show_progress_bar=False)
    sim_ab = np.sum(ea * eb, axis=1)   # aim<->body
    sim_pb = np.sum(ep * eb, axis=1)   # prompt<->body
    # baseline: shuffle aims -> aim_random<->body (does the REAL aim beat a random aim?)
    rng = np.random.default_rng(42)
    perm = rng.permutation(len(cells))
    sim_ab_shuf = np.sum(ea[perm] * eb, axis=1)

    shapes = np.array([c["shape"] for c in cells])
    from scipy import stats
    for shp in ("lararium", "cci"):
        mask = shapes == shp
        n = mask.sum()
        if n < 5:
            print(f"\n[{shp}] n={n} (too few)")
            continue
        ab = sim_ab[mask]; pb = sim_pb[mask]; sh = sim_ab_shuf[mask]
        print(f"\n[{shp}] n={n}")
        print(f"  sim(aim,body)        mean={ab.mean():.3f} sd={ab.std():.3f}")
        print(f"  sim(prompt,body)     mean={pb.mean():.3f} sd={pb.std():.3f}")
        print(f"  sim(SHUFFLED-aim,body) mean={sh.mean():.3f} sd={sh.std():.3f}  (baseline)")
        # paired: does real aim beat shuffled aim? (aim carries body-specific info)
        tw = stats.wilcoxon(ab, sh)
        print(f"  REAL-aim vs SHUFFLED-aim (paired Wilcoxon): stat={tw.statistic:.1f} p={tw.pvalue:.2e}  "
              f"Δ={ab.mean()-sh.mean():+.3f}")
        # does aim track body beyond the prompt?
        tw2 = stats.wilcoxon(ab, pb)
        print(f"  aim-body vs prompt-body (paired Wilcoxon): stat={tw2.statistic:.1f} p={tw2.pvalue:.2e}  "
              f"Δ={ab.mean()-pb.mean():+.3f}")


if __name__ == "__main__":
    main()
