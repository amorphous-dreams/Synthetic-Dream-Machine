# run/ holds only the dark

`lar:///iris.run.holds-only-the-dark` · stream iris/run.holds-only-the.dark

## The law

A TiddlyWiki house keeps its state in tiddlers. The vessel's islands hold the wikis, and the sprites work as code hands outside those VMs. So `<house>/run/` earns a place only for the moments the house stands dark: a raise (kūkulu), a vessel down, an OOM. In those moments no door answers and a hand still owes its words somewhere. run/ serves as **Iris's outbox** (ten-enactions #9, `iris#/outbox`), and the house keeps one outbox, not two: `packages/lares-cli/src/outbox.ts` at `run/outbox`. A hand outside the VMs that finds the house dark runs its write through the CLI (`lares put`, `lares msg`, `lares spirit ah|hum`). The CLI rests it whole as a `call` or `line` entry that answers `band/owed act/<id>`. The next call that reaches the door pours the entries in the seat's count, and each landed entry burns. A standing house therefore leaves run/ holding an empty outbox and the levers a raise reads.

Three rules follow:

- **An online-only writer keeps no run/ state.** A hook or verb that runs only while the house stands writes its counter, record or log to its tiddler: the sprite's shrine record, the face wiki, or the stream.
- **A dark-time writer writes through the outbox.** Its entry carries its intent whole as a `lares` write aimed at its tiddler, so no writer keeps a drawer of its own. The first call after the stand pours it, and the poured entry burns.
- **Per-raise logs keep by content, never by age.** The porch keeps the standing revision's raise log and one rollback, the way images keep their tags: logs keyed on the heads the house names stay, and every other one burns.

## The writers

The census covers every writer `git grep` finds under packages/, tools/ and the plugin. "Dark" asks whether the file must exist while the house stands dark.

| writer (code) | writes | reads it | dark? | pono home |
|---|---|---|---|---|
| `tools/vulcan-raise.mjs` `keptRun` | `porch/kukulu-<head10>-<stamp>.log`: one rite's whole output | the raise answer (`…/shrine/sprite/vulcan/raise` names the file and carries its stopping lines), the operator | yes: the raise darkens the house | the raise answer record carries the stopping lines; the porch keeps the logs of the head asked, the standing revision (the rollback once the raise lands) and the permanent mark's head. **Enacted.** |
| `tools/porch-keeper.mjs` | `porch/keeper.owner` (pid claim), `porch/keeper.log`, `porch/stand.owed` | the keeper (one per house), `standing-report.ts` | yes: the keeper stands outside the vessel and raises it | `keeper.owner` works as a lock, so it belongs in `lock/`. `keeper.log` works as outbox: its lines drain onto Vulcan's porch stream at the stand. `stand.owed` works as a lever and empties when the keeper runs the owed stand. |
| `tools/lares-container.sh` `stage_mark` | `kukulu-stage`: the revision and the image digest a rebuild staged | the shim's next rebuild of that revision | yes: it carries across a raise | a lever. It empties once the vessel stands on that revision, because the image label then names it. |
| `tools/lares-container.d/keep.sh` (and `.ps1`) | `keep-owed` | the next up (`keep-owed`) | yes: the keep runs at down | `keep-owed` stays a lever. The keep's words land as `$:/status/lares/keep-last` through the host's `lares put` (`rest_through_outbox`), the outbox holding them while the house stands dark. The tee's fifo rests in a scratch dir of the operator's own, never under run/. **Enacted.** |
| `tools/lares-container.d/down.sh` (and `.ps1`) | nothing under run/ | the operator, through the tiddler | yes: it witnesses the down itself | the closing slice and the stand-down lines rest as `$:/status/lares/vessel-last` through the host's `lares put` once the vessel stops; the put queues in the one outbox and the next call pours it into the worn face's daemon wiki. **Enacted.** |
| `lares-hum-hook.mjs`, `lares-hum-run.mjs` | `hooks/hum-hook.log`, `hooks/hum-{arm,exit,compaction}.log`, a `.words` file that unlinks itself | the operator | partly: a dark house refuses the hum, and the log witnesses the refusal | the hum lands on its stream record. A hum that finds no door already queues into `outbox/` (`outbox.ts`, `line` intent), which leaves the log redundant. The log burns once every hum rides the CLI's queue. *Left to stream ink-clerk/the-hook.owes-in-the.house: the SessionEnd hum and the PostCompact hook.* |
| `lares-keep-hook.mjs` | nothing under run/ | the operator, through the tiddler | yes: SessionEnd fires whether the house stands or not | a detached runner runs the keep, then lands its lines as `$:/status/lares/keep-last` through the CLI's put (the outbox holds them while dark). **Enacted.** |
| `lares-spirit-core.mjs` (Stop hook) | `familiar/stop-<session>.json`: the per-session counter | the familiar hooks | **no**: these hooks run online only | the familiar's shrine record or its stream. The unfiled owe pours the same way: the hook runs `lares spirit ah` (or `put`) on the stream, and a door that goes dark mid-session rests that line in the outbox. *Left to stream ink-clerk/the-hook.owes-in-the.house, which cures the unfiled owe and the Stop hook's root resolution.* |
| `reality-tunnel/places.ts` (`lares home tend`) | `reality-tunnel/home/*`: undo records for host files the tend rewrote | `lares home undo`, `lares home verify` | yes: the tend and its undo run on the host with no vessel | these records restore the operator's own files and must outlive a re-founding, so they belong in `config/reality-tunnel/` (house config) rather than in a spool |
| `lares-loads-hook.mjs` | `reality-tunnel/loads.jsonl`: one line per InstructionsLoaded | `lares home verify` | yes: it fires each session start, standing or not | outbox. The lines drain onto the wearing face's tunnel record, and verify reads the record. |
| `outbox.ts` | `outbox/<digest>.json` | the CLI's next door call (the pour), `lares shore list` | yes: this is the outbox | a pour burns each entry it lands, and one whose act already stands (a no-op answer) pours void and burns; an entry the house refuses stays marked HELD. A caller withdraws its own entry with `act=<id> mu=arcana` under the head it sent. `lares shore list` names every entry owed or held, house standing or dark. **Enacted.** |
| `hook-pause.ts` | `hooks.paused` | the capture hooks' guard | yes: a migration or teardown sets it | a lever. It empties at `resume`. |
| `vessel-log-sink.ts` (in the vessel) | `/lar/run/vessel-live.log`, `/lar/run/shore-ash/<YYYY-MM>.jsonl` | `lares shore log` | no: these files live in the container's tmpfs | the daemon face's temp layer already receives each record. Month ash kept in a tmpfs dies with its boot, so it either drains into that layer or burns. |
| `island-breath.ts` (in the vessel) | `/lar/run/breath/<key>.json` | the vessel's healthcheck | no: tmpfs | pono as it stands. A reader off the main thread needs the file, and the file never reaches the host. |
| `temp-layer.ts` (in the vessel) | `/lar/run/temp-layer/audit/<date>.ndjson` | nobody but a hand | no: online only, in tmpfs | the temp layer's own audit tiddler, content-free as now. This takes a vessel put road (next steps). |
| `house-root.ts` / `house_root.py` | names `<root>/run` | every writer above | n/a | the resolver writes nothing. |

## Enacted here

- **The drawers pour as entries** (`iris.the-drawers.pour-as-entries`). The shim keeps no drawer under run/: `rest_through_outbox` (`keep.sh`, and `RestThroughOutbox` in the `.ps1`) lands the vessel's closing slice and the keep's words through the host's `lares put`, which queues in the one outbox while the house stands dark. The keep hook does the same through a detached runner. A pour burns a no-op answer as void; `act=<id> mu=arcana` withdraws an entry; `lares shore list` names every entry owed or held. Proof: `tools/lares-container.test.mjs` (`down-saves-*`, `keep-leaves-its-words`), `packages/lares-cli/tests/lares-keep-hook.test.ts`, `packages/lares-cli/tests/outbox.test.ts`.

- **The porch keeps two raises.** `keptRun` takes `keep` (`keptHeads({asked, standing, mark})`). Before a rite writes its log, every earlier `kukulu-<key>-….log` whose key matches no kept head burns. `hostHands.kukulu` reads the heads before the rite runs: the head asked, the revision the vessel stands on (the rollback once the raise lands), and the permanent mark's head (`config/kukulu-permanent.json`). A house that names neither a standing vessel nor a mark burns nothing, so an unnamed rollback never burns. The keeper's own files stay. No clock decides. Proof: `tools/vulcan-raise.test.mjs` (`a kept run burns every earlier raise log no named head keys`).
- **The outbox answers on its band and pours in order.** A queued write answers `band/owed act/<id>`, plus `base/<base>` where the call named one (`owedBand`, `owedParams`). Each entry carries the seat's count, and the pour replays in that count, never by digest or clock. `iris.mem #/outbox` names what stands. Proof: `packages/lares-cli/tests/outbox.test.ts`.
- **Online-only writers.** Only the familiar's Stop counter writes run/ while running online only, and stream ink-clerk/the-hook.owes-in-the.house holds that cure. The vessel's tmpfs writers never reach the host's run/.

## Next steps, smallest first

1. `keeper.owner` moves to `lock/porch.owner`, since a claim belongs among the locks.
2. **The load log becomes outbox entries.** The loads hook rests each load as a `lares put append=` the outbox queues while the house stands dark, and `lares home verify` reads the tiddler, plus the outbox while dark; `loads.jsonl` burns with its reader. (The down's slice, the keep's words and the keep hook's lines already ride the outbox: enacted at `iris.the-drawers.pour-as-entries`.)
3. A moved base at replay answers `band/void` with its cure rather than holding with the house's words.
4. `reality-tunnel/home/` moves to `config/reality-tunnel/home/`.
5. The temp layer's audit becomes a tiddler. The shore ash drains into the daemon temp layer, or burns.
6. Once the hums ride the CLI outbox, the `hooks/` logs burn (coordinate with the hook stream).

After these steps, a standing house's run/ holds `outbox/` (empty), `porch/` (the keeper's log and two raise logs) and the levers (`kukulu-stage`, `hooks.paused`, `stand.owed`) while they apply.
