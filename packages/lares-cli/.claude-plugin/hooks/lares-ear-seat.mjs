/*
 * lares-ear-seat — THE EAR ON THE SEAT (lar://forge/ha.ka.ba/shrine/spirit/lamplighter/ear.asks-the.seat). The body's standing seat
 * (`lares mcp aho`) holds ONE connection to the house: a standing watch (filter-watch, its as-of digest carried call to call, the
 * road `lares watch` rides) on the body's stream, its siblings, its shrine (#/intent, #/kulana) and its inbox. What moved gathers
 * in the seat as it arrives; the seat holds the ONE cursor per stream in its own memory, so a hearing never replays.
 *
 * Every asker reads the same cursor over one local socket the seat opens in the house's run dir (`earSocketPath`): the hearing
 * hook between calls, and the MCP seat's pour beside its answers. An ask answers at once off what the seat gathered; the cursor
 * moves when an ask takes the block (a Stop only counts). No seat standing: the asker hears nothing, and no clock decides.
 *
 * kani.ka.pu (lar:///ha.ka.ba/memory/forge/owed/every-mind-hears-and-wakes, item 5) rides the same watch: `moved` fires on every
 * gather, its one place to sound a wake. It sounds nothing yet.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { earTitle, hearOnce, inboxFilter } from "./lares-hear-core.mjs";

/** Where a stream's seat listens: `<root>/run/ear/<digest>.sock`, one per stream, short enough for a unix socket's path. */
export const earSocketPath = (root, address) => join(root, "run", "ear", `${createHash("sha256").update(address).digest("hex").slice(0, 16)}.sock`);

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
    hearOnce(at, { read: (f, r) => (kept.has(keyOf(f, r)) ? kept.get(keyOf(f, r)) : (unread.push([f, r]), null)), write() {} }, { move: false });
    if (unread.length === 0) break;
    for (const [f, r] of unread) kept.set(keyOf(f, r), await read(f, r));
  }
  return kept;
}

/**
 * The ear's state: what the last gather kept, and the one cursor. `ask({ event, said })` answers `{ block, pending }` at once.
 * The first gather lays the cursor (the wake already read the stream whole), so an ask before any gather hears nothing.
 */
export function earOf(at) {
  let kept = new Map();
  let cursor = null;
  const ear = earTitle(at);
  const doors = {
    read(filter, recipe) {
      const got = kept.get(keyOf(filter, recipe));
      if (got === undefined || got === null || !filter.includes(`[[${ear}]]`)) return got ?? null;
      const { [ear]: _house, ...rest } = got;
      return cursor === null ? rest : { ...rest, [ear]: { text: cursor } };
    },
    write(_title, text) { cursor = text; },
  };
  return {
    take(next) { kept = next; if (cursor === null) hearOnce(at, doors, {}); },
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

/**
 * Stand the ear: the socket at `path`, and one watch loop per wiki on `door` (`watch({ recipe, filter, id, asOf })` holds until
 * the watch moves and answers `{ band, id, asOf }`; `read(filter, recipe)` answers `{title: fields}` or null). The watch is
 * asked before the gather reads, so a word landing between the two moves the watch and gathers again. `moved()` fires after each
 * gather (kani.ka.pu's place). Answers `{ ready, gathered, ask, close }`.
 */
export function standEar(at, path, door, { moved = () => {} } = {}) {
  const state = earOf(at);
  let open = true;
  let gathering = Promise.resolve();
  let server = null;
  // The held watches end with the door's own close (the session withdraws them); nothing here waits on the house.
  const close = () => { if (!open) return; open = false; server?.close(); rmSync(path, { force: true }); };
  const regather = () => {
    gathering = gathering.then(async () => { if (open) { state.take(await gather(at, door.read)); moved(); } }).catch(() => {});
    return gathering;
  };
  for (const { recipe, filter } of watchesOf(at)) void (async () => {
    let id, asOf;
    while (open) {
      const held = door.watch({ recipe, filter, id, asOf });
      void regather();
      let answer;
      // A watch that ends (refused, removed, its door gone) leaves the ear deaf: the seat closes it, so an asker hears no seat.
      try { answer = await held; } catch { answer = null; }
      if (answer === null || !["changed", "unchanged"].includes(answer.band)) { close(); return; }
      ({ id, asOf } = answer);
    }
  })();
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
  server = createServer((sock) => {
    let raw = "";
    sock.setEncoding("utf8");
    sock.on("error", () => {});
    sock.on("data", (chunk) => {
      raw += chunk;
      const nl = raw.indexOf("\n");
      if (nl < 0) return;
      let answer = { block: null, pending: 0 };
      try { answer = state.ask(JSON.parse(raw.slice(0, nl))); } catch { /* a garbled ask hears nothing */ }
      sock.end(JSON.stringify(answer));
    });
  });
  // A socket that cannot stand leaves the seat earless, never fallen: every asker then hears that no seat stands.
  server.on("error", close);
  server.listen(path);
  return {
    ready: new Promise((resolve) => server.once("listening", resolve)),
    gathered: () => gathering,
    ask: (asked) => state.ask(asked),
    close,
  };
}
