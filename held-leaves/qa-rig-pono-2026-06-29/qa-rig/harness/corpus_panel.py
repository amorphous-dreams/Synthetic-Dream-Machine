# <<~ aka lar:///panel.sweeps.corpus/@lares/v0.1/harness/corpus-panel >>
# corpus_panel — point the CALIBRATED TOOLS (all text-applicable) at the expanded pre-SYAD CONDITION-CONTROLLED
# corpus (C1-raw=no-boot baseline -> C2-prior/C3-current/C3-next/C4-placebo/C5-scaffold). Each instrument measures a
# different ontology layer; the controlled design (same items/seeds/model=claude-haiku) makes C1-raw the clean
# baseline. HEADLINE: does the boot REDUCE observer-erasure/overcollapse (the L-Prime ward's core claim)?
# Session-level tools (drift/ooda/lar-uri/lar-churn) need turn-sequences -> N/A to single-response gens (noted).
import sys, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
from collections import defaultdict

# calibrated instruments with importable per-text functions
import overcollapse_detect as oc
try: import register_scan as rs
except Exception: rs = None

def cond_of(path):
    parts = path.replace(os.sep, "/").split("/")
    ci = [p for p in parts if p.startswith("C") and "-" in p and len(p) <= 12]
    return ci[0] if ci else None

def collect(cap=500):
    by = defaultdict(list)
    for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
        c = cond_of(f)
        if not c: continue
        if len(by[c]) >= cap * 3: continue
        try: o = json.load(open(f, encoding="utf-8"))
        except: continue
        t = o.get("raw") or ""
        if len(t) >= 120: by[c].append(t)
    # stride-sample to cap
    for c in by:
        if len(by[c]) > cap:
            idx = np.linspace(0, len(by[c]) - 1, cap).astype(int)
            by[c] = [by[c][i] for i in idx]
    return by

def metrics(text):
    m = {}
    fd = vct.features(text)
    for k in ("red_sigil_dens", "red_glyph_any", "red_arrow_uni", "hedge", "boost", "mean_sent", "p_1sg", "ttr_mattr"):
        m[k] = fd[k]
    try:
        sc = oc.scan_text(text, aperture="beat")
        for k, v in sc.items():
            if isinstance(v, (int, float)): m["oc_" + k] = float(v)
    except Exception as e:
        m["oc_err"] = 1.0
    if rs is not None:
        for fn in ("scan_text", "analyze", "scan"):
            if hasattr(rs, fn):
                try:
                    r = getattr(rs, fn)(text)
                    if isinstance(r, dict):
                        for k, v in r.items():
                            if isinstance(v, (int, float)): m["rs_" + k] = float(v)
                    break
                except Exception: pass
    return m

def main():
    by = collect()
    order = ["C1-raw", "C2-prior", "C3-current", "C3-next", "C4-placebo", "C5-scaffold"]
    conds = [c for c in order if c in by] + [c for c in by if c not in order]
    prof = {}
    for c in conds:
        ms = [metrics(t) for t in by[c]]
        keys = set().union(*[set(d) for d in ms]) if ms else set()
        prof[c] = {k: np.mean([d[k] for d in ms if k in d]) for k in keys}
    # headline metrics in display order
    show = ["oc_overcollapse_per100w", "oc_observer_mark_density_per100w", "oc_redemption_rate",
            "red_sigil_dens", "red_glyph_any", "hedge", "boost", "mean_sent", "ttr_mattr"]
    show = [k for k in show if any(k in prof[c] for c in conds)] + \
           sorted(k for c in conds for k in prof[c] if k not in show and (k.startswith("rs_") or k.startswith("oc_")))
    print(f"\n=== CALIBRATED PANEL across the controlled corpus (n/cond: " +
          ", ".join(f"{c}={len(by[c])}" for c in conds) + ") ===")
    base = "C1-raw" if "C1-raw" in prof else conds[0]
    hdr = f"  {'metric':34}" + "".join(f"{c.replace('-',''):>11}" for c in conds)
    print(hdr); print("  " + "-" * (len(hdr) - 2))
    for k in dict.fromkeys(show):
        row = f"  {k:34}"
        for c in conds:
            v = prof[c].get(k)
            row += f"{v:>11.3f}" if v is not None else f"{'—':>11}"
        print(row)
    # boot-effect deltas vs C1-raw on the headline ward metric
    if base in prof:
        print(f"\n  WARD-EFFECT (Δ vs {base}) on overcollapse_per100w (negative = boot REDUCES observer-erasure):")
        b = prof[base].get("oc_overcollapse_per100w")
        for c in conds:
            v = prof[c].get("oc_overcollapse_per100w")
            if v is not None and b is not None and c != base:
                print(f"    {c:12} {v-b:+.3f}  ({'ward reduces' if v<b else 'raises'})")
    print("\n  (session-level tools — drift/ooda/lar-uri/lar-churn — need turn-sequences; N/A to single-response gens.)")

if __name__ == "__main__":
    main()
