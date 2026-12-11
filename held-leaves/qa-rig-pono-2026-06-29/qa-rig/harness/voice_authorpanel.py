# <<~ aka lar:///styledist.authorpanel.test/@lares/v0.1/harness/voice-authorpanel >>
# voice_authorpanel — refined F61 follow-up (operator: 3rd author Jaquays in ftls; Discordia = multiple authors).
# Does the StyleDistance move-channel separate KNOWN-DISTINCT PUBLISHED human authors? StyleDistance is built for
# authorship attribution — if it can't separate Hill vs RAW vs Benares vs Fontany vs Rejec, the move-channel is NOT
# doing AA and F59's Voice-separation is something else; if it separates them well, the move-channel is AUTHOR-GENERAL.
# Authors (finer): fontany-elyncia · fontany-ftls(incl Jaquays-OSR) · rejec-wtf · sdm(Fontany+Rejec mixed) ·
# hill(malaclypse) · raw(mordecai) · benares(count-of-5s) · operator · agent-session · agent-gen · coauth.
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
import voice_basins_allsource as vba
from voice_corpus_survey import scan_file, CLOSE
import voices_enact as ve
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA
from sklearn.cluster import AgglomerativeClustering
from sklearn.metrics import adjusted_rand_score
from collections import Counter

HOME = vba.HOME; SDM = vba.SDM; SDMROOT = vba.SDMROOT
SEG = lambda f: vba.segment(vba.read(f), "measure")
CAP = 220

def collect():
    src = {}
    def put(k, fs):
        xs = []
        for f in fs: xs += SEG(f)
        xs = [x for x in xs if len(x.strip()) >= 60]
        if xs: src.setdefault(k, []).extend(xs)
    ely = glob.glob(SDMROOT + "/elyncia/**/*.md", recursive=True) + glob.glob(SDMROOT + "/elyncia/**/*.txt", recursive=True)
    isjaq = lambda f: "neo-thracia" in f.replace(os.sep, "/").lower() or "caverns of thracia" in f.replace(os.sep, "/").lower()
    put("fontany-elyncia", [f for f in ely if not isjaq(f)])
    put("jaquays-thracia", [f for f in ely if isjaq(f)])   # Neo-Thracia / Caverns of Thracia = Jaquays (Fontany-adapted; Jaquays-primary)
    put("fontany-ftls", glob.glob(SDMROOT + "/ftls/**/*.md", recursive=True) + glob.glob(SDMROOT + "/ftls/**/*.txt", recursive=True))
    put("rejec-wtf", glob.glob(SDMROOT + "/wtf/**/*.md", recursive=True) + glob.glob(SDMROOT + "/wtf/**/*.txt", recursive=True))
    put("sdm-mixed", glob.glob(SDMROOT + "/sdm/**/*.md", recursive=True) + glob.glob(SDMROOT + "/sdm/**/*.txt", recursive=True))
    D = SDM + "/library/discordia"
    put("disc-hill", glob.glob(D + "/malaclypse-the-younger/**/*.md", recursive=True) + glob.glob(D + "/malaclypse-the-younger/**/*.txt", recursive=True))
    put("disc-raw", glob.glob(D + "/mordecai-malignatus/**/*.md", recursive=True) + glob.glob(D + "/mordecai-malignatus/**/*.txt", recursive=True))
    put("disc-benares", glob.glob(D + "/the-count-of-5s/**/*.md", recursive=True) + glob.glob(D + "/the-count-of-5s/**/*.txt", recursive=True))
    # agent + operator (from sessions) + gen
    op, sess = [], []
    for f in glob.glob("projects/**/*.jsonl", recursive=True):
        try: T, ts, syad = scan_file(f)
        except Exception: T = ""
        hs = [(m.start(), r) for m in ve.HEAD.finditer(T) if (r := ve.resolve_role(m.group(1), m.group(2)))]
        for i, (pos, _) in enumerate(hs):
            end = hs[i+1][0] if i+1 < len(hs) else len(T)
            c = CLOSE.search(T, pos+2)
            if c and c.start() < end: end = c.start()
            if len(T[pos:end].strip()) > 120: sess.append(T[pos:end])
        for line in open(f, encoding="utf-8", errors="replace"):
            if '"user"' not in line: continue
            try: o = json.loads(line)
            except: continue
            if o.get("type") != "user": continue
            c = o.get("message", {}).get("content")
            t = c if isinstance(c, str) else ("".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text") if isinstance(c, list) else "")
            t = re.sub(r"<system-reminder>.*?</system-reminder>", " ", t, flags=re.S).strip()
            if "tool_result" not in t and len(t) >= 60: op += vba.segment(t, "measure")
    src["operator"] = op; src["agent-session"] = sess
    gen = []
    for f in glob.glob("qa-rig/runs/_archive*/**/*.json", recursive=True):
        try: r = json.load(open(f, encoding="utf-8")).get("raw") or ""
        except: continue
        gen += vba.segment(r, "measure")
    src["agent-gen"] = gen
    # cap
    return {k: (v if len(v) <= CAP else [v[i] for i in np.linspace(0, len(v)-1, CAP).astype(int)]) for k, v in src.items()}

def main():
    print("loading StyleDistance + refined author panel (measure grain)…")
    from sentence_transformers import SentenceTransformer
    sd = SentenceTransformer("StyleDistance/styledistance")
    src = collect()
    blocks, lab = [], []
    for k, xs in src.items():
        for b in xs: blocks.append(b); lab.append(k)
    lab = np.array(lab)
    print(f"n={len(blocks)} authors={dict(Counter(lab))}")
    X = sd.encode(blocks, normalize_embeddings=True, show_progress_bar=False)

    def bac(members, labelfn, name):
        idx = [i for i, p in enumerate(lab) if p in members]
        if not idx: print(f"  {name:42} — none"); return
        y = np.array([labelfn(lab[i]) for i in idx])
        if len(set(y)) < 2 or min(Counter(y).values()) < 8: print(f"  {name:42} — too few"); return
        s = cross_val_score(LogisticRegression(max_iter=1000, class_weight="balanced"), X[idx], y, cv=5,
                            scoring="balanced_accuracy").mean()
        print(f"  {name:42} bal-acc={s:.3f} (n={len(idx)})")

    print("\n=== StyleDistance KNOWN-AUTHOR separation (chance 0.50 pairwise) ===")
    print("  -- published Discordian authors (the cleanest AA test) --")
    bac({"disc-hill", "disc-raw"}, lambda p: p == "disc-hill", "Hill(Malaclypse) vs RAW(Wilson)")
    bac({"disc-raw", "disc-benares"}, lambda p: p == "disc-raw", "RAW vs Benares")
    bac({"disc-hill", "disc-benares"}, lambda p: p == "disc-hill", "Hill vs Benares")
    print("  -- RPG authors --")
    bac({"fontany-elyncia", "rejec-wtf"}, lambda p: p.startswith("fontany"), "Fontany(elyncia) vs Rejec(wtf)")
    bac({"fontany-elyncia", "jaquays-thracia"}, lambda p: p.startswith("fontany"), "Fontany vs Jaquays(Neo-Thracia)")
    bac({"jaquays-thracia", "rejec-wtf"}, lambda p: p == "jaquays-thracia", "Jaquays vs Rejec")
    bac({"fontany-elyncia", "fontany-ftls"}, lambda p: p == "fontany-elyncia", "Fontany-elyncia vs Fontany-ftls (same author, 2 works)")
    bac({"fontany-elyncia", "disc-raw"}, lambda p: p == "fontany-elyncia", "Fontany vs RAW (RPG vs Discordian)")
    print("  -- human vs agent --")
    bac({"fontany-elyncia", "rejec-wtf", "disc-hill", "disc-raw", "disc-benares", "operator", "agent-session", "agent-gen"},
        lambda p: not p.startswith("agent"), "ALL-human(+op) vs AGENT")
    bac({"operator", "agent-session"}, lambda p: p == "operator", "operator vs agent-session")
    # multiclass over the 7 published/RPG authors only
    auth = ["fontany-elyncia", "jaquays-thracia", "rejec-wtf", "disc-hill", "disc-raw", "disc-benares"]
    idx = [i for i, p in enumerate(lab) if p in auth]
    s = cross_val_score(LogisticRegression(max_iter=1000, class_weight="balanced"), X[idx], lab[idx], cv=5, scoring="balanced_accuracy").mean()
    print(f"\n  6-AUTHOR multiclass (Fontany/Jaquays/Rejec/Hill/RAW/Benares) bal-acc={s:.3f} (chance {1/6:.3f})")
    P = PCA(n_components=10, whiten=True, random_state=0).fit_transform(StandardScaler().fit_transform(X[idx]))
    pred = AgglomerativeClustering(n_clusters=len(auth), linkage="ward").fit_predict(P)
    ari = adjusted_rand_score([auth.index(lab[i]) for i in idx], pred)
    print(f"  BLIND cluster (k={len(auth)}) ARI vs author: {ari:.3f}")
    print("\n  Read: high author-separation => StyleDistance/move-channel IS author-general (AA works, F59 a special")
    print("  case); pooled => move-channel separation is register/Voice-specific, not raw-author. EXPLORATORY/DEV.")

if __name__ == "__main__":
    main()
