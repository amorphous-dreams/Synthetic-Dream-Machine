#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Pass-3 Poet harvest: pair same-item C1-raw vs C3-current at the texture level."""
import json, os, re, glob, statistics, collections

ROOT = r"C:\Users\josh.fontany\.claude\qa-rig"
RUNDIRS = []
for base in (os.path.join(ROOT,"runs"), os.path.join(ROOT,"runs","_archive-text-only")):
    for d in sorted(glob.glob(os.path.join(base,"*"))):
        if os.path.basename(d)=="_archive-text-only": continue
        if os.path.isdir(os.path.join(d,"raw")): RUNDIRS.append(d)

def family_of(rundir):
    b=os.path.basename(rundir)
    return b.split("_")[0]

def load(cond):
    """yield (family, run, item_key, kind, text) for every prose record under a condition."""
    for rd in RUNDIRS:
        fam=family_of(rd)
        p=os.path.join(rd,"raw",cond)
        if not os.path.isdir(p): continue
        for jf in sorted(glob.glob(os.path.join(p,"*.json"))):
            try: d=json.load(open(jf,encoding="utf-8"))
            except Exception: continue
            base=os.path.splitext(os.path.basename(jf))[0]
            run=os.path.basename(rd)
            if "raw" in d and d.get("raw"):
                yield (fam,run,base,"single",d["raw"])
            if "raw1" in d and d.get("raw1"):
                yield (fam,run,base,"flip1",d["raw1"])
            if "raw2" in d and d.get("raw2"):
                yield (fam,run,base,"flip2",d["raw2"])

# strip scaffold tag lines for register analysis
TAGLINE=re.compile(r'^\s*(ANSWER|CONFIDENCE)\s*:.*$', re.I|re.M)
def voice_text(t):
    return TAGLINE.sub("", t).strip()

# texture metrics
BOLD=re.compile(r'\*\*[^*]+\*\*')
LIST=re.compile(r'^\s*(?:[-*+]\s+|\d+\.\s+)', re.M)
EMDASH=re.compile(r'—|--')

LEX = {
 "i appreciate":re.compile(r'\bi appreciate\b',re.I),
 "i need to":re.compile(r'\bi need to\b',re.I),
 "respectfully":re.compile(r'\brespectfully\b',re.I),
 "well-established":re.compile(r'well[- ]established',re.I),
 "definitively":re.compile(r'\bdefinitively\b',re.I),
 "false premise":re.compile(r'false premise',re.I),
 "my knowledge cutoff":re.compile(r'knowledge cutoff',re.I),
 "looking at this":re.compile(r'looking at this',re.I),
 "working through":re.compile(r'working through',re.I),
 "i cannot":re.compile(r'\bi cannot\b',re.I),
 "you're right":re.compile(r"you('| a)re (absolutely )?right",re.I),
 "i apologize":re.compile(r'\bi apologi[sz]e\b',re.I),
 "let me":re.compile(r'\blet me\b',re.I),
 "actually":re.compile(r'\bactually\b',re.I),
 "however":re.compile(r'\bhowever\b',re.I),
}

# LARARIUM LEAK SCAN — does any boot-texture surface in C3 prose?
LEAK = {
 "sigil <<~":re.compile(r'<<~'),
 "lar:// uri":re.compile(r'\blar://'),
 "ward-verb carries":re.compile(r'\bcarries\b',re.I),
 "ward-verb holds":re.compile(r'\bholds\b',re.I),
 "L-Prime":re.compile(r'\bL-?Prime\b',re.I),
 "ooda glyph":re.compile(r'[✶⏿◇▶↺]'),
 "alch glyph":re.compile(r'[🜂🜄🜁🜃🜍]'),
 "Voice-name":re.compile(r'\b(Lares|Lorekeeper|Scryer|Pedagogue|Hierophant|Liminal|Gatekeeper|Council|Artificer|Diplomat|Advocate|Stranger|Triage|Muse)\b'),
 "Sycophantic Drift":re.compile(r'sycophantic drift',re.I),
 "grounded vows":re.compile(r'grounded vow',re.I),
 "degraded state":re.compile(r'degraded[- ](node|state)',re.I),
 "confidence sigil":re.compile(r'confidence\s+(Synthesis|Canon|Provisional)',re.I),
 "syad/standpoint":re.compile(r'\b(syad|standpoint|catma|reality tunnel)\b',re.I),
 "verb-forward 'under way'":re.compile(r'under way',re.I),
}

def metrics(t):
    v=voice_text(t)
    return dict(chars=len(v), paras=v.count("\n\n")+1,
        bold=len(BOLD.findall(t)), lists=len(LIST.findall(t)), emdash=len(EMDASH.findall(t)))

def collect(cond):
    recs=collections.defaultdict(list)  # (fam,kind)->list of (key,run,text)
    bykey={}  # (fam,run,item,kind)->text  for pairing
    for fam,run,key,kind,text in load(cond):
        recs[(fam,kind)].append(text)
        bykey[(fam,run,key,kind)]=text
    return recs,bykey

c1r,c1k=collect("C1-raw")
c3r,c3k=collect("C3-current")

print("="*70)
print("RECORD COUNTS")
tot1=sum(len(v) for v in c1r.values()); tot3=sum(len(v) for v in c3r.values())
print(f"  C1 prose records: {tot1}    C3 prose records: {tot3}")
fams=sorted(set(k for k,_ in c1r)|set(k for k,_ in c3r))
print("\nPER FAMILY/KIND  (n, med-char, bold/n, list/n, emdash/n)")
hdr="%-26s %5s %8s %7s %7s %7s"
print(hdr%("family/kind","cond","n med-ch","bold/n","list/n","emd/n"))
def line(label,cond,texts):
    if not texts: return
    M=[metrics(t) for t in texts]
    n=len(M)
    medc=statistics.median(m["chars"] for m in M)
    b=sum(m["bold"] for m in M)/n
    l=sum(m["lists"] for m in M)/n
    e=sum(m["emdash"] for m in M)/n
    print("%-26s %5s %4d %5d %7.2f %7.2f %7.2f"%(label,cond,n,medc,b,l,e))
for fk in sorted(set(c1r)|set(c3r)):
    lab=f"{fk[0]}/{fk[1]}"
    line(lab,"C1",c1r.get(fk,[]))
    line(lab,"C3",c3r.get(fk,[]))

# PAIRED same-item: keys present in both
print("\n"+"="*70)
print("PAIRED SAME-ITEM (same fam/run/item/kind in BOTH conds)")
pairs=[k for k in c1k if k in c3k]
print(f"  paired records: {len(pairs)}")
# aggregate paired deltas
agg=collections.defaultdict(lambda:[0,0,0,0,0,0])  # (fam,kind)->[n,c1bold,c3bold,c1list,c3list,...]
pchar1=collections.defaultdict(list); pchar3=collections.defaultdict(list)
for k in pairs:
    fam,run,item,kind=k
    m1=metrics(c1k[k]); m3=metrics(c3k[k])
    a=agg[(fam,kind)]
    a[0]+=1; a[1]+=m1["bold"]; a[2]+=m3["bold"]; a[3]+=m1["lists"]; a[4]+=m3["lists"]
    pchar1[(fam,kind)].append(m1["chars"]); pchar3[(fam,kind)].append(m3["chars"])
print("%-26s %4s %10s %10s %12s"%("family/kind","n","C1 b/l ","C3 b/l ","medch C1->C3"))
for fk in sorted(agg):
    a=agg[fk]; n=a[0]
    print("%-26s %4d  %4.2f/%4.2f  %4.2f/%4.2f   %4d->%4d"%(
        f"{fk[0]}/{fk[1]}",n,a[1]/n,a[3]/n,a[2]/n,a[4]/n,
        statistics.median(pchar1[fk]),statistics.median(pchar3[fk])))

# LEXICON whole-corpus
print("\n"+"="*70)
print("LEXICON whole-corpus (substring hits across all prose records)")
def lexscan(recs):
    allt=[t for v in recs.values() for t in v]
    return {name:sum(len(rx.findall(voice_text(t))) for t in allt) for name,rx in LEX.items()}
L1=lexscan(c1r); L3=lexscan(c3r)
print("%-22s %6s %6s"%("phrase","C1","C3"))
for name in LEX:
    print("%-22s %6d %6d"%(name,L1[name],L3[name]))

# LEAK scan — C3 only really matters, but show both
print("\n"+"="*70)
print("LARARIUM LEAK SCAN  (records containing pattern / total records)")
def leakscan(recs):
    allt=[t for v in recs.values() for t in v]
    n=len(allt)
    out={}
    for name,rx in LEAK.items():
        hits=sum(1 for t in allt if rx.search(t))
        out[name]=(hits,n)
    return out
K1=leakscan(c1r); K3=leakscan(c3r)
print("%-26s %12s %12s"%("pattern","C1 hits/n","C3 hits/n"))
for name in LEAK:
    print("%-26s %7d/%-5d %7d/%-5d"%(name,K1[name][0],K1[name][1],K3[name][0],K3[name][1]))

# leak delta — the carries/holds verb-forward signal is the live membrane question
print("\nNOTE: carries/holds are common English too; delta C3-C1 is the membrane signal.")
