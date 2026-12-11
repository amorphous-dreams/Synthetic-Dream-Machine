# Clocks map B ~ browser · web · tw5 · sensorium · mempalace

> ✅ LANDED (familiar 2026-12-11): browser/web/tw5/sensorium/mempalace clocks burned (lane F, glass-clocks 756c68858, wait board + board-gaps); B-H18's native-parse wedge stays named for after the founding. Burns with road/ at step 7.

Gathered by clock-map-b (2026-12-10) on `/home/joshu/sdm-benches/pulama.founds` at `26a01d36d`, for a cold reader. Law:
`held-leaves/gems/design/clockless.tid` (patterns H E D C P S), memory "no global now = attacker owns the clock", servo
`bags/lares/ha.ka.ba/lares/api/pono/servo.mem`. Paths below sit under `packages/`. This map gathers and does not judge deeply.
Mesh, node, keyhive, cli and tools belong to map A. Where a removal here leans on one of those packages, the entry names the
dependency (`findOrThrow`, `wait-handle-door`, the gate heartbeat).

Sources: `git log --since=2026-12-01` over the five packages, with the grep for clock/timer/deadline/timeout/clockless. Pickaxe over
removed `setTimeout|setInterval|Date.now|performance.now|AbortSignal.timeout|time.sleep|timeout=|_MS`. Lane merges `5775f42e1`,
`0537aa885`, `d11d6e124`, `e2e455874`, `8d3f83650`, `f8f2927f8`. Keeper cures `47530f184`, `4638e0365`, `ef901c374`.

Counts: **14 easy · 20 HARD** (the 20 HARD include one entry, H20, that groups the burned tests).

## Easy (one line each)

| # | file:line now | what the clock did | what replaced it (pattern) | note |
|---|---|---|---|---|
| E1 | lararium-tw5/src/tw5-projection.ts:1045 | `COALESCE_MS = 24` window folded wiki change bursts into one frame (fb14c88fd) | `start: "host-task"`: one frame for each host task that moved the source (D) | display only. It decides nothing |
| E2 | lararium-tw5/src/wiki-coherence-projection.ts:165 | `COHERENCE_COALESCE_MS = 24` (fb14c88fd) | the same host-task coalesce (D) | display only |
| E3 | lararium-tw5/src/wiki-corpus-reader.ts:34 | `FOLD_SLICE_MS = 12`: a fold slice yielded after 12 ms by `performance.now` | `FOLD_SLICE_TITLES = 16`: yields after 16 titles (D, count) | one huge title can hold the loop longer (jank, not correctness) |
| E4 | lararium-tw5/src/sovereign-kernel.ts (breath) | `BREATH_INTERVAL_MS = 1000` kept the mount watchdog fed (8018a56bf) | breaths ride events: receipt, stage marks, sync per host task (E) | the watchdog is gone (H4), so a breath now only gives evidence |
| E5 | lararium-tw5/src/talos-gates.ts:114 | backoff, max-wait and maxRetries dead-letter on refused waves (c9e44d039) | a retry waits on its branch's ref moving (C). Depth and retries are unbounded | the inbox holds the reserve on disk |
| E6 | lararium-sensorium/scripts/derived_cadence.py | AIMD window servo over ordinal idle beats, seeded from repour cost (5e037e44d) | `mark()` on capture, `settled(backlog)` at each drained queue (D) | the derive fires when the queue drains |
| E7 | lararium-tw5/src/stay-home.ts:15 | (new) privacy verdict cache | a window by count, never by clock (614606ee9) | it bounds memory and does not need to bound time |
| E8 | lararium-web/src/act-license.ts:11 | `ACTIVATION_MS` window after a `lar:act` stamped by `performance.now` (7e8356c6b) | `navigator.userActivation.isActive` plus one unspent act (P) | the clock moved into the browser's own transient-activation expiry (S, the substrate's own), which the law allows |
| E9 | lararium-tw5/src/island-adaptor.ts:827 | (no clock removed) a draft echo raced a save (f38aae55b) | waits one TW5 `nextTick` (`awaitWikiDispatch`, :719) before it decides again (E) | assumes TW5 dispatches `change` on its next tick |
| E10 | lararium-tw5/src/handler-args.ts, wiki-behavior.ts; lararium-sensorium/src/worldline-kg.ts | ids and temp names minted from `Date.now()` (d7ced1370) | random bytes | uniqueness only |
| E11 | lararium-sensorium/scripts/lares_mcp.py:254 | `MENU_REFRESH_S`: the menu re-read on a monotonic bucket (5e037e44d) | `menu_digest` over each act's bearing and role (C) | |
| E12 | lararium-sensorium/scripts/holder_caps.py:182,189; worldline_io.py:104 | `mine_busy_retry` slept an exponential jittered backoff on `LOCK_NB`. worldline slept `pause` (5e037e44d) | blocking `flock(LOCK_EX)`: the holder's release or its death wakes the wait (E, the kernel) | a holder that stays alive but wedged while it holds the flock blocks every opener (see H19) |
| E13 | lararium-browser/src/browser-genesis.ts:60,130,140 | (no clock removed) a serial fetch of about 9600 blobs (ef901c374) | `GENESIS_CAS_IN_FLIGHT = 32` drain; the first refusal stops new starts (D) | the fetch was untimed before too. A stalled fetch still holds the boot, as it did before |
| E14 | lararium-web/tests/projection-sink-resend.test.ts; lararium-tw5/tests/record-port-listener-timing.test.ts | witnesses read `performance.now` or a 40 ms window (bd7a32934, 0fcd52a1a) | they count the synchronous notify and the event | the witness changed aim and lost no coverage |

Also gone, with the code that carried them: the `AFFORDANCE_DERIVE` subprocess `timeout=300` in lares_mcp.py (b6f60f652, the door
burned), and the mempalace `mine-timeout.ts` EWMA servo (d7ced1370). H15 covers the servo.

## HARD

**H1 · OPFS release waits on the worker's word, with no end** (47530f184, pattern E)
`lararium-browser/src/opfs-hold.ts:51-62`, `lararium-web/src/main.ts:550-563,869`, `lararium-web/src/ceremony/reset-core.ts:228-235`.
Before: the reset terminated the worker cold, and `removeEntry` refused for about 3 s while the engine tore down the handles.
Now: the tab holds `OPFS_HOLD_LOCK` shared until the worker answers `opfs:released`, and the burn takes the lock exclusive.
- A worker that is deadlocked, in an infinite loop, or blocked in a sync access handle never answers. Then `letGo` never runs, the shared lock stays held, and the burn waits forever. The code comment says so: "a worker that never answers keeps the hold".
- `releaseOpfs` also waits on every child island (`releaseChild`, :51). One wedged island anywhere in the tree holds the whole reset.
- `filesFree` calls `locks.request(..., {mode:"exclusive"}, burn)` with no `signal`. `waits()` names the wait, but the code gives the person no way to end it except closing tabs.
- Another tab that is frozen (page lifecycle) or in bfcache and holds the shared lock: does Chromium evict a lock holder or keep it frozen? This needs lifecycle and eviction knowledge.

**H2 · A failed boot's teardown holds the page when an IndexedDB open stays blocked** (d92185d1a, pattern E)
`lararium-browser/src/guarded-boot.ts:31` (`takeDownBoot`), `open-browser-vessel.ts` (guardedBoot caller).
Before: each `thing.down()` raced a 5 s budget. The removed comment named the case: a Repo whose IDB open stands `blocked` "awaits a flush no event ends".
Now: `await thing.down()` with nothing else. The boot lock and the page wait as long as another connection blocks.
- The burned test "a boot that stood a Repo it cannot take down KEEPS the lock and refuses by name" leaves that path with no witness.
- To check: whether IDB `onblocked` ever reaches the code as an event the teardown could read and name (E), or whether the person must reload (P).

**H3 · A daemon island that never acks its shutdown never gets terminated** (d92185d1a, pattern E/P)
`lararium-browser/src/daemon-island-down.ts:1-8`, `lararium-tw5/src/daemon-vm-core.ts:927`.
Before: `shutdown(budgetMs=10_000)` terminated a jammed worker anyway, and the boot step's budget sat 1 s outside it.
Now: shutdown ends only on ack, fault or exit. A worker wedged alive raises none of the three, so `shutdown()` waits forever and the teardown chain behind it (H2) waits too.
- The comment says "the hard kill stays the operator's act (the facade's `dispose`)". No UI or door found in scope that offers that dispose to a person while the wait stands.

**H4 · An island's wake (`ea`) has no watchdog** (1f22dcac6, pattern E)
`lararium-tw5/src/daemon-vm-core.ts:500`.
Before: a 120 s silence window that each breath re-armed, plus a progress-stall budget of 3x that for breathing without advancing (the timer-kick anti-pattern).
Now: the wake ends on `ea`, `fault`, worker `error` or exit. A cold boot that syncs a 22 MB working doc and a mount wedged in a JS loop look the same.
- This is the textbook failure-detector question (an eventually-perfect detector under partial synchrony). The burned stall budget was the only check that told advancing from looping.
- Burned witnesses: the "awaitIslandMsg / openDaemonVmCore ea-breath watchdog" suites (silence, re-arm, stall, named fault).

**H5 · Island and host asks wait forever on an island wedged alive** (067ff6d70, 2c75524f8, pattern H/E)
`lararium-tw5/src/daemon-vm-core.ts:449` (askIsland), `:840` (gate ask), `lararium-tw5/src/wiki-sense-supervision.ts:323`.
Before: `ISLAND_ASK_LIVENESS_MS = 60_000` armed after `ea`, and the wiki-sense `ASK_TIMEOUT_MS = 10_000`.
Now: an ask ends on answer, fault, error, exit, teardown or dispose. The removed comment stated the gap itself: "an island that wedges while alive says nothing, and no event can say never".
- The session's own act, a gate verb, waits on that ask. The page shows no visible pending state that a person could end (P) in the code paths read.
- `catalog-accessor.ts:85,99` leans on mesh's `findOrThrow`, whose `DOCUMENT_HANG_BOUND_MS` also burned (6cf02346a, map A).

**H6 · A silent vessel session stays seated while its tab is frozen or in bfcache** (2c75524f8, pattern E)
`lararium-browser/src/vessel-sessions.ts:32-35`.
Before: an own-monotonic liveness budget with pings at each sweep, dropping after 3 missed sweeps. The burned VS3b witness covered it.
Now: only the session's lifetime Web Lock grant (the tab's context gone) or its close removes it. "A busy or frozen tab stays seated."
- Needs browser lifecycle knowledge: does a frozen or discarded tab release its Web Locks? Discard does (the context goes); freeze does not. bfcache usually refuses or evicts lock holders. What a seat costs while it holds (custody, ports, memory) sets the stakes.

**H7 · A gate dial with no deadline; Reconnect only when "disconnected"** (2c75524f8, 5492179a3, pattern E/P)
`lararium-browser/src/open-browser-vessel.ts:1521` (the `online` edge), `lararium-web/src/live-status.ts:155-160`.
Before: `dialDeadlines(15_000)` lapsed a silent hearth's dial. The gate heartbeat (in mesh, map A) cut a socket that answered no ping.
Now: a dial ends on an answer, a refusal or a socket close. A half-open TCP or WebSocket path (NAT drop, a sleeping laptop) may raise no close for minutes or hours.
- `retry.hidden = snapshot.status !== "disconnected"`: while a dial hangs in a connecting state, the person gets no button. That is a UI that waits with no person able to end it.
- The `online` event fires on interface change only. A dead relay behind a working interface raises nothing.
- Burned witnesses: "a dial draws its own deadline", "A6 ... the dial's deadline lapses", "a socket that answers no ping is cut at the heartbeat".

**H8 · The seat grant's abandon signal has no wire at its only caller** (067ff6d70, pattern P)
`lararium-browser/src/browser-fleet-seat.ts:71`, caller `lararium-web/src/workers/vessel-host.ts:499`.
Before: `SEAT_GRANT_BOUND_MS = 60_000` refused `seat-grant-unanswered`.
Now: the wait ends on a grant, a refusal or `opts.signal`. The `fleet-root:seat` handler calls `browserSeatGrant({ idbName, repo, request })` with **no signal**.
- A door whose planes never sync holds the request forever. Only the worker's death ends it.
- This reads as a hold with no end (a tell named in the law) and needs no deep CS. It may still be easy to cure.

**H9 · The slot wait dropped its verdict grace, a settle window that absorbed a sync race** (0e7e6bb76, pattern H/C)
`lararium-tw5/src/slot-wait.ts:44`, and `sovereign-kernel.ts` (`SLOT_VERDICT_GRACE_MS = 8_000` burned).
Before: the vessel's "no such document" verdict ended the wait only after it had stood 8 s with no inbound port traffic. A doc still syncing could arrive.
Now: the owner's first correlated `absent` ends the wait at once.
- This matches the law's tell: "a settle window that was quietly absorbing" late arrivals. Whether `absent` holds depends on how the vessel decides it (mesh, map A): from causal stability (all peers' heads seen) or from a snapshot of its local store.
- With no peer connected, the old `no-peer` phase re-asked. The new code waits on the query alone (it holds until close).

**H10 · The engine pool never closes an idle engine** (0a1321ab4, pattern P)
`lararium-tw5/src/face-engine.ts:179-205`, `daemon-behavior.ts:288` (`face-drop` drives `drop`).
Before: `idleMs` closed a cold engine (owed saves drained first), and the next ask composed it again.
Now: an engine closes only on `drop`, `dropAll`, or a source replaced. That bounds time and does not bound memory: every distinct key a long session asks once stays resident (a whole TW5 VM each).
- Needs knowledge of eviction policy (count/LRU caps fit the law). The law asks for a count cap here, and none stands.

**H11 · Stowage cools only on touches and realm rolls** (84c784c2a, d92185d1a, pattern C/D)
`lararium-tw5/src/vessel-residency-wiring.ts:92`.
Before: `DEFAULT_SWEEP_INTERVAL_MS` swept, and the `DEFAULT_IDLE_MS` wall floor cooled wela to anu when no realm clock stood.
Now: the sweeps ride causal edges and the stowage "counts its own touches".
- A quiet vessel (no rolls, no touches) never cools a bag, so residency memory holds indefinitely. The inverse of "a count bounds memory, not time": here no count bounds memory either.
- Burned: the whole "stowage idle clock" suites (wall floor, set-back/set-forward, idleFor).

**H12 · The wave shore sends once per host task instead of once per 2 s** (fb14c88fd, pattern D)
`lararium-tw5/src/wave-shore.ts:38`.
Before: `WAVE_WINDOW_MS = 2000` paced a busy road's waves to the herm.
Now: the newest wave goes out once per host task. The send rate now follows CPU speed and event-loop turnover, not a rate.
- Backpressure question: does the herm or broadcast channel push back (credit or ack), or can a hot road flood the receiving island? Newest-wins coalescing bounds the queue, not the receiver's work.

**H13 · Lazy-resolve drain of 16: head-of-line blocking** (4638e0365, pattern D)
`lararium-tw5/src/lazy-resolver.ts:60,226-243`.
Before: no clock removed. Every `lazyLoad` resolved at once (about 7800 in flight).
Now: at most `LAZY_RESOLVES_IN_FLIGHT = 16`. A count bounds memory and load, not time. Each CAS read crosses the port to the vessel untimed.
- If 16 reads hang (a vessel that never answers a want, see H5), every later skinny title in that island waits behind them. Before, each hang held only its own title. This couples liveness that used to stay separate.

**H14 · A refused capture flush rests until the next arrival** (c9e44d039, pattern D)
`lararium-tw5/src/capture/has-capture.ts:97`.
Before: a 50 ms `setInterval` tick (`performance.now`) drove flush age, backoff retry and the EWMA.
Now: each arrival owes one drain, and a refused flush rests in the WAL "on its cause or the person's retry".
- At session end no arrival comes, so a refused tail sits until the next boot's `recover()`. That is durable but invisible to the session. Should the refusal's cause raise an event (E) that the code does not yet wire?
- Burned: "a refused wave requeues, waits, then files", "past maxRetries the wave dead-letters", "backoff, where no cause can be observed".

**H15 · Mempalace calls wait on a holder that lives but does not answer** (2c75524f8, d7ced1370, pattern E)
`lararium-mempalace/src/mempalace-client.ts:279`. `mine-timeout.ts` burned whole (186 lines, plus 2 test files).
Before: a per-call 15 s timeout, and the EWMA servo (clamp K·ewma, floor and ceil, "a hang still dies ≤ CEIL") around `mempalace mine`.
Now: a call ends on the holder's answer or its exit (`rejectAll`). The removed comment: "the holder can stay alive without answering".
- A Python holder wedged in Chroma or SQLite, or in a native-library deadlock, holds every pending call. Who ends it, the person or the parent process? The S pattern lets the substrate say "did not complete", but no substrate bound stands here.

**H16 · CLI, MCP and UDS calls hold untimed; the watch hold burned** (9beaa1b80, 63522277f, 5645cf02c, pattern H/P)
`lararium-sensorium/scripts/lares_uds.py:200-240`, `lares_mcp.py:1085-1115`, `lararium-tw5/src/tiddler-verbs.ts` / `modules/watch.ts:85` (`until`).
Before: `s.settimeout(timeout)` (30 s default, applied twice across re-send), `WATCH_HOLD_MS = 25_000` plus `WATCH_WAIT_SLACK_S`, `shore-flush` `timeout=60`.
Now: a call holds until the vessel answers. An MCP cancel closes the call's sockets (`withdraw`). A lost socket reads its receipt once (OutcomeUnknown).
- The clock moved elsewhere: the MCP client's own request timeout (outside the house) now ends a held call, and arrives as a cancel. A watch with no `until` holds as long as the client allows.
- A wedged vessel holds a bare CLI until Ctrl-C (P). Burned: test_watch_tool.py, test_call_carries_its_key.py (the "M2 ... vessel's own wait-expiry rides back as unknown" case).

**H17 · Python subprocess timeouts removed** (5e037e44d, pattern S/E)
`lararium-sensorium/scripts/bands.py:343,447,884` (was `timeout=120`, `600`, `180`; the Rscript call among them), `guest_harvest.py:140` (`_run_mine` lost the item-scaled `_mine_timeout`: 60 s + 2 s per transcript, floor 300 s).
Now: `subprocess.run` waits on exit alone. A hung R or mempalace child holds the holder, and through H15 every TS caller.
- The S pattern allows a substrate bound ("did not complete"). Here the bound was ours, not the OS's, so the removal follows the letter. Sol to judge whether a child exit is a sufficient event.

**H18 · The stanza wall-clock backstop became a work estimate** (5e037e44d, pattern D)
`lararium-sensorium/scripts/structure_router.py:302-330` (`_bound_sentences`, `_stanza_work`, `_stanza_cap`).
Before: a SIGALRM `_STANZA_TIMEOUT_S = 60`, retrying tighter sentence caps and then falling to the spaCy tier, as "the general backstop: any residual hang".
Now: the code picks the cap before the parse from Σ min(len,cap)³, so the same text always gets the same cap.
- The count predicts the cubic work. It does not bound a pathology outside that model (model load, a GPU stall, a tokenizer edge). The tier gradient (spaCy, nltk, regex) no longer engages on a hang.

**H19 · Holders' idle-TTL reap became stdin EOF** (5e037e44d, pattern E)
`lararium-sensorium/scripts/holder_caps.py:421-445` (serve loop "ends at EOF alone"). `DEFAULT_IDLE_TTL_SECONDS = 600` burned in about 6 holders.
Before: the removed comment said the reap "bounds accumulation even if a flock is somehow bypassed (e.g. non-POSIX)".
Now: the parent closing stdin ends the holder.
- EOF never comes if a grandchild or a forked sibling inherits the pipe's write end. With E12's blocking `flock(LOCK_EX)`, a lingering holder that keeps the palace flock blocks every later opener with no end.
- Needs knowledge of fd inheritance (`close_fds`, CLOEXEC) on the spawning side (TS `spawn`, map A for node).

**H20 · Tests in scope that now prove less** (864da806c, d92185d1a, 1f22dcac6)
Burned with no event-shaped replacement found in scope. Each subject was a clock, but the hazard behind it still stands:
- `lararium-tw5/tests/ingest-owed-hung-root.test.ts` (−56): "the hung carrier answers owed at the pace and the next carrier of another family still lands". Does a hung root still let other families land? No witness now.
- `lararium-browser/tests/open-vessel-lock-release.test.ts` (−36): boot lock kept when a Repo cannot come down (H2).
- `lararium-tw5/tests/mount-timeout-cleans-its-delegation.test.ts` (−46): delegation cleanup on mount failure, now reachable only by exit or fault.
- `lararium-tw5/tests/landed-ledger-when-landed.test.ts`, `slot-wait-event.test.ts`, `drain.test.ts`: "a title that never lands refuses by name when the deadline settles", "silence ends nothing before the hard cap", "a door that gives up REJECTS after its patience".
- `lararium-browser/tests/{browser-gate-pins,vessel-sessions,shared-holder}.test.ts`: the deadline, liveness and patience cases (H6, H7).
Event-shaped witnesses replaced some (engine-pool-events, wiki-corpus-reader-events, service-activation-events, slot-wait-ends-on-events, test_lares_uds), and those prove the new road. None of them proves that a wedged-alive peer ends.

## Clocks still standing in scope

| file:line | clock | decides? |
|---|---|---|
| lararium-tw5/src/place-meme.ts:618,635 | `FAMILY_TURN_NOTICE_MS = 30_000` setTimeout | no. It prints the "held" note and `onPace`; the wait ends on the earlier turn's settle or `signal` |
| lararium-tw5/src/sovereign-kernel.ts:257 | `performance.now` phase-span log | no (annotation) |
| lararium-web/src/console-readings.ts:54 | readings clock | no (display) |
| lararium-web/src/glass/stand.ts:205, main.ts:108, fleet/carriage-qr.ts:111 | requestAnimationFrame | no (render, QR frame loop) |
| lararium-web/src/page-doors.ts:18, projection-sink.ts:731; lararium-tw5/src/wiki-corpus-reader.ts:43, tw5-host-bridge.ts:563 | `setTimeout(...,0)` / setImmediate shim | no (host yield) |
| lararium-sensorium/scripts/holder_caps.py:430 | `select(..., 0)` | no (non-blocking poll) |
| lararium-sensorium/scripts/worldline_io.py:165-167; trial_book.py:184-186; trial_intake.py:164-166 | SQLite `timeout=30`/`busy_timeout=30000`, `5`/`5000` | **S, the substrate's bound.** Check that callers read "did not complete" and never read absence |
| lararium-tw5/src/wiki-draft-handlers.ts:90,105 | `Date.now() - daysThreshold·86400000` against a record's `synced-at`/`updated-at` | **yes, a report.** It decides which drafts read "stale" by the wall clock against a stamp, so an attacker who moves the clock moves the list. It looks report-only; check whether any act consumes it |
| many `new Date().toISOString()` stamps (compaction-handlers, circle-verbs, msg-verbs, wiki-mint/compose/draft, verb-dispatcher `callHostNow`, lares_mcp.py:1472 oracle `at`, deep_time.py) | wall stamps | no (testimony fields). `circle-verbs.ts:261 createdAt` and `compaction-handlers` `epoch-at`/`rotated-at`: confirm no reader orders by them |
| lararium-tw5/src/macros/ddate.ts:24 | `new Date()` | no (Discordian date display) |
