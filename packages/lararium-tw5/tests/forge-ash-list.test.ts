/**
 * `lar:///forge.law.ash-list`: the pure core names the shards that tend no seam and that no runner reaches; the reactor
 * reads the shard records through the filter door and pages the answer.
 */
import { describe, expect, test } from "vitest";
import { bagUri } from "@lararium/mesh/lar-uris";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { forgeAshList, FORGE_SHARD_PREFIX, type ForgeShard } from "../src/forge-ash-list.js";
import { makeForgeAshListReactor } from "../src/forge-ash-list-verb.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const shard = (path: string, tends = "", reads = ""): ForgeShard => ({ path, tends, reads });

describe("forgeAshList", () => {
  test("a shard that tends no seam and that nothing reaches stands ash-ready", () => {
    expect(forgeAshList([shard("tools/stray.mjs")])).toEqual(["tools/stray.mjs"]);
  });

  test("a seam tended keeps a shard", () => {
    expect(forgeAshList([shard("tools/a.mjs", "canon-prose")])).toEqual([]);
  });

  test("a runner's glob keeps a shard no file names; CONTROL: the glob reaches no deeper directory", () => {
    expect(forgeAshList([
      shard("tools/a.test.mjs"), shard("tools/x-witness.sh"), shard("tools/witness-all.sh"),
      shard("tools/sub/a.test.mjs"), shard("tools/sub/witness.sh"), shard("tools/x-witness.mjs"),
    ])).toEqual(["tools/sub/a.test.mjs", "tools/sub/witness.sh", "tools/x-witness.mjs"]);
  });

  test("another shard's reads reach a path; CONTROL: a shard naming itself reaches nothing", () => {
    expect(forgeAshList([
      shard("tools/run.sh", "canon-prose", "tools/lib.mjs"), shard("tools/lib.mjs"), shard("tools/self.mjs", "", "tools/self.mjs"),
    ])).toEqual(["tools/self.mjs"]);
  });

  test("a narrow directory named from outside reaches its files; CONTROL: named from inside, or `tools` whole, it reaches none", () => {
    const family = [shard("tools/fx/one.txt"), shard("tools/fx/two.txt")];
    expect(forgeAshList([shard("tools/t.test.mjs", "", "tools/fx"), ...family])).toEqual([]);
    expect(forgeAshList([shard("tools/fx/one.txt", "", "tools/fx"), shard("tools/fx/two.txt")])).toEqual(["tools/fx/one.txt", "tools/fx/two.txt"]);
    expect(forgeAshList([shard("tools/t.test.mjs", "", "tools"), ...family])).toEqual(["tools/fx/one.txt", "tools/fx/two.txt"]);
  });

  test("a directory past forty shards reads as breadth", () => {
    const wide = Array.from({ length: 41 }, (_, i) => shard(`tools/wide/${String(i).padStart(2, "0")}.txt`));
    expect(forgeAshList([shard("tools/t.test.mjs", "", "tools/wide"), ...wide])).toHaveLength(41);
  });
});

describe.skipIf(wikiSkip)(`the forge-ash-list reactor${skipNote}`, () => {
  const ctx: VerbContext = { daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) };
  const rig = async (paths: readonly string[]) => {
    const daemon = bagUri("daemon");
    const engine = await bootTestWiki({ tiddlers: [
      { title: "lar:///ha.ka.ba/lararium/config/current-wiki-bag", text: daemon },
      ...paths.map((path) => ({ title: `${FORGE_SHARD_PREFIX}${path}`, cid: "ni:///sha-256;x", tends: "", reads: "" })),
    ] });
    const composite = new CompositeStore();
    composite.addLayer({ bagId: daemon, store: new MemoryTiddlerStore(daemon), writable: true });
    return makeForgeAshListReactor({ composite, tw5: engine });
  };

  test("a list past one page rides whole across cursors, each answer naming what the records cannot show", async () => {
    const paths = Array.from({ length: 70 }, (_, i) => `tools/stray-${String(i).padStart(2, "0")}.mjs`);
    const law = await rig(paths);
    const seen: string[] = [];
    let after: string | null = null;
    do {
      const out = await law({ recipe: "default", ...(after ? { after } : {}) }, ctx) as { ash: string[]; next: string | null; total: number; shards: number; blind: string };
      expect(out).toMatchObject({ total: 70, shards: 70 });
      expect(out.ash.length).toBeLessThanOrEqual(32);
      expect(out.blind).toContain("never a burn list");
      seen.push(...out.ash);
      after = out.next;
    } while (after);
    expect(seen).toEqual(paths);
  });

  test("RED: a law that names no recipe reads the forge realm's own wiki, never the worn face's daemon wiki", async () => {
    const law = await rig(["tools/stray.mjs"]);
    await expect(law({}, ctx)).rejects.toMatchObject({ reason: "wiki-unreached" });
  });

  test("no shard record refuses by name, so an unlanded forge never reads clean", async () => {
    const law = await rig([]);
    await expect(law({ recipe: "default" }, ctx)).rejects.toMatchObject({ reason: "forge-shards-absent" });
  });
});
