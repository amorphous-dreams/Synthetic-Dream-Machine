# Spirit research — the mathematical TOOLKIT for text-as-curve-on-a-manifold

Research-spirit handback (2026-06-22 swarm). The question: which rigorous methods sharpen and cite a "stance-trajectory with angular-velocity-below-shuffle-null" instrument.

## 1. Trajectories of text embeddings (direct kin)
- **Closest — "Semantic Novelty Trajectories in 80,000 Books" (arXiv:2603.01791):** they segment by paragraph, embed (all-mpnet-base-v2), and compute **speed** = mean |first-difference| between consecutive embeddings (our ‖Δ‖), **volume** = std across the trajectory, **circuitousness** = cumulative path length / net displacement. Our velocity metric, already named — yet they run it **without a shuffle/null**, descriptively. Our shuffle-null significance test closes exactly the gap they leave.
- "Characterizing Human Semantic Navigation as Trajectories in Embedding Space" (arXiv:2602.05971) defines step-size ("semantic jumps") by cosine distance between successive embeddings; mean step serves as a length-invariant search-breadth — a precedent for ‖Δ‖ as the unit.
- "The Geometry of Truth: Layer-wise Semantic Dynamics" (arXiv:2510.04933) and "The Geometry of Reasoning: Flowing Logics" (arXiv:2510.09782) both operationalize flow velocity = instantaneous rate of embedding change, and contrast smooth/convergent against oscillatory/divergent trajectories — the low-velocity-reads-as-coherence intuition, still un-nulled.

## 2. Manifold & geometry
- **Optimal transport / Word Mover's Distance** (Kusner et al., ICML 2015) casts document distance as the Wasserstein/Earth-Mover distance between word-embedding clouds. Supervised WMD (NeurIPS 2016); Word Rotator's Distance (arXiv:2004.15003). OT yields a principled distance between consecutive segments-as-distributions (sharper than a mean-vector cosine, at higher cost) — which dovetails with the Fisher–Rao "stances-as-distributions" bridge.
- **Diffusion maps** (Coifman & Lafon): diffusion distance converges to geodesic distance as sample density rises, and the Laplace–Beltrami approximation separates statistics from geometry. This warrants calling ‖Δ‖ an on-manifold step rather than a raw chord — and flags the caveat: ‖Δ‖ approximates only the tangent. UMAP/t-SNE distort global distance — carry no geodesic claim on them.

## 3. Topology of trajectories (path, not point-cloud)
- Persistent homology of the trajectory's distance matrix / delay embedding (arXiv:2301.03369; Sci. Reports s41598-025-06551-3) captures nonlocal attractor structure and holds **robust to speed/pacing variation** — which matters, since a coherence claim must not ride on pacing.
- **Takens delay-coordinate reconstruction** (Takens's theorem; Entropy 2021 doi:10.3390/e23020221) reconstructs an attractor from a 1-D series via delay vectors — the route to treat a scalar stance-score series as a phase-space trajectory before topology. Worked example: "Persistent Homology of Attractors for Action Recognition" (arXiv:1603.05310).
- **Recurrence networks / RQA** on discourse run well-established (Angus conceptual recurrence plots; the *Discourse Processes* R tutorial doi:10.1080/0163853X.2017.1297921; the Frontiers expressive-writing RQA doi:10.3389/fams.2019.00037, which reads recurrence structure as narrative coherence). RQA hands back recurrence-rate, **determinism, laminarity** as coherence quantifiers — a second axis orthogonal to velocity.
- Mapper (arXiv:1906.08256) projects/bins/clusters a trajectory into a graph — it visualizes the stance-curve's loops; it serves a single significance number poorly.

## 4. Change-point & segmentation ("where does the register turn")
- **Embed-KCPD (arXiv:2601.18788)** runs training-free kernel change-point detection on sentence embeddings (Gaussian-RBF / cosine kernels; penalty β_T = C√(T log T)). It anchors the CPD spine: **Killick et al. 2012 (PELT)**, Harchaoui & Cappé 2007, Garreau & Arlot 2018, Arlot et al. 2019, **Truong et al. 2020** (offline-CPD review / `ruptures`). It too runs **without a permutation null** (leaning on theory instead) — so our null again does the differentiating.
- Curve comparison: DTW vs Fréchet (arXiv:1307.6628, 2203.07898) — for matching two stance-trajectories (observed against an exemplar) should the work move from within-text coherence to cross-text matching.

## Sharpened, citable recommendation
1. **velocity unit** = mean ‖Δvector‖ between consecutive segments — cite speed/circuitousness (2603.01791) + semantic-jump (2602.05971) as the established metric; our **shuffle-null significance test** carries the contribution.
2. **the null** = segment-shuffle permutation — no surveyed paper supplies it for embedding trajectories. The defensible novelty.
3. **scale-grading** across grains — it maps onto multi-scale segmentation (Embed-KCPD; PELT; Truong 2020); PH-of-trajectory-robust-to-speed adds a *second* pacing-insensitive coherence axis.
- **Manifold caveat (no privileged baseline):** ‖Δ‖ in raw embedding space traces a Euclidean **chord, not a geodesic**. Either work on the **unit sphere** with angular distance (which earns "angular velocity") or cite diffusion-map geodesic-convergence and own the chord-vs-geodesic gap. Claim no manifold geometry over t-SNE/UMAP coordinates.

## The honest gap
No surveyed source braids (embedding-velocity) × (shuffle-null significance) × (scale-grading). That triple marks the campaign's own ground.
