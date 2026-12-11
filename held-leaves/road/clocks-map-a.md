# clocks-map-a ~ the clock removals in mesh · node · keyhive · lares-cli · tools · compose

> ✅ LANDED (familiar 2026-12-11): every hard clock this map names burned through lane F (L3–L7), lane S and Sol's F1–F4 bands, merged into the founding bench; the person-ends-it waits stand on one wait board (F3′). Kept for the record; burns with road/ at step 7.

Gathered by clock-map-a (2026-12-10) for a cold reader. Gathering only; the HARD flags name a question, never a verdict.
Law read: `held-leaves/gems/design/clockless.tid` (patterns H E D C P S + tells), `bags/lares/ha.ka.ba/lares/api/pono/servo.mem`.
Trees: `pulama.founds` (bench/ahi-nalu/pulama.founds.once) for history; file:line reads from `node.reds`
(bench/ahi-nalu/node.reds, 11 commits ahead in scope: 83c18802d, c9ccc93e4, fd238c64a and others).
Source: `git log --since=2026-12-01 -i --grep='clock|timer|deadline|timeout|window|clockless'` over the scope (88 commits),
then the removed lines per commit (setTimeout / Date.now / AbortSignal.timeout / *Ms / deadline). Paths below are relative
to the checkout root. Pattern letters follow clockless.tid.

## Easy ~ an owner speaks, or a count stands in (one line each)

| commit | where now | the clock it burned | what replaced it | pat |
|---|---|---|---|---|
| 4a2df9e0a, fb14c88fd | mesh/src/nalu/coalesce.ts, host-task.ts:43-67 | coalesce window/quiet timers (40/120/24/2000 ms), `Pacing` port | level-triggered key; one host yield folds a burst; a mark mid-run owes one more | D |
| c9e44d039 | mesh/src/nalu/accumulate.ts, servo.ts | max-wait cap, jittered backoff, `tick(nowMs)`, latency servo (adaptGate/deriveGate/adaptDepth, EWMA) | arrival drain, waves of at most depth, √(2λS) on caller-counted units | D |
| 13d97b804, afa6e1775 | (git-nalu, since folded into servo.ts) | crest count, wait = measured span S | crest-owed / raise-owed on engine quiet | D |
| 6c8fe353a | servo.ts:16 `bandHolds` | load flip-flop | Schmitt band, no clock | D |
| 0a1321ab4 | operator-daemon engine pools | per-ask cold timer, `idleMs`, `NAMED_WIKI_ENGINE_COLD_MS` | close on drop / moved seat / island teardown | E |
| 067ff6d70 | mesh/src/sealed-rest.ts:176, node/src/call-heads.ts, shore-verb.ts | ISLAND_ASK_LIVENESS_MS, SEALED_ASK_LIVENESS_MS, SLOT_FILED_BOUND_MS, FLUSH_ISLAND_BOUND_MS, REST_OWED_SYNC_BOUND_MS | correlated answer, `docstore:silent`, port close | H/E |
| 1f22dcac6 | vessel-host.ts, vessel-island-pool-core.ts | EA_SILENCE/STALL_TIMEOUT_MS, mountSilenceMs/mountStallMs (120/360 s) | mount ends on ea, fault, error or exit (see HARD 11) | E |
| 6cf02346a | mesh/src/find-or-throw.ts:14-23 | findOrThrow's 60 s hang bound (refused a 124 s sync) | library's own "unavailable" verdict (see HARD 12) | E |
| d92185d1a | shore-verb.ts, vessel-host.ts, bag-residency.ts | shore still-window, teardown handshake budget, boot-teardown budget, stowage wall floor | each ends on its event; stowage counts touches | E/D |
| 84c784c2a | node/src/bag-residency.ts, node-cas.ts | 30 s stowage sweeper | sweep on realm roll, touch count, hold end, sync end | C/D |
| f25513e4f, 4f8e37c75 | shore-verb.ts | shore flush window | gate breath; reconcile's AbortSignal rides into flush | E/P |
| d7ced1370 | lares-cli outcome-reads.ts, outcome.ts | mine-timeout servo, vessel outcome wait, palace holder per-op timer | answer, caller hang-up, holder exit | H/P |
| 9beaa1b80 | lares-cli verb-call.ts, local-connector.ts, watch-line.ts, share-doors.ts | ask budget, watch hold timer, view wait, share landing timer | correlated answer; socket close reads receipt once (OutcomeUnknown); caller signal | H |
| 63522277f, 5645cf02c | verb-call.ts, local/session-connector.ts | re-send after timeout | one key per call; failed re-send answers outcome-unknown | H |
| 250012980 | lares-cli (34 files) | product clocks across the CLI | events; unevented polls ride `recheck-cadence.ts:9` (see Standing) | E |
| 2c75524f8 (part) | doc-load-probe.ts, doc-census-door.ts, flow-read-face.ts, pulama-holder.ts | load-probe/census sealed bound, flow linger, mempalace call timers, goodbye bound | answers and closes; ids from random bytes | H/E |
| 7e4841cec | node/src/watch-core.ts | `settleMs`, POOL_SETTLE_MS, CLI `debounce=`, COOKIE_WINDOW_MS | one wave per host task; hash gate; cookie answers only on echo (see HARD 7) | D/C |
| e4fba3aa1 | watch-core.ts | catch-up vs wave race on a timer | one queue for waves and exclusive jobs | D |
| 57f8e927a, 3ccbe7e0d | node/src/temp-layer.ts:34-40 | TEMP_ORPHAN_SETTLE_MS, HOUSEKEEPING_PERIOD_MS, tempExpiryDays | writer-gone by pid + start tick; fate alone; clock stamps audit only | E |
| 3c4bbfeb8 | node/src/standing-report.ts | age sweep of reports | shim drops its own; vessel stop clears | E/P |
| f56af8477 | node/src/main.ts:1085-1108 | 2^31 hold tick, shutdown report timer, LAR_SHUTDOWN_BUDGET_MS | ref'ed MessagePort holds loop; each step names itself; second signal cuts (exit 75) | P |
| f76e02d4b, 0e7e6bb76 | node/src/pulama-seat.ts:28,125-131 | FIRST_DIAL_SILENCE_MS, pūlama timer ladder | held pending frame; slot:ask/answer correlated by askId; redial on wear/unlock/socket-name edge (see HARD 10) | H/E |
| 0e7e6bb76 | mesh boot-resolver.ts, wait-handle.ts | boot slot waits (20 lines) | correlated source verdicts; withdraw on port close | H |
| 2248c201f | .github held-out | nightly cron | workflow_dispatch only | P |
| dd710a4a2 | tools/forge-launch.mjs:53-84 | mirror-lock waitMs / deadline | holder release (file event) or death (pid + start tick) (see HARD 9) | E |
| e453037a5 | landing lock (tools) | 30-minute refusal | living holder keeps it; dead frees it | E |
| 6ad46169f | tools/forge-reap.mjs | age-based reaping | seat/marker pids and the forge's claims | E |
| d92b9ea64 | tools/forge-launch.mjs | readiness probe typed timeout | probe's own answer or the asker leaving | H/P |
| 719ac06b2 | tools/pronaos-live-witness.mjs | `timeoutMs` | ready, exit, error, cancel signal | E/P |
| 4548ab52a | tools/cli-release.mjs | help-exit timeout | child exit | E |
| 01718f7fd | tools/capability-probe/control.mjs | page timeout | none (see HARD 14) | P |
| 3b89ddb98, e28595d4c | tools/shows-press.mjs, floor-owes.mjs | PRESS_BOUND_MS, four spawn timeouts; owes-door timeout | child close and door answer; outer runner cancels (HARD 14) | E/P |
| 479752079 | tools/rite-walk.mjs, image-leg.mjs | every helper `timeout:` (37 lines) | frames, exits, log lines | E |
| 2a42e31db, b8a7438b9 | tools/mesh-scenarios.sh:155-182 | five verb-answer polls, SECONDS deadline, `sleep 5` | `held_until` on service logs; known gaps `reads_once` and declare | E |
| 8ab03d97c | tools/browser-ci-join.mjs, browser-ci-smoke.mjs | SMOKE_TIMEOUT_MS, timeoutMs | exchange-dir watch wakes the leg (smoke itself unrun on bench) | E |
| 6b2f4c3e3, 7741d7fee, c1f190f78 | tools/evergreen-boundary.mjs | (ratchet exceptions for burned clocks) | exceptions drop as lines burn; clock count 34 | — |

## HARD ~ each names why a cold reader should look closer

**1. Gate and dial silence: both sides wait on the other (5492179a3, c9ccc93e4).** `mesh/src/face-gate.ts:672` races the
exchange against `socket.closed`; `face-dial.ts:111` and `:260` race the dial against `socket.closed`. GateDeadlines and
both dial deadlines burned. The gate sends no refusal to a stranger (face-gate.ts header), so a refused honest dialer hears
nothing and holds until a person withdraws; the gate holds the socket until the dialer closes. c9ccc93e4 had to add
`withdrawOnSilence` (node/tests/flow-floor-rig.ts) to make the node suites end, so the suites now prove the hand's
withdrawal, not the house's. Question: liveness vs safety (FLP / partial synchrony); a silent refusal plus no deadline
leaves mutual silence as a stable state. Stale comment: `node/src/face-gate-server.ts:25` still says "at its lapse".

**2. A count bounds sockets, never their dwell: slow-loris (5492179a3).** `face-gate.ts:403` `MAX_PENDING = 50`;
`face-gate-server.ts:76-78` MAX_SOCKETS 1024, MAX_STRANGERS 256; `:33` "Silent/refused sockets retain their bounded place
until transport closure". TCP keepalive (`node-dial-socket.ts:20`, armed at `face-gate-server.ts:376`) ends only a
half-open peer; a live attacker kernel answers keepalive, so 50 sockets that never send a first flight fill the pending
table and every later dialer draws `pending-full` (`face-gate-server.ts:394`). The count bounds memory, not time; the
attacker owns the dwell. Needs: admission/backpressure theory, or a cost the dialer pays per held seat.

**3. Walker carry: a locked key answers nothing (9d6781cc3 -> 83c18802d).** `mesh/src/walk-carry.ts:206` `fetchAnswer`
holds until bytes, `missing`, channel close or signal; `withinMs` and `answerFor`'s timer burned. 83c18802d taught the
hearth to say `missing` (`node/src/hosting-carry.ts:361`), but `:357` keeps "A locked key still answers nothing", so a
fetch against a locked hearth holds while the channel stays open. Also `walk-client.ts` `hostingActOn` lost its
`withinMs` (waits for the doc to sync with no end). A hearth on an older build never says `missing`. Silence here stands
as "still pending"; only close/withdraw ends it. Reseal path (`walk-carry.ts:146`) moves only on `missing`.

**4. Persona KEL pull: Promise.all lets one herm hold the whole pull (9d6781cc3, fd238c64a).**
`mesh/src/persona-kel-drop.ts:357` awaits `Promise.all` over every herm per name; `:332` claims "a hanging request keeps
holding on that herm alone", which the code does not do (deposit at `:314` uses `Promise.race`, pull does not).
PERSONA_KEL_DROP_DEADLINE_MS (5000) and `AbortSignal.timeout` burned; `:280` `fetch` now carries only a caller signal, so
the effective bound moved into undici's own headers/body timeouts (substrate S, defaults unread here). This road carries
vetoes and heals: one withholding herm stalls a leaf's KEL fold. A test that proves less: the deadline-plurality case burned.

**5. Carriage stops following a peer whose channel closes; no anti-entropy (9d6781cc3).** The 30 s jittered pull
(`incommensurablePullMs`, `LAR_PULL_MS`, docker-compose.mesh.yml) burned. Now `carriage-caps.ts:362-363` pulls once at
stand, then on `onChange`; `flow-read-client.ts:217-232` `followHeads` returns on `recv() === null` and closes, firing no
listener. A peer that restarts, or a heads frame lost while the channel stood down, leaves this vessel unconverged until
some other peer moves or the vessel restarts; a first pull that fails at boot never repeats. Pattern E says a dropped peer
stays dropped until a real edge, but no edge here re-dials. Question: CRDT causal stability / gossip anti-entropy without a
clock (e.g. pull on the next verified contact from that peer, or on topology change).

**6. CLI store door: a count of polls stands in for a timeout (250012980, 9beaa1b80).** `lares-cli/src/store-door.ts:336-338`
ends the wait as `RequestLost` after two reads where the seat names no hold (`met.held === undefined && !interactive`, or
held-then-not); `:352` the same for `holderGoneReads >= 2`. Reads run every 200 ms (`port-control.ts:207,212`
`waitForResource`), so "twice" reads as a ~400 ms window in which silence becomes an answer. A seat slow to record its hold
draws RequestLost on a busy box. Tell: a count that measures time by its cadence.

**7. Watch drain: the settle window also guarded torn writes (7e4841cec).** `node/src/watch-core.ts:65` lets the wave's hash
gate decide; `settleMs`/POOL_SETTLE_MS/`debounce=` burned. The settle window absorbed duplicate notifies (a clockless.tid
tell) and also let an in-place, non-atomic writer (an editor, a `cp`) finish; one host task now reads a half-written file
and the hash gate sees a real change, so a torn record can land as a wave. Separately `:19`, `:335`: on dead inotify (WSL2
/mnt) the host stands `unechoed` and reads nothing live until the close seam's catch-up; a known gap that declares itself.

**8. Docker's stop grace SIGKILLs the "never timed" flush (standing; S pattern deciding).** `docker-compose.surface.yml:260`
(lares) and `:475` (herm) `stop_grace_period: 20s`, `:440` forge 10s. `node/src/main.ts:1085-1108` and
`lares-cli/src/port-control.ts` ~:180 hold the daemon's exit "never forced, never timed", yet kūkulu's restand stops by
compose stop (`lares-cli/src/rite-kukulu.ts:287` `STOP_FLUSHES_LINE` names the 20 s and the mirror debt it leaves).
The substrate here does more than report "did not complete": it ends the flush. Clockless.tid S forbids turning silence
into success; this turns slowness into a kill. Same family: compose healthchecks (`:272-277`, `:371-378`, `:506-510`) gate
`service_healthy` (capability-probe.yml:64) by `timeout`/`retries`.

**9. Mirror lock: a foreign host always reads live (dd710a4a2).** `tools/forge-launch.mjs:42` `if (rec.host !== host)
return true`; the owner record carries `hostname()` (`:35-36`). A forge container recreated takes a new hostname (container
id), so a lock its prior life left waits forever; every waiter names the holder once (`:71`) and holds. The pace at
`:96` (`paceMs` 1000) re-reads only the kernel's word. Question: lease vs fencing token; ownership that survives a host's
death with no clock.

**10. Pūlama redial rests on a directory watch (0e7e6bb76, f76e02d4b).** `node/src/pulama-seat.ts:28,130-131` a dropped
session composes the floor and records `pulama-disconnected`; it re-dials on a wear/unlock act or a socket-name edge
(`watchPulamaSocket`, `:333-339`). `:338` closes the watcher on `error` and nothing re-arms it; inotify across bind
mounts / WSL may never fire. Then custody waits on a person's act. Liveness carried by a human, by design (E/P), but the
silent watcher death leaves no named state.

**11. Island and worker asks: a wedged worker holds forever (067ff6d70, 1f22dcac6).** EA silence/stall budgets and
mountSilenceMs/mountStallMs (120/360 s) burned; mount ends on ea, fault, error or exit only. A worker in a tight wasm loop
neither answers nor exits; the vessel boot hangs until a person's second signal (`main.ts:1105`, exit 75). boot-wait.ts
prints "still awaits" every 10 s (annotation). Local, not remote, so P carries it; question whether a local failure
detector by progress count (heap/ops moved) belongs here, as breath-health does for compose.

**12. findOrThrow trusts the library's own verdict (6cf02346a).** `mesh/src/find-or-throw.ts:14-23`: resolves on delivery,
refuses only on `unavailable` from every source. A connected peer that never answers a request keeps the handle
`requesting`; whether automerge-repo (the symlinked fork, outside this scope) still carries its own request timeout
decides whether the clock burned or moved into the library. Cure that may have moved the clock elsewhere.

**13. Accumulate: causeless refusals hold until a person retries (c9e44d039).** `mesh/src/nalu/accumulate.ts:8-11,233`
a refusal with no `retry.cause` rests HELD until `retry()`; with a cause it rejoins only when the cause key reads
different at a drain start (`:177`). A transient fault whose key never changes never retries on its own. The held set
sits outside `maxDepth` (`:109` counts the pool only), so it grows without bound; `breathingGate` sets maxDepth = ∞
(servo.ts). Question: backpressure — what sheds load when the reserve has no floor.

**14. Tests and tools that now hang instead of reading red (3b89ddb98, e28595d4c, 01718f7fd, 8ab03d97c, 479752079).**
Each burned bound leaves an open ask "for the outer runner to cancel". The outer bound now sits in GitHub
`timeout-minutes` (e2e-shards.yml:53 = 50, held-out.yml matrix) or a person; on a bench nothing ends it. mesh-scenarios
cured this with `reads_once` for known gaps (tools/mesh-scenarios.sh:179-182); the others did not. A test that proves less:
a hang reads as no verdict, and the clock moved into CI. Also `TCP_KEEPALIVE_MS` (`node-dial-socket.ts:20`) moves dead-peer
detection to kernel probe defaults (~11 min Linux), and a browser WebSocket gets none (named gap, `:18`).

## Clocks still standing in scope (src, non-test)

| where | what | decides? |
|---|---|---|
| lares-cli/src/recheck-cadence.ts:9 | `recheckAfter(ms)`, the named poll spacer; users floor-gate.ts:232,408, port-control.ts:190,212, mempalace.ts:236 | paces only; but see HARD 6 (count × cadence) |
| lares-cli/src/mcp-aho.ts:12-14,140 | respawn backoff `firstMs` doubling to `capMs` | yes, a retry ladder E forbids; it paces respawns |
| lares-cli/src/store-door.ts:156,319 | PROGRESS_CADENCE_MS 15 s "still waiting" line | no (display) |
| mesh/src/boot-wait.ts:44-67 | BOOT_PACE_MS 10 s "still awaits" line; Date.now span | no (annotation) |
| mesh/src/host-task.ts:43,67 | `setTimeout(…,0)` as last-resort host yield | no (a task seat, zero delay) |
| mesh/src/island-repo.ts:246 | readMs / islandLoadMs annotations | no |
| mesh/src/vessel-island-pool-core.ts:1031,1164 | `cooledAt` (performance.now) on cold slots | read out by a getter; no caller found in src deciding by it |
| node/src/engine-meter.ts:129,293,304; main.ts:247 | ENGINE_METER_TICK_MS interval; "doubling wait" to find the instance; smaps read reused "a few seconds" | logs ceiling marks; the cache reuse decides freshness |
| node/src/temp-layer.ts:40 | `systemHousekeepingClock` Date.now | audit stamp only |
| node/src/disk-projector/write.ts:20-21 | gapMs ≥ 1000 prints MEASURE | logs only |
| node/src/uds-channel/seat.ts:46,762,894 | landed/read/admitted annotations | no |
| node/src/node-dial-socket.ts:20 | TCP_KEEPALIVE_MS 30 s | substrate; ends half-open sockets (S) |
| keyhive/src/share-apply.ts:225-440 | performance.now span logs | no |
| keyhive/src/cabal-realm-ceremony.ts:134 | founding charter takes Date.now | stamp in a signed charter (testimony) |
| docker-compose.surface.yml:260,440,475 | stop_grace_period 20/10/20 s | yes (HARD 8) |
| docker-compose*.yml healthchecks | interval/timeout/retries/start_period | yes where `service_healthy` gates (capability-probe.yml:64) |
| tools: capability-probe/app.js, sw.js, held-out-steps.mjs, browser-weld/*, forge-launch.mjs:96 | page/probe waits, lock pace | mostly pace; browser-weld and capability-probe not read closely |
