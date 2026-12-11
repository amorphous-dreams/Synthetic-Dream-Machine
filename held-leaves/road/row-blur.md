# Row blur ~ the map before the burn

> ✅ LANDED (familiar 2026-12-11): the row burn finished (slices 0–12, witness floor 0); tools/row-blur-witness keeps the blur from returning. Burns with road/ at step 7.

`lar:///blur.names-the-thing/row-blur` · row-reader (Lares Spirit) · 2026-12-10 · tree `/home/joshu/sdm-benches/pulama.founds` @ `913402192` (read only)

Operator ruling, 2026-12-10, verbatim: "We don't use the word 'rows' in our TW5 based architecture & Ontology (it blurs too many concepts), that's a blur to burn out."

That ruling supersedes the 2026-12-05 memory's carve-out ("keep 'row' only for real table rows"). This map keeps no carve-out in house words: a literal table row reads as a **line**, since a TW5 wikitext table row and a markdown table row each take exactly one text line (`|a|b|`).

## 0. Method and measure

- The scanner tokenises `row`/`rows` on word edges plus camelCase/SCREAMING segments (`catalogRow`, `HAS_ROW`), so `throw`, `browser`, `arrow`, `grow` and `escrow` never count. Script: `/tmp/claude-1000/s/473914110650/scratchpad/rowscan.py` and `classify2.py` (scratch, not kept).
- Scope: `packages tools bags wikis tests .claude .github scripts ftls`. The scan leaves out `genesis/` (the build regenerates it from `bags/`) and the game books (`_osr sdm elyncia wtf`, the operator's RPG prose; see section 2).
- Totals: **17,990 lines, 25,920 tokens, 2,001 files.** This session's own diff (`9275a0dae..913402192`) adds about 3,500 `+` lines that carry the token. The diff spans 11,633 files because of the rehive, so most of those lines moved rather than came new.
- I sorted the families by reading hunks, then assigned each file's leftover lines to that file's dominant family. Treat the counts as **sizing, never as a rename plan.** The sweep still reads every hunk (standing memory: sweeps never regex foreign argv).

## 1. Families: what the word actually names

| # | Family: what "row" points at | tokens / files (in tests) | Representative hunks |
|---|---|---|---|
| D | **A tiddler, or a field on one.** Floor mount tiddlers, slot tiddlers, ash-ready tiddlers, profile tiddlers, the "wiki row" a share lands | 5,086 / 796 (2,310) | `packages/lares-cli/src/commands/spirit-otakiage.ts:4` "takes the `ash-ready` rows" · `packages/lararium-keyhive/src/working-layer-realm.ts:337` "LAND one wiki row" · `packages/lararium-tw5/src/residue-math.ts:95` fields `rows-burned`/`rows-held` · `packages/lararium-tw5/src/memory-profile.ts:262` field `memory-row` |
| K | **A custody record.** An IndexedDB `keystore` value under its key, a vault carrier file of one class (the node's "floor row", "ward row", "hot row") | 5,280 / 595 (2,311) | `packages/lararium-browser/src/browser-custody.ts:2,20,133` (`face-row/<G>/<row>`, `faceRecordOf(row)`) · `packages/lararium-browser/src/browser-face-custody.ts:12` `face-sealed/<fcid>/<row>` · `packages/lararium-node/src/vault-carriers.ts:3,30,44` · `packages/lararium-node/src/custody-seat.ts:240` "a floor row whose mint must land once" |
| M | **An entry in a manifest, ledger, index, catalog or plan.** Catalog entries, scan results, synced-tree observations, bundle manifest, owed grants, the course | 5,430 / 773 (2,386) | `packages/lararium-node/src/ingest-scan.ts:63,125` `ScanRow`/`rows` · `packages/lararium-node/src/synced-tree.ts:9` "ONE ROW PER PATH" · `packages/lararium-mesh/src/catalog-view.ts:13,52` `catalogRowHalf`, `isPublicBagRow` · `packages/lararium-keyhive/src/share-apply.ts:4` "the grants the rows owe" · `packages/lararium-tw5/src/lane-course-row.ts` |
| H | **A `has` line in a carrier slot.** The `#/takes`, `#/skins` and `#/gate` lines, `default/` lines | 1,899 / 338 (751) | `packages/lararium-tw5/src/affordance-rows.ts:44,103` `HasRow`, `parseHasRows` · `packages/lararium-tw5/src/modules/call.ts:13-58` "skin rows", "`#/takes` rows" · `packages/lararium-tw5/src/affordance-read.ts:62` `takesRows` |
| S | **A stream entry.** A heard beat, a sensorium observation, a turn | 2,329 / 418 (665) | `packages/lares-cli/src/wake-reads.ts:103` `heardLine(stream, rows: HeardRow[])` · `packages/lares-cli/.claude-plugin/hooks/lares-wake-core.mjs` (65 hits) · `packages/lararium-sensorium/scripts/capture_sources.py:317` `eligible_rows` |
| L | **A text line.** A census line, CLI output, a parsed stdout record, a JSONL line, a matrix row | 1,438 / 267 (487) | `tools/floor-owes.mjs:186` · `tools/lares-container.sh:599` `hr_row` · `packages/lararium-web/src/workers/console-rows.ts:2` · `packages/lararium-sensorium/scripts/trial_intake.py:228` "JSONL row" · `packages/lararium-mesh/src/subspace-track.ts:64` "row-major" (linear algebra) |
| U | **A literal table row or UI row.** Markdown tables in canon, our own CSS layout classes, scenario tables | 437 / 133 (96) | `bags/lares/ha.ka.ba/lares/api/pono/failure-states/table-hides-a-plane.mem:9` · `packages/lararium-tw5/src/daemon-persona-tiddlers.ts:59` `lares-persona-row` (plus circle/intent/roster/switcher/residue/project) · `tools/mesh-scenarios.sh:2154` |
| T | **The wikitext table grammar node.** `table_row` in our own tree-sitter grammar | 138 / 10 | `packages/tree-sitter-memetic-wikitext/grammar.js:220` (`src/parser.c` regenerates) |
| X | **Third-party API names we cannot rename.** SQLite (`conn.execute`, `PRAGMA table_info`, `row[1]`), the DOM `rows` attribute, vendored TW5 plugins (`list-row-macro` in relink, `row_number` in highlight) | 187 / 47 | `packages/lararium-sensorium/scripts/worldline_io.py:194,454` · `packages/lararium-tw5/src/lar-field-engine.ts:112` `setAttribute("rows", …)` · `packages/lararium-tw5/offerings/{relink,highlight}/*.json` |
| Z | **Captured fixture data.** Sensorium transcript JSONL and its manifest | 717 / 8 | `packages/lararium-sensorium/fixtures/claude-week-2026-10-07/**` |
| G | **Generated plugin bundles.** They follow their sources | 2,196 / 6 | `packages/lararium-tw5/plugins/*.json`, `plugins/standalone/*.tid`, `src/plugin-tiddler.generated.ts` |
| Q | Residual: files where no family dominates (mostly bare `row.x` loop variables) | 783 / 312 | read per hunk during the slice that owns the file |

The test fixtures do not form a family of their own. Tests account for about 43% of each house family, and they rename alongside the source they witness, never in a separate pass. Test filenames that carry the word: `packages/lararium-node/tests/{floor-row-swaps-live-island,projection-hidden-row,swarm-lei-land-row,vessel-mailbox-row}.test.ts`, `packages/lararium-browser/tests/vessel-face-rows.test.ts`, `packages/lararium-tw5/tests/{affordance-rows,lane-course-row}.test.ts`, `packages/lares-cli/tests/ingest-settles-every-row.test.ts`, plus `tools/unit-weights.json` and `packages/lararium-node/vitest.config.ts`, which name them.

Two collisions the sweep has to split by reading the hunk:
- **"floor row"** names two different things. In bags and keyhive it means the floor bag's mount tiddler (`lar:///ha.ka.ba/bags/floor/mount/<slug>`, family D). In `custody-seat.ts`, `custody-holder.ts` and `genesis-floor.ts` it means a vault carrier of class `floor` (family K).
- **"entry"** already carries two senses: a stream tiddler (memory: tiddlers-not-rows) and a catalog entry (`CATALOG_ENTRY_TIER_FIELD`, 32 canon "catalog entry" hits against 158 "catalog row"). Both read as "a keyed member of a collection", so the map keeps "entry" for M and S, and the qualifier tells the reader which one (stream entry, catalog entry).

## 2. The vocabulary map

| Family | House word replacing "row" | Identifier shape | Canon ground |
|---|---|---|---|
| D tiddler | **tiddler** (a record); **meme** (a canon carrier); **field** (a key on a tiddler) | `rowTitle`→`tiddlerTitle`, `floorBagOfRows`→`floorBagOfTiddlers`, `rows-burned`→`tiddlers-burned`, `memory-row`→`memory-kind` | memory tiddlers-not-rows; `pono/meme.mem`; seed (`#/write-under-way`) |
| K custody | **custody record** (its key: the record's **name**); per vault class: **carrier** (`floor carrier`, `ward carrier`, `hot carrier`, already the vault's own word: "S-sealed carrier") | `faceRecordOf(row)`→`faceRecordOf(name)`, `face-row/<G>/<row>`→`face-record/<G>/<name>`, `openEverySealedRow`→`openEverySealedRecord`, `isWardRow`→`isWardRecord`, `landBrowserWardRows`→`landBrowserWardRecords` | `vault-carriers.ts` already says carrier; "custody record" appears 31 times in canon; `pono/identity-slot-policy.mem` |
| M manifest/ledger | **entry** (catalog entry, manifest entry, ledger entry, grant entry, course entry); a scan or synced-tree result reads as an **observation** (synced-tree.ts already uses that word) | `ScanRow`→`ScanEntry`, `catalogRowHalf`→`catalogEntryHalf`, `isPublicBagRow`→`isPublicBagEntry`, `liftFaceCatalogRows`→`liftFaceCatalogEntries`, `lane-course-row.ts`→`lane-course-entry.ts` | `CATALOG_ENTRY_TIER_FIELD`; "manifest entry" 21, "ledger entry" 20 |
| H has line | **`has` line** (one `<<has …>>` declaration in a slot); per slot: a **take**, **skin**, **gate** | `HasRow`→`HasLine`, `parseHasRows`→`parseHasLines`, `takesRows`→`takesLines`, `skinRows`→`skinLines`, `affordance-rows.ts`→`affordance-lines.ts` | the seed's `has` procedure; "has line" appears 111 times in canon already |
| S stream | **entry** (stream entry), **beat** (a heard partner beat), **observation** (sensorium capture) | `HeardRow`→`HeardBeat`, `eligible_rows`→`eligible_entries`, `rows_by_type`→`entries_by_type` | memory: "entry (a stream tiddler)"; `wake-reads.ts` already says "partner beat" |
| L text line | **line** (census line, output line, JSONL line); a matrix keeps its own math words (**row-major** belongs to linear algebra, so the sweep rewrites it as "each basis vector laid end to end", or names the `k` columns alone) | `hr_row`→`hr_line`, `console-rows.ts`→`console-lines.ts` | "census line" and "ledger line" already stand in code |
| U table/UI | **line** for a table line in prose; our own CSS classes take what the element holds (`lares-persona-row`→`lares-persona-card`, `lares-roster-row`→`lares-roster-entry`) | `<div class="lares-*-row">` and the stylesheet tiddlers | ruling: no table-row carve-out in house words |
| T grammar | **`table_line`**: in TW5 each table row takes exactly one `\|…\|` line | `grammar.js` `table_row`→`table_line`; regenerate `src/parser.c`, `node-types.json`; queries and highlights follow | grammar.js:220 already says "A run of `\|…\|` rows composes one table" |

**The exception class:** foreign tokens alone. That means a name or string a dependency or vendored artifact defines, which our code passes through without coining.
- SQLite's API surface in `packages/lararium-sensorium/scripts/*.py`. `conn.execute(...)` results and `row[1]` index into a Python tuple, so the *variable* still takes a house word (`for observation in conn.execute(...)`). Only a library symbol such as `sqlite3.Row` or `row_factory`, if one ever lands, keeps the word.
- DOM/CSS spellings: the `rows` attribute on `<textarea>` (`lar-field-engine.ts:112`, widget param `editRows` mirrors TW5's own `rows` edit-widget attribute), `flex-direction: row`, `grid-row`, `insertRow`, `<tr>`.
- Vendored TW5 plugins (`packages/lararium-tw5/offerings/**`) and captured fixtures (`packages/lararium-sensorium/fixtures/**`): bytes we hold and never author.
- Generated bundles follow their sources, so they need no exception. The witness skips them because the build rewrites them.

The case for exempting nothing else: every house use I read names one of eight things that already have house words. A literal table row in our own prose or grammar takes one line, so "line" names it with no loss and does not import the database/table ontology the ruling burns.

**Out of scope until the operator rules:** the game books (`_osr/`, `sdm/`, `elyncia/`, `wtf/`, `ftls/`, about 60 hits, mostly "the table row" in RPG tables and anchors like `heritage-Construct-row`). They sit outside the TW5 ontology as authored fiction and source books, so the witness skips them unless the operator rules otherwise.

## 3. Title paths and persisted names: what a rename costs in alpha

Alpha carries no back-compat, so each rename lands fresh, with no alias and no reader for the old spelling (memory: evergreen burn).

| Persisted name | Where it lives | Rename | Cost |
|---|---|---|---|
| `face-row/<G>/<row>` keeper-session spelling, `startsWith("face-row/")` codec switch | browser keystore session wire (`browser-custody.ts:20,514`, `browser-face-custody.ts:391`, `keeper-seat.ts:11,85`) | `face-record/<G>/<name>` | Wire plus code in one commit. The IDB data itself sits under `face-sealed/<fcid>/<name>` (below). |
| `face-sealed/<fcid>/<row>` (the `<row>` placeholder names the record key: `persona-root`, `nexus-key/<G>/<aid>`, `promoted/<G>`, `kapae/<G>`, `veil-lift/<G>`) | browser IndexedDB `keystore` | The actual keys carry no "row", so only the placeholder and prose change | None on disk. **No IDB object-store name carries "row"** (stores: `keystore`, the sealed-store shelves, the continuity store). |
| refusal/fault codes `face-row-shared`, `face-row-other-face`, `face-row-rides-a-session`, `uds-face-row-*`, `profile-row-invalid`, `rite-row-unreached`, `not-a-floor-row`, `missing-sealed-row`, `sealed-index-row`, `too-many-rows`, `archive-row-selector`, `vessel-mailbox-row` | code strings, the UDS maintenance frame (`uds-channel/shapes.ts:82`), tests, canon cites | `face-record-shared`, `profile-tiddler-invalid`, `rite-entry-unreached`, `not-a-floor-mount`, `missing-sealed-record`, … | Code, tests and canon in one slice. Codes cross the UDS and keeper wires, and both ends build from one tree, so no skew. |
| wire fields `row` / `rows` (`ActRefusal.row` in `browser-keeper-client.ts:61`, `BrowserCustodyRefused.row`, `FaceCustodyRefused.row`, `UnsettledRecord.row`, `{ reading: "torn"; rows }`, `{ reading: "cleared"; rows }`) | keeper postMessage frames, refusal objects | `name` / `records` | Same-tree build, no skew. |
| tiddler fields `rows-burned`, `rows-held` | residue tiddlers (`residue-math.ts:95`), the o-takiage answer | `tiddlers-burned`, `tiddlers-held` | Old residue tiddlers in standing face wikis keep the old field. A re-founding clears the hearth; otherwise one `put` sweep, or let the next o-takiage rewrite them. |
| tiddler field `memory-row` (plus `schema.rows`) | profile tiddlers read by `memory-profile.ts:262`, view `tiddlers-lararium/memory-stage-profile-view.tid` | `memory-kind` (`schema.kinds`) | The profile tiddlers and view rebuild from source. Authored profile overrides in a face wiki need one `put`, or a re-found. |
| JSON key `rows` in `lar:///ha.ka.ba/herm/churn` text (`jsonindexes[rows]` in `tiddlers-lararium/churn-view.tid`) | herm churn tiddler | `entries` | The writer and the view rename together. The churn tiddler regenerates on the next churn. |
| canon slot anchors `#/row-census-node`, `#/row-census-browser` (`pono/k15-custody-step-zero.mem:36,112`), `#/r2-yang-b-twin-lens-applied-to-code-row-census-and-corrections` (history) | lar: fragment addresses cited from code comments | `#/record-census-node`, `#/record-census-browser` | Rename the cites with them. Run the link/anchor check (`tools/*census*`, genesis parity) after. |
| module and test filenames (section 1, plus `affordance-rows.ts`, `lane-course-row.ts`, `console-rows.ts`) | source tree, `vitest.config.ts`, `tools/unit-weights.json` | `-lines` / `-entry` / `-record` | `git mv` plus import edits. Unit weights carry test paths, so update them in the same commit or the weight witness reds. |
| CSS classes `lares-{circle,intent,persona,roster,switcher,residue,project}-row`, `data-lares-intent-row` | daemon UI tiddlers (`daemon-*-tiddlers.ts`) and their stylesheet | `-card` / `-entry` | Rebuilt shadows. A custom face stylesheet that targets the old class goes stale, so name that in the slice's handback. |
| tree-sitter node `table_row` | grammar, generated parser, highlight queries | `table_line` | Regenerate `parser.c`. Editor highlight queries outside the tree (if any) need the same rename. |
| **tiddler titles** | none found carrying "row" | n/a | The floor mount title already reads `…/bags/floor/mount/<slug>`, so only the prose that calls it "the floor row" burns. |

What the re-founding buys: every hearth-resident tiddler or custody file with an old field or key clears with the hearth. **Browser vessels keep their IndexedDB outside the hearth**, but no IDB key or store name changes (section 3, row 2), so the browser needs no site-data clear for this burn.

## 4. Slices for the burn sweep

Precondition: the keeper strand lands on develop first. The browser custody files (`browser-custody.ts`, `browser-face-custody.ts`, `keeper-seat.ts`) sit under another hand's edits, and a rename slice that touches them before the keeper lands would conflict.

Each slice reads every hunk (no blind regex), renames code, tests and prose together, runs only its own package's suite (familiar runs the suite: memory familiar-alone-runs-tests), and lowers the witness floor.

0. **Witness first, as a ratchet.** Add `tools/row-blur-witness.mjs` plus `tools/row-blur-witness.test.mjs`:
   - It tokenises tracked files with this map's edge rule, so `throw`, `browser`, `arrow` and `escrow` stay out.
   - It skips the exception globs: `genesis/**`, `packages/lararium-tw5/offerings/**`, `packages/lararium-sensorium/fixtures/**`, generated plugin bundles, the game-book dirs. It also allows foreign tokens: the DOM `rows` attribute, `editRows`, `flex-direction: row`, `grid-row`, `<tr`, and SQLite library symbols.
   - It counts the rest against a **floor** held in `tools/row-blur-floor.json` (seeded at about 23,000 tokens) and reds when the count rises. Every slice lowers the floor, the same way the act floor ratchets (`9275a0dae`'s message).
   - It also reds at once on any *new* persisted name (a fault code, a field, a filename, a lar: fragment) carrying the word.
1. **Persisted names (cross-package, one commit).** Fault codes, wire fields, tiddler fields (`rows-burned`/`rows-held`/`memory-row`), the churn JSON key, `face-row/` session spelling, canon anchors, CSS classes, module and test filenames, unit weights. Small in tokens and wide in reach, so it goes first, while the floor counts stay simple.
2. **Canon law: `bags/lares` api, pono and engine memes** (about 600 tokens outside history). Families H, D and M in law text. Regenerate genesis and run genesis parity.
3. **Canon history and research: `bags/lares/ha.ka.ba/lares/docs/history/**`, `bags/lararium/**`** (about 500 tokens; `spirit-handback-custody-per-face.mem` alone holds 206, mostly table lines). Mostly U/K/M prose.
4. **`@lararium/browser`** (1,565): custody records, `faceRecordOf(name)`, ward records. Runs after the keeper lands.
5. **`@lararium/node`, custody half**: `vault-carriers.ts`, `custody-holder.ts`, `custody-seat.ts`, `custody-*`, `sealed-acts.ts`, `node-vessel-identity.ts` (family K, carriers).
6. **`@lararium/node`, manifest half**: `synced-tree.ts`, `ingest-scan.ts`, `bundle-manifest.ts`, `shore-verb.ts`, `store-door-verbs.ts`, `open-node-vessel.ts`, probes (M/D/L; about 5,800 node tokens across slices 5 and 6, so split slice 6 again by file if one review reads too long).
7. **`@lararium/mesh`** (3,535): `catalog-view.ts` entries, `share-config.ts`, `promote.ts`, `content-key-holder.ts`, `keeper-*`.
8. **`@lararium/keyhive`** (988): `share-apply.ts`, `operator-daemon-behavior.ts`, `working-layer-realm.ts`, `boot-daemon-keyhive.ts`.
9. **`@lararium/tw5`** (2,477): `affordance-rows`→`affordance-lines` has lines, `call.ts`, `action-handler.ts`, `tiddler-verbs.ts`, `memory-profile.ts`, residue, then rebuild the plugin bundles.
10. **`lares-cli`** (3,394): `house-bundle.ts`, `share-cmd.ts`, `spirit-otakiage.ts` ("ash-ready tiddlers"), `rite-tend.ts`, `wake-reads.ts` beats, `.claude-plugin/hooks/lares-wake-core.mjs` stream entries (the hook text reaches every Spirit's wake, so it carries the most reinfection risk; consider moving it up to slice 1b).
11. **`lararium-sensorium` Python** (1,297): stream entries and observations, JSONL lines, `*_rows` stats keys → `*_entries`. Leave SQLite library symbols alone, but rename loop variables.
12. **Tail**: `lararium-web` (`console-rows.ts`), `lararium-mempalace`, the tree-sitter `table_line` regeneration, `tools/**`, `tests/e2e/**`, `wikis/**`, `.claude/agents`, `.github`. Then flip the witness floor to **0** outside the exception class. From there, any new "row" reds the check by name.

Thirteen slices in total: the witness (0) plus twelve burns. The work tracked here stays read-only. Nothing in this map lands code.
