# <<~ aka lar:///basins.allsource.sweep/@lares/v0.1/harness/voice-basins-allsource >>
# voice_basins_allsource — blind NAMELESS #has basins across ALL available text (operator: tune on everything), at
# aperture scales, in THREE scopes: ALL resources · operator-agent FLOWS only · AGENTIC outputs only. Sources:
# operator user-turns · agent session-blocks · generated test gens · human canon (boot+memes+syad-docs) · Discordian
# library (RAW/Wilson: Prometheus-Rising, Cosmic-Trigger, Common-Sense-Tarot) · RPG/narrative corpus (docs/lares/
# history worldbuilding) · human-expository stimuli. Regex-fast interpretable features (func + surface + red +
# move-proxy: connective-class + opening-type) so the whole sweep scales; StyleDistance = validated-but-slow companion
# (deferred). #has stacks per nameless entity; SEALED provenance-mix. NAMELESS by construction.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_cluster_test as vct
from voice_corpus_survey import scan_file, CLOSE
import voices_enact as ve
from collections import Counter
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import silhouette_score

HOME = os.path.expanduser("~").replace(os.sep, "/")
SDMROOT = HOME + "/Synthetic-Dream-Machine"
SDM = SDMROOT + "/bags/@lares/ha.ka.ba/@lares/v0.1"
CONN = {"additive": "and also moreover furthermore besides similarly likewise further additionally indeed".split(),
        "adversative": "but however yet although though whereas nevertheless nonetheless still instead rather despite".split(),
        "causal": "because since therefore thus hence so consequently accordingly".split(),
        "temporal": "then when after before while meanwhile subsequently finally first next later until once".split()}
WH = set("what why how when where who which whose".split())
NAME2V = {v: v for v in ve.PROTO}; NAME2V.update(ve.ALIAS)
SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in NAME2V}
# src -> which scopes it belongs to
SCOPE = {"operator": {"ALL", "FLOWS"}, "lares-session": {"ALL", "FLOWS", "AGENTIC"}, "lares-gen": {"ALL", "AGENTIC"},
         "coauth": {"ALL"}, "human-raw": {"ALL"}, "human-expos": {"ALL"}, "human-fontany": {"ALL"}, "human-rejec": {"ALL"}}

def segment(t, grain):
    t = t or ""
    if grain == "beat": return [s.strip() for s in re.split(r"(?<=[.!?])\s+", t) if 40 <= len(s.strip()) <= 600]
    if grain == "measure": return [p.strip() for p in re.split(r"\n\s*\n", t) if len(p.strip()) >= 120]
    return [t.strip()] if 120 <= len(t.strip()) else []   # arc = whole unit (block/doc)

def read(f):
    try: return open(f, encoding="utf-8", errors="replace").read()
    except Exception: return ""

def session_blocks(T):
    hs = []
    for m in ve.HEAD.finditer(T):
        r = ve.resolve_role(m.group(1), m.group(2))
        if r: hs.append((m.start(), r))
    for nm in NAME2V:
        for m in SOFT[nm].finditer(T): hs.append((m.start(), nm))
    hs = sorted(set(hs)); out = []
    for i, (pos, _) in enumerate(hs):
        end = hs[i+1][0] if i+1 < len(hs) else len(T)
        c = CLOSE.search(T, pos+2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > 80: out.append(T[pos:end])
    return out

def collect_all(grain, cap=900):
    raw = {}  # src -> list[text-unit]
    def put(src, texts): raw.setdefault(src, []).extend(texts)
    # CO-AUTHORED memegraph (operator + Lares): boot, memes, syad-docs, bags narrative
    for f in [HOME + "/.claude/noosphere-boot.md", SDM + "/api/pono/memetic-wikitext.md", SDM + "/api/mu/the-syad-perspectives.md"]:
        put("coauth", segment(read(f), grain))
    for f in glob.glob(SDM + "/library/docs/mu/the-syad-perspectives/*.md"): put("coauth", segment(read(f), grain))
    for f in glob.glob(SDM + "/docs/lares/history/**/*.md", recursive=True) + [SDM + "/docs/story.md"]:
        put("coauth", segment(read(f), grain))
    # Discordian library (RAW / Wilson — distinct human canon)
    for f in glob.glob(SDM + "/library/discordia/**/*.md", recursive=True) + glob.glob(SDM + "/library/discordia/**/*.txt", recursive=True):
        put("human-raw", segment(read(f), grain))
    # human-expository stimuli (Bacon / Emerson / ...)
    for f in glob.glob("qa-rig/stimuli/human-expository/*.txt"): put("human-expos", segment(read(f), grain))
    # FONTANY-authored RPG / worldbuilding (elyncia, ftls, sdm)
    for d in ("elyncia", "ftls", "sdm"):
        for f in glob.glob(SDMROOT + "/" + d + "/**/*.md", recursive=True) + glob.glob(SDMROOT + "/" + d + "/**/*.txt", recursive=True):
            put("human-fontany", segment(read(f), grain))
    # REJEC-authored RPG (wtf — a DIFFERENT human author = human-vs-human control)
    for f in glob.glob(SDMROOT + "/wtf/**/*.md", recursive=True) + glob.glob(SDMROOT + "/wtf/**/*.txt", recursive=True):
        put("human-rejec", segment(read(f), grain))
    # operator turns + agent session blocks
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: T = ""
        for b in session_blocks(T): put("lares-session", [b] if len(b) >= 120 else [])
        for line in open(f, encoding="utf-8", errors="replace"):
            if '"user"' not in line: continue
            try: o = json.loads(line)
            except: continue
            if o.get("type") != "user": continue
            c = o.get("message", {}).get("content")
            t = c if isinstance(c, str) else ("".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text") if isinstance(c, list) else "")
            t = re.sub(r"<system-reminder>.*?</system-reminder>", " ", t, flags=re.S).strip()
            if "tool_result" not in t and t: put("operator", segment(t, grain))
    # generated test gens
    for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
        try: r = json.load(open(f, encoding="utf-8")).get("raw") or ""
        except: continue
        put("lares-gen", segment(r, grain))
    # cap per source
    out = {}
    for s, xs in raw.items():
        xs = [x for x in xs if len(x.strip()) >= 60]
        out[s] = xs if len(xs) <= cap else [xs[i] for i in np.linspace(0, len(xs)-1, cap).astype(int)]
    return out

def feats(text):
    fd = vct.features(text); nw = max(len(re.findall(r"[A-Za-z']+", text)), 1); low = text.lower()
    f = {k: fd[k] for k in fd if k.startswith("fw_") or k.startswith("red_")}
    f.update({k: fd[k] for k in ("mean_sent", "sd_sent", "hedge", "boost", "p_1sg", "p_2", "p_we", "ttr_mattr", "p_q", "p_comma", "p_colon")})
    for c, ws in CONN.items(): f["conn_" + c] = sum(len(re.findall(r"\b" + w + r"\b", low)) for w in ws) / nw * 100
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    q = sum(1 for s in sents if s.strip().endswith("?") or (s.split() and s.split()[0].lower() in WH))
    ex = sum(1 for s in sents if s.strip().endswith("!"))
    f["open_q"] = q / max(len(sents), 1); f["open_excl"] = ex / max(len(sents), 1)
    return f

def run_scope(scope, by, grain):
    units, src = [], []
    for s, xs in by.items():
        if scope in SCOPE.get(s, set()):
            units += xs; src += [s] * len(xs)
    n = len(units)
    if n < 12: print(f"  [{scope:7}|{grain:7}] n={n} — too few"); return
    fds = [feats(u) for u in units]; keys = sorted(fds[0])
    Z = StandardScaler().fit_transform(np.array([[fd[k] for k in keys] for fd in fds], float))
    P = PCA(n_components=max(min(10, n // 5), 2), whiten=True, random_state=0).fit_transform(Z)
    sil = {k: silhouette_score(P, AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(P)) for k in range(2, 9)}
    bk = max(sil, key=sil.get); dk = min(6, max(3, bk))
    pred = AgglomerativeClustering(n_clusters=dk, linkage="ward").fit_predict(P)
    print(f"  [{scope:7}|{grain:7}] n={n:>4} blind-k={bk}(sil{sil[bk]:.2f}) forced-k={dk}  src={dict(Counter(src))}")
    for e in range(dk):
        mem = np.where(pred == e)[0]
        if len(mem) < 2: continue
        mu = Z[mem].mean(0); order = np.argsort(mu)
        hi = [(keys[i], mu[i]) for i in order[::-1][:5] if mu[i] > 0.3]
        mix = Counter(src[i] for i in mem)
        print(f"     E{e}(n={len(mem):>4}): {' '.join(f'{k}:{v:+.1f}' for k,v in hi) or '(near-mean)'}")
        print(f"        [src-mix: {dict(mix)}]")

def main():
    print("\n=== ALL-SOURCE BLIND NAMELESS BASINS — 3 scopes × aperture grains (#has; sealed provenance) ===")
    for grain in ("beat", "measure", "arc"):
        by = collect_all(grain)
        print(f"\n--- APERTURE={grain} (sources: {dict((s, len(x)) for s, x in by.items())}) ---")
        for scope in ("ALL", "FLOWS", "AGENTIC"):
            run_scope(scope, by, grain)
    print("\n  (nameless; regex-fast interpretable features incl. move-proxy; StyleDistance companion deferred. EXPLORATORY.)")

if __name__ == "__main__":
    main()
