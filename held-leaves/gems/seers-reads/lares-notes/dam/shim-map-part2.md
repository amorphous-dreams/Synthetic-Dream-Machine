# DAM map: `tools/lares-container.sh` lines 1421–2845

**Line-number note:** The pasted excerpt begins at line 1421 and ends at 2845, but its individual lines are not numbered in the message. The ranges below are therefore approximate section ranges, anchored by function names; I have not read the checkout to fill in exact boundaries.

## Shards

| Proposed shard | Approx. lines | Role | Disposition | Reason |
|---|---:|---|---|---|
| Image revision resolution: `prior_revision`, `resolve_image` | 1421–1455 | Select a revision, reuse a kept image, or build one. | MOVES-TO-CLI | Revision policy and rebuild decisions belong with the rite/CLI; Docker operations can remain behind a thin host adapter. |
| Pūlama and image readings: `pulama_status_read`, offers, `print_reading`, `kukulu_reading` | 1456–1725 | Read admission, keeper state, checkout closure, and whether kūkulu needs a hand. | MOVES-TO-CLI | This duplicates the rite’s gate and verdict logic in the shim. |
| Keeper successor and handoff: `keeper_commit_lei`, `keeper_stand`, `keeper_vest`, `keeper_take_fire`, `keeper_settle` | 1726–1935 | Validate and transfer keeper succession, settle interrupted handoffs. | MOVES-TO-VESSEL | The keeper owns succession state and its refusal reasons; the host should only transport the call and its result. |
| Keeper wake, rollback, and admission: `keeper_wake_by_lei` through `admitted_image_or_name` | 1936–2105 | Spend hoʻāla returns, recover keeper code, admit or step back an image. | MOVES-TO-VESSEL | These are custody and admission rules implemented through many host-side status parses and recovery branches. |
| Ho‘āla rite: `hoala_verdict`, `hoala_seat_gate`, `hoala_verb` | 2106–2240 | Walk the keeper, image, vessel, unlock, and face in boot order. | MOVES-TO-CLI | This is a full lifecycle rite, not thin container dispatch. |
| Rebuild orchestration: `stand_house`, `rebuild_verb`, `keep_owed_verb` | 2241–2410 | Coordinate down, keeper changes, image admission, up, unlock, and owed keep. | MOVES-TO-CLI | The shim has absorbed a second implementation of kūkulu and keep sequencing. |
| Pūlama, lei, kahua, nexus, vault, and wear dispatch | 2411–2790 | Forward operator actions; some paths handle TTY capture, terminal input, or post-success face memory. | MOVES-TO-CLI | Keep only the minimal host boundary needed for Compose and TTY transport; move command-specific behavior to its owning CLI or pūlama implementation. |
| Retired overlays and duplicate paths | Across this excerpt | Remove obsolete floor/control/workbench concepts, stale flags or skew handling, keeper-lei relics, and redundant routes to the same act. | BURN (retired concept) | These are not separate responsibilities to preserve as new shards; remove only after confirming their live callers and replacement paths. |

## Dead or retired paths to check

These are candidates named or suggested by this half; the supplied excerpt does not establish that every one is dead. Verify callers before deleting.

- **Floor terminology:** keeper wake, unlock, reset, and hoala messages repeatedly describe a “locked floor.” Check whether this is a retired model or still the CLI’s canonical state name. Approx. lines 1936–2240 and reset section near the excerpt’s end.
- **Control document:** no specific control-document path is identifiable in this half. The large host-side `kukulu_reading` and `stand_house` verdicts may be the surviving replacement for one; confirm against the sibling half and callers before burning it. Approx. lines 1580–1725 and 2241–2345.
- **Workbench lay:** `keeper_commit_lei` reads a local bench verdict from `$HOUSE/cache/bench/$kl_rev.json`, while describing a floor run of `bench-run.mjs` / `bench-gate.mjs`. This appears to be an annotation path; verify the artifact and producer are still live. Approx. lines 1760–1815.
- **Dash flags:** `rebuild_verb` accepts `--at`, `--prior`, `--image`, `--keep-after-landing`, and `--keeper-to`. Check whether rite callers still use each flag, especially the reading-only `--image` and handoff `--keeper-to` paths. Approx. lines 2345–2385.
- **Skew bridge:** `pulama status` calls `warn_pulama_skew` and `kukulu_reading`, adding a shim-generated status bridge. Check whether the warning is redundant with vessel/pūlama status. Near the `pulama status|tessera` case toward the excerpt’s end.
- **Keeper-lei relics:** host-side `leiReady` / `ps_lei` reads and the branch lei gate coexist with `name-successor --lei` and direct keeper operations. Check which interface is current; remove obsolete keeper-lei compatibility paths. Approx. lines 1456–1495, 1530–1590, and 1726–1835.
- **Duplicate roads to one act:** `up`, no-argument `vessel stand`, `rebuild`, and `rite hoala` each participate in stand/wake sequencing; `pulama admit` also has a no-TTY lei route beside hand admission. Identify the one owning path for each act. Approx. lines 2106–2410 and in the final dispatch.

## Refusal and cure loops

- **AI `down` gate with no vessel:** `ai_restand_gate` refuses an AI seat because no vessel stands, then tells a hand to run `down` at a terminal. When the intended state is a half-lit or stopped vessel, that cure cannot make progress. Approx. lines 1530–1565.
- **Ho‘āla stop custody refusal:** `hoala_seat_gate` may stop the rite after keeper light/admission unless this run spent a lei return; its cure is to run the rite by hand. If the seat already completed the allowed light/dial steps but cannot take the data-bearing stop, the rite can leave a partly progressed state for a person. Approx. lines 2110–2140.
- **Vault unlock under pūlama custody:** In the pūlama rebuild path, an unlock failure says to run `tools/lares-container.sh vault unlock all=true`, while the `vault unlock` dispatch detaches the terminal and routes the unlock through pūlama. If the keeper’s dial is unavailable or the vessel remains locked, the named cure can repeat the same path. Approx. lines 2320–2345 and the `vault` case near the excerpt’s end.
- **`LARES_PULAMA` note on every line:** The `lei rite=hoala` refusal explains that this house holds its own custody because `LARES_PULAMA` is unset. If `LARES_HOUSE` names a new root but the environment note still reports the old setting on every invocation, the cure does not address the selected root. This exact repeated note is not visible in the supplied half; verify in the sibling half or shared environment-resolution path.

## First three cuts

1. **Smallest:** remove confirmed-unused rebuild flags and their branches, starting with `--image` if no caller needs the reading-only mode.
2. **Remove duplicate readings:** move the kūkulu verdict and its keeper/image gate out of the shim into the CLI/rite, leaving only narrow Compose and image inspection adapters.
3. **Move ho‘āla and rebuild sequencing:** give the CLI the lifecycle walks and the pūlama the keeper custody rules; retain only the host operations needed to launch containers and carry terminal input.

I attempted the requested `lares msg` hand-back, but the command did not return a response and had to be interrupted. I can’t confirm that the house received it.