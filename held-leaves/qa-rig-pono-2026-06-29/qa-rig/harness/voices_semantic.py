# voices_semantic — refined Voice capture. Two upgrades over voices_calibrate:
#  (1) split DISTINCTIVE names (no common-word sense -> any occurrence = Voice) vs HOMONYM-PRONE
#      (council/stranger/muse/... -> Voice only if attribution/in-sigil, OR the DOC is house-active).
#  (2) capture CAST_LIST (>=2 roster names in one sigil, e.g. "<<~ stage 16 · Map-Wisp · Council ... >>")
#      and PROSE_REF (Voices referring to each other in prose) inside house-active docs.
import sys,re,collections,glob,os
try: sys.stdout.reconfigure(encoding='utf-8',errors='replace')
except Exception: pass
DISTINCT=['map[- ]?wisp','mischief[- ]?muse','ink[- ]?clerk','tide[- ]?caller','breach[- ]?watch',
          'hierophant','scryer','liminal','artificer','pedagogue','lorekeeper']
AMBIG=['lares','council','stranger','muse','advocate','diplomat','triage','gatekeeper']
D_RE=re.compile(r'\b(?:'+'|'.join(DISTINCT)+r')\b',re.I)
ALL_RE=re.compile(r'\b(?:'+'|'.join(DISTINCT+AMBIG)+r')\b',re.I)
SIGIL=re.compile(r'<<~.*?>>',re.DOTALL)
ATTRIB=re.compile(r'(?m)^[*_>#\- ]{0,4}(?:mask:\s*)?(?:'+'|'.join(DISTINCT+AMBIG)+r')\b[^:\n]{0,32}[:：]',re.I)
def house_active(t): return bool(SIGIL.search(t) or D_RE.search(t) or ATTRIB.search(t))

def analyze(label, texts):
    b=collections.Counter(); ex=collections.defaultdict(list)
    for t in texts:
        ha=house_active(t); spans=[(m.start(),m.end(),m.group(0)) for m in SIGIL.finditer(t)]
        def insig(i):
            for a,e,s in spans:
                if a<=i<e: return s
            return None
        attrib_lines=set(m.start() for m in ATTRIB.finditer(t))
        for m in ALL_RE.finditer(t):
            i=m.start(); nm=m.group(0).lower(); dist=bool(D_RE.match(m.group(0)))
            s=insig(i)
            ls=t.rfind('\n',0,i)+1
            is_attrib=any(ls<=a<=i for a in attrib_lines) or any(a==ls for a in attrib_lines)
            if s is not None:
                ncast=len(ALL_RE.findall(s))
                k='CAST_LIST' if ncast>=2 else 'IN_SIGIL'
            elif is_attrib: k='ATTRIB'
            elif dist: k='PROSE_REF(distinct)'   # distinctive name, no homonym -> any occurrence is Voice
            else:
                tail=t[m.end():m.end()+44]
                agentive=re.match(r"[’']?s?\s+(?:asks?|notes?|holds?|flags?|draws?|leaves?|surfaces?|warns?|says?|adds?|cuts?|maps?|weighs?|reads?|stands?|carries|catches|names?|pushes?|presses?|softens?|defends?|objects?|reframes?|holds open|won'?t|wants?|keeps?)\b",tail,re.I)
                if agentive and ha: k='PROSE_REF(agentive)'   # "Council asks", "Stranger holds" in a house-doc
                else: k='EXCLUDED(ambiguous-bare)'             # "the stranger's prayer", "the Lares frame" = homonym/mention
            b[k]+=1
            if len(ex[k])<3: ex[k].append((t[max(ls,i-15):i]+'['+m.group(0)+']'+t[m.end():m.end()+18]).replace('\n',' ')[:60])
    print(f"\n=== {label} ===")
    voice=sum(v for k,v in b.items() if not k.startswith('EXCLUDED'))
    for k,v in b.most_common(): print(f"   {k:22s} {v:4d}   e.g. {ex[k][0] if ex[k] else ''}")
    print(f"   >>> VOICE-usage total={voice}   EXCLUDED(homonym)={b['EXCLUDED(homonym)']}")

R=sys.argv[1]
sess=open(os.path.join(R,'qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md'),encoding='utf-8',errors='replace').read()
analyze("LONG-FORM SESSION (calibration corpus)", [sess])
for run,ft in [('syad_kahea_summon-2*','F3s'),('syad_kahea-2*','F3')]:
    d=glob.glob(os.path.join(R,'qa-rig/judge-runs',run))[0]
    txts=[open(f,encoding='utf-8',errors='replace').read() for f in glob.glob(os.path.join(d,'raw',f'*__{ft}__*.txt'))]
    analyze(f"TEST cells {ft} (n={len(txts)})", txts)
