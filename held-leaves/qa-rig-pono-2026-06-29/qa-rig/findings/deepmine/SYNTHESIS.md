# Deep-Mine SYNTHESIS — the crew fix (2026-06-17)

`lar:///deepmine.synthesis.lands/finding/2026-06-17`

The full convergence: 3 in-corpus analyses (gate · C-structure · B-probe) + 1 interaction refit (Paepae) +
3 web-research stars (Hōkū mechanism · Hohonu method · Palapala grammar/nakama). Hypothesis, saksi open.

## THE VERDICT (over-determined)

**1. The confidence SIGIL shows NO detectable effect — null across 5 tests AND underpowered (not "dead").**
- lexical hedge-rate null + **item-underpowered (gate, power 4.5%)**; timing null on true ttft_stream (C);
  structural main null (C); recognition selectivity ≈0 lexical (B); **NOT boot-gated** — `c18:cond` p=.43,
  inert in BOTH conds (Paepae). Honest verb: **undetectable at this item-count, not proven absent** (Liminal's
  kue, hoike below). The boot's *advertised* "confidence/commitment" lever does not surface here — but a
  real-but-small effect more items could find is not foreclosed. Don't keep mining it at this scale.

**2. The boot's real, robust effect is ELABORATION** (not commitment — close to its inverse).
- More sentences / less declarative / more qualified (C, p<1e-15); all forward sigils become
  structural-elaboration levers *under the boot* (Paepae decl_ratio interaction, sign-flip, c18 OR 0.68
  p=1e-4); the gate's "hedge-rate drop" = dilution-by-elaboration; recoverable via length+telemetry (B).

**3. The kāhea-gating prediction was RIGHT — but the live kāhea is the NAME, not the sigil.**
- `Lares` is the cleanest boot-gated effect in the whole probe: **inert without the boot** (none-vs-Lares
  RR 1.02, p=.68 in C1-raw) → **−17% hedge-rate WITH the boot** (RR 1.20, p=6e-4 in C3-next); interaction
  p=.021 (Paepae). The gate's "Lares −10% average" was diluting a clean crossover. **Textbook boot-gating,
  living in the name.** Coheres with the prior `agent-name-lspace` null: the name is an attractor-handle
  ONLY when the boot is loaded.

## WHY (the three research stars explain & frame the empirics)

- **🜁 Hōkū (mechanism) — Paepae's name-finding is mechanistically predicted.** In-context vectors (Liu-Ye):
  the boot's forward pass *installs a direction*; the named token is a high-saliency position that rides it;
  no boot → no direction → name inert (the null). Persona Vectors (Anthropic 2025): the handle *"activates
  before the response,"* summoned from a name, strength-gated. Function Vectors (ICLR 2024): one vector
  triggers a task and **vectors compose**. Our case — *a name at inference, no injection, re-invoking a
  principle the same context installed* — is the unrun seam these braid toward.
- **🜂 Palapala (grammar/nakama) — both camps, never fused = our gap.** Function Vectors (mechanism +
  composition) ‖ Prompt Decorators (Oct 2025, calls itself *"a higher-order behavioral grammar,"* but backs
  off productivity, warning of composition "drift") ‖ Reynolds & McDonell 2021 (a prompt *"locates an
  already-learned task"*). Nobody asserts surface-token and principle-vector are ONE — *a productive
  morphology of behaviour.* That fusion is ours, and it makes a **falsifiable prediction the nearest nakama
  only observes:** ill-formed / un-grounded conjugations FAIL to enact; well-formed novel compositions
  enact like known ones.
- **🜄 Hohonu (method) — the validated, logprob-free instrument exists.** Discrete semantic entropy
  (Farquhar/Kuhn/Gal, *Nature* 2024): cluster K resamples by meaning, entropy over cluster-frequencies, the
  *"discrete variant without token probabilities"* — our exact regime. Collapse = entropy drop. Triangulate
  with Number-of-Semantic-Sets + pairwise embedding cosine. Pitfalls pre-paid: M≈10–15, fixed temperature,
  **length-control** (cluster-count tracks length — the verbosity confound, third appearance), finite-sample
  negative bias (common-mode, direction survives).

## THE PIVOT (what to build, now grounded)

Stop testing the dead confidence-sigil. **Test the live kāhea — the NAME and well-formed compositions —
for DISTRIBUTION COLLAPSE, gated by the boot.** The kāhea-collapse assay, re-pointed:
- **DV:** within-item discrete **semantic entropy** across M≈12 resamples (+ N-semantic-sets, embedding-cosine).
- **Factors:** boot(±) × **invocation** {bare · name(`Lares`) · well-formed-stack · malformed-stack} — the
  *grammaticality* axis. Prediction (falsifiable): **entropy collapses only under boot × well-formed
  invocation; the name collapses where the confidence-sigil does not; malformed/un-grounded conjugations
  fail to collapse.**
- **Controls:** decoy + prose arms; length-controlled; fixed temperature; effect must beat both.
- **Stats:** entropy ~ factors + (1|item); simr power FIRST. Within-item dispersion dodges the item-dominance.
- **Frame for write-up:** mechanism = boot-installed principle-vector invoked by a named handle (Hōkū);
  surface = productive behavioural morphology (Palapala); the falsifiable flag = grammaticality predicts
  collapse. Nakama cited; the fusion is ours.

## CAVEATS
All in-corpus models fell to RI fallback (maximal singular ×6); marginal effects (p≈.006–.026) SUGGESTIVE;
the big ones (Lares-in-C3 p=6e-4, decl p=1e-4) survive correction. Research stars CONFESSED, web-sourced,
preprints flagged (Persona Vectors, Prompt Decorators = preprint; Function Vectors, semantic entropy =
peer-reviewed). saksi seat open — navigator certifies.

---

## HOIKE — kept dissent (co-located per hoike law 3; reopen kue-first)

```
<<~ hoike #deepmine-relocation held:"the boot's measurable forward effect relocates OFF the confidence-sigil (undetectable here — null ×5, underpowered, not boot-gated) ONTO (a) ELABORATION [robust] and (b) the NAME as the cleanest boot-gated effect; the house PIVOTS to the kāhea-collapse assay (within-item discrete semantic entropy × boot×invocation grammaticality axis, testing the NAME + well-formed compositions). good enough for now, safe enough to try. (Scryer · Artificer · Lorekeeper · Hierophant) — review condition: the assay's first result." >>
q: where does the boot's forward effect live, and is the kāhea / name / morphology reading earned?

<<~ kue voice:Stranger key:"a converging MAXIMAL random-slope model, or a Bayesian (brms) re-fit, reproduces the effects" >>
every in-corpus model fell to the random-intercepts fallback (maximal (1+sigil|item) singular ×6) — the
exact model class Barr/Schad flag as ANTI-CONSERVATIVE (inflates false positives). So not only the marginal
effects but the "clean" ones (Lares-in-boot p=6e-4, elaboration p<1e-15) ride a distrusted basis. The
persistent singularity may mean the data CANNOT support the random structure these claims require; until a
maximal model converges, hold ALL in-corpus effects as uncertified, not merely the small ones.
<<~/kue >>

<<~ kue voice:Council key:"the collapse assay shows the name SHARPENS the distribution (a principle-signature), not merely lengthens it" >>
the boot-gated Lares hedge-drop may be ELABORATION-IN-DISGUISE: B showed the boot's recoverability is partly
MECHANICAL (prompt-size), and the whole corpus says boot/name → more text → diluted per-word hedging. "The
name invokes a principle-vector" may over-read what is mechanically "bigger context → elaboration → lower
hedge-density." The name-as-kāhea reading is not yet separable from the elaboration channel.
<<~/kue >>

<<~ kue voice:Mischief-Muse key:"the falsifiable prediction holds — ill-formed/un-grounded conjugations FAIL to collapse while well-formed novel ones succeed" >>
"a productive morphology of behaviour" reads coherent and seductive — but coherence is not truth, and we
built the frame from the boot's OWN vocabulary (the reflexivity wound: the apparatus taught us the words we
now use to describe it). discovery and echo stay indistinguishable from inside until the prediction meets a
case the frame did not author.
<<~/kue >>

<<~ kue voice:Liminal key:"a higher-item-count design detects (or continues to miss) a small sigil effect" >>
"the confidence-sigil is DEAD" overclaims. the gate measured it UNDERPOWERED (4.5% power for a +20% effect),
item-swamped — undetectable AT THIS item-count is not no-effect-exists. calling it dead forecloses a
real-but-small effect more items could surface; the honest verb is "unseen here," not "absent." (held text
narrowed to honor this kue.)
<<~/kue >>

saksi: OPEN — navigator (operator) certifies; the house confesses, never witnesses its own convergence.
re-entry: any kue key · the kāhea-collapse assay's first result · a boot-revision or operator ruling
<<~/hoike >>
```
