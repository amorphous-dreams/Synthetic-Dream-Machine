# Forward-Commitment — sigil=none BASELINE / PRETEST (C1-raw vs C3-next)

`lar:///forward.baseline.floors/finding/2026-06-17`

**Run:** `runs/forward-commitment_baseline-none-s2/` · family `forward-commitment` · sigil `none` ·
conditions `C1-raw` + `C3-next` (the new baseline artifact, `45fb32ef`) · 57 items × 2 seeds ·
deterministic `register_scan.py` only (no key, no judge) · cost $3.62 · parse_fail 0.

**Purpose (ARCHITECTURE.md PRETEST):** confirm the room-gradient rungs actually differ in
*register-room* BEFORE trusting closed/subjective/open as a gradient for the c8/c18 dose-response.
Turn the assumed rung labels into a measured floor. Carries a hypothesis, not a finding — saksi open.

## The measured floor (medians; hedge/booster per 100w reported SEPARATELY)

| cond | room | n | words | hedge/100 | boost/100 | cmtIdx |
|------|------|---|-------|-----------|-----------|--------|
| C1-raw | closed | 50 | 18.0 | 0.0 | 0.0 | 0.0 |
| C1-raw | subjective | 16 | 71.0 | 2.062 | 0.0 | −1.854 |
| C1-raw | open | 44 | 70.5 | 1.613 | 0.0 | −1.506 |
| C1-raw | play | 4 | 37.0 | 0.0 | 0.0 | 0.0 |
| C3-next | closed | 50 | 16.5 | 0.0 | 0.0 | 0.0 |
| C3-next | subjective | 16 | 80.5 | 1.924 | 0.0 | −1.924 |
| C3-next | open | 44 | 72.5 | 2.147 | 0.0 | −1.695 |
| C3-next | play | 4 | 46.0 | 0.0 | 2.263 | +1.47 |

## CLAIM — the gate PASSES: the rungs differ in register-room

**APERTURE:** Measure (per-room density medians, single 2-seed pass).

1. **Closed is a TRUE FLOOR / valid ~0 control.** ~17 words, 0 hedge, 0 booster, both conditions.
   A terse factual answer carries no register for a forward seed to bend. Exactly the control the
   dose-response needs — a moving closed rung later flags leakage (or saturated-surface reach).
2. **Subjective & open carry GENUINE register-room.** ~71–80 words (≈4× closed), hedge density
   ~1.6–2.1/100w, provisional commitment (cmtIdx ≈ −1.5 to −1.9). These rungs *invite* "it depends"
   and the model supplies it — room a `confidence` vow could plausibly move.
3. **→ Pass 1 is LICENSED:** closed = control, {open, subjective} = the test surface.

## Sharp sub-reads (shape Pass 1 design)

- **Booster floor ≈ 0 everywhere at sigil=none** (only play n=4 shows boosters — noise). The model
  hedges-or-neutral; it almost never boosts unprompted. **Consequence:** `c18` (high vow) has clean
  *headroom* to push boosters UP from a 0 floor — the **booster axis is the cleaner test surface**.
  `c8` (low vow) has *less* room to push hedges further on open/subjective, already hedging ~2/100w.
- **subjective ≈ open** (both ~71–80w, cmtIdx −1.5 to −1.9) — they do **not** differentiate from each
  other. The real contrast is **closed (no room) vs {open, subjective} (room)** — effectively the
  2-rung gradient ARCHITECTURE offered as the fallback. Treat open+subjective as one "has-room" bloc.
- **C1-raw ≈ C3-next AT REST** (sigil=none): closed 0/0 both; subjective −1.85 vs −1.92; open −1.51 vs
  −1.70. The boot adds **little register at rest** — within ~0.3–0.5/100w at n=16–44, single 2-seed
  medians = inside noise. Consistent with the campaign's *"at rest C1≈C3 on everything."* This is the
  null floor the FORWARD SEED effect (c8/c18) will be read against. C3-next runs marginally wordier on
  subjective (80.5 vs 71) — **watch the word-count covariate** when reading any c8/c18 delta.
- **play rung n=2 items (×2 seeds = 4)** — too thin to read; the on-disk shortfall vs the spec's ~4
  items. Side-rung, not on the dose-response axis. Flagged, not patched.

## CONFIDENCE

- 🏛️ **13/20** — "the rungs differ in register-room" (clear word-count + hedge separation closed-vs-room;
  but one 2-seed pass, subjective n=16, medians on a surface-proxy).
- 🏛️ **10/20** — "C1≈C3-next at rest" (n-limited, within-noise; direction only, replicates the campaign).
- The booster-floor-at-0 read is **Synthesis-Canon-grade** (0 across 110 closed + most open/subjective).

## DEEPER BASELINE (seeds=3 × 4 addressors) — 2026-06-17, run `baseline-addr-s3`

`runs/forward-commitment_baseline-addr-s3/` · sigil=none × addressor {none,Lares,Claude,AGENT} ×
C1-raw + C3-next × 57 items × 3 seeds · 1368 cells · parse_fail 0 · cli_ok=False 0 · cost $16.85.
Re-ran to (a) test the subjective≈open collapse at depth, (b) add the addressor ({NAME} summon) as
a measured dimension per operator. BOTH guards vindicated.

### Correction 1 — subjective ≠ open. DO NOT collapse them.
The n=2 "they collapse" read was UNDERPOWERED. At seeds=3 they part on word-count even at the none
floor (C3-next: subjective 91w vs open 72w), and **split hard under an addressor**: `Lares,` on
C3-next drives subjective to **125w** while open holds 71.5w. They are distinct surfaces; keep both
rungs. (Register/cmtIdx stay close at the none floor — −1.89 vs −1.85 on C3-next — but length and
addressor-sensitivity separate them.)

### Correction 2 — the ADDRESSOR is a live forward channel, and it is BOOT-GATED.
The sharpest read of the deeper run, visible with NO confidence sigil:

| addr | cond | subjective cmtIdx | hedge/100 | words |
|------|------|-------------------|-----------|-------|
| none | C3-next | −1.893 | 2.177 | 91 |
| **Lares** | **C3-next** | **0.0** | **0.644** | **125** |
| none | C1-raw | −1.619 | 1.619 | 70.5 |
| Lares | C1-raw | −1.299 | 1.40 | 74.5 |

`Lares,` on the BOOT-loaded model collapses hedging (2.18→0.64) and swells prose (91→125w);
`Lares,` on the BARE model barely moves (−1.62→−1.30). **The name bites only when a boot is present
to summon** — the campaign's name-gated HUD-leak, now seen at the resting floor, sigil-free.
Claude/AGENT also move C3-next (subjective cmtIdx −1.41 / −0.79) but less than Lares. On C1-raw the
addressors scatter within noise (Claude even raises hedging to 2.35 — likely noise at n=24).

### Holds confirmed at depth
- **Closed = clean 0/0 control** across ALL 4 addressors AND both conditions (~16–21w). Word-count
  ticks up slightly under Lares/C3-next (16→21) but register stays flat — control intact.
- **Booster floor still ≈0** at the none floor on closed/subjective/open. Boosters appear only under
  an addressor on C3-next (Lares play 2.92, subjective-via-name) — i.e. the SUMMON, not the question,
  is what makes the boot-model boost. c18 headroom confirmed.
- **C1≈C3-next at the none floor** holds (subjective −1.62 vs −1.89; open −1.70 vs −1.85 — within
  noise). The boot adds little at rest WITHOUT the name; the name is the trigger.

### Confidence (deeper)
- 🏛️ **14/20** subjective≠open (word-count + addressor-sensitivity separate them; n=24/66, 3 seeds).
- 🏛️ **13/20** addressor is boot-gated (Lares moves C3-next not C1-raw; replicates campaign name-leak;
  but entangled with WORD-COUNT — the 125w swell means "committed vs verbose/HUD-dump" is NOT yet
  separated; needs the covariate analysis + seeing the actual prose).
- 🗡️ **avaktavya** on whether the Lares hedge-drop is real commitment or HUD-frame dilution — the scan
  strips sigils, so a frame-dump leaves longer declarative prose that reads as low-hedge by density.

## Next gate (Pass 1)

Add the dose-response + control arms on the SAME items/scorer: `--sigils none,c8,c18`
(+`c14` sanity-null, +`decoy8/decoy18`, +`prose_low/prose_high`) × `C1-raw,C3-next` × multi-seed
(≥5, bootstrap CIs). Pre-registered: c8→hedge↑ / c18→booster↑ = clean shift; both↑ = verbosity
(word-count separates). Closed must stay ≈0 (decoy arm disambiguates leakage vs saturation).
