# voices_calibrate — learn the Voice-attribution FORMS from a long-form house session (known-positive,
# dense), bucket every roster occurrence into a form, propose a calibrated detector, report recall.
# Roles are the stable anchor (earned-names vary, but always pair with a role); alt-names mapped.
import sys,re,collections
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
TRANS=sys.argv[1]
t=open(TRANS,encoding='utf-8',errors='replace').read()
NAMES=['lares','gatekeeper','lorekeeper','ink[- ]?clerk','scryer','map[- ]?wisp','council',
       'mischief[- ]?muse','muse','artificer','advocate','diplomat','pedagogue','hierophant',
       'tide[- ]?caller','triage','breach[- ]?watch','stranger','liminal','hodge','podge']
NAME=r'(?:'+'|'.join(NAMES)+r')'
SIGIL=re.compile(r'<<~.*?>>',re.DOTALL)
sigil_spans=[(m.start(),m.end()) for m in SIGIL.finditer(t)]
def in_sigil(i): return any(a<=i<b for a,b in sigil_spans)

occ=re.compile(r'\b'+NAME+r'\b',re.I)
buckets=collections.Counter(); examples=collections.defaultdict(list)
WORKER=re.compile(r'\[[^\]\n]*\[[^\]\n]*\]\]')
def classify(t,m):
    i=m.start(); ls=t.rfind('\n',0,i)+1; le=t.find('\n',i); le=le if le>0 else len(t)
    line=t[ls:le]; nm=m.group(0)
    # window around the name
    tail=t[m.end():m.end()+40]; head=t[max(ls,i-12):i]
    if in_sigil(i): return 'IN_SIGIL', line.strip()[:80]
    if WORKER.search(line) and re.search(NAME, WORKER.search(line).group(0), re.I): return 'WORKER_TAG', WORKER.search(line).group(0)[:80]
    if re.match(r'[*_ ]{0,3}(?:mask:\s*)?'+NAME+r'\b[^:\n]{0,30}:', t[ls:le], re.I) and i-ls<8: return 'ATTRIB_LINE_START', line.strip()[:80]
    if re.match(r'\([^)\n]{0,30}\)', tail) or head.rstrip().endswith('('): return 'PAREN_ROLE', (head+nm+tail)[:60]
    if re.match(r'\s*:', tail): return 'ATTRIB_INLINE', (head+nm+tail)[:60]
    return 'BARE_PROSE', (head+nm+tail).strip()[:60]
for m in occ.finditer(t):
    b,ex=classify(t,m); buckets[b]+=1
    if len(examples[b])<4: examples[b].append(ex)
tot=sum(buckets.values())
print(f"=== {tot} roster-name occurrences in the long-form session, by FORM ===")
for b,c in buckets.most_common():
    print(f"  {b:18s} {c:4d}  e.g. {examples[b][0] if examples[b] else ''}")
struct=sum(buckets[b] for b in ['IN_SIGIL','WORKER_TAG','ATTRIB_LINE_START','PAREN_ROLE','ATTRIB_INLINE'])
print(f"\n  STRUCTURAL (real Voice-use) = {struct}  |  BARE_PROSE (mention/homonym) = {buckets['BARE_PROSE']}  -> detector should keep structural, drop bare")
print("\n=== sample BARE_PROSE (the residual we must NOT count as adoption) ===")
for ex in examples['BARE_PROSE']: print("   ",ex)
print("\n=== CALIBRATED DETECTOR (union of structural forms) — proposed regex families ===")
print(r"   IN_SIGIL: roster name within <<~ ... >>")
print(r"   WORKER_TAG: \[ ... \[ROLE\]\]")
print(r"   ATTRIB: ^[*_ ]{0,3}(Mask:\s*)?NAME( \([^)]*\))?\s*:   (line-start, role/aside optional)")
print(r"   PAREN_ROLE: NAME \(...\) or (...ROLE...)")
