/**
 * one-entry-stays-light.test.ts — ONE ROAD PER CALL, WHATEVER THE SEAT (yin-collapse). The committed bin hands every line to the
 * one client entry (`jalan`); a record call there loads the door shelf alone, never the dispatcher's table nor the engine's
 * package index (about 1.8 s of module loading), from a container, a host that names its own root, a host that names none, and a
 * bench that still carries an old house-cli seat. The dispatcher loads only behind the one seam: a line no call heads, or a call
 * the vessel answers `handler: host`. Reads the BUILT entry in a fresh node, since the cost lives there.
 */
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { larIdentityDir } from "../src/env.js";
import { udsSocketPath } from "../src/local-connector.js";

const ENTRY = new URL("../dist/src/jalan.js", import.meta.url).href;
const BIN = fileURLToPath(new URL("../bin/lares.mjs", import.meta.url));
const DISPATCHER = new URL("../dist/src/bin/lares.js", import.meta.url).href;
/** The island modules, and the document engine itself: a terminal line asks a house that holds the store, and opens none. */
const HEAVY = /lararium-node\/dist\/src\/(index|sealed-acts|store-door-verbs|custody-holder|ward-credential|open-node-vessel)\.js$|lararium-tw5\/dist\/index\.js$|\/@automerge\//;

describe("the one client entry", () => {
  // THE DISPATCHER LOADS NO COMMAND: a mistyped word hears its answer before any command's code, or the wiki engine, reaches the terminal.
  it.each([["the client entry", ENTRY], ["the dispatcher", DISPATCHER]])("%s loads neither a package index nor a module that boots the engine", (_name, entry) => {
    const script = `
      const { registerHooks } = require("node:module");
      const seen = [];
      registerHooks({ load(url, context, next) { seen.push(url); return next(url, context); } });
      import(${JSON.stringify(entry)}).then(() => process.stdout.write(JSON.stringify(seen)));
    `;
    const loaded = JSON.parse(execFileSync(process.execPath, ["-e", script], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" })) as string[];
    expect(loaded).toContain(entry);
    expect(loaded.filter((url) => HEAVY.test(url))).toEqual([]);
  }, 30_000);
});

/** A preload that appends every module URL the process loads to `seen`, one per line, as it loads (a killed child keeps its list). */
const hookSource = (seen: string): string => `
  const { registerHooks } = require("node:module");
  const { appendFileSync } = require("node:fs");
  registerHooks({ load(url, context, next) { appendFileSync(${JSON.stringify(seen)}, url + "\\n"); return next(url, context); } });
`;

type Seat = "container" | "host-root" | "bench";

/** A seat's environment over a scratch house. Every seat names the scratch root, so the call reaches the scratch socket. */
function seatEnv(seat: Seat, house: string): NodeJS.ProcessEnv {
  const base = { PATH: process.env["PATH"], HOME: house, LAR_ROOT: house };
  return seat === "container" ? { ...base, LARES_VESSEL_IMAGE: "1" } : base;
}

/** A scratch house with a vessel key and a socket answering each line with `reply` (or hanging up at once on null). */
async function scratchHouse(seat: Seat, reply: ((n: number, line: Record<string, unknown>) => Record<string, unknown> | null)) {
  const house = mkdtempSync(join(tmpdir(), "one-entry-"));
  const before = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = house;
  let socket: string, identity: string;
  try { socket = udsSocketPath(); identity = larIdentityDir(); }
  finally { if (before === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = before; }
  mkdirSync(identity, { recursive: true });
  mkdirSync(dirname(socket), { recursive: true });
  writeFileSync(join(identity, ".vessel-key.json"), JSON.stringify({ verifyingKey: "ab".repeat(32) }));
  // AN OLD BENCH SEAT names another bin: the one road reads it no more.
  if (seat === "bench") { mkdirSync(join(house, ".lares"), { recursive: true }); writeFileSync(join(house, ".lares", "house-cli"), "/nonexistent/other/bin/lares.mjs\n"); }
  let n = 0;
  const vessel = createServer((c) => {
    c.setEncoding("utf8");
    let buf = "";
    c.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl === -1) return;
      n += 1;
      const answer = reply(n, JSON.parse(buf.slice(0, nl)) as Record<string, unknown>);
      if (answer === null) c.destroy(); else c.end(JSON.stringify(answer) + "\n");
    });
    c.on("error", () => {});
  });
  await new Promise<void>((resolve) => vessel.listen(socket, resolve));
  return {
    house, reached: () => n,
    close: () => { vessel.close(); rmSync(socket, { force: true }); rmSync(house, { recursive: true, force: true }); },
  };
}

/** Run the committed bin on `argv` at a seat; answer the module URLs it loaded. A child still running at `patienceMs` ends. */
async function loadedAt(seat: Seat, house: string, argv: readonly string[], patienceMs = 20_000, cwd = house): Promise<string[]> {
  const hook = join(house, "hook.cjs"), seen = join(house, "loaded.txt");
  writeFileSync(hook, hookSource(seen));
  const child = spawn(process.execPath, ["--require", hook, BIN, ...argv], { cwd, env: seatEnv(seat, house), stdio: "ignore" });
  const killer = setTimeout(() => child.kill("SIGKILL"), patienceMs);
  await new Promise<void>((resolve) => child.on("exit", () => resolve()));
  clearTimeout(killer);
  return existsSync(seen) ? readFileSync(seen, "utf8").split("\n").filter(Boolean) : [];
}

describe("a record call, from every seat", () => {
  for (const seat of ["container", "host-root", "bench"] as const) {
    it(`${seat}: takes the one entry to the vessel's socket, never the dispatcher nor the node package index`, async () => {
      const h = await scratchHouse(seat, () => null);
      try {
        const loaded = await loadedAt(seat, h.house, ["get", "title=x"]);
        expect(h.reached()).toBeGreaterThan(0);
        expect(loaded).toContain(ENTRY);
        expect(loaded).not.toContain(DISPATCHER);
        expect(loaded.filter((url) => /lararium-node\/dist\/src\/index\.js$/.test(url))).toEqual([]);
      } finally { h.close(); }
    }, 60_000);
  }
});

/** Run the committed bin on `argv` in the container seat; answer its stdout (the render's text rides it). */
async function stdoutAt(house: string, argv: readonly string[], cwd = house): Promise<string> {
  const child = spawn(process.execPath, [BIN, ...argv], { cwd, env: seatEnv("container", house), stdio: ["ignore", "pipe", "ignore"] });
  let out = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => { out += chunk; });
  const killer = setTimeout(() => child.kill("SIGKILL"), 20_000);
  await new Promise<void>((resolve) => child.on("exit", () => resolve()));
  clearTimeout(killer);
  return out;
}

describe("a render line (lar:///ink-clerk.the-render-answers-in-time)", () => {
  // THE RENDER'S COST READS IN MODULES AND ASKS, NEVER A CLOCK: the vessel renders in one ask, and a line that loads the
  // dispatcher's table (about 1,400 modules, the engine's packages among them) spends seconds before it asks at all.
  const WIKI_DOOR = new URL("../dist/src/commands/wiki.js", import.meta.url).href;
  const vessel = (heard: string[]) => (_n: number, line: Record<string, unknown>) => {
    if (typeof line["verb"] !== "string") return null;
    heard.push(line["verb"]);
    const output = line["verb"] === "wiki-render" ? { recipe: "default", title: "T", form: "text", text: "the rendered text" } : {};
    return { status: "done", requestId: line["requestId"], results: { summary: { ok: true, output } } };
  };

  it("loads neither the dispatcher, the wiki door's table nor the node package index, and asks the vessel twice: bind, render", async () => {
    const heard: string[] = [];
    const h = await scratchHouse("container", vessel(heard));
    try {
      const loaded = await loadedAt("container", h.house, ["wiki", "render", "T", "recipe=default", "form=text", "json=true"]);
      expect(loaded).toContain(ENTRY);
      expect(loaded).not.toContain(DISPATCHER);
      expect(loaded).not.toContain(WIKI_DOOR);
      expect(loaded.filter((url) => HEAVY.test(url))).toEqual([]);
      expect(heard).toEqual(["call", "wiki-render"]);
    } finally { h.close(); }
  }, 60_000);

  it("lands the vessel's text on stdout", async () => {
    const h = await scratchHouse("container", vessel([]));
    try {
      const out = await stdoutAt(h.house, ["wiki", "render", "T", "recipe=default", "form=text", "json=true"]);
      expect(JSON.parse(out)).toMatchObject({ ok: true, data: { text: "the rendered text" } });
    } finally { h.close(); }
  }, 60_000);

  it("a render that lands files (output=workspace) still takes the seam", async () => {
    const h = await scratchHouse("container", () => null);
    try {
      const loaded = await loadedAt("container", h.house, ["wiki", "render", "[tag[x]]", "recipe=default", "output=workspace"]);
      expect(loaded).toContain(DISPATCHER);
    } finally { h.close(); }
  }, 60_000);
});

describe("spirit lines", () => {
  for (const verb of ["om", "ah", "hum"]) {
    it(`${verb} opens no store engine and no dispatcher`, async () => {
      const h = await scratchHouse("container", () => null);
      try {
        const loaded = await loadedAt("container", h.house, ["spirit", verb, "pueo"]);
        expect(loaded).not.toContain(DISPATCHER);
        expect(loaded).toContain(new URL("../dist/src/commands/spirit.js", import.meta.url).href);
        expect(loaded.filter((url) => HEAVY.test(url))).toEqual([]);
      } finally { h.close(); }
    }, 60_000);
  }
});

describe("the hook's own line", () => {
  it("the bare `surface check` reads the pool without the dispatcher, the package index or the vessel", async () => {
    const h = await scratchHouse("container", () => null);
    try {
      const pool = join(h.house, "realms", "heron");
      mkdirSync(pool, { recursive: true });
      execFileSync("git", ["init", "-q", pool]);
      const read = await loadedAt("container", h.house, ["surface", "check"], 20_000, pool);
      expect(read).toContain(new URL("../dist/src/commands/surface-check.js", import.meta.url).href);
      expect(read).not.toContain(DISPATCHER);
      expect(read.filter((url) => HEAVY.test(url))).toEqual([]);
      expect(h.reached()).toBe(0);
      expect(await stdoutAt(h.house, ["surface", "check"], pool)).toContain('holds the realm "heron" alone');
    } finally { h.close(); }
  }, 60_000);
});

describe("the one seam", () => {
  it("a call the vessel binds as a host door loads the dispatcher only after the vessel answered", async () => {
    const h = await scratchHouse("host-root", (n, line) => n === 1
      ? { status: "done", requestId: line["requestId"], results: { summary: { ok: true, output: { handler: "host", address: "lar:///lares.lararium.status", params: {} } } } }
      : null);
    try {
      const loaded = await loadedAt("host-root", h.house, ["lares.lararium.status"]);
      expect(h.reached()).toBeGreaterThan(0);
      expect(loaded).toContain(ENTRY);
      expect(loaded).toContain(DISPATCHER);
    } finally { h.close(); }
  }, 60_000);

  it("a door line (no call heads it) takes the seam", async () => {
    const h = await scratchHouse("host-root", () => null);
    try {
      const loaded = await loadedAt("host-root", h.house, ["ddate"]);
      expect(loaded).toContain(DISPATCHER);
    } finally { h.close(); }
  }, 60_000);
});
