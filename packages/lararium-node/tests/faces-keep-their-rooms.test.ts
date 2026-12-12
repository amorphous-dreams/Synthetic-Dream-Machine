/**
 * faces-keep-their-rooms — THE WALL HAS A WITNESS: one face's memory stage never reaches another face through a shared file.
 *
 * Two faces stand founded in one scratch house (h-one lit beside the worn h-zero, h-two lit). A memory tiddler
 * (`lar:///ha.ka.ba/memory/…`) lands under h-one's daemon wiki. The witness reads:
 *   W1 — every file in the whole projections tree that carries it rests under h-one's own face root, none beside it
 *        (no other face's root, no `realms/`, no shared projection folder)
 *   W2 — no file in the checkout (tracked or untracked, ignore rules honoured) carries it
 *   W3 — h-two's own engine and composite miss it: its reads of its own stage find nothing
 * Cross-face recall rides vota alone (face-intent-plane #/the-lift); no shared file carries it.
 */
import { bootTestWiki, vendoredCore } from "../../lararium-tw5/tests/test-wiki.js";
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../../lararium-tw5/src/memory-store.js";
import { TW5Engine } from "../../lararium-tw5/src/tw5-vm.js";
import { daemonDiskMirrors, faceRoot, litFaceDiskMirrors } from "../src/bag-paths.js";
import { mountDiskProjection, mountLitFaceProjection } from "../src/island-behaviors.js";
import type { LarDiskProjector } from "../src/disk-projector.js";

void bootTestWiki;
const WORKING = wikiSlotUri("daemon", "working");
const origin = { kind: "operator-import", sessionId: "faces-keep-their-rooms" } as const;
const relationOf = (face: number): string => `0000000${face}-0000-4000-8000-00000000000${face}`;
const MEMORY = "lar:///ha.ka.ba/memory/walk/face-one-secret";
const MARK = "ONLY-FACE-ONE-REMEMBERS-THIS-9f3c";

let root = "";
afterEach(() => { if (root) { rmSync(root, { recursive: true, force: true }); root = ""; } });

async function faceEngine() {
  const working = new MemoryTiddlerStore("working");
  const composite = new CompositeStore();
  composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
  const tw5 = new TW5Engine();
  await tw5.boot(vendoredCore());
  const write = async (title: string, text: string): Promise<void> => {
    await working.put({ tiddler: { title, text } }, origin);
    tw5.$tw.wiki.addTiddler(new tw5.$tw.Tiddler({ title, text, "$origin-bag": WORKING }));
  };
  return { tw5, composite, write };
}

/** Every file path under a folder (absolute), recursively, whose bytes or name carry the needle. */
function filesCarrying(dir: string, needle: string): string[] {
  if (!existsSync(dir)) return [];
  const hits: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) { if (p.includes(needle)) hits.push(p); walk(p); }
      else if (p.includes(needle) || readFileSync(p, "utf8").includes(needle)) hits.push(p);
    }
  };
  walk(dir);
  return hits;
}

describe("faces keep their rooms", () => {
  test("a memory tiddler written under face 1 reaches no shared file, no checkout file, and no read of face 2", async () => {
    root = mkdtempSync(join(tmpdir(), "lar-faces-walls-"));
    const projections = join(root, "projections");
    const ctx = (e: { tw5: TW5Engine; composite: CompositeStore }) => ({ tw5: e.tw5, composite: e.composite, post: () => undefined, wikiUri: "daemon" }) as never;
    const h0 = await faceEngine(), h1 = await faceEngine(), h2 = await faceEngine();
    const manifest = { diskMirrors: daemonDiskMirrors({ projectionRoot: projections, canonBags: join(root, "bags"), face: { relation: relationOf(0), segment: "h-zero" } }) } as never;
    const stopWorn = mountDiskProjection(manifest, ctx(h0))!;
    const projectors: Record<number, LarDiskProjector | null> = { 1: null, 2: null };
    const light = (n: number, segment: string, e: typeof h1) => mountLitFaceProjection(manifest,
      { handleIndex: n, diskMirrors: litFaceDiskMirrors(projections, { relation: relationOf(n), segment }) }, e, ctx(h0),
      { projectionsRoot: projections, projected: (p) => { projectors[n] = p; } });
    const stop1 = light(1, "h-one", h1), stop2 = light(2, "h-two", h2);
    try {
      expect(stop1).toBeTypeOf("function"); expect(stop2).toBeTypeOf("function");
      await h1.write(MEMORY, `memory stage of face one: ${MARK}`);
      await h2.write("lar:///ha.ka.ba/memory/walk/face-two-own", "face two remembers only its own");
      await Promise.all([projectors[1]?.idle(), projectors[2]?.idle()]);

      // W1 — the projections tree: the one witness file stands under h-one's own root, and nowhere else.
      const own = faceRoot(projections, "h-one");
      const hits = filesCarrying(projections, MARK);
      expect(hits.length, "face one's own projector landed the memory").toBeGreaterThan(0);
      for (const h of hits) expect(h.startsWith(own + sep), `leak: ${relative(projections, h)} stands outside face one's root`).toBe(true);
      expect(filesCarrying(faceRoot(projections, "h-two"), MARK)).toEqual([]);
      expect(filesCarrying(faceRoot(projections, "h-zero"), MARK)).toEqual([]);
      expect(filesCarrying(join(root, "bags"), MARK)).toEqual([]);

      // W2 — the checkout, tracked or untracked (ignore rules honoured).
      const checkout = execFileSync("git", ["rev-parse", "--show-toplevel"], { cwd: dirname(fileURLToPath(import.meta.url)), encoding: "utf8" }).trim();
      let grep = "";
      try { grep = execFileSync("git", ["grep", "-lF", "--untracked", MARK, "--", ":!packages/lararium-node/tests/faces-keep-their-rooms.test.ts"], { cwd: checkout, encoding: "utf8" }); } catch { /* exit 1: no match */ }
      expect(grep.trim(), "the checkout carries the memory").toBe("");

      // W3 — face two's reads of its own stage miss it.
      expect(await h2.composite.get(MEMORY)).toBeNull();
      expect(await h2.composite.listVisible()).not.toContain(MEMORY);
      expect(h2.tw5.$tw.wiki.getTiddler(MEMORY)).toBeUndefined();
      expect(await h1.composite.get(MEMORY)).not.toBeNull();
    } finally { await stop1?.(); await stop2?.(); await stopWorn(); }
  }, 60_000);
});
