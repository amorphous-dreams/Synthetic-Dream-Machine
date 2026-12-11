# <<~ aka lar:///panel.lean.overcollapse/@lares/v0.1/harness/corpus-panel-lean >>
# corpus_panel_lean — the HUNG overcollapse panel, rebuilt LEAN (regex-only; reuses overcollapse_detect's calibrated
# observer-logic — OBSERVER_MARKS/observer_status/_strip_markup — but SENTENCE-scoped, skipping the slow UDPipe
# clause-precision; labeled a proxy). Answers the two headlines the talk-story raised:
#   (1) WARD-EFFECT: does the boot (C1-raw vs boot conditions) REDUCE overcollapse/observer-erasure?
#   (2) PERSON-AXIS: does LARES overcollapse MORE than HUMAN (the narration/third-person-past finding predicts it)?
import sys, re, json, glob
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import overcollapse_detect as oc
from voice_basins_unified import collect
from collections import defaultdict

COPULA = re.compile(r"\b(is|are|was|were|be|been|being|am)\b|\b\w+('s|'re)\b", re.I)

def lean_oc(text):
    clean = oc._strip_markup(text)
    words = max(len(re.findall(r"[A-Za-z']+", clean)), 1)
    cop = erased = 0
    for s in re.split(r"(?<=[.!?])\s+", clean):
        c = len(COPULA.findall(s))
        if not c: continue
        cop += c
        try: st = oc.observer_status(s)
        except Exception: st = "ERASED"
        if str(st).lower().startswith("eras") or st is False: erased += c
    return {"overcollapse_per100w": 100.0 * erased / words,
            "copula_per100w": 100.0 * cop / words,
            "redemption_rate": (cop - erased) / cop if cop else 0.0,
            "observer_mark_per100w": 100.0 * len(oc.OBSERVER_MARKS.findall(clean)) / words}

def agg(texts, cap=1500):
    if len(texts) > cap: texts = [texts[i] for i in np.linspace(0, len(texts)-1, cap).astype(int)]
    ms = [lean_oc(t) for t in texts if len(t) >= 120]
    return {k: float(np.mean([m[k] for m in ms])) for k in ms[0]} if ms else {}

def main():
    # PART 1 — WARD-EFFECT DOSE-RESPONSE: pre-SYAD gens by ALL conditions (C4-placebo = specificity control)
    by = defaultdict(list)
    for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
        parts = f.replace("\\", "/").split("/"); ci = [p for p in parts if p.startswith("C") and "-" in p and len(p) <= 12]
        if not ci: continue
        try: t = json.load(open(f, encoding="utf-8")).get("raw") or ""
        except: continue
        if len(t) >= 120: by[ci[0]].append(t)
    order = ["C1-raw", "C4-placebo", "C2-prior", "C3-current", "C3-next", "C5-scaffold"]
    conds = [c for c in order if c in by]
    print("\n=== LEAN OVERCOLLAPSE PANEL (regex-only, sentence-scoped proxy) ===")
    print("\n  (1) WARD-EFFECT DOSE-RESPONSE — by condition (C1-raw=baseline, C4-placebo=nonsense-preamble control):")
    profs = {c: agg(by[c]) for c in conds}
    base = profs.get("C1-raw", {})
    print(f"    {'condition':14}{'overcollapse':>13}{'ΔvsC1':>9}{'copula':>9}{'obs-mark':>9}{'n':>7}")
    for c in conds:
        p = profs[c]; d = p.get("overcollapse_per100w", 0) - base.get("overcollapse_per100w", 0)
        print(f"    {c:14}{p.get('overcollapse_per100w',0):>13.3f}{d:>+9.3f}{p.get('copula_per100w',0):>9.3f}"
              f"{p.get('observer_mark_per100w',0):>9.3f}{len(by[c]):>7}")
    pl = profs.get("C4-placebo", {}).get("overcollapse_per100w")
    rb = [profs[c].get("overcollapse_per100w") for c in ("C2-prior", "C3-current", "C3-next", "C5-scaffold") if c in profs]
    if pl is not None and rb:
        spec = "SPECIFIC (real boot reduces below placebo)" if np.mean(rb) < pl else "NON-SPECIFIC (placebo reduces too — just preamble-presence)"
        print(f"    SPECIFICITY: real-boot mean overcollapse={np.mean(rb):.3f} vs placebo={pl:.3f} -> {spec}")

    # PART 2 — PERSON-AXIS: human-authored vs Lares-output overcollapse
    units, src = collect("paragraph", "all")
    grp = defaultdict(list)
    for u, s in zip(units, src): grp[s.split(":")[0]].append(u)
    print("\n  (2) PERSON-AXIS — overcollapse by source (does Lares overcollapse more than human?):")
    print(f"    {'source':10}{'overcollapse':>13}{'copula':>9}{'redempt':>9}{'obs-mark':>9}{'n':>7}")
    profs = {}
    for s in ("human", "lares"):
        profs[s] = agg(grp[s]); p = profs[s]
        print(f"    {s:10}{p.get('overcollapse_per100w',0):>13.3f}{p.get('copula_per100w',0):>9.3f}"
              f"{p.get('redemption_rate',0):>9.3f}{p.get('observer_mark_per100w',0):>9.3f}{len(grp[s]):>7}")
    if "human" in profs and "lares" in profs:
        d = profs["lares"].get("overcollapse_per100w", 0) - profs["human"].get("overcollapse_per100w", 0)
        print(f"    Δ(lares-human) overcollapse = {d:+.3f}  ({'LARES overcollapses MORE (narration-finding holds)' if d>0 else 'human overcollapses more'})")
    print("\n  (proxy: sentence-scoped, not UDPipe-clause-scoped; reuses overcollapse_detect observer-logic. EXPLORATORY.)")

if __name__ == "__main__":
    main()
