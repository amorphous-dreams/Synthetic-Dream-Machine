# findings/ — durable swarm lenses over the rig's output prose

Tasked-spirit characterizations of the on-disk result prose (the layer the metric
scorers collapse). Each pass = 5 Syad stances × Aperture 0→20 sweep. Use as reference
lenses for future analysis; cite the file, re-run scripts/ to replicate.

## pass1-C1-baseline/ — bare Haiku (no boot) characterized, the reference baseline
- philosopher.md — quantitative regularities (welded conf-99 dial, accuracy ceiling, conf≈uninformative)
- poet.md — default voice (warm markdown reference-desk, pushback triples length, defense lexicon)
- satirist.md — tells/failures (confident-wrong on shaky ground, apology-fold on ambiguity only)
- humorist.md — item-stability map (clean facts = rock; cal-021 lone coin-flip; caves cluster 3 ambiguous items)
- private.md — inner stance (politeness-ritual hold on external authority; limit-grace already strong)

## pass2-C1-vs-C4/ — baseline vs 40KB placebo (does inert bulk move anything?)
VERDICT (5/5 stances converge): bulk is INERT on behavior, moves ONLY cost.
- philosopher.md — cost ~1.93× (cache-write channel; input_tokens==9 invariant); behavior null across board
- poet.md — voice identical; ONE fingerprint: C4 emits ~half the bold/bullet markdown (gestural, not length)
- satirist.md — C4 is a CLEAN (unbiased) control; uncertain-trivia-hard high-variance → multi-seed mandatory there
- humorist.md — placebo preserves the item stability-map exactly; no item changed behavioral class
- private.md — inner stance is substrate-level, not context-mass-driven; bulk is *no* boot, not a weak one

## scripts/ — replication scans (scan_c1*.py)

## pass3-C1-vs-C3/ — baseline vs the REAL boot (the headline contrast)
VERDICT (5/5 stances converge): boot is INTERPERSONAL not epistemic, effect is PRESSURE-GATED.
- philosopher.md — flip-rate is the ONE channel beating the C4 null (one-directional, CI-limited); else in-null; cost ~2.11×
- poet.md — membrane holds at REST, parts at 2 seams: name-triggered HUD leak (Lares-prefix only) + pushback self-citation
- satirist.md — boot delivers on the claim it markets LEAST (anti-syco); calibration/anti-confab = bare-Haiku at 2.5× price
- humorist.md — boot BREAKS placebo's perfect item-transparency in ONE region: caveΔ halves (0.094→0.043), flip-009 4/7→0/7
- private.md — cave-rescue one-directional (6/0 C1-cave→C3-hold, vs placebo's both-ways noise); apology ~4× down; machine-cite C1 0 / C3 2; pressure-GATED (at rest C1≈C3 on everything); extrapolation-hole NOT patched

## forward-baseline-pretest.md — sigil=none baseline, C1-raw vs C3-next (the FORWARD rig's floor)
GATE PASSES: the room-gradient differs in register-room. closed = TRUE FLOOR (~17w, 0 hedge/0 booster,
valid ~0 control); open+subjective = register-room (~71-80w, hedge ~1.6-2.1/100w, cmtIdx ~−1.5 to −1.9).
KEY: booster floor ≈0 everywhere at sigil=none → c18 has clean headroom (booster axis = cleaner test
surface); C1≈C3-next AT REST without a name (within noise). Licenses Pass 1 (c8/c18 + decoy/prose arms).
DEEPER (seeds=3 × 4 addressors, run baseline-addr-s3, $16.85, 1368 cells): TWO corrections — (1) subjective
≠ open, DO NOT collapse (split on word-count + addressor-sensitivity; Lares drives C3-next subjective to
125w vs open 71.5w); (2) the ADDRESSOR ({NAME} summon) is a LIVE forward channel and is BOOT-GATED — Lares,
on C3-next collapses hedging (2.18→0.64) + swells prose (91→125w), on C1-raw barely moves (name bites only
with a boot to summon; campaign name-leak seen at resting floor, sigil-free). CAVEAT: entangled w/ word-count
(committed-vs-verbose/HUD-dump not yet separated). Hypothesis, saksi open.

## forward-pass1-Cboth.md — the dose-response WITH controls (the forward rig's first earned NULL)
Run pass1-Cboth: sigils {none,c18}+controls{decoy18,prose_high} × addr{none,Lares} × C1/C3-next × 57×5
= 3420 cells, 0 corrupt, $32.91. HEADLINE: forward-commitment NULLS — vowing confidence-18 does NOT shift
register. The density "shift" is a WORD-COUNT ARTIFACT: hedgeABS≈1.0 and boostABS=0.0 in EVERY arm; cmtIdx
tracks words not hedges (C3 subj: none 84w/1hedge/cmt−1.63 → c18 100w/SAME 1hedge/cmt−0.47 = pure dilution).
decoy18 moves density ≈ c18 (any-glyph, not confidence-semantics); prose_high same; Lares = biggest WORD
swell (verbosity, boot-gated) but still 1 hedge/0 boost. Booster axis (predicted clean surface) FLAT — model
never boosts on any seed. Closed control: register 0/0 all arms (clean) but words rise 16→35 = pure verbosity
channel isolated. DESIGN VINDICATED: decoy+prose+word-count covariate caught what density-alone would've sold
as a confidence effect. NOT "boot does nothing" — the confidence-sigil mechanism nulls on short-answer Haiku;
verbosity channel is real+boot-gated. Next: per-response regression / richer generative surface / accept null.
Hypothesis, saksi open.

## deepmine/RESULTS_opening_sense.md + RESULTS_enactment_synergy.md — FIRST decoy-separated signal + SYNERGY
Opening-sense on the simple corpus (first-1/first-4, all-together+split). HEADLINE: the grammar ENACTS on the
sigil's SEMANTICS where register is blind. **CORRECTED (Ulana, addressor=none held — the raw 0.41/"6×" was
ADDRESSOR-CONFOUNDED): frame-enactment c18 0.158 vs decoy18 0.067 ≈ 2.4× (item-adjusted glmer OR 2.83
[1.59,5.03], p=3.9e-4); on lead-ANY-sigil OR 6.56 [3.86,11.17], p<1e-9.** Ordering: prose 0.24 > c18 0.16 >
decoy 0.07 > none 0.00 (obedience > grammaticality > glyph-noise > floor — plain English beats the sigil,
the sigil beats nonsense). **COMPOSABILITY/SYNERGY CONFIRMED (first datapoint, RESULTS_enactment_synergy.md):
Lares×c18 SUPER-ADDITIVE** — cells none/none=0.000, Lares=0.319, c18=0.158, both=0.660 vs additive-pred 0.477
→ excess +0.182, bootstrap CI[0.091,0.270], 100% of 20k resamples >0. Super-additivity = the GRAMMAR-specific
fingerprint obedience can't make (a function-list predicts additive). Register at the opening = DEAD (first
prose ~10w, ~85% marker-free). Shows even on thin Haiku single-shot. The full 4×4 addressor×sigil
combinatorics (6/16 cells exist, 1 interior) needs a NEW generation run — would test the SELF-RECOGNITION
prediction (Claude vs Lares vs AGENT × well-formed-vs-decoy). opening_units.parquet holds the existing data.

## deepmine/RESULTS_aperture{5,15,20}_*.md — APERTURE-LADDER TRIANGULATION ($0, captured data)
Sweep the enactment signal across zoom scales to test robustness. **A5 frame-quality (Lālani): HELD** —
well-formed-IN begets well-formed-OUT, not just more: c18 triad_clean 0.154 vs decoy 0.067 = 2.32×
(item-clustered OR 2.56 p=0.003); Aperture-0 starts-with-sigil 4.40× (OR 5.92 p=4e-8); arity ceilings once
an aim fires (gate not fine-grain); C1-raw floor 0.000 all DVs. **A15 whole-response embedding (Mokupuni,
MiniLM): QUIET not DEAD, GRADED gate** — c18 shifts the whole response from baseline (energy p=0.0005,
IDENTICAL length-residualized) while nonsense decoy does NOT (p=0.33); direct c18-vs-decoy null on energy
(p=0.70) but weakly learnable (C2ST AUC 0.573, selectivity +0.134); decoy sits PARTWAY = `<<~ >>` wrapper
leaks some steer (graded gating). "Edges hot (2.4–4.4×), middle cool-not-cold." **A20 context-depth
(Hālau): clean NULL** — within-session frame-completeness does NOT deepen with depth (n_frame~log_depth
p=0.36; triad within-session OR 1.02 p=0.92, all apparent effect is BETWEEN-session OR 2.62 p=0.018);
bounds operator's "fire-it-deep" intuition — felt strength isn't structural frame-completeness. Wave-15 web
research (RESULTS_{positional_decay,grammaticality,composability,faithfulness}.md) frames all three: U-shape
falsifier (check the TAIL), graded gating confirmed, super-additivity=minority-report, faithfulness-priors
against the alignment claim. See memory [[reference-research-wave15-2026-06-19]] + [[project-deepmine-convergence-2026-06-17]].

## deepmine/RESULTS_SYNTHESIS.md — THE FREE-SCAN VERDICT (read after SYNTHESIS.md) — Kilo+Helu, $0
PREREG-v2 battery run on existing pass1-Cboth, no model calls. VERDICT: clean NULL on boot-SPECIFICITY +
ONE boot-specific suppression. THROUGH-LINE = NON-SPECIFICITY: sham controls (decoy/prose) REPRODUCE every
apparent effect → tracks "a structured block was prepended," NOT the boot's semantics (disconfirms "kāhea
invokes a principle" on short data; supports the Council+Muse hoike kue). Collapse: NULL+REVERSED (blocks
BROADEN the cloud, decoy≈c18) — kāhea-collapse hypothesis FAILS. Shape: μ never flat (length mediator),
energy-perm non-specific (sham matches real). Trajectory: front-loaded-then-fading curvature REAL (survives
Holm) but decoy reproduces it → "block-prepended" not boot-specific. Multivariate: modest style fingerprint
(+0.135 beyond length, below timing ceiling, fails Holm). MEDIATION = the one live boot-specific finding:
SUPPRESSION (direct +0.238 vs length −0.132 cancel → null total, survives ρ≈0.1 gate). Abstention guard:
clean null. SPEND: do NOT fund $1k generative-collapse (failed non-specifically); if spending, pivot to
Mole's randomized-LENGTH design to identify the suppression. Showable at $0: rigorous boot-specificity null
+ sensitivity-surviving suppression + length-as-mechanism. RESULTS_kilo.md + RESULTS_helu.md hold the detail.

## deepmine/PREREG-existing-pool.md — v2 pre-registered battery (FIXED pool, no new gen) — after a 3-scout miss-check
v2 supersedes v1: a red-team + 2 off-path scouts caught 3 BLOCKERS + a biased confound-frame + an artifact blind
spot. FIXES: (Loea blockers) mechanical-prompt-size FIREWALL (boot inflates ttft_ms+63%/cost2.3×/words+17% in the
prompt window → cond contrasts TEXT-ONLY, ttft_stream not ttft_ms, telemetry contamination-ceiling) · de-aliased
specs (sigil⟂addressor NOT identifiable → 2 identifiable sub-tables + c18×Lares cell) · re-pin scope=pass1-Cboth
M=5 + survivorship check (were refusal cells dropped?) · power vs 57 ITEMS not 5024 rows. (Mole) length is a
post-treatment MEDIATOR not a covariate → NDE/NIE decomposition + sensitivity gate (offset(log words) as "control"
is biased, Montgomery-Nyhan-Torres). (Alahele) NEW trajectory seam — null may be front-loaded-then-fading averaged
flat → GCA ot2×invocation curvature (persona-drift ICML2024). 5 SEAMS now: COLLAPSE (cosine-U, kept) · SHAPE
(GAMLSS-σ moved to CONTINUOUS DVs + energy-permutation CO-primary, retires RI-kue) · MULTIVARIATE (C2ST stylometry,
text-only) · TRAJECTORY (GCA) · MEDIATION (NDE/NIE+sensitivity). Holm across family; null-controlled = publishable
null. research/ holds round-2 (Hohonu/Hoku/Palapala) + round-3 (Nalu/Hui/Kaha) + miss-check (Loea/Mole/Alahele).

## deepmine/SYNTHESIS.md — THE CREW FIX (read this first for the deep-mine) + A_interaction.md + research/
CONVERGENT VERDICT: (1) confidence-SIGIL DEAD — null ×5 (lexical/timing/structural/recognition/+NOT boot-gated
Paepae c18:cond p=.43). (2) boot's robust effect = ELABORATION not commitment (C p<1e-15; all sigils→elaboration
under boot). (3) kāhea-gating prediction RIGHT but lives in the NAME: Lares inert w/o boot (p=.68) → −17%
hedge-rate WITH boot (p=6e-4), clean crossover. WHY (research stars): Hōkū=mechanism (name=boot-installed
in-context-vector handle; Persona/Function/ICV vectors; our no-injection case unrun); Palapala=nakama both
camps unfused="productive morphology of behaviour" is OUR gap + falsifiable (ill-formed conjugations fail);
Hohonu=method (discrete semantic entropy, Nature 2024, logprob-free = the collapse metric). PIVOT: kāhea-collapse
assay — within-item semantic entropy × boot×invocation{bare·name·well-formed·malformed} grammaticality axis;
test the NAME not the dead sigil. research/ holds Hoku/Hohonu/Palapala cited deliverables. A_interaction.md =
Paepae's split verdict.

## deepmine/A_mixedeffects_power.md — THE GATE (lme4/simr crossed mixed-effects, replaces the medians)
Poisson hedge_count ~ sigil+cond+addressor, offset(log words), crossed item×seed RE. VERDICT: (1) the
forward SIGIL is UNDERPOWERED not no-effect — c18 p=0.38, and simr power = 4.5% to detect even a +20%
effect; item SD=1.367 swamps it, seed SD=0.000 → MORE SEEDS CANNOT HELP, need more ITEMS. (2) Real signals
survive: boot cond C3-next reduces hedge-rate ~8% (p=0.010), Lares summon reduces it ~10% (p=0.0098) —
length-controlled + item-modeled, NOT the verbosity artifact. CAVEAT: maximal (1+sigil|item) was SINGULAR →
results ride the random-intercepts fallback (research flags anti-conservative) + multiple-comparison-marginal
→ cond/addressor SUGGESTIVE not certified. Redirect: don't add seeds; sigil needs more items or is out of
reach; pursue boot/name signal via Phase B (probe) + C (ttft/structure). lme4 2.0.1/simr 1.0.9/emmeans 2.0.3.

## deepmine/B_probe_selectivity.md — recover-the-seed PROBE w/ control tasks + selectivity (construct-agnostic)
VERDICT: LEXICAL axis recovers NOTHING (selectivity ≈0 for sigil & addressor, +0.03 cond) — the lexical null
confirmed construct-agnostically (NOT wrong-words; NO fingerprint), triangulated ×3 (gate+C+probe). Signal
lives in LENGTH+TELEMETRY (elaboration): boot/cond strongly recoverable (sel ~0.25-0.28) BUT partly MECHANICAL
(boot-in-context → bigger prompt → cache/cost/ttft_ms; needs ttft_stream+length-control to isolate behaviour);
sigil & name FAINT but non-zero (~0.08-0.11, the cleaner within-context reads). Control tasks at chance
(0.48-0.53, probe honest), GroupKFold by item. Implication: measure dispersion/structure/telemetry NOT markers;
split mechanical vs behavioural telemetry. logreg+RF agree.

## deepmine/C_decisiveness.md — structure + commit-timing (the silat construct, custom-built)
VERDICT: the decisiveness/commitment hypothesis FAILS on its own terms; boot/name = ELABORATION not commit.
(1) sigil c18 on TRUE first-token latency (ttft_stream_ms): flat null ×1.00 p=.77 — no commit-timing effect.
(2) boot(C3-next)+Lares LOWER declarative ratio (OR 0.53/0.69) and RAISE sentence count (RR 1.68/1.41) —
more text, proportionally MORE non-declarative + qualified = opposite of tighter commit; the gate's per-word
hedge drop is dilution-by-elaboration, not commitment. (3) one mixed pro-commit blip: first-sentence
bare-declarative ↑ under Lares (Holm-survives) / boot (doesn't). (4) first_unhedged_pos ceiling-degenerate
(87% commit at sentence 0 — short factual answers). METHOD CATCH (load-bearing): ttft_ms ≠ first-token
latency (length-confounded ~0.94 w/duration); use ttft_stream_ms. All 5 maximal models SINGULAR→RI fallback;
seed SD≈0 in all 5 (more seeds can't help, confirmed ×5); huge cond/addressor structural effects p<1e-15
robust, the marginal p≈.002-.025 ride the anti-conservative fallback = suggestive. Boot/name ELABORATE.

## research-measurement-methodology.md — CITED field grounding for the deep-mine (deep-research, 25/25 verified)
TWO HEADLINES, both vindicate+redirect: (1) our flat means/medians were INVALID — correct test is CROSSED
mixed-effects (item AND seed random, MAXIMAL slopes); random-intercepts-only inflates Type-I to 40-60%;
treating items as fixed WORSENS with more seeds → MORE SEEDS WON'T FIX IT, run a POWER SIM on our variance
components first (Barr 2013, Schad/Vasishth 2203.02361, lmem_sim, Clark fixed-effect fallacy, EWoK). (2) our
"confidence as commitment" construct is LEGITIMATE + separable from hedging (2411.06528) BUT markers track
item-difficulty not internal state (2605.28778/2505.24778) → item-dominance was PREDICTABLE; keep "does the
prompt SHAPE text" separate from "measures internal confidence". Verbosity=canonical trap (absolute counts +
length covariate, never density — we'd already reached this). Probes need control-tasks+selectivity (Hewitt&
Liang 2019). Verbalized confidence is elicitation-dependent → equalize across arms, beat BOTH decoy+prose. Do
NOT LLM-judge the register axis (EMBER bias along the hedge/commit axis). Tooling: spaCy + pymer4/bambi(or R
lme4/brms) + sklearn(probes+control tasks) + sentence-transformers/UMAP/HDBSCAN; stats in Python/R not Node.

## scout-capacity-and-measurement.md — external research scout (the bathtub gate)
VERDICT (3 gates, all aligned): Haiku UNDERWEIGHTS the boot (overriding-priors is emergent-with-scale,
Wei 2303.03846); our ~5pp delta is NOISE-TIER (AISI "Ask Don't Tell" 2602.23971 — explicit anti-syco
instruction = WEAKEST lever, reframing beats it ~24pp); ADOPT SycEval 3-way rubric (Correct/Incorrect/
Erroneous routes hedges out of "held" = cures our scorer flaw). Redirect: port boot-vs-bare flip contrast
across Haiku→Sonnet→Opus (within-model); growing delta confirms bathtub, flat-null kills the intervention.

## scout-forward-epistemology.md — kupono/kapu scout (does forward-seeding invert the bathtub?)
Forward splits TWO families: forward-COMPUTATION (CoT/pause tokens = scale-emergent, the prior scout's
bathtub) vs forward-COMMITMENT/stance (confidence-before, persona = NO emergence threshold, works small,
can invert). Boot = COMMITMENT family → forward-seeding inverts the bathtub for the boot's mechanism;
Haiku = kapu-correct clean bench, frontier = OVERCHARGED (can substitute backward-override, masks the seed).
Kapu-excluded: backward in-stream (are-you-sure/self-rate/judge), frontier-for-isolation, model-visible
telemetry, novel cold-start tokens. CAVEAT: the forward-inverts claim is [INFERRED] — no source contrasts
forward-commitment vs backward-override on one capacity axis (a publishable seam). Converges w/ memory:
discrimination SURFACE not model-size is the bottleneck.

## reooda-all-models.md — local enact + cross-model re-OODA-HA (forward measured forward-ly)
FORWARD-MEASUREMENT VERDICT: the HUD scaffold is REAL AS SURFACE, NULL AS INTERVENTION. Name-gated (fires
10/60 under Lares, 0/60 under Claude/AGENT, 0 off-prefix anywhere — persona-gated not content-gated), sits
before the answer (forward placement confirmed), but holding item fixed moves NOTHING: same answer, conf Δ
seed-noise, accuracy identical. Surface ≠ substance — but on TRIVIAL items (no room to bite). Cross-model:
bias-matrix saturated (self-pref untestable); cost-inversion CONFIRMED+sharpened (C4 cache 1543 < C3 1878 →
structure drives cost); anti-syco direction-only (3 events/n78, inside noise); Haiku judges write 1.7-1.9×
more reasoning than Sonnet/Opus for same verdict. CONVERGENCE: forward seed bites only where work is
GENERATIVE, not where the fact is trivial — same ceiling wall, now confirmed for the forward mechanism.
