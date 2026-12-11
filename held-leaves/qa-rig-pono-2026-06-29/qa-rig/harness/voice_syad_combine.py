# <<~ aka lar:///channels.combine.syad/@lares/v0.1/harness/voice-syad-combine >>
# voice_syad_combine — combine the residualization knobs with the SYAD TOOLS (operator: "force-multipliers... combine
# with Syad... more knobs in combination"). Reframed under F55's discipline: the Syad/Mu instruments are a NEW FEATURE
# CHANNEL (stance-standpoint, avaktavya-load, Mu-glyph, interrobang) — the SEMANTIC axes function-words can't reach (the
# input-change F55 endorsed), NOT more attenuation-knobs on the faint function-word signal. TEST: does a SYAD-inclusive
# channel-combination raise Voice-recovery (ARI vs surfaced-name marker) RELIABLY ACROSS SPLITS (held-out gate, F55) —
# or is the whole available feature-space still too faint? Voice-name head STRIPPED so the marker can't leak.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_lagrange as vl
import voice_cluster_test as vct
import syad_stance as ss
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score
from collections import Counter

HEAD_STRIP = re.compile(r"^\s*\*\*[^*]+\*\*\s*[—:\-]?\s*|^\s*[A-Z][\w-]+\s*\([^)]+\)\s*:?\s*|^\s*[A-Z][\w-]+:\s*")
MU = re.compile(r"[\U0001F702\U0001F704\U0001F701\U0001F703\U0001F70D]")
INTERRO = re.compile(r"‽|\?!|!\?")
RNG = np.random.default_rng(0)

def channels(body):
    fd = vct.features(body)
    nw = max(len(re.findall(r"[A-Za-z']+", body)), 1)
    func = {k: fd[k] for k in fd if k.startswith("fw_")}
    surf = {k: fd[k] for k in ("mean_sent", "sd_sent", "hedge", "boost", "p_1sg", "p_2", "p_we", "ttr_mattr",
                               "p_comma", "p_semi", "p_colon", "p_q", "p_dash")}
    red = {k: fd[k] for k in fd if k.startswith("red_")}
    sc = ss.stance_counts(body)
    syad = {f"syad_{k}": sc.get(k, 0) / nw * 100 for k in ("philosopher", "poet", "satirist", "humorist", "private")}
    syad["avaktavya"] = float(ss.avaktavya_load(sc) or 0.0)
    syad["mu_glyph"] = len(MU.findall(body)) / nw * 100
    syad["interrobang"] = len(INTERRO.findall(body)) / nw * 100
    return {"FUNC": func, "SURF": surf, "RED": red, "SYAD": syad}

def matrix(chan_list, blocks_ch):
    rows = []
    for ch in blocks_ch:
        v = []
        for name in chan_list: v += [ch[name][k] for k in sorted(ch[name])]
        rows.append(v)
    return StandardScaler().fit_transform(np.array(rows, float))

def main():
    B, Yall = vl.labeled_blocks()
    cnt = Counter(Yall); powered = [v for v, c in cnt.items() if c >= 15]
    keep = [i for i, v in enumerate(Yall) if v in powered]
    bodies = [HEAD_STRIP.sub("", B[i], count=1) for i in keep]
    Y = [Yall[i] for i in keep]
    voices = sorted(set(Y)); y = np.array([voices.index(v) for v in Y]); k = len(voices)
    blocks_ch = [channels(b) for b in bodies]
    print(f"\n=== SYAD-CHANNEL COMBINE — does the semantic channel carry Voice-signal func-words miss? (held-out) ===")
    print(f"  n={len(bodies)} k={k} Voices={dict(Counter(Y))}; marker=surfaced name (head stripped); 12 splits")
    configs = {"FUNC": ["FUNC"], "SURF": ["SURF"], "RED": ["RED"], "SYAD": ["SYAD"],
               "FUNC+SYAD": ["FUNC", "SYAD"], "no-SYAD(F+S+R)": ["FUNC", "SURF", "RED"],
               "ALL": ["FUNC", "SURF", "RED", "SYAD"]}
    n = len(bodies)
    print(f"  {'channel-combo':18}{'fold-B ARI mean±sd':>22}")
    results = {}
    for name, chl in configs.items():
        X = matrix(chl, blocks_ch)
        aris = []
        for seed in range(12):
            rng = np.random.default_rng(seed); Bx = rng.permutation(n)[n//2:]
            pred = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X[Bx])
            aris.append(adjusted_rand_score(y[Bx], pred))
        m, s = np.mean(aris), np.std(aris); results[name] = (m, s)
        print(f"  {name:18}{m:>13.3f} ± {s:.3f}")
    base = results["FUNC"][0]
    best = max(results, key=lambda x: results[x][0])
    syad_help = results["FUNC+SYAD"][0] - base
    print(f"\n  baseline FUNC={base:.3f}; best combo = {best} ({results[best][0]:.3f}); FUNC+SYAD − FUNC = {syad_help:+.3f}")
    if best in ("SYAD", "FUNC+SYAD", "ALL") and results[best][0] > base + results[best][1]:
        print("  => the SEMANTIC (Syad) channel ADDS Voice-signal reliably above func-words (the new-input door opens).")
    else:
        print("  => no channel reliably beats FUNC by >1sd held-out: the whole feature-space stays faint (F55 holds; need more n / richer-still features).")
    print("  (held-out across 12 splits; reliability = mean−sd separation, not single-split peak. EXPLORATORY.)")

if __name__ == "__main__":
    main()
