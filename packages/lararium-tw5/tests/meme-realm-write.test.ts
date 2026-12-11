/**
 * meme-realm-write.test — THE STEWARD WRITE PATH: `lares put title=<uri> bag=<x>` for a bag the REALM carries.
 *
 * The ruling (realm-bag-brief #/what-a-relation-bag-needs, item 5): the read cap is CONTRACT — the whole
 * contracted cabal — and the write cap is the NAMED STEWARDS' SET. The daemon island mounts no layer for a
 * relation-carried bag (it is nobody's mounted layer; the read reaches it by access), so today EVERY put to
 * it refuses. A put now resolves the realm doc's OWN store first, for a caller whose nym stands in the
 * standing registration's `keptBy`, and falls through unchanged for every other hand.
 *
 * Proven:
 *   · a steward's put lands on the REALM doc — the ford's one book,
 *   · a hand outside `keptBy` draws `holds no writable layer` BYTE-IDENTICAL to the refusal it draws with no
 *     realm at all (the CONTROL that pins the refusal's bytes),
 *   · a bag the realm carries nothing for falls through untouched,
 *   · the READ path is unmoved — a get still reaches the realm doc by access,
 *   · ONE SHORE: the realm bag stands as a layer of the daemon wiki's own stack; a bag no stack holds refuses
 *     `wiki-layer-unstacked`, and no `realm=` names a second road.
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri, recipeUri } from "@lararium/mesh/lar-uris";
import { type LarTiddlerStore } from "@lararium/mesh/tiddler-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeMemeGetReactor, type MemeVerbOptions } from "../src/meme-verbs.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

/** `lares` is system canon: a steward's realm grant AND the Kahu cabal's reach both stand before a put lands. */
const KAHU = await kahuHand();

const URI = "lar:///t/ford";
const LARES = bagUri("lares");
const meme = (slot: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n` +
  `<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/ford"\n\`\`\`\n\n<<~ ahu slot=\`#${slot}\`>>\n\n! ${slot}\n\n<<~/ahu>>\n\n` +
  `<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

const ctx = (): VerbContext => ({
  daemon: {} as CompositeStore,
  invocation: { requestId: "r1" } as VerbContext["invocation"],
  cap: async () => ({ ok: true }),
});

/** B's island: her own writable DAEMON layer and no layer at all for the relation-carried bag, plus a realm
 *  that carries `bags/lares` kept by `keptBy`. `caller` is the nym this vessel pinned when its hand signed. */
function rig(keptBy: readonly string[], caller: string | null) {
  const realmDoc = new MemoryTiddlerStore(LARES);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: bagUri("daemon"), store: new MemoryTiddlerStore(bagUri("daemon")), writable: true });
  const daemonRecipe = { tiddler: { title: recipeUri("catalog", "daemon"), "bag-stack": `${bagUri("daemon")} ${LARES} ${bagUri("garden")}` } };
  const opts: MemeVerbOptions = {
    composite,
    kahuReach: KAHU,
    tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as MemeVerbOptions["tw5"],
    recipeOf: async (slug) => (slug === "daemon" ? daemonRecipe : null),
    reach: async (key): Promise<LarTiddlerStore | null> => (key === LARES ? realmDoc : null),
    realmReadable: async (bag): Promise<LarTiddlerStore | null> => (bag === LARES ? realmDoc : null),
    realmWritable: async (bag): Promise<LarTiddlerStore | null> => {
      const steward = caller === "nym-a" || caller === "nym-b" || caller === "nym-c";
      return bag === LARES && steward && keptBy.includes(caller!) ? realmDoc : null;
    },
  };
  return { opts, composite, realmDoc };
}

const refusalOf = async (opts: MemeVerbOptions, bag = "lares"): Promise<string> => {
  try { await makeTiddlerPutReactor(opts)({ title: URI, bag, because: "realm-book", text: meme("/x") }, ctx()); return "(landed)"; }
  catch (e) { return e instanceof Error ? e.message : String(e); }
};

describe("a put naming bag= — a bag the realm carries", () => {
  test("a STEWARD's put lands on the REALM doc — B writes the ford's one book", async () => {
    const r = rig(["nym-a", "nym-b"], "nym-b");
    const receipt = await makeTiddlerPutReactor(r.opts)({ title: URI, bag: "lares", because: "realm-book", text: meme("/b") }, ctx());
    expect(receipt["decision"]).toBe("put");
    expect(await r.realmDoc.get(URI)).not.toBeNull();
  });

  test("CONTROL: a hand outside keptBy draws `holds no writable layer`, byte-identical to no-realm-at-all", async () => {
    const outside = rig(["nym-a"], "nym-c");
    const noRealm = rig([], null);
    delete (noRealm.opts as { realmWritable?: unknown }).realmWritable;
    const said = await refusalOf(outside.opts);
    expect(said).toContain("holds no writable layer");
    expect(said).toBe(await refusalOf(noRealm.opts));
    expect(await outside.realmDoc.get(URI)).toBeNull();
  });

  test("a stacked library bag with no mounted layer takes a put through its registry entry, and a get reads it back", async () => {
    const r = rig(["nym-a"], "nym-c");
    const garden = bagUri("garden");
    const doc = new MemoryTiddlerStore(garden);
    const opts: MemeVerbOptions = { ...r.opts, libraryWritable: async (bag) => (bag === garden ? doc : null), reach: async (key) => (key === garden ? doc : null) };
    const receipt = await makeTiddlerPutReactor(opts)({ title: URI, bag: "garden", because: "custody", text: meme("/s") }, ctx());
    expect(receipt["decision"]).toBe("put");
    expect(await doc.get(URI)).not.toBeNull();
    const got = await makeMemeGetReactor(opts)({ uri: URI, bag: "garden" }, ctx());
    expect((got["meme"] as { text: string } | null)?.text).toContain("#/s");
  });

  test("CONTROL: a layer mounted read-only stays shut, whatever its registry entry names", async () => {
    const r = rig(["nym-a"], "nym-a");
    const garden = bagUri("garden");
    const entry = new MemoryTiddlerStore(garden);
    r.composite.addLayer({ bagId: garden, store: new MemoryTiddlerStore(garden), writable: false });
    expect(await refusalOf({ ...r.opts, libraryWritable: async () => entry }, "garden")).toContain("holds no writable layer");
    expect(await entry.get(URI)).toBeNull();
  });

  test("CONTROL: a bag the realm carries nothing for falls through untouched", async () => {
    const r = rig(["nym-a"], "nym-a");
    expect(await refusalOf(r.opts, "garden")).toContain("holds no writable layer");
  });

  test("CONTROL: the READ path is unmoved — a get still reaches the realm doc by access", async () => {
    const r = rig(["nym-a"], "nym-a");
    await makeTiddlerPutReactor(r.opts)({ title: URI, bag: "lares", because: "realm-book", text: meme("/a") }, ctx());
    const got = await makeMemeGetReactor(r.opts)({ uri: URI, bag: "lares" }, ctx());
    expect((got["meme"] as { text: string } | null)?.text).toContain("#/a");
  });

  test("ONE SHORE: a bag the daemon wiki does not stack refuses wiki-layer-unstacked, and realm= opens no second road", async () => {
    const r = rig(["nym-a"], "nym-a");
    expect(await refusalOf(r.opts, "elsewhere")).toMatch(/^wiki-layer-unstacked: /);
    await makeTiddlerPutReactor(r.opts)({ title: URI, bag: "lares", because: "realm-book", realm: "c".repeat(64), text: meme("/one") }, ctx());
    expect(JSON.stringify(await r.realmDoc.get(URI))).toContain("#/one");
    await expect(makeMemeGetReactor(r.opts)({ uri: URI, bag: "elsewhere" }, ctx())).rejects.toMatchObject({ reason: "wiki-layer-unstacked" });
  });
});
