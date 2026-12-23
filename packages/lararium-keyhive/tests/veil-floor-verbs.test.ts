/**
 * THE FLOOR'S VERB GATE NAMES THE FLOOR KEY (in-house ruling 7, 2026-11-12, the-veil-ladder#/the-base-model).
 *
 * The wiki-minting and composing verbs refuse where the vessel cannot seal what they write. The capability: the floor's
 * rest key stands on the vessel (its grant reads `stands`). No control document stands at any floor here: a place holds
 * none until a face lands (operator ruling 2026-11-09). A face seated passes as before.
 *
 *   G1 — an unlocked veil floor (no face, NO control document, the floor key standing) mints a wiki as the veil: its
 *        catalog entry carries `face-reach = vessel-only`, and its canon document files as the vessel's own (announced
 *        `floor`, then named by a `floor/slot/<slug>/canon` entry of the place's daemon document) in the same act
 *   G2 — a locked floor (`vessel-locked`) still refuses by naming the lift, and writes nothing
 *   G3 — a herm (`floor-unkeyed`: it derives no floor key) still refuses by naming the lift, and registers no floor entry
 *   G4 — a grant by the floor key opens the wiki layers the floor's registry names, to a local ask alone; a herm lays no floor and
 *        its place holds the herm's own layers; a locked floor's refusal keeps its name
 */
import { describe, test, expect } from "vitest";
import { makeIslandRepo } from "@lararium/mesh/island-repo-door";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { ANSWER_HOME_ID, DAEMON_BAG_ID, recipeUri } from "@lararium/mesh/lar-uris";
import { answerStore } from "@lararium/mesh/answer-home";
import { emptyLarDoc, mutableLarRecord, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { floorSlotTitle } from "@lararium/mesh/device-daemon-docs";
import { isVeilBagEntry } from "@lararium/mesh/catalog-view";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { FLOOR_BAG, wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore, VerbTable } from "@lararium/tw5";
import { operatorDaemonOptions } from "../src/operator-daemon-behavior.js";

const PLACE = "a".repeat(64);
const FLOOR = /waking floor|persona new 0/i;

/** A faceless place's daemon island: its answer store stands in memory, and `floorKey` reads the vessel's grant. */
function floor(floorKey: "stands" | "vessel-locked" | "floor-unkeyed" | undefined) {
  const answers = answerStore();
  const repo = makeIslandRepo({ syncPort: new MessageChannel().port1 });
  const catalog = repo.create<LarDoc>(emptyLarDoc());
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new MemoryTiddlerStore(DAEMON_BAG_ID), writable: true });
  const posts: Array<Record<string, unknown>> = [];
  // The vessel's side as every port cell stands it (`docStorePortCell`): each slot notice that asks answers filed.
  const heard = new Set<(m: unknown) => void>();
  const docStoreDoor = {
    post: (m: unknown) => {
      posts.push(m as Record<string, unknown>);
      const notice = m as { type?: string; requestId?: string };
      if (notice.type === "docstore:slot" && typeof notice.requestId === "string") {
        const filed = { type: "docstore:slot-filed", requestId: notice.requestId };
        queueMicrotask(() => { for (const cb of [...heard]) cb(filed); });
      }
    },
    listen: (cb: (m: unknown) => void) => { heard.add(cb); return () => { heard.delete(cb); }; },
  };
  const registry = new VerbTable();
  const ctx = { composite, answers, ...(floorKey ? { floorKey } : {}), repo, catalogUrl: catalog.url, tw5: {} as never, post: () => {} } as never;
  const verbCtx = { daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }) } as never;
  const opts = operatorDaemonOptions({ daemonAuth: { placeVerifyingKey: PLACE, registerBags: [] } } as never, { docStoreDoor } as never);
  opts.wireWorkerVerbs?.(registry, ctx);
  const grant = (slug: string, local = true) => opts.grantOf!(ctx, slug, { ...(verbCtx as object), presenter: `0x${PLACE}`, local } as never);
  return { repo, catalog, answers, composite, posts, grant, run: (verb: string, args: Record<string, unknown>) => registry.get(verb)!(args, verbCtx) };
}

describe("★ the floor's verb gate names the held key, never a seated face ★", () => {
  test("RED G1 — an unlocked veil floor mints a wiki as the veil, and its canon document files as the vessel's own in the same act", async () => {
    const f = floor("stands");
    const out = await f.run("init-wiki", { slug: "tabs" }) as { status: string; wikiDocUrl: string };
    expect(out.status).toBe("minted");
    const entry = f.catalog.doc()!.tiddlers[wikiBagUri("tabs")]!;
    expect(tiddlerText(entry)).toBe(out.wikiDocUrl);
    expect(isVeilBagEntry(wikiBagUri("tabs"), entry), "the entry carries the veil's mark").toBe(true);
    // The seal travels with the mark: announced as the vessel's own, and named by the floor registry in the daemon document.
    const documentId = out.wikiDocUrl.replace(/^automerge:/, "");
    expect(f.posts.find((m) => m["type"] === "docstore:slot" && m["bagId"] === wikiBagUri("tabs"))).toMatchObject({ documentId, floor: true });
    expect(tiddlerText(await f.composite.get(floorSlotTitle("tabs", "canon")))).toBe(out.wikiDocUrl);
    expect(floorSlotTitle("tabs", "canon").startsWith(`${DAEMON_BAG_ID}/`)).toBe(true);
    expect(floorSlotTitle("tabs", "canon").startsWith(ANSWER_HOME_ID)).toBe(false);
    await f.repo.shutdown();
  });

  test("RED G4 — a verb with no face passes by the floor key, over what the floor holds; a herm's place stands alone", async () => {
    const ok = (bags: any, bag: string) => [bags[bag].read.ok, bags[bag].admin.ok];
    const f = floor("stands"), working = wikiSlotUri("tabs", "working");
    await f.run("init-wiki", { slug: "tabs" });
    const name = (at: typeof f, slug: string, kind: string) => at.composite.put(mutableLarRecord(floorSlotTitle(slug, kind), { text: "automerge:named" }, "test"), { kind: "lares-verb", requestId: "t" }, { bag: DAEMON_BAG_ID });
    await name(f, "tabs", "working");
    const { floor: laid, face, place, presenter } = await f.grant("tabs") as any;
    expect([face, presenter]).toEqual([undefined, `0x${PLACE}`]);
    expect([ok(laid, wikiBagUri("tabs")), ok(laid, working), ok(laid, wikiSlotUri("tabs", "personal"))]).toEqual([[true, true], [true, true], [false, false]]);
    expect([ok(place.bags, wikiBagUri("tabs")), ok(place.bags, FLOOR_BAG)]).toEqual([[false, false], [true, true]]);
    // CONTROL: an ask that came off no local channel opens nothing, on either layer.
    const far = await f.grant("tabs", false) as any;
    expect([far.place.bags, far.floor].flatMap((bags) => Object.values(bags)).filter((v: any) => v.read.ok || v.admin.ok)).toEqual([]);

    const recipe = f.catalog.doc()!.tiddlers[recipeUri("catalog", "tabs")]!;
    for (const [key, slug, bag, want] of [
      ["floor-unkeyed", "herm", wikiSlotUri("herm", "working"), { place: [true, true], floor: undefined }],
      ["floor-unkeyed", "tabs", working, { place: [false, false], floor: undefined }],
      ["vessel-locked", "tabs", working, { place: [false, false], floor: expect.stringContaining("floor-unavailable: vessel-locked") }],
    ] as const) {
      const at = floor(key);
      at.catalog.change((d) => { d.tiddlers[recipeUri("catalog", slug)] = structuredClone(recipe); });
      await name(at, slug, "working");
      const got = await at.grant(slug) as any;
      expect({ place: ok(got.place.bags, bag), floor: got.floor?.[bag].read.reason }, `${key} ${slug}`).toEqual(want);
      await at.repo.shutdown();
    }
    await f.repo.shutdown();
  });

  for (const [name, grant] of [
    ["G2 — a locked floor", "vessel-locked"],
    ["G3 — a herm", "floor-unkeyed"],
    ["G3b — a vessel that grants no floor key at all (fail closed)", undefined],
  ] as const) {
    test(`RED ${name} still refuses the mint and compose verbs by naming the lift, and writes nothing`, async () => {
      const f = floor(grant);
      for (const verb of ["init-wiki", "add-bag", "remove-bag", "prune-stale"]) {
        const refused = await f.run(verb, { slug: "tabs" }).then(() => null, (e: unknown) => e);
        expect(isVerbRefusal(refused), verb).toBe(true);
        expect(String((refused as Error).message), verb).toMatch(FLOOR);
      }
      expect(Object.keys(f.catalog.doc()!.tiddlers), "no entry lands").toEqual([]);
      expect(f.posts).toEqual([]);
      expect((await f.composite.listVisible()).filter((t) => t.includes("/floor/")), "no floor entry registers").toEqual([]);
      await f.repo.shutdown();
    });
  }
});
