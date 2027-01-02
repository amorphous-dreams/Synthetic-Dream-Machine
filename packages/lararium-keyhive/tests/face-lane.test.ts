/**
 * face-lane — EACH HAT REACHED BY NAME on the daemon island: a store verb from a LIT sibling face's session runs on that
 * face's own lane (its own document, as the lit set resolves it for that face), and its answer names the face; a verb from
 * the mounted face runs as before and names the mounted face; a presenter neither mounted nor lit refuses `face-not-open`;
 * a sibling's container naming anything but its own lane refuses `face-lane-holds-its-own`.
 *
 * A LIT FACE RECEIVES VISITS (operator ruling 2026-11-20, the cross-face reach): a read naming another lit face as its `target`
 * keeps the session's worn face and answers from that face's CROSS-FACE VIEW with no lei, under the target's own standing read;
 * a private bag refuses first; a write naming another face refuses; a shut target refuses `face-not-open`. A visit binds to the
 * target's OPENING on this island and reads it again before it answers: a lock or a lock and re-light mid-read refuses
 * `face-not-open` and hands no body back (Sol H2); every visit's answer carries `visit: true`, which the vessel's receipt doors
 * read to withhold its body from any later retrieval.
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { describe, expect, it } from "vitest";
import type { FaceEngine } from "@lararium/tw5";
import { foldAddressParams } from "@lararium/mesh/address-fold";
import { bookReader } from "@lararium/mesh/book-reader";
import { crossFaceReactor, faceEngineReactor, faceLaneReactor, FACE_ENGINE_VERBS, FACE_CATALOG_VERBS, FACE_LANE_BAG_VERBS, FACE_LANE_VERBS } from "../src/face-lane.js";

const MOUNT = "a".repeat(64), SIB = "b".repeat(64), SHUT = "c".repeat(64);
const LANE = "lar:///ha.ka.ba/bags/daemon-rel-b";
const laneStore = { documentId: "doc-b" };

function rig() {
  const ran: string[] = [];
  const ports = {
    mountedKey: () => MOUNT,
    mountedOrdinal: () => 0,
    lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
    target: async (face: number, bag: string) => (face === 1 && bag === LANE ? { store: laneStore as never, owner: 1 } : bag === LANE ? { store: laneStore as never, owner: 2 } : null),
  };
  const reactor = faceLaneReactor("meme-list",
    async () => { ran.push("mounted"); return { decision: "ingest", bag: "lar:///ha.ka.ba/wikis/daemon/working" }; },
    (lane) => async () => { ran.push(`lane:${lane.bag}:${(lane.store as unknown as { documentId: string }).documentId}`); return { decision: "ingest", bag: lane.bag }; },
    ports);
  const ctx = (presenter?: string) => ({ ...(presenter !== undefined ? { presenter } : {}), local: true }) as never;
  return { reactor, ran, ctx };
}

describe("each hat reached by name: the island's per-face lane", () => {
  it("the lane carries the family listing and the tiddler door's engine verbs", () => {
    expect([...FACE_ENGINE_VERBS].sort()).toEqual(["carrier-act", "meme-project", "msg", "oracle-cast", "tiddler-delete", "tiddler-get", "tiddler-put", "tiddler-rename", "wiki-filter", "wiki-parse", "wiki-render", "wiki-status"]);
    // ONE DOOR READS AND WRITES: a lit sibling reads, lands and removes through the tiddler door.
    expect([...FACE_CATALOG_VERBS].sort()).toEqual(["circle-add", "circle-list", "circle-remove", "init-wiki", "leave-wiki", "list-wikis", "place-make", "place-turn", "retire-wiki", "share-apply", "share-list", "share-set"]);
    expect([...FACE_LANE_VERBS].sort()).toEqual(["meme-list", ...FACE_CATALOG_VERBS, ...FACE_ENGINE_VERBS].sort());
  });

  it("LIT SIBLING: its lane verb runs on its own lane (its own document) and the answer names its face", async () => {
    const r = rig();
    const out = await r.reactor({ uri: "lar:///t/x", bag: LANE, text: "t" }, r.ctx(`0x${SIB}`));
    expect(out).toEqual({ decision: "ingest", bag: LANE, face: 1 });
    expect(r.ran).toEqual([`lane:${LANE}:doc-b`]);
  });

  it("MOUNTED: its lane verb runs as before and the answer names the mounted face; no presenter reads as the mount", async () => {
    const r = rig();
    expect(await r.reactor({ uri: "lar:///t/x", recipe: "default", text: "t" }, r.ctx(`0x${MOUNT}`))).toMatchObject({ face: 0 });
    expect(await r.reactor({ uri: "lar:///t/x", recipe: "default", text: "t" }, r.ctx())).toMatchObject({ face: 0 });
    expect(r.ran).toEqual(["mounted", "mounted"]);
  });

  it("A BAG RIDES INSIDE ITS RECIPE: the one call fills `recipe: default` beside the bag it names, and the lane takes it as the bare bag, the recipe left behind", async () => {
    const seen: Array<Record<string, unknown>> = [];
    const reactor = faceLaneReactor("meme-list", async () => ({}), () => async (args) => { seen.push(args); return { bag: LANE }; }, {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
      target: async (face: number, bag: string) => (face === 1 && bag === LANE ? { store: laneStore as never, owner: 1 } : null),
    });
    expect(await reactor({ uri: "lar:///t/x", recipe: "default", bag: LANE }, rig().ctx(`0x${SIB}`))).toEqual({ bag: LANE, face: 1 });
    expect(seen).toEqual([{ uri: "lar:///t/x", bag: LANE }]);
    await expect(reactor({ uri: "lar:///t/x", recipe: "garden", bag: LANE }, rig().ctx(`0x${SIB}`))).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
  });

  it("SHUT: a presenter neither mounted nor lit refuses face-not-open, and nothing runs", async () => {
    const r = rig();
    await expect(r.reactor({ uri: "lar:///t/x", bag: LANE, text: "t" }, r.ctx(`0x${SHUT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    expect(r.ran).toEqual([]);
  });

  it("ITS OWN LANE ALONE: a sibling naming a recipe, another bag, or a lane another face owns refuses face-lane-holds-its-own", async () => {
    const r = rig();
    for (const args of [{ recipe: "default" }, { bag: "lar:///ha.ka.ba/bags/daemon-rel-a" }, { bag: LANE, realm: "r" }]) {
      await expect(r.reactor({ uri: "lar:///t/x", text: "t", ...args }, r.ctx(`0x${SIB}`)), JSON.stringify(args)).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    }
    const other = faceLaneReactor("meme-list", async () => ({}), () => async () => ({}), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: () => ({ handleIndex: 1 }),
      target: async () => ({ store: laneStore as never, owner: 2 }),
    });
    await expect(other({ uri: "lar:///t/x", bag: LANE, text: "t" }, r.ctx(`0x${SIB}`))).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    expect(r.ran).toEqual([]);
  });
});

describe("each hat reached by name: a lit sibling's own island answers the tiddler door", () => {
  function engineRig() {
    const ran: string[] = [];
    const reactor = faceEngineReactor("tiddler-put",
      async () => { ran.push("mounted"); return { decision: "put", bag: "lar:///ha.ka.ba/wikis/daemon/working" }; },
      () => async () => { ran.push("visit"); return {}; },
      {
        mountedKey: () => MOUNT, mountedOrdinal: () => 0,
        lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
        run: async (face: number) => { ran.push(`island:h${face}`); return { decision: "put", bag: "lar:///ha.ka.ba/wikis/daemon/working" }; },
        view: async () => ({}) as never,
      });
    const ctx = (presenter?: string) => ({ ...(presenter !== undefined ? { presenter } : {}), local: true }) as never;
    return { reactor, ran, ctx };
  }

  it("LIT SIBLING: its tiddler verb on its own daemon wiki (recipe default) runs in ITS island, and names its face; a visit over many wikis reads at this door", async () => {
    const r = engineRig();
    expect(await r.reactor({ recipe: "default", title: "T" }, r.ctx(`0x${SIB}`))).toEqual({ decision: "put", bag: "lar:///ha.ka.ba/wikis/daemon/working", face: 1 });
    expect(r.ran).toEqual(["island:h1"]);
    await r.reactor({ recipe: "default", filter: "[wiki[]] :visit[tag[x]]" }, r.ctx(`0x${SIB}`));
    expect(r.ran).toEqual(["island:h1", "visit"]);
  });

  it("THE HERM SERVES EVERY FACE: a sibling's verb there crosses as that face, and never runs in its own island", async () => {
    const r = engineRig();
    expect(await r.reactor({ recipe: "herm", title: "T" }, r.ctx(`0x${SIB}`))).toMatchObject({ face: 1 });
    expect(r.ran).toEqual(["mounted"]);
    await expect(r.reactor({ recipe: "herm", realm: "r", title: "T" }, r.ctx(`0x${SIB}`))).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
  });

  it("MOUNTED: the mount's engine answers as before and names the mounted face; no presenter reads as the mount", async () => {
    const r = engineRig();
    expect(await r.reactor({ recipe: "default", title: "T" }, r.ctx(`0x${MOUNT}`))).toMatchObject({ face: 0 });
    expect(await r.reactor({ recipe: "default", title: "T" }, r.ctx())).toMatchObject({ face: 0 });
    expect(r.ran).toEqual(["mounted", "mounted"]);
  });

  it("SHUT: a presenter neither mounted nor lit refuses face-not-open, and no engine runs", async () => {
    const r = engineRig();
    await expect(r.reactor({ recipe: "default", title: "T" }, r.ctx(`0x${SHUT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    expect(r.ran).toEqual([]);
  });

  it("A BAG RIDES INSIDE ITS RECIPE: a sibling's record verb naming `recipe: default` beside its own lane's bag lands on that lane, the recipe left behind; another recipe beside it still refuses", async () => {
    const seen: Array<Record<string, unknown>> = [];
    const reactor = faceEngineReactor("tiddler-put", async () => ({}), () => async () => ({ via: "engine" }), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
      run: async () => ({ via: "island" }), view: async () => null,
      target: async (face: number, bag: string) => (face === 1 && bag === LANE ? { store: laneStore as never, owner: 1 } : null),
    }, () => async (args) => { seen.push(args); return { via: "lane" }; });
    const ctx = ({ presenter: `0x${SIB}`, local: true }) as never;
    expect(await reactor({ recipe: "default", bag: LANE, title: "T" }, ctx)).toEqual({ via: "lane", face: 1 });
    expect(seen).toEqual([{ bag: LANE, title: "T" }]);
    await expect(reactor({ recipe: "garden", bag: LANE, title: "T" }, ctx)).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
  });

  it("ANOTHER WIKI ITS CATALOG REACHES runs in that face's own island of it; a name it reaches none by refuses, and a layer goes along as named for that wiki to judge", async () => {
    const ran: unknown[] = [];
    const reactor = faceEngineReactor("tiddler-put", async () => ({}), () => async () => ({ via: "mounted" }), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null), view: async () => null, target: async () => null,
      wikiOf: async (face: number, name: string) => (face === 1 && name === "garden" ? "garden" : null),
      run: async (face, _verb, args, _ctx, slug) => { ran.push([face, slug, args["bag"] ?? null]); return { decision: "put" }; },
    });
    const ctx = ({ presenter: `0x${SIB}`, local: true }) as never;
    const working = "lar:///ha.ka.ba/wikis/garden/working";
    expect(await reactor({ recipe: "garden", title: "T" }, ctx)).toEqual({ decision: "put", face: 1 });
    expect(await reactor({ recipe: "garden", bag: working, title: "T" }, ctx)).toEqual({ decision: "put", face: 1 });
    for (const args of [{ recipe: "orchard" }, { recipe: "garden", realm: "r" }]) {
      await expect(reactor({ title: "T", ...args }, ctx), JSON.stringify(args)).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    }
    // A bag a person added stands in the wiki's own stack, which the wiki alone reads; `each-face-loads-its-own` shows it refuse a stranger's.
    const added = "lar:///ha.ka.ba/bags/ford";
    await reactor({ recipe: "garden", bag: added, title: "T" }, ctx);
    expect(ran).toEqual([[1, "garden", null], [1, "garden", working], [1, "garden", added]]);
  });

  it("ITS OWN WIKI ALONE: a sibling naming another wiki, a bag or a realm refuses face-lane-holds-its-own before any engine runs", async () => {
    const r = engineRig();
    for (const args of [{ title: "lar://garden/" }, { recipe: "garden" }, { bag: "lar:///ha.ka.ba/bags/daemon-rel-b" }, { recipe: "default", realm: "r" }, {}]) {
      await expect(r.reactor({ title: "T", ...args }, r.ctx(`0x${SIB}`)), JSON.stringify(args)).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    }
    expect(r.ran).toEqual([]);
  });

  it("RED: A SIBLING NAMES ITS OWN WIKI BY ADDRESS: `title=lar:///` folds before the lane reads the container, so its own engine answers", async () => {
    const r = engineRig();
    const door = crossFaceReactor("tiddler-put", r.reactor, () => async () => ({}), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: (key) => (key === SIB ? { handleIndex: 1 } : null),
      stands: () => true, view: async () => null, readAs: () => async () => ({ ok: false, reason: "none" }),
      fold: async (args) => foldAddressParams(args, bookReader({ mine: null }), { whole: true }).params!,
    });
    expect(await door({ title: "lar:///" }, r.ctx(`0x${SIB}`))).toMatchObject({ decision: "put", face: 1 });
    expect(r.ran).toEqual(["island:h1"]);
  });
});

describe("the door reaches a lane: a lit sibling's get, put or delete naming its own bag runs on its own lane", () => {
  function laneReadRig(verb = "tiddler-get", owner: (face: number) => number = (face) => (face === 1 ? 1 : 2)) {
    const ran: string[] = [];
    const reactor = faceEngineReactor(verb,
      async () => { ran.push("mounted"); return { recipe: "default" }; },
      () => async () => { ran.push("engine"); return { recipe: "default" }; },
      {
        mountedKey: () => MOUNT, mountedOrdinal: () => 0,
        lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
        run: async () => { ran.push("engine"); return { recipe: "default" }; }, view: async () => null,
        target: async (face: number, bag: string) => (bag === LANE ? { store: laneStore as never, owner: owner(face) } : null),
      },
      (lane) => async (args) => { ran.push(`lane:${lane.bag}:${(lane.store as unknown as { documentId: string }).documentId}`); return { bag: lane.bag, title: args["title"] }; });
    const ctx = (presenter?: string) => ({ ...(presenter !== undefined ? { presenter } : {}), local: true }) as never;
    return { reactor, ran, ctx };
  }

  it("the record doors ride the lane by bag: one record read, landed or removed there", () => {
    expect([...FACE_LANE_BAG_VERBS]).toEqual(["tiddler-get", "tiddler-put", "tiddler-delete", "meme-project"]);
  });

  it("LIT SIBLING: `tiddler-put --bag <its own lane>` and `tiddler-delete --bag <its own lane>` run over that one document and name its face", async () => {
    for (const verb of ["tiddler-put", "tiddler-delete"]) {
      const r = laneReadRig(verb);
      expect(await r.reactor({ title: "lar:///t/x", bag: LANE }, r.ctx(`0x${SIB}`)), verb).toEqual({ bag: LANE, title: "lar:///t/x", face: 1 });
      expect(r.ran, verb).toEqual([`lane:${LANE}:doc-b`]);
    }
  });

  it("LIT SIBLING: `tiddler-get --bag <its own lane>` reads that one document and names its face", async () => {
    const r = laneReadRig();
    expect(await r.reactor({ title: "lar:///t/x", bag: LANE, meme: true }, r.ctx(`0x${SIB}`))).toEqual({ bag: LANE, title: "lar:///t/x", face: 1 });
    expect(r.ran).toEqual([`lane:${LANE}:doc-b`]);
  });

  it("A LAYER ITS OWN DAEMON WIKI MOUNTS answers in that wiki's island, so the engine there hears a word another face left; no document opens beside it", async () => {
    const ran: unknown[] = [], working = "lar:///ha.ka.ba/wikis/daemon/working";
    const reactor = faceEngineReactor("tiddler-put", async () => ({}), () => async () => ({}), {
      mountedKey: () => MOUNT, mountedOrdinal: () => 0, lit: (key) => (key === SIB ? { handleIndex: 1 } : null), view: async () => null,
      mounts: (face, bag) => face === 1 && bag === working,
      run: async (face, _verb, args) => { ran.push([face, args]); return { decision: "put" }; },
      target: async () => { ran.push("opened a document"); return null; },
    }, () => async () => { ran.push("lane"); return {}; });
    const args = { title: "lar:///t/x", bag: working, text: "left", because: "sibling-lane", leftBy: "steward" };
    expect(await reactor(args, { presenter: `0x${SIB}`, local: true } as never)).toEqual({ decision: "put", face: 1 });
    expect(ran).toEqual([[1, { ...args, recipe: "default" }]]);
  });

  it("ITS OWN LANE ALONE: a bag no document of its own answers, a bag beside another recipe or a realm, or an engine verb naming a bag refuses face-lane-holds-its-own", async () => {
    const r = laneReadRig();
    // `recipe: default` beside the lane's bag names that same lane (affordance#/takes/container: a bag rides inside its recipe).
    for (const args of [{ bag: "lar:///ha.ka.ba/bags/daemon-rel-a" }, { bag: LANE, realm: "r" }, { bag: LANE, recipe: "garden" }]) {
      await expect(r.reactor({ title: "T", ...args }, r.ctx(`0x${SIB}`)), JSON.stringify(args)).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    }
    const filter = laneReadRig("wiki-filter");
    await expect(filter.reactor({ filter: "[all[]]", bag: LANE }, filter.ctx(`0x${SIB}`))).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    expect([...r.ran, ...filter.ran]).toEqual([]);
  });

  it("ANOTHER FACE'S LANE: a bag the lit set resolves to a real document face 2 owns refuses face 1's read, and nothing runs", async () => {
    const r = laneReadRig("tiddler-get", () => 2);
    await expect(r.reactor({ title: "lar:///t/x", bag: LANE, meme: true }, r.ctx(`0x${SIB}`))).rejects.toMatchObject({ reason: "face-lane-holds-its-own" });
    expect(r.ran).toEqual([]);
  });

  it("SHUT: a presenter neither mounted nor lit naming a bag refuses face-not-open, and nothing runs", async () => {
    const r = laneReadRig();
    await expect(r.reactor({ title: "T", bag: LANE }, r.ctx(`0x${SHUT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    expect(r.ran).toEqual([]);
  });

  it("MOUNTED: a bag read by the mounted face runs as before", async () => {
    const r = laneReadRig();
    expect(await r.reactor({ title: "T", bag: LANE }, r.ctx(`0x${MOUNT}`))).toMatchObject({ face: 0 });
    expect(r.ran).toEqual(["mounted"]);
  });
});

describe("a lit face receives visits: a read names another lit face as its target", () => {
  function visitRig(verb = "tiddler-get") {
    const ran: string[] = [];
    const caps: string[] = [];
    const views = new Map([[1, { tw5: { name: "view-h1" }, composite: { name: "view-composite-h1" } }], [0, { tw5: { name: "view-h0" }, composite: { name: "view-composite-h0" } }]]);
    const standing = new Set<number>([0, 1]);
    const during: Array<() => void> = [];
    const reactor = crossFaceReactor<Pick<FaceEngine, "tw5" | "composite">>(verb,
      async (args) => { ran.push(`routed:${JSON.stringify(args)}`); return { decision: "read", face: 0 }; },
      (view) => async (args, ctx) => {
        ran.push(`view:${(view.tw5 as unknown as { name: string }).name}:${JSON.stringify(args)}`);
        for (const act of during.splice(0)) act();
        caps.push(JSON.stringify(await ctx.cap("read", "lar:///ha.ka.ba/wikis/daemon/working")), JSON.stringify(await ctx.cap("edit", "lar:///ha.ka.ba/wikis/daemon/working")));
        return { decision: "read" };
      },
      {
        mountedKey: () => MOUNT, mountedOrdinal: () => 0,
        lit: (key: string) => (key === SIB ? { handleIndex: 1 } : null),
        stands: (face: number) => standing.has(face),
        view: async (face: number) => (views.get(face) as never) ?? null,
        readAs: (face: number) => async (access) => (access === "read" ? { ok: true, reason: `read as h${face}` } : { ok: false, reason: "cross-face read" }),
      });
    const ctx = (presenter?: string) => ({ ...(presenter !== undefined ? { presenter } : {}), local: true, cap: async () => ({ ok: true, reason: "worn" }) }) as never;
    return { reactor, ran, caps, ctx, standing, during };
  }

  it("V1 RED: the worn face reads a lit sibling's daemon wiki through ITS cross-face view, under its standing read, and the answer names both", async () => {
    const r = visitRig();
    expect(await r.reactor({ recipe: "default", title: "T", target: 1 }, r.ctx(`0x${MOUNT}`))).toEqual({ decision: "read", face: 1, worn: 0, visit: true });
    expect(r.ran, "the view answers, never the worn engine or the sibling's own; the target leaves the args").toEqual([`view:view-h1:${JSON.stringify({ recipe: "default", title: "T" })}`]);
    expect(r.caps, "the door asks the target's standing read, and no admin passes").toEqual([JSON.stringify({ ok: true, reason: "read as h1" }), JSON.stringify({ ok: false, reason: "cross-face read" })]);
  });

  it("V2 RED: a sibling's session reads the mount the same way; a target naming the face worn reads as no target", async () => {
    const r = visitRig();
    expect(await r.reactor({ recipe: "default", title: "T", target: "h0" }, r.ctx(`0x${SIB}`))).toMatchObject({ face: 0, worn: 1 });
    expect(await r.reactor({ recipe: "default", title: "T", target: 0 }, r.ctx(`0x${MOUNT}`))).toEqual({ decision: "read", face: 0 });
    expect(r.ran).toEqual([`view:view-h0:${JSON.stringify({ recipe: "default", title: "T" })}`, `routed:${JSON.stringify({ recipe: "default", title: "T" })}`]);
  });

  it("V3 RED: PRIVATE FIRST: a bag naming a private layer refuses `cross-face-private` before the verb, the lit set or a view is read", async () => {
    const r = visitRig("tiddler-get");
    for (const target of [1, 7]) {
      await expect(r.reactor({ uri: "lar:///t/x", bag: "lar:///ha.ka.ba/wikis/daemon/unnamed", target }, r.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "cross-face-private" });
    }
    const write = visitRig("tiddler-put");
    await expect(write.reactor({ uri: "lar:///t/x", bag: "lar:///ha.ka.ba/wikis/garden/personal", target: 1 }, write.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "cross-face-private" });
    expect([...r.ran, ...write.ran]).toEqual([]);
  });

  it("V4 RED: a write naming another face refuses `cross-face-write-refused`, and nothing runs", async () => {
    for (const verb of ["tiddler-put", "tiddler-delete"]) {
      const r = visitRig(verb);
      await expect(r.reactor({ recipe: "default", title: "T", target: 1 }, r.ctx(`0x${MOUNT}`)), verb).rejects.toMatchObject({ reason: "cross-face-write-refused" });
      expect(r.ran).toEqual([]);
    }
  });

  it("V5 RED: a shut target refuses `face-not-open`; an unresolved target and a named wiki refuse by name; nothing runs", async () => {
    const r = visitRig();
    await expect(r.reactor({ recipe: "default", title: "T", target: 7 }, r.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    await expect(r.reactor({ recipe: "default", title: "T", target: "sibling-face" }, r.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "target-unresolved" });
    await expect(r.reactor({ recipe: "garden", title: "T", target: 1 }, r.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "cross-face-wiki-unreached" });
    await expect(r.reactor({ recipe: "default", title: "T", target: 1 }, r.ctx(`0x${SHUT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    expect(r.ran).toEqual([]);
  });

  it("V6: no target runs the face's own route unchanged", async () => {
    const r = visitRig();
    expect(await r.reactor({ recipe: "default", title: "T" }, r.ctx(`0x${SIB}`))).toEqual({ decision: "read", face: 0 });
    expect(r.ran).toEqual([`routed:${JSON.stringify({ recipe: "default", title: "T" })}`]);
  });

  it("V7 ONE OWNER OF A FACE'S LIFE: the island keeps no opening of its own; a target lit when the visit begins answers, marked a visit, and a close meanwhile is the vessel's face actor's to refuse at delivery", async () => {
    const r = visitRig();
    // The island reads the lit set once, before the view: it never stands a second close path beside the vessel's actor
    // (node face-lifecycle "SOL R6 H", chore-face "SOL R6 H": a close refuses every visit not yet delivered).
    r.during.push(() => r.standing.delete(1));
    expect(await r.reactor({ recipe: "default", title: "T", target: 1 }, r.ctx(`0x${MOUNT}`))).toMatchObject({ face: 1, worn: 0, visit: true });
    // A face no longer standing here refuses the next visit before any view reads.
    await expect(r.reactor({ recipe: "default", title: "T", target: 1 }, r.ctx(`0x${MOUNT}`))).rejects.toMatchObject({ reason: "face-not-open" });
    expect(r.ran.filter((line) => line.startsWith("view:"))).toHaveLength(1);
  });
});
