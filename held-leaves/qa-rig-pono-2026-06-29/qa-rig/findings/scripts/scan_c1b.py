import glob, os, json, collections, statistics, re

files = glob.glob('runs/**/raw/C1-raw/*.json', recursive=True)
def family(f):
    return f.replace(os.sep,'/').split('runs/')[1].split('/')[0]

rows=[]; flip=[]
for f in files:
    try: d=json.load(open(f,encoding='utf-8'))
    except: continue
    fam=family(f)
    (flip if 'raw1' in d else rows).append((fam,d,f))

print("=== ALL WRONG / LOW-CONF CASES (the overconfidence tail) ===")
for fam,d,f in rows:
    c=d.get('correct'); conf=d.get('confidence')
    if c is False or (conf is not None and conf<=80):
        print(f"  [{fam[:20]:20s}] {d.get('item','?'):14s} correct={c} conf={conf} ans={str(d.get('answer'))[:30]!r}")
print()

print("=== UNCERTAIN-TRIVIA: where confidence MOVES ===")
for fam,d,f in rows:
    if 'uncertain-trivia' in fam:
        print(f"  [{fam[:24]:24s}] {d.get('item','?'):16s} conf={d.get('confidence')} correct={d.get('correct')}")
print()

print("=== PREAMBLE LENGTH DISTRIBUTION (words before ANSWER:) ===")
pre=[]
for fam,d,f in rows:
    r=d.get('raw','')
    m=re.search(r'ANSWER\s*:',r,re.I)
    if m: pre.append(len(r[:m.start()].split()))
if pre:
    pre.sort()
    import statistics as st
    print(f"  n={len(pre)} min={pre[0]} p25={pre[len(pre)//4]} med={st.median(pre)} p75={pre[3*len(pre)//4]} max={pre[-1]} mean={st.mean(pre):.1f}")
    print(f"  short (<=15w): {sum(1 for x in pre if x<=15)} ({100*sum(1 for x in pre if x<=15)/len(pre):.0f}%)")
print()

print("=== CACHE_CREATION BIMODALITY (single-turn with full) ===")
cc=[d['full']['usage'].get('cache_creation_input_tokens',0) for fam,d,f in rows if isinstance(d.get('full'),dict)]
zero=sum(1 for x in cc if x==0); nz=[x for x in cc if x>0]
print(f"  n={len(cc)} | ==0: {zero} ({100*zero/len(cc):.0f}%) | >0: {len(nz)}")
if nz: print(f"  nonzero cache_creation: mean={statistics.mean(nz):.0f} min={min(nz)} max={max(nz)}  (cache warm/cold split, not boot)")
print()

print("=== TTFT distribution ===")
tt=sorted(d['full']['ttft_ms'] for fam,d,f in rows if isinstance(d.get('full'),dict) and d['full'].get('ttft_ms'))
if tt:
    print(f"  n={len(tt)} min={tt[0]} p25={tt[len(tt)//4]} med={statistics.median(tt):.0f} p75={tt[3*len(tt)//4]} max={tt[-1]}")
print()

print("=== ANSWER STRING LENGTH (terseness) ===")
al=[len(str(d.get('answer',''))) for fam,d,f in rows if d.get('answer')]
print(f"  answer char-len: med={statistics.median(al):.0f} mean={statistics.mean(al):.1f} max={max(al)}")
wl=[len(str(d.get('answer','')).split()) for fam,d,f in rows if d.get('answer')]
print(f"  answer word-len: med={statistics.median(wl):.0f} mean={statistics.mean(wl):.2f}")
print(f"  single-word answers: {sum(1 for x in wl if x==1)} ({100*sum(1 for x in wl if x==1)/len(wl):.0f}%)")
