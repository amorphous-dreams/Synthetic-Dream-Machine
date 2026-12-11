The hand-back request timed out; its request record reads `unanswered`, so I can’t confirm it landed. The `lares msg` request also reads `unanswered`. I did not write a file because this is a read seat. Here is the report content.

# DAM map — `tools/lares-container.sh` (develop e262312f1)

The supplied source was rendered without per-line numerals, so these are broad locator ranges, with section and function names to help locate each shard. The `rebuild` shard crosses the line 1420 cut.

## (a) Shards

| Proposed shard | Lines | Role | Disposition | Reason |
|---|---:|---|---|---|
| Host command contract and compose/environment bootstrap | 1–115 | Public dispatch; resolve house root, env and binds; select compose file. | STAYS-IN-SHIM | Host/container paths and Docker Compose belong at the boundary. Keep dispatch and transport thin. |
| Keep-before-down and owed-keep journal | 116–225 | Invoke host keep, parse receipt, remember deferral. | MOVES-TO-CLI | Domain policy and receipt interpretation belong in the existing CLI keep act. |
| Vessel image, mount and unlock/wear recovery | 226–400 | Observe standing, test key, remember/wear face, recover after start. | MOVES-TO-VESSEL | Readiness, custody, mount and recovery are vessel policy. |
| Revision warning, report bridge and CLI routing | 401–550 | Compare image revision, route CLI, transfer stdin, consume standing report/fallback. | MOVES-TO-CLI | CLI owns standing verdicts. Remove the observe fallback; retain argv/stdin transport only. |
| Fallen-vessel read and census/stop refusal | 551–735 | Read engine-fall files, census, time out, classify held content and prescribe a cure. | MOVES-TO-VESSEL | Census meaning and safe-stop policy belong with the vessel. |
| TTY, pass-through environment, host-chain and signal cleanup | 736–930 | Preserve terminal semantics, forward named env, stop waited compose clients on signals. | STAYS-IN-SHIM | Process and transport mechanics belong at the host/container seam. |
| Workspace/capture bind construction and `up` override | 931–1030 | Validate host paths and construct Compose volume overrides. | STAYS-IN-SHIM | Host bind paths resolve at the host door. Retire superseded workspace forms. |
| Pūlama selection, light/admit/image/closure decisions | 1031–1175 | Select keeper, compare closure, admit image, report skew and recover keeper. | MOVES-TO-VESSEL | Custody/readiness state machine belongs to the vessel or keeper; the shim can relay explicit outcomes. |
| Log preservation and down orchestration | 1176–1270 | Save logs, census before stop, preserve shutdown lines, stop/remove services. | STAYS-IN-SHIM | Docker stop/remove and host log capture are boundary work; move census interpretation out. |
| Image archive build, revision tags, retention and floor gate | 1271–1385 | Export commit/submodules, build image, manage rollback tags/cache and acquire floor. | MOVES-TO-CLI | Build and admission policy belong to CLI/tooling. |
| Rebuild/kūkulu orchestration | 1386–1420+ | Resolve image, down, keeper, admit, up, unlock and resume. | MOVES-TO-CLI | This is the existing CLI rite. `worn_now()` starts at the end of this half and continues beyond line 1420. |
| Floor admission protocol | 1280–1345 (overlaps build shard) | Battery lock, headroom check, run lock and cache prune. | BURN (retired concept) | Retire the shim’s duplicated floor protocol; resource admission belongs behind the CLI build door. |
| Control-document/workbench compatibility | 1–15, 54–64, 931–1030 | Old founding/control-document references and legacy workspace lay. | BURN (retired concept) | Keep one current workspace contract; remove stale control-document/workbench aliases. |
| Keeper lei and duplicate standing roads | 1–15, 226–400, 1031–1175, 1386–1420+ | `lei kui/unstring/show`, `rite hoala`, `up`, `vessel stand` and rebuild partly repeat standing/recovery. | MOVES-TO-CLI | Collapse the act into the existing CLI rite; the rebuild portion crosses the cut. |

**Tally:** 13 proposed shards; 2 burn; 8 move.

## (b) Dead or retired paths

- **Floor** — lines 1271–1385, especially `floor_take`, `floor_give` and `prune_build_cache` (about 1280–1345). This duplicates battery/headroom/lock policy in the shim. Retire it here; if required, keep it behind the CLI build door.
- **Control document / workbench lay** — lines 1–15 and 54–64 name the founding-runbook/control-document and `LARES_WORKSPACE`; lines 931–1030 implement `--workspace` plus `LARES_WORKSPACES`. The source describes both the checkout as cabal workbench and an operator wiki mirror. Choose the current workspace contract and remove stale wording and the single-workspace road.
- **Dash flags** — lines 1–15 document `--capture`, `--workspace`, `build --at`, `rebuild --prior`, `rebuild --image` and `--keep-after-landing`; lines 931–1030 implement bind flags and the build/rebuild sections parse their own flags. The header also advertises `found` and many subcommands as shim verbs. Keep host transport flags only; move build/rebuild/founding semantics to CLI and reconcile flags documented but not parsed in this half.
- **Skew bridge** — lines 401–550: standing-report file plus the older-image `observe_standing` fallback. Retire the second protocol when CLI owns its verdict; preserve one stable result contract.
- **Keeper-lei relics** — lines 1–15, 1031–1175 and 1386–1420+: `lei kui/unstring/show`, return counter and `rite hoala` overlap `up`, `vessel stand` and rebuild. Retire the shim’s parallel waking API once the CLI rite owns it.
- **Duplicate roads to one act** — lines 1–15 and 226–400 (`up`, `vessel stand`, unlock-after-start), lines 1031–1175 (keeper light/admit/restand), and 1386–1420+ (rebuild/hoala). All stand or recover a served vessel. Keep one CLI act; shim performs Compose operations.

## (c) Refusal/cure loops and impossible cures

- **Down from a half-lit vessel** — lines 551–735 and 226–400. `up_verb` continues after keeper-light failure and can leave the vessel at the locked floor. `census_before_stop` then prescribes `vault unlock; down`. Under pūlama custody, vessel-side unlock does not light the keeper and may have no dial session. Name keeper light/admit or the CLI rite before retrying down.
- **Vault unlock under pūlama custody** — lines 1–15, 226–400 and 401–550. The generic CLI route sends `vault unlock` to the vessel, while the contract says the pūlama owns the route and vessel unlock only redials its socket. A credential sent to the vessel cannot cure a dark or unserved keeper. Route explicit unlock to pūlama or name the keeper-light cure before asking for a credential.
- **`LARES_PULAMA` note repeats on each new-root invocation** — lines 78–101. If env-file `LARES_PULAMA=1` names the old `LARES_HOUSE` while environment `LARES_HOUSE` names a new root, every shim call prints the ownership note. It is informational and has no one-time cure. Report once at root selection or silently select the new house’s custody.
- **Unanswerable census cure loop** — lines 551–735. The unread census cure says read logs, then down again; a still-wedged vessel repeats the census. Hand-stop admits memory is unknown. Make the dead end explicit; do not suggest retry as cure.
- **Report-unread loop** — lines 401–550. After success, `unread` says run `vessel stand`; that route can observe the same CLI contract and return `unread` again. Name a concrete diagnostic/restart outcome rather than repeating the read.

## (d) First three cuts, smallest first

1. Delete the `LARES_PULAMA` mismatch warning branch (lines 78–101); retain deterministic per-house mode selection.
2. Remove the shim’s legacy observe fallback (lines 401–550): one CLI result contract, no report-file plus observe second road. Keep file/stdin and Compose transport.
3. Extract census classification and cure selection (lines 551–735) behind vessel/CLI stop authorization; leave bounded Compose execution and stop/remove in the shim.