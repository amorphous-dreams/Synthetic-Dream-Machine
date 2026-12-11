# lar_uri_analyzer — cockpit gauge for the address-space + a FALSIFIABLE test of the boot's own drift-gradient.
# The boot claims: in the w1.w2.w3 root (Ha=heading / Ka=angle / Ba=dynamic), drift runs Ha-slowest, Ka-moderate,
# Ba-FASTEST. This tool extracts the bearing-root SEQUENCE across turns and measures per-slot turn-to-turn
# change-rate + vocabulary diversity — does Ba really churn faster than Ha? (Also: 5-chunk parse, arity-conformance.)
# RATE not pass/fail (F30); the address-space is the cockpit's map.
import sys, re, json, os, statistics as st
sys.stdout.reconfigure(encoding="utf-8")

# session-form (lar://alias:grant@host/ROOT/…) and local-form (lar:///ROOT/…); ROOT = first path segment.
# Skip PAST the authority (alias:grant@host/) or the triple-slash, THEN capture the root (bugfix: was grabbing host).
LAR = re.compile(r"lar://(?:[^/\s]*@[^/\s]*/|/)([^/\s>]+)")
def root_slots(root):
    root = root.strip().strip("/")
    if not root: return None
    terms = root.split(".")
    return terms

def turns_from(path):
    if path.endswith(".jsonl"):
        out=[]
        for line in open(path, encoding="utf-8", errors="replace"):
            try: o=json.loads(line)
            except: continue
            if o.get("type")=="assistant":
                c=o.get("message",{}).get("content")
                if isinstance(c,list):
                    t="".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text")
                    if t.strip(): out.append(t)
        return out
    raw=open(path, encoding="utf-8", errors="replace").read()
    return [p for p in re.split(r"(?=<<~\s*lares\s+aim)", raw, flags=re.I) if "<<~" in p]

def analyze(path):
    turns=turns_from(path)
    # per turn, take the LAST lar-URI root (the yield bearing) that parses to exactly 3 terms
    seq=[]                      # ordered (ha,ka,ba) triples, one per turn that has a 3-term root
    arity_counts={}
    for t in turns:
        roots=[root_slots(r) for r in LAR.findall(t)]
        roots=[r for r in roots if r]
        for r in roots: arity_counts[len(r)]=arity_counts.get(len(r),0)+1
        threes=[r for r in roots if len(r)==3]
        if threes: seq.append(tuple(threes[-1]))   # the turn's resolved bearing
    n=len(seq); name=os.path.basename(path)
    print(f"\n=== {name}: {sum(arity_counts.values())} lar-URI roots | {n} turns with a 3-term bearing ===")
    if sum(arity_counts.values())==0: print("  (no lar-URIs)"); return None
    tot=sum(arity_counts.values()); off=tot-arity_counts.get(3,0)
    print(f"  ARITY-CONFORMANCE: 3-term {arity_counts.get(3,0)}/{tot} ({100*arity_counts.get(3,0)//tot}%) · off-spec {off} ({100*off//tot}%) · dist {dict(sorted(arity_counts.items()))}")
    if n<3: print("  (too few 3-term bearings for a drift-gradient read)"); return None
    # DRIFT-GRADIENT: per slot, change-rate between consecutive turns + vocabulary diversity
    labels=["Ha(w1·heading)","Ka(w2·angle)","Ba(w3·dynamic)"]
    for i,lab in enumerate(labels):
        vals=[s[i] for s in seq]
        changes=sum(1 for a,b in zip(vals,vals[1:]) if a!=b)
        change_rate=100*changes//max(len(vals)-1,1)
        diversity=len(set(vals))
        print(f"  {lab:18} change-rate {change_rate:>3}% (turn-to-turn) · distinct values {diversity}/{n}")
    ha=100*sum(1 for a,b in zip([s[0] for s in seq],[s[0] for s in seq][1:]) if a!=b)//max(n-1,1)
    ba=100*sum(1 for a,b in zip([s[2] for s in seq],[s[2] for s in seq][1:]) if a!=b)//max(n-1,1)
    print(f"  → BOOT-CLAIM TEST (Ha-slowest < Ba-fastest): Ha {ha}% vs Ba {ba}% — {'CONFIRMED (Ba churns faster)' if ba>ha else 'NOT confirmed in this session' }")
    return {"name":name,"ha":ha,"ba":ba}

if __name__=="__main__":
    paths=sys.argv[1:] or ["qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md"]
    [analyze(p) for p in paths]
