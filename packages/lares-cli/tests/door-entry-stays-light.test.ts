/**
 * door-entry-stays-light.test.ts — a record call's own entry loads the door shelf, never the engine's package index (which
 * costs every call about 1.8 s of module loading). Reads the BUILT entry in a fresh node, since the cost lives there.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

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
