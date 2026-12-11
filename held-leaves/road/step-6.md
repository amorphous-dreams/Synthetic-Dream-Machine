# Step 6 seed ~ WHOLE run (scout-four, 2026-12-09; read-only; nothing here was executed)

> Trued 2026-12-11 (walk batch 9): the heavy-job law and "familiar alone runs the whole" BURNED (operator 2026-12-11; the Forge sprites hold that kuleana). Whole run #2 rides CI's full battery plus the held-out dispatch on the founding bench; this seed keeps its build order and suite list as a checklist.

## Law
(burned; see above) Scratch LAR_ROOT per suite worker is automatic (tools/vitest-scratch-house.mjs); no docker, no ~/.lares writes.

## Build order (bench: /home/joshu/sdm-benches/pulama.founds)
1. `pnpm build` (= `pnpm -r build && node tools/stamp-build.mjs .`)
2. If the TW5 core is missing: `pnpm --filter @lararium/tw5 build:tw5-vendor`, then rebuild tw5.
3. `pnpm --filter @lararium/node build:genesis` (= tw5 build:plugin + tsx scripts/build-genesis-island.ts)
4. Commit regenerated stamps/genesis ONCE; confirm `git status` clean after a second `pnpm build` (stamps stable).

## Suites (each: `pnpm --filter <pkg> test` = vitest run; run one package at a time)
- @lararium/mesh, @lararium/keyhive, @lararium/tw5, @lararium/node, @lares/cli, @lararium/browser, @lararium/mempalace, @lararium/sensorium (names per each package.json; also memetic-frame, web have `test`). All-in-one alternative: `pnpm test` (= `pnpm -r --workspace-concurrency=1 test`).
- Also: `pnpm --filter @lararium/tw5 test:sigil-alignment`; `pnpm typecheck`, `pnpm typecheck:witness`, `pnpm typecheck:tests`.
- Tools: `node --test tools/*.test.mjs` (CI runs named subsets, e.g. .github/workflows/e2e-shards.yml:148, held-out.yml:213-218; the full glob is the whole-run reading).
- Witnesses: `tools/bcc-witness.sh` (verifies every carrier's block check with built verifyBcc; only `mismatch` fails); `pnpm witness:founding|memes|contract|parity|domains|deps|rite|roundtrip`; `tools/tree-clean-witness.sh` last (any write into the tracked tree reads red; build output regenerated BEFORE it).
- Gitlinks: `git ls-tree HEAD TiddlyWiki5 automerge-repo VSCode-TW5-Syntax` must read 160000 on all three (now: TiddlyWiki5 ea94ca840, VSCode-TW5-Syntax d165aa621, automerge-repo 0684b996a, each 160000). Vendor symlinks use skip-worktree (memory bench-vendor-links-skip-worktree).
- Then rehearsals alone: held-leaves/rehearsal/refound-rehearse.sh (green every PASS), pulama-found-rehearse.sh is the operator's hand.

## Known hand-only reds (not blockers): P2 two houses export/import, the keep rite, W1, W2 (REFOUND.md road 3).

## Stale-against-the-founding-bench: CUT / REFACTOR candidates
(grep of packages/*/tests and tools; judge in context, line numbers at pulama.founds HEAD)
- CUT after floor C1: packages/lares-cli/tests/found-names-the-canon-lay.test.ts:15-41 (pins `canon: {laid:false...}`, `vessel lay canon=true` in found.ts, plus `wear 0 pour=true` ordering); lay-burn-manifest already lists it BURN.
- CUT/REFACTOR (floor): packages/lares-cli/tests/kukulu-reads-the-lag.test.ts:7,13,112,145,186,319,411 (`vessel lay canon=true` holdings leg; keep ~60 lines bench-lag cases 226-250); lay-holdings.test.ts, lay-road.test.ts, floor-drift-live.test.ts per manifest 3b.
- REFACTOR (LIT-COLLAPSE, `pulama admit` is image-only, per-face lock/light): packages/lararium-node/tests/pulama-admit.test.ts:132 (`/pulama admit/` refusal text); pulama-hoala.test.ts:269,279 (`lares pulama admit` hint); kukulu-offer.test.ts:91 (doc says admission "for the one face"); pulama-face-lights.test.ts:9,89-91 (already F3-style: `--admit` and face-form refuse, keep); packages/lares-cli/tests/rite-command.test.ts:257 (hint `lares pulama admit`); posture-plan.test.ts:6 (`--admit` flag; REFOUND bans --flags); device-admit-reads-the-resolved-island.test.ts:261 (`init.ts --admit`).
- REFACTOR (`LARES_PULAMA=0` founding gone; pūlama founds from env route): packages/lares-cli/tests/house-config.test.ts:62-63 (last-line-wins parse still valid; keep unless the env var burns); unlock-under-pulama-asks-nothing.test.ts:178.
- REFACTOR (`wiki init` road: a leaf's disk declaration mints at the pour, no hand init): lares-cli/tests/wiki-init-holds-the-mint.test.ts:1, realm-cmd.test.ts:13 (RC4 `wiki init --realm`); lararium-node/tests/realm-leaf-membership.test.ts:57, watch-core.test.ts:657; lararium-keyhive/tests/wiki-retire.test.ts:5,26 and slot-doc-resolver.test.ts:10,276-281; lararium-node/tests/e2e/floor-user-wiki-refuses.test.ts:30, lit-face-home-wiki.test.ts:132; tools/browser-ci.sh:115,122,217,283 + tools/browser-ci.test.mjs:234,240,411,425, tools/floor-unlock-door.test.mjs:8 (CI walks `wiki init` by hand; still valid for non-leaf wikis, trim only if pour mints those slugs).
- KEEP (already match): wiki-leaves-pour.test.ts:121, wiki-compose-system-slug.test.ts:146-151 (assert `wiki init` NOT named).
- `wear` pour expectations: lares-cli/tests/wear-command.test.ts:299-316 and wear-carrier-takes-flags.test.ts:4 (pour=true reads outcome; verify with A's wear.ts edit and wear-on-a-dark-face refusal, new case owed); persona-new-pours.test.ts (A changed it).
- `vessel lay canon=true` elsewhere: tools/lares-container.sh:74,2185 comments cite `light --admit` (stale prose); tools/rite-walk/steps.mjs (`lares vessel lay apply=true yes=true`) keeps (mirror leg); tools/house-canon.test.mjs:92,102 ("next: lares vessel lay") REWIRE.
