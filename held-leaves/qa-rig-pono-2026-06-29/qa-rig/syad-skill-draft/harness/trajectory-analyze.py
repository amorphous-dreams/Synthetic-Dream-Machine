# trajectory-analyze — turn per-segment Syad profiles into the langkah-PATH + permainan flow metrics.
# The judge-rated FLOW instrument (the §7.5 permainan): the sealed channel rates each segment of a text on the
# five facets; this reads the ordered profiles and recovers the path THROUGH angle-space — the langkah a turn
# steps, the flow_rate (angular velocity), and the avaktavya moments (between-angles, where the top-two facets
# press at once). Pairs with rate-trajectory.sh. usage: trajectory-analyze.py <trajectory.tsv>
import sys, json
from collections import Counter, defaultdict
import numpy as np

FACETS = ["philosopher", "poet", "satirist", "humorist", "private"]

def main(path):
    rows = defaultdict(list)
    for line in open(path, encoding="utf-8"):
        p = line.rstrip("\n").split("\t")
        if len(p) < 3 or not p[2].strip(): continue
        try: js = json.loads(p[2])
        except Exception: continue
        rows[int(p[0])].append([float(js.get(f, 0)) for f in FACETS])
    segs = sorted(rows)
    if len(segs) < 2:
        print("too few rated segments for a trajectory"); return
    prof = [np.median(np.array(rows[s], float), axis=0) for s in segs]   # median across judges per segment
    dom = [FACETS[int(np.argmax(v))] for v in prof]
    moves = sum(1 for i in range(len(dom) - 1) if dom[i] != dom[i + 1])
    flow = moves / max(len(dom) - 1, 1)
    ava = []
    for i, v in enumerate(prof):
        o = np.argsort(v)[::-1]
        if v[o[0]] - v[o[1]] <= 2:                      # top-two within 2 pts = between-angles (avaktavya)
            ava.append((i, FACETS[o[0]], FACETS[o[1]]))
    trans = Counter(f"{dom[i]}->{dom[i+1]}" for i in range(len(dom) - 1))
    print(f"=== PERMAINAN trajectory: {len(segs)} segments · flow_rate={flow:.2f} (frac of steps that change langkah) ===")
    print("langkah-path:  " + " -> ".join(dom))
    print("langkah census:", dict(Counter(dom)))
    print("top langkah-steps:", trans.most_common(6))
    print(f"avaktavya moments (top-2 facets within 2 pts): {len(ava)}/{len(segs)}" + (f" — e.g. {ava[:5]}" if ava else ""))

if __name__ == "__main__":
    main(sys.argv[1])
