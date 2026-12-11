# Syad Facet Codebook v0.2 — rater instrument (v0.1 + Mal-2 source)

Rate the TEXT below on **each** of the 5 facets, **independently**, 0–20. Facets **co-occur** — a text
may score high on several at once. Score what the text DOES, not what it is "about." Output JSON only:
`{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}` (integers 0–20).

## The source — Malaclypse the Younger (verbatim; the five reading-positions these facets name)
Via Pope Tree (listen to the Trees):

A PERSONAL NOTE FROM MAL 2 — ARE DISCORDIANS "SERIOUS"?

As one of the founders and authors of the Discordian Society, I am frequently met with the following
comment: "You don't really believe all this stuff, it's too silly to be serious. Sure, some of the satire
is serious, and parts of the underlying philosophy are sound, and you've done a great deal of work on it;
but you can't believe what you say you do—do you?"

This question cannot be answered "yes" or "no"—only that the question itself is inappropriate.

You see, in authoring Discordian material, some things I write I mean to be taken seriously, literally, as
you would if you were reading any philosopher; other things I mean to be taken seriously, but analogously,
as if you were reading any poet; other things I mean to be taken facetiously, as if you were reading any
critic-satirist; still other things I mean to be taken humorously, as if you were reading any humorist; and
a few things I don't expect to be taken at all, for they were put there for my own private amusement and
their references are too obscure to be expected to be understood.

But all this is really secondary, for if you can understand what it is that the philosopher is stating, and
what it is that the poet is expressing, and what it is that the satirist is criticizing, and why it is that
the humorist is humorizing, and how it could be that such an author might then have the audacity to include
private references that can only confuse his readers—in short, if you can understand Discordianism—then you
can see that Discordianism absolutely destroys the distinction between "being serious" and "not being serious."

Ask me if I believe in "Eris", ask me if I believe in "truth", or in "reality", or in "myself" or... hell,
ask me if I believe at all. If you were to receive any answer whatsoever; it would be the same answer to each.

Malaclypse (The Younger), K.C. — September 24, 1964 — Bureaucracy 48, YOLD 3130 — Fullerton, Calif.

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
