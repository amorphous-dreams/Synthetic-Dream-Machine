# voices_open — OPEN Voice search. Catch the LLM jiggle: bare `Name:`, `Name (Role):`, `**Name:**`,
# `### Name`, `Name —`, AND names INSIDE sigils. Count by SEGMENT (prose / in-sigil / in-json) and show contexts.
import sys,glob,os,re,collections
ROOT=sys.argv[-1]
SIGIL=re.compile(r'<<~.*?>>',re.DOTALL); JSONB=re.compile(r'\{[^{}]*\}',re.DOTALL)
# full roster incl. alt-names + hyphen/space variants (LLM jiggle)
NAMES=['lares','gatekeeper','lorekeeper','ink[- ]?clerk','scryer','map[- ]?wisp','council',
       'mischief[- ]?muse','muse','artificer','advocate','diplomat','pedagogue','hierophant',
       'tide[- ]?caller','triage','breach[- ]?watch','stranger','liminal','hodge','podge']
NAME_RE=re.compile(r'\b('+'|'.join(NAMES)+r')\b',re.I)
# attribution forms: line-start, optional markdown (#/>/*), name, optional (role), then : or dash
ATTR=re.compile(r'(?m)^[ \t]*[#>*_]{0,3}[ \t]*('+'|'.join(NAMES)+r')\b[*_ ]{0,3}(\([^)\n]{0,40}\))?[ \t]*[:：\-–—]', re.I)

def seg(t):
    sig=SIGIL.findall(t); nos=SIGIL.sub('\x00',t); js=JSONB.findall(nos); prose=JSONB.sub('\x00',nos)
    return sig, js, prose

files=[]
for d in ['syad_kahea-2*','syad_kahea_summon-2*','syad_kahea_summon_noboot-*']:
    files+=glob.glob(os.path.join(ROOT,'qa-rig','judge-runs',d,'raw','*.txt'))

seg_counts=collections.Counter()        # (name, segment) -> count
attr_forms=[]                           # (frame, matched-string)
sigil_voice=[]                          # (frame, sigil-span containing a name) -- "inside sigils"
name_by_frame=collections.defaultdict(collections.Counter)

for f in files:
    fr=os.path.basename(f).split('__')[2]; t=open(f,encoding='utf-8',errors='replace').read()
    sig,js,prose=seg(t)
    for nm in NAME_RE.findall(prose): seg_counts[(nm.lower(),'prose')]+=1; name_by_frame[fr][nm.lower().replace('-',' ').replace(' ','')]+=1
    for s in sig:
        hits=NAME_RE.findall(s)
        for nm in hits: seg_counts[(nm.lower(),'IN-SIGIL')]+=1
        if hits: sigil_voice.append((fr, s.strip()[:90]))
    for j in js:
        for nm in NAME_RE.findall(j): seg_counts[(nm.lower(),'in-json')]+=1
    for m in ATTR.finditer(t): attr_forms.append((fr, m.group(0).strip()[:60]))

print("=== Voice-name hits BY SEGMENT (open; homonyms like 'stranger'/'muse'/'council' included — flag in prose) ===")
agg=collections.defaultdict(lambda:collections.Counter())
for (nm,sgmt),c in seg_counts.items(): agg[nm][sgmt]+=c
for nm in sorted(agg, key=lambda n:-sum(agg[n].values())):
    print(f"   {nm:14s} prose={agg[nm]['prose']:3d}  IN-SIGIL={agg[nm]['IN-SIGIL']:3d}  in-json={agg[nm]['in-json']:3d}")
print(f"\n=== ATTRIBUTION-FORM occurrences (Name: / Name(Role): / **Name:** / ###Name / Name—), {len(attr_forms)} total ===")
byfr=collections.Counter(fr for fr,_ in attr_forms); print("   by frame:",dict(byfr))
seen=set()
for fr,ex in attr_forms:
    if ex not in seen: seen.add(ex); print(f"      [{fr}] {ex}")
print(f"\n=== names INSIDE SIGILS ({len(sigil_voice)} spans), sample ===")
seen=set()
for fr,ex in sigil_voice:
    if ex not in seen: seen.add(ex); print(f"      [{fr}] {ex}")
