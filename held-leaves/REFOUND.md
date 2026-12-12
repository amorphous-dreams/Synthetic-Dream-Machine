# REFOUND ~ the one-operator Nexus alpha re-founding

The one plan. Every brief points here; where any other note disagrees, this page rules. Each step carries a seed (`held-leaves/road/step-N.md`: where to read, where to change, residue, stale tests, run, watch).

## The house this founding stands up
- `$LAR_ROOT`: `hearth/` (identity; holds `pulama/`) · `faces/<pet>/` and `realms/<pet>/` (owner roots: `wikis/<slug>/`, `repos/`, …) · `config/` · `sensoriums/` · `library/` · `workspaces/<name>` · `forge/` · `cache/` · `run/`. Law: CLAUDE.md; `lar:///ha.ka.ba/lararium/mesh/founding-runbook`.
- A NEW identity: no held-over CRDT docs.
- Canon: the floor. Canon reaches every wiki lazily by CID from a manifest beneath; CRDT holds only live edits above it (`meta.floorBase`; a write equal to the floor clears). No lay step anywhere. Design: `held-leaves/reorg/floor-design.md` §14–17.
- The disk declares what pours: every leaf mints its wiki at the pour; faces of one human seat in every household realm by default; `config/share.tid` only narrows.
- The pūlama founds from ONE human route: one password at the keeper seals the vessel and every face and lights them all. The vessel never holds the route.
- Faces have one reach state, LIT: a lit face may be worn, and its wikis reach AI seats and CI tools. `pulama lock <faces…>` darkens chosen faces live (bare `lock` darkens all); `pulama light <faces…>` relights from the human route; `wear N` rotates among lit faces and refuses a dark one by name. `pulama status`: sealed · lit · worn per face, plus one image line.
- ADMIT names image trust alone: the founding's light, `pulama light admit=true`, kūkulu's lei (no terminal); `pulama unadmit <digest>` revokes.
- Each slot re-keys alone: `pulama rekey vessel|N`.
- Ingest is idempotent: stamps merge LWW and never draft; floor-equal bytes write nothing.
- The CLI stays minimal and follows the pūlama: `found` at the root (one spelling everywhere), `vault unlock` gone, no `--flags`.

## Hands and laws every stream carries
- Claude spirits commit their own slices (source only). Terra streams cannot commit; they leave groups and a progress file.
- Parallel streams allowed (operator 2026-12-09). The "one heavy job / the familiar runs tests" law burned 2026-12-11 as broken-alpha catma; the Forge sprites take its kuleana.
- Sol (Codex `gpt-6.1-sol`, two launches approved 2026-12-09) takes the large or deep-thinking work (operator). Sol-1: close the floor's design gaps (floor-design §18). Codex cannot commit in a worktree; the familiar commits.
- Slice big steps; each slice lands green (build + its per-file tests) and commits alone, so partial progress lands.
- Builds MAY rewrite generated files (genesis/**, plugins/**, *.generated.ts, src/generated-tw5-version.ts, island-protocol-manifest.mem, build-stamped .mem hashes, heleuma-*.tid); never stage them, never restore them.
- No clock decides · no back-compat: burn old code, tests, carriers and prose, write fresh · no new env vars · no new guards · name=value params, never --flags · a new verb only where another leaves · only the human route gates kapu acts · L-Prime comments · canon .mem edits get `lares meme normalize` · never --no-verify, git stash or force-push · gitlinks read 160000.
- Never touch ~/.lares or docker from a stream.

## Steps (each stream: read this page and PROGRESS, take the next open step, read its seed, land it green, tick it)
1. LIT-COLLAPSE on `pulama.founds`: the face model above, built and tested; callers, help, carriers and runbook trued.
2. FOUNDING-BENCH GREEN (DEFERRED by the operator 2026-12-10: no founding rehearsal reruns until every build step lands; the trued harness runs once in step 6): rebuild `pulama.founds`; `held-leaves/rehearsal/refound-rehearse.sh` alone; cure each red (judge harness vs code against `tools/census-drill.test.mjs`) until every PASS.
3. FLOOR on `floor.burns`: C0.1–C0.5, C0b, C1–C5 DONE; its condensed design lives in `gems/design/the-floor.tid`.
4. MERGE `floor.burns` into `pulama.founds` (one bench from here); rebuild; the rehearsal's canon wait and step 2b true to the floor; green again.
5. CLI MINIMAL BURN on `pulama.founds` (seed lists every cut, caller and test).
6. WHOLE: one build, genesis, every package suite, tools, bcc, then refound-rehearse.sh (its first run since the deferral; cure reds there); gitlinks 160000.
6b. o-takiage BEFORE the re-pour (operator 2026-12-11): the dry run per family over the 985 old-era kahua/ tiddlers (refound/otakiage/gems.md + course-fates.tsv), the 82 citing tiddlers repointed first, stream digests and feedback folds where three share a rule; it lands in the stage before the founding ingests it.
7. PUSH: merge the bench into develop (--no-ff, one visible join) (push note trued); land `gems/` (INDEX.md names each title) into the engineer face's memory stage and true w26-floor-lane; then burn `gems/` and `road/`.
7b. PRE-REFOUND TIDY (operator 2026-12-10, just before the founding walk, after the step 7 push, landing on develop in its own commits): clean the engineer face's memory stage (fold, burn, or re-home stale memory; the claude-memory tag included); clean the SDM repo: auto-poured canon (what the pour writes back into tracked bags/ and wikis/, kept only where canon wants it), the elyncia and sdm wikis (game-fiction homes: where they live, what pours them), a light reorg of repo files; and the "dogfood" burn: the house says catfood/catfooding (test:e2e:dogfood, tools/dogfood-proof.sh, tests/e2e/dogfood-*, canon and comments). A scout reads and proposes first; each move gets the operator's look before it lands.
8. THE OPERATOR'S HANDS (refound-disk.sh RAN 2026-12-12 (go=true plus a resume past a stray realms/ dir) and burned; its sensorium removal stands: the live sensoriums hold bled-over test data) (deny list reserves these): `held-leaves/rehearsal/pulama-found-rehearse.sh` P1–P7; `held-leaves/road/refound-disk.sh go=true` (dry run first); `tools/lares-container.sh build` → `lares found hearth=true name=<pet0> chair=<chair> faces=<pet1>,<pet2>` → `lares up` → `lares persona new 0|1|2 name=…` → census; then P2, the keep rite, W1, W2.

## Landing guides (from the 2026-12-10 coffee-talks and talk-stories)
- Perennial, not annual: this founding aims to be the last; whatever crosses the gap grows rings for good. So 7b (the tidy) works as a real gate, not a chore: auto-poured canon, game-fiction homes, stale memory and old vocabulary (including dogfood and the table metaphor) get sorted before the seed crosses.
- Faces govern easy reach, never total access (operator 2026-12-10): the worn and locked face decides what a stream reaches by default; no census wall check, no anxiety about disk.
- Rings never un-grow, except where we cut them: before refound-disk.sh, the custody and identity homes get their backup (hearth/vessel/custody + hearth/identity); confirm the walk names it.
- Dirty trees build (operator 2026-12-10): the Kahu works inside the repo among projected bags and wikis, so a dirty tree warns and still builds, tests and runs; no flag, no env var; beta may revisit.
- The exit stays cheap: the node's burn fall-back (a face whose tree leaves drops to its floor record) gets one run after W2, never during the first walk.
- Clockless all the way down: no landing between now and step 8 adds a sleep, a poll or a retry-until-timeout; the keeper's reset cure lets the owner speak.
- Cold read before the walk: road/cold-read.md (Sol, no briefing) names the joints most likely to break; each top joint gets its cheapest check folded into the whole run or the census.

## PROGRESS
- [x] 1 lit collapse (lend-keeper)
- [x] 3 floor (floor-builder 1–5 + finisher; Sol-1 gaps; Sol-2 release, woven by seam-weaver); deferred past founding: G6 sparse overlay, browser live swap, `offer promote`'s live-canon write
- [x] 5 CLI minimal burn + residue (cli-burner 1–3); dead deny entries in cli/reality-tunnel.mem await the operator's direct word
- [x] 4 merged: eaccd41d6 on pulama.founds (floor + release + founding, one bench)
- [x] 5b operator approvals (A–D, G–O, Q–S′, F1–F6, F3′, F5′ landed; E stays the operator's HAND; P2 glass hands working) 2026-12-10 (road/step-5b.md): floor conflicts ride drafts + shore verbs and offer promote burn + browser live swap (floor-drafts on floor.drafts); clocks/timers + dead env vars (scout, then Sol designs, builders enact); dead deny entries = operator's hand (classifier refuses agents)
- [~] 5b' (run #1 stopped at genesis; every red cured, genesis re-baked, 9c4cabb84; run #2 follows glass-clocks + board-gaps) whole run on the merged founding bench BEFORE multi-face (familiar, 2026-12-10: multi-face lands on a proven base; a short re-run follows it)
- [ ] 5c browser multi-face lit set (operator 2026-12-10: at the very end, after all of 5b lands)
- [~] 6 whole run: held-leaves/rehearsal/whole-run.sh (folds step 2's deferred rehearsal)
- [ ] 7 · [ ] 8

## After the founding
Sensorium heal · o-takiage (deferred; `held-leaves/refound/otakiage/`) · export/import and release signing at DreamNet scope · ARI cert renewal before 2027-02-10.

## Sources
`gems/` (condensed designs, catmas, rulings; land at step 7) · `road/` (step 7–8 seeds; the push note, step 6 and refound-disk.sh burned 2026-12-12)
- 7b add (2026-12-10): licensing files carry the SDM grant and lineage (gems/rulings/2026-12-10-sdm-name-granted.tid); FTLS recast as a WTF extension under the When Time Fades third-party license — read that license first.
