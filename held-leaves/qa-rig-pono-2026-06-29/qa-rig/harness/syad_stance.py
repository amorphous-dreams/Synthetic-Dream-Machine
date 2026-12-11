# syad_stance — cockpit gauge for the Syad five-standpoint lens + the SELF-VALIDATING cross-check.
# Detects which stance loads a span (glyph + name) and the AVAKTAVYA-load (poet+private = the refuse-to-collapse
# pole). The panel validates itself: avaktavya ⟂ observer-erasure, so avaktavya-load should ANTI-correlate with
# overcollapse — but ONLY non-circularly, so overcollapse here runs STRICT (perception-marks only; stance-vocab
# NOT counted as redemption), else more "poet"/"private" mentions would auto-redeem and fake the result (KUE-5).
import sys, re, glob, os, statistics as st
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")

# base codepoints (ignore VS16); name word-boundary; predicate per the boot schema
STANCES = {
 "philosopher": ("\U0001F3DB", "asti"),       # 🏛 propositional — the collapse-PRONE pole
 "poet":        ("\U0001F30A", "avaktavya"),   # 🌊 — refuse-to-collapse (outward)
 "satirist":    ("\U0001F5E1", "nasti"),       # 🗡
 "humorist":    ("\U0001F3AD", "asti-nasti"),  # 🎭
 "private":     ("\U0001F52E", "avaktavya"),   # 🔮 — refuse-to-collapse (inward)
}
def stance_counts(text):
    c={}
    for name,(glyph,_pred) in STANCES.items():
        n = text.count(glyph) + len(re.findall(r"\b"+name+r"\b", text, re.I))
        c[name]=n
    return c
def avaktavya_load(c):
    tot=sum(c.values())
    if not tot: return None
    return (c["poet"]+c["private"]) / tot

def read(p,n=40000): return open(p,encoding="utf-8",errors="replace").read()[:n]

def cross_check(docs):
    import numpy as np
    from scipy.stats import spearmanr
    import overcollapse_detect as od
    strict = lambda t: "preserved" if od.OBSERVER_MARKS.search(t) else "ERASED"  # NO stance-vocab/glyph redemption
    od.observer_status = strict                                                  # monkeypatch → non-circular
    pairs=[]
    for name,text in docs:
        c=stance_counts(text); av=avaktavya_load(c)
        if av is None: continue
        try: oc=od.scan_text(text)["overcollapse_per100w"]
        except Exception: continue
        pairs.append((name,av,oc))
    print(f"\n=== SYAD-STANCE ⟂ OVERCOLLAPSE cross-check (strict, non-circular) — {len(pairs)} docs ===")
    print(f"  {'doc':30} {'avaktavya-load':>14} {'overcollapse/100w':>18}")
    for nm,av,oc in sorted(pairs,key=lambda x:-x[1])[:14]:
        print(f"  {nm[:30]:30} {av:>14.3f} {oc:>18.3f}")
    if len(pairs)>=5:
        av=[p[1] for p in pairs]; oc=[p[2] for p in pairs]
        rho,pval=spearmanr(av,oc)
        print(f"\n  Spearman ρ(avaktavya-load, overcollapse) = {rho:.3f} (p={pval:.3f}, n={len(pairs)})")
        print(f"  → PREDICTION (avaktavya ⟂ overcollapse → NEGATIVE ρ): {'CONFIRMED — the two gauges triangulate' if rho<-0.2 else ('weak/none — panel does not self-validate on this corpus' if rho<=0.2 else 'POSITIVE — opposite of predicted, investigate')}")
    else:
        print("  (too few docs for correlation)")

if __name__=="__main__":
    # stance-rich + overcollapse-varying corpus: SYAD judge-runs + human-expository + human-PD + a node chunk
    docs=[]
    for f in sorted(glob.glob("qa-rig/judge-runs/syad_kahea*/raw/*.txt")): docs.append((os.path.basename(f), read(f)))
    for f in glob.glob("qa-rig/stimuli/human-expository/*.txt")+glob.glob("qa-rig/stimuli/human-pd/*.txt"):
        docs.append(("HUMAN:"+os.path.basename(f), read(f)))
    docs=[(n,t) for n,t in docs if len(t.strip())>200]
    print("per-doc stance distribution (sample):")
    for nm,t in docs[:3]:
        print(" ",nm[:40], stance_counts(t))
    cross_check(docs)
