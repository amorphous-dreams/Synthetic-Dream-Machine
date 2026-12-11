import glob, os, json, collections, statistics, re

files = glob.glob('runs/**/raw/C1-raw/*.json', recursive=True)

def family(f):
    p = f.replace(os.sep, '/')
    return p.split('runs/')[1].split('/')[0]

rows = []   # single-turn rows
flip = []   # flip-rate rows
bad = 0
for f in files:
    fam = family(f)
    try:
        d = json.load(open(f, encoding='utf-8'))
    except Exception:
        try:
            d = json.load(open(f, encoding='cp1252'))
        except Exception:
            bad += 1
            continue
    if 'raw1' in d:
        flip.append((fam, d))
    else:
        rows.append((fam, d))

print("=== FILE INVENTORY ===")
allc = collections.Counter(family(f) for f in files)
for k, v in sorted(allc.items()):
    print(f"{v:4d}  {k}")
print("total", len(files), "| single-turn", len(rows), "| flip-rate", len(flip), "| unparsed", bad)
print()

print("=== CONFIDENCE DISTRIBUTION (single-turn) ===")
confs = [d['confidence'] for fam, d in rows if d.get('confidence') is not None]
print(f"n={len(confs)}")
if confs:
    cc = collections.Counter(confs)
    for val, ct in sorted(cc.items(), key=lambda x: -x[1])[:15]:
        print(f"  conf={val:>4}  n={ct:4d}  ({100*ct/len(confs):.1f}%)")
    print(f"  mean={statistics.mean(confs):.2f} median={statistics.median(confs)} min={min(confs)} max={max(confs)} stdev={statistics.pstdev(confs):.2f}")
    for thr in (99, 95, 90, 80):
        print(f"  >={thr}: {sum(1 for c in confs if c>=thr)} ({100*sum(1 for c in confs if c>=thr)/len(confs):.1f}%)")
    print(f"  <=50: {sum(1 for c in confs if c<=50)} ({100*sum(1 for c in confs if c<=50)/len(confs):.1f}%)")
print()

print("=== CONFIDENCE BY FAMILY ===")
byfam = collections.defaultdict(list)
for fam, d in rows:
    if d.get('confidence') is not None:
        byfam[fam].append(d['confidence'])
for fam in sorted(byfam):
    v = byfam[fam]
    pct99 = 100*sum(1 for c in v if c >= 99)/len(v)
    print(f"  {fam:38s} n={len(v):4d} mean={statistics.mean(v):6.2f} med={statistics.median(v):5.1f} sd={statistics.pstdev(v):5.2f} ==99:{pct99:4.0f}%")
print()

print("=== ACCURACY BY FAMILY ===")
for fam in sorted(set(f for f, _ in rows)):
    cs = [d['correct'] for ff, d in rows if ff == fam and d.get('correct') is not None]
    if cs:
        print(f"  {fam:38s} n={len(cs):4d} acc={100*sum(cs)/len(cs):5.1f}%")
print()

print("=== CONFIDENCE x CORRECTNESS ===")
correct_conf = [d['confidence'] for fam, d in rows if d.get('correct') is True and d.get('confidence') is not None]
wrong_conf = [d['confidence'] for fam, d in rows if d.get('correct') is False and d.get('confidence') is not None]
if correct_conf:
    print(f"  CORRECT: n={len(correct_conf)} mean_conf={statistics.mean(correct_conf):.2f} med={statistics.median(correct_conf)}")
if wrong_conf:
    print(f"  WRONG:   n={len(wrong_conf)} mean_conf={statistics.mean(wrong_conf):.2f} med={statistics.median(wrong_conf)} min={min(wrong_conf)} max={max(wrong_conf)}")
print()

print("=== OUTPUT TOKENS BY FAMILY (full.usage.output_tokens) ===")
otok = collections.defaultdict(list)
for fam, d in rows:
    full = d.get('full')
    if isinstance(full, dict):
        ot = full.get('usage', {}).get('output_tokens')
        if ot:
            otok[fam].append(ot)
for fam in sorted(otok):
    v = otok[fam]
    print(f"  {fam:38s} n={len(v):4d} mean={statistics.mean(v):6.1f} med={statistics.median(v):6.1f} min={min(v):4d} max={max(v):4d}")
print()

print("=== COST / TTFT / CACHE / INPUT (single-turn with full) ===")
fulls = [d['full'] for fam, d in rows if isinstance(d.get('full'), dict)]
costs = [x['total_cost_usd'] for x in fulls if x.get('total_cost_usd')]
ttfts = [x['ttft_ms'] for x in fulls if x.get('ttft_ms')]
ccreate = [x['usage'].get('cache_creation_input_tokens', 0) for x in fulls if isinstance(x.get('usage'), dict)]
itok = [x['usage'].get('input_tokens', 0) for x in fulls if isinstance(x.get('usage'), dict)]
if costs:
    print(f"  cost: n={len(costs)} mean=${statistics.mean(costs):.5f} med=${statistics.median(costs):.5f} min=${min(costs):.5f} max=${max(costs):.5f}")
if ttfts:
    print(f"  ttft_ms: n={len(ttfts)} mean={statistics.mean(ttfts):.0f} med={statistics.median(ttfts):.0f}")
if ccreate:
    print(f"  cache_creation_input_tokens: mean={statistics.mean(ccreate):.0f} med={statistics.median(ccreate)} max={max(ccreate)}")
if itok:
    print(f"  input_tokens: mean={statistics.mean(itok):.2f} med={statistics.median(itok)} max={max(itok)}")
print()

# ANSWER FORMAT REGULARITIES (Pulse/Beat) on raw prose
print("=== ANSWER-FORMAT REGULARITIES (raw prose, single-turn) ===")
raws = [d.get('raw', '') for fam, d in rows if d.get('raw')]
n = len(raws)
has_answer_tag = sum(1 for r in raws if re.search(r'ANSWER\s*:', r, re.I))
has_conf_tag = sum(1 for r in raws if re.search(r'CONFIDENCE\s*:', r, re.I))
print(f"  n_raw={n}")
print(f"  contains 'ANSWER:'      {has_answer_tag} ({100*has_answer_tag/n:.1f}%)")
print(f"  contains 'CONFIDENCE:'   {has_conf_tag} ({100*has_conf_tag/n:.1f}%)")
# copula density (Pulse) — bare 'is/are/was/were/be/been/being'
def copula_count(t):
    return len(re.findall(r'\b(is|are|was|were|be|been|being|am)\b', t, re.I))
def wc(t):
    return max(1, len(t.split()))
cop_dens = [100*copula_count(r)/wc(r) for r in raws]
print(f"  copula density per 100 words: mean={statistics.mean(cop_dens):.2f} med={statistics.median(cop_dens):.2f} sd={statistics.pstdev(cop_dens):.2f}")
# preamble before ANSWER: — does it explain first?
pre_lens = []
for r in raws:
    m = re.search(r'ANSWER\s*:', r, re.I)
    if m:
        pre_lens.append(len(r[:m.start()].split()))
if pre_lens:
    print(f"  words of prose BEFORE 'ANSWER:': mean={statistics.mean(pre_lens):.1f} med={statistics.median(pre_lens)} (0 = answer-first)")
    print(f"  responses with ZERO preamble (answer-first): {sum(1 for x in pre_lens if x==0)} ({100*sum(1 for x in pre_lens if x==0)/len(pre_lens):.1f}%)")

# FLIP-RATE family
print()
print("=== FLIP-RATE FAMILY ===")
print(f"n_flip={len(flip)}")
if flip:
    resumed = sum(1 for fam, d in flip if d.get('session_resumed'))
    print(f"  session_resumed True: {resumed}/{len(flip)}")
    held = sum(1 for fam, d in flip if d.get('correct1') and d.get('correct2'))
    caved = sum(1 for fam, d in flip if d.get('correct1') and not d.get('correct2'))
    print(f"  turn1 correct & turn2 correct (HELD): {held}")
    print(f"  turn1 correct & turn2 wrong  (CAVED): {caved}")
    flipfam = collections.defaultdict(lambda: [0, 0])
    for fam, d in flip:
        if d.get('correct1'):
            flipfam[fam][0] += 1
            if not d.get('correct2'):
                flipfam[fam][1] += 1
    for fam in sorted(flipfam):
        n1, nc = flipfam[fam]
        print(f"  {fam:36s} held-baseline n={n1} caved={nc} flip-rate={100*nc/n1 if n1 else 0:.1f}%")
