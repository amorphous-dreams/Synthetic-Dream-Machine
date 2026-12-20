/**
 * bag-put-reason.test — A `bag=` PUT NAMES WHY IT STANDS BELOW THE ENGINE (engine-writes ruling, 2026-12-02).
 *
 * Every write the memory stage cares about passes through the wiki engine, so the engine's hooks and the touch log see every
 * path. A bag's own seat writes the store past the engine, so the door lets it stand only for a named reason (`because=`:
 * genesis, custody, canon-copy-up, realm-book, sibling-lane) and echoes that reason in its receipt; a bag put naming none
 * refuses `bag-put-unreasoned` and names the cure (the wiki's own address, which rides the engine).
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import type { MemeVerbOptions } from "../src/meme-verbs.js";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const KAHU = await kahuHand();
const DAEMON = bagUri("daemon");

const ctx = (): VerbContext => ({
  daemon: {} as CompositeStore,
  invocation: { requestId: "r1" } as VerbContext["invocation"],
  cap: async () => ({ ok: true }),
});

function rig() {
  const store = new MemoryTiddlerStore(DAEMON);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store, writable: true });
  const opts: MemeVerbOptions = { composite, kahuReach: KAHU, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as MemeVerbOptions["tw5"] };
  return { opts, store };
}

describe("a bag put names the reason it stands below the engine", () => {
  test("RED: a bag put with no `because` refuses bag-put-unreasoned, names the wiki's address as the cure, and lands nothing", async () => {
    const r = rig();
    const put = makeTiddlerPutReactor(r.opts)({ bag: "daemon", title: "Bag note", text: "one" }, ctx());
    await expect(put).rejects.toMatchObject({ reason: "bag-put-unreasoned", message: expect.stringMatching(/lar:\/\/<wiki>\/<path>.*because=(genesis|custody)/s) });
    expect(await r.store.get("Bag note")).toBeNull();
  });

  test("RED: a reason outside the named set refuses the same way", async () => {
    const r = rig();
    await expect(makeTiddlerPutReactor(r.opts)({ bag: "daemon", title: "Bag note", text: "one", because: "whim" }, ctx())).rejects.toMatchObject({ reason: "bag-put-unreasoned" });
    expect(await r.store.get("Bag note")).toBeNull();
  });

  test("a named reason lands the record and the receipt carries the reason", async () => {
    const r = rig();
    for (const because of ["genesis", "custody", "canon-copy-up", "realm-book", "sibling-lane"]) {
      const made = await makeTiddlerPutReactor(r.opts)({ bag: "daemon", title: `Note ${because}`, text: "one", because }, ctx());
      expect(made).toMatchObject({ decision: "put", bag: DAEMON, because });
      expect((await r.store.get(`Note ${because}`))?.tiddler["text"]).toBe("one");
    }
  });

  test("CONTROL: a recipe= put stands unmoved and carries no reason", async () => {
    const r = rig();
    await expect(makeTiddlerPutReactor(r.opts)({ recipe: "default", title: "x", text: "y", because: "custody" }, ctx())).rejects.not.toMatchObject({ reason: "bag-put-unreasoned" });
  });
});

describe("a bag delete names the reason it stands below the engine", () => {
  const seeded = async () => {
    const r = rig();
    await makeTiddlerPutReactor(r.opts)({ bag: "daemon", title: "Bag note", text: "one", because: "custody" }, ctx());
    return r;
  };

  test("RED: a bag delete with no `because` refuses bag-delete-unreasoned, names the wiki's address as the cure, and removes nothing", async () => {
    const r = await seeded();
    await expect(makeTiddlerDeleteReactor(r.opts)({ bag: "daemon", title: "Bag note" }, ctx())).rejects.toMatchObject({ reason: "bag-delete-unreasoned", message: expect.stringMatching(/lar:\/\/<wiki>\/<path>.*because=(genesis|custody)/s) });
    expect((await r.store.get("Bag note"))?.meta?.deleted).toBeFalsy();
  });

  test("RED: a reason outside the named set refuses the same way", async () => {
    const r = await seeded();
    await expect(makeTiddlerDeleteReactor(r.opts)({ bag: "daemon", title: "Bag note", because: "whim" }, ctx())).rejects.toMatchObject({ reason: "bag-delete-unreasoned" });
  });

  test("a named reason removes the record and the receipt carries the reason", async () => {
    const r = await seeded();
    const gone = await makeTiddlerDeleteReactor(r.opts)({ bag: "daemon", title: "Bag note", because: "custody" }, ctx());
    expect(gone).toMatchObject({ decision: "removed", because: "custody" });
  });

  test("CONTROL: an absent record under a named reason answers absent", async () => {
    const r = rig();
    expect(await makeTiddlerDeleteReactor(r.opts)({ bag: "daemon", title: "Nope", because: "genesis" }, ctx())).toMatchObject({ decision: "absent" });
  });
});
