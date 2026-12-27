/**
 * wiki-retire — `lares wiki retire <slug>`: the owner face unmints a shell it minted by mistake, over real hives and real
 * Automerge documents. The face's own catalog says who owns a wiki; the face's own hive says who else reaches it.
 *
 * R1 two faces of one vessel each mint the same slug apart; one retires its own, and the other's shell, layer and words stand.
 * R2 a face that holds a wiki only as a layer another face shared refuses `not-the-owner`; a face that holds none refuses
 *    `no-such-wiki`; a face that owns one and holds a share of another's under the same name retires its own alone.
 * R3 a shell holding records refuses `wiki-not-empty` naming no count and no forcing line; `--force` alone refuses
 *    `retire-count-missing`; a wrong count `retire-count-moved`; `--dry-run` reads the counts and writes nothing; the very
 *    count retires and clears the layers' documents.
 * R4 a system slug and the daemon wiki never retire; a catalog with no face half refuses `no-face`.
 * R5 a shell another face reaches (a circle the hive seats on the face's own layer, or a share entry naming the slug) refuses
 *    `wiki-shared`, and every seat stays; a relay's seat reaches nothing.
 * R6 a layer lookup that faults fails the retire closed: nothing leaves, no zero stands in for the fault.
 * R7 only a person's hand retires: a seat asker, a watcher and an ask no door read refuse `retire-needs-hand`.
 * R8 a count that moves between the two readings refuses with nothing written; a fault midway leaves the catalog entries, and
 *    the same retire run again finishes.
 * R9 a slot the resolver answered off the floor's entry (the face holds none of its own) neither counts nor clears.
 * R10 `wiki init` over a shell another init left registers what is missing and names what it completed; the same init again
 *    answers `already-exists` and changes nothing.
 * R11 a gated-ingest residency entry the house minted counts as an effect record, never an authored one.
 * R12 before a retire erases a shell's effect records it carries them, verbatim, into one retirement record per slug in the
 *    face's daemon wiki working layer, and names where they went. A carry that cannot land refuses `retire-carry-unlanded`
 *    and erases nothing.
 * R13 the record's home answers only where the face's own daemon working slot rests in a document; an effect record that lands
 *    between the carry and the erase stays where it rests and the answer names it (`leftBehind`).
 */
import { memoryRepo } from "./memory-repo.js";
import { afterEach, describe, test, expect } from "vitest";
import { DRAFT_BINDINGS_PREFIX, PERSONAL_BINDINGS_PREFIX, recipeUri } from "@lararium/mesh/lar-uris";
import { buildEffectRecordTiddler, effectRecordUri, LARES_EFFECT_RECORD_TAG } from "@lararium/mesh/effect-record";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { makeCatalogView } from "@lararium/mesh/catalog-view";
import { nameWikiStore } from "@lararium/mesh/wiki-stores";
import { parseRetiredShellRecord, retiredShellUri } from "@lararium/mesh/shell-leaving-record";
import { plainRecord } from "@lararium/mesh/stored-value";
import { wikiBagUri, wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type DocHandle, type Repo } from "@lararium/mesh/automerge";
import { type LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { makeCatalogAccessorOver, makeInitWikiReactor, makeRetireWikiReactor, type VerbContext, type WikiShellPorts } from "@lararium/tw5";
import { Hive } from "../src/hive.js";
import { landLayerSeats } from "../src/layer-seats.js";
import { daemonRetiredHome, faceOwnSlot, wikiShellPorts, type ShellLayerDoc } from "../src/wiki-shell-ports.js";

const SLUG = "elyncia-referee";
const ENGINEER = "0x" + "e1".repeat(32);
const REFEREE = "0x" + "4e".repeat(32);
const HAND = { asker: "cli" } as unknown as VerbContext;

const hives: Hive[] = [];
afterEach(async () => { for (const hive of hives.splice(0)) await hive.close(); });
async function open(fill: number, salt: number): Promise<Hive> {
  const seed = new Uint8Array(32).fill(fill); seed[0] = salt;
  const hive = await Hive.open({ seed: async () => seed.slice(), rest: { read: async () => null, swap: async () => {} } });
  hives.push(hive);
  return hive;
}
/** A face's keys: its cold key's circle, and one device seated in it. */
async function keys(fill: number): Promise<{ device: Hive; circle: string }> {
  const [cold, device] = [await open(fill, 1), await open(fill, 2)];
  await cold.meet(await device.card()); await device.meet(await cold.card());
  const circle = await cold.circleBorn(device.id);
  await device.hear(await cold.eventsFor(device.id));
  return { device, circle };
}
const seed = (h: ShellLayerDoc, n: number, tag: string): unknown => h.change((d) => {
  for (let i = 0; i < n; i++) d.tiddlers[`${tag} ${i}`] = { tiddler: { title: `${tag} ${i}`, text: "x" } } as never;
});
const live = (h: { doc(): LarDoc | undefined }): number => Object.keys(h.doc()?.tiddlers ?? {}).length;

/** One vessel: one floor catalog, one repo; each face its own catalog half, hive, working layer and draft/personal documents. */
async function vessel() {
  const repo: Repo = memoryRepo();
  const floor = await repo.create<LarDoc>(emptyLarDoc());
  const shareEntries: string[] = [];
  const face = async (_name: string, fill: number) => {
    const { device, circle } = await keys(fill), group = circle;
    const half = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    const catalog = makeCatalogAccessorOver(repo, makeCatalogView(floor as DocHandle<LarDoc>, half));
    const draft = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    const personal = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    // The face's own working layer: one document under one lock, held here from its first stand.
    const layer = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    let lock: string | null = null;
    const working = async (): Promise<DocHandle<LarDoc> | null> => (lock === null ? null : layer);
    const registered = new Set<string>();
    const faults = { layers: false, unbindSlots: false, clear: false, moveAfterReads: 0, home: "stands" as "stands" | "absent" | "throws" | "drops", onCarry: null as null | (() => void) };
    let reads = 0;
    // THE FACE'S DAEMON WORKING LAYER, where the record of a retired shell's leaving rests (its own document per face).
    const daemonWorking = await repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    const home = {
      bag: wikiSlotUri("daemon", "working"),
      get: async (title: string) => { const r = daemonWorking.doc()?.tiddlers[title]; return r ? plainRecord(r as never) : null; },
      put: async (record: LarTiddlerRecord) => {
        if (faults.home === "throws") throw new Error("document-unavailable: the daemon working layer did not answer");
        if (faults.home === "drops") return;
        faults.onCarry?.();
        daemonWorking.change((d) => { d.tiddlers[record.tiddler.title] = JSON.parse(JSON.stringify(record)) as never; });
      },
    };
    const ports = wikiShellPorts({
      retiredHome: async () => (faults.home === "absent" ? null : home),
      face: group, hive: async () => ({ id: device.id, locks: async () => (lock === null ? [] : [lock]), seats: (on) => device.seats(on) }),
      ownLayer: async () => (lock === null ? null : layer.url),
      shares: async (slug) => shareEntries.filter((s) => s === `wiki:${slug}`),
      layers: async () => {
        if (faults.layers) throw new Error("document-unavailable: the working layer did not answer");
        if (faults.moveAfterReads > 0 && ++reads === faults.moveAfterReads) seed(draft, 1, "late");
        return { working: await working(), draft, personal };
      },
      unbindSlots: async () => { if (faults.unbindSlots) throw new Error("slot binding write faulted"); return []; },
    });
    const shell: WikiShellPorts = {
      ...ports,
      clear: async (slug, what) => { if (faults.clear) throw new Error("layer write faulted"); return ports.clear(slug, what); },
    };
    return {
      group, circle, device, half, catalog, registered, draft, personal, working, faults, daemonWorking, lock: () => lock!,
      init: () => makeInitWikiReactor({
        repo, catalog, rootDir: "", vesselDid: () => "did:key:vessel",
        registerBag: async (bag) => { registered.add(bag); },
        resolveDraftDoc: async () => ({ url: draft.url, reach: "face" as never }),
      })({ slug: SLUG }, HAND),
      /** The init the daemon runs: it reads which bags the face already registered. */
      initWhole: () => makeInitWikiReactor({
        repo, catalog, rootDir: "", vesselDid: () => "did:key:vessel",
        registerBag: async (bag) => { registered.add(bag); },
        bagRegistered: async (bag) => registered.has(bag),
        resolveDraftDoc: async () => ({ url: draft.url, reach: "face" as never }),
      })({ slug: SLUG }, HAND),
      retire: (args: Record<string, unknown> = {}, ctx: VerbContext = HAND) => makeRetireWikiReactor({ catalog, shell })({ slug: SLUG, ...args }, ctx),
      /** The face's first word in its own layer: the layer's lock gets born to its circle. */
      stand: async () => { lock ??= await device.storeBorn(circle); },
      entries: () => Object.keys(half.doc()?.tiddlers ?? {}).sort(),
    };
  };
  return { repo, floor, shareEntries, face };
}
const SHELL_ENTRIES = [wikiBagUri(SLUG), recipeUri("catalog", SLUG)].sort();

describe("R1 — two faces never answer for each other", () => {
  test("two faces each mint the slug apart; one retires its own; the other's shell, layer and words stand, and so does the canon the first minted", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x51), referee = await v.face(REFEREE, 0x52);

    const minted = await engineer.init();
    expect(minted["status"]).toBe("minted");
    const canonDoc = String(minted["wikiDocUrl"]);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
    await engineer.stand();
    expect((await referee.init())["status"]).toBe("minted");
    await referee.stand();
    seed((await referee.working())!, 2, "referee");

    const canon = await v.repo.find<LarDoc>(canonDoc as never);
    await canon.change((d) => { d.tiddlers["Referee Canon"] = { tiddler: { title: "Referee Canon", text: "house canon" } } as never; });
    const canonBefore = JSON.stringify(canon.doc());

    const retired = await engineer.retire();
    expect(retired).toMatchObject({ slug: SLUG, status: "retired", forced: false, kept: { canonBag: wikiBagUri(SLUG), canonDoc } });
    expect(retired["catalogEntries"]).toEqual([wikiBagUri(SLUG), recipeUri("catalog", SLUG)]);
    // No realm id and no ledger rides the answer.
    expect(Object.keys(retired).sort()).toEqual(["carried", "catalogEntries", "forced", "kept", "leftBehind", "records", "slotBindings", "slug", "status"]);
    expect(engineer.entries()).toEqual([]);
    expect(JSON.stringify(canon.doc())).toBe(canonBefore);
    // The other face's own shell and words never moved.
    expect(referee.entries()).toEqual(SHELL_ENTRIES);
    expect(live((await referee.working())!)).toBe(2);
    expect(await referee.retire({ "dry-run": true })).toMatchObject({ status: "would-retire", total: 2 });
  });
});

describe("R2 — the face's own catalog says who owns", () => {
  /** The owner's share as it lands in a guest's catalog: the layer's address and its lock, under the owner's circle. */
  const shareWith = async (owner: Awaited<ReturnType<Awaited<ReturnType<typeof vessel>>["face"]>>, guest: typeof owner): Promise<void> => {
    await guest.device.meet(await owner.device.card()); await owner.device.meet(await guest.device.card());
    await owner.device.hear(await guest.device.eventsFor(guest.device.id));
    await landLayerSeats(owner.device, { slug: SLUG, stores: [owner.lock()], keeps: [owner.circle], members: [{ circle: guest.circle, access: "write" }] });
    await guest.device.hear(await owner.device.eventsFor(guest.device.id));
    await nameWikiStore(guest.half, SLUG, (await owner.working())!.url, "share-apply", { owner: owner.circle, locks: [owner.lock()] });
  };

  test("a face that holds the wiki only as a layer another face shared refuses `not-the-owner`, though it may write there, and nothing leaves", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x61), referee = await v.face(REFEREE, 0x62);
    await engineer.init();
    await engineer.stand();
    seed((await engineer.working())!, 3, "shared");
    await shareWith(engineer, referee);
    expect(await referee.device.power(engineer.lock(), referee.device.id)).toBe("edit");
    const held = referee.entries();
    await expect(referee.retire()).rejects.toThrow(/^not-the-owner:.*shared/);
    await expect(referee.retire({ force: true, count: 3 })).rejects.toThrow(/^not-the-owner:/);
    expect(referee.entries()).toEqual(held);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
    expect(live((await engineer.working())!)).toBe(3);
  });

  test("a face that owns the slug and also holds another face's share under it retires its own alone; the shared layer keeps every word", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x65), referee = await v.face(REFEREE, 0x66);
    await engineer.init(); await engineer.stand();
    seed((await engineer.working())!, 3, "shared");
    await referee.init(); await referee.stand();
    await shareWith(engineer, referee);
    const shareEntry = referee.entries().filter((title) => title.includes("/stores/"));
    expect(shareEntry).toHaveLength(1);
    expect(await referee.retire()).toMatchObject({ status: "retired", forced: false });
    expect(referee.entries()).toEqual(shareEntry);
    expect(live((await engineer.working())!)).toBe(3);
    expect(await engineer.device.power(engineer.lock(), referee.device.id)).toBe("edit");
  });

  test("a shell minted and never stood (no working layer yet) retires by its catalog entries alone; a face that holds none refuses `no-such-wiki`", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x63), referee = await v.face(REFEREE, 0x64);
    await engineer.init();
    await expect(referee.retire()).rejects.toThrow(/^no-such-wiki:/);
    expect(await engineer.retire()).toMatchObject({ status: "retired" });
    expect(engineer.entries()).toEqual([]);
  });
});

describe("R3 — nothing destroys content by default", () => {
  test("refuses `wiki-not-empty` with no count; `retire-count-missing`; `retire-count-moved`; dry-run reads; the count retires and clears", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x71);
    await engineer.init();
    await engineer.stand();
    seed((await engineer.working())!, 2, "work");
    seed(engineer.draft, 1, "draft");
    seed(engineer.personal, 1, "mine");
    const refusal = engineer.retire();
    await expect(refusal).rejects.toThrow(/^wiki-not-empty:/);
    // The refusal hands no one the forcing line: no count, no `--force`.
    await expect(refusal).rejects.not.toThrow(/\d|--force|--count/);
    await expect(engineer.retire({ force: true })).rejects.toThrow(/^retire-count-missing:/);
    await expect(engineer.retire({ force: true, count: 3 })).rejects.toThrow(/^retire-count-moved:/);
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ status: "would-retire", total: 4, records: { working: 2, draft: 1, personal: 1 } });
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);

    const workingLayer = (await engineer.working())!;
    expect(await engineer.retire({ force: true, count: 4 })).toMatchObject({ status: "retired", forced: true, records: { working: 2, draft: 1, personal: 1 } });
    expect(engineer.entries()).toEqual([]);
    // The layers cleared: the working layer a re-mint by the same face reopens at the same address holds nothing.
    expect([live(workingLayer), live(engineer.draft), live(engineer.personal)]).toEqual([0, 0, 0]);
    await engineer.init();
    await engineer.stand();
    expect(live((await engineer.working())!)).toBe(0);
  });
});

describe("R4 — what never retires", () => {
  test("a face holding no shell refuses `no-such-wiki`; a system slug and the daemon wiki refuse by name", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x81);
    await expect(engineer.retire()).rejects.toThrow(/^no-such-wiki:/);
    await expect(engineer.retire({ slug: "lararium" })).rejects.toThrow(/^system-bag:/);
    await expect(engineer.retire({ slug: "daemon" })).rejects.toThrow(/^wiki-face-private:/);
  });

  test("RED (L1) a catalog with no face half laid over the floor refuses `no-face`, never reading the floor as the face's", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x82);
    const floorOnly = makeCatalogAccessorOver(v.repo, makeCatalogView(v.floor as DocHandle<LarDoc>, null));
    const shell = wikiShellPorts({ retiredHome: async () => null, face: engineer.group, hive: async () => engineer.device, ownLayer: async () => null, shares: async () => [], layers: async () => ({ working: null, draft: null, personal: null }), unbindSlots: async () => [] });
    await expect(makeRetireWikiReactor({ catalog: floorOnly, shell })({ slug: SLUG }, HAND)).rejects.toThrow(/^no-face:/);
  });
});

describe("R5 — a shared shell never retires", () => {
  test("a circle the hive seats on the face's own layer refuses `wiki-shared`, naming the clearing line, and the seat stays; a relay's seat reaches nothing", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x91), referee = await v.face(REFEREE, 0x93), relay = await v.face("relay", 0x95);
    await engineer.init();
    await engineer.stand();
    for (const guest of [referee, relay]) {
      await guest.device.meet(await engineer.device.card()); await engineer.device.meet(await guest.device.card());
      await engineer.device.hear(await guest.device.eventsFor(guest.device.id));
    }
    await engineer.device.seat(engineer.lock(), relay.circle, "relay");
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ status: "would-retire" });
    await landLayerSeats(engineer.device, { slug: SLUG, stores: [engineer.lock()], keeps: [engineer.circle, relay.circle], members: [{ circle: referee.circle, access: "read" }] });
    await expect(engineer.retire()).rejects.toThrow(/^wiki-shared: .*lares wiki share elyncia-referee remove=true/);
    expect(await engineer.device.power(engineer.lock(), referee.device.id)).toBe("read");
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });

  test("a share entry naming the slug refuses `wiki-shared` though no member seat stands yet", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0x92);
    await engineer.init();
    v.shareEntries.push(`wiki:${SLUG}`);
    await expect(engineer.retire()).rejects.toThrow(/^wiki-shared:/);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });
});

describe("R6 (H2) — a lookup fault fails closed", () => {
  test("a layer read that faults refuses with the fault itself; nothing leaves", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xa1);
    await engineer.init();
    await engineer.stand();
    engineer.faults.layers = true;
    await expect(engineer.retire()).rejects.toThrow(/document-unavailable/);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });
});

describe("R7 (M1) — a person's hand alone", () => {
  test("a seat, a watcher and an ask no door read refuse `retire-needs-hand`; nothing leaves", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xb1);
    await engineer.init();
    for (const ctx of [{ asker: "seat" }, { asker: "watcher" }, {}]) {
      await expect(engineer.retire({}, ctx as unknown as VerbContext)).rejects.toThrow(/^retire-needs-hand:/);
    }
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });
});

describe("R8 (M2/M3) — the count holds across the act, and a fault midway finishes on a second run", () => {
  test("a record landing between the two readings refuses `retire-count-moved` with nothing written", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xc1);
    await engineer.init();
    await engineer.stand();
    engineer.faults.moveAfterReads = 2;   // the first reading reads empty; a draft lands before the second
    await expect(engineer.retire()).rejects.toThrow(/^retire-count-moved:/);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });

  test("a slot binding fault midway leaves the catalog entries (the owner's mark), and the same retire run again finishes", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xc2);
    await engineer.init();
    await engineer.stand();
    engineer.faults.unbindSlots = true;
    await expect(engineer.retire()).rejects.toThrow(/slot binding write faulted/);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
    engineer.faults.unbindSlots = false;
    expect(await engineer.retire()).toMatchObject({ status: "retired" });
    expect(engineer.entries()).toEqual([]);
  });
});

describe("R9 (F1/F2) — the CLI hand alone, and the face's own slots alone", () => {
  test("RED (F1) a seat and an unread asker refuse `retire-needs-hand`: the verb rides a person's hand (terminal or a pass-booked glass) alone", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xd1);
    await engineer.init();
    for (const asker of ["seat", "watcher", undefined]) {
      await expect(engineer.retire({}, (asker !== undefined ? { asker } : {}) as unknown as VerbContext), String(asker)).rejects.toThrow(/^retire-needs-hand:/);
    }
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });

  test("UNIT (F2) a slot the resolver answered off the floor's entry reads null; an entry under the face's own group keeps it", async () => {
    const entries = new Map<string, string>([[`${DRAFT_BINDINGS_PREFIX}/fp1`, "automerge:floor-draft"]]);
    const store = { listVisible: async () => [...entries.keys()], get: async (t: string) => (entries.has(t) ? { tiddler: { text: entries.get(t) } } : null) };
    expect(await faceOwnSlot(store, DRAFT_BINDINGS_PREFIX, ENGINEER, "automerge:floor-draft")).toBeNull();
    expect(await faceOwnSlot(store, DRAFT_BINDINGS_PREFIX, ENGINEER, null)).toBeNull();
    const own = `${DRAFT_BINDINGS_PREFIX}/${encodeURIComponent(ENGINEER)}/fp1`;
    entries.set(own, "automerge:own-draft");
    expect(await faceOwnSlot(store, DRAFT_BINDINGS_PREFIX, ENGINEER, "automerge:own-draft")).toEqual({ url: "automerge:own-draft", titles: [own] });
    // Another face's entry never counts as this face's.
    expect(await faceOwnSlot(store, DRAFT_BINDINGS_PREFIX, REFEREE, "automerge:own-draft")).toBeNull();
  });

  test("RED (F2) a face holding no draft or personal entry of its own neither counts nor clears the floor's documents", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xd2);
    await engineer.init();
    await engineer.stand();
    // The floor's vessel-only documents, named by floor entries alone (no entry under the engineer's group).
    const floorDraft = await v.repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    const floorPersonal = await v.repo.create<LarDoc>(emptyLarDoc()) as DocHandle<LarDoc>;
    seed(floorDraft, 2, "floor draft"); seed(floorPersonal, 1, "floor mine");
    const entries = new Map<string, string>([[`${DRAFT_BINDINGS_PREFIX}/fp`, floorDraft.url], [`${PERSONAL_BINDINGS_PREFIX}/fp`, floorPersonal.url]]);
    const store = { listVisible: async () => [...entries.keys()], get: async (t: string) => (entries.has(t) ? { tiddler: { text: entries.get(t) } } : null) };
    const byUrl = new Map<string, DocHandle<LarDoc>>([[floorDraft.url, floorDraft], [floorPersonal.url, floorPersonal]]);
    const own = async (prefix: string, url: string) => { const s = await faceOwnSlot(store, prefix, ENGINEER, url); return s ? byUrl.get(s.url)! : null; };
    const shell = wikiShellPorts({
      retiredHome: async () => null, face: engineer.group, hive: async () => engineer.device, ownLayer: async () => null, shares: async () => [], unbindSlots: async () => [],
      // The resolver's fallback hands the floor's urls; the port keeps only the face's own.
      layers: async () => ({ working: await engineer.working(), draft: await own(DRAFT_BINDINGS_PREFIX, floorDraft.url), personal: await own(PERSONAL_BINDINGS_PREFIX, floorPersonal.url) }),
    });
    expect(await makeRetireWikiReactor({ catalog: engineer.catalog, shell })({ slug: SLUG, "dry-run": true }, HAND)).toMatchObject({ total: 0 });
    expect(await makeRetireWikiReactor({ catalog: engineer.catalog, shell })({ slug: SLUG }, HAND)).toMatchObject({ status: "retired", forced: false });
    expect([live(floorDraft), live(floorPersonal)]).toEqual([2, 1]);
  });
});

describe("R10 (referee walk #1/#6) — init completes what a partial left, and says so plainly", () => {
  /** The veil floor's mint: the vessel, wearing no face, laid the canon and recipe entries on the floor's half. */
  const floorMint = (v: Awaited<ReturnType<typeof vessel>>) => makeInitWikiReactor({
    repo: v.repo, catalog: makeCatalogAccessorOver(v.repo, makeCatalogView(v.floor as DocHandle<LarDoc>, null)), rootDir: "", vesselDid: () => "did:key:vessel",
    registerBag: async () => {}, veilFloor: { mintedBy: "ab".repeat(32), nameCanon: async () => {} },
    resolveDraftDoc: async () => ({ url: "automerge:floor-draft", reach: "floor" as never }),
  })({ slug: SLUG }, HAND);

  test("a face's init over the floor's entries registers its bags; the same init again changes nothing", async () => {
    const v = await vessel();
    const steward = await v.face(REFEREE, 0xe1);
    const floor = await floorMint(v);
    expect(floor["status"]).toBe("minted");

    const done = await steward.initWhole();
    expect(done).toMatchObject({ status: "completed", canonReused: "floor", wikiDocUrl: floor["wikiDocUrl"] });
    expect(done).not.toHaveProperty("workingLayer");
    expect(done["bagsRegistered"]).toEqual([wikiBagUri(SLUG), wikiSlotUri(SLUG, "working"), wikiSlotUri(SLUG, "draft")]);

    expect(await steward.initWhole()).toMatchObject({ status: "already-exists", bagsRegistered: [] });
  });

  test("RED (#428 F3) a re-init where no hive reads, or where a registration refuses, answers what stands and never throws", async () => {
    const v = await vessel();
    await floorMint(v);
    const steward = await v.face(REFEREE, 0xe5);
    const reinit = (bagRegistered: () => Promise<boolean | null>) => makeInitWikiReactor({
      repo: v.repo, catalog: steward.catalog, rootDir: "", vesselDid: () => "did:key:vessel",
      registerBag: async () => { throw new Error("waking-floor: lightAFace before minting a bag"); },
      bagRegistered,
      resolveDraftDoc: async () => ({ url: steward.draft.url, reach: "face" as never }),
    })({ slug: SLUG }, HAND);
    expect(await reinit(async () => null)).toMatchObject({ status: "already-exists", bagsRegistered: [] });
    const refused = await reinit(async () => false);
    expect(refused).toMatchObject({ status: "already-exists", bagsRegistered: [] });
    expect((refused["bagsRefused"] as Array<{ bag: string; why: string }>).map((r) => r.bag)).toEqual([wikiBagUri(SLUG), wikiSlotUri(SLUG, "working"), wikiSlotUri(SLUG, "draft")]);
    expect((refused["bagsRefused"] as Array<{ why: string }>)[0]!.why).toMatch(/^waking-floor:/);
  });

});

describe("R11 (referee walk #5) — the house's effect records never count as a shell's authored records", () => {
  const effect = (h: ShellLayerDoc, eventId: string): unknown => h.change((d) => {
    const rec = buildEffectRecordTiddler({
      eventId, archivalVerb: "accession", actionVerb: "INGEST" as never, requestId: "req-1", bag: wikiSlotUri(SLUG, "working"),
      actor: "lares", timestamp: "2026-11-21T00:00:00.000Z", tiddlerTitle: "Some Tiddler",
    });
    d.tiddlers[rec.tiddler.title] = rec as never;
  });

  test("a shell holding only a residency entry retires unforced, names the effect apart in --dry-run, and drops the entry with the shell", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xf1);
    await engineer.init();
    await engineer.stand();
    const workingLayer = (await engineer.working())!;
    effect(workingLayer, "evt-1");
    expect(Object.keys(workingLayer.doc()!.tiddlers)).toEqual([effectRecordUri(wikiSlotUri(SLUG, "working"), "evt-1")]);
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ status: "would-retire", total: 0, records: { working: 0, draft: 0, personal: 0, effects: 1 } });
    expect(await engineer.retire()).toMatchObject({ status: "retired", forced: false, records: { effects: 1 } });
    expect(live(workingLayer)).toBe(0);
    expect(engineer.entries()).toEqual([]);
  });

  test("RED (#428 F1b) a full-shape record that names another bag, rests under another layer's ledger, carries text or a field beside the schema counts as authored", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xf3);
    await engineer.init();
    await engineer.stand();
    const workingLayer = (await engineer.working())!;
    const WORKING = wikiSlotUri(SLUG, "working"), DRAFT = wikiSlotUri(SLUG, "draft");
    const shaped = (bag: string, eventId: string, more: Record<string, unknown> = {}) => {
      const rec = buildEffectRecordTiddler({ eventId, archivalVerb: "accession", actionVerb: "ADD" as never, requestId: "r", bag, actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" });
      return { ...rec, tiddler: { ...rec.tiddler, ...more } };
    };
    workingLayer.change((d) => {
      const put = (title: string, rec: unknown) => { d.tiddlers[title] = rec as never; };
      put(effectRecordUri(WORKING, "real"), shaped(WORKING, "real"));                                       // the house's own: an effect
      put(effectRecordUri(wikiBagUri(SLUG), "ingest"), shaped(wikiBagUri(SLUG), "ingest"));                 // a gated ingest's canon entry: an effect
      put(effectRecordUri(WORKING, "other-bag"), shaped(DRAFT, "other-bag"));                                // names another bag
      put(effectRecordUri(DRAFT, "other-ledger"), shaped(DRAFT, "other-ledger"));                            // another layer's ledger, in this layer
      put(effectRecordUri(WORKING, "with-text"), shaped(WORKING, "with-text", { text: "my words" }));        // carries text
      put(effectRecordUri(WORKING, "extra"), shaped(WORKING, "extra", { mood: "wry" }));                     // a field beside the schema
    });
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ total: 4, records: { working: 4, effects: 2 } });
    await expect(engineer.retire()).rejects.toThrow(/^wiki-not-empty:/);
  });

  test("authored records still need the count; a record wearing the effect tag at an authored title counts as authored", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xf2);
    await engineer.init();
    await engineer.stand();
    const workingLayer = (await engineer.working())!;
    effect(workingLayer, "evt-2");
    engineer.draft.change((d) => { d.tiddlers["Dressed Up"] = { tiddler: { title: "Dressed Up", tags: LARES_EFFECT_RECORD_TAG, text: "mine" } } as never; });
    await expect(engineer.retire()).rejects.toThrow(/^wiki-not-empty:/);
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ total: 1, records: { working: 0, draft: 1, personal: 0, effects: 1 } });
    await expect(engineer.retire({ force: true, count: 2 })).rejects.toThrow(/^retire-count-moved:/);
    expect(await engineer.retire({ force: true, count: 1 })).toMatchObject({ status: "retired", forced: true });
    expect([live(workingLayer), live(engineer.draft)]).toEqual([0, 0]);
  });
});

describe("R12 (the record of leaving stays) — a retire carries the shell's effect records out before it erases them", () => {
  const WORKING = wikiSlotUri(SLUG, "working"), PERSONAL = wikiSlotUri(SLUG, "personal");
  const effect = (h: ShellLayerDoc, bag: string, eventId: string): Record<string, unknown> => {
    const rec = buildEffectRecordTiddler({
      eventId, archivalVerb: "accession", actionVerb: "INGEST" as never, requestId: `req-${eventId}`, bag,
      actor: "lares", timestamp: "2026-11-21T00:00:00.000Z", tiddlerTitle: `Tiddler ${eventId}`,
    });
    h.change((d) => { d.tiddlers[rec.tiddler.title] = rec as never; });
    return { ...rec.tiddler };
  };
  const carried = (engineer: { daemonWorking: DocHandle<LarDoc> }) => {
    const r = engineer.daemonWorking.doc()?.tiddlers[retiredShellUri(SLUG)];
    return parseRetiredShellRecord(SLUG, r ? plainRecord(r as never) : null);
  };
  async function effectOnly(fill: number) {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, fill);
    await engineer.init();
    await engineer.stand();
    const workingLayer = (await engineer.working())!;
    const originals = [effect(workingLayer, WORKING, "evt-a"), effect(workingLayer, wikiBagUri(SLUG), "evt-b"), effect(engineer.personal, PERSONAL, "evt-c")];
    return { v, engineer, workingLayer, originals };
  }

  test("an effect-only shell carries its N records out, names where they went, and the carried copy reads back whole", async () => {
    const { v, engineer, workingLayer, originals } = await effectOnly(0xa1);
    expect(await engineer.retire({ "dry-run": true })).toMatchObject({ status: "would-retire", total: 0, records: { effects: 3 }, carryTo: { title: retiredShellUri(SLUG), bag: wikiSlotUri("daemon", "working") } });
    expect(carried(engineer)).toBeNull();
    const r = await engineer.retire();
    expect(r).toMatchObject({ status: "retired", forced: false, records: { effects: 3 }, carried: { title: retiredShellUri(SLUG), bag: wikiSlotUri("daemon", "working"), records: 3, added: 3 } });
    const body = carried(engineer)!;
    expect(body.records.map((x) => [x.layer, x.title])).toEqual([
      ["working", effectRecordUri(wikiBagUri(SLUG), "evt-b")], ["working", effectRecordUri(WORKING, "evt-a")], ["personal", effectRecordUri(PERSONAL, "evt-c")],
    ].sort((a, b) => (a[1]! < b[1]! ? -1 : 1)));
    for (const o of originals) expect(body.records.find((x) => x.title === o["title"])!.fields).toEqual(o);
    expect(body.retires).toHaveLength(1);
    expect(body.retires[0]).toEqual({ face: engineer.group, forced: false, authored: 0, carried: expect.arrayContaining(body.records.map((x) => x.title)) });
    expect([live(workingLayer), live(engineer.personal)]).toEqual([0, 0]);
    expect(engineer.entries()).toEqual([]);
  });

  for (const fault of ["absent", "throws", "drops"] as const) {
    test(`a carry that cannot land (home ${fault}) refuses \`retire-carry-unlanded\` and erases nothing`, async () => {
      const { v, engineer, workingLayer } = await effectOnly(0xa2);
      engineer.faults.home = fault;
      await expect(engineer.retire()).rejects.toThrow(/^retire-carry-unlanded:.*nothing retired/);
      expect([live(workingLayer), live(engineer.personal)]).toEqual([2, 1]);
      expect(engineer.entries()).toEqual(SHELL_ENTRIES);
    });
  }

  test("a carried title standing under other fields refuses and erases nothing", async () => {
    const { engineer, workingLayer } = await effectOnly(0xa3);
    const title = effectRecordUri(WORKING, "evt-a");
    engineer.daemonWorking.change((d) => {
      d.tiddlers[retiredShellUri(SLUG)] = { tiddler: { title: retiredShellUri(SLUG), type: "application/json", text: JSON.stringify({ slug: SLUG, records: [{ layer: "working", title, fields: { title, bag: "other" } }], retires: [] }) } } as never;
    });
    await expect(engineer.retire()).rejects.toThrow(/^retire-carry-unlanded:/);
    expect(live(workingLayer)).toBe(2);
    expect(engineer.entries()).toEqual(SHELL_ENTRIES);
  });

  test("a re-run is idempotent: a retire whose erase faulted after the carry re-carries no record twice, appends its own outcome, and finishes", async () => {
    const { engineer, workingLayer } = await effectOnly(0xa4);
    engineer.faults.clear = true;
    await expect(engineer.retire()).rejects.toThrow(/layer write faulted/);
    const records = JSON.stringify(carried(engineer)!.records);
    expect(carried(engineer)!.records).toHaveLength(3);
    expect(live(workingLayer)).toBe(2);
    engineer.faults.clear = false;
    expect(await engineer.retire()).toMatchObject({ status: "retired", carried: { records: 3, added: 0 }, leftBehind: [] });
    expect(JSON.stringify(carried(engineer)!.records)).toBe(records);
    expect(carried(engineer)!.retires).toHaveLength(2);
    expect(live(workingLayer)).toBe(0);
    // A third run finds no shell, writes nothing, and the record stands as it was.
    const after = JSON.stringify(engineer.daemonWorking.doc()?.tiddlers[retiredShellUri(SLUG)]);
    await expect(engineer.retire()).rejects.toThrow(/^no-such-wiki:/);
    expect(JSON.stringify(engineer.daemonWorking.doc()?.tiddlers[retiredShellUri(SLUG)])).toBe(after);
  });

  test("a forced retire carries the effect records beside destroying the authored entries by count", async () => {
    const { engineer, workingLayer } = await effectOnly(0xa5);
    seed(engineer.draft, 2, "mine");
    await expect(engineer.retire()).rejects.toThrow(/^wiki-not-empty:/);
    expect(await engineer.retire({ force: true, count: 2 })).toMatchObject({ status: "retired", forced: true, carried: { records: 3, added: 3 } });
    expect(carried(engineer)!.retires[0]).toMatchObject({ forced: true, authored: 2 });
    expect([live(workingLayer), live(engineer.draft), live(engineer.personal)]).toEqual([0, 0, 0]);
  });

  test("a shell holding no effect record carries nothing and writes no record", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xa6);
    await engineer.init();
    await engineer.stand();
    expect(await engineer.retire()).toMatchObject({ status: "retired", carried: null });
    expect(carried(engineer)).toBeNull();
  });
  test("a copy re-ingested off disk (no writer's stamp, body whole) keeps every record it holds and takes the stamp; an entry that does not parse refuses", async () => {
    const { engineer, workingLayer } = await effectOnly(0xb2);
    const prior = { layer: "working", title: "lar:///ha.ka.ba/wikis/elyncia-referee/working/ledger/residency/older", fields: { title: "lar:///ha.ka.ba/wikis/elyncia-referee/working/ledger/residency/older" } };
    const offDisk = (text: string) => engineer.daemonWorking.change((d) => {
      d.tiddlers[retiredShellUri(SLUG)] = { tiddler: { title: retiredShellUri(SLUG), type: "text/plain", text } } as never;
    });
    offDisk("not json");
    await expect(engineer.retire()).rejects.toThrow(/^retire-carry-unlanded:/);
    expect(live(workingLayer)).toBe(2);
    offDisk(JSON.stringify({ slug: SLUG, records: [prior], retires: [{ face: engineer.group, forced: false, authored: 0, carried: [prior.title] }] }));
    expect(await engineer.retire()).toMatchObject({ status: "retired", carried: { records: 3, added: 3 } });
    const body = carried(engineer)!;
    expect(body.records.map((r) => r.title)).toContain(prior.title);
    expect(body.records).toHaveLength(4);
    expect(body.retires).toHaveLength(2);
  });
});

describe("R13 (#433 cold read) — the home is the face's own slot, every retire leaves its outcome, and nothing orphans silently", () => {
  const BAG = wikiSlotUri("daemon", "working");
  const FACE_SLOT = "automerge:face-own-working";
  const store = { get: async () => null, put: async () => {} };
  const io = (over: Partial<Parameters<typeof daemonRetiredHome>[0]> = {}): Parameters<typeof daemonRetiredHome>[0] => ({
    wikiSlug: "daemon", hasBag: () => true, store: () => store as never, handleUrl: () => FACE_SLOT, stateSlotUrl: async () => FACE_SLOT, ...over,
  });

  test("a seated face's control-named slot answers its own store", async () => {
    expect(await daemonRetiredHome(io())).toMatchObject({ bag: BAG });
  });

  test("a layer held in memory alone, no layer, another wiki, a slot the vessel state names for no face, or a handle on another document answers none", async () => {
    expect(await daemonRetiredHome(io({ handleUrl: () => undefined }))).toBeNull();          // a floor that cannot seal: memory alone
    expect(await daemonRetiredHome(io({ hasBag: () => false }))).toBeNull();
    expect(await daemonRetiredHome(io({ store: () => null }))).toBeNull();
    expect(await daemonRetiredHome(io({ wikiSlug: "elyncia-referee" }))).toBeNull();
    expect(await daemonRetiredHome(io({ stateSlotUrl: async () => null }))).toBeNull();      // the vessel state names no slot for this face
    expect(await daemonRetiredHome(io({ handleUrl: () => "automerge:floor-working" }))).toBeNull();   // pinned, not yet seated: the floor's slot
    expect(await daemonRetiredHome(io({ stateSlotUrl: async () => { throw new Error("secret-home-unavailable"); } }))).toBeNull();
  });

  test("an effect record landing between the carry and the erase stays where it rests, and the answer names it", async () => {
    const v = await vessel();
    const engineer = await v.face(ENGINEER, 0xb1);
    await engineer.init();
    await engineer.stand();
    const workingLayer = (await engineer.working())!;
    const rec = (eventId: string) => buildEffectRecordTiddler({ eventId, archivalVerb: "accession", actionVerb: "INGEST" as never, requestId: `req-${eventId}`, bag: wikiSlotUri(SLUG, "working"), actor: "lares", timestamp: "2026-11-21T00:00:00.000Z" });
    workingLayer.change((d) => { const r = rec("early"); d.tiddlers[r.tiddler.title] = r as never; });
    engineer.faults.onCarry = () => { workingLayer.change((d) => { const r = rec("late"); d.tiddlers[r.tiddler.title] = r as never; }); };
    const late = effectRecordUri(wikiSlotUri(SLUG, "working"), "late");
    expect(await engineer.retire()).toMatchObject({ status: "retired", carried: { records: 1 }, leftBehind: [late] });
    expect(Object.keys(workingLayer.doc()!.tiddlers)).toEqual([late]);
  });
});
