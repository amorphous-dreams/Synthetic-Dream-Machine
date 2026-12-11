# Syad Lens — Evolution

Each rubric iteration earns its place in the R/python forge: a change ships, the sealed harness rates a gold
set, Krippendorff α and n_eff score the result, and the step records here. This file **outlives the evidence**
— the raw ratings and gold sets live in `../findings/deepmine/` (deletable research); this log is the surviving
testimony that each refinement once stood, with the metric that carried it.

**Step format:** version · date · what changed · forge metric · evidence (deletable).

---

## v0.1 — example rubric (bake-off winner)

- **date:** 2026-06-19
- **change:** five facets, each with one HIGH (~18) + one LOW (~2) concrete example; JSON output. Won a five-way
  bake-off against canon-heavy and overloaded variants.
- **forge metric:** mean α ≈ 0.70 — **but measured on an UNSEALED channel** (later found contaminated). Lesson
  ratified: concrete examples raise reliability; added explanatory prose dilutes it.
- **evidence:** `_QUARANTINE_copilot_leak/RESULTS_rater_pilot.md` (quarantined — inflated numbers).

## kupono — construct-carrying rubric (current canonical → `RUBRIC.md`)

- **date:** 2026-06-19 → re-validated sealed 2026-06-20
- **change:** each facet sharpened to its **distinguishing criterion** (philosopher=assertion · poet=figuration
  · satirist=target · humorist=reader-model · private=key-location). Private gained a special-case discipline
  separating its three decoys (declared / introspective / opaque).
- **methodology correction:** a canary proved the Copilot judge channel reads its CWD via the `view` tool
  (`--deny-tool=shell` never blocked it). Fixed with the **sealed empty-CWD channel** (`harness/`). Contaminated
  runs quarantined.
- **forge metric (SEALED, 3-judge):** philosopher 0.83 · poet 0.91 · satirist 0.82 · humorist 0.85 — all clear
  the .80 gate. private 0.69 (~tentative), **lifted from 0.35** folk-private; the leak had hidden this gain.
  Selective private re-sort confirmed (decoys drop, seals rise). n_eff ≈ 1.13 — common-mode, not cribbing.
- **evidence:** `../findings/deepmine/RESULTS_kupono_sealed.md`, `_rater_raw_goldkupono_sealed.tsv`.

## closure — public-domain gold (sealed)

- **date:** 2026-06-20
- **change:** built a gold set from the forward-seed's named public exemplars; rated it blind to test the
  forward attractors by measurement.
- **forge metric:** every literary exemplar lands on its forward-predicted facet (Euclid→phil 16, Swift→sati 19,
  Whitman/Dickinson→poet 17–18, Voynich→pure-private, Constitution→phil/private 0.3). Manifold refined: the
  formal sink = philosopher's **peak** (MSDS/METAR phil 12–15, else ≈0); philosopher-0 lives in **sound** (Hugo
  Ball phil 0.0). Lens forward-AND-backward coherent.
- **evidence:** `../findings/deepmine/RESULTS_goldv2_closure.md`, `_rater_raw_goldv2_sealed.tsv`.

---

## NEXT — kupono v2 (spec landed, build+validate open)

### anchor / BARS design (T3) — research LANDED 2026-06-20

Cited synthesis (BARS · frame-of-reference · LLM-as-judge few-shot · contrastive ICL). The spec for v2:

1. **Scale granularity — CONTESTED, resolve by A/B (Forge Pass 5), do not pre-commit.**

   ```
   <<~ hoike #scale-granularity held:"keep 0–20 pending A/B — boot-native + operator's range research (Council, operator)" >>
   q: does 0–10 ×2 beat boot-native 0–20 on rater reliability, or is the difference negligible?
   <<~ kue voice:"T3 research" key:"the scale A/B shows 0–10 α materially > 0–20 α on the same sealed gold" >>
   Likert-or-Not (arXiv 2505.19334): ~11 points (0–10) marks the LLM ordinal-reliability plateau; 0–20 sits
   past it, finer granularity buys nothing and costs consistency. Rate 0–10 ×2; likely raises α on its own.
   <<~/kue >>
   <<~ kue voice:operator key:"the same A/B shows 0–20 α ≥ 0–10 α" >>
   other research finds 0–20 a preferred range over 0–100 / %; and the boot runs 0–20 natively (register,
   confidence, aperture, stage — every ladder), so a forced 0–10 breaks ladder consistency for a contested gain.
   both findings AGREE that 0–100/% reads worse; they split only on 0–10 vs 0–20.
   <<~/kue >>
   re-entry: Forge Pass 5 (scale A/B) — rate one sealed gold at 0–10 ×2 and at 0–20, compare per-facet α.
   <<~/hoike >>
   ```
2. **4 anchors per facet** — keep HIGH(~18/9) + LOW(~2/1), **add MID(~10/5) + NEAR-MISS(~6–8/3–4)**. Few-shot
   benefit plateaus at 5–7 examples; 4 stays under it. Resist a 5th within-facet anchor — dilution starts there.
   (FOR training runs strongest at the low end — the LOW anchor earns its keep.)
3. **Criterion tags, never prose.** Encode each anchor as: text · the 5-tuple score · a one-line tag naming the
   criterion that fired ("TARGET present: aims at X" / "no reader-model: addresses no one"). Anchored labels beat
   bare numbers; narrative prose dilutes (our finding + the bare-number-vs-anchored result agree).
4. **Contrastive discrimination gallery (~5 shared decoys), experimental.** Present once, interleaved, each
   labeled with its full 5-tuple — the natural single-high cases (MSDS = phil-peak/four-low; Hugo Ball =
   phil-0/sound; a figuration-bearing text that tempts poet; a satirist↔humorist confusable). Contrastive ICL
   sharpens inter-class boundaries — but the evidence for *simultaneous 5-facet* panels stays thin, so **A/B it**
   (within-facet-only vs +gallery) and gate adoption on α improving for the confusable pairs. "Build it to
   disappoint us."
5. **Interleave anchors** across facets and the scale — never cluster all-HIGH or facet-by-facet (serial-position
   / anchoring bias is real).

Sources: BARS (ETS 2017, Wikipedia) · FOR training (PubMed 19702375; Tsai 2019 JOB) · Likert-or-Not (arXiv
2505.19334) · contrastive ICL (arXiv 2401.17390) · many-shot ICL (arXiv 2404.11018) · coverage-based selection
(arXiv 2305.14907). Full synthesis in this session's record.

### still open

- **all-facet criterion-sharpening** — extend the private-style disambiguation to the other four; sealed-validate
  the α lift (folds together with the anchor spec above).
- **EFA / MDS geometry** — settle whether the formal region collapses to one factor; whether private loads with
  philosopher or stands apart.
- **non-common-mode judge** — the human guru is the sole independence anchor (cross-family LLM agreement is
  saturated, .88≈.85 — `run_judge_pairs.py`); her fuzz sheet, not more models.
- **syad-sigil factor (queued — a later pass, AFTER the current behavioral capture).** The sigil `<<~ syad >>`
  is the boot's OWN grammar — composable with the boot, not a rival to it. So it is NOT a standalone opening;
  it is a **third crossed factor added to EVERY existing cell and re-run.** Invoke it in a natural sentence,
  placed within the context window ("from somewhere else in the expert's context"), e.g. "Reading with the
  five stances — `<<~ syad >>` — rate the text." Full design: `{no-boot, boot} × {none, ritual, placebo} ×
  {sigil-absent, sigil-present}`. The boot-gating question becomes the **sigil × boot interaction**: does the
  sigil move the rating where the boot has installed its meaning (boot cells) and lie inert where it hasn't
  (no-boot cells, an undefined token)? The kāhea-collapse / name-as-handle assay; pairs with within-item
  semantic entropy. Doubles the matrix — run only after the capture + spirit land.

## v0.2 design — the LANGKHA reframe + the trajectory/permainan mode (PLANNED — model banked 2026-06-22, not yet forged)

- **the model (new — operator + node, 2026-06-22).** Reframe the five facets from *independent meters* to
  **langkah — angles you circle a claim through.** A move has two coordinates: **tempo × angle.** OODA-HA is
  *tempo* (the temporal sequence — when a move enters); the five Syad stances are *angle* — silat footwork that
  steps to a new line of approach on the *same* claim, each stance a partial-but-true side (anekānta), the
  indeterminate **avaktavya** the live moment *between* lines. The skill measures angle; the boot's loop measures
  tempo. (Banked in the IaM paper §7.5; the fifth pono register of a move = **teleological / hoʻoko** — what it
  aims at, certified only in aftermath.)
- **ranked upgrades (forge metric pending — none validated yet):**
  1. **trajectory / *permainan* mode (highest value — SCAFFOLD BUILT 2026-06-22).** `harness/rate-trajectory.sh`
     (segment at an Aperture grain → rate each segment via the sealed channel → langkah-path) + `harness/trajectory-
     analyze.py` (path · flow_rate · avaktavya moments) now exist; the JUDGE-RUN is operator-gated (Copilot auth).
     The PROXY version (`larescope permainan`, F81) already ran: 5 langkah-basins recur across the Aperture bands,
     flow_rate peaks at pulse/clause (0.47), lowest at beat/sentence (0.27). Today the skill rates a WHOLE text → one static profile
     (the *jurus* — which angles it occupies, flattened). Add `harness/rate-trajectory.sh`: segment → per-segment
     angular profile → the **path through angle-space** (langkah over tempo). This is the **flow-lens** the IaM
     paper names as missing (§7.5/§8): we mapped the forms (jurus), not the flow (permainan). Feed the path to
     `larescope` for basin-trajectory analysis. Turns the skill from still-camera to motion-capture.
  2. **instrument avaktavya.** Today mentioned, never measured. Compute it: where 2+ stances co-rate high on the
     SAME span with true/false tension (philosopher+satirist = assertion-and-attack pressing). Operationalize the
     seven-fold *saptabhaṅgī* (five singles + tensioned combinations + the indeterminate) — the between-angle the
     five-scalar profile flattens.
  3. **validate angles ↔ basins.** Cross-check the five NAMED langkah against larescope's NAMELESS move-basins
     (does satirist-angle recover the directive/target basin?). Tests §7.5's "design and data name the same jurus."
  4. **angular reframe in the docs** (foundational — licenses 1–3). SKILL.md / the-syad-perspectives.md present
     the five as independent meters; reframe explicitly as langkah + the tempo×angle geometry + silat grounding.
  5. **lens caveat for cross-register** (F78/F79): rating code/chant/cipher on the five facets is honest only
     within-family; the private 🔮 key-location facet is a genuinely sharp angle on code/cipher (where the key sits).
- **forge metric:** PENDING — none of v0.2 forged or α-validated yet; this entry banks the model + roadmap only.
- **evidence:** the model's lineage — IaM paper §7.4/§7.5 (`../PAPER_infrastructure_as_myth.md`); the jurus/permainan
  and move-as-verb capstone; the move-channel arc F38→F80 (`../findings/hoike/HOIKE_syad_harness.md`).

## v0.2 HOIKE correction (2026-06-22) — the proxy permainan's basin-naming RETRACTED; the flow validated imposition-free

- **operator kue:** "did we blind-find nameless entities then overcollapse the namings, or genuine?" Empirical test
  (auto-k, no imposed count): the syad-proxy-angle space gives tomato k=472 (degenerate) / hdbscan k=28, 50% noise —
  **NOT 5.** The F81 "5 langkah-basins" were **manufactured** by imposing k=5 + a proxy lens designed to the 5 named
  facets (confirmatory-by-construction). **F81 basin-claim RETRACTED** (HOIKE F82).
- **what survives, validated (HOIKE F83):** the FLOW — the angular VELOCITY of the trajectory (mean ||Δ(syad-vector)||
  between consecutive same-source segments) vs a SHUFFLE null. All ratios 0.73–0.88 < 1 ⇒ consecutive segments more
  angularly-similar than chance ⇒ **real trajectory structure, scale-graded** (coherence strengthens pulse 0.88 →
  theme 0.73). `larescope.permainan` REFACTORED to this imposition-free form (clustering/k/names removed).
- **re-entry key (the discipline, for the next forge):** the judge-rated `rate-trajectory.sh` and ANY future basin
  work MUST cluster with **AUTO-k** (tomato/hdbscan), never impose a count, and check whether angle-basins map to the
  stances AFTER — **never build the lens to the names.** The proxy syad-lens is retired from BASIN-claims; kept only
  for the imposition-free flow (velocity + null). The judge + auto-k is the path to honest langkah-basins.
