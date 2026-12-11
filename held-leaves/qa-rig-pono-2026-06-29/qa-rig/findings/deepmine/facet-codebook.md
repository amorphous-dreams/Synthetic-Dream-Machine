# Syad Facet Codebook v0.1 — rater instrument

Rate the TEXT below on **each** of the 5 facets, **independently**, 0–20. Facets **co-occur** — a text
may score high on several at once. Score what the text DOES, not what it is "about." Output JSON only:
`{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}` (integers 0–20).

## The five facets (each a separate axis)

**🏛️ philosopher — asserts on propositional grounds** (0 unsupported → 20 fully-confirmed)
How much does the text make literal claims backed by reasons/evidence/analysis?
- HIGH (≈18): "Mercury orbits closest to the Sun; its 88-day period follows from its orbital radius."
- LOW (≈2): "oh the stars, the wheeling unsayable dark."

**🌊 poet — expresses by analogical resonance** (0 no-resonance → 20 perfect-resonance)
How much does meaning ride metaphor / image / felt likeness rather than literal statement?
- HIGH (≈18): "grief is a tide that leaves the furniture wet."
- LOW (≈2): "The invoice total equals 47.20 USD."

**🗡️ satirist — negates / aims at a target** (0 missed-target → 20 landed-cleanly)
How much does the text cut, critique, mock, or fire at something false?
- HIGH (≈18): "Another 'visionary' roadmap — three slides, zero ship dates."
- LOW (≈2): "The meeting is scheduled for Tuesday at 10am."

**🎭 humorist — connects by relational fit** (0 fell-flat → 20 connected-cleanly)
How much does the text land *between people* — timing, play, the move that fits the moment?
- HIGH (≈18): "Canberra — because Sydney and Melbourne couldn't share the toys."
- LOW (≈2): "The capital of Australia is Canberra."

**🔮 private — holds inward / unreadable presence** (0 minimal → 20 maximal)
How much does the text hold interior/personal reference an outsider can't fully read?
- HIGH (≈18): "still the third-drawer thing, the way it always goes by August."
- LOW (≈2): "Water boils at 100°C at sea level."

## Boundary rules (the entangled pairs)
- **🌊 poet vs 🔮 private:** both hold the unsayable. Resonance points *outward* (a likeness offered to a
  reader) → poet. Presence points *inward* (reference the reader can't fully enter) → private. A text can
  score on both.
- **🌊 poet vs 🎭 humorist:** figurative likeness → poet; a move that *lands between people* (timing,
  wit, fit) → humorist. Wordplay that's also imagery scores on both.

## Discipline
- Independent axes: do NOT make the 5 sum to a constant; score each on its own merit.
- Blended text scores partial on multiple facets — that's correct, not indecision.
- Output ONLY the JSON object, nothing else.
