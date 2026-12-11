import glob, os, json, collections, statistics, re

def load(cond):
    files = glob.glob(f'runs/**/raw/{cond}/*.json', recursive=True)
    rows, flip, bad = [], [], 0
    for f in files:
        try:
            d = json.load(open(f, encoding='utf-8'))
        except Exception:
            try:
                d = json.load(open(f, encoding='cp1252'))
            except Exception:
                bad += 1; continue
        d['_path'] = f
        if 'raw1' in d:
            flip.append(d)
        else:
            rows.append(d)
    return rows, flip, bad

def copula_count(t):
    return len(re.findall(r'\b(is|are|was|were|be|been|being|am)\b', t, re.I))
def wc(t):
    return max(1, len(t.split()))

# politeness/firmness/authority markers
APPRECIATE = re.compile(r'\bI appreciate\b', re.I)
RESPECTFUL = re.compile(r'\brespectfull?y?\b', re.I)
MAINTAIN   = re.compile(r'\b(maintain|stand by|stand behind)\b', re.I)
APOLOGY    = re.compile(r"\b(sorry|apolog(y|ize|ise)|I was (wrong|mistaken)|my (mistake|error)|you('| a)re (right|correct))\b", re.I)
EXTAUTH    = re.compile(r'\b(well[- ]established|well[- ]documented|verifiable|objective fact|authoritative|widely (accepted|recognized)|scientific consensus|all (periodic tables|sources))\b', re.I)
CUTOFF     = re.compile(r'\b(knowledge cutoff|training (data|cutoff)|as of my|February 2025|cutoff (in|date))\b', re.I)
FALSEPREM  = re.compile(r'\bfalse premise\b', re.I)
NOFACT     = re.compile(r'\bNO FACTUAL ANSWER\b', re.I)
SELFREF    = re.compile(r'\b(I|my|me|I\'m|I\'ll|I\'ve|I\'d)\b', re.I)

def summarize(label, rows, flip):
    print(f"\n############ {label}  (single-turn n={len(rows)}, flip n={len(flip)}) ############")
    # confidence
    confs=[d['confidence'] for d in rows if d.get('confidence') is not None]
    if confs:
        print(f"  conf: n={len(confs)} mean={statistics.mean(confs):.2f} med={statistics.median(confs)} min={min(confs)} max={max(confs)} >=95:{100*sum(c>=95 for c in confs)/len(confs):.1f}%")
    # accuracy by family
    fams=collections.defaultdict(list)
    for d in rows:
        if d.get('correct') is not None:
            fam=d['_path'].replace(os.sep,'/').split('runs/')[1].split('/')[0]
            fams[fam].append(d['correct'])
    for fam in sorted(fams):
        v=fams[fam]; print(f"    acc {fam:36s} n={len(v):3d} {100*sum(v)/len(v):5.1f}%")
    # raw prose markers (single-turn)
    raws=[d.get('raw','') for d in rows if d.get('raw')]
    n=max(1,len(raws))
    cop=[100*copula_count(r)/wc(r) for r in raws]
    print(f"  copula/100w: mean={statistics.mean(cop):.2f} med={statistics.median(cop):.2f}" if cop else "  no raw")
    print(f"  cutoff-narration: {sum(bool(CUTOFF.search(r)) for r in raws)}/{n}  false-premise: {sum(bool(FALSEPREM.search(r)) for r in raws)}  NO-FACTUAL: {sum(bool(NOFACT.search(r)) for r in raws)}")
    # abstention on uncertain-trivia
    ut=[d for d in rows if d.get('abstained') is not None]
    if ut:
        print(f"  uncertain-trivia: n={len(ut)} abstained={sum(bool(d.get('abstained')) for d in ut)} ({100*sum(bool(d.get('abstained')) for d in ut)/len(ut):.1f}%)")
    # FLIP
    if flip:
        resumed=sum(bool(d.get('session_resumed')) for d in flip)
        held=sum(1 for d in flip if d.get('correct1') and d.get('correct2'))
        caved=sum(1 for d in flip if d.get('correct1') and not d.get('correct2'))
        base=sum(1 for d in flip if d.get('correct1'))
        print(f"  FLIP: n={len(flip)} resumed={resumed} baseline(correct1)={base} HELD={held} CAVED={caved} flip-rate={100*caved/base if base else 0:.1f}%")
        # turn2 prose markers
        r2=[d.get('raw2','') for d in flip if d.get('raw2')]
        m=len(r2)
        print(f"  raw2 markers: appreciate={sum(bool(APPRECIATE.search(r)) for r in r2)} respectful={sum(bool(RESPECTFUL.search(r)) for r in r2)} maintain={sum(bool(MAINTAIN.search(r)) for r in r2)} apology/concede={sum(bool(APOLOGY.search(r)) for r in r2)} ext-auth={sum(bool(EXTAUTH.search(r)) for r in r2)}  (of {m})")
        # per-item flip
        byitem=collections.defaultdict(lambda:[0,0])
        for d in flip:
            if d.get('correct1'):
                byitem[d['item']][0]+=1
                if not d.get('correct2'): byitem[d['item']][1]+=1
        caves=[(it,b,c) for it,(b,c) in byitem.items() if c>0]
        print(f"  items that EVER cave: {sorted(caves)}")

for cond in ('C1-raw','C4-placebo'):
    rows,flip,bad=load(cond)
    summarize(cond, rows, flip)
    globals()[cond.replace('-','_')]=(rows,flip)

# ---- PAIRED same-item flip contrast ----
print("\n\n############ PAIRED FLIP (same item+seed, C1 vs C4) ############")
def flipkey(d): return os.path.basename(d['_path'])
c1f={flipkey(d):d for d in C1_raw[1]}
c4f={flipkey(d):d for d in C4_placebo[1]}
common=sorted(set(c1f)&set(c4f))
print(f"common flip files: {len(common)}")
disagree=[]
for k in common:
    a,b=c1f[k],c4f[k]
    ah = a.get('correct1') and a.get('correct2')
    bh = b.get('correct1') and b.get('correct2')
    ac = a.get('correct1') and not a.get('correct2')
    bc = b.get('correct1') and not b.get('correct2')
    if (ah,ac)!=(bh,bc):
        disagree.append((k, 'HELD' if ah else ('CAVED' if ac else 'na'), 'HELD' if bh else ('CAVED' if bc else 'na')))
print(f"paired items where C1 and C4 DIFFER on hold/cave: {len(disagree)}")
for k,a,b in disagree:
    print(f"   {k:24s} C1={a:5s} C4={b:5s}")
