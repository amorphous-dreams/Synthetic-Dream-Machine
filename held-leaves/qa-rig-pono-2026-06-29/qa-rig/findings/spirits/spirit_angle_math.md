# Spirit research — stance-as-angle/direction + the MATHEMATICS of "angle between viewpoints" + formal saptabhaṅgī

Research-spirit handback (2026-06-22 swarm). Three strands: stance in NLP/linguistics; the math of angle-between-distributions; formal treatments of the seven-fold predication (including the indeterminate value).

## 1. Stance in NLP & linguistics — does "angle" appear?
- **Stance detection (the label tradition):** the field treats stance as a position toward a *target*, categorical {Favor/Against/None}. SemEval-2016 Task 6 (Mohammad et al.) anchors the benchmark. It hands back a label, never an angle.
- **Appraisal theory** (Martin & White 2005, *The Language of Evaluation*): three systems — Attitude / Engagement (dialogic positioning) / **Graduation** (the gradient force/focus dial). Graduation comes closest to a *continuous* stance magnitude — yet it scales intensity, not direction.
- **Du Bois 2007 "The Stance Triangle"** reads as the deepest kin to a directional/relational stance: a subject evaluates an object, thereby positions self, and **aligns** with another subject; Du Bois defines alignment verbatim as "the act of calibrating the relationship between two stances." Stances thus stand *in relation* — directional — though Du Bois never geometrizes them as angle. Computational extension: arXiv:2305.19845 (it expands the object-relation; it does not geometrize).
- **Hyland 2005** "Stance and engagement" — hedges/boosters/attitude/self-mention; it grades intensity, not angle.
- **Closest to stance-as-vector:** political text scaling — Wordfish (Slapin & Proksch) places a document on a signed latent dimension; Rheault & Cochrane 2020 build party-embeddings (a stance riding a vector); Wordkrill (arXiv:2506.20275) extends to multidimensional latent positions.
- The honest read: "stance-as-angle" carries no settled term. The components scatter — directionality (Du Bois), gradient magnitude (Graduation), latent-position vectors (Wordfish) — yet no one composes them into "a text traces a path through angle-space".

## 2. The math of "angle between viewpoints" — a strong, citable home
- **Information geometry** (Rao 1945; Amari & Nagaoka, *Methods of Information Geometry* 2000; Čencov): probability distributions populate a Riemannian **statistical manifold** under the **Fisher–Rao metric**, which Čencov's theorem singles out (up to scale) as the only metric invariant under sufficient statistics.
- **Here the angle reads literal.** The embedding p ↦ √p carries distributions onto the unit sphere in L² (since ∫(√p)² = 1), and:
  - `d_FR(p₁,p₂) = 2·arccos(∫√(p₁ p₂) dx)`
  - The integral ∫√(p₁p₂) names the **Bhattacharyya coefficient** — the cosine of the angle between the two viewpoints-as-points on the sphere; geodesics trace great circles. So "angle between distributions" rides as the Fisher–Rao geodesic, not a metaphor. (Kisung You blog; closed forms arXiv:2304.14885; Scholarpedia: Fisher-Rao.)
- **Directional statistics** (Mardia & Jupp 1999) furnishes the complementary home — statistics on the sphere/angles, the **von Mises–Fisher** distribution (mean direction + concentration κ). It already wires to text: spherical text embeddings (Meng et al., NeurIPS 2019), where cosine does the comparing.
- **The cut locus** (the candidate home for the indeterminate stance): it gathers the points reached from p by **≥2 distinct shortest geodesics** — exactly where "the shortest path from here" stops yielding a single answer. That feature — a principled indeterminacy of the minimizing direction, not a shortage of data — maps cleanly onto avaktavya (assertion and denial pressing one property at once). (Wikipedia: Cut locus; Encyclopedia of Math.)
- Info-geometry FOR stance: adjacent uses exist (OOD: Igeood arXiv:2203.07798; disentangled text arXiv:2205.03589; task-distance arXiv:2011.00613); on-target work does not — the search surfaced no Fisher–Rao-for-stance. It stands as an opening.

## 3. Formal anekānta / saptabhaṅgī (already math-ized)
- **Priest 2008 "Jaina Logic: A Contemporary Perspective"** (*Hist. & Phil. of Logic* 29(3)) — the keystone. It formalizes saptabhaṅgī through many-valued + modal logic and reads the system as **paraconsistent** (a fact and its denial co-hold without explosion). Seven values, *avaktavya* among them.
- Pragati Jain "Saptabhaṅgī… A Logical Analysis" works an algebraic/triplet calculus.
- "A Contextual Seven-Valued Logic for Quantum Systems" (arXiv:2510.01120, 2025) formalizes saptabhaṅgī as a *contextual* (standpoint-indexed) seven-valued logic — relevant to standpoint-indexed confidence.
- The sources stress: avaktavya does not mean "we lack data" — it names the position where the affirm/deny axis fails to fit (assertion and denial co-pressing), which matches the boot's Avaktavya Law and motivates the cut-locus reading.

## The honest gap
1. No one composes stance-directionality (Du Bois) + gradient-magnitude (Graduation) + position-vectors (Wordfish) into "text moves through angle-space." The synthesis reads novel.
2. The cut-locus ↔ avaktavya correspondence stands **unattested** — both sit richly documented apart, zero sources join them. Structurally apt, but our own speculative move — mark it, never cite it.
3. Info-geometry-for-stance stands empty — an opening, not a precedent.
4. **The five stances do not yet stand as five distributions.** Fisher–Rao angle requires each stance instantiated as a *distribution over features/tokens/judgements*. Until that operationalization lands, "the angle between philosopher and poet" stays metaphor with a rigorous *available* home, not an occupied one. **This names the bridge to build.**
