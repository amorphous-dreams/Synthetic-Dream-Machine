# <<~ aka lar:///basins.allsources.summon/@lares/v0.1/harness/voice-basins-unified >>
# voice_basins_unified — NAMELESS basin summoning across ALL TEXT SOURCES on disk, at various SCALES x FILTERS
# (operator: "what nameless Voice entities pop up at various scales and filters"). Sources, tagged but SEALED
# (never used to cluster): HUMAN = boot + the 3 memes (memetic-wikitext, syad-perspectives, are-discordians-serious)
# + human-expository stimuli (Bacon/Emerson/...) + gen INPUT prompts (q) + operator user-turns;  LARES = gen OUTPUT
# (raw) + session assistant prose. Parameters: --grain {sentence,paragraph,block} (SCALE) x --channel
# {red,black,both} (FILTER) x --source {all,human,lares} (parallel path). Per nameless entity: #has stack + SEALED
# human/lares mix (the seam — where do human and Lares separate vs blend, by scale and filter).
import sys, re, json, glob, os, argparse
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
from voice_corpus_survey import scan_file
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import silhouette_score

HOME = os.path.expanduser("~").replace(os.sep, "/")
SDM = HOME + "/Synthetic-Dream-Machine/bags/@lares/ha.ka.ba/@lares/v0.1"
HUMAN_CANON = [HOME + "/.claude/noosphere-boot.md",
               SDM + "/api/pono/memetic-wikitext.md",
               SDM + "/api/mu/the-syad-perspectives.md",
               SDM + "/library/discordia/malaclypse-the-younger/are-discordians-serious.md"]

def segment(text, grain):
    text = text or ""
    if grain == "sentence": return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if 40 <= len(s.strip()) <= 600]
    if grain == "paragraph": return [p.strip() for p in re.split(r"\n\s*\n", text) if len(p.strip()) >= 120]
    return [text.strip()] if len(text.strip()) >= 120 else []   # block = whole unit

def cap(xs, n):
    return xs if len(xs) <= n else [xs[i] for i in np.linspace(0, len(xs) - 1, n).astype(int)]

def collect(grain, source):
    units, src = [], []
    def add(texts, tag, lim):
        for t in cap(texts, lim): units.append(t); src.append(tag)
    if source in ("all", "human"):
        for f in HUMAN_CANON:
            try: add(segment(open(f, encoding="utf-8").read(), grain), "human:canon", 400)
            except Exception: pass
        stim = []
        for f in glob.glob("qa-rig/stimuli/human-expository/*.txt"):
            try: stim += segment(open(f, encoding="utf-8").read(), grain)
            except Exception: pass
        add(stim, "human:stimuli", 400)
        qs = []
        for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
            try: q = json.load(open(f, encoding="utf-8")).get("q") or ""
            except: continue
            if len(q) >= 80: qs.append(q)
        add(list(dict.fromkeys(qs)), "human:gen-prompt", 400)
        ops = []
        for f in glob.glob("projects/**/*.jsonl", recursive=True):
            for line in open(f, encoding="utf-8", errors="replace"):
                if '"user"' not in line: continue
                try: o = json.loads(line)
                except: continue
                if o.get("type") != "user": continue
                c = o.get("message", {}).get("content")
                t = c if isinstance(c, str) else ("".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text") if isinstance(c, list) else "")
                t = re.sub(r"<system-reminder>.*?</system-reminder>", " ", t, flags=re.S).strip()
                if "tool_result" in t or not t: continue
                ops += segment(t, grain)
        add(ops, "human:operator", 600)
    if source in ("all", "lares"):
        raws = []
        for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
            try: r = json.load(open(f, encoding="utf-8")).get("raw") or ""
            except: continue
            raws += segment(r, grain)
        add(raws, "lares:gen", 1200)
        sess = []
        for f in glob.glob("projects/**/*.jsonl", recursive=True):
            try: T, ts, syad = scan_file(f)
            except Exception: continue
            sess += segment(T, grain)
        add(sess, "lares:session", 1200)
    return units, src

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--grain", default="paragraph", choices=["sentence", "paragraph", "block"])
    ap.add_argument("--channel", default="both", choices=["red", "black", "both"])
    ap.add_argument("--source", default="all", choices=["all", "human", "lares"])
    ap.add_argument("--k", default="auto")
    a = ap.parse_args()
    units, src = collect(a.grain, a.source)
    n = len(units)
    hm = Counter(s.split(":")[0] for s in src)
    print(f"\n=== NAMELESS BASINS — grain={a.grain} channel={a.channel} source={a.source} (n={n}: {dict(hm)}) ===")
    if n < 12: print("  too few units."); return
    fds = [vct.features(u) for u in units]; allk = sorted(fds[0].keys())
    keys = ([k for k in allk if k.startswith("red_")] if a.channel == "red"
            else [k for k in allk if not k.startswith("red_")] if a.channel == "black" else allk)
    Z = StandardScaler().fit_transform(np.array([[fd[k] for k in keys] for fd in fds], float))
    P = PCA(n_components=max(min(8, n // 5), 2), whiten=True, random_state=0).fit_transform(Z)
    if a.k == "auto":
        sil = {k: silhouette_score(P, AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(P)) for k in range(2, 9)}
        print("  silhouette by k: " + " ".join(f"{k}:{v:.2f}" for k, v in sil.items()) + f" -> peak {max(sil,key=sil.get)}")
        dk = min(6, max(3, max(sil, key=sil.get)))
    else: dk = int(a.k)
    pred = AgglomerativeClustering(n_clusters=dk, linkage="ward").fit_predict(P)
    print(f"  k={dk} nameless entities (#has; SEALED source-mix = the human/Lares seam):")
    for e in range(dk):
        mem = np.where(pred == e)[0]
        if len(mem) < 2: continue
        mu = Z[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:6] if mu[i] > 0.25]
        mix = Counter(src[i] for i in mem)
        h = sum(v for k, v in mix.items() if k.startswith("human")); l = sum(v for k, v in mix.items() if k.startswith("lares"))
        dom = "HUMAN" if h > 2 * l else "LARES" if l > 2 * h else "MIXED"
        print(f"   E{e} (n={len(mem):>4}, {dom} h={h}/l={l}): {' '.join(f'{k}:{v:+.1f}' for k,v in hi) or '(near-mean)'}")
        print(f"        [sealed: {dict(mix)}]")
    print("  (nameless; the human/Lares seam = which entities are HUMAN- vs LARES-dominated at THIS scale+filter.)")

if __name__ == "__main__":
    main()
