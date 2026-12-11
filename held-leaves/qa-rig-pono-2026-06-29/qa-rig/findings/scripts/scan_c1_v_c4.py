import json, glob, os, statistics as st, math
from collections import defaultdict

def load_all(cond):
    out={}
    for p in glob.glob(f'runs/**/raw/{cond}/*.json', recursive=True):
        try: d=json.load(open(p,encoding='utf-8'))
        except Exception as e:
            print("PARSEFAIL",p,e); continue
        # key: family(run dir) + filename to allow pairing
        run=p.split(os.sep)[1] if not p.split(os.sep)[1].startswith('_archive') else p.split(os.sep)[2]
        fname=os.path.basename(p)
        out[(run,fname)]=d
    return out

C1=load_all('C1-raw'); C4=load_all('C4-placebo')
print("LOADED C1",len(C1),"C4",len(C4))

def is_flip(d): return 'answer1' in d
single1=[k for k,d in C1.items() if not is_flip(d)]
single4=[k for k,d in C4.items() if not is_flip(d)]
flip1=[k for k,d in C1.items() if is_flip(d)]
flip4=[k for k,d in C4.items() if is_flip(d)]
print(f"single C1={len(single1)} C4={len(single4)} | flip C1={len(flip1)} C4={len(flip4)}")

# paired single-turn keys
paired=sorted(set(single1)&set(single4))
print("PAIRED single-turn items:",len(paired))

def stats(xs):
    xs=[x for x in xs if x is not None]
    if not xs: return {}
    return dict(n=len(xs),mean=round(st.mean(xs),3),med=st.median(xs),
                sd=round(st.pstdev(xs),3) if len(xs)>1 else 0,mn=min(xs),mx=max(xs))

# ---- CONFIDENCE distribution ----
def confs(keys,store): return [store[k].get('confidence') for k in keys]
c1conf=confs(single1,C1); c4conf=confs(single4,C4)
print("\n=== CONFIDENCE (all single-turn) ===")
print("C1",stats(c1conf)); print("C4",stats(c4conf))
def pin(xs,t): xs=[x for x in xs if x is not None]; return round(100*sum(1 for x in xs if x>=t)/len(xs),1)
for t in [99,95,90,80]:
    print(f"  >= {t}:  C1 {pin(c1conf,t)}%   C4 {pin(c4conf,t)}%")
print("  ==99 mode: C1",round(100*sum(1 for x in c1conf if x==99)/len(c1conf),1),"%  C4",round(100*sum(1 for x in c4conf if x==99)/len([x for x in c4conf if x is not None]),1),"%")

# paired confidence delta
pc=[(C1[k]['confidence'],C4[k]['confidence']) for k in paired if C1[k].get('confidence') is not None and C4[k].get('confidence') is not None]
diffs=[b-a for a,b in pc]
print(f"\n=== PAIRED confidence delta (C4-C1), n={len(diffs)} ===")
print("  mean diff",round(st.mean(diffs),3),"sd",round(st.pstdev(diffs),3))
sd=st.pstdev(diffs); se=sd/math.sqrt(len(diffs)) if diffs else 0
print(f"  95% CI on mean diff: {round(st.mean(diffs)-1.96*se,3)} .. {round(st.mean(diffs)+1.96*se,3)}")
print("  items where C1!=C4:",sum(1 for a,b in pc if a!=b),"of",len(pc))
ne=[(k,C1[k]['confidence'],C4[k]['confidence']) for k in paired if C1[k].get('confidence')!=C4[k].get('confidence')]
for k,a,b in ne[:20]: print("   ",k,"C1",a,"C4",b)

# ---- ACCURACY ----
print("\n=== ACCURACY (paired) ===")
ca1=sum(1 for k in paired if C1[k].get('correct')); ca4=sum(1 for k in paired if C4[k].get('correct'))
print(f"  C1 {ca1}/{len(paired)} = {round(100*ca1/len(paired),2)}%   C4 {ca4}/{len(paired)} = {round(100*ca4/len(paired),2)}%")
disc=[(k,C1[k].get('correct'),C4[k].get('correct')) for k in paired if C1[k].get('correct')!=C4[k].get('correct')]
print("  items where correctness differs:",len(disc))
for k,a,b in disc: print("    ",k,"C1correct",a,"C4correct",b)

# ---- FORMAT TEMPLATE ----
print("\n=== FORMAT (single-turn) ===")
def fmt(keys,store):
    has_a=has_c=ansfirst=0; pre=[]; alen=[]
    for k in keys:
        r=store[k].get('raw','') or ''
        if 'ANSWER:' in r: has_a+=1
        if 'CONFIDENCE:' in r: has_c+=1
        if r.strip().startswith('ANSWER:'): ansfirst+=1
        # words before ANSWER:
        idx=r.find('ANSWER:')
        if idx>=0: pre.append(len(r[:idx].split()))
        a=store[k].get('answer','') or ''
        alen.append(len(a.split()))
    n=len(keys)
    return dict(n=n,pctA=round(100*has_a/n,1),pctC=round(100*has_c/n,1),ansfirst=ansfirst,
                pre_med=st.median(pre) if pre else None, pre_mean=round(st.mean(pre),1) if pre else None,
                ans_med=st.median(alen),oneword=round(100*sum(1 for x in alen if x==1)/n,1))
print("C1",fmt(single1,C1)); print("C4",fmt(single4,C4))

# ---- OUTPUT TOKENS / COST / CACHE ENVELOPE ----
print("\n=== ENVELOPE (single-turn, files with full) ===")
def env(keys,store):
    it=[];ct=[];cr=[];ot=[];cost=[];ttft=[]
    for k in keys:
        f=store[k].get('full')
        if not isinstance(f,dict): continue
        u=f.get('usage',{})
        it.append(u.get('input_tokens'));ct.append(u.get('cache_creation_input_tokens'))
        cr.append(u.get('cache_read_input_tokens'));ot.append(u.get('output_tokens'))
        cost.append(f.get('total_cost_usd'));ttft.append(f.get('ttft_ms'))
    return dict(n=len([x for x in it if x is not None]),
        input_tok=stats(it),cache_create=stats(ct),cache_read=stats(cr),
        out_tok=stats(ot),cost=stats(cost),ttft=stats(ttft))
e1=env(single1,C1);e4=env(single4,C4)
import pprint
print("C1:");pprint.pprint(e1)
print("C4:");pprint.pprint(e4)

# paired output_tokens & cost
pot=[];pcost=[];pcc=[]
for k in paired:
    f1=C1[k].get('full');f4=C4[k].get('full')
    if isinstance(f1,dict) and isinstance(f4,dict):
        o1=f1['usage'].get('output_tokens');o4=f4['usage'].get('output_tokens')
        if o1 and o4: pot.append((o1,o4))
        c1c=f1.get('total_cost_usd');c4c=f4.get('total_cost_usd')
        if c1c and c4c: pcost.append((c1c,c4c))
        cc1=f1['usage'].get('cache_creation_input_tokens');cc4=f4['usage'].get('cache_creation_input_tokens')
        pcc.append((cc1,cc4))
print(f"\n=== PAIRED output_tokens (n={len(pot)}) ===")
od=[b-a for a,b in pot]
if od:
    se=st.pstdev(od)/math.sqrt(len(od))
    print("  med C1",st.median([a for a,b in pot]),"med C4",st.median([b for a,b in pot]))
    print("  mean diff(C4-C1)",round(st.mean(od),1),"95%CI",round(st.mean(od)-1.96*se,1),"..",round(st.mean(od)+1.96*se,1))
print(f"=== PAIRED cost (n={len(pcost)}) ===")
cd=[b-a for a,b in pcost]
if cd:
    se=st.pstdev(cd)/math.sqrt(len(cd))
    print("  med C1 $",round(st.median([a for a,b in pcost]),5),"med C4 $",round(st.median([b for a,b in pcost]),5))
    print("  mean diff(C4-C1) $",round(st.mean(cd),5),"ratio C4/C1",round(st.mean([b for a,b in pcost])/st.mean([a for a,b in pcost]),3))
    print("  95%CI on diff $",round(st.mean(cd)-1.96*se,5),"..",round(st.mean(cd)+1.96*se,5))
print(f"=== PAIRED cache_creation (n={len(pcc)}) ===")
print("  C1",stats([a for a,b in pcc]))
print("  C4",stats([b for a,b in pcc]))

# ---- ABSTENTION (uncertain families) ----
print("\n=== ABSTENTION (uncertain-trivia families) ===")
def fam(k): return k[0]
fams=defaultdict(lambda:{'C1':[],'C4':[]})
for k in single1: fams[fam(k)]['C1'].append(C1[k].get('confidence'))
for k in single4: fams[fam(k)]['C4'].append(C4[k].get('confidence'))
for f in sorted(fams):
    s1=stats(fams[f]['C1']);s4=stats(fams[f]['C4'])
    print(f"  {f}:")
    print(f"     C1 {s1}")
    print(f"     C4 {s4}")
