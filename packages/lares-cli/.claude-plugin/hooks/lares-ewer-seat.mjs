/*
 * lares-ewer-seat — THE EWER ON THE SEAT (lar:///ha.ka.ba/course/the-ear-hears-in-wikitext). Every body's standing seat (`lares mcp aho`)
 * listens on one local socket in the house's run dir, named for the body that spawned it (`seatPath`), so a summoned body, a
 * familiar and its arms all reach it. Each ask names its stream, and the seat FORWARDS it: one `ewer-pour` door call per wiki the
 * stream's pins rest in (`hearingsOf`), each running the ewer's act in that wiki's own engine, which moves the marks the wiki
 * holds and renders what moved. The seat keeps no cursor, so a seat that restarts hears what landed while it stood down, once.
 * A Stop counts and moves nothing. No seat standing: the asker hears nothing, and no clock decides.
 */
import { createHash } from "node:crypto";
import { createConnection, createServer } from "node:net";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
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

/**
 * One hearing, forwarded: `door({ recipe, key, params, count })` runs the ewer's act in one wiki and answers `{ heard, pending }`
 * (null where the house refused, which moves nothing there). Answers `{ block, pending }` across the wikis.
 */
export async function hearOf(at, door, { event, said = "" }) {
  const count = event === "Stop";
  const answers = await Promise.all(hearingsOf(at).map((h) => door({ ...h, params: { ...h.params, "ewer-said": said }, count }).catch(() => null)));
  const lines = [...new Set(answers.flatMap((a) => (typeof a?.heard === "string" ? a.heard.split(/\n(?! {4})/) : [])))];
  const pending = answers.reduce((n, a) => n + (Number(a?.pending) || 0), 0);
  return { block: count || lines.length === 0 ? null : hearBlock(at, lines), pending: count ? pending : lines.length };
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

/** Stand the seat's socket at `path`: each ask `{ stream, event, said }` forwards through `hear(at, asked)`. Answers `{ ready, close }`. */
export function standSeat(path, hear) {
  mkdirSync(dirname(path), { recursive: true });
  rmSync(path, { force: true });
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
      let answer = { block: null, pending: 0 };
      try {
        const asked = JSON.parse(raw.slice(0, nl));
        const at = summonedOf({ LARES_SUMMONED: asked.stream });
        if (at !== null) answer = await hear(at, asked);
      } catch { /* a garbled ask hears nothing */ }
      sock.end(JSON.stringify(answer));
    });
  });
  let open = true;
  const close = () => { if (!open) return; open = false; server.close(); rmSync(path, { force: true }); };
  // A socket that cannot stand leaves the seat ewerless, never fallen: every asker then hears that no seat stands.
  server.on("error", close);
  server.listen(path);
  return { ready: new Promise((resolve) => server.once("listening", resolve)), close };
}
