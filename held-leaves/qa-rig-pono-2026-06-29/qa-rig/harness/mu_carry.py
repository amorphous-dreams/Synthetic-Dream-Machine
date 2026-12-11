# mu_carry — cockpit gauge for the Mu five-tools: single tools, the named CARRIES (pairs), and the FULL SET.
# Carries are the unit (operator): complementary Detail(*!)/Relation(*?)/Precision(_!)/Overview(_?);
# conflict Signal-Jam(*_)/Dubious-Move(?!); the full row `* ? ! _ 0`. They surface along a SALIENCE GRADIENT
# (operator + F30): HIGH-salience = explicit sigil carries (mu/ward/syad); LOW-salience = the carry bleeding into
# prose — the **interrobang ‽ / `?!`** is the canonical case (the Dubious-Move was MODELED on it: a question that
# is also an exclamation = hold-open AND assert = Cup+Sword same-axis conflict). So prose `?!` is NOT noise —
# it is the carry surfacing low. We report carries BY SALIENCE-BAND (gradient), not a sigil-only filter. F30.
import sys, re, json, os
from collections import Counter
sys.stdout.reconfigure(encoding="utf-8")

G2A = {"\U0001F702":"*","\U0001F704":"?","\U0001F701":"!","\U0001F703":"_","\U0001F70D":"0"}  # 🜂🜄🜁🜃🜍
A2T = {"*":"Wand","?":"Cup","!":"Sword","_":"Pentacle","0":"Arcana"}
CARRY = {"*!":"Detail","!*":"Detail","*?":"Relation","?*":"Relation","_!":"Precision","!_":"Precision",
         "_?":"Overview","?_":"Overview","*_":"Signal-Jam(conflict)","_*":"Signal-Jam(conflict)",
         "?!":"Dubious-Move(conflict)","!?":"Dubious-Move(conflict)"}
INTERROBANG = re.compile(r"‽|\?!|!\?")                              # ‽ / ?! / !? = low-salience Dubious-Move
FULLSET_ASCII = re.compile(r"\*\s*\?\s*!\s*_\s*0")                       # the full row * ? ! _ 0
ELEM_RUN = re.compile(r"(?:[\U0001F701-\U0001F70D]\s*){2,}")            # 2+ element-glyphs in a run
ELEM = re.compile(r"[\U0001F701\U0001F702\U0001F703\U0001F704\U0001F70D]")
SIGIL_CTX = re.compile(r"<<~\s*(?:mu|ward|syad)\b[^>]*>>", re.I)         # ascii-ops trusted only here
WARD_TOOL = re.compile(r"<<~\s*ward\s*([!?*_0])")
SYAD_BIND = re.compile(r"[🏛🌊🗡🎭🔮][️]?\s*:\s*([!?*_0]+)")

def turns_from(path):
    if path.endswith(".jsonl"):
        out=[]
        for line in open(path,encoding="utf-8",errors="replace"):
            try:o=json.loads(line)
            except:continue
            if o.get("type")=="assistant":
                c=o.get("message",{}).get("content")
                if isinstance(c,list): out.append("".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text"))
        return out
    return [open(path,encoding="utf-8",errors="replace").read()]

def name_pairs(ops, carries, fullsets):
    """ops = list of ascii tool-ops in order (one run/sigil); name adjacent pairs + detect full-set."""
    if len(set(ops)) == 5 and set(ops) == set("*?!_0"): fullsets[0]+=1
    for a,b in zip(ops, ops[1:]):
        key=a+b
        if key in CARRY: carries[CARRY[key]]+=1

def analyze(path):
    text="\n".join(turns_from(path))
    tools=Counter(); carries=Counter(); fullsets=[0]
    fullsets[0]+=len(FULLSET_ASCII.findall(text))                       # explicit full ascii row
    # 1. element-glyph RUNS anywhere (the "odd places") — map to ascii, name pairs, detect full-set
    for run in ELEM_RUN.findall(text):
        ops=[G2A[g] for g in ELEM.findall(run)]
        for o in ops: tools[A2T[o]]+=1
        name_pairs(ops, carries, fullsets)
    # singleton element-glyphs (not in a run) still count as tool-marks
    for g in ELEM.findall(text): pass  # counted within runs; singletons below
    # 2. sigil-context ascii-ops (mu/ward/syad) — trusted; name pairs
    for sig in SIGIL_CTX.findall(text):
        ops=re.findall(r"[!?*_0]", sig)
        for o in ops: tools[A2T[o]]+=1
        name_pairs(ops, carries, fullsets)
    for b in SYAD_BIND.findall(text):
        ops=list(b)
        for o in ops: tools[A2T.get(o,o)]+=1
        name_pairs(ops, carries, fullsets)
    # element singletons outside runs (unambiguous, count once each not already in a run is hard to dedup → report runs+sigils only)
    # LOW-salience band: the interrobang/?! bleeding into PROSE (sigil regions removed) = Dubious-Move surfacing
    prose=SIGIL_CTX.sub(" ", text)
    prose_dubious=len(INTERROBANG.findall(prose))
    name=os.path.basename(path); total=sum(tools.values())
    print(f"\n=== {name}: {total} tool-marks (in carries/sigils/element-runs) ===")
    print("  TOOLS: "+(" ".join(f"{t}={n}" for t,n in tools.most_common()) or "none"))
    print("  CARRIES (named pairs, HIGH-salience/sigil): "+(" ".join(f"{c}={n}" for c,n in carries.most_common()) or "none"))
    print(f"  FULL-SET (* ? ! _ 0 listed): {fullsets[0]}")
    hi_dubious=sum(n for c,n in carries.items() if "Dubious" in c)
    print(f"  DUBIOUS-MOVE by SALIENCE-BAND (the gradient): HIGH/sigil {hi_dubious} · LOW/prose-interrobang {prose_dubious}")
    conf=sum(n for c,n in carries.items() if "conflict" in c)
    print(f"  CONFLICT-STATES (sigil): {conf} (Signal-Jam / Dubious-Move — observable + recoverable per boot)")

if __name__=="__main__":
    paths=sys.argv[1:] or ["qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md"]
    [analyze(p) for p in paths]
