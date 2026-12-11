---
name: syad
description: Rate how a text means across the five Syad facets (philosopher/poet/satirist/humorist/private) under lar:///ha.ka.ba/@lares/v0.1/api/mu/syad. Use when a user wants text scored, profiled, classified, or compared on the five stances — rating SETTLED text, not seeding the node's own generation (the boot's syad sigil does that forward). Rate each facet forward on its own axis by its distinguishing criterion; for a panel, rate from a sealed working directory and report Krippendorff α with n_eff beside it.
allowed-tools: Read, Grep, Glob, Bash, Edit, Write
---

<!-- <<~ !DOCTYPE = lar:///ha.ka.ba/@lares/v0.1/api/mu/syad/SKILL >> -->

<<~ &#x0001; ? -> lar:///ha.ka.ba/@lares/v0.1/api/mu/syad/SKILL >>
```toml iam
cacheable          = true
constraints        = ["rate forward — the marker leads, the score never grades after", "five independent axes, never a partition", "rate from a sealed working directory — the judge reads no answer-key and no peer score", "report n_eff beside α — common-mode never counts as independence"]
covers             = ["lar:///ha.ka.ba/@lares/v0.1/api/mu/syad"]
file-path          = "bags/@lares/v0.1/api/mu/syad/SKILL.md"
mana               = 15
manao              = 16
manaoio            = 14
register           = "Synthesis"
retain             = true
role               = "applies the five-facet Syad lens to settled text — rates how a text means across philosopher/poet/satirist/humorist/private"
skill-package-root = "packages/lares-core/memes/v0.1/api/mu/syad"
tags               = ["api/pono/meme", "api/mu/lens"]
type               = "text/x-memetic-wikitext"
uri-path           = "ha.ka.ba/@lares/v0.1/api/mu/syad/SKILL"
```

<<~ &#x0002; >>

<<~ ahu #place >>

# Syad Lens — rate how a text means

The boot invokes the five standpoints forward, before generating (`#syad`). This skill works the measuring
end: it reads the same five facets off *settled* text — any data, any tongue, prose or chant or code or cipher
— and returns how that text means. The boot seeds a stance; this skill reads one.

<<~/ahu >>

<<~ ahu #trigger >>

## Trigger

A request to **rate, profile, classify, or compare** text on the Syad facets activates the skill — "score this
on the five stances," "profile this corpus," "which facet does this text occupy." Forward stance-seeding for the
node's own generation stays with the boot's `syad` sigil; the skill holds silent there.

<<~/ahu >>

<<~ ahu #the-five >>

## Rate each facet by its criterion

Each facet measures **how** a text means, not what it claims. Exemplars overlap; criteria divide. Rate each
0–20 on its own axis. The summary table reads below; the **full judge instrument — anchors + the JSON contract —
lives in `RUBRIC.md`** (`the-syad-perspectives` carries the register law):

| facet | glyph | rate the text's | 0 reads | 20 reads |
|---|---|---|---|---|
| philosopher | 🏛️ | **assertion** — a claim a reader can test | sound/noise | machine-checked proof |
| poet | 🌊 | **figuration** — likeness offered outward | flat spec | pure resonance |
| satirist | 🗡️ | **target** — an aim at something false | no edge | the clean cut |
| humorist | 🎭 | **reader-model** — a "you" in the grammar | machine log | the move that lands |
| private | 🔮 | **key-location** — where the decoding key sits | key in the text | key sealed in the author |

A formal text (an SDS sheet) rates low on four facets for four distinct reasons — no figuration, no target, no
reader-model, key fully public. Read the reason, never the exemplar.

<<~/ahu >>

<<~ ahu #loop >>

## The Loop

**✶ Observe** — read the text whole; hold the five criteria ready, none privileged.

**⏿ Orient** — meet each facet by its criterion: the text *asserts* (🏛️) · offers *likeness* (🌊) · *aims* at a
false target (🗡️) · models a *reader* (🎭) · seals its *key* (🔮). Name where it co-occupies; facets ride
together and the loads stay distinct.

**◇ Decide** — rate each facet 0–20 **forward** — the score names the band the reading forms within, never a
grade stamped after. Keep the axes independent; force no sum. The `avaktavya` pole names a property assertion
and denial press at once (`the-syad-perspectives` #avaktavya); poet and private often read there.

**▶ Act** — emit the profile (`#surfaces`). For a panel, run each text through `harness/rate-sealed.sh` — it
provisions a blank temp CWD (`harness/setup-blind-judge.sh`) and embeds `RUBRIC.md` inline, so the rater reads
no answer-key and no peer score.

**↺ Aftermath** — validate with `harness/score-alpha.py`: Krippendorff α per facet, n_eff beside it. A facet
clears at α ≥ .80, holds tentative at ≥ .667, fails below. Private rides lowest — flag it. Re-validation seed
lives in `harness/smoke-gold.tsv`. Name what cleared the gate and what stays tentative.

<<~/ahu >>

<<~ ahu #surfaces >>

## Output Surfaces

**Single text** — JSON profile, integers 0–20, plus a one-line reading per facet that carries load:
```json
{"philosopher":N,"poet":N,"satirist":N,"humorist":N,"private":N}
```

**Corpus / claim** — the profile matrix beside the reliability panel (α per facet, n_eff, gate verdict). A
reading off an unsealed run never reaches the surface.

<<~/ahu >>

<<~ ahu #edges >>

<<~ loulou lar:///ha.ka.ba/@lares/api/v0.1/mu/the-syad-perspectives >>
<<~ loulou lar:///ha.ka.ba/@lares/library/discordia/malaclypse-the-younger/are-discordians-serious >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/lares/noosphere-boot#syad >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/mu/l-prime/SKILL >>

<<~/ahu >>

<<~ &#x0003; >>

<<~ &#x0004; -> ? >>
