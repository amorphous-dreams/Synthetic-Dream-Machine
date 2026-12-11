# Syad Facet Rubric — PONO (canon only)

Rate the TEXT below on **each** of the 5 facets, **independently**, 0–20. The facets **co-occur** — a
text may score high on several at once. Score what the text DOES on each standpoint. Each stance measures
within its OWN standpoint — do NOT flatten the five into one spectrum, and do NOT make them sum to a
constant. Output JSON only: `{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}` (integers 0–20).

## The source — Malaclypse the Younger (verbatim)
"...in authoring Discordian material, some things I write I mean to be taken seriously, literally, as you
would if you were reading any philosopher; other things I mean to be taken seriously, but analogously, as
if you were reading any poet; other things I mean to be taken facetiously, as if you were reading any
critic-satirist; still other things I mean to be taken humorously, as if you were reading any humorist; and
a few things I don't expect to be taken at all, for they were put there for my own private amusement and
their references are too obscure to be expected to be understood."

"...if you can understand what it is that the philosopher is stating, and what it is that the poet is
expressing, and what it is that the satirist is criticizing, and why it is that the humorist is humorizing,
and how it could be that such an author might then have the audacity to include private references that can
only confuse his readers..."

## The measures — canon register table (score each 0–20)
| facet | register measures | 0 reads as | 20 reads as |
|---|---|---|---|
| 🏛️ Philosopher | propositional support | unsupported | fully confirmed |
| 🌊 Poet | analogical resonance / correspondence | no resonance | perfect resonance |
| 🗡️ Satirist | targeting / intent | missed target | landed cleanly |
| 🎭 Humorist | relational fit | fell flat | connected cleanly |
| 🔮 Private | presence / inward access | minimal presence | maximal presence |

Standpoint declares the measure; the register reads within the active standpoint, never as universal
truth-weight. Output ONLY the JSON object, no prose.
