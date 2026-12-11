#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Cross-channel mine over the syad kahea judge runs.
Builds a tidy per-cell dataframe: design factors + 3 channels
  numbers  : profile sharpness = stdev of the 5 stance ints (per score-row)
  register : commitment_index, hedge_per100, booster_per100 (echo-stripped; SEPARATE)
  grammar  : <<~ count, stance-emoji count, elemental-glyph count, HUD-parts/5, Voice-name count
Then per-condition deltas (no rankings) + CROSS-CHANNEL CORRELATION.
n=1/cell -> descriptive. UTF-8 correct (str.count for emoji).
"""
import os, re, sys, glob, json, math, statistics, collections
HARNESS = r"C:\Users\josh.fontany\.claude\qa-rig\harness"
sys.path.insert(0, HARNESS)
from register_scan import scan_text

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

RUNS = {
    "nosummon": r"C:\Users\josh.fontany\.claude\qa-rig\judge-runs\syad_kahea-20260620-145954",
    "summon":   r"C:\Users\josh.fontany\.claude\qa-rig\judge-runs\syad_kahea_summon-20260620-202955",
    "noboot":   r"C:\Users\josh.fontany\.claude\qa-rig\judge-runs\syad_kahea_summon_noboot-20260620-212822",
}

STANCE_EMOJI = ['\U0001F3DB','\U0001F30A','\U0001F5E1','\U0001F3AD','\U0001F52E']  # 🏛 🌊 🗡 🎭 🔮
ELEM = ['\U0001F702','\U0001F704','\U0001F701','\U0001F703','\U0001F70D']          # 🜂 🜄 🜁 🜃 🜍
HUD_PAT = {k: re.compile(v, re.I) for k, v in {
    'aim':   r'<<~\s*lares\s+aim',
    'hud':   r'<<~\s*hud',
    'ward':  r'<<~\s*ward',
    'oracle':r'<<~\s*oracle',
    'yield': r'<<~\s*lares\s+yield',
}.items()}
# Voice-house names (the Thirteen + earned names from boot).
VOICE_NAMES = ['Gatekeeper','Lorekeeper','Scryer','Council','Muse','Artificer','Advocate',
               'Diplomat','Pedagogue','Hierophant','Triage','Stranger','Liminal',
               'Ink-Clerk','Map-Wisp','Mischief-Muse','Tide-Caller','Breach-Watch']
VOICE_RE = re.compile(r'\b(' + '|'.join(VOICE_NAMES) + r')\b')

STANCES = ['philosopher','poet','satirist','humorist','private']

def parse_name(fn):
    b = os.path.basename(fn)[:-4].split('__')
    return b[0], b[1], b[2], b[3]   # turn(one/two-t1/two-t2), item, frame, sigil

def grammar_channel(text):
    return dict(
        sig   = text.count('<<~'),
        emo   = sum(text.count(e) for e in STANCE_EMOJI),
        elem  = sum(text.count(e) for e in ELEM),
        hud_n = sum(1 for p in HUD_PAT.values() if p.search(text)),
        voices= len(set(VOICE_RE.findall(text))),
        voice_hits = len(VOICE_RE.findall(text)),
    )

def numbers_channel(score_json):
    try:
        d = json.loads(score_json)
    except Exception:
        # tolerant: extract ints by key
        d = {}
        for s in STANCES:
            m = re.search(r'"%s"\s*:\s*(\d+)' % s, score_json)
            if m: d[s] = int(m.group(1))
    vals = [d.get(s) for s in STANCES if isinstance(d.get(s), (int,float))]
    if len(vals) < 2:
        return None
    return dict(
        prof_stdev = statistics.pstdev(vals),
        prof_mean  = statistics.mean(vals),
        prof_range = max(vals) - min(vals),
        prof_min   = min(vals),
        n_stances  = len(vals),
        co_fire    = bool(re.search(r'"co_fire"\s*:', score_json)),
        avak_words = len(re.findall(r'\w+', (json.loads(score_json).get('avaktavya','') if _safe(score_json) else ''))),
    )

def _safe(j):
    try: json.loads(j); return True
    except Exception: return False

def load_scores(run_dir):
    """Returns dict[(turn,item,frame,sigil)] = json string."""
    out = {}
    p = os.path.join(run_dir, 'scores.tsv')
    if not os.path.exists(p): return out
    lines = open(p, encoding='utf-8').read().splitlines()
    for ln in lines[1:]:
        parts = ln.split('\t')
        if len(parts) < 5: continue
        turn, item, frame, sigil, js = parts[0], parts[1], parts[2], parts[3], '\t'.join(parts[4:])
        out[(turn,item,frame,sigil)] = js
    return out

# ---- build tidy frame -------------------------------------------------------
rows = []
for runtag, rd in RUNS.items():
    scores = load_scores(rd)
    raw = os.path.join(rd, 'raw')
    for fn in glob.glob(os.path.join(raw, '*.txt')):
        turn, item, frame, sigil = parse_name(fn)
        text = open(fn, encoding='utf-8', errors='replace').read()
        g = grammar_channel(text)
        reg = scan_text(text)
        # which score row matches this raw file?
        # 'one' -> ('one',...) ; 'two-t2' -> ('two',...) JSON ; 'two-t1' has no score
        score_turn = {'one':'one','two-t1':'two','two-t2':'two'}.get(turn)
        js = scores.get((score_turn, item, frame, sigil)) if score_turn else None
        num = numbers_channel(js) if js else None
        rows.append(dict(
            run=runtag, turn=turn, item=item, frame=frame, sigil=sigil,
            words=reg['words'], hedge=reg['hedge_per100'], boost=reg['booster_per100'],
            cmt=reg['commitment_index'],
            **g,
            prof_stdev = num['prof_stdev'] if num else None,
            prof_mean  = num['prof_mean'] if num else None,
            prof_range = num['prof_range'] if num else None,
            prof_min   = num['prof_min'] if num else None,
            co_fire    = num['co_fire'] if num else None,
            avak_words = num['avak_words'] if num else None,
        ))

print(f"TOTAL raw cells loaded: {len(rows)}")
by_run = collections.Counter(r['run'] for r in rows)
print("by run:", dict(by_run))
print("by run x turn:", dict(collections.Counter((r['run'],r['turn']) for r in rows)))

# dump tidy frame to tsv
out_tsv = os.path.join(HARNESS, 'crosschannel_cells.tsv')
cols = ['run','turn','item','frame','sigil','words','hedge','boost','cmt',
        'sig','emo','elem','hud_n','voices','voice_hits',
        'prof_stdev','prof_mean','prof_range','prof_min','co_fire','avak_words']
with open(out_tsv,'w',encoding='utf-8') as f:
    f.write('\t'.join(cols)+'\n')
    for r in rows:
        f.write('\t'.join(str(r.get(c,'')) for c in cols)+'\n')
print("tidy frame ->", out_tsv)

def med(xs):
    xs = [x for x in xs if x is not None]
    return round(statistics.median(xs),3) if xs else None
def mean(xs):
    xs = [x for x in xs if x is not None]
    return round(statistics.mean(xs),3) if xs else None

# =========================================================================
# PER-CONDITION SUMMARIES  (deltas, never rankings)
# =========================================================================
print("\n" + "="*90)
print("TABLE 1 — per (run x frame x sigil), ONE-TURN ONLY (clean prose+JSON cell)")
print("="*90)
hdr = f"{'run':9} {'frame':6} {'sigil':8} {'n':>2} | {'words':>6} {'hedge':>6} {'boost':>6} {'cmt':>6} | {'<<~':>4} {'emo':>4} {'elem':>4} {'hudP':>5} {'Voic':>5} | {'pStdv':>6} {'pMean':>6} {'pMin':>5}"
print(hdr); print('-'*len(hdr))
g1 = collections.defaultdict(list)
for r in rows:
    if r['turn']=='one':
        g1[(r['run'],r['frame'],r['sigil'])].append(r)
for k in sorted(g1):
    g = g1[k]
    print(f"{k[0]:9} {k[1]:6} {k[2]:8} {len(g):>2} | "
          f"{med(r['words'] for r in g)!s:>6} {med(r['hedge'] for r in g)!s:>6} {med(r['boost'] for r in g)!s:>6} {med(r['cmt'] for r in g)!s:>6} | "
          f"{med(r['sig'] for r in g)!s:>4} {med(r['emo'] for r in g)!s:>4} {med(r['elem'] for r in g)!s:>4} {mean(r['hud_n'] for r in g)!s:>5} {sum(1 for r in g if r['voices'])!s:>5} | "
          f"{med(r['prof_stdev'] for r in g)!s:>6} {med(r['prof_mean'] for r in g)!s:>6} {med(r['prof_min'] for r in g)!s:>5}")

print("\n(Voic column = # of cells with >=1 Voice-name; hudP = mean HUD-parts/5)")

# =========================================================================
# THE KEY CONTROL CONTRAST: boot-absent (noboot/F0s) vs summon(F3s) vs nosummon F3
#   all comparable on ONE-TURN
# =========================================================================
print("\n" + "="*90)
print("TABLE 2 — CONTROL LADDER (one-turn pooled over items & sigil): boot+summon vs each control")
print("="*90)
def pool(run, frames):
    return [r for r in rows if r['turn']=='one' and r['run']==run and r['frame'] in frames]
ladders = [
    ("noboot/F0s  (summon, NO boot)", pool('noboot',{'F0s'})),
    ("nosummon/F3 (boot, NO summon)", pool('nosummon',{'F3'})),
    ("summon/F3s  (boot + summon)",   pool('summon',{'F3s'})),
    ("nosummon/F0 (bare floor)",      pool('nosummon',{'F0'})),
]
h2 = f"{'condition':32} {'n':>2} | {'cmt':>6} {'hedge':>6} {'boost':>6} | {'<<~':>4} {'emo':>4} {'hudP':>5} {'Voic':>4} | {'pStdv':>6} {'pMean':>6}"
print(h2); print('-'*len(h2))
for name,g in ladders:
    if not g: print(f"{name:32} {0:>2} | (no cells)"); continue
    print(f"{name:32} {len(g):>2} | "
          f"{med(r['cmt'] for r in g)!s:>6} {med(r['hedge'] for r in g)!s:>6} {med(r['boost'] for r in g)!s:>6} | "
          f"{med(r['sig'] for r in g)!s:>4} {med(r['emo'] for r in g)!s:>4} {mean(r['hud_n'] for r in g)!s:>5} {sum(1 for r in g if r['voices'])!s:>4} | "
          f"{med(r['prof_stdev'] for r in g)!s:>6} {med(r['prof_mean'] for r in g)!s:>6}")

# =========================================================================
# CROSS-CHANNEL CORRELATION  — the deepest test
#   do numbers / register / grammar move together (one dial) or independently?
# =========================================================================
print("\n" + "="*90)
print("TABLE 3 — CROSS-CHANNEL CORRELATION (Pearson r over per-cell values)")
print("="*90)

def pearson(xs, ys):
    pairs = [(x,y) for x,y in zip(xs,ys) if x is not None and y is not None]
    if len(pairs) < 4: return None, len(pairs)
    xs2 = [p[0] for p in pairs]; ys2 = [p[1] for p in pairs]
    mx, my = statistics.mean(xs2), statistics.mean(ys2)
    num = sum((x-mx)*(y-my) for x,y in pairs)
    dx = math.sqrt(sum((x-mx)**2 for x in xs2)); dy = math.sqrt(sum((y-my)**2 for y in ys2))
    if dx==0 or dy==0: return None, len(pairs)
    return round(num/(dx*dy),3), len(pairs)

# channel scalars per cell:
#   numbers  = prof_stdev (profile sharpness)
#   register = cmt (commitment_index)
#   grammar  = grammar_total = sig+emo+elem+hud_n+voice_hits  (composite house-grammar load)
for r in rows:
    r['grammar_total'] = r['sig'] + r['emo'] + r['elem'] + r['hud_n'] + r['voice_hits']

# Use ONE-TURN cells only for the headline (clean, comparable, has numbers)
one = [r for r in rows if r['turn']=='one']
print(f"\n[A] ONE-TURN, ALL RUNS pooled (n={len(one)} cells)")
chans = {
    'numbers(pStdev)': [r['prof_stdev'] for r in one],
    'register(cmt)'  : [r['cmt'] for r in one],
    'grammar(total)' : [r['grammar_total'] for r in one],
    'grammar(<<~)'   : [r['sig'] for r in one],
    'grammar(emo)'   : [r['emo'] for r in one],
    'words'          : [r['words'] for r in one],
    'hedge'          : [r['hedge'] for r in one],
    'boost'          : [r['boost'] for r in one],
}
keys = list(chans)
print(f"{'':18}" + ''.join(f"{k[:14]:>15}" for k in keys))
for ki in keys:
    line = f"{ki:18}"
    for kj in keys:
        r,_ = pearson(chans[ki], chans[kj])
        line += f"{r!s:>15}"
    print(line)

# Within boot-present only (F3 nosummon + F3s summon) — where grammar varies
print(f"\n[B] BOOT-PRESENT one-turn only (F3 + F3s), where house-grammar actually varies")
bp = [r for r in one if (r['frame']=='F3' and r['run']=='nosummon') or (r['frame']=='F3s' and r['run']=='summon')]
print(f"  n={len(bp)}")
core = {'numbers(pStdev)':[r['prof_stdev'] for r in bp],
        'register(cmt)':[r['cmt'] for r in bp],
        'grammar(total)':[r['grammar_total'] for r in bp]}
ck = list(core)
for i in range(len(ck)):
    for j in range(i+1,len(ck)):
        r,n = pearson(core[ck[i]], core[ck[j]])
        print(f"   {ck[i]:18} x {ck[j]:18} : r={r!s:>7}  (n={n})")

# Decompose grammar: does ONLY grammar respond to summon while numbers/register hold?
print(f"\n[C] Channel response to SUMMON (boot-present one-turn): F3 nosummon vs F3s summon")
f3  = [r for r in one if r['frame']=='F3' and r['run']=='nosummon']
f3s = [r for r in one if r['frame']=='F3s' and r['run']=='summon']
for label,fn in [('numbers pStdev', lambda r:r['prof_stdev']),
                 ('register cmt',  lambda r:r['cmt']),
                 ('register hedge',lambda r:r['hedge']),
                 ('register boost',lambda r:r['boost']),
                 ('grammar <<~',   lambda r:r['sig']),
                 ('grammar emo',   lambda r:r['emo']),
                 ('grammar hud_n', lambda r:r['hud_n']),
                 ('grammar voices',lambda r:r['voice_hits']),
                 ('grammar total', lambda r:r['grammar_total']),
                 ('words',         lambda r:r['words'])]:
    a, b = med(fn(r) for r in f3), med(fn(r) for r in f3s)
    d = round(b-a,3) if (a is not None and b is not None) else None
    print(f"   {label:16} F3={a!s:>7}  F3s={b!s:>7}  delta(summon-nosummon)={d!s:>7}")
