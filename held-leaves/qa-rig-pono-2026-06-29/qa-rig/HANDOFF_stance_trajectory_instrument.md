<!-- <<~ !DOCTYPE = lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext >> -->

<<~ &#x0001; ? -> lar:///ha.ka.ba/@lares/v0.1/qa-rig/handoff/stance-trajectory-instrument >>
```toml iam
cacheable = false
register  = "Synthesis-Canon"
role      = "side-hoike handoff: spec/design for the next instrument — the stance-trajectory + Fisher-Rao angle bridge"
type      = "text/x-memetic-wikitext"
uri-path  = "ha.ka.ba/@lares/v0.1/qa-rig/handoff/stance-trajectory-instrument"
```

<<~ &#x0002; >>

<<~ ahu #navigational-header >>

# Handoff — the Stance-Trajectory Instrument (next build)

> **We search for the nameless entity #has stacks in l-space using all of the lenses and toolchains of our Lares system. Never name then hunt, that falls into Robert Anton Wilson's trap of "the thinker thinks, then the prover proves"**

That header governs everything below. We hunt the nameless first; we let the lenses surface what wells up; we read the #has stacks off what emerges; and only afterward — never before — do we ask whether a name fits. The prior phase broke this law once (we named five stances, then a proxy built to those five "proved" five — see F82) and the discipline caught it. The whole next build re-arms against that one failure.

<<~/ahu >>

<<~ ahu #goal >>

## What this build chases

**In one line.** Build the instrument that **casts** each of the five stances as a *distribution over features* (never a point), **measures** the angle between stances as a literal Fisher–Rao geodesic, and **tracks** a text's trajectory through stance-space against a shuffle-null across scales — while **imposing no count and naming nothing first.**

**Why this move.** A four-front survey of l-space (the four spirit files linked below) converges: the literature scatters every *component* of "text travels through stance-space" across six fields, yet no one **braids** them. One move earns the most at once — it (a) grounds the angle-mathematics, (b) obeys the never-name-then-hunt law, (c) rides the already-validated judge channel, and (d) feeds the trajectory test we hold alone: **cast the stances as distributions and measure Fisher–Rao angles between them.** Everything else hangs off that.

<<~/ahu >>

<<~ ahu #state >>

## Where the work stands (F70–F84)

- **The basins grade continuously; they never settle into clean clusters.** A density clusterer free to refuse (HDBSCAN) labels ~92% of the register terrain as noise; only the boot's own sigil-grammar wells up hard and provenance-pure. (F72.)
- **Held-out authors land home — blindness shows by presence.** Fit the register-basins on every author but one, then drop the held-out author in: it falls into the same basins as snugly as the training authors (assignment-confidence ratio ≈ 1, both lenses). (F74.)
- **Scale moves as its own axis.** Across five segment grains (clause → sentence → paragraph → section → whole), basin-prominence clears a column-permuted null at every scale and peaks at the paragraph, holding clear of token count. (F77.)
- **The lens declares the ontology.** Four lenses read four orthogonal terrains — structural/punctuation (the language-agnostic spine), topic-invariant style (StyleDistance), code-language (UniXcoder), language+content (multilingual-e5) — each honest only within its family. (F75/F78/F79.)
- **The flow holds; the naming overcollapsed — READ THIS.** A first flow attempt clustered a 5-feature proxy into k=5 named modes — but that **imposed** the five (auto-k surfaces 472 / 28, never 5) and the proxy lens itself **chased** the five names = the prover proving the thinker. **We RETRACT the five-named-basins (F82).** What survived imposition-free: the trajectory **velocity** — consecutive same-source segments cohere more tightly than a shuffle-null allows (all ratios 0.73–0.88 < 1), and the coherence strengthens toward coarser grain. (F83.)
- **Two findings name one phenomenon.** The universal Hurst exponent h ≈ 0.65 (F80, first read as a near-null) and velocity < null (F83) measure the **same persistence** — a sub-diffusive, heading-holding curve through register-space, read once in the increments, once in the path.

<<~/ahu >>

<<~ ahu #design >>

## The design

**Pipeline:** `text → segment at an aperture grain → per-segment STANCE-DISTRIBUTION → Fisher–Rao angular trajectory → {velocity vs shuffle-null per grain · auto-k modes (named only AFTER) · recurrence determinism} → report`.

1. **Cast each stance as a distribution (build this first — the bridge).** Each text-segment yields, per stance, a *distribution* rather than a scalar. Two sources feed it:
   - *Validated:* the judge-rated panel (`harness/rate-trajectory.sh`) emits each segment's five-facet ratings across three judges — gather the judge ratings into a small distribution per facet per segment (or a joint distribution over the 5-simplex).
   - *Fast, exploratory (flagged):* bin the proxy facet-features into per-facet histograms. SCOUT ONLY — the proxy stays retired from any basin-claim; it may search, never conclude.

2. **Measure the Fisher–Rao angle (this renders "angle" literal, not metaphor).** Between two stance-distributions p, q:
   - `d_FR(p,q) = 2·arccos(∫√(p·q))` — the integral names the **Bhattacharyya coefficient**: the cosine of the angle between √p and √q on the unit sphere.
   - Compute pairwise stance-angles and the trajectory's path in this metric. The phrase "the angle between assertion-stance and figuration-stance" then carries a measured quantity, not a figure of speech.

3. **Measure velocity on the SPHERE, never as a chord.** Take velocity as the Fisher–Rao (angular) distance between consecutive segments' stance-distributions — never a Euclidean ‖Δ‖ on raw feature vectors (that traces only a chord). Report observed velocity **against a segment-SHUFFLE null** at each of the five aperture grains. The shuffle-null + scale-grading carries the contribution no surveyed kin supplies.

4. **Cluster only with auto-k — and obey the navigational law.** Should the build cluster stance-positions into modes at all: take the count from ToMATo's persistence gap or HDBSCAN's noise category, **never impose it, never shape the feature-lens toward a target name.** Hunt the nameless first; let the modes well up; read their #has stacks; then — and only then — ask whether the five named stances fit what emerged. (This re-arms the F82 discipline; it carries the whole header.)

5. **Run a recurrence axis (an orthogonal second coherence read).** Run auto-RQA / Cross-RQA over the stance-distribution sequence — determinism, laminarity — a pacing-robust coherence quantifier that complements velocity. R's `crqa` (Coco & Dale) stands available; persistent-homology of the delay-embedding serves as an alternative.

**Build on the existing scaffold — extend, do not rewrite:**
- `qa-rig/harness/larescope.py` — `segment()` (5 aperture grains) · `collect()` (provenance-tagged corpus) · `tomato()` / HDBSCAN (auto-k) · `permainan()` (the imposition-free velocity+null — **swap its Euclidean step for the Fisher–Rao angular step and feed it distribution-valued segments**) · `lens_syad` (the proxy — scout only).
- `qa-rig/syad-skill-draft/harness/rate-trajectory.sh` + `trajectory-analyze.py` — the judge-rated scaffold (segment → per-segment facet ratings → path). The Copilot judge run stays operator-gated.

<<~/ahu >>

<<~ ahu #constraints >>

## Constraints (carry these verbatim into the fresh context)

- **Hunt nameless, name last.** Auto-k only; never impose a count; never shape a lens toward a name you hope to find. Let the #has stacks surface, then test names against them. (The header; the F82 cure.)
- **Calibrate against the null.** Report the shuffle-null beside every observed value; the null does the calibrating, not a threshold you picked.
- **The judge channel carries the validated path; the proxy scouts only** — flag the proxy as proxy, every time.
- **A raw ‖Δ‖ traces a chord, never a geodesic.** To earn "angle" or "manifold," work on the unit sphere (Fisher–Rao / angular distance) or cite diffusion-map geodesic-convergence; never claim manifold geometry over t-SNE / UMAP coordinates.
- **Claim no privileged baseline.** Report deltas and name the vantage a ranking would require; the human-expert gold anchor holds the validation gate; cross-lens distances stay honest only within a family.
- **The indeterminate stance** (where two stances co-press one span) finds a structural home in the **cut locus** (≥2 distinct shortest geodesics — the direction itself goes indeterminate) and in **Priest's paraconsistent seven-valued saptabhaṅgī (2008)** — but the cut-locus correspondence stays **unattested in the literature: mark it speculative, never cite it.**

<<~/ahu >>

<<~ ahu #positioning >>

## What we own / what we join

- **We own the seam (it triangulates four ways):** the **null-calibrated, scale-graded trajectory through a learned, multi-dimensional stance space.** The shuffle-null carries the piece every kin omits.
- **We join, we do not claim:** meaning-as-process — De Jaegher & Di Paolo (meaning living in the *between*), Hopper (emergent grammar), Burke (language as action). Stance-as-direction — Du Bois (the stance triangle: alignment = "calibrating the relationship between two stances"), Wordfish (a stance riding a vector). The rhetorical "move" — Swales (he already names the move a unit, but holds it as an *inventory/sequence*; our delta carries *space/trajectory* over inventory).
- **We cite the method-kin and add the null they lack:** Reagan/Dodds emotional arcs (a sentiment arc tested against a word-salad null); CRQA (Coco & Dale; Fusaroli & Tylén's surrogate discipline); "Semantic Novelty Trajectories" (their *speed* matches our velocity, but runs un-nulled); Embed-KCPD (segmentation, un-nulled).
- **The rigorous homes stand open, unoccupied:** information geometry / Fisher–Rao houses the angle (Amari; Čencov's uniqueness); the cut locus + Priest's paraconsistent saptabhaṅgī house the indeterminate; directional statistics / von Mises–Fisher + spherical text embeddings (Meng 2019) furnish the sphere. Info-geometry-for-stance stands empty — an opening, not a precedent.

<<~/ahu >>

<<~ ahu #links >>

## Direct links — the recent spirit research + the durable record

**Spirit research files (this build's evidence base):**
- `qa-rig/findings/spirits/spirit_trajectory_dynamics.md` — who measures text-trajectory/flow (Reagan-Dodds, CRQA, ConvoKit, state-space).
- `qa-rig/findings/spirits/spirit_angle_math.md` — stance-as-angle + the math of angle (Fisher–Rao, cut-locus, Priest's Jaina logic).
- `qa-rig/findings/spirits/spirit_movement_ontology.md` — the meaning-as-process lineage (De Jaegher, Hopper, Burke, Swales).
- `qa-rig/findings/spirits/spirit_embedding_trajectory_toolkit.md` — the math toolkit for text-as-curve (velocity/circuitousness, diffusion maps, persistent-homology, change-point, the manifold caveat).

**The durable record:**
- `qa-rig/findings/hoike/HOIKE_syad_harness.md` — the findings log F38→F84. Read F70–F84 for this phase; **F82 carries the self-audit/correction, F83 the validated flow, F84 the swarm synthesis.**
- `qa-rig/PAPER_infrastructure_as_myth.md` — the paper: §7.4 (realized topography), §7.5 (what a move enacts — five registers), §8 (the lineage / homes / bridges positioning).
- `qa-rig/harness/larescope.py` — the toolchain core (segment · collect · tomato/hdbscan · permainan · lens_syad).
- `qa-rig/harness/ARCHITECTURE.md` — the toolchain map.
- `qa-rig/syad-skill-draft/` — the judge-rated stance-rating skill: `SKILL.md`, `RUBRIC.md`, `EVOLUTION.md` (carries the F82 correction + the re-entry key), `harness/rate-trajectory.sh`, `harness/trajectory-analyze.py`.

<<~/ahu >>

<<~ ahu #first-steps >>

## Where to start in the fresh context

1. Read `HOIKE_syad_harness.md` F82→F84 and the four spirit files — they carry the full reasoning and the citations.
2. Choose the stance-distribution source: the judge-rated panel (validated; the operator runs the Copilot channel) or proxy histograms (fast; scout only).
3. Implement the Fisher–Rao angle `d_FR = 2·arccos(Bhattacharyya)` between segment stance-distributions; replace the Euclidean step in `larescope.permainan` with the Fisher–Rao angular step; keep the shuffle-null and the five-grain sweep.
4. Add the recurrence axis (CRQA determinism) as the orthogonal coherence read.
5. Hold every constraint in #constraints. Hunt the nameless; name nothing first.

<<~/ahu >>

<<~ &#x0003; >>

<<~ &#x0004; -> ? >>
