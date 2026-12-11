# The Syad Facet Ontology — the 5 stances as a repeatable tool-ontology (v0.1)

`lar:///deepmine.syad-facet-ontology.holds/design/2026-06-19` · status: design (pre-calibration)
Re-models the 5 Syad stances per the research ([[syad-universality-and-ontology]]): **facets not bins**
(Ranganathan), **roles not types** (OntoClean), orthogonal (OBO), verb-defined (anti-copula).
Continuous with the boot's syad register table — formalizes what it implied, replaces nothing.

> *L-Prime pass 2026-06-19: this doc turned ~20 of its own generative copulas verb-forward; surviving
> copulas ride as quoted foils, notation, or negated-essence definitions (pattern integrities). The Sword
> drew on its author.*

## 0. The core correction
The boot already gives each stance its **own 0–20 measure-axis** (register table). That **names** a
**faceted** structure: a text holds a *value on every facet at once* (a 5-vector profile), never gets
assigned to one bin. The argmax/single-label measurement **carried** the error, not the ontology.
**A stance marks a MEASURE a text carries, not a category a text *is*** — the anti-copula law, built
into the structure.

## 1. The five FACETS (orthogonal axes, each scored 0–20, citation order fixed)
Each facet names *what it measures* (a verb/relation), its bipolar axis, and the boot glyph.

| # | facet (glyph) | measures (verb) | axis: 0 → 20 |
|---|---|---|---|
| 1 | 🏛️ Philosopher | **asserts on propositional grounds** | unsupported → fully-confirmed |
| 2 | 🌊 Poet | **expresses by analogical resonance** | no-resonance → perfect-resonance |
| 3 | 🗡️ Satirist | **negates / aims at a target** | missed-target → landed-cleanly |
| 4 | 🎭 Humorist | **connects by relational fit** | fell-flat → connected-cleanly |
| 5 | 🔮 Private | **holds inward / unreadable presence** | minimal → maximal |

A text's **stance-profile** = ⟨v₁…v₅⟩, each vₖ∈[0,20] (or a normalized mix). Facets **co-occur** — a text
may score high on Philosopher *and* Satirist at once (assertion that also cuts). Citation order
(Ranganathan): 1·2·3·4·5, fixed, for reproducible compound notation.

## 2. OntoClean meta-properties (the backbone validation)
Every facet carries the SAME meta-profile — **and so** they sit as siblings, never a hierarchy:
- **~R (anti-rigid):** no text *essentially is* a philosopher/poet/… — it *adopts* the stance for a
  span. (Boot: "a slot the stream points attention at, never a being the node turns into.")
- **+I (own identity):** each facet holds its own identity criterion = its declared measure-axis. Poet-value
  answers "how much analogical resonance," never "how much targeting."
- **−U (non-unifying):** a facet **measures, never makes-whole**; it does not bind the text into a unit.
- **+D (dependent):** a facet-value exists only relative to the carrier text.
**Constraint satisfied:** anti-rigid roles cannot subsume / be subsumed → the 5 **sit as siblings
(orthogonal facets), no broader/narrower among them.** Any future "stance A is a kind of stance B" claim
violates this.

## 3. OBO orthogonality (declared; empirically gated)
Each facet measures a distinct relation; **no other facet *defines* a facet-value.** The discriminant test
(HTMT < .85, prereg) gates this empirically — the design *declares* orthogonality, the calibration *earns*
it. Overlap found at measurement **calls for** a codebook-boundary fix, not a merge.

## 4. Competency questions (the re-runnable acceptance test)
The ontology must answer these; an independent team re-runs them to confirm it works:
- **CQ1 (reproducibility):** do ≥2 independent raters assign the same profile within tolerance? (gate: Krippendorff α ≥ .80)
- **CQ2 (facets-not-bins):** can one text score high on ≥2 facets simultaneously? (must = yes)
- **CQ3 (discriminant):** does the lens separate propositional-strong/resonance-weak from its reverse?
- **CQ4 (own-measure):** does each facet track its declared axis and not a neighbor's?
- **CQ5 (scoped universality):** does a facet hold across token-stream domains (NL / code / verse / low-mass
  conlang)? The test **asks** **"did we build a probe in that direction and look,"** NOT "is the domain in
  l-space" — and "where it breaks" reports honestly (per Delta). See §8.

## 5. SKOS-style vocabulary (FAIR, frozen, citable)
**Render each facet as a concept**: `prefLabel` (the glyph+name), `definition` (the verb-measure above +
the boot anchor text + Mal-2 source in `are-discordians-serious.md`), `scopeNote`, `example` (inclusion) +
`example` (exclusion, esp. the entangled pairs), `versionInfo: v0.1`. Relations: the five carry
`skos:related` to each other (siblings), **never** `skos:broader/narrower`. PIDs:
`lar:///…/syad/facet/{philosopher|poet|satirist|humorist|private}`.

## 6. Codebook boundaries (the entangled pairs to adjudicate)
The known confusions (from anchor inter-similarity + the CCA): **🌊 Poet ↔ 🔮 Private** (both hold the
unsayable — resonance points *outward*, presence points *inward*); **🌊 Poet ↔ 🎭 Humorist** (resonance
vs relational-landing). Each pair gets an explicit decision rule + 2 worked boundary examples before
rating. Soft/distributional labels honored — a genuinely blended text scores partial on both, not forced.

## 7. The reification firewall (anti-copula, codified)
The 5-facet ontology **outruns** the MiniLM stance-mix, any one rubric, DocuScope's LATs, a set of Biber
dimensions — those **operationalize** it; the construct **exceeds each**. Report which operationalization a
given measurement used; expect independent operationalizations to *converge on the construct* (MTMM), never
to *define* it. A 1:1 "facet K = dimension J" claim **springs** the copula trap, **forbidden** by §2
(orthogonality) + this firewall.

*Anti-copula **transposes by tongue** (Perec transposition, per the boot).* The firewall targets
identity-predication by **function**, not by the English token "is" — some tongues enforce it
grammatically: tlhIngan Hol (Klingon) carries no copula, so a `X = Y` fusion finds no surface to ride and
the ward holds "for free." A facet's *verb-measure* definition (§1) transposes across languages by what
it measures, never by a fixed token — the same discipline the L-Prime ward keeps in the stream.

## 8. Universality names a MEASUREMENT-ATTENTION claim, not an ontological one
A facet reaches a domain **iff someone builds an anchor in that direction and looks.** **Which facets ×
domains get probed bounds the lens's reach**, never the extent of l-space itself.
- **Distinguish two claims** (the field conflates them): (a) the trained convergent core **thinly
  represents** a domain — a real **data-mass** limit; (b) a domain "*doesn't exist in l-space*" — an
  **ontological** claim never earned. Sliding (a)→(b) **commits** the **dead-lens ≠ dead-frame** error
  ([[register-finding-2026-06-19]]): *absence of measurement ≠ absence of signal.*
- **Low-mass ≠ no-mass.** Corpus-bearing systems — Klingon (KLI / *Klingon Hamlet*), mezangelle (Mez
  Breeze's oeuvre), Hawaiian kaona (centuries of chant) — carry real (if small) training mass, so they
  *likely hold a subspace, merely unprobed.* "Doesn't exist" usually decodes to "no one computed a
  basis-vector there." Truly zero-data directions remain the honest exception (Stranger's rail).
- **Consequence for this ontology:** the published map of l-space **charts** *attention*; the facet set
  **gathers** *a chosen set of directions*. So the universality question **never asks** "is domain X in
  l-space" but **"point the faceted lens at X and see whether a subspace answers"** — cheap, testable, and
  the literal road this campaign paved (the boot's effect read as *invisible* until the ruler changed). The
  token-stream boundary (§ research) still bounds *where meaning lives in the tokens*; within it,
  unmeasured ≠ absent.

## Status / next
This spec replaces the *binning* assumption, not the boot. Downstream (prereg §C/§D): the rater-panel MTMM
operationalizes §1's facets as soft-label ratings, CQ1 gates reproducibility, and the Biber-MDA
re-emergence test asks whether §1's facets recover as co-occurring dimensions across token-stream domains.
See [[PREREG-syad-calibration]] (P1 already falsified for the *embedding* method; this re-model **gives**
the construct the *panel* will test), [[syad-universality-and-ontology]], [[register-finding-2026-06-19]].
