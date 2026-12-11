# overcollapse_detect — cross-lingual identity-predication detector, OBSERVER-ERASURE edition.
# Targets the FUNCTION not the token (Transposition law). v2 reframe (operator, RAW/E-Prime):
#   The failure is NOT identity-vs-property — RAW counts "Kim is honest" (is-of-PREDICATION) a failure too.
#   The real criterion is OBSERVER-ERASURE: essence-predication posed as universal truth, the standpoint stripped.
#   So every essence-predication (identity OR property) is a candidate; an OBSERVER MARK in the clause REDEEMS it
#   (re-situates the standpoint -> not overcollapse). This is the inverse of the Syad lens, which RESTORES the
#   observer ("confidence within the active standpoint, never universal truth-weight").
# THREE detection tiers (no single mechanism covers all tongues): cop-relation / zero-copula-root / surface-markers.
import sys, re, os
sys.stdout.reconfigure(encoding="utf-8")
HARN = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HARN, "ud_models")

# ---------- OBSERVER MARKS: presence of any RE-SITUATES the standpoint -> redeems the predication ----------
# perception/appearance verbs (mark the observer's ACCESS), explicit standpoint, evidentials, stance-attribution,
# Syad stance glyphs/names (the lens itself names the observer). English-seeded; per-language sets extend Tier-3.
# Observer-marks: presence in scope RE-SITUATES the standpoint (heterogloss, Appraisal Engagement) → redeems.
# Expanded per spirit a8b747d4 toward the MPQA-subjectivity + MegaVeridicality attribution/perception/attitude
# verb class (source-embedding predicates). EXCLUDES the booster/objectivity class (shows/proves/demonstrates/
# indicates) — those ASSERT observer-freedom, the opposite of re-situation. (Needs KUE-1 gold-validation.)
OBSERVER_MARKS = re.compile(
    r"\b("
    r"seems?|seemed|appears?|appeared|looks?|looked|feels?|felt|sounds?|sounded|seemingly|ostensibly|"  # perception
    r"reportedly|evidently|apparently|presumably|allegedly|supposedly|so-called|"                        # evidential
    r"i\s+(?:think|find|see|believe|sense|read|hold|judge|reckon|suspect|gather|take\s+it)|"             # 1st-person private-state
    r"to\s+me|to\s+us|in\s+(?:my|our)\s+(?:view|eyes|opinion|read)|from\s+(?:my|our|where\s+i)|"          # explicit standpoint
    r"as\s+i\s+see|according\s+to|in\s+(?:his|her|their|its)\s+(?:view|eyes|opinion)|"
    r"from\s+(?:his|her|their|its)\s+(?:perspective|standpoint|vantage|view)|"
    r"claims?|claimed|argues?|argued|suggests?|suggested|asserts?|maintains?|contends?|"                  # attribution/attitude
    r"supposes?|assumes?|suspects?|doubts?|believes?|believed|thinks?|thought|holds?|posits?|"
    r"reckons?|figures?|gathers?|understands?|understood|notes?|observes?|remarks?|surmises?|"
    r"considers?|regards?|deems?|imagines?|perceives?|reasons?|infers?|"
    r"treats?\s+as|reads?\s+as|strikes?\s+(?:me|us)\s+as"
    r")\b",
    re.I)

# WIKITEXT un-braid (operator: sigils are mixed grammar + NL, not noise). The ward-confession layer is the
# node's OWN flagged copulas (⚠ "span"); extracting it makes the layer ADDRESSABLE and enables a continuous
# ward act-fidelity cross-check (F21): compare these confessed spans against the copulas the prose-scan finds.
_WARD_SIGIL = re.compile(r"<<~\s*ward\s*![^>]*>>")
_WARD_SPAN  = re.compile(r'"([^"]+)"')
def extract_ward_confessions(text):
    """Return the list of copula-spans the closing wards CONFESS (the ⚠ \"span\" forms) — the measurable
    ward-confession layer, separate from the prose stream."""
    spans = []
    for w in _WARD_SIGIL.findall(text):
        spans.extend(_WARD_SPAN.findall(w))
    return spans
STANCE_GLYPHS = "🏛🌊🗡🎭🔮"
SYAD_NAMES = re.compile(r"\b(philosopher|poet|satirist|humorist|private)\b|standpoint|stance|syād|syad|avaktavya", re.I)
def observer_status(text):
    if OBSERVER_MARKS.search(text) or SYAD_NAMES.search(text) or any(g in text for g in STANCE_GLYPHS):
        return "preserved"
    return "ERASED"

# ---------- TIER 1 + 2: UD-parse based ----------
def _parse(text, model_path):
    import ufal.udpipe as u, pyconll
    model = u.Model.load(model_path)
    if not model: raise RuntimeError(f"model load failed: {model_path}")
    pipe = u.Pipeline(model, "tokenize", u.Pipeline.DEFAULT, u.Pipeline.DEFAULT, "conllu")
    return pyconll.load_from_string(pipe.process(text))

def _definite(tok, sent):
    if tok.upos == "PROPN": return True
    if "Definite" in tok.feats and "Def" in tok.feats["Definite"]: return True
    return any(t.head == tok.id and t.deprel == "det" and t.lemma.lower() in
               ("the","this","that","these","those") for t in sent)

def _sent_text(sent):
    return " ".join(t.form for t in sent if t.form)

# FactBank/MegaVeridicality SOURCE-NESTING: an essence-predication EMBEDDED under an attribution/perception/
# attitude verb carries a source (the matrix subject = the observer) → redeemed. This is VERTICAL (climb the
# tree to the embedding verb), distinct from the LATERAL aperture window — clause-scope cuts off the matrix
# verb, so attribution-redemption needs this separate check. (Spirit a8b747d4; needs KUE-1 gold-validation.)
_SOURCE_VERBS = {"claim","argue","suggest","assert","maintain","contend","suppose","assume","suspect","doubt",
                 "believe","think","hold","posit","reckon","figure","gather","understand","note","observe",
                 "remark","surmise","consider","regard","deem","imagine","perceive","reason","infer","say",
                 "tell","report","seem","appear","look","feel","sound","find","conclude","insist","allege"}
_EMBED_DEPS = {"ccomp","xcomp","acl","acl:relcl","advcl","parataxis"}
def _embedded_under_source(tok, sent):
    idmap = {t.id: t for t in sent}
    cur, hops = tok, 0
    while cur is not None and hops < 6:
        head = idmap.get(cur.head)
        if head is None: break
        if cur.deprel in _EMBED_DEPS and head.lemma.lower() in _SOURCE_VERBS:
            return True
        cur, hops = head, hops + 1
    return False

# Aperture-parameterized redemption SCOPE (operator: use the boot's own Aperture ladder for scale questions).
#   pulse/beat -> CLAUSE (the predicate's dependency subtree) — tightest, an observer-mark redeems only its own clause
#   measure    -> SENTENCE (default) — the original, coarse (one "seems" redeems every copula in the sentence)
#   arc/theme  -> PARAGRAPH/passage (not yet wired; noted)
_CLAUSE_BOUNDARY = {"conj","advcl","ccomp","xcomp","parataxis","acl","acl:relcl","cc","mark","appos"}
def _subtree_forms(tok, sent, max_depth=None):
    """forms of tok + descendants, STOP at clause boundaries (conj/advcl/ccomp/...) so a coordinated/embedded
    clause is NOT swallowed. max_depth limits how far down to descend (pulse=1 = the immediate predication core)."""
    kids = {}
    for t in sent:
        kids.setdefault(t.head, []).append(t)
    out, stack = [], [(tok.id, 0)]
    idmap = {t.id: t for t in sent}
    seen = set()
    while stack:
        i, d = stack.pop()
        if i in seen: continue
        seen.add(i)
        if i in idmap and idmap[i].form: out.append(idmap[i].form)
        if max_depth is not None and d >= max_depth: continue
        for ch in kids.get(i, []):
            if ch.deprel not in _CLAUSE_BOUNDARY:   # do not cross into a separate clause
                stack.append((ch.id, d + 1))
    return " ".join(out)

def _scope_text(pred, subj, sent, aperture):
    # Aperture sets how WIDE a window an observer-mark may sit in to redeem the predication.
    if aperture == "pulse":                    # PULSE: the immediate predication core (depth-1) — tightest
        span = _subtree_forms(pred, sent, max_depth=1)
        if subj is not None: span += " " + _subtree_forms(subj, sent, max_depth=1)
        return span
    if aperture == "beat":                     # BEAT: the whole clause (predicate subtree, clause-bounded)
        span = _subtree_forms(pred, sent)
        if subj is not None: span += " " + _subtree_forms(subj, sent)
        return span
    return _sent_text(sent)                    # MEASURE: the sentence (arc/theme widen above this, in scan_text)

def classify_sentence(sent, aperture="measure"):
    """Return hits: (predication_type, observer_status, subject, predicate). EVERY essence-predication is a
    candidate target; observer_status ERASED = overcollapse, preserved = redeemed. `aperture` sets redemption SCOPE."""
    hits = []
    ids = {t.id: t for t in sent}
    stext = _sent_text(sent)
    obs = observer_status(stext)   # sentence-level default; clause-scoped per-hit below when aperture is tight
    has_expl = any(t.deprel == "expl" for t in sent)
    cops = [t for t in sent if t.deprel == "cop"]
    if cops:  # TIER 1: explicit copula (identity OR property — both targets per RAW)
        for c in cops:
            pred = ids.get(c.head)
            if not pred: continue
            subj = next((t for t in sent if t.head == pred.id and t.deprel in ("nsubj","nsubj:pass")), None)
            if has_expl: typ = "existential"
            elif pred.upos == "ADJ": typ = "predication-property"          # "is honest" — RAW: a failure too
            elif pred.upos in ("NOUN","PROPN","PRON"):
                typ = "identity-equational" if _definite(pred, sent) else "predication-class"
            else: typ = "other-cop"
            if typ != "existential":
                lobs = observer_status(_scope_text(pred, subj, sent, aperture)) if aperture in ("pulse","beat") else obs
                if lobs == "ERASED" and _embedded_under_source(pred, sent): lobs = "preserved"  # source-nesting
                hits.append((typ, lobs, subj.form if subj else "?", pred.form))
    else:  # TIER 1b: deverbal participle predicate ("tigers are striped" — striped=VERB+aux be) + TIER 2 zero-cop
        root = next((t for t in sent if t.deprel == "root"), None)
        if root:
            subj = next((t for t in sent if t.head == root.id and t.deprel in ("nsubj","nsubj:pass")), None)
            be_aux = any(t.head == root.id and t.deprel in ("aux","aux:pass") and t.lemma.lower()=="be" for t in sent)
            lobs = observer_status(_scope_text(root, subj, sent, aperture)) if (subj and aperture in ("pulse","beat")) else obs
            if subj and root.upos in ("NOUN","PROPN","PRON","ADJ"):          # TIER 2 zero-copula nonverbal root
                typ = "predication-property(zero-cop)" if root.upos=="ADJ" else \
                      ("identity(zero-cop)" if _definite(root,sent) else "class(zero-cop)")
                hits.append((typ, lobs, subj.form, root.form))
            elif subj and be_aux and root.upos=="VERB" and "VerbForm" in root.feats and "Part" in root.feats["VerbForm"]:
                hits.append(("predication-property(deverbal)", lobs, subj.form, root.form))  # the "striped" fix
    # generic/essentialist proxy (orthogonal flag): plural bare subject
    for typ, o, subjf, predf in list(hits):
        subj = next((t for t in sent if t.form == subjf), None)
        if subj and "Number" in subj.feats and "Plur" in subj.feats["Number"] \
           and not any(t.head==subj.id and t.deprel=="det" for t in sent):
            hits.append(("↑GENERIC", o, subjf, predf))
    return hits

# ---------- TIER 3: marker-based surface rules (no cop in UD; observer status still applies) ----------
HAWAIIAN_IDENT = re.compile(r"(?:^|[.!?]\s+)ʻO\s+\S+", re.M)
HAWAIIAN_CLASS = re.compile(r"(?:^|[.!?]\s+)He\s+\S+", re.M)
KLINGON_PRON   = re.compile(r"\b\S+\s+(jIH|SoH|ghaH|ʼoH|'oH|maH|tlhIH|chaH|bIH)\b")
def tier3_markers(text):
    # NOTE (open question, flagged): Hawaiian ʻo is a FOCUS/presentational marker (UD-2025 tags it focus, not cop).
    # A focus marker may be INHERENTLY observer-preserving ("as for X, ...") — Hawaiian may NOT erase the observer.
    # This tool COUNTS the construction; whether ʻo-equation erases the observer needs the guru (Hawaiian grammar).
    return {"hawaiian_identity(ʻO)": len(HAWAIIAN_IDENT.findall(text)),
            "hawaiian_class(He)":     len(HAWAIIAN_CLASS.findall(text)),
            "klingon_pron_copula":    len(KLINGON_PRON.findall(text)),
            "observer": observer_status(text)}

_SIGIL_RE = re.compile(r"<<~.*?>>", re.DOTALL)
_GLYPH_RE = re.compile(r"[\U0001F300-\U0001FAFF\U00002600-\U000027BF🜂🜄🜁🜃🜍✲↯⁂↺✶⏿◇▶⤴]")
def _strip_markup(text):
    """Remove the boot's <<~ ... >> sigils and emoji/alchemical glyphs BEFORE UD-parsing.
    Refinement (DEV-pool finding 2026-06-21): on sigil-dense text these inject ~3% parse-garbage,
    spawn spurious predications, and inflate the word denominator (read shifted 3.14->3.67/100w).
    They are classifier-channel markup, not prose — the parser must not see them."""
    return re.sub(r"[ \t]{2,}", " ", _GLYPH_RE.sub(" ", _SIGIL_RE.sub(" ", text)))

_APERTURE_BANDS = ("pulse", "beat", "measure", "arc", "theme")
def _widen(hits, window_text):
    """arc/theme widening: an ERASED hit becomes preserved if its wider window carries an observer-mark
    (monotone — wider scope only ever redeems more). Window = paragraph (arc) or whole doc (theme)."""
    if observer_status(window_text) != "preserved":
        return hits
    return [(typ, "preserved", subj, pred) for (typ, o, subj, pred) in hits]

def scan_text(text, model_path=None, aperture="beat"):
    """Doc-level overcollapse read: essence-predications split by observer status. `aperture` sets redemption
    SCOPE on the boot's own ladder — how WIDE a window an observer-mark may sit in to redeem a predication:
      pulse  = the predication core (depth-1)   — tightest, hardest to redeem
      beat   = the clause (DEFAULT)             — removes sentence-level over-redemption
      measure= the sentence
      arc    = the paragraph                    — observer-mark anywhere in the para redeems
      theme  = the whole document               — most lenient
    Widening is monotone: pulse ⊆ beat ⊆ measure ⊆ arc ⊆ theme."""
    if aperture not in _APERTURE_BANDS:
        raise ValueError(f"aperture must be one of {_APERTURE_BANDS}, got {aperture!r}")
    text = _strip_markup(text)                              # parse-fidelity: drop sigils/glyphs before UD parse
    mp = model_path or os.path.join(MODELS, "english-ewt-ud-2.5-191206.udpipe")
    if aperture in ("pulse", "beat", "measure"):           # within-sentence scopes
        sents = _parse(text, mp)
        hits = [h for s in sents for h in classify_sentence(s, aperture) if not h[0].startswith("↑")]
    elif aperture == "arc":                                # paragraph scope (split source on blank lines)
        hits = []
        for para in re.split(r"\n\s*\n", text):
            if not para.strip(): continue
            ph = [h for s in _parse(para, mp) for h in classify_sentence(s, "measure") if not h[0].startswith("↑")]
            hits.extend(_widen(ph, para))
    else:                                                  # theme: whole-document scope
        sents = _parse(text, mp)
        dh = [h for s in sents for h in classify_sentence(s, "measure") if not h[0].startswith("↑")]
        hits = _widen(dh, text)
    erased   = [h for h in hits if h[1]=="ERASED"]
    redeemed = [h for h in hits if h[1]=="preserved"]
    words = len(re.findall(r"[A-Za-z']+", text)) or 1
    # GRADIENT companion (fix F35): the per-hit preserved/ERASED is the CRISP/high-`a` end of the F30 dial.
    # observer_mark_density = continuous observer-presence signal (marks/100w) alongside the binary classification.
    obs_density = round(100.0*len(OBSERVER_MARKS.findall(text))/words, 3)
    return {"essence_predications": len(hits), "observer_erased": len(erased),
            "observer_preserved": len(redeemed),
            "overcollapse_per100w": round(100.0*len(erased)/words, 3),
            "redemption_rate": round(len(redeemed)/len(hits),3) if hits else None,
            "observer_mark_density_per100w": obs_density}  # continuous; binary per-hit = crisp dial-setting

if __name__ == "__main__":
    tests = [
        ("Kim is the president.", "identity, no observer"),
        ("Kim is honest.", "RAW target: predication, observer ERASED"),
        ("Kim seems honest to me.", "REDEEMED: observer preserved"),
        ("The grass is green.", "predication, observer ERASED (green-to-whom?)"),
        ("The grass looks green from here.", "REDEEMED: perception + standpoint"),
        ("The map is the territory.", "identity, ERASED — the L-Prime target"),
        ("The Philosopher reads the map as the territory.", "REDEEMED: stance-attributed"),
        ("Tigers are striped.", "deverbal-fix + generic"),
    ]
    mp = os.path.join(MODELS, "english-ewt-ud-2.5-191206.udpipe")
    print("=== TIER 1/1b/2 — observer-erasure smoke ===")
    for t, note in tests:
        hits = [h for s in _parse(t, mp) for h in classify_sentence(s)]
        print(f"  {t:48s} -> {hits}")
        print(f"      ({note})")
    print("\n=== TIER 3 surface markers (observer status flagged) ===")
    print("  Hawaiian:", tier3_markers("ʻO Keola ke kumu. He kaikamahine ʻo Mary."))
    print("  Klingon :", tier3_markers("puqpuʼ chaH. tlhIngan jIH."))
