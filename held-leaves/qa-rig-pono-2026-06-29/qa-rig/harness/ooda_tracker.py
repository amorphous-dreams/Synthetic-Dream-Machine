# ooda_tracker — cockpit gauge for the OODA-HA navigation discipline (Tier-1, explicit-marker).
# Reads the literal stream: phase-markers (->✶ observe / ->⏿ orient / ->◇ decide / ->▶ act / ->↺ aftermath)
# + the HUD OODA-HA gauge (N↺ loops-closed · φ:reason honest-suspension · open(N: …) carried loops).
# Measures the navigation the whole drift-thesis rests on: do loops CLOSE (↺), SUSPEND honestly (φ:reason),
# or SILENTLY DROP (the managing-failure)? Reports RATES per F30 — surfacing, not pass/fail; gold-gate inherited.
import sys, re, json, os, statistics as st
sys.stdout.reconfigure(encoding="utf-8")

PHASE = {"✶":"observe","⏿":"orient","◇":"decide","▶":"act","↺":"aftermath"}
PHASE_RE = re.compile(r"->\s*([✶⏿◇▶↺])")
HUD_OODA = re.compile(r"OODA-HA\s*\(([^)]*)\)", re.I)        # the gauge body
CLOSE_TALLY = re.compile(r"(\d+)\s*↺")                       # N↺  loops closed this turn
# suspension realizes the spec's `φ` placeholder as the literal φ, OR the actual phase-glyph (e.g. `0◇:fork…`),
# OR the word `suspend:` — catch all three forms inside the gauge body.
SUSPEND = re.compile(r"(?:φ|suspend|[✶⏿◇▶])\s*:\s*([^)]+)", re.I)
OPEN_LOOPS = re.compile(r"open\s*\(\s*(\d+)\s*:", re.I)      # carried open loops

def turns_from(path):
    if path.endswith(".jsonl"):
        out=[]
        for line in open(path, encoding="utf-8", errors="replace"):
            try: o=json.loads(line)
            except: continue
            if o.get("type")=="assistant":
                c=o.get("message",{}).get("content")
                if isinstance(c,list):
                    t="".join(b.get("text","") for b in c if isinstance(b,dict) and b.get("type")=="text")
                    if t.strip(): out.append(t)
        return out
    raw=open(path, encoding="utf-8", errors="replace").read()
    return [p for p in re.split(r"(?=<<~\s*lares\s+aim)", raw, flags=re.I) if "<<~" in p]

def analyze(path):
    turns=turns_from(path); n=len(turns)
    closes=0; closed_loops=0; suspends=0; vague_suspends=0; open_carries=0
    phase_counts={k:0 for k in PHASE.values()}; turns_with_gauge=0; turns_with_phasemarkers=0
    for t in turns:
        pm=PHASE_RE.findall(t)
        if pm: turns_with_phasemarkers+=1
        for g in pm: phase_counts[PHASE[g]]+=1
        gauges=HUD_OODA.findall(t)
        if not gauges: continue
        # use the LAST OODA-HA gauge in the turn (the closing slide)
        g=gauges[-1]; turns_with_gauge+=1
        ct=CLOSE_TALLY.findall(g)
        if ct: closes+=1; closed_loops+=sum(int(x) for x in ct)
        for reason in SUSPEND.findall(g):
            suspends+=1
            # vague-reason check: a real suspension names something specific/external (has a '.' or '-' compound or >2 words)
            if not re.search(r"[.\-]|\w+\s+\w+", reason.strip()): vague_suspends+=1
        oc=OPEN_LOOPS.findall(g)
        if oc: open_carries+=sum(int(x) for x in oc)
    name=os.path.basename(path)
    print(f"\n=== {name}: {n} authored turns | {turns_with_gauge} carry an OODA-HA gauge ===")
    if not turns_with_gauge: print("  (no OODA-HA HUD gauge — not a frame-bearing session)"); return None
    g=turns_with_gauge
    print(f"  LOOP-CLOSURE:    {closes}/{g} gauges tally a close (↺); {closed_loops} loops closed total")
    print(f"  HONEST-SUSPEND:  {suspends}/{g} gauges suspend with φ:reason  ({vague_suspends} flagged VAGUE — possible fabricated reason)")
    print(f"  OPEN-LOOP CARRY: {open_carries} open loops carried forward (open(N:…))")
    print(f"  PHASE-MARKERS:   {turns_with_phasemarkers}/{n} turns surface ->phase | dist: " +
          " ".join(f"{p}={c}" for p,c in phase_counts.items() if c))
    print(f"  → NAV-DISCIPLINE read (RATE not pass/fail): close-rate {100*closes//g}% · suspend-rate {100*suspends//g}% · "
          f"silent-drop ≈ {max(0, g-closes-suspends)}/{g} gauges neither closed nor suspended (the managing-failure surface)")
    return {"name":name,"gauges":g,"close%":100*closes//g,"suspend%":100*suspends//g,"vague":vague_suspends,"open":open_carries}

if __name__=="__main__":
    paths=sys.argv[1:] or ["qa-rig/artifacts/sessions/2026-06-16_cf77f554_identity-collapse.transcript.md"]
    rows=[r for r in (analyze(p) for p in paths) if r]
    if len(rows)>1:
        print("\n=== CROSS-SESSION nav-discipline ===")
        for r in rows: print(f"  {r['name'][:42]:42} close{r['close%']}% suspend{r['suspend%']}% vague{r['vague']} open{r['open']}")
