/**
 * EACH LIT FACE'S REALM REACHES ITS DAEMON WIKI (a-realm-always-holds-its-own-wiki). `<realm>:lar:///x` folds to the face's
 * daemon wiki through the island's own wire (`operatorDaemonOptions` -> `wireWorkerVerbs` -> the `call` verb), the pet names
 * read off the label shelf at each call. A missing wire reads red here: the fold refuses `address-owner-unknown`.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { VerbTable } from "@lararium/tw5";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { hatWikiId } from "@lararium/mesh/wiki-recipe";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { operatorDaemonOptions } from "@lararium/keyhive/operator-daemon-behavior";
import { writeFaceLabel } from "../src/face-labels.js";
import { faceRealmsOf, houseFaceRealms } from "../src/face-realms.js";
import { standFoundedIsland, foundedHivePort } from "./stand-founded-island.js";

const ATOM = "b".repeat(64);
const DARK = "33333333-3333-4333-8333-333333333333";
const WORN = "11111111-1111-4111-8111-111111111111";
const SIBLING = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "lar:///ha.ka.ba/probe/face-realms.reach-their.daemon";
let root: string;
let priorRoot: string | undefined;
beforeEach(() => { priorRoot = process.env["LAR_ROOT"]; root = mkdtempSync(join(tmpdir(), "lar-face-realms-")); process.env["LAR_ROOT"] = root; });
afterEach(() => { if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot; rmSync(root, { recursive: true, force: true }); });

describe("faceRealmsOf: the caller's realm folds to its wiki, another lit face's to a visit, a dark face's refuses", () => {
  test("own, self, lit and dark follow the label shelf at each call", () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    writeFaceLabel({ relation: DARK, petname: "quiet", handleIndex: 2 }, root);
    const mara = { handleIndex: 0, relation: WORN };
    const sibling = { handleIndex: 1, relation: SIBLING };
    expect(faceRealmsOf(root, { caller: mara, others: [sibling] })).toEqual({ own: { mara: "default" }, self: 0, lit: { "ahi-nalu": 1 }, dark: ["quiet"] });
    expect(faceRealmsOf(root, { caller: sibling, others: [mara] })).toEqual({ own: { "ahi-nalu": "default" }, self: 1, lit: { mara: 0 }, dark: ["quiet"] });
    // Where the island cannot tell which face calls, nothing maps.
    expect(faceRealmsOf(root, { caller: null, others: [mara, sibling] })).toEqual({ own: {}, self: null, lit: {}, dark: [] });
    // A face lit with no relation known reads by its ordinal; a former instance's label (another ordinal) names nothing.
    expect(faceRealmsOf(root, { caller: { handleIndex: 1, relation: null }, others: [] }).own).toEqual({ "ahi-nalu": "default" });
    expect(faceRealmsOf(root, { caller: { handleIndex: 5, relation: SIBLING }, others: [] }).own).toEqual({});
    // A rename lands on the shelf and the next read follows it.
    writeFaceLabel({ relation: SIBLING, petname: "iris", handleIndex: 1 }, root);
    expect(faceRealmsOf(root, { caller: mara, others: [sibling] }).lit).toEqual({ iris: 1 });
  });
});

describe("the island's call verb folds a face's realm through the real wiring", () => {
  /** The daemon island's own options (`operatorDaemonOptions`) wiring the verbs as the vessel does, over a sparse composition. */
  function wired(lit: { sibling: boolean }) {
    const manifest = { daemonAuth: { handleIndex: 0, faceRelation: WORN, atom: { key: ATOM }, placeVerifyingKey: "a".repeat(64), registerBags: [] } } as never;
    const opts = operatorDaemonOptions(manifest, { faceRealms: houseFaceRealms });
    const registry = new VerbTable();
    return { opts, registry, lit };
  }
  test("RED without the wire: the worn face's realm with a blank wiki passes the fold, and a stranger realm still refuses by name", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    const { opts, registry } = wired({ sibling: false });
    const { CompositeStore } = await import("@lararium/mesh/composite-store");
    opts.wireWorkerVerbs!(registry, { composite: new CompositeStore(), tw5: {} as never, handles: new Map(), post: () => {}, recipe: { wikiSlug: "daemon" } } as never);
    const call = registry.get("call")!;
    const ctxOf = (presenter: string) => ({ daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }), presenter, local: true }) as never;
    const asked = (title: string, presenter = `0x${ATOM}`) => call({ verb: "get", params: { title }, surface: "cli" }, ctxOf(presenter)) as Promise<unknown>;
    await expect(asked(`nowhere:${ADDRESS}`)).rejects.toMatchObject({ reason: "address-owner-unknown" });
    // The worn face passes the fold; this sparse composition stops it further on, for its own reason.
    const worn = await asked(`mara:${ADDRESS}`).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    expect(worn).not.toBeNull();
    expect(worn?.reason, String(worn?.message)).not.toBe("address-owner-unknown");
    // A presenter this island cannot place as the worn face or a lit sibling maps nothing: the realm refuses as unknown, never reads a wiki.
    await expect(asked(`mara:${ADDRESS}`, "0xstranger")).rejects.toMatchObject({ reason: "address-owner-unknown" });
  });
});

describe("a copy between two shared books leaves every pet name of this house behind", () => {
  const teardown: Array<() => void> = [];
  afterEach(() => { while (teardown.length) teardown.pop()!(); });
  const FROM = "lar:///ha.ka.ba/bags/one-circle", TO = "lar:///ha.ka.ba/bags/another-circle";

  test("the worn face's name and a shut face's drop, an author's credit travels, and a rename reads true at the next copy", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: DARK, petname: "quiet", handleIndex: 2 }, root);
    const a = await standFoundedIsland(teardown), { composite, repo: islandRepo, catalogUrl } = a.ctx as { composite: CompositeStore; repo: typeof a.vesselRepo; catalogUrl: string };
    const opts = operatorDaemonOptions({ daemonAuth: { ...a.daemonAuth, handleIndex: 0, faceRelation: WORN } } as never, { faceRealms: houseFaceRealms, dyadReading: () => "clear", hivePort: await foundedHivePort() } as never);
    await opts.verifierFactory!(a.ctx);
    for (const bagId of [FROM, TO]) {
      const doc = await a.vesselRepo.create<LarDoc>(emptyLarDoc()), store = new AutomergeDocStore(await islandRepo.find<LarDoc>(doc.url), bagId);
      // An act reaches a bag by the list its island holds, whatever stands mounted.
      (await islandRepo.find<LarDoc>(catalogUrl as never)).change((list) => { (list.tiddlers as Record<string, unknown>)[bagId] = { tiddler: { title: bagId, text: doc.url } }; });
      composite.addLayer({ bagId, store, writable: true }); store.markSyncComplete();
    }
    const registry = new VerbTable();
    opts.wireWorkerVerbs!(registry, a.ctx);
    const copied = async (creator: string): Promise<unknown> => {
      const args = { title: `By ${creator}`, "from-bag": FROM, "to-bag": TO, "change-id": `c-${creator}` };
      await composite.put({ tiddler: { title: args.title, text: "words", creator, modifier: creator }, meta: { changeId: args["change-id"] } } as never, { kind: "crdt-remote", edgeIsland: FROM }, { bag: FROM });
      await registry.get("COPY")!(args, { daemon: composite, invocation: { requestId: "r1", args } as never, cap: async () => ({ ok: true }), presenter: `0x${a.daemonAuth.atom.key}`, local: true } as never);
      const { creator: said, modifier } = (await composite.writableStoreForBag(TO)!.get(args.title))!.tiddler as { creator?: string; modifier?: string };
      return [said, modifier];
    };
    expect([await copied("mara"), await copied("quiet"), await copied("Jeremy Ruston"), await copied("iris")]).toEqual([[undefined, undefined], [undefined, undefined], ["Jeremy Ruston", "Jeremy Ruston"], ["iris", "iris"]]);
    writeFaceLabel({ relation: DARK, petname: "iris", handleIndex: 2 }, root);
    expect(await copied("iris")).toEqual([undefined, undefined]);
  });
});

describe("a lit face's NAMED wiki receives a visit through the real wiring (lar://B@notes/x)", () => {
  const teardown: Array<() => void> = [];
  afterEach(() => { while (teardown.length) teardown.pop()!(); });
  const entryOf = (auth: any) => {
    const { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags } = auth;
    return { atom, personaGroupId, faceAnchor, personaKel, deviceEdge, signerDid, meshCabalDocIdHex, faceAddressSecret, registerBags };
  };

  test("a wiki no word of has reached this house answers for this device alone and claims nothing of B; B darkened mid-life refuses face-not-open", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    const a = await standFoundedIsland(teardown);
    const b = await standFoundedIsland(teardown, { seedOffset: 10 });
    const manifest = { daemonAuth: { ...a.daemonAuth, handleIndex: 0, faceRelation: WORN, joinedFaces: [{ ...entryOf(b.daemonAuth), handleIndex: 1, faceRelation: SIBLING }] } } as never;
    const opts = operatorDaemonOptions(manifest, { faceRealms: houseFaceRealms, dyadReading: () => "clear", hivePort: await foundedHivePort() } as never);
    await opts.verifierFactory!(a.ctx);
    await opts.facesSettled();
    const registry = new VerbTable();
    opts.wireWorkerVerbs!(registry, a.ctx);
    // The visit door as the fold hands it: the registered tiddler-get with B's ordinal and the wiki word (the fold's own output, proved apart).
    const get = registry.get("tiddler-get")!;
    const ctxOf = { daemon: {} as never, invocation: { requestId: "r1" } as never, cap: async () => ({ ok: true }), presenter: `0x${a.daemonAuth.atom.key}`, local: true } as never;
    const visit = (recipe: string) => get({ title: ADDRESS, recipe, target: 1 }, ctxOf) as Promise<unknown>;
    const said = (recipe: string) => visit(recipe).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
    // B's words rest in the store it founded in. Its light opened its catalog here, and nothing arrived in it yet: the answer speaks of this device.
    const gap = await said("notes");
    expect(gap?.reason, String(gap?.message)).toBe("cross-face-wiki-unseated");
    expect(gap?.message).toContain("that this device has heard of");
    // B's daemon wiki is no named wiki: the same door still reads it (control: a visit to the daemon wiki never asks a seat).
    await expect(visit("default")).rejects.not.toMatchObject({ reason: "cross-face-wiki-unseated" });
    // B darkened mid-life: the next visit refuses face-not-open, naming nothing of a seat.
    await opts.onHostMessage!({ type: "daemon:face-drop", atomKey: b.daemonAuth.atom.key } as never, a.ctx);
    await expect(visit("notes")).rejects.toMatchObject({ reason: "face-not-open" });
  });

  test("RED: a face composed beside the worn one lights only once the island sent its ea; a visit to it, a save from it and its own wiki's binding wait on that light and never read it shut, and each reads on once it stands", async () => {
    writeFaceLabel({ relation: WORN, petname: "mara", handleIndex: 0 }, root);
    writeFaceLabel({ relation: SIBLING, petname: "ahi-nalu", handleIndex: 1 }, root);
    const a = await standFoundedIsland(teardown);
    const b = await standFoundedIsland(teardown, { seedOffset: 10 });
    const manifest = { daemonAuth: { ...a.daemonAuth, handleIndex: 0, faceRelation: WORN, joinedFaces: [{ ...entryOf(b.daemonAuth), handleIndex: 1, faceRelation: SIBLING }] } } as never;
    // B's light waits at its Binding Gate (the dyad's reading) while the gate stands.
    let open!: () => void;
    const gate = new Promise<void>((resolve) => { open = resolve; });
    let lights = 0;
    const dyadReading = async (_root: string, device: string): Promise<"clear"> => {
      if (device === b.daemonAuth.deviceEdge.deviceVerifyingKey) { lights += 1; await gate; }
      return "clear";
    };
    try {
      const opts = operatorDaemonOptions(manifest, { faceRealms: houseFaceRealms, dyadReading, hivePort: await foundedHivePort() } as never);
      let sendEa!: () => void;
      const ctx = Object.assign(a.ctx, { eaSent: new Promise<void>((resolve) => { sendEa = resolve; }) });
      await opts.verifierFactory!(ctx);
      const registry = new VerbTable();
      opts.wireWorkerVerbs!(registry, ctx);
      // The fence waits on the light before it reads who stands, and so does a call that reaches the lane.
      const ctxOf = (presenter: string, args?: Record<string, unknown>) => ({ daemon: {} as never, invocation: { requestId: "r1", ...(args ? { args } : {}) } as never, cap: async () => ({ ok: true }), presenter: `0x${presenter}`, local: true }) as never;
      const said = (pending: unknown) => (pending as Promise<unknown>).then(() => null, (e: unknown) => e as { reason?: string; message?: string });
      const seen = { title: ADDRESS, recipe: "notes", target: 1 }, kept = { title: ADDRESS, text: "words", target: 1 };
      const visit = (fenced: boolean) => said(registry.get("tiddler-get")!(seen, ctxOf(a.daemonAuth.atom.key, fenced ? seen : undefined)));
      const save = () => said(registry.get("tiddler-put")!(kept, ctxOf(b.daemonAuth.atom.key, kept)));
      const within = <T,>(pending: Promise<T>, ms: number): Promise<T | "still-waiting"> => Promise.race([pending, new Promise<"still-waiting">((resolve) => setTimeout(() => resolve("still-waiting"), ms))]);
      const fencedRead = visit(true), laneRead = visit(false), fencedSave = save();
      // The hat's own daemon wiki binds off its light: the binding waits too.
      const binding = said(opts.resolveBinding!(a.ctx as never, "f".repeat(64), { wikiDocId: "", libraryBagDocIds: [] }, hatWikiId(hearthName(b.daemonAuth.atom.key))));
      for (const [what, pending] of [["a fenced visit", fencedRead], ["a visit past the fence", laneRead], ["a fenced save", fencedSave], ["the hat wiki's binding", binding]] as const) {
        expect(await within(pending, 300), what).toBe("still-waiting");
      }
      expect(lights, "the sibling's light begins only once the ea went out").toBe(0);
      sendEa();
      open();
      await opts.facesSettled();
      expect(lights, "the sibling lights behind it").toBe(1);
      for (const pending of [fencedRead, laneRead]) {
        const after = await pending;
        expect(after?.reason, String(after?.message)).toBe("cross-face-wiki-unseated");
        expect(after?.message, "the read got past the light and as far as B's own catalog").toContain("that this device has heard of");
      }
      const shut = ["face-not-open", "cross-face-write-refused"];
      expect(shut, "the save reads the face lit").not.toContain((await fencedSave)?.reason);
      expect(shut, "the binding reads the face lit").not.toContain((await binding)?.reason);
    } finally { open(); }
  });
});
