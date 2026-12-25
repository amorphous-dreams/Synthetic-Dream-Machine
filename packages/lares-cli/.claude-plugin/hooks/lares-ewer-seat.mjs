/*
 * lares-ewer-seat — THE EWER ON THE SEAT (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext). Every body's standing seat (`lares mcp aho`)
 * listens on one local socket in the house's run dir, named for the body that spawned it (`seatPath`), so a summoned body, a
 * familiar and its arms all reach it. Each ask names its stream, and the seat FORWARDS it: one `ewer-pour` door call per wiki the
 * stream's pins rest in (`hearingsOf`), each running the ewer's act in that wiki's own engine, which moves the marks the wiki
 * holds and renders what moved. The seat keeps no cursor, so a seat that restarts hears what landed while it stood down. It names
 * the last pour it received in its next ask (`receipted`), and only then do the marks move, so words a dead body took pour again.
 * A Stop counts and moves nothing. No seat standing: the asker hears nothing, and no clock decides.
 *
 * ONE WATCH PER HEARING (`watched`): the seat holds it over the very pins that hearing reads, and a tool call asks the house only
 * where the watch saw something move since the last pour.
 *
 * A SEAT THAT CANNOT POUR SAYS SO: where a wiki's door refuses or no house answers, the answer carries `unpoured`, the reason, and never a bare
 * zero, since a zero reads as a quiet house.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { hearBlock, hearingsOf, lineAt, summonedOf } from "./lares-hear-core.mjs";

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

/** A refusal's first line, short enough to ride a hook's answer. */
const reasonOf = (why) => String(why instanceof Error ? why.message : why || "the house refused and named no reason").split("\n")[0].slice(0, 200);

/** The refusals that say this house keeps no such wiki: nobody breathes there, so there stands nothing to hear and no reason to tell. */
const NO_SUCH_WIKI = /^(?:wiki-unreached)\b/;

/**
 * One hearing, forwarded: `door({ recipe, key, params, count })` runs the ewer's act in one wiki and answers `{ heard, pending }`,
 * or `{ unpoured }` where the house refused, which moves nothing there. Answers `{ block, pending, unpoured }` across the wikis; `unpoured`
 * names each reason once, or null where every wiki answered.
 *
 * ONE WIKI POURS PER ASK, so each pour holds the whole cup and no word gets cut to make room for another wiki's. The wikis answer
 * in turn, and the first with words ends the ask; the rest keep theirs for the next call. A count (a Stop) asks them all.
 */
export async function hearOf(at, door, { event, said = "", fresh = event === "UserPromptSubmit", took }) {
  const count = event === "Stop";
  const answers = [];
  let lines = [];
  const ask = async (h) => {
    let a;
    try { a = (await door({ ...h, params: { ...h.params, "ewer-said": said }, count, fresh, took })) ?? { unpoured: reasonOf(null) }; } catch (why) { a = { unpoured: reasonOf(why) }; }
    return a.unpoured !== undefined && NO_SUCH_WIKI.test(reasonOf(a.unpoured)) ? { heard: null, pending: 0 } : a;
  };
  if (count) answers.push(...(await Promise.all(hearingsOf(at).map(ask))));
  else for (const h of hearingsOf(at)) {
    const a = await ask(h);
    answers.push(a);
    if (typeof a.heard === "string") { lines = a.heard.split(/\n(?! {4})/).map((line) => lineAt(h.recipe, line)); break; }
  }
  const pending = answers.reduce((n, a) => n + (Number(a.pending) || 0), 0);
  const unpoured = [...new Set(answers.flatMap((a) => (a.unpoured === undefined ? [] : [reasonOf(a.unpoured)])))].join(" · ") || null;
  return { block: lines.length === 0 ? null : hearBlock(at, lines, Math.max(0, pending - lines.length)), pending: count ? pending : lines.length, unpoured };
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
      const pours = answer && answer.unpoured === undefined && !hearing.count;
      const receipt = async () => { if (pours && (answer.offer === undefined || (await (hearing.took ?? true)))) got.set(hearing.key, answer.offer ?? ""); };
      return { answer, receipt: receipt() };
    };
    const turn = (turns.get(hearing.key) ?? Promise.resolve()).then(ask, ask);
    turns.set(hearing.key, turn.then(({ receipt }) => receipt));
    return turn.then(({ answer }) => answer);
  };
}

/**
 * THE SEAT'S WATCHES over `door`: one per hearing (a stream in a wiki), over that hearing's own pins, so a dry tool call makes no
 * house call. Each pin names a title, a title's beginning or a field's value, which the engine reads off an index, so a watch's
 * re-run walks no wiki. `hold({ recipe, filter, moved })` holds one and calls `moved()` once it stands and at each change; it
 * settles when the watch goes. A watch says only that something moved: the pour alone reads words and moves marks.
 *
 * A hearing reads dry only while its watch stands and nothing moved since a pour the house answered. Every other case asks the
 * house: no watch yet, a watch lost, a house that refused, words poured whose receipt still waits to go back, and a turn's start
 * (`fresh`), since the worn face may have moved to another wiki. A count lays no marks, so it never proves a hearing dry. A lost
 * watch opens again after the next pour the house answers; one the house refused waits for the next fresh ask.
 */
export function watched(door, hold) {
  const watches = new Map();
  const open = (watch, { recipe, params }) => {
    watch.open = true;
    const moved = () => { watch.stands = true; watch.round += 1; watch.dry = false; };
    const gone = (refused) => { watch.open = watch.stands = watch.dry = false; watch.refused = refused; };
    hold({ recipe, filter: params["ewer-pins"], moved }).then((why) => gone(why === "refused"), () => gone(true));
  };
  return async ({ fresh = false, ...hearing }) => {
    const watch = watches.get(hearing.key) ?? { open: false, stands: false, refused: false, round: 0, dry: false };
    watches.set(hearing.key, watch);
    if (!fresh && watch.stands && watch.dry) return { heard: null, pending: 0 };
    // The round is read before the ask: a word that lands while the house answers leaves the hearing wet.
    const round = watch.round;
    const answer = await door(hearing);
    if (!answer || answer.unpoured !== undefined) { watch.dry = false; return answer; }
    if (answer.offer !== undefined) watch.dry = false;
    else if (!hearing.count && watch.stands && watch.round === round) watch.dry = true;
    if (!watch.open && (fresh || !watch.refused)) open(watch, hearing);
    return answer;
  };
}

/**
 * A seat's hearing over `door`. A tool call hears a reason once, when it arrives or changes; a turn's start and a Stop name it each
 * time while it stands, so a turn that opens without one hears.
 */
export function hearing(door) {
  const told = new Map();
  return async (at, asked) => {
    const answer = await hearOf(at, door, asked);
    const same = told.get(at.address) === answer.unpoured;
    told.set(at.address, answer.unpoured);
    return asked.event === "PostToolUse" && same ? { ...answer, unpoured: null } : answer;
  };
}

/**
 * Ask the seat at `path`: its answer `{ block, pending, unpoured }`, or null where no seat answers. An ask that `hands` keeps the line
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
  // (a hearing awaits the house, seconds at times), so the answer reaches the hook rather than an empty close.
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
      let answer = { block: null, pending: 0, unpoured: null };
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
