/**
 * same-operator-refold — a same-operator session ANSWERS TO THE REFOLD: a device set aside after its seat, or an admit
 * revoked after its seat, ends the session it stood (house ruling "A device set aside"; kapae#/reach).
 *
 * The hearth stands one gate from `vesselGate` over the real sorter, the grant ring and the shadow ring over the D4 device
 * book, on a live socket (`gated-node-rig`). The refold re-reads each same-operator seat (`sameOperatorStands`) and drops
 * the ones that no longer stand, as the vessel's refold does. The device dials again by itself, and the gate sorts that
 * call anew.
 *
 * Proven, each with its control:
 *   · RED: the joinee's device set aside AFTER its seat loses the session at the refold, and its next one sorts contracted
 *     / CONTROL: for a refold that reads nothing new, the session stands;
 *   · RED: the face's admit revoked AFTER the seat closes the session at the next refold, and no next one opens
 *     / CONTROL: the same refold before the revoke keeps it;
 *   · RED: a device seated contracted while its face's records still opened calls again once they read, and sorts same-operator
 *     / CONTROL: while they read nothing new, its contracted seat stands;
 *   · the device the refold reads is the device edge the face-scoped key was certified to, never the face key.
 */
import { afterEach, describe, expect, test } from "vitest";
import { hearthPinIndex } from "@lararium/mesh/admit-gate-pin";
import { carriageEntryActCid } from "@lararium/mesh/carriage-registry";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import { AUDIENCE, GROUP, presenter, sibling, world, type World } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { dialGate, heardBackend } from "./gate-dial-fixture.js";
import { standGatedNode } from "./gated-node-rig.js";
import { faceDeviceBook } from "../src/face-device-book.js";
import { noteIssuedFaceKeys, readFaceJoinRecord } from "../src/fleet-join-custody.js";
import { gateGrantRing } from "../src/gate-rings.js";
import { gateShadowRing } from "../src/gate-shadow-ring.js";
import type { CarriedNexusReading } from "../src/nexus-carriage.js";
import { nodeDialSocket } from "../src/node-dial-socket.js";
import { risesToSameOperator, seatedDeviceKey, sameOperatorStands } from "../src/socket-sorter.js";
import { vesselAdmitReader, vesselGate, type VesselGateDeps } from "../src/vessel-gates.js";
import { wireKey } from "@lararium/mesh/proven-wire";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const FOUNDER_DEVICE = "f0".repeat(32);
const JOINEE_DEVICE = "10".repeat(32);
const ROOT_KEY = "ee".repeat(32);

const downs: Array<() => unknown> = [];
let custody: SeatedScratchCustody | null = null;
afterEach(async () => {
  for (const down of downs.splice(0).reverse()) await down();
  await custody?.drop();
  custody = null;
});

/** The founder's hearth with the joinee noted, and the joinee's device linked to it. */
async function linkedJoinee() {
  let w!: World;
  const asideDevices = new Set<string>();
  custody = await seatScratchCustody("same-operator-refold");
  const book = faceDeviceBook({
    records: async () => { const r = await readFaceJoinRecord(GROUP); return r ? [{ record: r, own: FOUNDER_DEVICE }] : []; },
  });
  let deps!: VesselGateDeps;
  let p!: Awaited<ReturnType<typeof presenter>>, joinee!: Awaited<ReturnType<typeof sibling>>;
  const node = await standGatedNode(async (sessions) => {
    w = await world();
    p = await presenter(w, "the founder's face");
    joinee = await sibling(p, "the joinee device");
    await noteIssuedFaceKeys({ personaGroup: GROUP, rootKey: ROOT_KEY, device: JOINEE_DEVICE, certificates: [joinee.certificate] });
    await book.refresh();
    // The held root reads fresh at every ask, so a revoke a suite lands on `w.held` reaches the next read.
    deps = {
      readings: async () => [{ ...w.held!, aid: w.nexus, via: "consent", island: `island-${w.nexus}`, sealLineage: [], posture: "private" } as CarriedNexusReading],
      posture: () => "private",
      shadows: gateShadowRing({ ring: { fold: () => ({ fleets: [], realms: [] }), deviceAside: (d) => asideDevices.has(d) }, deviceOf: (x) => book.deviceOf(x) }),
      grants: gateGrantRing({ joinRecords: async () => [], rootHoldings: () => [{ personaGroup: GROUP, rootKey: ROOT_KEY, scopes: [p.scope] }] }),
      withdrawals: w.withdrawals, audience: AUDIENCE,
    };
    return { gate: vesselGate(deps, { bundle: w.bundle, nexus: w.nexus, sessions }), pin: w.pin };
  });
  downs.push(() => node.close());
  const pins = hearthPinIndex();
  pins.put("hearth-one", w.pin);
  const dial = dialGate({
    url: node.url, pins, hearth: "hearth-one", nexus: w.pin.nexus, audience: AUDIENCE,
    presentation: { certificate: joinee.certificate, signer: joinee.signer, arm: joinee.arm, history: joinee.history },
    dialSocket: () => nodeDialSocket(node.url), key: wireKey(new Uint8Array(32).fill(62)), backend: heardBackend(), onLog: () => {},
    pause: () => new Promise(() => {}),
  });
  downs.push(() => dial.disconnect());
  dial.connect();
  await expect.poll(() => node.backend.links.length).toBe(1);
  const live = () => node.registry.live().map((s) => s.session);
  /** The refold's same-operator sweep: drops each session whose seat no longer fits, either way; answers how many. */
  const refold = async (): Promise<number> => {
    const gone = new Set<GateSession>();
    for (const session of live()) {
      const now = { deviceOf: (x: Parameters<typeof book.deviceOfSeat>[0]) => book.deviceOfSeat(x), deviceAside: (d: string) => asideDevices.has(d), admits: (nexus: string) => vesselAdmitReader(deps, nexus), grants: deps.grants };
      if (!(await sameOperatorStands(session, now)) || await risesToSameOperator(session, now)) gone.add(session);
    }
    return node.registry.drop((s) => gone.has(s));
  };
  const session = live()[0]!;
  expect(session.class).toBe("same-operator");
  return { w, p, node, dial, asideDevices, session, live, refold };
}

describe("a same-operator session answers to the refold", () => {
  test("RED: the joinee's device set aside AFTER its seat loses the session; CONTROL: before, it stands", async () => {
    const h = await linkedJoinee();
    expect(await h.refold()).toBe(0);                                                    // CONTROL
    h.asideDevices.add(JOINEE_DEVICE);
    expect(await h.refold()).toBe(1);                                                    // RED
    expect(h.live()).not.toContain(h.session);
    await expect.poll(() => h.live().map((s) => s.class)).toEqual(["contracted"]);
    // The device the verdict read is the device edge the face-scoped key was certified to, never the face key.
    expect(seatedDeviceKey(h.session, () => ({ device: JOINEE_DEVICE }))).toBe(JOINEE_DEVICE);
  });

  test("RED: a seat drawn before the face's records read rises to same-operator once they do; CONTROL: until then it stands contracted", async () => {
    const h = await linkedJoinee();
    h.asideDevices.add(JOINEE_DEVICE);                                                   // the ring answers aside for a device no fold names yet
    await h.refold();
    await expect.poll(() => h.live().map((s) => s.class)).toEqual(["contracted"]);
    await expect.poll(() => h.dial.state.state).toBe("connected");                       // the caller heard its seat: a fall now calls at once
    expect(await h.refold()).toBe(0);                                                    // CONTROL
    h.asideDevices.delete(JOINEE_DEVICE);
    expect(await h.refold()).toBe(1);                                                    // RED
    await expect.poll(() => h.live().map((s) => s.class)).toEqual(["same-operator"]);
    expect(await h.refold()).toBe(0);                                                    // it rises once, and rests
  });

  test("RED: the face's admit revoked AFTER the seat closes the session at the next refold; CONTROL: before the revoke it stands", async () => {
    const h = await linkedJoinee();
    expect(await h.refold()).toBe(0);                                                    // CONTROL
    const revoke = await h.w.revokeFor(h.p.chain.face, [carriageEntryActCid(h.p.admit)]);
    h.w.held = { ...h.w.held!, denyBoard: [revoke] };
    expect(await h.refold()).toBe(1);                                                    // RED
    // The device calls again by itself; the gate holds its silence open, so that call waits and seats nothing.
    await expect.poll(() => h.dial.state.state).toBe("connecting");
    expect(h.live()).toEqual([]);
  });
});
