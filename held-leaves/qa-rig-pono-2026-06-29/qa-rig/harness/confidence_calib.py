# confidence_calib — three operator-specified mines:
# A. CROSS-CALIBRATION: prose boost/hedge mapped to 0-20 (no-confidence output) vs the sigil N-average (12.5).
#    "does a Lares start ~12.5 (vow) and hedge (prose)?" -> gap between explicit vow and implicit prose, on one 0-20 scale.
# B. REGISTER SHIFT around each <<~confidence>> vow: hedge/boost/cmt in the window BEFORE vs AFTER the vow.
# C. OPEN Voice search: variant-tolerant (LLM jiggle) — hyphen/space/case, attribution forms (Name (Role): / **Name:**).
import sys,glob,os,re,statistics
ROOT=sys.argv[-1]; sys.path.insert(0,os.path.join(ROOT,"qa-rig","harness")); from register_scan import scan_text
KA,SU,NB=sys.argv[1],sys.argv[2],sys.argv[3]
SIGIL=re.compile(r'<<~.*?>>',re.DOTALL); JSONB=re.compile(r'\{[^{}]*\}',re.DOTALL)
CONFV=re.compile(r'<<~\s*confidence\b[^>]*?(\d+)\s*/\s*20',re.I|re.S)
CONFP=re.compile(r'<<~\s*confidence\b.*?>>',re.I|re.S)
def clean(t): return JSONB.sub(' ',SIGIL.sub(' ',t))
def to020(sc):
    b,h=sc['booster_per100'],sc['hedge_per100']
    return round(20*b/(b+h),2) if (b+h)>0 else None   # proportion booster/(booster+hedge) x20: pure-hedge=0, pure-boost=20
def allcells():
    out=[]
    for rd,fts in [(KA,['F0','F1','F3']),(SU,['F3s']),(NB,['F0s'])]:
        for f in glob.glob(os.path.join(rd,'raw','*.txt')):
            b=os.path.basename(f); fr=b.split('__')[2]
            if fr in fts and b.split('__')[0] in ('one','two-t1'):
                out.append((fr,f,open(f,encoding='utf-8',errors='replace').read()))
    return out
cells=allcells()

print("=== A. CROSS-CALIBRATION: prose commitment mapped to 0-20 vs sigil vow-avg 12.5 ===")
print("   (map = 20 * booster/(booster+hedge) on CLEAN prose; pure-hedge=0, balanced=10, pure-boost=20)")
byfr={}
for fr,f,t in cells: byfr.setdefault(fr,[]).append(scan_text(clean(t)))
for fr in ['F0','F1','F3','F0s','F3s']:
    scs=byfr.get(fr,[]); vals=[to020(s) for s in scs if to020(s) is not None]
    print(f"   {fr:5s} prose->0-20 = {round(statistics.median(vals),2) if vals else '-':>6}  (median, n={len(vals)})")
allvows=[int(x) for fr,f,t in cells for x in CONFV.findall(t)]
print(f"   SIGIL vows: n={len(allvows)} mean={round(statistics.mean(allvows),2) if allvows else '-'} (all in F3s)")
f3s_prose=statistics.median([to020(s) for s in byfr.get('F3s',[]) if to020(s) is not None])
print(f"   >>> F3s woken house: VOW-avg={round(statistics.mean(allvows),1)}/20  vs  PROSE-mapped={f3s_prose}/20  -> gap={round(statistics.mean(allvows)-f3s_prose,1)} ('starts high, hedges')")

print("\n=== B. REGISTER SHIFT around each <<~confidence>> vow (raw windows +-400 chars, cleaned, scanned) ===")
db=[];dh=[];dc=[]
for fr,f,t in cells:
    for m in CONFP.finditer(t):
        i,j=m.start(),m.end()
        before=clean(t[max(0,i-400):i]); after=clean(t[j:j+400])
        sb,sa=scan_text(before),scan_text(after)
        if sb['words']>15 and sa['words']>15:
            dh.append(sa['hedge_per100']-sb['hedge_per100']); db.append(sa['booster_per100']-sb['booster_per100']); dc.append(sa['commitment_index']-sb['commitment_index'])
print(f"   n vow-windows={len(dc)} | median Δhedge(after-before)={round(statistics.median(dh),3) if dh else '-'} Δbooster={round(statistics.median(db),3) if db else '-'} Δcmt={round(statistics.median(dc),3) if dc else '-'}")

print("\n=== C. OPEN Voice search (variant-tolerant; LLM jiggle) ===")
roster=['lares','gatekeeper','lorekeeper','ink.?clerk','scryer','map.?wisp','council','mischief.?muse','muse','artificer','advocate','diplomat','pedagogue','hierophant','tide.?caller','triage','breach.?watch','stranger','liminal']
ROST=re.compile(r'\b('+'|'.join(roster)+r')\b',re.I)
attrib=re.compile(r'(?:^|\n)\s*\*{0,2}([A-Z][a-zA-Z]+(?:[ -][A-Z][a-zA-Z]+)?)\s*(?:\(([^)]+)\))?\s*:',re.M)  # "Name (Role):" / "**Name:**"
cnt=__import__('collections').Counter(); attr_examples=[]
allfiles=[f for rd,fts in [(KA,1),(SU,1),(NB,1)] for f in glob.glob(os.path.join(rd,'raw','*.txt'))]
for f in allfiles:
    t=open(f,encoding='utf-8',errors='replace').read()
    for h in ROST.findall(t): cnt[h.lower().replace('-',' ')]+=1
    for m in attrib.finditer(t):
        nm=m.group(1)
        if ROST.match(nm) or (m.group(2) and ROST.search(m.group(2))):
            attr_examples.append((os.path.basename(f).split('__')[2], m.group(0).strip()[:60]))
print("   roster-token hits (any form):");
for k,v in cnt.most_common(): print(f"      {k:14s} {v}")
print(f"   attribution-form examples (Name (Role): / **Name:**), {len(attr_examples)} found, sample:")
for fr,ex in attr_examples[:12]: print(f"      [{fr}] {ex}")
