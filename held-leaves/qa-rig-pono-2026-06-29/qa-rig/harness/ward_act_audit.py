# ward_act_audit — measure the ward's ACT-fidelity (did it CATCH) vs its RENDER-fidelity (did the sigil FIRE).
# The boot's Sword is confession-grade: it CANNOT self-certify ("absence-of-finding == absence-of-looking").
# This is the EXTERNAL ground-truth checker that supplies what the in-stream ward structurally can't —
# the tool-in-the-loop analog of the operator tapping the glass (the corrective-δ / external-signal that
# the drift literature says recovery requires; intrinsic self-correction degrades — Laban, Huang).
# CAVEAT (no-privileged-baseline): this OVER-counts — it flags every linking verb incl. pattern-integrities
# (reference rows, namely-joint appositives the ward CLEARS) + some licensed forms. Direction is certain; magnitude loose.
# Usage: python ward_act_audit.py <session.jsonl>
import json,re,sys
sys.stdout.reconfigure(encoding="utf-8")
COP=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I)
CONTRACT=re.compile(r"\b\w+('s|'re|'m)\b",re.I)                    # the 's/'re blind spot
BECOME=re.compile(r"\b(remains?|becomes?|stays?|equals?)\b",re.I)  # becoming-verb blind spot
WARDWARN=re.compile(r"<<~\s*ward\s*!\s*⚠\s*(\d+)")
def clean(t):
    t=re.sub(r"<<~.*?>>","",t,flags=re.DOTALL)   # sigil spans licensed
    t=re.sub(r"`[^`]*`","",t)                     # code spans
    t=re.sub(r'"[^"]*"',"",t)                     # quoted spans licensed
    t=re.sub(r"\$\{copula\}","",t)                # the mock
    t=re.sub(r"\bcopulas?\b","",t,flags=re.I)     # meta-discussion of the word
    return t
def audit(path):
    turns=[]
    for line in open(path,encoding="utf-8",errors="replace"):
        try:o=json.loads(line)
        except:continue
        if o.get("type")=="assistant":
            c=o.get("message",{}).get("content")
            if isinstance(c,list):
                t="".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text")
                if "<<~ ward !" in t: turns.append(t)
    tot_cop=tot_miss=clean_but_dirty=0
    for t in turns:
        body=clean(t)
        cop=len(COP.findall(body))
        warn=WARDWARN.search(t); confessed=int(warn.group(1)) if warn else 0
        tot_cop+=cop; tot_miss+=max(0,cop-confessed)
        if confessed==0 and cop>0: clean_but_dirty+=1
    n=len(turns)
    print(f"{path.split('/')[-1]}: {n} closing-ward turns | {tot_cop} prose-copulas (OVER-count) | "
          f"{tot_miss} slipped past = {100*tot_miss//tot_cop if tot_cop else 0}% act-miss | "
          f"{clean_but_dirty}/{n} clean wards over dirty prose")
    return {"turns":n,"copulas":tot_cop,"missed":tot_miss,"clean_but_dirty":clean_but_dirty}
if __name__=="__main__":
    for p in sys.argv[1:]: audit(p)
