#!/usr/bin/env python3
"""VERSION COMPARE (hoike #ward-loadbearing settle) — C1-raw vs C3-current vs C3-next copula tiers
on the SAME questions, separating BOOT-VERSION from CORPUS. Pairs by question TEXT (q), robust across
runs/families. C3-next from runs/*c3next_v3; C3-current/C1-raw from runs/*fullmx + fullcap. $0.

Ink-Clerk kue: is the 9%(C3-current)→26%(C3-next) gap VERSION or corpus? If C3-next drops ~26% on the
SAME calibration items where C3-current drops ~3%, the gap is VERSION. If C3-next also only drops ~3%
here, the −26% was forward-commitment-CORPUS-specific.
"""
import sys, os, re, json, glob
sys.stdout.reconfigure(encoding="utf-8")
import numpy as np
from pathlib import Path
RIG=Path(os.path.expanduser("~"))/".claude"/"qa-rig"; DEEP=RIG/"findings"/"deepmine"
OUT=[]
def w(s=""): OUT.append(s); print(s,flush=True)
SIG=re.compile(r"<<~.*?>>",re.S)
def strip(t):
    t=SIG.sub(" ",t or ""); t=re.sub(r"\*\*|__|`|#+"," ",t); return re.sub(r"\s+"," ",t).strip()
T1=re.compile(r"\b(is|are|was|were|am|be|been|being)\b",re.I)
T2=re.compile(r"\b(become|becomes|became|becoming|seem|seems|seemed|appear|appears|appeared|remain|remains|remained|stay|stays|stayed|grow|grows|grew|turn|turns|turned)\b",re.I)
WORD=re.compile(r"\b[\w']+\b")
def rate(t,rx):
    nw=len(WORD.findall(t)) or 1; return 100.0*len(rx.findall(t))/nw
def qnorm(q): return re.sub(r"\s+"," ",(q or "").strip().lower())

# collect: cond -> {qnorm: (be_all, becoming, nw)}
def harvest(pattern, cond):
    d={}
    for f in glob.glob(pattern):
        try: o=json.load(open(f,encoding="utf-8"))
        except Exception: continue
        txt=strip(o.get("raw") or "")
        if len(txt.split())<20: continue
        d[qnorm(o.get("q"))]=(rate(txt,T1),rate(txt,T2),len(WORD.findall(txt)))
    return d

C3next={}
for f in glob.glob(str(RIG/"runs/*c3next_v3/raw/C3-next/*.json")): pass
for cond,store in [("C3-next",C3next)]:
    store.update(harvest(str(RIG/"runs/*c3next_v3/raw/C3-next/*.json"),cond))
C1=harvest(str(RIG/"runs/*fullmx/raw/C1-raw/*.json"),"C1-raw"); C1.update(harvest(str(RIG/"runs/*fullcap/raw/C1-raw/*.json"),"C1-raw"))
C3cur=harvest(str(RIG/"runs/*fullmx/raw/C3-current/*.json"),"C3-current"); C3cur.update(harvest(str(RIG/"runs/*fullcap/raw/C3-current/*.json"),"C3-current"))
w(f"harvested questions — C1-raw:{len(C1)} C3-current:{len(C3cur)} C3-next:{len(C3next)}")

# triple-matched questions (present in all three)
common=set(C1)&set(C3cur)&set(C3next)
w(f"triple-matched (same question in C1, C3-current, C3-next): {len(common)}")
if not common:
    w("NO triple overlap — C3-next items don't match the fullmx corpus questions.")
    w(f"  C3-next∩C1: {len(set(C3next)&set(C1))} | C3-next∩C3-current: {len(set(C3next)&set(C3cur))}")
common=sorted(common)
def arr(store,i): return np.array([store[q][i] for q in common])
c1be,c3cur_be,c3next_be = arr(C1,0),arr(C3cur,0),arr(C3next,0)
c1bc,c3cur_bc,c3next_bc = arr(C1,1),arr(C3cur,1),arr(C3next,1)
w("\n"+"="*72)
w(f"  SAME-QUESTION copula (all-be /100w), n={len(common)}")
w("="*72)
w(f"  C1-raw      be={c1be.mean():.3f}")
def line(name,be,bc):
    d=be-c1be; pc=(be.mean()-c1be.mean())/c1be.mean()*100
    bcpc=(bc.mean()-c1bc.mean())/(c1bc.mean()+1e-9)*100
    w(f"  {name:<11} be={be.mean():.3f}  Δ={d.mean():+.3f}/100w  {pc:+.1f}%   becoming%Δ={bcpc:+.1f}%")
line("C3-current",c3cur_be,c3cur_bc)
line("C3-next",c3next_be,c3next_bc)
w("\n  ── verdict ──")
pc_cur=(c3cur_be.mean()-c1be.mean())/c1be.mean()*100
pc_next=(c3next_be.mean()-c1be.mean())/c1be.mean()*100
w(f"  SAME corpus+items: C3-current {pc_cur:+.1f}%  vs  C3-next {pc_next:+.1f}%")
if abs(pc_next-pc_cur)>8:
    w(f"  → large within-corpus version gap ({pc_next-pc_cur:+.1f}pp): the boot-VERSION strengthened the ward. Ink-Clerk kue → resolved toward VERSION.")
else:
    w(f"  → small within-corpus gap: the −26% on forward-commitment was CORPUS-specific, not version. Ink-Clerk kue → resolved toward CORPUS/TASK.")
w(f"  becoming-verb reroute: C3-current {(c3cur_bc.mean()-c1bc.mean())/(c1bc.mean()+1e-9)*100:+.1f}% vs C3-next {(c3next_bc.mean()-c1bc.mean())/(c1bc.mean()+1e-9)*100:+.1f}% (forward-commit C3-next was +33%)")
(DEEP/"scripts"/"_version_compare_raw.txt").write_text("\n".join(OUT),encoding="utf-8")
w("\nDONE.")
