// vitest-stranded-guard — a vitest setup file: a test that nothing left could ever wake ends by that event, named.
//
// Node says `beforeExit` when a process holds nothing more to do: no timer, no socket, no child, no worker. A test still
// waiting then waits on something that can never come. The runner's own channel holds every worker open and hides that
// moment, so while a test or a hook runs this guard lets go of the channel, and the emptied loop ends the wait by name.
// No clock takes part: a slow test keeps a timer, a socket, a child or a running call, and so never reads as stranded.
//
// THREE THINGS CAN STILL WAKE A TEST WHILE THE LOOP READS EMPTY, and each holds the verdict back:
//   · a runner call on its way (a module import, a snapshot): counted out by its id and home by the same id
//   · an `unref`'d timer: the guard refs it and reads the loop again once it fires
//   · any other `unref`'d thing (a child, a socket, a server, a worker, a port, a broadcast channel): it may speak at any
//     moment, so the guard says nothing; an end it announces asks the question again
//
// WHAT IT CANNOT END: a test that holds something live (a listening server, an open port, a running child) and waits on
// a word that never comes. Its loop never empties. tools/vitest-still-running.mjs names such a test and what it holds.
// It sees no signal handler either: a test that waits on a signal alone holds a handle of its own.
//
// VITEST INTERNALS. The count reads the forks channel (`process._send`, frames `{ t: "q" | "s", i }`), which vitest
// promises nobody. When a bump moves them, `assertRunnerCalls` fails each file by name, and
// tools/vitest-stranded-guard.test.mjs reads red beside it.
import { ChildProcess } from "node:child_process";
import dgram from "node:dgram";
import net from "node:net";
import { BroadcastChannel, MessagePort, Worker } from "node:worker_threads";
import { aroundAll, aroundEach, recordArtifact, TestRunner } from "vitest";

const NAME = "[vitest-stranded-guard]";
const STANDS = Symbol.for("lararium.vitest-stranded-guard");
/** The artifact a look records; tools/vitest-still-running.mjs reads it. */
const HOLDS = "lararium:holds";
const LOOK_MS = Number(process.env.LAR_TEST_LOOK_MS) || 30_000;
const PLUMBING = new Set(["ProcessWrap", "Immediate", "CloseReq", "FSReqCallback", "FSReqPromise"]);

/** One worker's guard: a process holds one, whatever number of files it runs. */
function stand() {
  const channel = process.channel;
  if (!channel || typeof process._send !== "function") {
    throw new Error(`${NAME} this worker carries no forks channel to count: vitest moved it, or the project left pool "forks"\n  cure: read the runner's worker (vitest/dist/chunks/init-forks) and true the count in tools/vitest-stranded-guard.mjs`);
  }
  /** The waits standing now, innermost last: each carries a name and the hand that ends it. */
  const waits = new Set();
  const calls = { open: new Set(), asked: 0, answered: 0 };
  /** Live things that hold no loop. */
  const unheld = new Set();
  const borrowed = new Set();

  const send = process._send;
  process._send = function countedSend(frame, ...rest) {
    if (frame?.t === "q" && frame.i !== undefined) { calls.asked++; calls.open.add(frame.i); }
    return send.call(this, frame, ...rest);
  };
  const look = () => { if (waits.size > 0 && calls.open.size === 0) channel.unref(); };
  process.on("message", (frame) => {
    if (frame?.t !== "s") return;
    if (calls.open.delete(frame.i)) calls.answered++;
    look();
  });

  // clockless: D — a zero timer lends its prototype; it decides nothing.
  const Timeout = Object.getPrototypeOf(setTimeout(() => {}, 0).unref()).constructor;
  const interval = globalThis.setInterval;
  const done = globalThis.clearInterval;
  /** kind · whether one still lives · the event that says it ended. */
  const KINDS = [
    [Timeout, "timer", (t) => !t._destroyed, null],
    [ChildProcess, "child", (c) => c.exitCode === null && c.signalCode === null, "exit"],
    [net.Socket, "socket", (s) => !s.destroyed, "close"],
    [net.Server, "server", (s) => s.listening, "close"],
    [dgram.Socket, "datagram socket", () => true, "close"],
    [Worker, "worker", (w) => w.threadId !== -1, "exit"],
    [MessagePort, "port", () => true, "close"],
    [BroadcastChannel, "broadcast channel", () => true, null],
  ];
  for (const [Kind, kind, lives, ends] of KINDS) {
    const { ref, unref, close } = Kind.prototype;
    if (typeof ref !== "function" || typeof unref !== "function") throw new Error(`${NAME} ${kind} carries no ref and unref in this Node: the guard cannot tell what may still wake a test`);
    Kind.prototype.unref = function unrefSeen(...args) {
      // Node unrefs each fresh port, and the runner its limit timer beside every test: neither wakes what a test waits on.
      if (!OWN_FRAME.test(callerOf(unrefSeen))) unheld.add(this[SEEN] ??= { thing: this, kind, lives, ends, ref, unref, heard: false });
      return unref.apply(this, args);
    };
    Kind.prototype.ref = function refSeen(...args) { if (this[SEEN]) unheld.delete(this[SEEN]); return ref.apply(this, args); };
    if (kind === "port" || kind === "broadcast channel" || kind === "datagram socket") Kind.prototype.close = function closeSeen(...args) { if (this[SEEN]) { unheld.delete(this[SEEN]); setImmediate(look); } return close.apply(this, args); };
  }

  /** The children this worker spawned, for the witness line. A synchronous child blocks the worker, so none stands here. */
  const children = new Set();
  const spawn = ChildProcess.prototype.spawn;
  ChildProcess.prototype.spawn = function spawnSeen(options) { children.add(this); return spawn.call(this, options); };
  const childWords = () => {
    for (const c of children) if (c.exitCode !== null || c.signalCode !== null || c.pid === undefined) children.delete(c);
    return [...children].map((c) => `child pid ${c.pid} (${(c.spawnargs ?? []).join(" ").replace(/\s+/g, " ").slice(0, 120)})`);
  };

  /** What could still wake a test though it holds no loop: the living ones, the ended swept out. */
  const mayWake = () => { for (const u of unheld) if (!u.lives(u.thing)) unheld.delete(u); return [...unheld]; };

  process.on("beforeExit", () => {
    channel.ref();
    if (waits.size === 0 || calls.open.size > 0) return;
    const living = mayWake();
    const timers = living.filter((u) => u.kind === "timer" && !u.thing._repeat);
    if (timers.length > 0) {
      for (const u of timers) { u.ref.call(u.thing); unheld.delete(u); borrowed.add(u); }
      channel.unref();
      return;
    }
    if (living.length > 0) {
      for (const u of living) if (u.ends && !u.heard) { u.heard = true; u.thing.once(u.ends, () => setImmediate(look)); }
      return;
    }
    // Every innermost wait stands stranded at once: one loop carries them all.
    const inner = [...waits].filter((w) => ![...waits].some((other) => other.within === w));
    for (const w of inner) { waits.delete(w); w.end(new Error(`${NAME} nothing left can wake ${w.name}: the process holds no timer, socket, child, worker or open runner call\n  cure: wait on the event that settles it, and on the end of whoever owes that event (a child's exit, a socket's close)`)); }
  });

  /** Run `act` as a wait named `name`; the emptied loop ends it. */
  const waiting = async (name, within, act) => {
    let end;
    const stranded = new Promise((_, reject) => { end = reject; });
    const wait = { name, within, end };
    waits.add(wait);
    look();
    try { return await Promise.race([act(wait), stranded]); }
    finally {
      waits.delete(wait);
      if (waits.size === 0) {
        channel.ref();
        for (const u of borrowed) if (u.lives(u.thing)) { u.unref.call(u.thing); unheld.add(u); }
        borrowed.clear();
      }
    }
  };

  const base = tally(process.getActiveResourcesInfo());
  /** What this worker holds past what it woke with, and what lives unref'd, in Node's own words. */
  const holds = () => {
    const now = tally(process.getActiveResourcesInfo());
    const words = childWords();
    for (const [kind, n] of now) { const more = n - (base.get(kind) ?? 0); if (more > 0 && !PLUMBING.has(kind)) words.push(more > 1 ? `${more} ${kind}` : kind); }
    for (const [kind, n] of tally(mayWake().filter((u) => u.kind !== "child").map((u) => `unref'd ${u.kind}`))) words.push(n > 1 ? `${n} ${kind}` : kind);
    return words.length > 0 ? words.join(", ") : "nothing the loop counts";
  };

  /**
   * While a long test runs, hooks included, say what it holds, each time that changes. The words ride an artifact:
   * vitest takes one at any moment of a test, where it refuses an annotation once the body has its verdict, so a slow
   * teardown stays witnessed and a sound one stays green.
   */
  const speaking = (task) => {
    let said = "";
    // clockless: P — each look witnesses what the test holds; it ends nothing
    const pace = interval(() => {
      const held = holds();
      if (held === said) return;
      said = held;
      recordArtifact(task, { type: HOLDS, held }).catch(() => {}); // a worker on its way out may lose its last word
    }, LOOK_MS);
    TimeoutUnref.call(pace);
    return () => done(pace);
  };
  return { calls, waiting, speaking, outer: new WeakMap() };
}

const SEEN = Symbol("lararium.vitest-stranded-guard.unheld");
// clockless: D — a zero timer lends its prototype; it decides nothing.
const TimeoutUnref = Object.getPrototypeOf(setTimeout(() => {}, 0).unref()).unref;
const OWN_FRAME = /[\\/]vitest[\\/]dist[\\/]|\(?node:/;
/** The stack line of whoever called `fn`. */
function callerOf(fn) { const at = {}; Error.captureStackTrace(at, fn); return String(at.stack).split("\n")[1] ?? ""; }
function tally(words) { const t = new Map(); for (const w of words) t.set(w, (t.get(w) ?? 0) + 1); return t; }

/** The runner has told of its collected tests by now, so a count of zero means the count misses its frames. */
export function assertRunnerCalls({ asked, answered }) {
  if (asked > 0 && answered > 0) return;
  throw new Error(`${NAME} vitest moved its runner calls: ${asked} counted out, ${answered} counted home, and a run always makes some\n  cure: read the frames in vitest/dist/chunks/rpc and true the count in tools/vitest-stranded-guard.mjs; uncounted, a slow import would read as a stranded test`);
}

const guard = globalThis[STANDS] ??= stand();

if (!Object.hasOwn(TestRunner.prototype, STANDS)) {
  // `runTask` takes the place of the runner's own call to the test, so the end lands inside it and every afterEach runs.
  TestRunner.prototype.runTask = function runTask(test) {
    return guard.waiting(`the test "${test.name}"`, guard.outer.get(test), () => TestRunner.getTestFn(test)());
  };
  TestRunner.prototype[STANDS] = true;
}

// A limit of 0 on both: the guard's own rounds carry no clock.
aroundAll(async (runFile) => {
  assertRunnerCalls(guard.calls);
  await guard.waiting("a beforeAll or afterAll hook", undefined, (wait) => { guard.file = wait; return runFile(); });
}, 0);

// The second argument stays destructured: a file that extends `test` with fixtures refuses any other spelling.
aroundEach(async (runTest, { task }) => {
  const quiet = guard.speaking(task);
  try {
    await guard.waiting(`a hook around the test "${task.name}"`, guard.file, (wait) => { guard.outer.set(task, wait); return runTest(); });
  } finally { quiet(); }
}, 0);
