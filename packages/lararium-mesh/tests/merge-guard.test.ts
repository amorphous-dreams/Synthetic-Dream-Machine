/**
 * merge-guard — a direct `handle.merge(other)` runs the prototype-key door on both sides.
 *
 * `mergeGuarded` refuses a hostile SOURCE by name before the merge, so the target never takes the bytes, and asserts the MERGED
 * result after, since a merge result's view can hide the key. `wait-handle.ts` once late-merged a remote into its fallback; that
 * late merge burned with the boot hold (0e7e6bb76: a slot resolves on its source's verdict), so it merges nothing now, and
 * `genesis-intake.ts` merges no genesis document into another (the island stays the founding record). Reds: a hostile source
 * refuses and leaves the target untouched; no source file merges a handle but through the guard. CONTROLS: a clean source
 * merges; the helper still merges through the handle's own merge.
 */
import { describe, expect, test } from "vitest";
import { createHash } from "node:crypto";
import { applyChanges, change, getAllChanges, init, save } from "@automerge/automerge";
import { readdirSync, readFileSync } from "node:fs";
import { openRepo } from "../src/automerge-repo.js";
import { MemoryBackend } from "../src/document-backend.js";
import { mergeGuarded } from "../src/prototype-key-shore.js";
import { isVerbRefusal } from "../src/verb-refusal.js";

type Doc = { tiddlers: Record<string, unknown> };
const hostileBytes = (): Uint8Array => {
  const doc = change(init<Doc>(), (d) => { d.tiddlers = { ZZZZZZZZZ: { "lar:///phantom": { tiddler: { title: "p" } } }, real: { tiddler: { title: "real" } } }; });
  let b = Buffer.from(getAllChanges(doc)[0]!);
  b = Buffer.from(b.toString("latin1").split("ZZZZZZZZZ").join("__proto__"), "latin1");
  createHash("sha256").update(b.subarray(8)).digest().copy(b, 4, 0, 4);
  return save(applyChanges(init<Doc>(), [new Uint8Array(b)])[0]);
};
const cleanBytes = (): Uint8Array => save(change(init<Doc>(), (d) => { d.tiddlers = { other: { tiddler: { title: "o" } } }; }));
const repo = () => openRepo({ backend: new MemoryBackend() });

describe("mergeGuarded", () => {
  test("RED: a hostile source refuses by name before the merge and the target stays untouched", async () => {
    const r = repo();
    const target = await r.import<Doc>(cleanBytes()), source = await r.import<Doc>(hostileBytes());
    const before = Object.keys(target.doc()!.tiddlers);
    let caught: unknown;
    try { mergeGuarded(target, source, "probe"); } catch (e) { caught = e; }
    expect(isVerbRefusal(caught)).toBe(true);
    expect((caught as { reason: string }).reason).toBe("prototype-key");
    expect(Object.keys(target.doc()!.tiddlers)).toEqual(before);
  });
  test("CONTROL: a clean source merges", async () => {
    const r = repo();
    const target = await r.import<Doc>(cleanBytes());
    const source = await r.clone(target);
    await source.change((d) => { d.tiddlers["second"] = { tiddler: { title: "s" } }; });
    mergeGuarded(target, source, "probe");
    expect(Object.keys(target.doc()!.tiddlers).sort()).toEqual(["other", "second"]);
  });
});

describe("the call sites merge through the guard", () => {
  const src = (f: string) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  test("RED: no source file merges a handle but through the guard; wait-handle.ts and genesis-intake.ts merge nothing", () => {
    expect(src("wait-handle.ts")).not.toMatch(/\.merge\(|mergeGuarded\(/);
    expect(src("genesis-intake.ts")).not.toMatch(/\.merge\(|mergeGuarded\(/);
    const bare = readdirSync(new URL("../src/", import.meta.url), { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith(".ts") && f !== "prototype-key-shore.ts")
      .filter((f) => /\b\w+\.merge\(/.test(src(f)));
    expect(bare).toEqual([]);
  });
  test("CONTROL: the helper itself still merges through the handle's own merge", () => {
    expect(src("prototype-key-shore.ts")).toMatch(/target\.merge\(source as never\)/);
  });
});
