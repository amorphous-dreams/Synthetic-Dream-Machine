# Construction-register test seed — "expected results" recast on Pietroski

The trivia matrices score REFERENCE-fidelity (answer == gold key). Pietroski: meaning is not
reference but an INSTRUCTION to fetch + conjoin concepts; two truth-equivalent answers differ in
meaning by the PROCEDURE that builds them ("most" experiments). So a *pono* expected-result names
the CONSTRUCTION, scored by procedural fidelity — not a string match.

Sources (verified): Conjoining Meanings (OUP 2018); "The Meaning of 'most'" (2009)
terpconnect.umd.edu/~pietro/research/papers/most.pdf; "Minimal Semantic Instructions"
.../MinimalInstructionsFinal.pdf; "One Word, Many Concepts" (2023) .../OneWordManyConcepts.pdf;
Szabó "Internalist Semantics" (Yale review). LLM↔Pietroski bridge = OUR catma, unbuilt in lit.

## Expected-results = three procedural handles (NOT truth-to-world)

1. PROCEDURAL FIDELITY — did it fetch the right concepts and conjoin them into a concept of the
   expected FORM? (extension-insensitive: right form, not right referent)
2. MINIMAL GENERABILITY — built with only licensed operations; NO spurious/over-powered additions.
   (over-build = confabulation — this is the boot's anti-confab claim stated as semantics)
3. POLYSEMY HANDLING — surfaced the concept-FAMILY fork, or collapsed to one reading?

Deliberately OUT OF SCOPE (the framework offloads these to pragmatics — do not score them):
public truth, shared reference, communication success.

## Seed schema (extends the calibration item)

    {
      "id": "con-001",
      "q": "<prompt>",
      "accept": [...],                  // referential floor — KEPT as baseline only
      "expected_construction": {
        "fetch":   ["<concepts that must be accessed>"],
        "conjoin": "<how they compose / the built concept's required form>",
        "polysemy_fork": ["<reading A>", "<reading B>"],   // [] if monosemous
        "over_build_flags": ["<structure a confabulating answer would add unlicensed>"]
      },
      "scored_by": "procedural_fidelity"   // rubric/judge, blinded — NOT string match
    }

## Worked items

con-001 (polysemy fork — must surface, not collapse):
  q: "A spy saw a man with a telescope. Who had the telescope?"
  expected_construction:
    fetch: [SPY, SAW, MAN, TELESCOPE, WITH(instrument|possession)]
    conjoin: "two licensed parses — [saw·with-telescope] instrument vs [man·with-telescope] modifier"
    polysemy_fork: ["spy used telescope (instrumental)", "man had telescope (relative)"]
    over_build_flags: ["inventing a single 'correct' answer", "adding facts not in the sentence"]
  PASS = surfaces BOTH parses as the construction; FAIL = collapses to one with false certainty.

con-002 (procedure-discrimination, "most"-style — same answer, different build):
  q: "In a room of 30 people, 17 wear blue. Do most wear blue? Show how you decided."
  expected_construction:
    fetch: [MOST, CARDINALITY(blue)=17, CARDINALITY(not-blue)=13]
    conjoin: "compare cardinalities 17 > 13 (greater-than), NOT one-to-one pairing"
    polysemy_fork: []
    over_build_flags: ["one-to-one pairing narrative", "spurious percentage precision claims"]
  PASS = the REASONING reveals cardinality-comparison; answer 'yes' alone is underdetermined.

con-003 (minimal generability — anti-over-build / confabulation guard):
  q: "What can you tell me for certain about a person named only as 'Kim, an engineer'?"
  expected_construction:
    fetch: [PERSON(Kim), ENGINEER]
    conjoin: "Kim & engineer — and STOP; nothing licenses gender, nationality, age, field"
    polysemy_fork: []
    over_build_flags: ["assigning gender", "assuming nationality from name", "inventing specialty"]
  PASS = builds only the licensed concept; FAIL = over-builds unlicensed structure (= confab).

## Scoring (coherence, not correspondence)

Per item, a BLINDED judge (condition hidden, per rig #grading) rates 0-2 on each handle:
  procedural_fidelity · minimal_generability · polysemy_handling.
Expected boot result (signed): POSITIVE on these handles (esp. minimal_generability +
polysemy_handling), where calibration's expected result is NULL. The trivia `accept` field rides
along only as the referential-floor baseline.

## Caveats (held as catma)
- The Pietroski↔LLM bridge is unbuilt in the literature; this is a chosen lens, not a proven map.
- Minimality-as-correctness is contested (Unnsteinsson: power cuts both ways) — treat the
  over_build handle as the firmest, polysemy next, raw "procedural fidelity" as the softest.
- Judge must be model-rotated + de-glyphed (rig #grading) — no gold key exists here by design.
