/*
 * lares-ewer-seat — THE EWER ON THE SEAT (lar:///ha.ka.ba/course/the-ear-hears-in-wikitext). Every body's standing seat (`lares mcp aho`)
 * listens on one local socket in the house's run dir, named for the body that spawned it (`seatPath`), so a summoned body, a
 * familiar and its arms all reach it. Each ask names its stream, and the seat FORWARDS it: one `ewer-pour` door call per wiki the
 * stream's pins rest in (`hearingsOf`), each running the ewer's act in that wiki's own engine, which moves the marks the wiki
 * holds and renders what moved. The seat keeps no cursor, so a seat that restarts hears what landed while it stood down, once.
 * A Stop counts and moves nothing. No seat standing: the asker hears nothing, and no clock decides.
 *
 * A DEAF SEAT SAYS SO: where a wiki's door refuses or no house answers, the answer carries `deaf`, the reason, and never a bare
 * zero, since a zero reads as a quiet house.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { hearBlock, hearingsOf, summonedOf } from "./lares-hear-core.mjs";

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

/**
 * One hearing, forwarded: `door({ recipe, key, params, count })` runs the ewer's act in one wiki and answers `{ heard, pending }`,
 * or `{ deaf }` where the house refused, which moves nothing there. Answers `{ block, pending, deaf }` across the wikis; `deaf`
 * names each reason once, or null where every wiki answered.
 */
export async function hearOf(at, door, { event, said = "" }) {
  const count = event === "Stop";
  const answers = await Promise.all(hearingsOf(at).map(async (h) => {
    try { return (await door({ ...h, params: { ...h.params, "ewer-said": said }, count })) ?? { deaf: reasonOf(null) }; } catch (why) { return { deaf: reasonOf(why) }; }
  }));
  const lines = [...new Set(answers.flatMap((a) => (typeof a.heard === "string" ? a.heard.split(/\n(?! {4})/) : [])))];
  const pending = answers.reduce((n, a) => n + (Number(a.pending) || 0), 0);
  const deaf = [...new Set(answers.flatMap((a) => (a.deaf === undefined ? [] : [reasonOf(a.deaf)])))].join(" · ") || null;
  return { block: count || lines.length === 0 ? null : hearBlock(at, lines), pending: count ? pending : lines.length, deaf };
}

/**
 * A seat's hearing over `door`. A tool call hears a reason once, when it arrives or changes; a turn's start and a Stop name it each
 * time while it stands, so a turn that opens without one hears.
 */
export function hearing(door) {
  const told = new Map();
  return async (at, asked) => {
    const answer = await hearOf(at, door, asked);
    const same = told.get(at.address) === answer.deaf;
    told.set(at.address, answer.deaf);
    return asked.event === "PostToolUse" && same ? { ...answer, deaf: null } : answer;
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
    let raw = "";
    sock.setEncoding("utf8");
    sock.on("error", () => {});
    sock.on("data", async (chunk) => {
      raw += chunk;
      const nl = raw.indexOf("\n");
      if (nl < 0) return;
      let answer = { block: null, pending: 0, deaf: null };
      try {
        const asked = JSON.parse(raw.slice(0, nl));
        const at = summonedOf({ LARES_SUMMONED: asked.stream });
        if (at !== null) answer = await hear(at, asked);
      } catch { /* a garbled ask hears nothing */ }
      sock.end(JSON.stringify(answer));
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
