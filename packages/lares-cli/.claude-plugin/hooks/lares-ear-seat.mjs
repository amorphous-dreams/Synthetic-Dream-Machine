/*
 * lares-ear-seat — THE EAR ON THE SEAT (lar://forge/ha.ka.ba/shrine/spirit/lamplighter/ear.holds-its.cursor). Every body's standing
 * seat (`lares mcp aho`) listens on one local socket in the house's run dir, named for the body that spawned it (`seatPath`), so a
 * summoned body, a familiar and its arms all reach it. Each ask names its stream; the seat stands that stream's ear at its first ask:
 * a standing watch (filter-watch, its as-of digest carried call to call) on the stream, its siblings, its shrine (#/intent, #/kulana)
 * and its inbox, one per wiki those read (a watch binds one wiki's engine). What moved gathers in the ear; the ear holds the ONE
 * cursor in memory, so a hearing never replays. An ask answers at once; the cursor moves when an ask takes the block (a Stop only
 * counts). No seat standing: the asker hears nothing, and no clock decides.
 *
 * kani.ka.pu (lar:///ha.ka.ba/memory/forge/owed/every-mind-hears-and-wakes, item 5) sounds its wake from `standEar`'s gather.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { hearOnce, inboxFilter, summonedOf } from "./lares-hear-core.mjs";

/** Where a body's seat listens: `<root>/run/ear/<digest>.sock`, one per body (its host and pid), short enough for a unix socket's path. */
export const seatPath = (root, host, pid) => join(root, "run", "ear", `${createHash("sha256").update(`${host}:${pid}`).digest("hex").slice(0, 16)}.sock`);

/** The pids above `pid`, nearest first, read off /proc: a hook's body (the process that spawned its seat) stands among them. */
export function ancestorsOf(pid) {
  const out = [];
  for (let p = pid; p > 1 && out.length < 16;) {
    out.push(p);
    try { p = Number(/\)\s+\S+\s+(\d+)/.exec(readFileSync(`/proc/${p}/stat`, "utf8"))?.[1] ?? 0); } catch { break; }
  }
  return out;
}

/** The watches the seat stands, one per wiki the hearing reads: the stream's realm, and the shrine's home where it differs. */
export function watchesOf(at) {
  const realm = `[[${at.title}]] [prefix[${at.shrine}/]] ${inboxFilter(at)}`;
  const home = `[[${at.shrine}]] [prefix[${at.shrine}#/]] ${inboxFilter(at)}`;
  return at.recipe === null ? [{ recipe: null, filter: `${realm} [[${at.shrine}]] [prefix[${at.shrine}#/]]` }] : [{ recipe: at.recipe, filter: realm }, { recipe: null, filter: home }];
}

const keyOf = (filter, recipe) => `${recipe ?? ""}\u0000${filter}`;

/**
 * One gather: every read a hearing asks, answered through `read` (async) and kept, so an ask later answers off the kept set at once.
 * A hearing's later reads hang on its earlier answers (the msgs' causes), so it walks until no read stands unanswered.
 */
export async function gather(at, read) {
  const kept = new Map();
  for (let walked = 0; walked < 4; walked++) {
    const unread = [];
    hearOnce(at, { read: (f, r) => (kept.has(keyOf(f, r)) ? kept.get(keyOf(f, r)) : (unread.push([f, r]), null)), cursor: { pins: null } }, { move: false });
    if (unread.length === 0) break;
    for (const [f, r] of unread) kept.set(keyOf(f, r), await read(f, r));
  }
  return kept;
}

/**
 * The ear's state: what the last gather kept, and the one cursor. `ask({ event, said })` answers `{ block, pending }` at once.
 * The first whole gather lays the cursor (the wake already read the stream whole), so an ask before it hears nothing.
 */
export function earOf(at) {
  let kept = new Map();
  const doors = { read: (filter, recipe) => kept.get(keyOf(filter, recipe)) ?? null, cursor: { pins: null } };
  return {
    take(next) { kept = next; if (doors.cursor.pins === null) hearOnce(at, doors, {}); },
    ask({ event, said = "" }) { return hearOnce(at, doors, { move: event !== "Stop", said }); },
  };
}

/** Ask the seat at `path`: its answer `{ block, pending }`, or null where no seat answers. */
export function askSeat(path, ask) {
  return new Promise((resolve) => {
    let raw = "";
    const sock = createConnection(path);
    sock.setEncoding("utf8");
    sock.on("data", (chunk) => { raw += chunk; });
    sock.on("error", () => resolve(null));
    sock.on("end", () => { try { resolve(JSON.parse(raw)); } catch { resolve(null); } });
    sock.end(`${JSON.stringify(ask)}\n`);
  });
}

/** Ask the first seat standing above this process (`ancestorsOf`), or null where none answers. */
export async function askAbove(root, host, pid, ask) {
  for (const p of ancestorsOf(pid)) {
    const path = seatPath(root, host, p);
    if (!existsSync(path)) continue;
    const got = await askSeat(path, ask);
    if (got !== null) return got;
  }
  return null;
}

/**
 * Stand one stream's ear: one watch loop per wiki on `door` (`watch({ recipe, filter, id, asOf })` holds until the watch moves and
 * answers `{ band, id, asOf }`; `read(filter, recipe)` answers `{title: fields}` or null). The watch is asked before the gather
 * reads, so a word landing between the two moves the watch and gathers again. A watch that ends calls `ended()`, so the seat
 * stands the ear afresh at the next ask. Answers `{ gathered, ask, close }`.
 */
export function standEar(at, door, { ended = () => {} } = {}) {
  const state = earOf(at);
  let open = true;
  let gathering = Promise.resolve();
  const close = () => { if (open) { open = false; ended(); } };
  const regather = () => (gathering = gathering.then(async () => { if (open) state.take(await gather(at, door.read)); }).catch(() => {}));
  for (const { recipe, filter } of watchesOf(at)) void (async () => {
    let id, asOf;
    while (open) {
      const held = door.watch({ recipe, filter, id, asOf });
      void regather();
      let answer;
      try { answer = await held; } catch { answer = null; }
      if (answer === null || !["changed", "unchanged"].includes(answer.band)) { close(); return; }
      ({ id, asOf } = answer);
    }
  })();
  return { gathered: () => gathering, ask: (asked) => state.ask(asked), close };
}

/**
 * Stand the seat's socket at `path`: each ask `{ stream, event, said }` reaches the ear `earFor(at)` stands for its stream (kept
 * until its watch ends), so every body the seat serves hears its own stream. Answers `{ ready, ears, close }`.
 */
export function standSeat(path, earFor) {
  const ears = new Map();
  const earOfStream = (at) => {
    if (!ears.has(at.address)) ears.set(at.address, earFor(at, () => ears.delete(at.address)));
    return ears.get(at.address);
  };
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
  const server = createServer((sock) => {
    let raw = "";
    sock.setEncoding("utf8");
    sock.on("error", () => {});
    sock.on("data", (chunk) => {
      raw += chunk;
      const nl = raw.indexOf("\n");
      if (nl < 0) return;
      let answer = { block: null, pending: 0 };
      try {
        const asked = JSON.parse(raw.slice(0, nl));
        const at = summonedOf({ LARES_SUMMONED: asked.stream });
        if (at !== null) answer = earOfStream(at).ask(asked);
      } catch { /* a garbled ask hears nothing */ }
      sock.end(JSON.stringify(answer));
    });
  });
  let open = true;
  const close = () => { if (!open) return; open = false; server.close(); rmSync(path, { force: true }); for (const ear of [...ears.values()]) ear.close(); };
  // A socket that cannot stand leaves the seat earless, never fallen: every asker then hears that no seat stands.
  server.on("error", close);
  server.listen(path);
  return { ready: new Promise((resolve) => server.once("listening", resolve)), ear: earOfStream, close };
}
