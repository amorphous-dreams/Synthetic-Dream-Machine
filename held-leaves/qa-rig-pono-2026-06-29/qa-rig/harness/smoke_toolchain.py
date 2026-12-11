# smoke_toolchain — exercise the whole analysis toolchain on REAL data end-to-end (not just imports).
# Corpora: judge-run cells (structured) + long-form identity-collapse + home-dir work sessions.
import sys, os, glob, re, statistics, traceback
H="C:/Users/josh.fontany"; R=H+"/.claude"; HARN=R+"/qa-rig/harness"
sys.path.insert(0, HARN)
def rd(p, n=200000):
    try: return open(p, encoding="utf-8", errors="replace").read()[:n]
    except Exception as e: return f"__READFAIL__{e}"
def trial(name, fn):
    try:
        r = fn(); s=str(r); print(f"  PASS  {name}:  {s[:110]}")
    except Exception as e:
        print(f"  FAIL  {name}:  {type(e).__name__}: {str(e)[:130]}")

# ---- corpora ----
idc   = rd(R+"/qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md")
recon = rd(H+"/_recon_chatbucket.txt")
eprime= rd(H+"/2026-05-22-181410-always-narrate-with-e-prime-game-rules-active-no.txt")
onto  = rd(H+"/2026-05-26-144617-lares-ontology-stack.txt")
jr    = sorted(glob.glob(R+"/qa-rig/judge-runs/syad_kahea-2*/raw/two-t1__*F3*sigil.txt"))
jsample = rd(jr[0]) if jr else ""
sessions = {"identity-collapse":idc, "recon-chatbucket":recon, "e-prime":eprime, "lares-ontology":onto}
print("=== CORPORA loaded (chars) ===")
for k,v in sessions.items(): print(f"  {k:18s} {len(v) if not v.startswith('__READFAIL__') else v}")
print(f"  judge-sample        {len(jsample)} ({os.path.basename(jr[0]) if jr else 'NONE'})")

print("\n=== 1. register_scan.scan_text (commitment register) on each corpus ===")
from register_scan import scan_text
for k,v in sessions.items():
    if not v.startswith("__READFAIL__"):
        trial(f"register/{k}", lambda v=v: scan_text(v))

print("\n=== 2. emoji + alchemical-glyph detection on house corpora ===")
import emoji
STANCE=['\U0001F3DB','\U0001F30A','\U0001F5E1','\U0001F3AD','\U0001F52E']
def glyphcount(t): return {"stance-emoji":sum(t.count(c) for c in STANCE),
                           "alchemical(U+1F70x)":sum(1 for ch in t if 0x1F700<=ord(ch)<=0x1F77F),
                           "is_emoji_works":emoji.is_emoji('\U0001F3DB')}
trial("glyph/recon", lambda: glyphcount(recon))
trial("glyph/identity-collapse", lambda: glyphcount(idc))

print("\n=== 3. textdistance Smith-Waterman (cross-session similarity) ===")
import textdistance
trial("SW recon-vs-eprime(2k)", lambda: round(textdistance.smith_waterman.normalized_similarity(recon[:2000], eprime[:2000]),3))

print("\n=== 4. faststylometry Burrows's Delta (numpy-2 validation) ===")
def fast_delta():
    from faststylometry import Corpus
    from faststylometry.burrows_delta import calculate_burrows_delta
    from faststylometry.en import tokenise_remove_pronouns_en
    train=Corpus(); train.add_book("A","a1",recon[:8000]); train.add_book("B","b1",eprime[:8000])
    train.tokenise(tokenise_remove_pronouns_en)
    test=Corpus(); test.add_book("?","t",onto[:8000]); test.tokenise(tokenise_remove_pronouns_en)
    d=calculate_burrows_delta(train, test); return "delta shape "+str(getattr(d,'shape',type(d).__name__))
trial("faststylometry Burrows-Delta", fast_delta)

print("\n=== 5. pybiber feature-extract end-to-end (numpy-2 validation, API discovery) ===")
def pybiber_extract():
    import spacy, polars as pl
    from pybiber import spacy_parse, biber
    nlp=spacy.load("en_core_web_sm")
    df=pl.DataFrame({"doc_id":["d1","d2"],"text":[recon[:4000], eprime[:4000]]})
    parsed=spacy_parse(df, nlp); feats=biber(parsed)
    return f"feature matrix {feats.shape}"
trial("pybiber spacy_parse+biber", pybiber_extract)

print("\n=== 6. Voice-lens (voices_semantic logic) on the work-sessions ===")
DIST=['map[- ]?wisp','mischief[- ]?muse','ink[- ]?clerk','tide[- ]?caller','breach[- ]?watch','hierophant','scryer','liminal','artificer','pedagogue','lorekeeper']
D_RE=re.compile(r'\b(?:'+'|'.join(DIST)+r')\b',re.I)
SIG=re.compile(r'<<~.*?>>',re.DOTALL)
ATTR=re.compile(r'(?m)^[*_>#\- ]{0,4}(?:mask:\s*)?(?:lares|council|stranger|'+'|'.join(DIST)+r')\b[^:\n]{0,32}[:：]',re.I)
def voicelens(t): return {"distinct-names":len(D_RE.findall(t)),"sigil-spans":len(SIG.findall(t)),"attrib-forms":len(ATTR.findall(t))}
for k in ["recon-chatbucket","e-prime","lares-ontology","identity-collapse"]:
    v=sessions[k]
    if not v.startswith("__READFAIL__"): trial(f"voice-lens/{k}", lambda v=v: voicelens(v))
print("\n=== SMOKE COMPLETE ===")
