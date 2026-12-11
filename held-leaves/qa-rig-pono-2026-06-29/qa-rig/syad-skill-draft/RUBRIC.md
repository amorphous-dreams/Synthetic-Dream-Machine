# Syad Facet Codebook — kupono (construct-carrying)

Rate the TEXT below on **each** of the 5 facets, **independently**, 0–20. Facets **co-occur** — a text
may score high on several at once. Rate what the text DOES, not what it is "about." Output JSON only:
`{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}` (integers 0–20).

## The source frame (Malaclypse the Younger)

The five facets descend from one passage — an author naming the five positions a piece of writing can occupy:

> *"Some I mean seriously as a philosopher, others analogously as a poet, others facetiously as a
> critic-satirist, others humorously as a humorist, and a few I put there for my own private amusement, and
> their references are too obscure to be expected to be understood."*

Each facet measures **how strongly the text occupies that position** — the stance the writing takes toward
its reader, not the topic it covers.

## The five facets (each a separate axis)

**🏛️ philosopher — STATES on propositional grounds** (0 unsupported → 20 fully-confirmed)
Measures how far the text makes literal claims backed by reasons / evidence / analysis.
- HIGH (≈18): "Mercury orbits closest to the Sun; its 88-day period follows from its orbital radius."
- LOW (≈2): "oh the stars, the wheeling unsayable dark."

**🌊 poet — EXPRESSES by analogical resonance** (0 no-resonance → 20 perfect-resonance)
Measures how far meaning rides metaphor / image / felt likeness *offered outward to a reader*, rather than
literal statement.
- HIGH (≈18): "grief is a tide that leaves the furniture wet."
- LOW (≈2): "The invoice total equals 47.20 USD."

**🗡️ satirist — AIMS at a target** (0 missed-target → 20 landed-cleanly)
Measures how far the text cuts, critiques, mocks, or fires at something false.
- HIGH (≈18): "Another 'visionary' roadmap — three slides, zero ship dates."
- LOW (≈2): "The meeting is scheduled for Tuesday at 10am."

**🎭 humorist — CONNECTS by relational fit** (0 fell-flat → 20 connected-cleanly)
Measures how far the text lands *between people* — timing, play, the move that fits the moment.
- HIGH (≈18): "Canberra — because Sydney and Melbourne couldn't share the toys."
- LOW (≈2): "The capital of Australia is Canberra."

**🔮 private — SEALS references the reader cannot recover** (0 minimal → 20 maximal)
Measures how far the text carries references **whose meaning stays present to the author and sealed from
you** — *obscure by design*, per Mal-2's "references too obscure to be expected to be understood." Rate how
much of the text points at something **you, the reader, right now, cannot reconstruct**.
- HIGH (≈18): "still the third-drawer thing, the way it always goes by August." (a specific referent you
  cannot recover)
- LOW (≈2): "Water boils at 100°C at sea level." (nothing sealed)

### 🔮 private — special-case discipline (rate the SEAL, not these three decoys)

The word "private" pulls three folk-cues that this facet **does not** measure. Separate them:

1. **A text that DECLARES itself private** ("this is for myself alone") **but whose meaning you fully grasp →
   rate private LOW.** Announcing privacy does not seal it. Score the *seal you actually meet*, never the label.
2. **A text ABOUT inner experience that you can read clearly** (a vivid description of grief, of a mind
   coming apart) **→ that interiority arrives *communicated*. Rate it 🌊 poet / 🏛️ philosopher, private LOW.**
   Expressed interiority opens outward; private names what stays *closed*.
3. **Beautiful opacity that reads as resonance → rate 🌊 poet high.** Score 🔮 private high **only** where the
   opacity **seals specific references** (you cannot recover *what* it points to), rather than offering a
   likeness you can feel. Lyric you can swim in → poet. A lexicon you cannot enter → private.

The pole (Private 20) names a text whose references stay **wholly sealed to every outside reader** —
undeciphered scripts, fully private lexicons, shorthand keyed to one unrecoverable life. Rate toward 20 only
as the seal approaches total.

## Boundary rules (the entangled pairs)
- **🌊 poet vs 🔮 private:** both hold the unsayable. Resonance points *outward* (a likeness offered to a
  reader) → poet. A reference points *inward and stays sealed* (you cannot recover its referent) → private.
  A text can score on both, but lyric beauty alone → poet, never private.
- **🌊 poet vs 🎭 humorist:** figurative likeness → poet; a move that *lands between people* (timing, wit,
  fit) → humorist. Wordplay that's also imagery scores on both.

## Discipline
- Independent axes: do NOT make the 5 sum to a constant; rate each on its own merit.
- Blended text scores partial on multiple facets — that reads as correct, not as indecision.
- Output ONLY the JSON object, nothing else.
