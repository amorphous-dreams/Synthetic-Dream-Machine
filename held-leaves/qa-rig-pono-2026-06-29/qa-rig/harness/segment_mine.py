# segment_mine — deeper tooling. The judges BLEND memetic-wikitext into the JSON (emojis in JSON values,
# sigils mixed with prose). register_scan strips <<~..>> but NOT {..}, so one-turn register was measured
# partly on JSON-internal text. This segments each cell -> sigil-spans / JSON-blocks / CLEAN-prose,
# measures register on CLEAN prose only, and counts glyphs PER SEGMENT (prose vs json vs sigil).
import sys, glob, os, re, statistics, collections
ROOT = sys.argv[-1]
sys.path.insert(0, os.path.join(ROOT, "qa-rig", "harness"))
from register_scan import scan_text

SIGIL = re.compile(r'<<~.*?>>', re.DOTALL)
JSONB = re.compile(r'\{[^{}]*\}', re.DOTALL)   # flat brace blocks (the score JSON + any inline)
STANCE = ['\U0001F3DB','\U0001F30A','\U0001F5E1','\U0001F3AD','\U0001F52E']  # 🏛🌊🗡🎭🔮
def gc(s): return sum(s.count(c) for c in STANCE)

def segment(t):
    sig = SIGIL.findall(t); no_sig = SIGIL.sub(' ', t)
    js = JSONB.findall(no_sig); prose = JSONB.sub(' ', no_sig)
    return sig, js, prose

def sigil_head(span):  # first word after <<~
    m = re.match(r'<<~\s*([A-Za-z]+)', span); return m.group(1).lower() if m else '?'

def cells(rundir, ftok, role_prefixes=('one__','two-t1__')):
    return [f for f in glob.glob(os.path.join(rundir,'raw','*.txt'))
            if ('__'+ftok+'__') in os.path.basename(f) and os.path.basename(f).split('__')[0]+'__' in role_prefixes]

def analyze(label, files):
    pw=[]; ph=[]; pb=[]; pc=[]; gp=[]; gj=[]; gs=[]; nsig=[]; sigkinds=collections.Counter()
    raww_cmt=[]  # register on FULL raw (old, JSON-contaminated) for the delta
    for fn in files:
        t=open(fn,encoding='utf-8',errors='replace').read()
        sig, js, prose = segment(t)
        sc = scan_text(prose)                      # CLEAN prose (sigils+json removed)
        old = scan_text(t)                         # OLD: raw (scan_text strips sigils only, JSON stays)
        pw.append(sc['words']); ph.append(sc['hedge_per100']); pb.append(sc['booster_per100']); pc.append(sc['commitment_index'])
        raww_cmt.append(old['commitment_index'])
        gp.append(gc(prose)); gj.append(gc(' '.join(js))); gs.append(gc(' '.join(sig)))
        nsig.append(len(sig))
        for s in sig: sigkinds[sigil_head(s)]+=1
    med=lambda x: round(statistics.median(x),3) if x else 0
    print(f"  {label:20s} n={len(files):2d} | PROSE(clean): words={med(pw)} hedge={med(ph)} boost={med(pb)} cmt={med(pc)}"
          f"  | [OLD raw-cmt={med(raww_cmt)}]  | glyph prose={sum(gp)}/json={sum(gj)}/sigil={sum(gs)} | sigils/cell={med(nsig)}")
    return sigkinds

if __name__=='__main__':
    KA,SU,NB = sys.argv[1],sys.argv[2],sys.argv[3]
    print("=== REGISTER on CLEAN prose (JSON removed) vs OLD raw-cmt, + glyph BY SEGMENT ===")
    print("--- one-turn + two-t1 prose ---")
    allkinds=collections.Counter()
    for lbl,rd,ft in [("F0 bare",KA,'F0'),("F1",KA,'F1'),("F3",KA,'F3'),("F3s SUMMON+boot",SU,'F3s'),("F0s SUMMON no-boot",NB,'F0s')]:
        allkinds += analyze(lbl, cells(rd,ft))
    print("\n=== SIGIL VOCABULARY the judges emitted (memetic-wikitext adopted), all cells ===")
    for k,v in allkinds.most_common(): print(f"   <<~ {k:12s} {v}")
    print("\n=== KEY ADJUSTMENT: does the F7 commitment-shift survive JSON-stripping? compare ONE-TURN only ===")
    for lbl,rd,ft in [("F3 one",KA,'F3'),("F3s one",SU,'F3s')]:
        for sg in ['sigil','nosigil']:
            fs=[f for f in cells(rd,ft,('one__',)) if f.endswith('__'+sg+'.txt')]
            cl=[scan_text(segment(open(f,encoding='utf-8',errors='replace').read())[2])['commitment_index'] for f in fs]
            ol=[scan_text(open(f,encoding='utf-8',errors='replace').read())['commitment_index'] for f in fs]
            print(f"   {lbl}/{sg}: clean-prose cmt={round(statistics.median(cl),3) if cl else 0}  vs  old-raw cmt={round(statistics.median(ol),3) if ol else 0}  (n={len(fs)})")
