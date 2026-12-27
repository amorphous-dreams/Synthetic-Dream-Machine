/*
 * lares-ewer-seat — THE EWER ON THE SEAT (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext). Every body's standing seat (`lares mcp aho`)
 * listens on one local socket in the house's run dir, named for the body that spawned it (`seatPath`), so a summoned body, a
 * familiar and its arms all reach it.
 *
 * AN ASK NEVER WAITS ON THE HOUSE. The seat holds one watch per stream and wiki and pours
 * behind it, one `ewer-pour` door call per move. An ask is answered at once from what already pours hold: nothing held, nothing
 * said, whatever state the house stands in. The marks rest in the wiki, so a seat that restarts hears what landed while it stood
 * down, and they move only by the receipt of words a body took.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { hearingsOf, lineAt, summonedOf } from "./lares-hear-core.mjs";

/** Where a body's seat listens: `<root>/run/ewer/<digest>.sock`, one per body (its host and pid), short enough for a unix socket's path. */
export const seatPath = (root, host, pid) => join(root, "run", "ewer", `${createHash("sha256").update(`${host}:${pid}`).digest("hex").slice(0, 16)}.sock`);

/** The pids above `pid`, nearest first, read off /proc: a hook's body (the process that spawned its seat) stands among them. */
export function ancestorsOf(pid) {
  const out = [];
  for (let p = pid; p > 1 && out.length < 16;) {
    out.push(p);
    try { p = Number(/\)\s+\S+\s+(\d+)/.exec(readFileSync(`/proc/${p}/stat`, "utf8"))?.[1] ?? 0); } catch { break; }
  }
  return out;
}

/**
 * EACH ASK NAMES THE POUR IT LAST RECEIVED (`ewer-got`), per stream and wiki, over `door`: the marks move by a receipt, never by the
 * giving. One stream's asks to a wiki go one at a time, so two calls side by side never take the same words twice. An answer that
 * goes astray leaves the seat naming an offer the wiki does not hold, so its words pour again.
 *
 * THE BODY GIVES THE RECEIPT: `took` resolves true once the asker has handed the words on, false once it went without. The seat names
 * an offer only after a true, and the stream's next ask waits on that answer. A hearing with no `took` counts as handed on at once.
 */
export function receipted(door) {
  const got = new Map();
  const turns = new Map();
  return (hearing) => {
    const ask = async () => {
      const answer = await door({ ...hearing, params: { ...hearing.params, "ewer-got": got.get(hearing.key) ?? "" } });
      const pours = answer && answer.unpoured === undefined;
      const receipt = async () => { if (pours && (answer.offer === undefined || (await (hearing.took ?? true)))) got.set(hearing.key, answer.offer ?? ""); };
      return { answer, receipt: receipt() };
    };
    const turn = (turns.get(hearing.key) ?? Promise.resolve()).then(ask, ask);
    turns.set(hearing.key, turn.then(({ receipt }) => receipt));
    return turn.then(({ answer }) => answer);
  };
}

/**
 * A seat's pour over `door` and `hold({ recipe, filter, moved })`, which holds one watch, calls `moved()` once it stands and at each
 * change, and settles when the watch goes. The answering `pour(at, { event, took })` answers at once: at PostToolUse the lines of msgs
 * sent to this stream, at a prompt every held line; `Stop` answers `{ pending }` and `Hearing` `{ unheard }`, taking nothing. A lost watch
 * opens again at the next ask; a refused one at the next turn.
 */
export function listening(door, hold) {
  const slots = new Map(), watches = new Map();
  const pour = async (slot) => {
    if (slot.pouring) return;
    slot.pouring = true;
    while (slot.dirty && slot.held === null) {
      slot.dirty = false;
      let hand;
      const took = new Promise((resolve) => { hand = resolve; });
      let answer = null;
      try { answer = await door({ ...slot.hearing, took }); } catch { /* a house that went: the watch's return pours again */ }
      slot.unheard = answer === null || answer.unpoured !== undefined;
      if (typeof answer?.heard === "string") slot.held = { lines: answer.heard.split("\n").map((l) => lineAt(slot.hearing.recipe, l)), hand, given: false };
    }
    slot.pouring = false;
  };
  const stir = (slot) => { slot.dirty = true; void pour(slot); };
  const watch = (w) => {
    w.open = true;
    const gone = (why) => { w.open = w.stands = false; w.refused = why === "refused"; };
    hold({ recipe: w.recipe, filter: w.filter, moved: () => { w.stands = true; w.slots.forEach(stir); } }).then(gone, () => gone("refused"));
  };
  return async (at, { event, took }) => {
    const turn = event === "UserPromptSubmit";
    // The hearing's own state, read off what stands: the wikis whose watch or pour has not answered. It opens nothing.
    if (event === "Hearing") {
      const cut = hearingsOf(at).filter((h) => (watches.has(h.key) && !watches.get(h.key).stands) || slots.get(h.key)?.unheard).map((h) => h.recipe ?? "home");
      return { block: null, unheard: [...new Set(cut)] };
    }
    const mine = hearingsOf(at).map((hearing) => {
      const slot = slots.get(hearing.key) ?? { hearing, held: null, pouring: false, dirty: false };
      slots.set(hearing.key, slot);
      return slot;
    });
    for (const { hearing } of mine) {
      if (hearing.watch === null) continue;
      const both = mine.filter((s) => s.hearing.recipe === hearing.recipe);
      const w = watches.get(hearing.key) ?? { recipe: hearing.recipe, filter: hearing.watch, slots: both, open: false, refused: false };
      watches.set(hearing.key, w);
      if (!w.open && (turn || !w.refused)) watch(w);
      else if (turn) w.slots.forEach(stir);
    }
    // A session's exit counts what waits and takes none of it (`lares-hum-run.mjs`).
    if (event === "Stop") return { block: null, pending: mine.reduce((n, s) => n + (s.held !== null && !s.held.given ? s.held.lines.length : 0), 0) };
    const given = mine.filter((s) => s.held !== null && !s.held.given && (event !== "PostToolUse" || s.hearing.direct));
    const lines = given.flatMap((s) => s.held.lines);
    for (const slot of given) {
      const { hand } = slot.held;
      slot.held.given = true;
      // The body's own word decides: taken, the next pour carries the receipt; dropped, the same words pour again.
      void Promise.resolve(took ?? true).then((ok) => { slot.held = null; hand(ok); stir(slot); });
    }
    return { block: lines.length === 0 ? null : lines.join("\n") };
  };
}

/**
 * Ask the seat at `path`: its answer `{ block }`, or null where no seat answers. An ask that `hands` keeps the line
 * open past the answer, which then carries `handed()`: call it once the words reached the body. A hook that dies first drops the
 * line, and the seat reads that as words nobody took.
 */
export function askSeat(path, ask) {
  return new Promise((resolve) => {
    let raw = "";
    const sock = createConnection(path);
    const read = () => { try { resolve({ ...JSON.parse(raw), ...(ask.hands ? { handed: () => new Promise((done) => sock.end("handed\n", done)) } : {}) }); } catch { resolve(null); } };
    sock.setEncoding("utf8");
    sock.on("data", (chunk) => { raw += chunk; if (ask.hands && raw.includes("\n")) read(); });
    sock.on("error", () => resolve(null));
    sock.on("end", read);
    if (ask.hands) sock.write(`${JSON.stringify(ask)}\n`); else sock.end(`${JSON.stringify(ask)}\n`);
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

let seats = 0;

/** Stand the seat's socket at `path`: each ask `{ stream, event, said }` forwards through `hear(at, asked)`. Answers `{ ready, close }`. */
export function standSeat(path, hear) {
  mkdirSync(dirname(path), { recursive: true });
  // ONE BODY, TWO SEATS FOR A BREATH: a client that reconnects spawns its next seat before the last one ends, both at `path`. A
  // closing server unlinks the name it bound, so each binds its own name and moves it onto `path`; and a seat takes down
  // `path` only while its own socket still stands there.
  const bound = `${path}.${process.pid}-${++seats}`;
  let own = null;
  // The asker half-closes its side once its ask is sent; the seat keeps its own side open until the door has answered
  // (it may still be reading), so the answer reaches the hook rather than an empty close.
  const server = createServer({ allowHalfOpen: true }, (sock) => {
    let raw = "", asking = false;
    // The line's own end answers for the body: its word that it handed the words on, or a line that closed without it.
    const took = new Promise((resolve) => {
      sock.on("close", () => resolve(false));
      sock.on("end", () => resolve(raw.endsWith("\nhanded\n")));
    });
    sock.setEncoding("utf8");
    sock.on("error", () => {});
    sock.on("data", async (chunk) => {
      raw += chunk;
      const nl = raw.indexOf("\n");
      if (nl < 0 || asking) return;
      asking = true;
      let hands = false;
      let answer = { block: null };
      try {
        const asked = JSON.parse(raw.slice(0, nl));
        const at = summonedOf({ LARES_SUMMONED: asked.stream });
        hands = asked.hands === true;
        if (at !== null) answer = await hear(at, { ...asked, took: hands ? took : undefined });
      } catch { /* a garbled ask hears nothing */ }
      if (hands) { sock.write(`${JSON.stringify(answer)}\n`); void took.then(() => sock.end()); } else sock.end(JSON.stringify(answer));
    });
  });
  let open = true;
  const stands = () => { try { return own !== null && statSync(path).ino === own; } catch { return false; } };
  const close = () => { if (!open) return; open = false; server.close(); if (stands()) rmSync(path, { force: true }); };
  // A socket that cannot stand leaves the seat ewerless, never fallen: every asker then hears that no seat stands.
  server.on("error", close);
  const ready = new Promise((resolve) => server.once("listening", () => {
    try { own = statSync(bound).ino; renameSync(bound, path); } catch { close(); }
    resolve();
  }));
  server.listen(bound);
  return { ready, close };
}
