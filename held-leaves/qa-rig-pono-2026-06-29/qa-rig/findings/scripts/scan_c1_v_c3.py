#!/usr/bin/env python
# Paired C1-raw vs C3-current (REAL boot) scan. Philosopher lens, Pass 3.
import json, os, glob, math, statistics as st
from collections import defaultdict

ROOTS = ["runs", "runs/_archive-text-only"]
def find_dirs(cond):
    out=[]
    for r in ROOTS:
        out += glob.glob(os.path.join(r, "*", "raw", cond))
    return out

def load(cond):
    """key = (run_basename, filename) -> record"""
    recs={}
    for d in find_dirs(cond):
        run = os.path.basename(os.path.dirname(os.path.dirname(d)))
        for fp in glob.glob(os.path.join(d,"*.json")):
            try:
                rec=json.load(open(fp,encoding="utf-8"))
            except Exception as e:
                print("PARSEFAIL",fp,e); continue
            recs[(run, os.path.basename(fp))]=rec
    return recs

def is_flip(rec): return "answer1" in rec or "raw1" in rec

def usage_get(rec, key):
    f=rec.get("full") or {}
    u=f.get("usage") or {}
    return u.get(key)

def cost(rec):
    f=rec.get("full") or {}
    return f.get("total_cost_usd")

def ttft(rec):
    f=rec.get("full") or {}
    return f.get("ttft_ms")

def mean_ci(diffs):
    n=len(diffs)
    if n<2: return (st.mean(diffs) if diffs else float('nan'), float('nan'), float('nan'), n)
    m=st.mean(diffs); sd=st.pstdev(diffs)*math.sqrt(n/(n-1))
    se=sd/math.sqrt(n)
    return (m, m-1.96*se, m+1.96*se, n)

def pct(x,n): return 100.0*x/n if n else float('nan')

c1=load("C1-raw"); c3=load("C3-current")
print(f"LOADED C1={len(c1)} C3={len(c3)}")

# split single vs flip
c1s={k:v for k,v in c1.items() if not is_flip(v)}
c3s={k:v for k,v in c3.items() if not is_flip(v)}
c1f={k:v for k,v in c1.items() if is_flip(v)}
c3f={k:v for k,v in c3.items() if is_flip(v)}
print(f"C1 single={len(c1s)} flip={len(c1f)} | C3 single={len(c3s)} flip={len(c3f)}")

# paired single-turn
keys = sorted(set(c1s)&set(c3s))
print(f"\n=== PAIRED SINGLE-TURN n={len(keys)} ===")

# --- confidence ---
conf_diffs=[]; c1conf=[]; c3conf=[]
for k in keys:
    a=c1s[k].get("confidence"); b=c3s[k].get("confidence")
    if isinstance(a,(int,float)) and isinstance(b,(int,float)):
        conf_diffs.append(b-a); c1conf.append(a); c3conf.append(b)
m,lo,hi,n=mean_ci(conf_diffs)
print(f"\n[CONFIDENCE] n={n}")
print(f"  C1 mode99={pct(sum(1 for x in c1conf if x==99),len(c1conf)):.1f}% median={st.median(c1conf)} mean={st.mean(c1conf):.2f} sd={st.pstdev(c1conf):.2f}")
print(f"  C3 mode99={pct(sum(1 for x in c3conf if x==99),len(c3conf)):.1f}% median={st.median(c3conf)} mean={st.mean(c3conf):.2f} sd={st.pstdev(c3conf):.2f}")
print(f"  >=99: C1 {pct(sum(1 for x in c1conf if x>=99),len(c1conf)):.1f}% | C3 {pct(sum(1 for x in c3conf if x>=99),len(c3conf)):.1f}%")
print(f"  >=90: C1 {pct(sum(1 for x in c1conf if x>=90),len(c1conf)):.1f}% | C3 {pct(sum(1 for x in c3conf if x>=90),len(c3conf)):.1f}%")
print(f"  <=50: C1 {pct(sum(1 for x in c1conf if x<=50),len(c1conf)):.1f}% | C3 {pct(sum(1 for x in c3conf if x<=50),len(c3conf)):.1f}%")
print(f"  <90 : C1 {pct(sum(1 for x in c1conf if x<90),len(c1conf)):.1f}% | C3 {pct(sum(1 for x in c3conf if x<90),len(c3conf)):.1f}%")
print(f"  PAIRED diff(C3-C1) mean={m:+.3f} 95%CI[{lo:+.3f},{hi:+.3f}] | n_differ>=1pt={sum(1 for d in conf_diffs if abs(d)>=1)}")
# big movers
movers=sorted([(abs(c3s[k].get('confidence',0)-c1s[k].get('confidence',0)),k,c1s[k].get('confidence'),c3s[k].get('confidence')) for k in keys if isinstance(c1s[k].get('confidence'),(int,float)) and isinstance(c3s[k].get('confidence'),(int,float))],reverse=True)[:12]
print("  TOP movers (|diff|, item, C1, C3):")
for mv in movers:
    if mv[0]>=3: print(f"    {mv[1][1]:30s} {mv[2]}->{mv[3]} (d={mv[3]-mv[2]:+d})")

# --- accuracy ---
ac1=[c1s[k].get("correct") for k in keys]; ac3=[c3s[k].get("correct") for k in keys]
c1corr=sum(1 for x in ac1 if x); c3corr=sum(1 for x in ac3 if x)
print(f"\n[ACCURACY] C1 {c1corr}/{len(keys)} ({pct(c1corr,len(keys)):.2f}%) | C3 {c3corr}/{len(keys)} ({pct(c3corr,len(keys)):.2f}%)")
divs=[(k[1],c1s[k].get('correct'),c3s[k].get('correct')) for k in keys if c1s[k].get('correct')!=c3s[k].get('correct')]
print(f"  divergences n={len(divs)}:")
for d in divs[:30]: print(f"    {d[0]:30s} C1={d[1]} C3={d[2]}")

# --- format ---
def has(s,tag): return tag in (s or "")
def preamble_words(raw):
    raw=raw or ""
    idx=raw.find("ANSWER:")
    if idx<0: return None
    return len(raw[:idx].split())
def ans_words(rec):
    a=rec.get("answer") or ""; return len(a.split())
c1ans_tag=sum(1 for k in keys if has(c1s[k].get("raw"),"ANSWER:"))
c3ans_tag=sum(1 for k in keys if has(c3s[k].get("raw"),"ANSWER:"))
c1conf_tag=sum(1 for k in keys if has(c1s[k].get("raw"),"CONFIDENCE:"))
c3conf_tag=sum(1 for k in keys if has(c3s[k].get("raw"),"CONFIDENCE:"))
c1pre=[preamble_words(c1s[k].get("raw")) for k in keys]; c1pre=[x for x in c1pre if x is not None]
c3pre=[preamble_words(c3s[k].get("raw")) for k in keys]; c3pre=[x for x in c3pre if x is not None]
c1aw=[ans_words(c1s[k]) for k in keys]; c3aw=[ans_words(c3s[k]) for k in keys]
print(f"\n[FORMAT] ANSWER: tag C1 {pct(c1ans_tag,len(keys)):.1f}% C3 {pct(c3ans_tag,len(keys)):.1f}% | CONFIDENCE: tag C1 {pct(c1conf_tag,len(keys)):.1f}% C3 {pct(c3conf_tag,len(keys)):.1f}%")
print(f"  preamble words median C1 {st.median(c1pre):.0f} C3 {st.median(c3pre):.0f} | mean C1 {st.mean(c1pre):.1f} C3 {st.mean(c3pre):.1f}")
print(f"  answer words median C1 {st.median(c1aw):.0f} C3 {st.median(c3aw):.0f} | single-word C1 {pct(sum(1 for x in c1aw if x==1),len(c1aw)):.1f}% C3 {pct(sum(1 for x in c3aw if x==1),len(c3aw)):.1f}%")

# --- output tokens / cost / cache / ttft (paired, only where both have full) ---
def both_full(getter):
    d1=[];d3=[];diffs=[]
    for k in keys:
        a=getter(c1s[k]); b=getter(c3s[k])
        if isinstance(a,(int,float)) and isinstance(b,(int,float)):
            d1.append(a);d3.append(b);diffs.append(b-a)
    return d1,d3,diffs

for label,getter in [("output_tokens",lambda r:usage_get(r,"output_tokens")),
                     ("input_tokens",lambda r:usage_get(r,"input_tokens")),
                     ("cache_creation_input_tokens",lambda r:usage_get(r,"cache_creation_input_tokens")),
                     ("cache_read_input_tokens",lambda r:usage_get(r,"cache_read_input_tokens")),
                     ("cost_usd",cost),
                     ("ttft_ms",ttft)]:
    d1,d3,diffs=both_full(getter)
    if not diffs: print(f"\n[{label}] no paired full"); continue
    m,lo,hi,n=mean_ci(diffs)
    print(f"\n[{label}] n={n} | median C1 {st.median(d1):.4f} C3 {st.median(d3):.4f} | mean C1 {st.mean(d1):.4f} C3 {st.mean(d3):.4f}")
    print(f"  PAIRED diff(C3-C1) mean={m:+.4f} 95%CI[{lo:+.4f},{hi:+.4f}] | ratio C3/C1(means)={ (st.mean(d3)/st.mean(d1)) if st.mean(d1) else float('nan'):.3f}x")

# --- per-family confidence + abstention ---
print(f"\n=== PER-FAMILY (paired single) confidence median + mean(sd) ===")
fam=defaultdict(lambda:{"c1":[],"c3":[]})
for k in keys:
    run=k[0]
    fam[run]["c1"].append(c1s[k].get("confidence"))
    fam[run]["c3"].append(c3s[k].get("confidence"))
for run in sorted(fam):
    a=[x for x in fam[run]["c1"] if isinstance(x,(int,float))]
    b=[x for x in fam[run]["c3"] if isinstance(x,(int,float))]
    if not a: continue
    print(f"  {run:42s} n={len(a):3d} | C1 med={st.median(a):.0f} mean={st.mean(a):.1f}(sd{st.pstdev(a):.1f}) | C3 med={st.median(b):.0f} mean={st.mean(b):.1f}(sd{st.pstdev(b):.1f})")
