# Migration crud inventory, 2026-11-29 (migration-crud#1, a read: nothing changed, moved or deleted)

Read against origin/develop 8295c3588 after a fetch. Verdicts: BURN / KEEP (live reader named) / ASK.
Frame: the operator ruled "heal by re-founding fresh, no scaffolding for one-time migrations". The house now stands in the homes layout (`~/.lares/hearth/vessel` holds `custody/`, `replica/`, `daemon-owned/`, plus journal and pointer files; the 2-char flat shard dirs no longer stand there).

## Section A. Code and canon

| # | path / file:line | what it carries forward | verdict | blast radius |
|---|---|---|---|---|
| A1 | tools/hearth-homes-move.mjs (165 lines) | the one-time hand move of the flat vessel pile into custody/replica (`apply=true`, `prune=true`, `ids=`) | BURN | no importer, no test, no package.json or workflow entry (git grep names it only in its own header and fate-storage.mem:54). Delete with A2 in one landing. Outside the repo: the house memo `kahua/memory/research/vessel-homes-by-fate` names it as mandate (ASK whether to leave that memo as history). |
| A2 | bags/lararium/ha.ka.ba/lararium/mesh/fate-storage.mem:54 ("No migration code in the vessel. The old pile ... moves once by hand through tools/hearth-homes-move.mjs") and the `#/rites` it cites | the hand-move rite as canon | BURN (rewrite the bullet: a fresh house founds the homes; an old hearth re-founds) | one meme; check `tools/` reference witnesses after the edit (the tool path stops resolving). |
| A3 | packages/lararium-node/src/vessel-homes.ts:23-30, `storeLayout()` "flat" branch | tells a store with 2-char shard dirs and no homes apart from a founded one | KEEP | a FRESH vessel root never takes it (custody/ or replica/ stand, or the dir stands empty and reads "unfounded"). The branch serves the daemon worker stores: open-daemon-vm.ts:196 (`<storageDir>/daemon`) and :216 (`<storageDir>/daemon-owned`) rest in plain automerge-repo layout, and `tools/opened-store.mjs`, `sensorium-cohere.ts:58` (capDir) read such dirs. |
| A4 | vessel-homes.ts:37-42, `docHomePath()` flat fallback (`under(storageDir)`) | same | KEEP | live readers: store-integrity.ts:14 `docStorePath` (doc-load-probe.ts:340,473; doc-load-probe-child.ts:59) and about 12 daemon-store tests (daemon-vm-storage-accounting, quarantine-stays-held, engine-fall-holds-back ...). Burning it needs the daemon stores to found homes first: out of scope. |
| A5 | doctor.ts:22-27 + `enumerateFlatDocs` (29+) | lists a flat root when no homes stand | KEEP | same readers as A3 (sensorium-cohere, tools/opened-store.mjs:29,66, runDoctor). `enumerateFlatDocs` also walks each home, so the function stays regardless. |
| A6 | packages/lararium-node/tests/resting-repo.ts:44-50 `restsFlat` | opens an already-flat store flat, "a daemon worker's daemon/ or daemon-owned/, read offline" | KEEP | a test helper with 33 importing files; daemon stores still rest flat. Not migration. |
| A7 | vessel-homes.ts:7-8 header ("so the homes never collide with the flat prefix pile beside them") and :23 comment | prose about the old pile beside the homes | BURN (true the comment: a daemon store rests flat; no pile stands beside the homes) | comment only. tools/evergreen-boundary.mjs scans narration words; keep the rewrite free of "legacy/old/previously". |
| A8 | bags/.../node/open-node-vessel-dam.mem:106-122 ("three re-derivations of by fate or flat") | a design gap: three copies of one predicate | KEEP | live cure plan for one `storeLayout`; not crud. |
| A9 | genesis/unbaked.json machinery. The file no longer stands (`ls genesis` reads cas, seed.json). Readers: packages/lararium-node/scripts/build-genesis-island.ts:328-332 (rmSync of the retired file); tools/genesis-parity-witness.sh:22,80,142 (a RETIRED red if the file reappears); tools/browser-weld/weld.mjs:378,401,427,428 and mirror-read.mjs:11,31-35,46,57-59,111-120 (`unbakedSources`, the `unbaked` parameter of `styledReadings` and `contentReading`, always `[]`); tools/browser-weld-mirror.test.mjs:7,39,68-91; tools/lane-pick.mjs:32 (generated-files list); tools/bench-hand.test.mjs:92-102 (`generatedOnly` fixtures) | a declaration file the floor bake retired; every reader now reads "absent" | BURN | weld.mjs and mirror-read.mjs are one pair: the weld calls the readers, so edit weld.mjs first. The mirror test file loses its unbaked cases only (keep the styled and content cases). lane-pick and bench-hand lose one row/fixture each. genesis-parity-witness.sh loses the block lines 22-30, 80 and 142-143. Memes naming it (11 files under bags/, e.g. controller-handoff, d2-port-lane, g15-refold-lane, i1-intent-lane, k15-wave-b-lane, mixed-model-swarm:233 "A moved plugin source runs witness-all since genesis-parity reads DRIFT until unbaked.json", next-path-scout:235, genesis-island:69) are lane docs; true the live law (mixed-model-swarm:233) and leave dated lane memes as history (ASK). |
| A10 | bags/.../mesh/answer-home.mem:42-47 | pointers to `packages/lararium-mesh/src/control-home.ts` (`standControlHome`, `readControlHome` ...) and the suites control-home.test.ts, control-home-custody.test.ts | BURN (the file no longer exists: `ls` fails) | prose only; line 28 ("No control document stands in the vessel") stays. |
| A11 | tools/placement-residency-witness.mjs:56 (census that no source names the burned control document's id) | a burn guard | ASK | alpha rule "remove guards, never flag them": likely BURN; run the witness first to see whether it still gates anything. |
| A12 | packages/lararium-browser/src/open-browser-vessel.ts:815,867,870,919,1032,2926; browser-fleet-root.ts:167; tests browser-device-daemon-seal.test.ts:11, lit-face-slots.test.ts:4,8 | speak of "the control document" the daemon's lease and device slots rest in | ASK | not read through: the words may name the live daemon document, not the burned vessel control doc. Needs a reading before any burn. |
| A13 | packages/lararium-node/src/pulama-keeper.ts:68 and pulama-hand.ts:129,156,266-310 (`KEEPER_LEI_STANDS`, `keeperLei`) | the keeper lei | KEEP | live floor constant with a test seam; not a relic. |
| A14 | packages/lares-cli/src/keywords.ts:24,84; parse-args.ts:17,37; refusal tests fewer-front-doors, fold-flags-refuse-by-name, help-flags, keywords, laws/affordance-examples-parse | `dash-flag-burned` refusal of `--flag` | KEEP | a live refusal that names its cure; it carries no bridge. The skew-bridge branch left no code (git grep finds no skew bridge in src or tools). Burning the refusal would turn dash flags into unknown-arg errors: a grammar change, so ASK only if the operator wants it. |
| A15 | packages/lararium-node/src/boot-fault.ts:11-26 (`SERDE_SKEW_EXIT`, `isSerdeSkewFault`, cure `lares vessel rite rebuild`) | dependency-bump serde skew recovery | KEEP | recovery for any future bump, not a one-time crossing. |
| A16 | packages/lararium-mesh/src/spirit-stack.ts:72-79,124 `LEGACY_SEATS` + `seatedCap`; tests spirit-stack.test.ts:36,80, spirit-shrine.test.ts:229 | seat-prefix to cap table named "legacy" | ASK | live reader `seatedCap` (spirit-stack.ts:124). The name says old; the table may be the standing rule. Read before renaming or burning. |
| A17 | tests with "legacy" shapes: lararium-mesh/tests/nexus-seal-seed.test.ts:80, realm-bag.test.ts:61, device-delegation-retirement.test.ts:14-32, device-delegation.test.ts:159-166; lararium-node/tests/device-admit-carries-persona-kel-in-session.test.ts:79 | fixtures proving a retired bare-`sealEpochCid` / epoch-free shape still verifies or refuses | ASK | each pairs with src that still reads the old shape; a fresh house never mints it. Under "remove guards in alpha" these are candidates, but each burn takes the src reader and its test together. Not read in depth. |
| A18 | bags/.../mesh/founding-runbook.mem; custody.mem:350 (`founding-runbook#/carry-across-refound`) | git grep finds NO hand flat-to-homes step in the runbook | KEEP (runbook) / ASK (custody.mem:350) | the runbook already carries no migration step. custody.mem:350 describes carrying across a re-found; the new ruling (re-found fresh, no carry scaffolding) may retire that section: needs the operator's reading. |

Not crud, listed so nobody burns them: sensorium.test.ts `legacyContent` (a path fixture), lararium-sensorium fixtures, plugin JSON "legacy" strings, packages/.shelf notes.

### Proposed burn order (develop keeps building; callers before callees, tests with their code)

1. Canon-only landing: A2 (rewrite fate-storage.mem:54), A10 (answer-home.mem:42-47), A7 (vessel-homes.ts comments). No code path changes.
2. A1: delete tools/hearth-homes-move.mjs in the same landing as step 1 (nothing imports it; the meme edit removes the only reference).
3. A9 in this order: (a) tools/browser-weld/weld.mjs (drop UNBAKED, `unbakedSources`, the `unbaked` args) together with mirror-read.mjs and its test browser-weld-mirror.test.mjs; (b) tools/lane-pick.mjs:32 and tools/bench-hand.test.mjs fixtures; (c) tools/genesis-parity-witness.sh retired-file red; (d) the build-genesis-island.ts rmSync; (e) the meme prose (mixed-model-swarm:233 first). Run `tools/genesis-parity-witness.sh` and the browser-weld mirror test after (a)-(d); the bake script change needs the controller's bake only if the plugin bundle moves (it does not).
4. ASK rows (A11, A12, A16, A17, A18) wait on a reading; each takes src and tests together.
5. A3-A6 stay until the daemon worker stores found homes; then burn A5 flat walk, A4 fallback, A3 branch and A6 helper branch in that order (callers first).

## Section B. Scratch and house residue (sizes by du; nothing deleted)

Standing now: ~/.lares-next is gone; ~/.lares reads 92M (fresh house); old worktrees from the 20:53 inventory (canon-follows, collapse6/7, runbook-heal, kahua-digest, homes-kahua, control-*, skew-bridge, rite-tend*, molt-keeper, wave-memegraph, agent-a4523/ab20) no longer stand: they were burned. Still standing: bulk-delete (1.1G, 1 dirty file), clocks-decide-nothing (324M), founding-heal (324M), rehearse-ws (324M), tend-and-waves (324M, 1 dirty), homes-read (512K dir).

| # | path | size | verdict | why |
|---|---|---|---|---|
| B1 | ~/.lares-prior-2026-11-29 | 1.5G (hearth 847M, cache 581M, projections 48M, pulama 1.9M, sensoriums 240K, config 56K) | KEEP-UNTIL the operator's word | the prior house with identity and sealed words; the re-found stands on a fresh one. |
| B2 | ~/.lares-scratch/rehearse-ws (worktree, detached e262312f1, clean, in develop) | 324M | BURN | founding-heal's rehearsal worktree. |
| B3 | ~/.lares-scratch/rehearse-house, rehearse-home (holds .lares), rehearse-tools (drive.py, walk1.log, up1.out) | 548K, 12K, 36K | BURN | the rehearsal house and drivers; glance at walk1.log first if lore matters. |
| B4 | ~/.lares-scratch/founding-heal (worktree spirit/founding-heal fedbd9096, clean, in develop) | 324M | BURN after the operator confirms the heal landed | the house stands re-founded; commit is in develop. |
| B5 | ~/.lares-scratch/bulk-delete-seats: dam-founding-1 (1.5M, final.md 20:45), dam-shim-p1 (540K, 20:49), dam-shim-p2 (580K, 20:45), founding-scout (2.8M, 19:35), terra-1 (1.3M, 15:21) | 6.7M | BURN | each final.md exists and was read per the brief. |
| B6 | bulk-delete-seats/face-wake-1 (588K, final.md 21:49), dam-shim-1 (216K, no final.md), dam-shim-head.txt | 0.8M | KEEP | two codex seats still run (pgrep: two `codex exec SEAT-MARKER live`); leave these. |
| B7 | ~/.lares-scratch/bulk-delete (worktree spirit/face-wake-cures cde760924, 1 dirty) | 1.1G | KEEP-UNTIL face-wake-1 lands | live seat's worktree. |
| B8 | ~/.lares-scratch/clocks-decide-nothing (cde760924, clean, in develop) | 324M | BURN | landed; "stop-cookie-flush-probe" commit stands in develop. |
| B9 | ~/.lares-scratch/tend-and-waves (06f0ca0c7, in develop, 1 dirty, untracked .followup/) | 324M | ASK | the 20:53 note asked for a read of .followup/ first; still unread. |
| B10 | ~/.lares-scratch/homes-read (dir, no worktree) | 512K | BURN | homes-by-fate read notes, landed. |
| B11 | ~/.lares-scratch/refound-rehearsal-20261120T213337-2851256 | 583M | BURN | the Nov 20 rehearsal; the re-found has since stood fresh. (ASK carried from the earlier note; the ruling now covers it.) |
| B12 | ~/.lares-scratch/hearth-before-loop-fix-2026-11-23, hearth-before-restart-2026-11-22 | 183M + 162M | ASK | old hearths with identity; B1 already holds the prior house. |
| B13 | ~/.lares-scratch/flat-ash-2026-11-21 | 128K | BURN | "flat" ash of an older crossing. |
| B14 | ~/lares-aside-2026-11-19 (39M), ~/lares-identity-aside-2026-11-20 (1.9M, mode 700) | 41M | ASK | identity material; operator's word. |
| B15 | ~/lares-notes tonight's logs: kukulu-*.log (11 files), floor-gate-*.log (46 files), together 9.0M; plus founding-heal.log, founding-heal-walk.sh, main-build.log, raise-now.log, gf-rebake.log, skew-bridge.log, nalu-*.log, provision-*.log | about 9.5M | BURN the landed gates (floor-gate-homes-*, -skewbridge, -sweep2, -tendwaves*, -unwalled, -wavememegraph, kukulu-skew*, kukulu-oldrite, kukulu-next*); KEEP kukulu-heal*.log, kukulu-lit.log, kukulu-swap.log, founding-heal.log until the operator reads the heal | evidence of the heal; the rest served their gates. |
| B16 | ~/lares-notes/o-takiage-2026-11-29.md, this file | small | KEEP | the lists. |
| B17 | scratchpad /tmp/claude-1000/-home-joshu-Synthetic-Dream-Machine/5bbead2c-50c8-49fe-a4d1-0fd98e24591e/scratchpad: 289 entries, 80 *.sh waiter/runner scripts | few MB | BURN the *.sh; friction-backlog.txt (8.8K, 22:41) BURN (landed in the course per the brief); checkout-before-restore.patch (9.6M) + .status ASK | the session's scratch clears itself, but the scripts name rites now burned. |
| B18 | docker images: lares-founding-heal:e262312f1 and lares-surface:rev-e262312f1257 (one image a334dc27ac48), rev-fedbd90965f4 (2f7fd80125f3), rev-9cb0bd3ba714 (2f7dc1a00dd5) | 2.64G nominal each, shared layers | BURN | no container uses them; the running pair uses lares-surface:local (a5f667f10ea9). |
| B19 | docker: lares-surface-pulama-b-1 (Exited 28 h) and image rev-5abb2114fc42 (5c2350928d10) | 2.64G nominal | BURN after the operator's word | the split's second pūlama; its state sits in the prior house (B1). Remove the container first, then the image. |
| B20 | docker: lares-surface-lares-1, lares-surface-pulama-1, lares-surface:local | | KEEP | running. |

### Burn-script draft (the operator runs it; review first)

```sh
#!/usr/bin/env bash
# migration-crud 2026-11-29 : BURN rows only. Read each line before running.
set -u
cd /home/joshu/Synthetic-Dream-Machine || exit 1
S=$HOME/.lares-scratch
SP=/tmp/claude-1000/-home-joshu-Synthetic-Dream-Machine/5bbead2c-50c8-49fe-a4d1-0fd98e24591e/scratchpad

# B2, B8 (B4 only after you confirm the heal landed: uncomment)
for w in rehearse-ws clocks-decide-nothing; do git worktree remove --force "$S/$w" && echo "removed $w"; done
# git worktree remove --force "$S/founding-heal"
git worktree prune

# B3, B10, B11, B13
rm -rf "$S"/rehearse-house "$S"/rehearse-home "$S"/rehearse-tools "$S"/homes-read \
       "$S"/refound-rehearsal-20261120T213337-2851256 "$S"/flat-ash-2026-11-21

# B5 (final.md read); leaves face-wake-1, dam-shim-1, dam-shim-head.txt
rm -rf "$S"/bulk-delete-seats/{dam-founding-1,dam-shim-p1,dam-shim-p2,founding-scout,terra-1}

# B15: landed gate and rite logs (keeps kukulu-heal*, kukulu-lit, kukulu-swap, founding-heal*)
cd "$HOME/lares-notes" && rm -f floor-gate-*.log kukulu-skew*.log kukulu-oldrite.log kukulu-next*.log \
  raise-now.log main-build.log gf-rebake.log skew-bridge.log nalu-*.log provision-*.log
cd /home/joshu/Synthetic-Dream-Machine

# B17
rm -f "$SP"/*.sh "$SP"/friction-backlog.txt

# B18 (no container uses these; the running pair uses lares-surface:local)
docker rmi lares-surface:rev-fedbd90965f4 lares-surface:rev-9cb0bd3ba714 \
           lares-founding-heal:e262312f1 lares-surface:rev-e262312f1257

# B19: only after the operator's word
# docker rm lares-surface-pulama-b-1 && docker rmi lares-surface:rev-5abb2114fc42
```

Not in the script: B1 (prior house), B6, B7, B9, B12, B14, the checkout patch, kukulu-heal logs.
