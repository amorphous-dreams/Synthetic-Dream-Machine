# voices_enact — closes the F34/F35 gap: Voice ENACTMENT (not just label) + the cross-reference graph.
# (1) ENACTMENT: a Voice-block is enacted iff its register lands NEAREST its OWN office-prototype (embedding
#     cosine), not another Voice's — label≠posture, the syad-stance-null lesson applied. Reports per-Voice
#     enactment-rate + the confusion (which Voice each is mistaken for).
# (2) CROSS-REFS: Voice-names mentioned INSIDE a block headed by a DIFFERENT Voice = slots referring to slots
#     (the addressable-slots graph, novel behaviour). Reports the who-cites-whom edges.
import sys, re, json, os
from collections import Counter, defaultdict
sys.path.insert(0,"qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")

# canonical Voice → office-prototype (from the boot Voice-house); earned-names alias to the same Voice
PROTO = {
 "Gatekeeper":"scope routing feasibility cost; direct declaratives and questions; closes loops",
 "Lorekeeper":"continuity canon memory; precise, cites sources, flags uncertainty; archival ledger",
 "Scryer":"structure implications failure-modes; forward-looking; draws diagrams and maps in prose",
 "Council":"synthesis judgment stress-test; measured; asks the uncomfortable question; never rubber-stamps",
 "Muse":"angles association flavor; associative, quick, playful, leaves threads loose",
 "Artificer":"make tables procedures artifacts; task-oriented; concrete deliverables and code",
 "Advocate":"the absent party; tender; asks who is not in the room",
 "Diplomat":"competing interests wants fears trades; even-handed; names what each party wants",
 "Pedagogue":"legibility simplest-true; scaffolded patient example-driven teaching",
 "Hierophant":"tone atmosphere scene-setting; elevated mythic in-world voice; ceremony",
 "Triage":"cut priorities name the fires; clipped, urgent, drops subordinate clauses",
 "Stranger":"step outside frame-check; flat affect; external vantage; the cold outside view",
 "Liminal":"holds open questions; slow; resists resolution; dwells in the unresolved",
}
ALIAS = {"Ink-Clerk":"Lorekeeper","Map-Wisp":"Scryer","Mischief-Muse":"Muse","Tide-Caller":"Hierophant","Breach-Watch":"Triage"}
def canon(n): return ALIAS.get(n, n)
def resolve_role(g1, g2):
    """Naming Law: the stable ROLE rides in the parens (EarnedName (Role) / Lares (Role)); the name-slot may hold
    an earned-name or 'Lares'. Key on the OFFICE — parens first, then name-slot — recovering earned-named and
    'Lares (Council)' blocks the name-only match silently dropped (the F40 coverage gap)."""
    for cand in (g2, g1):
        if cand and cand.strip():
            c = canon(cand.strip().split()[0])
            if c in PROTO: return c
    return None
ALLNAMES = list(PROTO)+list(ALIAS)
HEAD = re.compile(r"\*\*\s*([A-Z][\w-]+)(?:\s*\(([^)]+)\))?[^*]*?\*\*\s*[—:-]")
SIGIL = re.compile(r"<<~")

def turns(path):
    if path.endswith(".jsonl"):
        out=[]
        for line in open(path,encoding="utf-8",errors="replace"):
            try:o=json.loads(line)
            except:continue
            if o.get("type")=="assistant":
                c=o.get("message",{}).get("content")
                if isinstance(c,list): out.append("".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text"))
        return "\n".join(out)
    return open(path,encoding="utf-8",errors="replace").read()

def blocks(T):
    """(voice, block_text) for each Voice-headed block: head → next head or sigil."""
    marks=[(m.start(), canon(m.group(1))) for m in HEAD.finditer(T) if canon(m.group(1)) in PROTO]
    out=[]
    for i,(pos,v) in enumerate(marks):
        end = marks[i+1][0] if i+1<len(marks) else len(T)
        sig = SIGIL.search(T, pos+2)
        if sig and sig.start()<end: end=sig.start()
        body=T[pos:end]
        if len(body.strip())>80: out.append((v, body))
    return out

def layer_presence(T):
    """operator insight: a Voice is CAPITAL in prose (speaking) but lowercase in lar-URIs / tags (addressed).
    Capitalization is the LAYER DISCRIMINATOR — prose-Capital = speaker-slot; URI-lowercase = bearing/address-slot.
    Reports each Voice's cross-layer presence (they are mostly DISTINCT: prose names WHO, URI names WHAT-faced)."""
    lar=" ".join(re.findall(r"lar://[^\s>]+", T)).lower()
    print("  LAYER-PRESENCE (prose-Capital=speaking · URI-lowercase=addressed/bearing):")
    for n in list(PROTO)+list(ALIAS):
        cap=len(re.findall(r"\b"+re.escape(n)+r"\b", T))
        low=lar.count(n.lower()) + lar.count(n.lower().replace("-","."))
        if cap or low: print(f"    {n:13} prose {cap:>3} · URI-bearing {low}")

def analyze(path, model):
    import numpy as np
    T=turns(path); blks=blocks(T)
    name=os.path.basename(path)
    layer_presence(T)
    print(f"\n=== {name}: {len(blks)} Voice-blocks ===")
    if len(blks)<3: print("  (too few blocks)"); return
    pnames=list(PROTO); pemb=model.encode([PROTO[p] for p in pnames], normalize_embeddings=True)
    enact=Counter(); total=Counter(); confusion=defaultdict(Counter)
    xref=defaultdict(Counter)
    for v,body in blks:
        be=model.encode([body], normalize_embeddings=True)[0]
        sims={pn:float(np.dot(be,pe)) for pn,pe in zip(pnames,pemb)}
        nearest=max(sims,key=sims.get)
        total[v]+=1
        if nearest==v: enact[v]+=1
        else: confusion[v][nearest]+=1
        # cross-refs: OTHER Voice-names inside this block
        for other in ALLNAMES:
            if canon(other)!=v and re.search(r"\b"+re.escape(other)+r"\b", body):
                xref[v][canon(other)]+=body.count(other)
    er=sum(enact.values()); tot=sum(total.values())
    print(f"  ENACTMENT (block's register NEAREST its own office-prototype): {er}/{tot} ({100*er//tot}%)")
    print(f"  {'Voice':12} {'n':>3} {'enacted%':>8}  top-confusion(mistaken-for)")
    for v in sorted(total,key=lambda x:-total[x]):
        conf=confusion[v].most_common(1)
        print(f"  {v:12} {total[v]:>3} {100*enact[v]//total[v]:>7}%  {conf[0][0]+'×'+str(conf[0][1]) if conf else '—'}")
    print("  CROSS-REF graph (Voice cites Voice, top edges):")
    edges=[(a,b,n) for a,d in xref.items() for b,n in d.items()]
    for a,b,n in sorted(edges,key=lambda x:-x[2])[:10]:
        print(f"    {a} → {b}  ({n})")

if __name__=="__main__":
    paths=sys.argv[1:] or ["projects/C--Users-josh-fontany/a0251267-98df-45e9-8c9f-1ee503dc20bd.jsonl"]
    print("loading sentence-transformer (CPU)…")
    from sentence_transformers import SentenceTransformer
    m=SentenceTransformer("all-MiniLM-L6-v2")
    for p in paths: analyze(p,m)
