/**
 * browser-floor-pin — the browser vessel reads the same accept (the place's daemon document) and reaches the same decision the node does
 * (w26-floor-lane#/the-vessel-pin).
 *
 * The porch is a fake `fetch` over real release records; the control home is a plain document. REDS:
 *   · PARITY: the browser's composition (porch rows, porch CAS, OPFS stage) and a node-shaped binding (board rows, a local
 *     CAS) over the same releases decide the same status and the same accept, through the mesh's one decision;
 *   · the browser's accept stages the floor before the pin moves and raises the reboot-pending alert where it binds no swap;
 *   · with `swapLive` bound, the accept swaps every live island and raises no alert; an island that refused names itself;
 *   · a fork refuses naming both heads; a replay lands nothing;
 *   · where the browser cannot run the door (no control document stood, no Nexus known), it refuses by name, saying why.
 */
import { describe, expect, test } from "vitest";
import { acceptFloorRelease, readFloorStatus, type FloorPinHome, type FloorPinPorts, type FloorRemount } from "@lararium/mesh/floor-pin";
import { assembleFloorRelease, openFloorReleaseBody, type FloorRelease } from "@lararium/mesh/floor-release";
import { cutFloor, floorCutMembers } from "@lararium/mesh/floor-manifest";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { floorAnswerOf } from "@lararium/mesh/floor-answer";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { browserFloorAccept, browserFloorStatus, type BrowserFloorBinding } from "../src/browser-floor-pin.js";
import { oneSeatCharter, type OneSeat } from "./browser-charter.js";

/** The plugins offering every test floor names: one blob whose bytes ride the porch's CAS beside the record. */
const PLUGIN_BYTES = new TextEncoder().encode("plugin bytes");
const OFFERING = await signFloorOffering({ seed: new Uint8Array(32).fill(3), blobs: [{
  id: "lar:///ha.ka.ba/lararium/plugins/lares/memetic-wikitext", version: "unknown", sha256: sha256HexBytesSync(PLUGIN_BYTES),
  provenance: { source: "https://example.test", commit: "0".repeat(40), path: "plugin.json", licence: "MIT" },
}] });

const pinOf = (aid: string): string => Array.from(new TextEncoder().encode(aid), (b) => b.toString(16).padStart(2, "0")).join("");

function floor(tag: string) {
  const cut = cutFloor({ engine: "e".repeat(64), plugins: OFFERING.cid, bags: {
    lares: { [`lar:///t/${tag}/lares`]: { tiddler: { title: `lar:///t/${tag}/lares`, text: tag } } },
    lararium: { [`lar:///t/${tag}/lararium`]: { tiddler: { title: `lar:///t/${tag}/lararium`, text: tag } } },
  } });
  // The floor cut whole: every bag's snapshot, census, record index and envelopes rest in the CAS beside the manifest.
  const members = floorCutMembers(cut);
  const cas = new Map([...members.mount, ...members.envelopes].map((b) => [b.cid, b.bytes]));
  cas.set(OFFERING.cid, OFFERING.bytes); cas.set(OFFERING.offering.blobs[0]!.sha256, PLUGIN_BYTES);
  return { cas, manifestBytes: cut.manifestBytes, manifestCid: cut.manifestCid, envelopeCid: cut.snapshots.lares!.envelopes[0]!.cid };
}
async function released(c: OneSeat, f: ReturnType<typeof floor>, prior: string | null = null): Promise<FloorRelease> {
  const steward = await c.handOf(c.chain.length - 1);
  return assembleFloorRelease({
    body: openFloorReleaseBody({ nexus: c.aid, epoch: c.head.epochCid, prior, manifest: f.manifestCid }),
    lineage: c.chain, manifestBytes: f.manifestBytes, steward, approvers: [steward],
  });
}
function porch(aid: string, releases: readonly FloorRelease[], cas: Map<string, Uint8Array>): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.pathname === `/floor/${aid}`) return new Response(JSON.stringify(floorAnswerOf(aid, releases.map((r) => ({ keyCid: r.cid, record: r })))), { status: 200 });
    const m = /^\/cas\/([0-9a-f]{64})$/.exec(url.pathname);
    const bytes = m ? cas.get(m[1]!) : undefined;
    return bytes ? new Response(new Uint8Array(bytes), { status: 200 }) : new Response("route unavailable", { status: 404 });
  }) as typeof fetch;
}
const homeOf = (): FloorPinHome & { changes: number } => {
  const doc: LarDoc = emptyLarDoc();
  return { changes: 0, doc: () => doc, change(fn) { this.changes += 1; fn(doc); } };
};
const GENESIS = "9".repeat(64);
const BASE = "https://hearth.example/ws";

function browserBinding(c: OneSeat, releases: readonly FloorRelease[], cas: Map<string, Uint8Array>, home: FloorPinHome | null, floorKey: "vessel-locked" | null = null) {
  const local = new Map<string, Uint8Array>();
  const alerts: FloorRemount[] = [];
  const binding: BrowserFloorBinding = {
    baseUrl: BASE, nexusPin: pinOf(c.aid), home: () => home, floorKey: () => floorKey, genesisManifest: GENESIS, requiredBlobIds: [OFFERING.offering.blobs[0]!.id],
    fetchFn: porch(c.aid, releases, cas),
    readLocal: async (cid) => local.get(cid) ?? null,
    writeLocal: async (blobs) => { for (const b of blobs) local.set(b.cid, b.bytes); },
    raiseAlert: (r) => { alerts.push(r); return ["wiki-a"]; },
  };
  return { binding, local, alerts };
}
/** A node-shaped binding: board rows read straight, a local CAS, no porch. */
function nodeShaped(c: OneSeat, releases: readonly FloorRelease[], cas: Map<string, Uint8Array>, home: FloorPinHome): FloorPinPorts {
  return {
    home, nexus: c.aid, floorKey: () => null, genesisManifest: GENESIS, requiredBlobIds: [OFFERING.offering.blobs[0]!.id],
    rows: async () => releases.map((r) => ({ keyCid: r.cid, record: r })),
    fetchCas: async (cid) => cas.get(cid) ?? null,
    stage: async () => {},
    mount: { floorSwap: false, alert: () => {} },
  };
}

describe("the browser vessel's floor pin", () => {
  test("RED PARITY: the browser composition and a node-shaped binding decide the same status and the same accept", async () => {
    const c = await oneSeatCharter(3, 0);
    const f1 = floor("one"), f2 = floor("two");
    const r1 = await released(c, f1);
    const r2 = await released(c, f2, r1.cid);
    const cas = new Map([...f1.cas, ...f2.cas]);
    const bHome = homeOf(), nHome = homeOf();
    const { binding } = browserBinding(c, [r1, r2], cas, bHome);
    const bStatus = await browserFloorStatus(binding);
    const nStatus = await readFloorStatus(nodeShaped(c, [r1, r2], cas, nHome));
    expect(bStatus).toEqual({ ok: true, ...nStatus });
    const bAccept = await browserFloorAccept(binding);
    const nAccept = await acceptFloorRelease(nodeShaped(c, [r1, r2], cas, nHome));
    expect(bAccept).toMatchObject({ ok: true, moved: true, path: [r1.cid, r2.cid] });
    const { alerted: _alerted, ...bDecision } = bAccept as typeof bAccept & { alerted: unknown };
    expect(bDecision).toEqual(nAccept);
    expect(bHome.doc()).toEqual(nHome.doc());                       // the same pin row, byte for byte
  });

  test("RED: the browser's accept stages the floor before the pin moves and raises the reboot-pending alert", async () => {
    const c = await oneSeatCharter(4, 0);
    const f1 = floor("one");
    const r1 = await released(c, f1);
    const home = homeOf();
    const { binding, local, alerts } = browserBinding(c, [r1], f1.cas, home);
    const change = home.change.bind(home);
    home.change = (fn) => { expect(new Set(local.keys())).toEqual(new Set(f1.cas.keys())); change(fn); };
    const out = await browserFloorAccept(binding);
    expect(out).toMatchObject({ ok: true, moved: true, remount: { act: "alert", kind: "reboot-pending" }, alerted: ["wiki-a"] });
    expect(new Set(local.keys())).toEqual(new Set(f1.cas.keys()));
    expect(alerts).toHaveLength(1);
    // A replay lands nothing.
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: true, moved: false, remount: null });
    expect(alerts).toHaveLength(1);
  });

  test("RED: with swapLive bound, the browser's accept swaps the live islands and raises no reboot alert (road step-5b §B)", async () => {
    const c = await oneSeatCharter(8, 0);
    const f1 = floor("one");
    const r1 = await released(c, f1);
    const { binding, alerts } = browserBinding(c, [r1], f1.cas, homeOf());
    const swapped: string[] = [];
    const out = await browserFloorAccept({ ...binding, swapLive: async (manifest) => { swapped.push(manifest); return [{ wikiId: "wiki-a", swapped: true }]; } });
    expect(out).toMatchObject({ ok: true, moved: true, remount: { act: "swap-live" }, alerted: [] });
    expect(swapped).toEqual([f1.manifestCid]);
    expect(alerts).toHaveLength(0);
  });

  test("RED: an island that refuses the swap (its code moved) names itself among the alerted; the rest swapped", async () => {
    const c = await oneSeatCharter(9, 0);
    const f1 = floor("one");
    const r1 = await released(c, f1);
    const { binding, alerts } = browserBinding(c, [r1], f1.cas, homeOf());
    const out = await browserFloorAccept({ ...binding, swapLive: async () => [{ wikiId: "wiki-a", swapped: true }, { wikiId: "wiki-b", swapped: false }] });
    expect(out).toMatchObject({ ok: true, moved: true, remount: { act: "swap-live" }, alerted: ["wiki-b"] });
    expect(alerts).toHaveLength(0);
  });

  test("RED: a fork refuses naming both heads", async () => {
    const c = await oneSeatCharter(5, 0);
    const f1 = floor("one"), fa = floor("a"), fb = floor("b");
    const r1 = await released(c, f1);
    const ra = await released(c, fa, r1.cid), rb = await released(c, fb, r1.cid);
    const home = homeOf();
    const { binding } = browserBinding(c, [r1, ra, rb], new Map([...f1.cas, ...fa.cas, ...fb.cas]), home);
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: false, refusal: "floor-fork-unsettled", heads: [ra.cid, rb.cid].sort() });
    expect(home.changes).toBe(0);
  });

  test("an unavailable envelope leaves the browser pin unmoved; a later explicit accept stages it whole", async () => {
    const c = await oneSeatCharter(7, 0), f = floor("missing-envelope"), r = await released(c, f);
    const bytes = f.cas.get(f.envelopeCid)!;
    f.cas.delete(f.envelopeCid);
    const home = homeOf(), { binding, local } = browserBinding(c, [r], f.cas, home);
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: false, refusal: "floor-bytes-absent", detail: expect.stringContaining(f.envelopeCid) });
    expect(home.changes).toBe(0); expect(local.size).toBe(0);
    f.cas.set(f.envelopeCid, bytes);
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: true, moved: true });
    expect(new Set(local.keys())).toEqual(new Set(f.cas.keys()));
  });

  test("an unsigned porch release refuses by name without writing OPFS or the daemon document", async () => {
    const c = await oneSeatCharter(8, 0), f = floor("unsigned"), r = await released(c, f);
    const home = homeOf();
    const { binding, local } = browserBinding(c, [{ ...r, seal: { ...r.seal, sig: "" } }], f.cas, home);
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: false, refusal: "floor-release-unsigned" });
    expect(home.changes).toBe(0); expect(local.size).toBe(0);
  });

  test("where the browser cannot run the door, it refuses by name and says why", async () => {
    const c = await oneSeatCharter(6, 0);
    const f1 = floor("one");
    const r1 = await released(c, f1);
    const unstood = browserBinding(c, [r1], f1.cas, null).binding;
    expect(await browserFloorStatus(unstood)).toMatchObject({ ok: false, refusal: "floor-state-unread", detail: expect.stringMatching(/found no daemon document/) });
    expect(await browserFloorAccept({ ...unstood, nexusPin: null })).toMatchObject({ ok: false, refusal: "floor-no-nexus" });
  });

  test("RED: a locked browser reads its accept and writes none: the accept refuses `floor-unavailable` naming `vessel-locked`, and nothing lands", async () => {
    const c = await oneSeatCharter(6, 0);
    const f1 = floor("one");
    const r1 = await released(c, f1);
    const home = homeOf();
    const { binding } = browserBinding(c, [r1], f1.cas, home, "vessel-locked");
    expect(await browserFloorStatus(binding)).toMatchObject({ ok: true, pinSource: "genesis", newest: r1.cid });
    expect(await browserFloorAccept(binding)).toMatchObject({ ok: false, refusal: "floor-unavailable", detail: expect.stringMatching(/vessel-locked/) });
    expect(home.changes).toBe(0);
  });
});
