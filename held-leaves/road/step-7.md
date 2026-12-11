# step 7 seed ~ PUSH + lift + burn (scout-seven, read only; verify at the push)

## Push recipe (from the checkout, on develop, clean)
Branch bench/ahi-nalu/pulama.founds.once stands 441 commits ahead of develop (2026-12-11; recount at the push), and develop carries its own notes and HAND E b53b90af3 the bench lacks, so a fast-forward cannot reach (`git log --oneline develop..bench/ahi-nalu/pulama.founds.once`).
Read first: `git ls-tree HEAD TiddlyWiki5 automerge-repo VSCode-TW5-Syntax` must show 160000 on all three (develop reads 160000 now:
TW5 ea94ca84, Syntax d165aa62, automerge-repo 0684b996). The bench worktree held 3 unstaged .mem edits (disk-projector-composer,
-settle-word, -write) when read: commit or drop them first.
Gate with &&, never ; :
  git fetch && git checkout develop && git merge --no-ff bench/ahi-nalu/pulama.founds.once && git ls-tree HEAD TiddlyWiki5 automerge-repo VSCode-TW5-Syntax | grep -c '^160000' | grep -qx 3 && git push origin develop
No --no-verify, no --force. If develop moved, rebase the bench, rebuild, rerun suites (land only after the check reads).
Any NEW commit (push note, lift) ends with the two trailer lines from the session reminder (Co-Authored-By: ...; Claude-Session: ...); the merge commit carries them too, and the doors-matcher gets trued at this join (HAND E removed the found deny lines while develop still spoke `vessel found`).

## Push note (road/push-note.md) vs the branch
The note reads STALE: it names refound.ready (strands wave seven, red-mender, house-cartographer, hearth-keeper, forge-keeper,
word-keeper, seam-mender, founding-closer; counts mesh 5990 ... tools 1802). The branch also carries: seams 1 and 3 (pulama founds on
ONE route; the disk declares what pours), keeper verbs (rekey, backup, lock/light, admit image-only), hearth-founder
(b8e23ed4c..f37ebb1e8), cite clearing, lit-collapse, realm-pourer cures, floor.burns merge, minimal CLI burn (REFOUND steps 1-6).
True it from the branch log grouped by strand; take the verified counts from step 6's run; drop the "known uncured lay-canon stall"
paragraph once the floor burn removed lay; drop the closing line "runbook texts still name the hand road" once founding-runbook.mem
#/found reads the pulama road (check). Keep "Known reds, hand alone: P2, keep rite, W1, W2" and "Not proven: real vault, card read-back, pet-names".

## RULINGS LIFT (reorg.md; operator rulings, all 2026-12-09)
Read-only check: the engineer stage ~/.lares/projections/faces/joshua-fontany-engineer/wikis/daemon/ha.ka.ba/memory/rulings/ holds NOTHING
dated 2026-12-09 (latest 2026-11-26-canon-disk-lands-working.tid; nearest kin 2026-11-24-refound-after-molt.tid). Canon home = checkout
bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem (#/fresh-state l.31, 2b l.78, #/found l.146, 11a, 11b) unless noted. Ruling tiddlers: `lares put` to lar:///ha.ka.ba/memory/rulings/<slug>.
1. "realms and faces MAY spawn/own more than one wiki or other resource (thus the realms/forge/repos leafs)." -> founding-runbook tree text + rulings/2026-12-09-owners-own-many.
2. §7 "your leans on the reorg", items 1-8 (pulama state inside hearth; kahua titles NOT burned, o-takiage "chunked by address, with each chunk's burn data-entropy-loss estimated"; cure (a); export/import NOT burned until DreamNet talk story; workspaces/library bind-or-burn; labels to config/; persona order; prior copy kept a full day) -> ONE tiddler rulings/2026-12-09-reorg-leans.
3. "If there are files in the NEW pono evergreen homes of realms/ and faces/ then the founding idempotently ingests. New era governs." -> founding-runbook #/found + rulings/2026-12-09-founding-ingests-idempotently.
4. "we MOVE them from /projections into root /faces and /realms sub-roots. and then projections/ as a dir burns (not as a concept)" -> founding-runbook #/fresh-state (CLAUDE.md already carries the tree; check wording) + rulings/2026-12-09-projections-dir-burns.
5. Stamp law (talk story): created/creator/modified/modifier merge LWW, never draft; compare non-stamp fields; ingest never mints a stamp; dates from git -> disk-projector-core.mem or -write.mem + rulings/2026-12-09-stamps-merge-lww.
6. "a refounding assumes new identity, so NO held-over staged-to-disk CRDT docs; all fresh" (incl. keep-seat.json rm) -> founding-runbook #/fresh-state (strike "keep-seat.json survives every re-found") + rulings/2026-12-09-refound-new-identity.
7. Sensoriums crud from mistargeted tests; heals and re-founds later -> rulings/2026-12-09-sensorium-heals-later (follow-up: find the mistargeted suites).
8. "workspaces/library/ ... -> just workspaces/" -> founding-runbook workspaces text + rulings/2026-12-09-workspaces-flatten.
9. "Stale crud from before the 'canon gets delivered lazily via CID...' cut. Approved ... DEEP YIN re-wiring ..." (laying canon burns) -> rulings/2026-12-09-laying-canon-burns (+ the floor carrier meme).
10. "Cli burn can stay minimal & match our pulama ... intent." -> rulings/2026-12-09-cli-burn-minimal.
11. From REFOUND.md (not reorg.md): "land all this before the founding"; "admit all faces at founding... ocap style"; lit/lent collapse approved -> rulings/2026-12-09-floor-lands-before-founding and -faces-lit-at-founding.
12. reorg.md l.368, "BUILDS well given a clear plan ..." (operator, Terra hands) -> a feedback memory under memory/claude/feedback/.

## Burn list (after the push, once the lift reads back)
(the scratch notes burned 2026-12-10; their gems rest in gems/)
floor-design.md and lay-burn-manifest.md once the floor burn stands (REFOUND "Sources"); rehearsal/run-*/ and scratch.* after P1-P7 read green.
KEEP: road/refound-disk.sh (the operator's hand), rehearsal/ scripts, REFOUND.md (ticks 7; burns after 8), refound/otakiage/ (deferred), backup/.

## 7b(a) The release bake (operator ruled 2026-12-11: "the bake plan stands")
Build-stamped classes: A code-memes (bags/lararium/.../mesh/*.mem source-sha256 + bcc), B plugin outputs (plugins/*.json, plugins/standalone/*.tid + attestations, src/plugin-tiddler.generated.ts), C genesis (seed.json + cas/*), D named manifests. Hands never stage them; CI's quick gate (ci.yml:218) fails on any tracked diff after a fresh build.
1. The tree stops moving (faces.lit, title.guard, canon.trued, triage round two merged; no hand on the bench).
2. Guard read: git status shows only classes A-D. NOTE: the stamper (lararium-tw5/scripts/sync-heleuma.ts:109) hashes the WORKING-TREE .ts, so a hand's uncommitted source edit would bake a wrong pin; this explains the two memes (hearth-roster, uds-channel-seat) that moved on local builds: a dirty or freshly merged source, never a host value (read 2026-12-11: both pins equal HEAD's source bytes).
3. pnpm build; then pnpm --filter @lararium/node build:genesis-release.
4. Every changed path sits in A-D, else stop and read; burn only genesis/cas blobs seed.json no longer reaches.
5. One pathspec commit `lar:///whole.reads-green/release-bake — ...` with trailers.
6. Push the bench; CI's freshness gate reads green.
7. git merge --no-ff into develop.
8. Build on develop; an empty diff, else a bake over the merge (c4f9d32ab precedent).
Between now and step 7: each bench push that moved a stamped source bakes small first.

## Canon drift owed at step 7 (walk batch 6, 2026-12-11)
The nalu canon still teaches burned clocks: `bags/lares/.../api/pono/nalu.mem:100-107` (a "20 Hz setInterval lar-event-bus loop", `LarTickCounter`: no code holds it now), `bags/lararium/.../api/nalu-engine.mem:143` ("a per-URI debounce"), `projection-nalu.mem` ("window GROWS"). REFRAME, never delete (operator 2026-12-11, memory/rulings/2026-12-11-clocks-live-at-the-shore): the tick served browser and UE6 Verse interop, so canon re-teaches it as a causal-island-shore connector dependency (a foreign tick enters as a counted edge, pattern T); everything else trues to H E D C P S and the landed F1/F2/F4 shapes; the remaining setIntervals in code (engine-meter, main.ts heap meter, store-door ticker, boot-wait) pace or sample, never decide; read 2026-12-11: store-door.ts:319 ("THE DISPLAY CADENCE ... decides nothing") and boot-wait.ts:47 (the pacing line, unref'd) both only pace.

## Canon homes still to place (canon.trued Sol, 2026-12-11)
- Dangling old-era cite (walk batch 15): `packages/lararium-mesh/src/doc-census.ts:11` heads its class table `(stable-house#/crud)`; the stable-house research meme burned (its copy readable at develop `e5fc8a5920:held-leaves/gems/seers-reads/stable-house.mem`). The code already carries the five classes whole: drop the cite (course-fates `census-crud-lands-canon`, still open).

The Sol trued 13 rulings' homes and read 8 already true; three name no checkout home: collapse-talk-story, config-rides-tiddlers, sdm-name-granted. Place each at step 7 (talk-story's pono meme; the config/residency carriers beside ProjectionFilter; the SDM namespace grant beside the nakama interop targets), or rule that the stage ruling alone stands as home.
