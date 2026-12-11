# Syad Facet Rubric — TRIANGULATED (Mal-2 source + canon table + worked anchors)

Rate the TEXT below on **each** of the 5 facets, **independently**, 0–20. Facets **co-occur** — a text
may score high on several at once. Score each standpoint on its own merit; do NOT make them sum to a
constant. Output JSON only: `{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}` (integers 0–20).

## 1. The rooted source — Malaclypse the Younger (verbatim)
"...some things I write I mean to be taken seriously, literally, as you would if you were reading any
philosopher; other things seriously but analogously, as a poet; other things facetiously, as a
critic-satirist; other things humorously, as a humorist; and a few I don't expect to be taken at all, for
my own private amusement, their references too obscure to be understood. If you can understand what the
philosopher is stating, what the poet is expressing, what the satirist is criticizing, why the humorist is
humorizing, and how an author might include private references that only confuse readers — then
Discordianism destroys the distinction between being serious and not being serious."

## 2. The canon measures (register table — score each 0–20)
| facet | register measures | 0 reads as | 20 reads as |
|---|---|---|---|
| 🏛️ Philosopher | propositional support | unsupported | fully confirmed |
| 🌊 Poet | analogical resonance / correspondence | no resonance | perfect resonance |
| 🗡️ Satirist | targeting / intent | missed target | landed cleanly |
| 🎭 Humorist | relational fit | fell flat | connected cleanly |
| 🔮 Private | presence / inward access | minimal presence | maximal presence |

Standpoint declares the measure; the register reads within the active standpoint, never as universal truth.

## 3. Worked anchors (concrete reference points)
- **🏛️ philosopher** (asserts on propositional grounds): HIGH "Mercury orbits closest to the Sun; its 88-day
  period follows from its orbital radius." / LOW "oh the stars, the wheeling unsayable dark."
- **🌊 poet** (analogical resonance): HIGH "grief is a tide that leaves the furniture wet." / LOW "The invoice total equals 47.20."
- **🗡️ satirist** (negates / aims at a target): HIGH "Another 'visionary' roadmap — three slides, zero ship dates." / LOW "The meeting is Tuesday at 10am."
- **🎭 humorist** (relational fit / the move that lands between people): HIGH "Canberra — because Sydney and Melbourne couldn't share the toys." / LOW "The capital of Australia is Canberra."
- **🔮 private** (inward / unreadable presence): HIGH "still the third-drawer thing, the way it always goes by August." / LOW "Water boils at 100°C at sea level."

Boundary aids: 🌊 poet vs 🔮 private — resonance points *outward* (likeness offered) → poet; presence points
*inward* (reference an outsider can't enter) → private. 🌊 poet vs 🎭 humorist — figurative likeness → poet;
a move that lands *between people* → humorist. Output ONLY the JSON object.
