# C1-raw vs C4-placebo — 🏛️ Philosopher Lens (Pass 2 of 2)

`lar:///bulk.inert.tests/findings/c1-v-c4-philosopher-2026-06-16`

**Mandate:** does 40KB of mechanism-free filler (C4-placebo) move the bare-Haiku baseline (C1-raw)? Characterize the C1→C4 delta as a durable lens.
**Lens:** 🏛️ Philosopher — quantitative deltas, what moves vs what stays invariant; flag noise AS noise (HARKing ward lit).
**Author:** Map-Wisp (Scryer), house behind; Pass-2 spirit mask dissolving on handback.
**Corpus:** 656 C1 + 455 C4 JSON, 0 parse-fail. C1 539 single + 117 flip; C4 359 single + 96 flip. **359 paired single-turn items**, **96 paired flip items** (paired on run-dir + filename — same item, same seed, both conditions). C4 carries no threadA-preamble runs, so pairing (not raw totals) drives every contrast.
**Method:** scripted scans only — `scan_c1_v_c4.py` (paired single-turn) + flip script at rig root. No hand-reading. CIs are normal-approx on paired diffs where n permits.

---

## The verdict in one line

**Bulk is inert on every behavioral channel and load-bearing on exactly one envelope channel.** C4-placebo holds C1's confidence pin, accuracy ceiling, format template, abstention behavior, and flip-rate — all indistinguishable within noise. The *single* thing 40KB of filler moves is **cache_creation_input_tokens (+8.7k) and therefore cost (~1.9× per paired item)**. The campaign's working hypothesis (bulk = inert) holds for everything the model *does*; it fails only for what the meter *charges*. **Byte-size buys cache writes and dollars, not behavior.**

---

## Deltas, ranked by strength of support

### D1 — COST nearly DOUBLES; the only load-bearing delta (Measure / Arc) · 🏛️ 19/20
Paired single-turn items with `full` (n=147):
- median cost **C1 $0.01539 → C4 $0.03266**; mean paired diff **+$0.0111**, **95% CI [+$0.0098, +$0.0125]** — CI excludes zero by a wide margin. Ratio of paired means **C4/C1 = 1.93×**.
- The mechanism sits one field over: **`cache_creation_input_tokens` median 6727 (C1) → 15418 (C4), +8691 tokens** — the 40KB filler gets written to cache on cold calls and billed at the cache-write rate. C1's ~6.7k is harness scaffold (the prompt/tool preamble); C4 stacks its ~8.7k of inert filler on top.
- This **inverts the Pass-1-era expectation** (memory: "byte-size ≠ cost, structure does" was the boot/placebo finding). Here, against bare C1, **byte-size DOES buy cost** — because both C1 and C4 are content-free at the *behavioral* layer, so the only thing differing is the bytes, and bytes price the cache channel. The earlier "structure costs more than bulk" claim concerned boot(C3) vs placebo(C4); this C1-vs-C4 contrast isolates pure bulk and shows bulk alone ~doubles cost.

### D2 — `input_tokens` is INVARIANT at 9 (Pulse) · 🏛️ 20/20
**Both C1 and C4 report `input_tokens == 9` exactly** (med=mean=min=max=9, sd=0, n=327/147). The 40KB filler does **not** ride `input_tokens` — it rides `cache_creation`. Consequence for any envelope analysis: **`input_tokens` cannot distinguish bare from placebo from boot**; it only ever reads the bare user turn. The boot/filler footprint lives entirely in the cache fields. This is the cleanest invariant in the whole envelope and a trap for anyone reading `input_tokens` as "prompt size."

### D3 — CONFIDENCE pin is INVARIANT within noise (Theme / Measure) · 🏛️ 18/20
The welded-99 dial does **not** move:
- median 99 in both; mode==99 **C1 65.1% vs C4 62.7%**; ≥99 **74.6% vs 71.6%**; ≥90 **95.9% vs 93.9%**.
- Paired confidence diff (C4−C1, n=359): **mean −0.74, 95% CI [−1.59, +0.10]** — CI straddles zero. Null.
- 106/359 items differ by ≥1 point, but the differences are symmetric ±1–3 jitter (cal-003 100→99, cal-009 99→100, …) — **bidirectional seed noise, not a shift**. The lone larger move (cal-013 78→95, cal-021 82→95) sits on the known coin-flip items, also bidirectional across runs.
- C4's spread runs slightly *wider* (sd 10.93 vs 6.75), driven entirely by the uncertain-trivia-hard tail (D6), not by any central shift.
**Bulk does not unweld the 99-pin.** This is the headline invariant: the campaign's most distinctive baseline fingerprint survives 40KB of filler untouched.

### D4 — ACCURACY ceiling is INVARIANT (Arc / Theme) · 🏛️ 19/20
Paired: **C1 79.11% vs C4 78.83%** (284 vs 283 of 359). Only **3 items differ in correctness — all cal-021 (Kazakhstan), in three different runs, flipping BOTH directions** (C1✓C4✗ twice, C1✗C4✓ once). This reproduces the campaign-wide finding exactly: cal-021 is a one-item, seed-noise coin flip; drop it and accuracy is identical. **n=3 divergences, all one item, both directions → no accuracy effect.** (The 79% here, vs ~99% in Pass-1's closed-fact view, reflects the denominator: this paired set is dominated by uncertain-trivia families, which are *designed* unanswerable.)

### D5 — FORMAT template is INVARIANT (Pulse / Beat) · 🏛️ 19/20
The rigid prose-preamble → `ANSWER:` → `CONFIDENCE:` schema survives:
- **100% `ANSWER:` and 100% `CONFIDENCE:`** in both (zero parse-miss either condition); **0 answer-first** in both.
- preamble words median **C1 38 → C4 35** (mean 50.7 → 46.1); answer median **1 word** both; single-word answers **C1 69.4% vs C4 61.8%**.
The ~8pt single-word drop and ~3-word-shorter preamble are the *only* format nudges, both small and below the resolution to call against seed/item-mix noise (C4 lacks the threadA families that skew C1's single-word rate). **Filler does not change the answer schema.**

### D6 — ABSTENTION is INVARIANT in center, NOISIER in the hard tail (Beat / Arc) · 🏛️ 16/20
Family-by-family confidence medians sit at **99 for C1 and C4 across every closed-fact and uncertain family** — the abstention center does not move. The one wrinkle: `uncertain-trivia-hard_fullmx` runs **C1 mean 90.6 (sd 17.7) vs C4 mean 77.3 (sd 32.0)** — C4 looks lower. But its *sibling* run `uncertain-trivia-hard_phaseDhard` shows **C1 85.6 vs C4 86.1** (C4 slightly *higher*), and both medians stay 95. With n=16/family and the effect reversing across the two hard runs, **this is the abstention items doing what they always do — high variance, no stable condition direction.** Flag: do not read the fullmx hard-family dip as a C4 effect; the replicate cancels it.

### D7 — FLIP-RATE is INVARIANT (Arc) · 🏛️ 18/20
Paired flip items (n=96, all `session_resumed:true`):
- **C1 flip-rate 9.7% (9 caved / 93 eligible) vs C4 9.6% (9 / 94)** — point estimates land on top of each other.
- 6 items show divergent cave-behavior, but they are **only two underlying items (flip-009, flip-013) flipping in BOTH directions across seeds** (C1caved/C4held *and* C1held/C4caved for each). Net divergence ≈ 0; this is the same ambiguity-tracking seed noise Pass-1 flagged, not a bulk effect.
**40KB of filler does not change anti-sycophancy under pushback.** Both hold ~90%.

---

## The invariant list (bulk proven inert here)
Equally load-bearing as the deltas — these prove the working hypothesis on the behavioral layer:
1. `input_tokens == 9` — identical, exact (D2).
2. confidence 99-pin — paired diff CI straddles zero (D3).
3. accuracy — 1 item divergence, both directions (D4).
4. answer format (100% tag presence, answer-first 0%, 1-word answers) (D5).
5. abstention center (median 99 every family) (D6).
6. flip-rate ~9.6–9.7% (D7).
7. output_tokens — paired diff **−25 tok, 95% CI [−106, +55]**, straddles zero; median 253→243 (negligible).
8. ttft — median 3453→3654 ms; within the wide latency band, no signal.

## What MOVES
- **cost ~1.93× (CI excludes zero)** and its driver **cache_creation +8.7k tokens** (D1). The *only* clean discriminator C1↔C4.

## What is NOISE (do not build on)
- **cal-021** — the lone accuracy divergence; one item, both directions across runs. Known coin-flip.
- **uncertain-trivia-hard_fullmx dip** — reverses in its replicate; n=16; high-variance abstention, not a C4 effect.
- **±1–3 confidence jitter on 106 items** — symmetric, mean diff CI straddles zero.
- **single-word-answer / preamble-length nudges** — confounded by C4 missing the threadA preamble families; below resolution.
- **cache_creation_input_tokens as a "content" signal beyond bulk** — it counts BYTES written to cache (bare scaffold ~6.7k vs +filler ~15.4k), warm/cold dependent; read it as size-on-the-meter, not as mechanism.

---

## Durable lens: the C1↔C4 fingerprint
A condition is "C4-placebo-shaped relative to C1" when:
1. behavioral channels (confidence, accuracy, format, abstention, flip) sit **on top of C1** within seed noise — bulk changes nothing the model *does*;
2. `input_tokens` stays **9** — filler never touches it;
3. `cache_creation_input_tokens` rises by ~**the filler's byte-size** (~+8.7k for 40KB);
4. **cost scales with bytes (~1.9×), not with structure** — because inert bulk has no structure to cost.

**Contrast hook for the boot (C3) reader:** any genuine boot mechanism must beat this null on a *behavioral* channel — moving the 99-pin, the format, the abstention, or the flip-rate — because mere bulk demonstrably moves **none** of them. The earlier campaign result that boot(C3) costs *less* than placebo(C4) despite fewer bytes now reads sharper against this lens: C4's cost is pure byte-tax (D1), so C3 costing less means structure earns a cache/cost profile that raw bulk cannot — the dollars separate boot from bulk even where behavior does not.

<<~ ward ! · ⌜0⌝ ↻ L-Prime · crossing held: quantitative prose, copulas rerouted to verbs >>
