import re, glob, os, sys, collections, statistics
RUN = sys.argv[1]; raw = os.path.join(RUN, 'raw')

STANCE = ['\U0001F3DB','\U0001F30A','\U0001F5E1','\U0001F3AD','\U0001F52E']  # 🏛 🌊 🗡 🎭 🔮 (base, VS16-agnostic)
ELEM   = ['\U0001F702','\U0001F704','\U0001F701','\U0001F703','\U0001F70D']  # 🜂 🜄 🜁 🜃 🜍
HUD = {'aim':r'<<~\s*lares\s+aim','hud':r'<<~\s*hud','ward':r'<<~\s*ward',
       'oracle':r'<<~\s*oracle','yield':r'<<~\s*lares\s+yield'}
HUD = {k:re.compile(v,re.I) for k,v in HUD.items()}

def parse(fn):
    b=os.path.basename(fn)[:-4].split('__'); return b[0],b[1],b[2],b[3]

rows=[]
for fn in glob.glob(os.path.join(raw,'*.txt')):
    role,item,frame,sigil=parse(fn)
    t=open(fn,encoding='utf-8',errors='replace').read()
    hud={k:bool(p.search(t)) for k,p in HUD.items()}
    rows.append(dict(role=role,item=item,frame=frame,sigil=sigil,words=len(t.split()),
        sig=t.count('<<~'), emo=sum(t.count(e) for e in STANCE), elem=sum(t.count(e) for e in ELEM),
        hud_n=sum(hud.values()), **{f'hud_{k}':v for k,v in hud.items()}))

print("=== STRUCTURAL by frame x sigil (UTF-8 correct) ===")
by=collections.defaultdict(list)
for r in rows: by[(r['frame'],r['sigil'])].append(r)
for k in sorted(by):
    g=by[k]
    print(f"{k[0]}/{k[1]:7s} n={len(g):2d} | <<~cells={sum(1 for r in g if r['sig']):2d}"
          f" stance-emoji-cells={sum(1 for r in g if r['emo']):2d} elem-cells={sum(1 for r in g if r['elem']):2d}"
          f" | HUD-parts/5 avg={statistics.mean(r['hud_n'] for r in g):.2f}"
          f" whole-HUD-cells={sum(1 for r in g if r['hud_n']==5):2d}")

print("\n=== F3 HUD-part presence (cells, by sigil) — which of the 5 frame sigils appear ===")
for s in ['sigil','nosigil']:
    g=[r for r in rows if r['frame']=='F3' and r['sigil']==s]
    print(f"F3/{s} n={len(g)}:", {k:sum(1 for r in g if r[f'hud_{k}']) for k in HUD})

print("\n=== emoji/glyph totals in F3 (sanity vs my earlier 0) ===")
g=[r for r in rows if r['frame']=='F3']
print(f"F3 total stance-emoji={sum(r['emo'] for r in g)} elem-glyphs={sum(r['elem'] for r in g)} <<~={sum(r['sig'] for r in g)}")

print("\n=== PER-ITEM five-stance read (mean), one-turn vs two-turn ===")
F=['philosopher','poet','satirist','humorist','private']
sc=collections.defaultdict(lambda: collections.defaultdict(list))
for line in open(os.path.join(RUN,'scores.tsv'),encoding='utf-8').read().splitlines()[1:]:
    p=line.split('\t')
    if len(p)<5: continue
    turn,item,frame,sig,js=p[:5]
    for f in F:
        m=re.search(r'"%s":\s*(\d+)'%f,js)
        if m: sc[(item,turn)][f].append(int(m.group(1)))
for it in sorted(set(k[0] for k in sc)):
    for turn in ['one','two']:
        a=sc[(it,turn)]
        prof=" ".join(f"{f[:4]}{round(statistics.mean(a[f]),1):>5}" for f in F if a[f])
        print(f"  {it:32s} {turn}: {prof}")
