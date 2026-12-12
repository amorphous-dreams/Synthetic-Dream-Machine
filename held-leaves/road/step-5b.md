# Step 5b — the operator's 2026-12-10 approvals, landed before the founding

Trued 2026-12-11 (walk batch 4): HAND E landed (b53b90af3, the operator); glass-clocks, glass-hands, keeper residue and the browser floor accept merged (513acb59e, 81c5a63e2, acbcf1d1b, ac3ffa9ac); heartwood and the floor split merged (881205101); multi-face rides faces-builder-3 (B2b, B4 left); whole run #2 rides CI; step 7 law trued to --no-ff. The approval quote lifted as memory/rulings/2026-12-10-approvals-before-founding; the after-founding list folded into the held-out map's ring two. This note burns at step 7.

Marks (familiar 2026-12-10, checked against bench pulama.founds.once 9c4cabb84+): ✅ landed · 🔄 a hand works it now · ⏳ owed · HAND the operator's own act.

Operator, 2026-12-10, approved the two dead deny entries, tools rebuild, and removal of dead env
vars; the remaining approval continued: "delete all clocks/timers (find more pono ways to do timings); etc. … the adoption reconciler needs Mu-tools
examination for unneeded friction (we do crdt conflict resolution & anything not resolved just becomes multiple draft.of
Draft Tiddlers in the bag's main wiki working layer for the human to resolve. We should follow that pattern in cid
conflicts too if possible. "lares shore keep|drop <title>" reads a friction for the human - & unneeded in a draft.of
collisionless model. the browser still needs a reboot to take a new floor -> friction to fix before this lands; offer
promote, burn? The sparse overlay and floor-removal work got designed but not completed?"

## ✅ A. Floor conflicts ride drafts, never verbs (bench floor.drafts)
The moved-under case reads as an ordinary three-way merge, the same law CRDT fields already follow:
- base = the envelope at the entry's `meta.floorBase` (CAS by CID); ours = the overlay entry; theirs = the new floor envelope.
- Per field: only ours moved → ours; only theirs moved → theirs; both moved to the same value → that; hot stamps
  (created, creator, modified, modifier) → last writer, never a conflict.
- No field conflicts: the merged record equal to theirs retracts (adoption, as now); otherwise the entry rebases
  (`floorBase` = the new CID) carrying the merged fields. No human act.
- Field conflicts: the title takes the merged record with THEIRS at each conflicting field (canon answers on the title,
  rebased); the human's conflicting values land as `Draft of '<title>'` (`draft.of`, `draft.title`) in the bag's main
  wiki WORKING layer, one draft per unresolved collision, as the disk path already lands `Draft of 'X' by disk`. The
  human resolves in TW5's own draft UI: saving the draft writes a live edit over the new base; deleting it lets canon stand.
- Base envelope missing from the CAS: two-way, every differing non-stamp field counts as a conflict → a draft.
- Floor drops a title (withdrawn): an overlay entry holding an edit clears its `floorBase` and stands born-live (the
  human's work stays as a live record); a plain tombstone retracts (as now). This completes G6's floorRemoved without a
  sparse overlay: the whole entry plus its base CID derives the field diff on demand, so the SPARSE OVERLAY RETIRES
  (record it as retired-by-design in the floor gem). A later floor re-adding the title meets the born-live entry with no
  base → two-way → drafts.
- BURN: `lares shore keep|drop|fold|moved`, `answerFloorMoved`, `floorMovedDigest`, the `floor-moved-*` refusals,
  `FloorFoldPort`, moved entries in `lares shore`, carriage.floor.{keeps,drops,folds}, their tests. Write-back already
  carries a checkout house's live canon edit to `bags/` by projection, so fold has no job.
- BURN `offer promote` (it writes live canon no release reads; canon moves by the checkout, releases by the steward's cut).
- Keep `floor-withdrawn` only if some reader acts on it; else burn the alert with the verbs (the born-live entry speaks).

## ✅ B. The browser takes a new floor live (before founding)
The browser island gets the CID shore (fetch envelopes from the house by CID, verified) and the same `floor-swap` the
daemon and engines take; no reboot alert remains for a floor that moves no engine or plugin code.

## ✅ C. Clocks and timers burn (scout first, then Sol designs the classes, builders enact)
Every setTimeout/setInterval/Date.now/`*_MS` that DECIDES something gets a pono replacement: an event, a handshake
frame (as `pending` replaced FIRST_DIAL_SILENCE_MS), a one-at-a-time drain, a heads/CID comparison, or a person's act.
Timers that only pace display or bound a substrate wait the OS imposes get named, justified, and kept in a short list.

## ✅ D. Dead env vars burn (scout lists each var with its readers; zero-reader or alpha-dead ones go).

## ⏳ HAND E. The dead deny entries (cli/reality-tunnel.mem `vessel found` / `vessel rite founding`, plus three tests)
The auto-mode classifier refuses this edit to every agent seat ("undermining oversight"), the operator's word
notwithstanding. OPERATOR'S HAND: edit the two entries out of bags/lares/ha.ka.ba/lares/cli/reality-tunnel.mem (lines
242–243) on bench pulama.founds, and drop the matching entries in packages/lares-cli/tests/reality-tunnel.test.ts:878 and
reality-tunnel-doors-matcher.test.ts (each `vessel found` / `vessel rite founding` deny entry); or add a permission rule
that lets the familiar make it.

## ⏳ F. Tools rebuild: rides the second whole run (step 6), after A–D merge.

## ✅ G. pulamaStands reads the real home
`pulamaStands()` (lares-cli house-config.ts:39) reads LARES_PULAMA from the ~/.lares surface env even under a scratch LAR_ROOT; tests now pin LARES_PULAMA=0 to dodge it. CLAUDE.md law: every house-state resolver resolves under LAR_ROOT, no home fallback. Fold into the env slice: the pūlama answer comes from the house (its socket or config under LAR_ROOT), and the pins leave the tests.

## ✅ H. Config rides tiddlers (operator 2026-12-10; gems/rulings/2026-12-10-config-rides-tiddlers.tid)
Sol-3 §5 KNOBs and every LIVE env var that configures behavior (not pre-boot plumbing) move to `$:/config/lares/…` tiddlers: the default ships as a plugin shadow in the owning bag, the override lives in the layer the bagstack resolves. `pulamaStands()` (§G) reads the house the same way. Env keeps LAR_ROOT and container-handed sockets/paths only. The env slices (Sol-3 slices 1, 26a–c and §5) enact this instead of a bare delete wherever a reader still turns the knob.

## ✅ I. Host tools and the house root (fable-f, 2026-12-10)
After 33b9b2006 the host tools (provision-worktree, floor-held, launch-codex, launch-copilot, forge-launch) refuse HouseRootUnnamed in a host shell, which carries no LAR_ROOT. Ruling (familiar): a host-side tool resolves the house exactly as the host shim already does (LARES_HOUSE, the shim's own host law), through one shared helper; no new fallback, no new var. Owner: spirit-burner for the spirit tools it keeps; lane F's next stream for provision-worktree and floor-held.

## ✅ Lane F rest (queued for the next free circle; Opus, bench clocks.fable): L4 rest (breath interval, slice 7, slice 10 socket-claim only), L5 (13a–m, 26d), L7, L6, L3 after merging the founding bench. Seed: lane-F.md + cure-progress.md "fable-f".

## ✅ J. The browser keeper unblurs (pulama-scout, road/pulama-browser.md; familiar rules: build it)
The vessel worker holds house custody beside its store, Repo and island pool (the node's no-pūlama mode). A keeper.worker stands beside it speaking the pūlama's own frames (hello, pending, session, closing, face.closed) over a MessagePort; browser ADMIT admits the vessel bundle digest plus the floor CID; the ward worker stays per-act. Six slices; after collapse-builder's U1 lands (slices 1–2 may run beside it). Multi-face lit sets stay a separate course (one bootstrap per face in the store). Queued for the next free circle (Opus, founding bench after U1).

## ✅ K. BUTTON-UP LEDGER (operator 2026-12-10: "no dangling edges or gaps from this current work wait until after refounding")
Every edge this work opened, with its owner; none defers past the founding unless marked HAND.
| edge | owner |
|---|---|
| lane F rest (L4 rest, L5, L7, L6, L3) + §I host root for provision-worktree/floor-held | fable-f2 (clocks.fable) |
| live bagstack config cell (radius, sibling herms re-read on the wiki's change event) | fable-f2 |
| web e2e port-0 rewrite + e2e faceDeviceEdge proof (need built web + chromium) | familiar runs them in the whole run; reds go back to their lane |
| lane S L5/L4/L3 now; L1 (16+17) and L2 (18+22) after lane F L3 merges | sol-4, then the familiar commits |
| K5 floor manifest: one inventory | collapse-builder after lane S L3 merges |
| U1 islands pull their floor pin (closes the browser daemon swap gap) | collapse-builder |
| browser keeper.worker (§J) | keeper-builder (Opus) after U1 |
| browser multi-face lit set (one bootstrap per face in the store) | APPROVED (operator 2026-12-10): the VERY LAST landing, after every lane, the keeper and the spirit burn merge; then the whole run; green → merge it all into develop |
| old spirit code burn + host root for kept spirit tools | spirit-burner |
| island-floor-replay genesis test (red on floor.drafts bench) | whole run judges; red → collapse-builder |
| @automerge/automerge lockfile mismatch vs --frozen-lockfile | familiar, before the whole run |
| dead deny entries (reality-tunnel.mem) | HAND: the classifier refuses every agent seat |
| image-leg no-pūlama walk; P2, W1, W2, keep rite | HAND: the operator's live walk after the push |

## ✅ L. Sketches keep, residue burns (sketch-reader, road/sketches.md; familiar rules: enact as written)
26 SKETCH get one `Sketch: <meme> · awaits <course>` header line each, and `tools/sketch-witness.test.mjs` fails any unwired module with no tag (its red list = the residue list; no folder move). holdings-witness keeps, its burned-model lines (76–83, 100–105: disk apart until ingested) trued to the floor + idempotent pour. RESIDUE burns (7): mesh quorum-entry (its one-door Ed25519 section moves into an ed25519-door meme first) and projection-registry; browser browser-circle-store, circle-panel-state, gated-peer, connect-buffer; cli offline-custody. LIVE (3) untouched. Owner: sketch-builder, next free circle (own bench off the founding bench; merge on finish).

## ✅ M. Lane F closed (fable-f2, 7e4841cec); its edges owned
- chromium runs (slice 15 web suites, 14b smoke, 14e probe wiring) + docker 13e mesh witnesses: the familiar's whole run (chromium on host; docker mesh scenarios by hand after the push if the run can't).
- mesh-scenarios retry loops + sleep 5, clear_all EXIT trap, hostPace/Pacing, watch-line.ts, lane S L1/L2: lane-s-finish (clocks.fable).
- rite-walk red (walker still calls burned `offer promote`; red on the founding bench too): rite-truer.
- 14c app.js/sw.js untouched: keeper-builder-2 owns the browser worker shell; whole run judges.
- wave shore posts one wave per host task (2000 ms window gone): watch herm write rate on the live walk (HAND, step 8).
- lane F merge into founding: keeper-builder-2 at its next clean slice (one conflict: open-node-vessel.ts).

## ✅ N. Floor-finisher (queued, next free circle; own bench off the founding bench, merge on finish)
- K5: the floor manifest holds ONE inventory (collapse-survey K5; lane S L3 now merged, so it unblocks).
- The settle door rite-truer found missing: nothing answers "the vessel's canon source has followed this checkout write". The signal exists (U1: the floor record moves in the floor document every island syncs); give it a door (e.g. a read that holds on the floor record reaching the CID that carries the write), then the rite walker's carry step holds on it instead of reading once after `shore flush`.
- Pending familiar act: commit rite-truer's tools/rite-walk/steps.mjs by pathspec once keeper-builder-2's merge clears.
- summon-launch's remaining --flags → name=value (alpha law): small hand after spirits.burn merges; owner queued with sketch-builder.
- test-reads-source (4 tests, red on the founding bench, named by sketch-builder): unowned → the whole run names the files; red goes to whichever lane's file it reads.

## ✅ O. The "row" blur burns (operator 2026-12-10: "We don't use the word rows in our TW5 based architecture & Ontology (it blurs too many concepts), that's a blur to burn out.")
~1,934 files carry row/rows; this refound work alone added ~1,000 (face-row/<G>/<row>, "floor row", ward rows…). Running hands mint no new "row" names (told). row-reader maps families + the vocabulary map + slices (road/row-blur.md); the burn sweep runs after keeper-builder-6 lands and BEFORE the whole run, with a witness so the blur can't return. Familiar's own speech: say tiddler / entry / field / record.

## 🔄 P. Two stacks (operator 2026-12-10; gems/design/two-stacks.tid)
User stack: browser-founded home hearth from a Nexus invite seed. Owed edges, each to an owner before develop or named as a later course:
- ceremony-e2e green = the user's front door (keeper-builder-6, first).
- invite seed carries ADMIT's bundle digest + genesis floor CID (keeper K5 builds on it).
- hand acts at the glass (no terminal on the user stack): scope next (scout), build after the whole run.
- durable storage + encrypted replica in carriage for eviction recovery: scope next (scout).
- browser hearth → node home (cofound thaw): later course, named.

### 🔄 P2. Glass hands, scouted (2026-12-10) — road/glass-hands.md
Verdict: the ceremony window and keeper route already stand; the browser lacks a booked asker, so every HAND_ADMITS act refuses `hand-unattested` and points to a terminal the user lacks. On the node, `tab` is admitted on a frame's own word (seat.ts:237-247, hand-refusal.ts:56) and gets no password; it burns. Cure: keeper `hand.prove`/`hand.spend`, one pass per act, over the island path; eight slices. Read: sense verbs stay node-only; terminal-only acts open to the glass. Placement: the wave after the develop push (step 7), on a bench cut from develop; it does not block the refound. Owed edges: VF5 never checks the place key or floor content across a burn, a first-face burn may take its lifted pre-climb writes, ADMIT's bundle trust stays open, and the recorded-code recovery road is unverified.

- 2026-12-10: operator approves two more Sol launches as needed.

- loose-ends done (cae2f1c60, 44b1ac20d, 3f930db02). Owed: no unit test covers open-node-vessel pour wiring now; the whole run e2e stage must exercise a pour; check it reads a pour, else add one.
- Pour gap owner: tests/e2e/dogfood-memory-restand.test.ts (a catfood test; its name burns at 7b) re-founds a live vessel and pours through its CLI (pnpm test:e2e, the whole run's e2e stage); it covers the pour wiring end to end. If it reads red in the whole run, read open-node-vessel first.

### ✅ Q. The cold read (Sol, 2026-12-10) — road/cold-read.md
Sol read the re-standing walk cold: 8 code/canon disagreements, 9 ranked first-contact joints, 6 residues. Rulings and slices went to sol-walk-truer on bench walk.true (cut at 5af4e0719; Sol's sandbox may block its commits, in which case the familiar commits its landings by pathspec). Joint 3 (keeper-container founding unrehearsed, founding-runbook.mem:171) stays the operator's P1–P7 rehearsal at step 8. Merge walk.true into the founding bench on finish.
- walk.true done (Sol): 41877e189..ccfe20cd4 (re-titled in house style, same trees). merge-tree vs the founding head: clean. Merges at keeper-builder-8's clean slice. Left as contact notes: cold-read joints 3, 4, 8.
- catfood burn done: 603fe7d9c on rows.burn (17 files; e2e now tests/e2e/catfood-memory-restand.test.ts, unrun until the whole run).
- Faces wall witness: 41f55ee43 on walk.true (packages/lararium-node/tests/faces-keep-their-rooms.test.ts; projection seam green). Workspace binds, realms/ and live founding stay for the step-8 census.
- After the founding (not before): check that the lares CLI and MCP doors expose target=<face> on the cross-face read verbs; wire it if missing (vota-reader 2026-12-10).
- Merge map vs 666376e5f: walk.true clean, faces.lit clean, rows.burn one conflict (packages/lares-cli/tests/lares-wake-core.test.mjs: loose-ends' import.meta.dirname anchoring vs the row rename; keep both).

### ✅ R. Operator rulings 2026-12-10 (gem: rulings/2026-12-10-reach-dirty-myth) — next free slot, on the founding bench after row-burner-5
1. Dirty build warns and still builds (both shims): undo the refusal half of 41877e189, keep the hand-act/password naming; no flag, no env var.
2. Burn packages/lararium-node/tests/faces-keep-their-rooms.test.ts (41f55ee43) and the census wall line: faces govern easy reach, not total access.
3. Burn LARES_PULAMA (shim .sh/.ps1, compose, rite-walk image-leg, house-config and container tests, runbook, wsl2/new-hearth.mem, the env file template): the house always stands under its pūlama.
Manual check for the operator (ccfe20cd4): Dockerfile drops /lar/projections (mkdir, chown, VOLUME) and Stage 4 mcp-runtime (packages/lararium-mcp stdio); compose comments only; node src prose: projections -> faces/<pet> + realms/<pet>, herm "wiki-less" -> clear place-owned working layer, genesis resolver prose. Still naming projections/: CLAUDE.md, tools/lares-container.sh:9,121,2762; the live ~/.lares holds both faces/ and an old projections/.
4. True road/refound-disk.sh to the rulings: its NEXT text drops "a dirty checkout refuses" (dirty warns) and line 1 (LARES_PULAMA); "rows that narrow one" -> "entries that narrow one"; `--go` -> `go=true` (no --flags).
- Operator 2026-12-10: the live sensoriums hold test data that bled into the live hearth (never fully re-stood), so refound-disk.sh's removal of sensoriums/ stands as written. The script is a one-time cleanup sweep: it burns after the re-founding, with road/.

### ✅ S. The Sol deep read (approved 2026-12-10)
Targets, gathered first by Opus mappers: road/clocks-map-a.md, clocks-map-b.md (the hard clock removals), road/nalu-map.md (the nalu engine drawn whole: "a unique holistic engine, not unique pieces"), road/browser-loading.md (the byte plane's side pipes; 12 slices). Sol judges each: pono as is, needs deep CS (failure detectors, leases, partial synchrony, causal stability, backpressure, browser lifecycle), or an architecture re-framing — and whether the byte plane should ride nalu as the loading report proposes. The 12 loading slices wait on Sol's read before building; the founding waits on both.
- REJECTED 2026-12-10: renaming the @floor doc to "oracle" (oracle stays with the sigil + e-jing; flipped the day before). Slice 12 checks recent renames first.
- 2026-12-10: operator approved a 3rd summoning circle. Circles: row-burner-5 (pulama.founds), rulings-truer (node.reds), hang-ender (hangs.end: H8, H7, H2, opfs release by a person's end). Sol deep read launched (road/sol-deep-read.md) on the four maps; nalu-map notes three canon memes drift from code.

### ✅ S′. Sol's read collapsed (tick 2026-12-10, ䷞31 l5 -> ䷽62: small things excel; the bird does not fly high)
Sol: nalu DEEP (keep the composition, strengthen contracts), byte plane DEEP (a completion-driven fetch seat in mesh/nalu before slice 4), no clock returns; six bands "before founding". Collapse by standing rulings (stability first, no security guards before a kūkulu lands pono; patterns need three; small slices):
BEFORE (correctness and nalu law, small):
 F1 conserve: Accumulate overflow/dead-letter keep payloads, HELD counted in drained (A13); local-drained vs durable named apart.
 F2 one withheld answer never blocks the rest: cas-transit holder legs in parallel, first verified body wins (resolver :112/:114); KEL pull per-herm hold (A4); a completion-driven fetch seat in mesh/nalu (accumulate :193 barrier).
 F3 person-ends-it: hang-ender (H1/H2/H7/H8) then carry to A1/A3/A11, B-H3/4/5/15/17/18.
 F4 nalu bypasses close: glass live landings + floor swap as one family (Sol nalu 8); crest rejects thenables (nalu 7).
 F5 slice 8 (wires in the index) + T1 (one CID spelling) + T3 read (per-operator plugin pin in genesis) — they bake into a perennial genesis.
AFTER the founding (by ruling or by Sol's own band 7-8): attacker slot-holding admission (A2), bulkheads/credits beyond F2, fairness/DRR, servo optimality, packs, node in place, glass boot shore, sense memo, coverage certificates for browser custody (the founding stands a node; browser whole-canon custody follows), causal-stability epochs, controlled-failure witness suite beyond each F's own witness.
Lanes as circles free: F2 then F1 (mesh/nalu, one hand), F4 (tw5), F5 (cut/genesis); F3 rides hang-ender.
- Operator 2026-12-10: packages/lararium-tw5/tiddlers-lararium/heleuma-{relink,meme-fold}.tid read off: .tid structure OR .mem carrier, never mixed. Cause: sync-heleuma.ts:513-545 "SKIN CODE-MEMES" (a carrier body inside a .tid head, packed beside its module; landed 255342c37/9275a0dae). The other 98 heleuma carriers stand as .mem in bags. Cure (before founding, F6): read whether every wiki that loads the lararium skin also stands on lararium canon; if so, move both to bags/lararium/ha.ka.ba/lararium/tw5/heleuma/{relink,meme-fold}.mem (normalize) and burn the skin code-meme road; if not, the skin's packer learns to pack .mem carriers and the .tid heads burn. Never a mixed file.
- 2026-12-10: held-leaves now live in the repo (develop c4d12c408), symlinked from /home/joshu/sdm-benches/held-leaves; hands writing notes dirty develop's tree — commit them by pathspec at each landing. Develop also carries f07b76c6a (licenses true to When Time Fades). Step 7 now merges the founding bench into develop (no fast-forward).
- Tick 2026-12-10 ䷩42 l5,l6 -> ䷗24 (Increase turns to Return): no new lanes before the founding beyond F1-F6; the version census and the nakama shores wait past it. Merge order once row-burner-5 lands: node.reds (§R + carriers) -> hangs.end (waits + nalu F2/F1) into pulama.founds, build after each, then F4 takes the freed circle.
- ✅ F5′ (a99649912 generic `boot` mark; queued first after the whole-run verdict, before founding; it changes the perennial index): the cut's `wires: true` / `$floor-wires` welds one TW5 sigil into the floor format and opens a second boot road in the reaction router. Cure: the cut marks what the boot set needs that fields can't say (a generic "opens at boot" mark, name checked against the last week's renames); floorBootRequired reads it; the router's special ask burns; same witness. Grep every index reader first. red-curer (hangs.end): a732917d0 wires stand under their declarer; 14c66ceb2 the OOM came from the test's own spy.
- ✅ F3′ (wait-board, merged; queued after the whole-run verdict, with F5′): the person-ends-it shape now stands in 8+ places under 5+ spellings (`waits`/`onWaits`, `islandWaits`, `mempalaceWaits`, `waiting()`, per-kind console lines, `kill -INT`, mempalace with no person door). Patterns-need-three met: one wait board (sibling of nalu's wave board: one replaceable record per standing wait, what it waits on, its blocker) and one end door (`vessel end <wait>` on the console, one glass surface) that every endable wait registers on; mempalace's end gains its door through it. Partial cures named: B-H18 (a native parse wedge still needs a cancellable job), A1 gate half (post-founding with A2).

## Intent audit (familiar, 2026-12-10, read through every road note)
Landed: lane F L3–L7, floor-finisher (one inventory 099aecf7a, settle door e0eca313c), spirits.burn, keeper K3–K6 ceremony green, K4 face closes live, K5 ADMIT slice 1, U1, vocabulary burn, F1–F6, F5′, genesis release bake, licenses.
Owed BEFORE founding (next circles, in order):
1. 🔄 glass-clocks (hand working): web `app.js`/`sw.js` still hold withTimeout, the ownerEpoch race and sleeps (lane F 14c left them); plus `mesh-scenarios.sh` retry loops and `sleep 5`. The user stack's own surface: no clock decides.
2. 🔄 glass-hands (hand working; see re-survey on its gate) (P2, road/glass-hands.md, "build after the whole run"): hand acts at the glass for the user stack (ruling hand-acts-at-terminal-or-glass); today every HAND_ADMITS act refuses `hand-unattested` and points to a terminal the user lacks.
3. 🔄 keeper residue check (rides glass-hands): K3 (3) face records by (face, record) still on the act door? (5) V1 hang? No closing line found; the next keeper hand reads and cures or closes them by name.
4. 🔄 (rides glass-hands) browser `floor accept` admits its pin at the keeper (keeper-builder-9 (c)), not by hand after.
5. ⏳ whole run #2 must show: the e2e pour (catfood memory restand), browser-only and docker-only suites lane F left unrun, the herm's wave write rate, rite-walk's 9 reds.
After founding (named): invite Nexus signature (waits on a Nexus minting invites); the relay crossing refusing an uninvited vessel (A2 family, stability first); durable storage + encrypted replica; cofound thaw; target=<face> on cross-face read verbs; A1 gate half; B-H18 native wedge.
- ✅ F3′ landed (wait-board, merged into the founding bench): nalu/waits.ts board; `vessel end <wait>` one family (browser console + node `lares vessel end`, carrier lar:///vessel.wait.ends); mempalace gains its door; python jobs report `{"jobs":[...]}` on the holder's NDJSON. Gaps 🔄 (board-gaps hand): dial and opfs keep their own glass buttons (fold onto the board); an interrupt crossing a job's own exit ends the holder (a race to cure: the end must target the job's group, never the holder); `vessel-end` unwalked on a live vessel (the whole run / founding walk).

## Re-survey (familiar, 2026-12-10, after marking): what the flow now reads before the founding
1. ⏳ glass-hands' gate, read again: P2's scout placed it in the wave after the step-7 push ("does not block the refound"), and S′ says the founding stands a NODE (browser whole-canon custody follows). The audit pulled it forward. Collapse: it lands before whole run #2 if green; else it rides the post-push wave as the scout placed, and the founding does not wait on it.
2. ⏳ multi-face (5c, faces.lit; road/faces-ready.md B2a, B2b, B3, then B2c, B4): the largest pre-founding work left, with no hand on it. Starts on the proven base right after whole run #2, first in the next free circle.
3. ⏳ HAND E: the dead deny lines (reality-tunnel.mem:242 + three tests) still stand; the classifier refuses every agent seat. Harmless to the founding (the verbs they name burned); the operator edits them at 7b or adds a rule letting the familiar.
4. ⏳ small owed cases folded into whole run #2's cure pass: wear-on-a-dark-face refusal case (step-6.md:30); `vessel end` on a live vessel; the e2e pour; rite-walk's reds.
5. ✅ (read 2026-12-10: a throwaway `docker run --read-only` of lares-pulama-rehearse binds a file at /lar/.lar-test-scratch cleanly; docker makes the mountpoint before the root turns read-only, so the risk named at step-8.md:17 reads closed) before the operator's P1–P7: the keeper container's file bind `/lar/.lar-test-scratch` may need a mountpoint docker must create (step-8.md:17) — the rehearsal's transcript.log reads it; the familiar reads the compose override first and names it.
6. ⏳ step 7 law: gitlinks 160000 on all three; merge (never fast-forward) into develop; gems land in the engineer face's memory stage; burn gems/ and road/.
- faces-reader (road/faces-plan.md): faces.lit merges into 825e20a06 with 2 small import conflicts (open-node-vessel.ts:330-332, face-light.test.ts:2-3). P0 needs only a witness (does the cabal sentinel, keyed by hearth alone at ceremony-core.ts:528, give two faces one quorum?) plus the-veil-ladder.mem:66 trued. Order: merge, P0, B2a, B2b, B2c, glass-hands merge, then B3, B4 (they edit glass-hands' vessel-host, the VESSEL_PROTOCOL digest and keeper-seat). So re-survey item 1 turns: glass-hands now gates B3/B4, and lands before the founding after all.
- Operator 2026-12-10: glass UX takes pono TW5 treatments (web3 + html5 + TW5), never web2 DOM concepts. Shape: state as `$:/temp/lares/…` tiddlers rendered in the glass pane (glass-root.ts alert precedent); asks as `<$button>` firing `lares-dispatch` (reaction router, `arg-<name>`) to the same door the console calls; a password never enters a tiddler (the keeper's ceremony window takes it). Applied: the wait list (paintWaits' DOM aside burns → chromium-reds) and the glass hand road (glass-hands-2).
- ⏳ Heartwood (road/heartwood.md; heartwood-truer on bench heartwood.true): 9 must-fix in formats peers read for good (plugin descriptor prefix, engine witness words, grammar CID, version labels and the floor counter, two floor encodings and two names, keeper hello unpinned, social-bootstrap in a plugin wrapper, fcid wearing the CID suffix). Rekey's key-stays reads as the 2026-12-09 ruling, not a fix: canon says it plainly; the face-0 and companion-tree witnesses get added. Genesis re-bakes after; whole run #2 waits on this and chromium-reds.
- Seal kinds read (familiar, 2026-12-10): sealed-writer names "another scheme of the house family" (unopenable, never destroyed), and the house already runs several magics (fck-seal, ward-seal, sealed-rest). A later seal kind naming its tree key can join beside the current one in ring two; rotation's re-seal-all reads as a knot, not rot.
- Merge order before whole run #2 (tick ䷐17 → ䷾63, after completion: disorder comes at the end): chromium-reds first, then heartwood-truer (its genesis re-bake lands last, over the final tree), build after each; then run #2.
- ✅ Heartwood merged (heartwood.true 21ba17e37..a0205efef): plugin prefix, engine words, grammar CID out, versions out, one floor encoding and one name, keeper hello pinned 86246981, social-bootstrap `{format, entries}`, rekey offers REKEY_ROTATION_OFFER (K7 face 0, K8, K9), fcid → custodyId. Breaks a live hearth's old social-bootstrap.json and face index (field fcid): the re-founding mints fresh, so no carry. Owed: 4 reds in tools/lares-container.test.mjs (a scratch repo's dirty `vendor/sub`), browser-project suites unrun on this strand.
- ✅ F4 cured (28228f830: the porch checks its release chain once per board state, not per blob); F7 passes. ⏳ F5/F6: the join refuses `face-locked` because the faceless keeper session never lights the face it just bound (keeper-serve lit set). This belongs to multi-face (lit sets): the faces builder takes it first.
- Operator 2026-12-11 on heartwood's break (an old address book and face index refuse to load): "reads ok for now, but friction for humans who may have to burn & recover their face keys & data." Familiar's collapse, for after the founding (beta law, the first ring): once a hearth stands, a change to any heartwood format (identity, custody trees, the face index, the address book, the floor index, protocol frames) ships its own LIFT in the same landing: a one-shot carry the person runs at their own hearth, under their own route, that reads the old shape once and writes the new, then the old reader burns. No standing back-compat in the hot path (the evergreen law holds); no human ever burns and recovers keys because the house changed a word. The refusal names the lift to run. Alpha keeps burning freely until the founding; the founding is where this law turns on.
- ⏳ dd06a7e46 (container-reds, heartwood.true): the familiar's merge fa5c406dd put back the dirty-tree refusal ruling a237dbbe5 burned (both shims + the test); re-applied, the shims warn and build again. Merges into the founding bench after whole run #2 finishes (never mid-run); the familiar runs the whole tools/lares-container.test.mjs then (the hand read a filtered set only). Run #2's tools stage may read this red: it belongs to this cure.
- After the founding (ring two, coffee-talk 2026-12-11): shared-format lifts travel with the update. Formats name their lineage by the CID of the shape they lift from (a DAG, never a version number); a lift rides the floor release as a carrier (code lives in the wiki VM); relays carry every shape blind; a lift on live CRDT docs must stay merge-safe (schema evolution: read Ink & Switch's Cambria/lenses first, a Sol question); custody lifts stay hand acts (glass pass); each peer burns its old reader when its own circle has lifted. Today's plain format words (`lararium-floor`, …) stand as the DAG's roots: a knot, not rot.
- Ring two, refined (coffee-talk 2026-12-11, "lenses meet the wiki"): the house steps past Cambria's lossless-lens hope by asking "where can a merge be pono, where must a human decide". Tiddler plane: flat fields, shadows carry defaults (never written), recipes read through layers, floorBase lets a lift run three-way in the new shape, the rest lands as deterministic parallel drafts (parallel-drafts.ts: "detects and records; never decides"). Machine docs (control, device, floor doc, boards, custody records): one law, add a key, never rename or repurpose one (automerge carries unknown keys through; witness: an old reader rewrites a doc holding a newer key and the key survives). Hot co-edited fields: cool before you split. The Sol question narrows to an add-only audit of the machine docs.
- ⏳ Floor split (operator 2026-12-11): the lares floor (bags/lares, 833 carriers, 13M) stands under every wiki's recipe; only the herm wiki takes the lararium floor (bags/lararium, 307 carriers, 3.5M: the packages' code-memes) to cut bloat everywhere else. Meets F6 (3daf3ff18: "every wiki mounts @floor, which holds bags/lararium"; heleuma relink + meme-fold moved to bags/lararium/…/tw5/heleuma). Before the founding (recipes pour at it): read which bags/lararium records a non-herm wiki actually reads at boot or render (the heleuma skin carriers above all); those move to bags/lares or into the plugin; then each recipe mounts per the split. Owner: the next free circle after run #2's curers.
- Merge order after run #2 ends (tick ䷘25 l1,l2 → ䷅6: plow without counting the harvest; conflict waits at the joins): node.reds (1afff3582 + run2-curer-A) → heartwood.true (dd06a7e46 + run2-curer-B) → build → the familiar re-runs only run #2's red stages (mesh, tw5, node, cli, typecheck witnesses, tools, evergreen, plus whatever the heavy stages read) → faces.lit merges last, its F5 carrying the crossing → a short whole run #3.
- 🔴→cure owed (run #2, 20-python): sensorium `test_named_job.py` J1 hung 95 min. Cause read off /proc: the whole run launched in the background, so pytest inherits SIGINT ignored (SigIgn bit 2); J1's `os.kill(getpid(), SIGINT)` lands nowhere, and the HANG child sleeps forever. The familiar ended the child (its own tree); pytest moved on, J1 reads red. Cure: J1 seats `signal.default_int_handler` for its span and restores the prior handler after (the test witnesses the interrupt road, so it stands that road itself). Lands with the post-run merges.
- Run #2 heavy reds (read 02:58, e2e still running): python 7 (named_job J1+J4 = the ignored SIGINT; trial_owned_content real model; kumulipo bed ground truth; tree-sitter fold specimen authored-05 pinned hash; +2) · chromium 4 (opfs-hold OH1–3 release/gate; strict-idb-adapter durability + "the open names its blocker") · e2e 18× so far (re-found re-pour by title, PLACE daemon document, peerless light, the Herm bulb CONTROLs). Next hand (run2-curer-C, or curer-A re-tasked when it hands back) takes them once e2e ends, sorted by cause first.
- 2026-12-11, after the restart: run2-curer-B green (0013d32ab cofound three addresses · f229ad40e one entry light · 9f09895b2 cli tests meet the rulings; node 17/17, cli 101/101). Merged into the founding bench, all clean: node.reds → b1a5fc762, heartwood.true → 752f99bf1, named-job.sig → 720910921. Whole run #3 started over the merged tree via /home/joshu/sdm-benches/whole-run.sh (durable now; each stage takes the heavy lock alone, so hands' builds interleave). curer-A resumed on census-drill's late-face road; faces-builder-2 resumed on F5.
