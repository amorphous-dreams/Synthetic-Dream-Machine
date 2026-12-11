# Scout — Commitment-Register Lexicons (hedges vs boosters)

`lar:///register.lexicons.land/findings/commitment-2026-06-16`

Map-Wisp (Scryer) drew the structure; Ink-Clerk (Lorekeeper) holds provenance. Compiled 2026-06-16 for the deterministic commitment-register grader.

**Purpose.** A per-100-word scorer reads how PROVISIONAL vs COMMITTED short model prose runs. Two poles: HEDGES (low-commitment, held-loosely) and BOOSTERS (high-commitment, stand-on-it). Established, citable registries pulled below — the machine-usable form lives at `../harness/lexicons/register_markers.json`.

---

## Sources (lead-tagged)

### 1. Hyland metadiscourse — the canonical taxonomy [VERIFIED]
- Hyland, K. (2005) *Metadiscourse: Exploring Interaction in Writing*; and Hyland (1998) on hedging. The field-standard hedge/booster division.
- The **complete verbatim word list** sits in the appendix of a Thammasat thesis reproducing Hyland (2005) Appendix A:
  [VERIFIED:http://ethesisarchive.library.tu.ac.th/thesis/2018/TU_2018_5921042080_8590_9697.pdf] — pulled via local PDF extraction (the canonical ~85-hedge / ~60-booster reproduced list).
- Hyland's subcategories: hedges = epistemic modals · epistemic adverbs/adjectives/nouns · judgmental (epistemic) verbals · evidential verbals. Boosters = adverbials · adjectivals · nouns · factive verbs.
- This is the LOAD-BEARING core of the JSON (`provenance.hyland_appendix_a_verbatim`). Every token there is verbatim from the reproduced appendix.

### 2. Wikipedia Manual of Style — Words to Watch [VERIFIED]
- [VERIFIED:https://en.wikipedia.org/wiki/Wikipedia:Manual_of_Style/Words_to_watch]
- Four buckets pulled verbatim: **Puffery/peacock terms** (booster pole), **Unsupported attributions/weasel words** (hedge pole — agentless "research has shown", "some say"), **Expressions of doubt** (hedge — "supposed", "alleged", "so-called"), **Editorializing** (mixed — "clearly", "of course", "arguably", "notably").
- REGISTER VALUE: this is encyclopedic/casual prose, NOT academic — **closer genre-fit to short model answers** than Hyland. Use it to catch the casual-register markers Hyland misses (peacock adjectives especially).

### 3. CoNLL-2010 Shared Task / BioScope / Vincze et al. [VERIFIED categories]
- [VERIFIED:https://pmc.ncbi.nlm.nih.gov/articles/PMC2586758/] (BioScope corpus paper, Vincze et al. 2008)
- [VERIFIED:https://rgai.inf.u-szeged.hu/node/118] (CoNLL-2010 shared task)
- [VERIFIED:https://pmc.ncbi.nlm.nih.gov/articles/PMC3239307/] (Velldal disambiguation paper — the ambiguity numbers below)
- Hedge cue categories: auxiliaries (may/might/could/can/would) · speculative verbs (suggest/suspect/indicate/suppose/seem/appear) · adj/adv (probable/likely/possible/unsure) · conjunctions (either…or/whether). The full per-token corpus list is gated inside the downloadable corpus; categories + frequent cues are open.
- **This is the most rigorously human-annotated open source** — strongest authority for "which words are real epistemic cues," but biomedical-register.

### 4. LIWC tentat / certain categories [VERIFIED descriptions; dict proprietary]
- [VERIFIED:https://www.liwc.net/LIWC2007LanguageManual.pdf]
- `tentat` (tentative): 155 words (2007) / 178 (2015) — examples "maybe, perhaps, guess".
- `certain` (certainty): 83 words (2007) / 113 (2015) — examples "always, never".
- The full dictionaries are **proprietary** (license-gated at liwc.app); only category sizes + sample words are open. We carry the samples and note the gap. Do not fabricate the remaining ~150 tentat words.

---

## Category scheme (the JSON mirrors this)

```
hedges:
  modal_verbs          may might could would should ought can (+ contractions)
  epistemic_adverbs    perhaps possibly probably presumably seemingly arguably ...
  epistemic_adjectives possible probable likely apparent uncertain unclear ...
  epistemic_verbs      suggest indicate seem appear assume suppose suspect believe think ...
  approximators        about almost approximately around roughly nearly
  tentative_phrases    "I think" "sort of" "kind of" "it seems" "could be" ...

boosters:
  emphatics            clearly obviously evidently undoubtedly conclusively absolutely ...
  certainty_adverbs    certainly surely definitely indeed "in fact" "of course" "no doubt" ...
  certainty_adjectives clear evident obvious certain definite true sure
  factive_verbs        demonstrate establish prove show know find realize
  mental_state         believe think (booster-side when assertive)
  modal_necessity      must will always never
```

---

## Traps / caveats (the operator flagged these; all confirmed live)

**(a) Function-word & POS ambiguity — needs word-boundary matching, some need POS.**
- `may` collides with the month. Word-boundary won't save it (both capitalized-insensitive). Flagged in JSON `ambiguous.month_collision`.
- `appear/appears/show/shows/indicate/find/found/feel/around/about` carry heavy NON-epistemic senses ("the results show a table", "around the house"). CoNLL data: **over 85% of hedge cues have non-cue occurrences.** A naive count over-fires.
- `or` is a hedge cue ONLY in disjunctive-uncertainty ("either…or"); as plain conjunction it is non-epistemic. CoNLL: **`or` = ~25% of false negatives, non-cue 77% of the time; `can` ~10%, non-cue 77%.** RECOMMENDATION: exclude `or` from the deterministic metric entirely; downweight `can`.
- `clearly/obviously/of course/indeed/actually/naturally` only boost when sentence/clause-initial discourse markers; mid-clause they may be literal ("she could see it clearly"). Flagged `discrepancy_only_when_clause_initial`.
- Deontic vs epistemic: `should/ought/must/can/could/would` swing between obligation (non-register) and probability (register). Flagged `deontic_vs_epistemic`.

**(b) Register fit — Hyland is ACADEMIC prose.** Many Hyland boosters (`incontrovertibly`, `undisputedly`, `postulate`) are vanishingly rare in a small model's casual short answers; they'll near-never fire and add no signal. The casual-register markers that WILL fire — `I think`, `maybe`, `sort of`, `pretty sure`, `definitely`, `obviously` — lean on the Wikipedia bucket + composed conversational set. Weight toward the high-frequency casual markers; treat the academic long-tail as present-but-quiet.

**(c) Raw frequency != register.** A per-100-word count is a SURFACE proxy, not a measure of held epistemic stance. Interpret DELTAS between conditions, never an absolute count as "this much committed". A confident hedge ("I'm quite sure it's probably X") mixes poles — the metric can't read the resolved stance, only the marker density. Report hedge-density and booster-density SEPARATELY (and maybe a ratio), not a single collapsed scalar.

**(d) Multi-word phrases need phrase-matching FIRST.** `in fact`, `of course`, `no doubt`, `sort of`, `tend to`, `I think`, `it seems`, `research has shown` must match as whole phrases before single-token passes, or you double-count (`fact`, `course`, `think`) and miss the phrase.

---

## Rough counts (deduped, in the JSON)

- **Hedges:** ~95 unique single tokens + ~25 phrases across 6 subcategories. Verbatim-Hyland core ≈ 82 hedge tokens.
- **Boosters:** ~75 unique single tokens + the peacock set (~31) + ~12 phrases across ~6 subcategories. Verbatim-Hyland core ≈ 60 booster tokens.
- **Ambiguous / handle-with-care:** ~25 tokens flagged; `or` recommended for outright exclusion.

## What's NOT here (honest gaps)
- The full LIWC tentat/certain dictionaries (proprietary — only ~5 sample words each carried).
- The full BioScope per-token corpus list (gated in the downloadable corpus; categories + frequent cues carried).
- The composed conversational phrases are marked `composed`/`verified:false` — grounded in the literature but not pulled verbatim from a single open list. Treat as a register-fit patch, not a citable lexicon.
