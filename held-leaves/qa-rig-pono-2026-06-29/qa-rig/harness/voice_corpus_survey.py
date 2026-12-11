# <<~ aka lar:///voices.corpus.surfaces/@lares/v0.1/harness/voice-corpus-survey >>
# voice_corpus_survey — the Voices are the OLDEST layer of the architecture; the SYAD-campaign sessions are a
# biased, analytic-heavy sliver. Survey ALL chat sessions on disk, tag SYAD vs older, count the full Voice-cast
# distribution, and surface the NON-SYAD refinement corpus (the balanced, full-cast data to refine against).
# Single-pass file read (assistant-text + first-date + SYAD-flag at once). Lightweight (regex; no embeddings).
import sys, re, json, glob, os
sys.path.insert(0, "qa-rig/harness")
sys.stdout.reconfigure(encoding="utf-8")
import voices_enact as ve   # HEAD / canon / PROTO
from collections import Counter

# a session belongs to the SYAD harness-campaign if it references the instrumentation built in it
SYAD_MARK = re.compile(r"syad_stance|overcollapse_detect|voice_cluster|voice_probe|lar_uri_analyzer|"
                       r"lar_semantic_churn|mu_carry\b|ooda_tracker|ward_grammar|HOIKE_syad|register_scan|"
                       r"infrastructure[-_ ]as[-_ ]myth|Synthetic-Dream-Machine", re.I)
CLOSE = re.compile(r"<<~\s*(?:oracle|lares\s+yield)\b", re.I)

def scan_file(path):
    """one pass: assistant-text, first date, SYAD-flag."""
    texts = []; first_ts = None; syad = False
    for line in open(path, encoding="utf-8", errors="replace"):
        if first_ts is None:
            m = re.search(r'"timestamp":"([^"]+)"', line)
            if m: first_ts = m.group(1)[:10]
        if not syad and SYAD_MARK.search(line): syad = True
        if '"assistant"' not in line: continue
        try: o = json.loads(line)
        except: continue
        if o.get("type") != "assistant": continue
        c = o.get("message", {}).get("content")
        if isinstance(c, list):
            texts.append("".join(b.get("text", "") for b in c if isinstance(b, dict) and b.get("type") == "text"))
    return "\n".join(texts), (first_ts or "????"), syad

def voice_blocks(T):
    """braided extractor: head -> next head OR turn-close; keep inline reds. Returns label list."""
    marks = [(m.start(), r) for m in ve.HEAD.finditer(T) if (r := ve.resolve_role(m.group(1), m.group(2)))]
    labels = []
    for i, (pos, v) in enumerate(marks):
        end = marks[i+1][0] if i+1 < len(marks) else len(T)
        c = CLOSE.search(T, pos+2)
        if c and c.start() < end: end = c.start()
        if len(T[pos:end].strip()) > 80: labels.append(v)
    return labels

def main():
    files = sorted(glob.glob("projects/**/*.jsonl", recursive=True))
    rows = []; agg_non = Counter(); agg_syad = Counter()
    for f in files:
        try:
            T, ts, syad = scan_file(f)
        except Exception:
            continue
        labels = voice_blocks(T)
        if not labels: continue
        dist = Counter(labels)
        rows.append((ts, os.path.basename(f)[:8], len(labels), syad, dist))
        (agg_syad if syad else agg_non).update(dist)
    rows.sort()
    print(f"\n=== SESSION SURVEY ({len(rows)} Voice-bearing sessions of {len(files)} on disk) ===")
    print(f"{'date':10} {'session':9} {'n':>4} {'set':>5}  top Voices")
    for ts, name, n, syad, dist in rows:
        top = ", ".join(f"{v}:{c}" for v, c in dist.most_common(5))
        print(f"{ts:10} {name:9} {n:>4} {'SYAD' if syad else 'older':>5}  {top}")
    print(f"\n=== REFINEMENT CORPUS — NON-SYAD full-cast Voice-distribution ===")
    tot = sum(agg_non.values())
    for v in ve.PROTO:
        bar = "#" * min(agg_non.get(v, 0), 60)
        print(f"  {v:12} {agg_non.get(v,0):>4}  {bar}")
    nsyad = sum(1 for r in rows if r[3]); nnon = sum(1 for r in rows if not r[3])
    print(f"\n  NON-SYAD: {tot} Voice-blocks across {nnon} sessions  <- refine against THIS")
    print(f"  SYAD set: {sum(agg_syad.values())} blocks across {nsyad} sessions (EXCLUDED)")
    pop = [v for v in ve.PROTO if agg_non.get(v, 0) >= 15]
    print(f"  Voices with >=15 non-SYAD blocks (powered for fixed-k recovery): {pop}")

if __name__ == "__main__":
    main()
