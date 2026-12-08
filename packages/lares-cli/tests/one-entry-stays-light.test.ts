/**
 * door-entry-stays-light.test.ts — a record call's own entry loads the door shelf, never the engine's package index (which
 * costs every call about 1.8 s of module loading). Reads the BUILT entry in a fresh node, since the cost lives there.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { larIdentityDir } from "../src/env.js";
import { udsSocketPath } from "../src/local-connector.js";

const ENTRY = new URL("../dist/src/door-entry.js", import.meta.url).href;

/** Every module URL a fresh node loads to import the entry. */
function loadedBy(entry: string): string[] {
  const script = `
    const { registerHooks } = require("node:module");
    const seen = [];
    registerHooks({ load(url, context, next) { seen.push(url); return next(url, context); } });
    import(${JSON.stringify(entry)}).then(() => process.stdout.write(JSON.stringify(seen)));
  `;
  return JSON.parse(execFileSync(process.execPath, ["-e", script], { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" })) as string[];
}

describe("the record call's entry", () => {
  it("loads neither the node package index nor a module that boots the engine", () => {
    const loaded = loadedBy(ENTRY);
    expect(loaded).toContain(ENTRY);
    const heavy = /lararium-node\/dist\/src\/(index|sealed-acts|store-door-verbs|custody-holder|ward-credential|open-node-vessel)\.js$/;
    expect(loaded.filter((url) => heavy.test(url))).toEqual([]);
  }, 30_000);
});

const BIN = fileURLToPath(new URL("../bin/lares.mjs", import.meta.url));
const DISPATCHER = new URL("../dist/src/bin/lares.js", import.meta.url).href;

/** A preload that writes every module URL the process loaded into `seen` as it exits. */
const hookSource = (seen: string): string => `
  const { registerHooks } = require("node:module");
  const { writeFileSync } = require("node:fs");
  const urls = [];
  registerHooks({ load(url, context, next) { urls.push(url); return next(url, context); } });
  process.on("exit", () => writeFileSync(${JSON.stringify(seen)}, JSON.stringify(urls)));
`;

/** A container's environment over a scratch house. LARES_HOUSE_CLI names the bin itself, so a seated bench never routes the call away. */
const containerEnv = (house: string): NodeJS.ProcessEnv => ({ PATH: process.env["PATH"], HOME: house, LAR_ROOT: house, LARES_IN_CONTAINER: "1", LARES_HOUSE_CLI: BIN });

/** Every module URL the committed bin loads for one call under a container's environment, against an empty scratch house. */
function loadedInContainer(argv: readonly string[]): string[] {
  const house = mkdtempSync(join(tmpdir(), "door-light-"));
  const seen = join(house, "loaded.json");
  const hook = join(house, "hook.cjs");
  writeFileSync(hook, hookSource(seen));
  try {
    spawnSync(process.execPath, ["--require", hook, BIN, ...argv], { cwd: house, encoding: "utf8", env: containerEnv(house) });
    return JSON.parse(readFileSync(seen, "utf8")) as string[];
  } finally { rmSync(house, { recursive: true, force: true }); }
}

describe("a record call inside a container", () => {
  it("takes the light entry, never the dispatcher", () => {
    const loaded = loadedInContainer(["get", "title=x"]);
    expect(loaded).toContain(ENTRY);
    expect(loaded).not.toContain(DISPATCHER);
  }, 30_000);

  it("reads a standing vessel's socket without loading the node package index", async () => {
    const house = mkdtempSync(join(tmpdir(), "door-light-"));
    const before = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = house;
    let socket: string, identity: string;
    try { socket = udsSocketPath(); identity = larIdentityDir(); }
    finally { if (before === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = before; }
    mkdirSync(identity, { recursive: true });
    mkdirSync(dirname(socket), { recursive: true });
    writeFileSync(join(identity, ".vessel-key.json"), JSON.stringify({ verifyingKey: "ab".repeat(32) }));
    // A vessel that hangs up at once: the call reaches its socket and ends there.
    let reached = 0;
    const vessel = createServer((c) => { reached += 1; c.destroy(); });
    await new Promise<void>((resolve) => vessel.listen(socket, resolve));
    const hook = join(house, "hook.cjs"), seen = join(house, "loaded.json");
    writeFileSync(hook, hookSource(seen));
    try {
      const child = spawn(process.execPath, ["--require", hook, BIN, "get", "title=x"], { cwd: house, env: containerEnv(house), stdio: "ignore" });
      await new Promise<void>((resolve) => child.on("exit", () => resolve()));
      const loaded = JSON.parse(readFileSync(seen, "utf8")) as string[];
      expect(reached).toBeGreaterThan(0);
      expect(loaded.filter((url) => /lararium-node\/dist\/src\/index\.js$/.test(url))).toEqual([]);
    } finally {
      vessel.close();
      rmSync(socket, { force: true });
      rmSync(house, { recursive: true, force: true });
    }
  }, 30_000);

  it("keeps a host door on the dispatcher, spelled by address or by bearing", () => {
    for (const head of ["lar:///lares.lararium.status", "lares.lararium.status"]) {
      expect(loadedInContainer([head]), head).toContain(DISPATCHER);
    }
  }, 60_000);
});
