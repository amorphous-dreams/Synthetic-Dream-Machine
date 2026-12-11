# Test estate, measured (2026-11-19)

Estate-Seer: Lares (Tasked Spirit). Read-only survey of `origin/develop` at `452cb7acb`. No suite ran; every
duration below comes off GitHub's own records or off the vitest JSON reports CI uploads.

## Sources and limits

| Source | What it gave |
|---|---|
| `git ls-files` at `452cb7acb` | file counts by package and kind |
| CI run `44497221032` (sha `a4dd6787`, all four test cells and all e2e shards green) | job and step seconds; artifacts `test-cell-*` and `e2e-shard-*` (vitest JSON, per-file and per-test durations); the `Witness cell rest` job log |
| CI runs `44508850912`, `44493309321` | job-seconds spread across three full runs |
| Held-out run `44508850648` | 24 held-out cells' seconds |
| `gh run list --branch develop --limit 100` (CI and Held-out) | conclusions and wall over a 15 h span, 2026-11-18T20:35Z to 2026-11-19T11:33Z |
| regex scans over tracked `*.test.ts` | setup-pattern, sleep, clock, port and timeout site counts |

Limits a reader should hold:

- **Prior research unread.** `lares meme get lar:///ha.ka.ba/kahua/memory/research/test-estate-astra` answered
  `control-home-unavailable: vessel-locked`; no copy stands on disk. The #/subsumption list never entered this survey, so
  the redundancy clusters below rest on names, titles and timings alone.
- **One run feeds the per-file numbers.** Per-file seconds come from run `44497221032` on idle 4-vCPU hosted runners.
  The desk (10 cores, load 6 to 25 tonight) runs slower by an unmeasured factor.
- **Vitest JSON hides hook time.** A file's reported span covers its test bodies; `beforeAll` stands and module import
  fall outside it. Where shard wall exceeds summed test seconds, the gap reads as hook and stand cost (inferred).
- **Pattern scans count regex sites**, never executed code paths. They undercount helpers that wrap a founding under
  another name.
- Redundancy clusters name candidates by shape. No cluster here stands verified as safely removable.

## Headline numbers

| Measure | Value |
|---|---|
| Tracked test-like files | 2,507 (2,219 `.test.ts`, 111 `.test.mjs`, 118 `.py`, 57 witness `.sh`) |
| Vitest unit results in one CI run | 2,241 file-runs, 18,775 tests, 8,279 test-seconds |
| Tests under 50 ms | 14,288 of 18,775 (76%) |
| Tests over 5 s | 344 (1.8%) |
| Files under 1 s | 1,700 files hold 169 s (2.0% of test-seconds) |
| Files at 15 s or more | 140 files hold 6,044 s (73%) |
| Top 10 / 50 / 100 / 200 files | 24.4% / 48.8% / 64.7% / 81.5% of unit test-seconds |
| E2E (two sets) | 58 files, 283 tests, 2,998 test-seconds; `tests` set shard wall 5,512 s |
| Tool self-tests (`node --test tools/*.test.mjs`) | 105 files, 1,329 tests, 606 s wall, 1,608 test-seconds |
| Shell witness fleet (`witness-all --except-apart`) | 50 witnesses, 486 s |
| One full CI run | 14 jobs, 12,307 to 13,549 job-seconds (3.4 to 3.8 runner-hours), 34 to 48 min wall |
| Last 100 develop CI runs | 81 cancelled, 12 failure, 5 success, 2 in flight |
| Coverage tooling | none configured (no c8, istanbul, stryker, or vitest `coverage` block) |

## The map: files by package and kind

| Location | `.test.ts` | Other | CI tests | CI test-seconds | s/test | Test LOC | Source `.ts` files |
|---|---|---|---|---|---|---|---|
| `packages/lararium-node/tests` (unit) | 618 | | 3,915 | 3,813 | 0.97 | 93,665 | 300 |
| `packages/lararium-node/tests/e2e` | 11 | | 41 | 571 | 13.9 | 2,176 | |
| `packages/lararium-mesh/tests` | 597 | | 5,604 | 276 | 0.05 | 86,277 | 437 |
| `packages/lararium-tw5/tests` (+ `offerings`) | 405 | | 3,488 | 399 | 0.11 | 55,929 | 199 |
| `packages/lares-cli/tests` (18 `*.law.test.ts` inside) | 226 | 2 snapshots | 2,525 | 678 | 0.27 | 32,528 | 176 |
| `packages/lararium-web/tests` (browser projects) | 53 | | 1,099 results | 760 | | 8,571 | 54 |
| `packages/lararium-web/tests/e2e` | 13 | | 28 | 1,479 | 52.8 | 2,747 | |
| `packages/lararium-browser/tests` | 109 | | 600 | 801 | 1.34 | 14,110 | 75 |
| `packages/lararium-keyhive/tests` | 110 | | 617 | 64 | 0.10 | 13,070 | 50 |
| `packages/lararium-memetic-frame/tests` | 9 | | 740 | under 1 | | 1,103 | |
| `packages/lararium-mempalace/tests` | 13 | | 80 | 2 | | 1,108 | |
| `packages/lararium-sensorium` | 3 | 114 `.py` (1,036 `def test_`) | 21 | 4 | | 397 | |
| `packages/tree-sitter-memetic-wikitext` | | 4 `.test.mjs`, 4 `.py` | | | | | |
| `tests/e2e` (harness, staged vessels) | 47 | | 242 | 2,428 | 10.0 | 10,081 | |
| `tests/harness` | 5 | | 58 | 1 | | | |
| `tools/` | | 105 `.test.mjs`, 57 witness `.sh` (74 `.sh` in all) | 1,329 | 1,608 | 1.21 | | |

Web runs each non-e2e file under three engines (46 files x 3) and each `vessel-host-*` file under two (7 x 2), so its
53 files yield 163 file-runs.

Package share of the 8,279 unit test-seconds: node 46%, web 27%, browser 9.7%, cli 8.2%, tw5 4.8%, mesh 3.3%,
keyhive 0.8%. Mesh and tw5 together hold 48% of the tests and 8% of the seconds.

## The CI shard map

`ci.yml` (706 lines) fans into the tables in `tools/ci-cells.mjs` and `tools/e2e-shards.mjs`.

| Job | Carries | Seconds across three runs |
|---|---|---|
| Scope | canon-only read | 5 to 9 |
| Quick gates | floor crossing (429 s) and hosted `contract-witness` (363 s) | 793 to 1,061 |
| Test cell `node-a` | half of node unit, dealt by weight | 684 to 816 |
| Test cell `node-b` | other half, plus all 77 `heavy` files (serial project) | 664 to 857 |
| Test cell `web-tw5` | web (1,571 s wall) and tw5 (249 s wall) | 1,522 to 2,040 |
| Test cell `cli-mesh` | cli 324, browser 345, mesh 162, keyhive 45, harness, frame, mempalace, sensorium, TiddlyWiki5 | 997 to 1,556 |
| Witness cell `rest` | witness fleet (486 s) then tool self-tests (606 s) | 1,204 to 1,310 |
| E2E shard tests 1/4 | 11 files | 1,223 to 1,424 |
| E2E shard tests 2/4 | 12 files, holds `vessel-reboot` | 1,448 to 2,136 |
| E2E shard tests 3/4 | 12 files, plus the node e2e companion set (245 s) | 1,171 to 1,594 |
| E2E shard tests 4/4 | 12 files, plus dogfood surface controls (308 s) | 1,323 to 1,723 |
| Test, Witnesses, Merge shard reports | gates over artifacts | 10 to 49 each |

Critical path: E2E shard 2/4 or `web-tw5`, whichever runs longer that day (both reach 34 to 36 min).

Step-level read of run `44497221032`: checkout, install and build take about 25 s each per job; the suite step holds
the rest (node-a 607 of 685 s, web-tw5 1,826 of 1,913 s). Per-job setup overhead stays small beside suite time.

Held-out workflow (`held-out.yml`, every code push to develop and main): 24 cells, 5,640 job-seconds, about 19 to 20 min
wall; 15 `mesh-scenarios-*` cells run 119 to 428 s each.

### Run outcomes on develop

Over the last 100 CI runs (15 hours):

| Conclusion | Runs | Summed run wall | Median |
|---|---|---|---|
| cancelled | 81 | 522 min | 212 s |
| failure | 12 | 502 min | 2,255 s |
| success | 5 | 212 min | 2,261 s |

- Nine cancelled runs died after 10 minutes or more, two after 25 or more. Run `44499398019` stopped at 10:17:22Z after
  1,889 s, one second after the next push raised run `44504255940` at 10:17:21Z.
- `ci.yml` sets `cancel-in-progress` false for develop and says the run in flight must finish. The called
  `e2e-shards.yml` carries its own group `e2e-shards-${{ github.ref }}` with `cancel-in-progress: true`, keyed on the
  caller's ref. That group stands as the only cancel rule matching develop, so it reads as the probable cause
  (inferred from the two files and the timestamps; I never read a cancellation event's own attribution).
- Held-out over the same span: 84 cancelled, 14 success, 1 failure.
- `Witness cell rest` failed in all three completed full runs sampled. In run `44497221032` the log shows
  `evergreen-boundary-witness RED exit 1` (narration 1 over ceiling 0, version 1 over 0) and the self-tests at
  `pass 1327, fail 1`. A standing red in the witness gate caps the success count regardless of test wall time.

## Bottleneck shape: setup cost against assertion count

- **Cheap majority, costly tail.** 76% of tests finish under 50 ms. The 20 files at 60 s or more hold 2,682 s; the
  1,700 files under 1 s hold 169 s. Deleting or merging fast tests buys almost nothing in wall time.
- **Node pays per test, inside the test body.** Node averages 0.97 s per test against mesh at 0.05 s. 203 node tests
  exceed 5 s and 36 exceed 10 s. Files with `beforeEach` hold 1,454 of node's 3,813 s; files with `beforeAll` hold 249 s.
  Setup repeats per test far more often than it stands once per file.
- **Founding and stand helpers concentrate the cost.** 62 node files call a founding rite (`foundVessel`, `foundFace`,
  `foundCustody`, `foundDirect`; 253 sites) and hold 1,317 s. `withLarRoot` appears at 296 sites in 52 files.
  `keepHouse` reaches 18 node files (37 sites, 424 s), so the pattern that cut one suite 965 s to 531 s still has most
  founding files ahead of it.
- **E2E pays in hooks.** The `tests` set's four shards span 5,512 s of wall while their test bodies sum to 2,427 s.
  About 3,085 s (56%) falls outside test bodies, which matches 46 of 47 files carrying a `beforeAll` (the staged-vessel stand)
  with `fileParallelism: false`.
- **Web multiplies by engine.** 760 s of non-e2e web time comes from running the same files under two or three engines.
- **Mesh and tw5 stay cheap.** 1,002 files and 9,092 tests cost 675 s. `bootTestWiki` appears in 91 tw5 files (224
  sites) that together hold 103 s, so a TW5 boot per file costs little.

Projection, not measurement: summing CI's per-package walls gives about 68 min for a serial `pnpm test`, about 92 min
for the `tests` e2e set, and about 18 min for witnesses and self-tests on an idle 4-vCPU box.

## Top 10 wall-time sinks

| # | Sink | Measured | Shape |
|---|---|---|---|
| 1 | `tests/e2e` staged-vessel set | 5,512 s shard wall; 2,427 test-s over 47 files; `vessel-reboot` 541 s in one test, `promote-probe` 307 s, `nexus-two-root` 242 s | one real daemon per file, serial, hooks hold 56% |
| 2 | Node founding families | `face-*` 578 s (35 files), `nexus-*` 522 s (20), `edge-*` 237 s (7), `pulama-*` 186 s (16), `custody-*` 148 s (15); `face-bundle-restore` 253 s, `nexus-contract` 244 s | a founding per test; 77 files forced serial |
| 3 | Web e2e browser walks | 1,479 s over 13 files and 28 tests; `ceremony.e2e` 576 s for 7 tests, `rest-before-reload` 220 s, `shore-writes` 202 s, `second-boot` 139 s | Chromium launch and a founding per test, 52.8 s per test |
| 4 | Web engine multiplication | 760 s; `vessel-host-*` 424 s for 49 tests | same files under 2 to 3 engines |
| 5 | Browser package | 801 s; `browser-*` 512 s over 51 files; 46 tests over 5 s | `openBrowserVessel` 29 sites, `openVesselIdb` 34 |
| 6 | Tool self-tests | 606 s wall; five tests hold 882 of 1,608 test-s (271, 206, 147, 130, 126 s) | 17 tool test files stand real vessels; `ci-cells.mjs` still records 258 s |
| 7 | Quick gates | 793 to 1,061 s: floor crossing 429 s, `contract-witness` 363 s | two long walks on the gate every push waits on |
| 8 | CLI keep, vault and founding | 678 s; `keep-*` 131 s (11 files), `founding-three-personas` 65 s, `vault-door` 50 s; `beforeEach` files hold 580 s | real KDF and vessel stands per test |
| 9 | Shell witness fleet | 486 s; `household-https` 146 s, `custody-census` 67 s, `law-mutants` 60 s | 47 of 50 witnesses finish under 25 s |
| 10 | Cancelled and held-out runs | 522 run-wall-min cancelled in 15 h; held-out 5,640 job-s per code push | runner time spent without a verdict |

## Top 10 coverage-redundancy clusters (candidates)

| # | Cluster | Evidence | Cost |
|---|---|---|---|
| 1 | `ward-cosign-gate` in three files (mesh, node, browser) | about 12 identical test titles in each of the three | browser copy alone 83 s |
| 2 | Web files under three engines | 46 files x 3, 7 files x 2 | 760 s, about two thirds of it repeat runs |
| 3 | Founding walked at six tiers | `founding-witness.sh` 23 s, cli `founding-three-personas` 65 s, node `found-*` 90 s, `tests/e2e` smoke and `kahua-founding-stage`, web `ceremony.e2e`, held-out `civic` 169 s | each tier pays a full founding |
| 4 | Bundle and restore | node `face-bundle-restore` 253 s, `face-card-restore` 69 s, `found-hearth-restore` 60 s, `carry-bundle-carries-peers` 44 s; cli `house-bundle-verbs` 48 s; tool self-tests 271 + 206 + 147 s | about 1,100 s across three runners |
| 5 | Nexus at four tiers | node `nexus-*` 20 files 522 s; cli `nexus-*` 15 files 85 s; `tests/e2e` `nexus-*` 264 s; held-out `mesh-scenarios-nexus` 284 s | about 1,150 s |
| 6 | Reboot and reopen across web e2e and `tests/e2e` | `daemon-island-reopen` exists in both (82 s and 38 s); `second-boot.e2e` 139 s beside `vessel-reboot` 541 s and `sealed-wiki-restart` 33 s | about 830 s |
| 7 | Node `face-*` instance files | 35 files, 201 tests, 2.87 s per test; keyhive holds 20 `face-*` files and mesh 18 at 0.1 s per test | 578 s in node |
| 8 | Browser `browser-*` instance files | 51 files, 248 tests, 2.06 s per test | 512 s |
| 9 | Keep-seat | cli `keep-*` 11 files 131 s; mesh `keep-seat-kdf` runs the real KDF at 4.5 to 7.2 s per test | about 150 s |
| 10 | tw5 `wiki-*` and `meme-*` | 58 files, 541 tests | 76 s, so pruning here returns little |

Only 52 test titles repeat across files (138 file-title pairs of 19,058), so literal duplication stays rare. The
redundancy that costs wall time sits in the same behavior re-proved at a costlier tier, never in copied tests.

## Flake classes

| Class | Measured | Named instances |
|---|---|---|
| A. 5 s default timeout under load | mesh, tw5, cli, memetic-frame, mempalace and sensorium configs set no `testTimeout`. On an idle runner, tests at 2.5 s or more: cli 100, tw5 20, mesh 12 | `filter-cts` 3.7 s (74% of budget idle), `surface-host` 2.8 s; neither file carries an explicit timeout |
| B. Statistical and cost assertions | `toBeLessThan` over seeded statistics and cost flatness | `coupling-nulls` (6 tests), `seal-cost-flat` (2 tests) |
| C. Fixed sleeps | 427 sites in 220 files; files holding them carry 4,326 test-s | `tests/e2e` 80 sites, node 107, tw5 55; `tools/*.sh` 28 `sleep N` |
| D. Wall clocks | 332 sites in 120 test files; evergreen witness reads `clock 52/52`, 23 excepted | `tests/e2e` 95 sites in 26 files |
| E. Ports and child processes | 173 listener sites in 69 files; 143 spawn sites in 76 files | node 121 listener sites; "already in use" named in `TEST-ARCHITECTURE.md` |
| F. Contention between suites | node `heavy` roster of 77 serial files; `pnpm test` runs `--workspace-concurrency=1` because packages share python holders | several spirits on one desk break the single-owner assumption the serialization encodes |
| G. Silent skip on stale dist | 303 skip-family sites in 219 files; 53 tests pending in the sampled run | `vitest-dist-guard` global setup; tw5 holds 181 of the sites |
| H. Hand-tuned timeouts | 1,528 explicit timeout sites in 513 files | node 489, tw5 422, `tests/e2e` 178 |
| I. CI plumbing | 81 of 100 runs cancelled; witness gate red in 3 of 3 sampled runs | `e2e-shards.yml` concurrency group; `evergreen-boundary-witness` |

Fake timers appear at 41 sites in 26 files, against 427 sleep sites.

## What coverage exists

- **No line, branch or mutation-score tooling.** No vitest `coverage` block, c8, istanbul, nyc or stryker anywhere in
  the workspace configs or workflows.
- **Law tests.** `packages/lares-cli/tests/laws/` holds 18 `*.law.test.ts` files with a fixed seed. 39 files across the
  estate carry "law" in their name (cli 19, mesh 7, tw5 7, keyhive 1, tools 5).
- **Hand-written mutants.** `tests/laws/mutants.json` names 14 mutants; `law-mutants-witness.sh` runs each against the
  laws that guard it (60 s in CI) through `vitest.law-mutants.config.ts`.
- **Partition laws on the runner itself.** The Test and E2E gates fail closed when a tracked file ran in no cell, ran
  twice, reported empty, or reported unparseable. This proves every file ran, never what the files cover.
- **Property tests.** `fast-check` appears in 7 files (12 sites). Snapshots appear at 5 sites.
- **Type coverage of tests.** `typecheck-tests-witness` (15 s) compiles every package's tests.
- **Ratio of tests to source.** 2,142 test files stand over 1,291 source `.ts` files in the seven main packages; mesh
  runs 597 test files over 437 sources, node 629 over 300.

A design that trades tests for wall time has no instrument today that reports what a removed test covered. The 14
mutants cover the CLI law tables alone.
