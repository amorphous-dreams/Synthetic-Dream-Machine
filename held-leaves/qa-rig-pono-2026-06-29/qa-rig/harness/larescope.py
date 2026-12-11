# <<~ aka lar:///larescope.toolchain.core/@lares/v0.1/harness/larescope >>
# larescope — the DRY core of the Voice/register/move cartography toolchain (YIN consolidation of F38-F68's ~20
# organically-grown scripts). One unifying facade: it IMPORTS the canonical primitives (features, resolve_role,
# scan_file) and HOMES the machinery the scripts duplicated (provenance-aware collect, the move-proxy lexicon, a lazy
# StyleDistance loader, the topo helpers, a uniform LENS registry) + a CLI of thin subcommands. Reads top-to-bottom as
# the whole architecture: CORPUS → VOICES → LENSES → TOPO → CLI. Lifts straight to a `lares` CLI SKILL toolchain.
#
#   from larescope import collect, lens_matrix, marker_recovery, relief        # library use
#   python larescope.py relief --source all --grain measure --lens both        # CLI use
import sys, re, json, glob, os, argparse, functools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import voice_cluster_test as _vct          # canonical: features() (func + surface + red)
import voices_enact as _ve                 # canonical: PROTO/ALIAS/resolve_role/HEAD
from collections import Counter

HOME = os.path.expanduser("~").replace(os.sep, "/")
SDMROOT = HOME + "/Synthetic-Dream-Machine"
SDM = SDMROOT + "/bags/@lares/ha.ka.ba/@lares/v0.1"

# ════════════════════════════════════ CORPUS ════════════════════════════════════
# provenance tag → scope membership (ALL · FLOWS=operator-agent chat · AGENTIC=agent output)
SCOPE = {"operator": {"ALL", "FLOWS"}, "agent-session": {"ALL", "FLOWS", "AGENTIC"}, "agent-gen": {"ALL", "AGENTIC"},
         "coauth": {"ALL"}, "human-raw": {"ALL"}, "human-fontany": {"ALL"}, "human-rejec": {"ALL"}, "human-expos": {"ALL"},
         "code-tw5": {"ALL", "CODE"}, "code-lua": {"ALL", "CODE"}, "code-mudlet": {"ALL", "CODE"},
         "human-poetry": {"ALL"}, "human-liturgy": {"ALL"}, "human-hawaiian": {"ALL"}}
# the machine-language arm (carrier-signal lineage: memetic-wikitext ← old-Unicode + TW5 wikitext + Freyja's code-poetry).
# "common/deep-l-space" code: TW5 (the literal wikitext ancestor) · Lua (ubiquitous embedded) · Mudlet (Lua+C++, MUD/RPG kin).
CODECORPUS = "qa-rig/code-corpus"
_CODE_SRC = {"code-tw5": ("TiddlyWiki5", ("*.tid", "*.js")), "code-lua": ("lua", ("*.c", "*.h")), "code-mudlet": ("Mudlet", ("*.lua", "*.cpp"))}
# the missing register-poles (raw public-domain, verbatim): poetry (the code↔poetry axis) · liturgy (ritual-language
# kin of the sigil-myth) · Hawaiian:English (the language the boot's whole vocabulary borrows). Gutenberg-sourced.
HUMANCORPUS = "qa-rig/human-corpus"
_HUMAN_ADD = {"human-poetry": "poetry", "human-liturgy": "liturgy", "human-hawaiian": "hawaiian"}
_SYADMARK = re.compile(r"syad_stance|overcollapse_detect|voice_cluster|HOIKE_syad|register_scan|infrastructure[-_ ]as[-_ ]myth", re.I)
_SOFT = {nm: re.compile(r"(?m)^\s{0,3}" + re.escape(nm) + r"\s*:(?!\*)") for nm in {**{v: v for v in _ve.PROTO}, **_ve.ALIAS}}
_NAME2V = {**{v: v for v in _ve.PROTO}, **_ve.ALIAS}
_CLOSE = re.compile(r"<<~\s*(?:oracle|lares\s+yield)\b", re.I)

def _read(f):
    try: return open(f, encoding="utf-8", errors="replace").read()
    except Exception: return ""

def scan_session(path):
    """one .jsonl → (assistant_text, first_date, is_syad_campaign). DRYs the 6+ copies of scan_file."""
    texts, ts, syad = [], None, False
    for line in open(path, encoding="utf-8", errors="replace"):
        if ts is None:
            m = re.search(r'"timestamp":"([^"]+)"', line)
            if m: ts = m.group(1)[:10]
        if not syad and _SYADMARK.search(line): syad = True
        if '"assistant"' not in line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") == "assistant" and isinstance(o.get("message", {}).get("content"), list):
            texts.append("".join(b.get("text", "") for b in o["message"]["content"] if isinstance(b, dict) and b.get("type") == "text"))
    return "\n".join(texts), (ts or "????"), syad

def user_turns(path):
    """genuine operator prose (not tool-results / injected reminders)."""
    out = []
    for line in open(path, encoding="utf-8", errors="replace"):
        if '"user"' not in line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") != "user": continue
        c = o.get("message", {}).get("content")
        t = c if isinstance(c, str) else ("".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text") if isinstance(c, list) else "")
        t = re.sub(r"<system-reminder>.*?</system-reminder>", " ", t, flags=re.S).strip()
        if t and "tool_result" not in t: out.append(t)
    return out

def segment(text, grain):
    """SCALE — the 5 canonical Aperture bands (pulse@0..4 → beat@5..8 → measure@9..12 → arc@13..16 → theme@17..20):
    pulse=clause · beat=sentence · measure=paragraph · arc=section(~3 paragraphs) · theme=whole-unit."""
    text = (text or "").strip()
    if grain == "pulse":     # clause/phrase — the finest grain
        return [c.strip() for c in re.split(r"[,;:—]|(?<=[.!?])\s+", text) if 25 <= len(c.strip()) <= 300]
    if grain == "beat":      # sentence
        return [s.strip() for s in re.split(r"(?<=[.!?])\s+", text) if 40 <= len(s.strip()) <= 600]
    if grain == "measure":   # paragraph
        return [p.strip() for p in re.split(r"\n\s*\n", text) if len(p.strip()) >= 120]
    if grain == "arc":       # section — group ~3 paragraphs
        paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
        out = ["\n\n".join(paras[i:i + 3]) for i in range(0, len(paras), 3)]
        return [c for c in out if len(c) >= 200]
    return [text] if len(text) >= 120 else []   # theme — the whole unit (largest)

def voice_blocks(T, min_len=120):
    """Voice-headed/soft blocks → (text, resolved_Voice). The braided extractor (head→next-head|turn-close)."""
    hs = [(m.start(), r) for m in _ve.HEAD.finditer(T) if (r := _ve.resolve_role(m.group(1), m.group(2)))]
    for nm in _NAME2V:
        for m in _SOFT[nm].finditer(T): hs.append((m.start(), _NAME2V[nm]))
    hs = sorted(set(hs)); out = []
    for i, (pos, v) in enumerate(hs):
        end = hs[i + 1][0] if i + 1 < len(hs) else len(T)
        c = _CLOSE.search(T, pos + 2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > min_len: out.append((T[pos:end], v))
    return out

HEAD_STRIP = re.compile(r"^\s*\*\*[^*]+\*\*\s*[—:\-]?\s*|^\s*[A-Z][\w-]+\s*\([^)]+\)\s*:?\s*|^\s*[A-Z][\w-]+:\s*")
def strip_head(block): return HEAD_STRIP.sub("", block, count=1)

_HUMAN_CANON = lambda: [HOME + "/.claude/noosphere-boot.md", SDM + "/api/pono/memetic-wikitext.md", SDM + "/api/mu/the-syad-perspectives.md"] + glob.glob(SDM + "/library/docs/mu/the-syad-perspectives/*.md") + glob.glob(SDM + "/docs/lares/history/**/*.md", recursive=True)
def _tree(d): return glob.glob(SDMROOT + "/" + d + "/**/*.md", recursive=True) + glob.glob(SDMROOT + "/" + d + "/**/*.txt", recursive=True)
def _code_files(sub, exts):
    fs = []
    for e in exts: fs += glob.glob(CODECORPUS + "/" + sub + "/**/" + e, recursive=True)
    return fs
def _read_pg(f):
    """read a Project Gutenberg .txt, stripping the license boilerplate — keeps the WORK verbatim, drops non-work text."""
    t = _read(f)
    s = re.search(r"\*\*\*\s*START OF TH.{0,5}PROJECT GUTENBERG EBOOK.*?\*\*\*", t, re.I | re.S)
    e = re.search(r"\*\*\*\s*END OF TH.{0,5}PROJECT GUTENBERG EBOOK", t, re.I)
    return t[(s.end() if s else 0):(e.start() if e else len(t))]

def collect(grain="measure", scope="ALL", cap=400, projects="projects", runs="qa-rig/runs/_archive*"):
    """THE unified provenance-aware corpus collector (DRYs collect_all / labeled_blocks / agent_turns / operator_blocks).
    Returns (texts, provenance_tags) filtered to `scope`, segmented at `grain`, capped per source."""
    raw = {}
    def put(tag, texts): raw.setdefault(tag, []).extend(t for t in texts if len(t.strip()) >= 60)
    if scope in ("ALL",):
        for f in _HUMAN_CANON(): put("coauth", segment(_read(f), grain))
        for f in glob.glob(SDM + "/library/discordia/**/*.md", recursive=True) + glob.glob(SDM + "/library/discordia/**/*.txt", recursive=True): put("human-raw", segment(_read(f), grain))
        ely = _tree("elyncia"); isjaq = lambda f: "neo-thracia" in f.lower() or "caverns of thracia" in f.lower()
        for f in [x for x in ely if not isjaq(x)] + _tree("ftls") + _tree("sdm"): put("human-fontany", segment(_read(f), grain))
        for f in _tree("wtf"): put("human-rejec", segment(_read(f), grain))
        for f in glob.glob("qa-rig/stimuli/human-expository/*.txt"): put("human-expos", segment(_read(f), grain))
    if scope in ("ALL", "CODE"):                                   # the machine-language arm (carrier-signal lineage)
        for tag, (sub, exts) in _CODE_SRC.items():
            for f in _code_files(sub, exts): put(tag, segment(_read(f), grain))
    if scope in ("ALL",):                                          # the added register-poles (poetry/liturgy/Hawaiian)
        for tag, sub in _HUMAN_ADD.items():
            norm = normalize_hawaiian if tag == "human-hawaiian" else (lambda x: x)
            for f in glob.glob(HUMANCORPUS + "/" + sub + "/*.txt"): put(tag, segment(norm(_read_pg(f)), grain))
    for f in glob.glob(projects + "/**/*.jsonl", recursive=True):
        try: T, _, _ = scan_session(f)
        except Exception: continue
        if scope in ("ALL", "FLOWS", "AGENTIC"):
            for b, _v in voice_blocks(T): put("agent-session", [b])
        if scope in ("ALL", "FLOWS"):
            for t in user_turns(f): put("operator", segment(t, grain))
    if scope in ("ALL", "AGENTIC"):
        for f in glob.glob(runs + "/**/*.json", recursive=True):
            try: r = json.load(open(f, encoding="utf-8")).get("raw") or ""
            except: continue
            put("agent-gen", segment(r, grain))
    units, tags = [], []
    for tag, xs in raw.items():
        if scope not in SCOPE.get(tag, {"ALL"}): continue
        xs = xs if len(xs) <= cap else [xs[i] for i in np.linspace(0, len(xs) - 1, cap).astype(int)]
        units += xs; tags += [tag] * len(xs)
    return units, tags

def labeled_voice_blocks(projects="projects", min_per=15):
    """powered Voice-blocks (head-stripped) + their surfaced-name MARKER. DRYs voice_lagrange.labeled_blocks."""
    B, Y = [], []
    for f in glob.glob(projects + "/**/*.jsonl", recursive=True):
        try: T, _, _ = scan_session(f)
        except Exception: continue
        for b, v in voice_blocks(T): B.append(strip_head(b)); Y.append(v)
    cnt = Counter(Y); pw = {v for v, c in cnt.items() if c >= min_per}
    keep = [i for i, v in enumerate(Y) if v in pw]
    return [B[i] for i in keep], [Y[i] for i in keep]

# ════════════════════════════════════ LENSES ════════════════════════════════════
# uniform interface: a lens is name -> callable(text) -> {feature: value}. matrix() stacks any lens-set.
_CONN = {"additive": "and also moreover furthermore besides".split(), "adversative": "but however yet although though whereas".split(),
         "causal": "because since therefore thus hence so".split(), "temporal": "then when after before while finally".split()}
_WH = set("what why how when where who which".split())

def lens_interpretable(text):
    """func-words + surface + red-channel (the canonical features()) — interpretable, #has-able."""
    fd = _vct.features(text)
    keep = {k: v for k, v in fd.items() if k.startswith("fw_") or k.startswith("red_")}
    keep.update({k: fd[k] for k in ("mean_sent", "sd_sent", "hedge", "boost", "p_1sg", "p_2", "p_we", "ttr_mattr", "p_q", "p_comma", "p_colon") if k in fd})
    nw = max(len(re.findall(r"[A-Za-z']+", text)), 1)
    keep["red_dangle"] = text.count("<<") / nw * 100   # the double-angle bracket: TW5 <<macro>> = the literal ancestor
    return keep                                          # of the boot <<~ sigil >> — tests the carrier-lineage topographically

def lens_move(text):
    """discourse-move proxy: connective-class density + opening-type. DRYs the CONN lexicon copied 4×."""
    nw = max(len(re.findall(r"[A-Za-z']+", text)), 1); low = text.lower()
    f = {"conn_" + c: sum(len(re.findall(r"\b" + w + r"\b", low)) for w in ws) / nw * 100 for c, ws in _CONN.items()}
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    f["open_q"] = sum(1 for s in sents if s.strip().endswith("?") or (s.split() and s.split()[0].lower() in _WH)) / max(len(sents), 1)
    f["open_excl"] = sum(1 for s in sents if s.strip().endswith("!")) / max(len(sents), 1)
    return f

# embedding-lens models — each covers ONE register-family (no single model honestly spans English+Hawaiian+code):
#   styledist = English style/register (validated; GARBLES code+Hawaiian — within-family only)
#   code      = UniXcoder, AST-aware code embedding (the code arm)
#   multi     = multilingual (the Hawaiian arm; swap "jhu-clsp/mmBERT-base" for wider 1833-lang coverage)
# The interpretable/structural lens stays the language-AGNOSTIC SPINE for cross-register comparison (punctuation/
# delimiter density is universal — and per Drożdż the carrier of the very LRC structure we chase). Embedding-lens
# distances are honest WITHIN a family, artifact ACROSS families.
_MODELS = {"styledist": "StyleDistance/styledistance", "code": "microsoft/unixcoder-base", "multi": "intfloat/multilingual-e5-base"}

_FIG = re.compile(r"\b(like|as if|as though|resembl\w*|akin to|a kind of|metaphor\w*|symboli\w*|mirror\w*)\b", re.I)
_NEG = "not no never nothing none false wrong foolish absurd merely so-called supposed mere pretend".split()
def lens_syad(text):
    """PROXY angle-lens — a FAST interpretable shadow of the five Syad facets (NOT the validated LLM-judge skill;
    flagged proxy, for trajectory/#has EXPLORATION pending the judge-rated version). The five langkah (angles):
    philosopher=assertion · poet=figuration · satirist=target · humorist=reader-model · private=key/inwardness."""
    nw = max(len(re.findall(r"[A-Za-z']+", text)), 1); low = text.lower()
    sents = [s for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()] or [text]
    fd = _vct.features(text)
    decl = sum(1 for s in sents if s.strip().endswith(".")) / len(sents)
    return {"sy_philosopher": decl * 10 + fd.get("boost", 0),                 # assertion/certainty
            "sy_poet": len(_FIG.findall(text)) / nw * 100,                     # figuration markers
            "sy_satirist": sum(low.count(w) for w in _NEG) / nw * 100,         # target = negation/contrast
            "sy_humorist": fd.get("p_2", 0) + fd.get("p_q", 0) * 5,            # reader-model = 2nd-person + questions
            "sy_private": fd.get("p_1sg", 0)}                                   # key/inwardness = 1st-person

@functools.lru_cache(maxsize=4)
def _st_model(name):
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer(name)   # lazy + cached; wraps any HF encoder (mean-pooled). DRYs the per-model reloads.
    try:                            # raw encoders (UniXcoder) load w/o a max_seq_length → long blocks overflow the
        if not getattr(m, "max_seq_length", None) or m.max_seq_length > 512:
            m.max_seq_length = 512  # RoBERTa position table (1026); cap+truncate. StyleDistance (already ≤512) untouched.
    except Exception: pass
    return m

def st_encode(model_key, texts, chunk=384, batch_size=48):
    """chunked + disk-cached embedding for ANY registered model. Cache key includes model_key (different model =
    different vectors). ~1k blocks ≈ minutes on CPU — pay once, reuse."""
    import hashlib, os
    name = _MODELS.get(model_key, model_key); texts = list(texts)
    cdir = os.path.join(os.path.dirname(__file__), ".sd_cache"); os.makedirs(cdir, exist_ok=True)
    key = hashlib.sha1((model_key + "␟" + "␟".join(texts)).encode("utf-8", "replace")).hexdigest()[:16]
    cpath = os.path.join(cdir, f"{model_key}_{key}_{len(texts)}.npy")
    if os.path.exists(cpath):
        return np.load(cpath)
    m = _st_model(name)
    parts = [m.encode(texts[i:i + chunk], normalize_embeddings=True, show_progress_bar=False,
                      batch_size=batch_size, convert_to_numpy=True) for i in range(0, len(texts), chunk)]
    emb = np.vstack(parts) if parts else np.zeros((0, m.get_sentence_embedding_dimension()), float)
    np.save(cpath, emb)
    return emb

def styledist_encode(texts): return st_encode("styledist", texts)   # back-compat wrapper (the validated English lens)

import unicodedata as _ud
_OKINA = {"`": "ʻ", "ʼ": "ʻ", "‘": "ʻ", "ʽ": "ʻ"}   # unify ʻokina variants → U+02BB; leave ' (English contraction) alone
def normalize_hawaiian(text):
    """canonicalize ʻōlelo Hawaiʻi orthography: NFC (compose kahakō macrons) + unify ʻokina variants. Applied ONLY to
    the Hawaiian source (would corrupt English contractions elsewhere). Diacritic-RESTORATION (adding missing) deferred."""
    text = _ud.normalize("NFC", text)
    for v, c in _OKINA.items(): text = text.replace(v, c)
    return text

LENS = {"interpretable": lens_interpretable, "move": lens_move, "syad": lens_syad}   # dict-lenses; embeddings in lens_matrix

def lens_matrix(texts, lens="interpretable"):
    """text-list × lens-name → (standardized matrix, feature_keys).
    lens ∈ {interpretable, move, both} (dict) | {styledist, code, multi} (embedding, within-family)."""
    from sklearn.preprocessing import StandardScaler
    if lens in _MODELS:
        emb = st_encode(lens, texts)
        return StandardScaler().fit_transform(emb), [f"{lens}_{i}" for i in range(emb.shape[1])]
    names = ["interpretable", "move"] if lens == "both" else [lens]
    fds = [{k: v for nm in names for k, v in LENS[nm](t).items()} for t in texts]
    keys = sorted(fds[0])
    return StandardScaler().fit_transform(np.array([[fd[k] for k in keys] for fd in fds], float)), keys

# ════════════════════════════════════ TOPO ════════════════════════════════════
def pca(X, n=10):
    from sklearn.decomposition import PCA
    return PCA(n_components=max(min(n, X.shape[0] // 5), 2), whiten=True, random_state=0).fit_transform(X)

def hasstack(Z, keys, members, top=5, thresh=0.4):
    mu = Z[members].mean(0); order = np.argsort(mu)
    return [(keys[i], float(mu[i])) for i in order[::-1][:top] if mu[i] > thresh]

def ward(P, k):
    from sklearn.cluster import AgglomerativeClustering
    return AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(P)

def tomato(P):
    from gudhi.clustering.tomato import Tomato
    t = Tomato(); t.fit(P); return t.labels_, t.n_clusters_, np.asarray(getattr(t, "diagram_", np.zeros((0, 2))))

def _prominence(P, topk=3):
    """top-k mean ToMATo persistence (birth−death) — the principled basin-prominence at this scale."""
    _lab, _nk, dg = tomato(P)
    if dg.size == 0: return 0.0
    prom = np.sort(dg[:, 0] - dg[:, 1])[::-1]
    return float(np.mean(prom[:topk])) if len(prom) else 0.0

def gap_from_null(Z, nperm=50, topk=3, seed=0):
    """scale-axis GAP (spirit Q3): observed top-k ToMATo persistence vs a COLUMN-PERMUTED null. Shuffling each feature
    independently destroys the inter-feature correlation that BUILDS basins, while preserving every feature's marginal —
    so gap = obs − null isolates genuine multivariate basin-structure from per-feature marginal artifact. CI from the
    surrogate quantiles; z = (obs − null_mean)/null_sd. The reusable surrogate harness every later scale-arm rides."""
    rng = np.random.default_rng(seed)
    obs = _prominence(pca(Z), topk)
    null = []
    for _ in range(nperm):
        Zs = np.column_stack([rng.permutation(Z[:, j]) for j in range(Z.shape[1])])
        null.append(_prominence(pca(Zs), topk))
    null = np.array(null)
    return {"obs": obs, "null_mean": float(null.mean()), "null_sd": float(null.std()),
            "null_p95": float(np.percentile(null, 95)), "gap": float(obs - null.mean()),
            "z": float((obs - null.mean()) / (null.std() + 1e-9))}

def mfdfa_register(series):
    """MFDFA on a sentence-length-variability (SLV) series → multifractal spectrum width Δα + Hurst h(2). Drożdż:
    punctuation/SLV carries text's long-range correlation; narrow-Δα = one dominant scaling law (regular cadence),
    wide-Δα = rich interwoven scaling. Tests the punctuation-LRC mechanism behind the sigil-crystal (F72/F77)."""
    try:
        from MFDFA import MFDFA
    except Exception:
        return None
    s = np.asarray(series, float)
    if len(s) < 120: return None
    s = s - s.mean()
    lags = np.unique(np.logspace(0.7, np.log10(max(len(s) // 4, 16)), 20).astype(int)); lags = lags[lags >= 4]
    qs = np.arange(-5, 5.5, 0.5); qs = qs[np.abs(qs) > 1e-9]   # drop q=0 (MFDFA special-cases it)
    try:
        lag, dfa = MFDFA(s, lag=lags, q=qs, order=1)
    except Exception:
        return None
    lag = np.asarray(lag); dfa = np.asarray(dfa)
    if dfa.ndim == 1: dfa = dfa.reshape(-1, 1)
    if dfa.shape[0] != len(lag) and dfa.shape[1] == len(lag): dfa = dfa.T   # orient: axis0 = lag
    nq = min(dfa.shape[1], len(qs)); qq = qs[:nq]
    hq = []
    for i in range(nq):
        d = dfa[:, i]; ok = d > 0
        hq.append(np.polyfit(np.log(lag[ok]), np.log(d[ok]), 1)[0] if ok.sum() >= 4 else np.nan)
    hq = np.array(hq); tau = qq * hq - 1; alpha = np.gradient(tau, qq)
    return {"dalpha": float(np.nanmax(alpha) - np.nanmin(alpha)), "h2": float(hq[np.argmin(np.abs(qq - 2))])}

def mfdfa_by_register(cap=6000, seed=0):
    """per-provenance SLV-series MFDFA + shuffle-surrogate null. The deeper scale arm (spirit Q1/Q2)."""
    texts, tags = collect(grain="beat", scope="ALL", cap=cap)
    from collections import defaultdict
    ser = defaultdict(list)
    for t, tag in zip(texts, tags): ser[tag].append(len(re.findall(r"[A-Za-z']+", t)))
    rng = np.random.default_rng(seed); out = {}
    for tag, s in ser.items():
        m = mfdfa_register(s)
        if not m: continue
        sh = list(s); rng.shuffle(sh); msh = mfdfa_register(sh)
        out[tag] = {"n": len(s), "dalpha": m["dalpha"], "h2": m["h2"], "dalpha_shuf": (msh or {}).get("dalpha")}
    return out

def permainan(scope="ALL", cap=4000, grains=("pulse", "beat", "measure", "arc", "theme"), seed=0):
    """The FLOW instrument (the §7.5 permainan) — IMPOSITION-FREE per the F82 hoike: NO clustering, NO imposed k,
    NO langkah-NAMES (the proxy-angle space is too degenerate for honest blind basins — tomato k=472; the 5-basin
    naming overcollapsed, F82). What survives, imposition-free: the angular VELOCITY of the trajectory through the
    proxy-angle space — mean ||Δ(syad-vector)|| between consecutive same-source segments — against a SHUFFLE null.
    ratio < 1 ⇒ consecutive segments more similar than chance ⇒ the text HOLDS its stance ⇒ real trajectory structure
    (F83). Reported per Aperture band. PROXY angle-lens (pending the judge-rated rate-trajectory.sh)."""
    rng = np.random.default_rng(seed); out = []
    for g in grains:
        texts, tags = collect(grain=g, scope=scope, cap=cap)
        if len(texts) < 40:
            out.append({"grain": g, "n": len(texts), "skip": True}); continue
        Z, _ = lens_matrix(texts, "syad")
        d = [float(np.linalg.norm(Z[i + 1] - Z[i])) for i in range(len(texts) - 1) if tags[i] == tags[i + 1]]
        P = rng.permutation(len(Z)); dn = [float(np.linalg.norm(Z[P[i + 1]] - Z[P[i]])) for i in range(len(Z) - 1)]
        vel, nul = float(np.mean(d)), float(np.mean(dn))
        out.append({"grain": g, "n": len(texts), "velocity": vel, "null": nul, "ratio": vel / max(nul, 1e-9)})
    return out

def marker_recovery(X, y, k, splits=12, seed0=0):
    """held-out fold-B ARI (mean±sd) of Ward vs a known marker. DRYs the recovery loop copied across F53-F59."""
    from sklearn.metrics import adjusted_rand_score
    y = np.asarray(y); n = len(X); aris = []
    for s in range(splits):
        B = np.random.default_rng(seed0 + s).permutation(n)[n // 2:]
        aris.append(adjusted_rand_score(y[B], ward(X[B], k)))
    return float(np.mean(aris)), float(np.std(aris))

def nested_recover(channels, y, k, outer=5, inner=3, seed=0):
    """The HARDENED gate (F67 ported into the core): nested-CV channel-selection.
    channels: {name: standardized-matrix} all same row-order. Inner CV picks the best channel on TRAIN folds;
    outer CV scores that selection on UNTOUCHED test folds — selection-markers ⊥ scoring-markers by disjoint folds,
    so the move-channel claim survives the strongest leak test only if data-driven selection itself generalizes.
    Returns (nested_mean, nested_sd, Counter(channel-selected-per-outer-fold), {name: (fixed_mean, fixed_sd)})."""
    from sklearn.model_selection import StratifiedKFold
    from sklearn.metrics import adjusted_rand_score
    y = np.asarray(y); idx = np.zeros(len(y))
    cari = lambda X, yy: adjusted_rand_score(yy, ward(X, k))
    of = StratifiedKFold(outer, shuffle=True, random_state=seed)
    nested, picked = [], []
    for tr, te in of.split(idx, y):
        inf = StratifiedKFold(inner, shuffle=True, random_state=seed + 1)
        best, bestc = -2.0, None
        for cn, X in channels.items():
            iar = [cari(X[tr][iv], y[tr][iv]) for iv, _ in inf.split(np.zeros(len(tr)), y[tr])]
            if np.mean(iar) > best: best, bestc = float(np.mean(iar)), cn
        nested.append(cari(channels[bestc][te], y[te])); picked.append(bestc)
    fixed = {}                                       # baselines: each channel's own outer-fold ARI (no selection)
    for cn, X in channels.items():
        a = [cari(X[te], y[te]) for _, te in of.split(idx, y)]
        fixed[cn] = (float(np.mean(a)), float(np.std(a)))
    return float(np.mean(nested)), float(np.std(nested)), Counter(picked), fixed

def author_transfer(P, tags, k=5, seed=0):
    """AFFIRMATIVE author-blindness test (spirit Rank-1, trap-dodging — no axis subtraction, dodges Grieve's confound).
    Leave-one-provenance-out: fit GMM basins on all OTHER provenances, then test whether the held-out 'author' falls
    INTO the existing basins. Two surfaces, kept SEPARATE so the Grieve confound stays legible:
      • GENERALIZATION (the actual author-blindness test): conf-ratio = mean assignment-confidence of held-out author /
        of train; Δll = mean per-pt loglik(held-out) − loglik(train). conf-ratio≈1 & Δll≈0 ⇒ the unseen author's texts
        are explained by the SAME basins as snugly as the training authors ⇒ author-blind BY PRESENCE.
      • REGISTER-MIX JS (a DIAGNOSTIC, NOT the verdict): how far the held-out author's basin-PROPORTIONS deviate from
        the pooled mix. High JS just means sources differ in register-mix (Bacon=expository, session=sigils) — EXPECTED,
        the confound itself; it does NOT show author-specific basins. Reported beside, never conflated with, the test."""
    from sklearn.mixture import GaussianMixture
    from scipy.spatial.distance import jensenshannon
    P = np.asarray(P); tags = np.asarray(tags); provs = sorted(set(tags))
    def dist(lab): d = np.bincount(lab, minlength=k).astype(float); return d / max(d.sum(), 1)
    rows = []
    for pv in provs:
        ho = tags == pv; tr = ~ho
        if ho.sum() < 5 or tr.sum() < 30: continue
        g = GaussianMixture(k, covariance_type="diag", n_init=3, random_state=seed).fit(P[tr])
        conf_ho = float(g.predict_proba(P[ho]).max(1).mean()); conf_tr = float(g.predict_proba(P[tr]).max(1).mean())
        dll = float(g.score(P[ho]) - g.score(P[tr]))
        js = float(jensenshannon(dist(g.predict(P[tr])), dist(g.predict(P[ho])), base=2))
        rows.append({"prov": pv, "n": int(ho.sum()), "conf_ratio": conf_ho / max(conf_tr, 1e-9),
                     "dll": dll, "js_regmix": js})
    cr = [r["conf_ratio"] for r in rows]; dl = [r["dll"] for r in rows]
    return {"k": k, "rows": rows, "mean_conf_ratio": float(np.mean(cr)) if cr else float("nan"),
            "mean_dll": float(np.mean(dl)) if dl else float("nan")}

def relief(texts, tags, lens="both", k=None, topo="gmm"):
    """blind nameless #has wells with sealed provenance — the consolidated F64/F68 relief, one call.
    topo='gmm' (soft-membership + silhouette prominence) or 'tomato' (persistence-prominence, auto-k from the gap)."""
    from sklearn.metrics import silhouette_samples
    Z, keys = lens_matrix(texts, lens); P = pca(Z); n = len(texts)
    if topo == "tomato":
        lab, nk, dg = tomato(P)
        prom = (np.sort(dg[:, 0] - dg[:, 1])[::-1]).tolist() if dg.size else []
        wells = []
        for c in sorted(set(lab), key=lambda c: -(lab == c).sum()):
            mem = np.where(lab == c)[0]
            if len(mem) < 2: continue
            wells.append({"id": int(c), "n": len(mem), "weight": len(mem) / n, "prominence": None, "conf": None,
                          "has": hasstack(Z, keys, mem), "provenance": dict(Counter(tags[i] for i in mem))})
        return {"k": nk, "lens": lens, "topo": "tomato", "n": n, "persistence": prom[:8], "wells": wells}
    if topo == "hdbscan":
        import hdbscan
        mcs = max(8, n // 120)
        # density-clustering fits on the RAW standardized space, NOT whitened PCA — whitening equalizes variance and
        # kills density contrast (diagnosed: whitened/unwhitened-PCA → 100% noise; raw → the few real dense cores).
        # hdbscan's noise category is the gradient-pono escape-hatch GMM/ToMATo lack: it MAY refuse to partition.
        c = hdbscan.HDBSCAN(min_cluster_size=mcs, min_samples=3, cluster_selection_method="leaf",
                            prediction_data=True).fit(Z)
        lab = c.labels_; probs = c.probabilities_; cp = getattr(c, "cluster_persistence_", None)
        prom = (np.sort(cp)[::-1]).tolist() if cp is not None and len(cp) else []
        wells = []
        for ci in sorted(set(lab) - {-1}, key=lambda ci: -(lab == ci).sum()):
            mem = np.where(lab == ci)[0]
            wells.append({"id": int(ci), "n": len(mem), "weight": len(mem) / n,
                          "prominence": float(cp[ci]) if cp is not None and ci < len(cp) else None,
                          "conf": float(probs[mem].mean()), "has": hasstack(Z, keys, mem),
                          "provenance": dict(Counter(tags[i] for i in mem))})
        return {"k": len(set(lab) - {-1}), "lens": lens, "topo": "hdbscan", "n": n,
                "noise": int((lab == -1).sum()), "persistence": prom[:8], "wells": wells}
    from sklearn.mixture import GaussianMixture
    if k is None:
        k = min(range(2, 9), key=lambda kk: GaussianMixture(kk, covariance_type="diag", n_init=3, random_state=0).fit(P).bic(P))
    g = GaussianMixture(k, covariance_type="diag", n_init=5, random_state=0).fit(P)
    hard = g.predict(P); conf = g.predict_proba(P).max(1)
    sil = silhouette_samples(P, hard) if len(set(hard)) > 1 else np.zeros(n)
    wells = []
    for c in sorted(set(hard), key=lambda c: -g.weights_[c]):
        mem = np.where(hard == c)[0]
        wells.append({"id": int(c), "n": len(mem), "weight": float(g.weights_[c]), "prominence": float(sil[mem].mean()),
                      "conf": float(conf[mem].mean()), "has": hasstack(Z, keys, mem), "provenance": dict(Counter(tags[i] for i in mem))})
    return {"k": k, "lens": lens, "n": n, "wells": wells}

# ════════════════════════════════════ CLI ════════════════════════════════════
def _print_relief(r):
    topo = r.get("topo", "gmm")
    noise = f" · noise={r['noise']}" if r.get("noise") is not None else ""
    print(f"\n=== larescope relief · lens={r['lens']} · topo={topo} · k={r['k']} · n={r['n']}{noise} (blind, nameless, #has) ===")
    if r.get("persistence"):
        print(f"  persistence ladder (prominence, top peaks): {', '.join(f'{p:.2f}' for p in r['persistence'])}")
    for w in r["wells"]:
        bar = "▇" * max(1, int(30 * w["weight"]))
        has = " ".join(f"{k}:{v:+.1f}" for k, v in w["has"]) or "(near-mean — the shared plain)"
        extra = "" if w["prominence"] is None else f" prom={w['prominence']:+.2f} conf={w['conf']:.2f}"
        print(f"  [W{w['id']}] weight={w['weight']:.2f} n={w['n']:>4}{extra} {bar}")
        print(f"        #has: {has}\n        [prov: {w['provenance']}]")

def main():
    ap = argparse.ArgumentParser(prog="larescope", description="Voice/register/move cartography toolchain (DRY core)")
    sub = ap.add_subparsers(dest="cmd")
    r = sub.add_parser("relief", help="blind nameless #has wells with provenance"); r.add_argument("--scope", default="ALL"); r.add_argument("--grain", default="measure"); r.add_argument("--lens", default="both"); r.add_argument("--cap", type=int, default=160); r.add_argument("--k", type=int, default=None); r.add_argument("--topo", default="gmm", choices=["gmm", "tomato", "hdbscan"])
    m = sub.add_parser("recover", help="held-out marker-recovery (move-channel vs baseline)"); m.add_argument("--lens", default="both"); m.add_argument("--nested", action="store_true", help="HARDENED gate: nested-CV channel selection (F67)")
    t = sub.add_parser("transfer", help="affirmative author-blindness: leave-one-provenance-out basin transfer + null"); t.add_argument("--scope", default="ALL"); t.add_argument("--grain", default="measure"); t.add_argument("--lens", default="styledist"); t.add_argument("--cap", type=int, default=140); t.add_argument("--k", type=int, default=5); t.add_argument("--nperm", type=int, default=100)
    sg = sub.add_parser("scalegap", help="scale-as-axis gap-from-null sweep (prominence vs scale, CI, token-covariate) + nameless #has"); sg.add_argument("--scope", default="ALL"); sg.add_argument("--lens", default="interpretable"); sg.add_argument("--cap", type=int, default=140); sg.add_argument("--grains", default="pulse,beat,measure,arc,theme"); sg.add_argument("--nperm", type=int, default=50)
    mf = sub.add_parser("mfdfa", help="MFDFA per register: multifractal spectrum width Δα of the sentence-length series (punctuation-LRC mechanism)")
    pm = sub.add_parser("permainan", help="the FLOW-lens: nameless LANGKHA angle-basins + within-source transitions across the 5 Aperture bands (proxy syad)"); pm.add_argument("--scope", default="ALL"); pm.add_argument("--cap", type=int, default=4000); pm.add_argument("--k", type=int, default=5)
    s = sub.add_parser("sweep", help="scale-as-axis: relief across aperture grains (F71 scale-family)"); s.add_argument("--scope", default="ALL"); s.add_argument("--lens", default="interpretable"); s.add_argument("--cap", type=int, default=140); s.add_argument("--topo", default="tomato", choices=["gmm", "tomato"]); s.add_argument("--grains", default="pulse,beat,measure,arc,theme")
    a = ap.parse_args()
    if a.cmd == "relief":
        texts, tags = collect(grain=a.grain, scope=a.scope, cap=a.cap); _print_relief(relief(texts, tags, lens=a.lens, k=a.k, topo=a.topo))
    elif a.cmd == "sweep":
        ladders = []
        for g in a.grains.split(","):
            texts, tags = collect(grain=g, scope=a.scope, cap=a.cap); r = relief(texts, tags, lens=a.lens, topo=a.topo)
            print(f"\n──────── GRAIN={g} ────────"); _print_relief(r)
            ladders.append((g, r.get("persistence") or [], r["k"], r["n"]))
        print("\n=== SCALE-FAMILY signature (persistence ladders across aperture; F71) ===")
        for g, lad, k, n in ladders:
            print(f"  {g:8} k={k:>2} n={n:>4}  ladder: {', '.join(f'{p:.2f}' for p in lad[:6]) or '(gmm — no ladder)'}")
    elif a.cmd == "recover":
        B, Y = labeled_voice_blocks(); voices = sorted(set(Y)); y = [voices.index(v) for v in Y]; k = len(voices)
        if a.nested:                                 # the HARDENED gate — nested-CV channel selection (F67 in core)
            import numpy as _np
            Xi, ki = lens_matrix(B, "interpretable"); func_cols = [i for i, c in enumerate(ki) if c.startswith("fw_")]
            chans = {"func": Xi[:, func_cols], "move": lens_matrix(B, "move")[0], "styledist": lens_matrix(B, "styledist")[0]}
            chans["move+styledist"] = _np.hstack([chans["move"], chans["styledist"]])
            mu, sd, picked, fixed = nested_recover(chans, y, k)
            print(f"\n=== HARDENED gate: nested-CV marker-recovery (n={len(B)} k={k}; inner selects, outer scores untouched) ===")
            print(f"  NESTED outer-fold ARI (inner-selected channel): {mu:.3f} ± {sd:.3f}")
            print(f"  channel SELECTED per outer fold: {dict(picked)}  (does inner reliably pick the move/style channel?)")
            print("  vs fixed-channel outer-fold ARI (no selection):")
            for cn, (fm, fsd) in fixed.items(): print(f"    {cn:16} {fm:.3f} ± {fsd:.3f}")
        else:
            for ln in (["interpretable", "move", "both", "styledist"] if a.lens == "all" else [a.lens]):
                X, _ = lens_matrix(B, ln); mu, sd = marker_recovery(X, y, k)
                print(f"  marker-recovery lens={ln:12} held-out ARI={mu:.3f} ± {sd:.3f}")
    elif a.cmd == "transfer":
        texts, tags = collect(grain=a.grain, scope=a.scope, cap=a.cap)
        Z, _ = lens_matrix(texts, a.lens); P = pca(Z)
        r = author_transfer(P, tags, k=a.k)
        print(f"\n=== AFFIRMATIVE author-blindness: leave-one-provenance-out basin TRANSFER (lens={a.lens} k={r['k']} n={len(texts)}) ===")
        print("  GENERALIZATION (THE test) — conf-ratio = held-out-author assignment-confidence / train; Δll = loglik gap.")
        print("    conf-ratio≈1 & Δll≈0 ⇒ unseen author lands in the SAME basins as snugly as train ⇒ author-blind by PRESENCE.")
        print("  REG-MIX JS — a DIAGNOSTIC only (sources differ in register-mix = EXPECTED/Grieve confound; NOT a verdict).")
        for r0 in sorted(r["rows"], key=lambda x: -x["conf_ratio"]):
            print(f"    {r0['prov']:16} n={r0['n']:>4}  conf-ratio={r0['conf_ratio']:.3f}  Δll={r0['dll']:+.2f}   [reg-mix JS={r0['js_regmix']:.3f}]")
        print(f"  mean conf-ratio = {r['mean_conf_ratio']:.3f}  (≈1 ⇒ basins generalize to unseen authors — blind by presence)")
        print(f"  mean Δll        = {r['mean_dll']:+.3f}  (≈0 ⇒ held-out authors as well-explained as train)")
    elif a.cmd == "scalegap":
        print(f"\n=== SCALE-AS-AXIS gap-from-null sweep (lens={a.lens}; obs ToMATo-persistence vs column-permuted null) ===")
        rows = []
        for g in a.grains.split(","):
            texts, tags = collect(grain=g, scope=a.scope, cap=a.cap)
            Z, keys = lens_matrix(texts, a.lens)
            gp = gap_from_null(Z, nperm=a.nperm)
            toks = float(np.mean([len(re.findall(r"[A-Za-z']+", t)) for t in texts])) if texts else 0.0
            r = relief(texts, tags, lens=a.lens, topo="tomato")    # nameless #has at this scale
            rows.append((g, len(texts), toks, gp))
            print(f"\n──── {g} (n={len(texts)}, mean-tokens/block={toks:.0f}) ────")
            print(f"  prominence obs={gp['obs']:.2f}  null={gp['null_mean']:.2f}±{gp['null_sd']:.2f} (p95={gp['null_p95']:.2f})  GAP={gp['gap']:+.2f}  z={gp['z']:.1f}")
            for w in r["wells"][:4]:
                has = " ".join(f"{kk}:{vv:+.1f}" for kk, vv in w["has"]) or "(near-mean plain)"
                topprov = sorted(w["provenance"].items(), key=lambda x: -x[1])[:3]
                print(f"    [W{w['id']} n={w['n']}] #has: {has}  ·prov: {dict(topprov)}")
        print("\n=== prominence-vs-scale curve (gap-from-null; token-covariate shown — scale ≠ just n/tokens) ===")
        for g, n, toks, gp in rows:
            print(f"  {g:8} n={n:>4} tok/blk={toks:>4.0f}  obs={gp['obs']:.2f}  GAP={gp['gap']:+.2f}  z={gp['z']:.1f}")
    elif a.cmd == "mfdfa":
        res = mfdfa_by_register()
        print("\n=== MFDFA per register — Δα (multifractal spectrum width) of the sentence-length-variability series ===")
        print("  prediction (Drożdż punctuation-LRC): regular-cadence/markup registers → NARROW Δα; rich prose → WIDE Δα.")
        print(f"  {'register':16} {'n':>5}  {'Δα':>6} {'h(2)':>6}  {'Δα_shuffled':>11}  (Δα≫shuf ⇒ real multifractality)")
        for tag, d in sorted(res.items(), key=lambda kv: kv[1]["dalpha"]):
            shuf = f"{d['dalpha_shuf']:.2f}" if d["dalpha_shuf"] is not None else "—"
            print(f"  {tag:16} {d['n']:>5}  {d['dalpha']:>6.2f} {d['h2']:>6.2f}  {shuf:>11}")
    elif a.cmd == "permainan":
        print("\n=== PERMAINAN (flow instrument) — IMPOSITION-FREE angular velocity vs shuffle-null, across the 5 Aperture bands ===")
        print("  (PROXY syad-angle lens; NO clustering/names/k per the F82 hoike. ratio<1 ⇒ consecutive segments more similar")
        print("   than chance ⇒ the text HOLDS stance ⇒ real trajectory structure. Judge-rated bridge: harness/rate-trajectory.sh)")
        print(f"  {'grain':8} {'n':>6}  {'velocity':>9} {'null':>7}  {'ratio':>6}")
        for d in permainan(scope=a.scope, cap=a.cap):
            if d.get("skip"): print(f"  {d['grain']:8} {d['n']:>6}  (too few, skipped)"); continue
            print(f"  {d['grain']:8} {d['n']:>6}  {d['velocity']:>9.3f} {d['null']:>7.3f}  {d['ratio']:>6.3f}")
    else:
        ap.print_help()

if __name__ == "__main__":
    main()
