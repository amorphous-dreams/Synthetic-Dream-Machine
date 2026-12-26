/**
 * browser-island-caps — slice 5b: the browser answers its daemon island's asks through a record composed through
 * the one composer. Receipt, cas and dyad stand at construction; `sessionSign` stands
 * only while a lift holds them. A floor signs nothing (`signer-unavailable`, as `composeHerm` answers); an unlocked
 * vessel signs a booked call, and the lock takes it all back.
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-slices (slice 5b)
 */
import { describe, expect, it } from "vitest";
import { answerIslandAsks } from "@lararium/mesh/capability-record";
import { composeVessel } from "@lararium/mesh/cap-compose";
import { islandFloorStack, islandLiftStack, larVesselOf } from "@lararium/mesh/lar-vessel";
import { browserSessionLift, type BrowserUnlockedSession } from "../src/browser-island-caps.js";
import { utf8Bytes } from "../../lararium-mesh/src/crypto.js";

/** A vessel-to-island wire in one thread: what the island posts reaches the vessel's listeners, and back. */
function wire() {
  const toVessel = new Set<(m: unknown) => void>();
  const toIsland = new Set<(m: unknown) => void>();
  const vesselSide = {
    post: (m: unknown) => { queueMicrotask(() => { for (const l of toIsland) l(structuredClone(m)); }); },
    listen: (cb: (m: unknown) => void) => { toVessel.add(cb); return () => toVessel.delete(cb); },
  };
  const islandSide = {
    post: (m: unknown) => { queueMicrotask(() => { for (const l of toVessel) l(structuredClone(m)); }); },
    listen: (cb: (m: unknown) => void) => { toIsland.add(cb); },
  };
  /** Post one ask from the island, and wait for the vessel's answer on its request id: the far-side barrier. */
  const ask = (msg: { type: string; requestId: string } & Record<string, unknown>): Promise<Record<string, unknown>> => new Promise((resolve) => {
    const settle = (m: unknown): void => { const r = m as Record<string, unknown>; if (r["requestId"] === msg.requestId) { toIsland.delete(settle); resolve(r); } };
    toIsland.add(settle);
    islandSide.post(msg);
  });
  return { vesselSide, islandSide, ask };
}

const SOURCES = import.meta.glob(["../src/open-browser-daemon-vm.ts", "../src/open-browser-vessel.ts"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;

/** A session whose signer answers its owner's name over each payload, at one Nexus scope. */
function unlocked(owner: string, key: string) {
  const state = { dropped: false };
  const chain = { scope: { faceKey: key.repeat(32), nexus: "cd".repeat(32) }, vesselFaceKey: "ef".repeat(32) };
  const signer = {
    get dropped() { return state.dropped; }, certificate: { owner },
    sign: async (_purpose: "act", payload: Uint8Array) => ({ signature: `${owner}:${payload.length}` }),
    drop: () => { state.dropped = true; },
  };
  return { state, chain, signer, session: { signer, chain } as unknown as BrowserUnlockedSession };
}
const signAsk = (ask: string, verb: string, op: "read" | "sign", requestId: string) =>
  ({ type: "session:sign", requestId, op, ask, verb, ...(op === "sign" ? { payload: utf8Bytes("a private line") } : {}) });

const floorOf = async () => larVesselOf(await composeVessel(islandFloorStack({ cas: async (cid) => (cid === "cid-held" ? utf8Bytes("held bytes") : null) })));

describe("slice 5b: the browser's island asks answer through its capability record", () => {
  it("a browser vessel at its floor answers session:sign with signer-unavailable by name, as composeHerm does", async () => {
    const floor = await floorOf();
    const w = wire();
    answerIslandAsks(w.vesselSide, floor.record);
    expect(floor.record.sessionSign).toBeUndefined();
    const read = await w.ask({ type: "session:sign", requestId: "s1", op: "read", ask: "call-1", verb: "sealed-seal" });
    expect(read).toEqual({ type: "session:signed", requestId: "s1", refusal: "signer-unavailable" });
    const sign = await w.ask({ type: "session:sign", requestId: "s2", op: "sign", ask: "call-1", verb: "sealed-seal", payload: utf8Bytes("x") });
    expect(sign["refusal"]).toBe("signer-unavailable");
    // The floor's own members answer: cas by its plane.
    expect(new TextDecoder().decode((await w.ask({ type: "cas:want", requestId: "c1", cid: "cid-held" }))["bytes"] as Uint8Array)).toBe("held bytes");
    expect((await w.ask({ type: "cas:want", requestId: "c2", cid: "cid-absent" }))["bytes"]).toBeNull();
    // CONTROL: a nonsense op refuses too, and a dyad ask with no reader stands aside.
    expect((await w.ask({ type: "session:sign", requestId: "s3", op: "mint", ask: "call-1", verb: "sealed-seal" }))["refusal"]).toBe("signer-unavailable");
    expect((await w.ask({ type: "dyad:ask", requestId: "d1", fleetRoot: "root", deviceKey: "key" }))["standing"]).toBe("aside");
  });

  it("an unlocked browser vessel signs a call its session booked, and the lock takes the lift back", async () => {
    const worn = unlocked("worn", "11");
    const floor = await floorOf();
    const sl = browserSessionLift(worn.session);
    const lifted = await composeVessel(islandLiftStack(floor, sl.lift));
    expect(floor.liftedFace()).not.toBeNull();
    expect(floor.record.sessionSign).toBeTypeOf("function");
    const w = wire();
    answerIslandAsks(w.vesselSide, floor.record);

    // An ask no session booked borrows no signer, unlocked or not.
    expect((await w.ask(signAsk("call-unbooked", "sealed-seal", "read", "a1")))["refusal"]).toBe("signer-unavailable");
    const release = sl.hold("call-1", "sealed-seal");
    // Another verb under a booked id borrows nothing either.
    expect((await w.ask(signAsk("call-1", "sealed-open", "read", "a2")))["refusal"]).toBe("signer-unavailable");
    expect(await w.ask(signAsk("call-1", "sealed-seal", "read", "a3"))).toMatchObject({ certificate: { owner: "worn" }, chain: worn.chain });
    // THE SIGNATURE CROSSES THE PORT, the key never does.
    expect((await w.ask(signAsk("call-1", "sealed-seal", "sign", "a4")))["signature"]).toBe("worn:14");
    release();

    // THE LOCK: the lift leaves the record, the signer drops, and the next ask refuses by name.
    await lifted.dispose();
    expect(floor.liftedFace()).toBeNull();
    expect(worn.state.dropped).toBe(true);
    expect(floor.record.sessionSign).toBeUndefined();
    sl.hold("call-2", "sealed-seal");
    expect((await w.ask(signAsk("call-2", "sealed-seal", "sign", "a5")))["refusal"]).toBe("signer-unavailable");
    // CONTROL: the floor's members stay.
    expect(floor.record.cas).toBeTypeOf("function");
  });

  it("B2b: a lit sibling's booked call reads the sibling's own chain through the one book, never the worn face's; a shut sibling reads none", async () => {
    const worn = unlocked("worn", "11"), sib = unlocked("sibling", "22");
    const floor = await floorOf();
    const sibKey = "ab".repeat(32);
    let sibOpen = true;
    const sl = browserSessionLift(worn.session, { siblingChain: (face) => (face === sibKey && sibOpen ? sib.chain : null) });
    const lifted = await composeVessel(islandLiftStack(floor, sl.lift));
    const w = wire();
    answerIslandAsks(w.vesselSide, floor.record);
    const sibling = { signer: sib.signer, anchor: { kind: "nexus" as const }, subject: "sibling-subject", face: sibKey };

    sl.hold("call-worn", "sealed-seal");
    expect((await w.ask(signAsk("call-worn", "sealed-seal", "read", "b1")))["chain"]).toEqual(worn.chain);

    const release = sl.hold("call-sibling", "sealed-seal", sibling);
    const sibRead = await w.ask(signAsk("call-sibling", "sealed-seal", "read", "b2"));
    expect(sibRead["chain"], "the sibling's call reads its own chain").toEqual(sib.chain);
    expect(sibRead["chain"]).not.toEqual(worn.chain);
    release();

    // CONTROL: a sibling whose face stands shut reads no chain, so its booked call borrows nothing.
    sibOpen = false;
    sl.hold("call-shut", "sealed-seal", sibling);
    expect((await w.ask(signAsk("call-shut", "sealed-seal", "read", "b3")))["refusal"]).toBe("signer-unavailable");
    await lifted.dispose();
  });

  it("a visit's named-rest ask answers through the floor the browser composes, and a floor with no such door refuses by name", async () => {
    const named = new Set(["DocWikiOfAnotherLitFace111"]);
    const floor = larVesselOf(await composeVessel(islandFloorStack({ cas: async () => null, restsNamed: async (id) => named.has(id) })));
    const w = wire();
    answerIslandAsks(w.vesselSide, floor.record);
    expect(await w.ask({ type: "rest:ask", requestId: "n1", documentId: "DocWikiOfAnotherLitFace111", reads: "named" })).toMatchObject({ named: true });
    expect(await w.ask({ type: "rest:ask", requestId: "n2", documentId: "DocNeverNamed2222222222222", reads: "named" })).toMatchObject({ named: false });
    const bare = await floorOf();
    const w2 = wire();
    answerIslandAsks(w2.vesselSide, bare.record);
    expect(await w2.ask({ type: "rest:ask", requestId: "n3", documentId: "DocWikiOfAnotherLitFace111", reads: "named" })).toMatchObject({ refused: "rest-unread" });
  });

  it("the vessel worker answers its daemon island through the record its vessel composed (a census of the spawn seam)", () => {
    const strip = (path: string): string => (SOURCES[`../src/${path}`] ?? "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const vm = strip("open-browser-daemon-vm.ts");
    expect(vm.length).toBeGreaterThan(0);
    expect(vm.match(/answerIslandAsks\(/g)?.length).toBe(1);
    const open = strip("open-browser-vessel.ts");
    expect(open).toMatch(/islandFloorStack\(/);
    expect(open).toMatch(/restsNamed: async \(documentId\) => docBooks\.bagOf\(documentId\) !== null/);
    expect(open).toMatch(/islandLiftStack\(/);
    expect(open).not.toMatch(/composeBrowserIslandCaps\(|liftBrowserIslandCaps\(/);
  });
});
