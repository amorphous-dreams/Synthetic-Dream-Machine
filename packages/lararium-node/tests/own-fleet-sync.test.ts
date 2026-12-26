/**
 * own-fleet-sync — one face's two devices meet at the real gate as one operator, and nobody else does.
 *
 * The gate stands as a vessel composes it: `vesselGate` over the real sorter, the grant ring over the face's record and the
 * root it holds, and the shadow ring over the D4 device book. The book reads the issued book the fleet-join answer noted
 * under sealed custody (`noteIssuedFaceKeys`). What crosses a seated link rides `gate-sync-hives`.
 *
 *   · THE JOINEE, a second device of the founder's face, sorts same-operator under that face;
 *   · RED: a third presenter, contracted under its own admit, sorts contracted;
 *   · RED: the joinee's device set aside from the fleet sorts contracted / CONTROL: raised again, same-operator;
 *   · RED: a joinee the issued book never noted reads fleet-aside and sorts contracted.
 */
import { afterEach, describe, expect, test } from "vitest";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import { AUDIENCE, GROUP, dial, presenter, sibling, world, type Presenter, type World } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceDeviceBook } from "../src/face-device-book.js";
import { noteIssuedFaceKeys, readFaceJoinRecord } from "../src/fleet-join-custody.js";
import { gateGrantRing } from "../src/gate-rings.js";
import { gateShadowRing } from "../src/gate-shadow-ring.js";
import type { CarriedNexusReading } from "../src/nexus-carriage.js";
import { vesselGate } from "../src/vessel-gates.js";
import { seatScratchCustody, type SeatedScratchCustody } from "./custody-seat-fixture.js";

const FOUNDER_DEVICE = "f0".repeat(32);
const JOINEE_DEVICE = "10".repeat(32);
const ROOT_KEY = "ee".repeat(32);

let custody: SeatedScratchCustody | null = null;
afterEach(async () => { await custody?.drop(); custody = null; });

/** The founder's gate, the joinee noted in its issued book (when `noted`). */
async function standGate(opts: { noted?: boolean } = {}) {
  const w = await world();
  const p = await presenter(w, "the founder's face");
  const joinee = await sibling(p, "the joinee device");
  custody = await seatScratchCustody("own-fleet-sync");
  if (opts.noted !== false) await noteIssuedFaceKeys({ personaGroup: GROUP, rootKey: ROOT_KEY, device: JOINEE_DEVICE, certificates: [joinee.certificate] });
  const asideDevices = new Set<string>();
  const book = faceDeviceBook({
    records: async () => { const r = await readFaceJoinRecord(GROUP); return r ? [r] : []; },
    ownVesselKey: async () => FOUNDER_DEVICE,
  });
  await book.refresh();
  const seated: GateSession[] = [];
  const gate = vesselGate({
    readings: async () => [{ ...w.held!, aid: w.nexus, via: "consent", island: `island-${w.nexus}`, sealLineage: [], posture: "private" } as CarriedNexusReading],
    posture: () => "private",
    shadows: gateShadowRing({ ring: { fold: () => ({ fleets: [], realms: [] }), deviceAside: (d) => asideDevices.has(d) }, deviceOf: (x) => book.deviceOf(x) }),
    grants: gateGrantRing({ joinRecords: async () => [], rootHoldings: () => [{ personaGroup: GROUP, rootKey: ROOT_KEY, scopes: [p.scope] }] }),
    withdrawals: w.withdrawals, audience: AUDIENCE,
  }, { bundle: w.bundle, nexus: w.nexus, sessions: { attach: (_socket, session) => ({ open() { seated.push(session); }, abandon() {} }) } });
  const enter = async (who: Presenter) => {
    expect((await dial({ ...w, gate } as World, who)).gate.outcome).toBe("attached");
    const session = seated.at(-1)!;
    return { class: session.class, group: session.face?.personaGroup ?? null };
  };
  return { w, joinee, asideDevices, enter };
}

describe("one face's two devices meet at the real gate", () => {
  test("the joinee sorts same-operator; RED: a contracted third does not", async () => {
    const h = await standGate();
    expect(await h.enter(h.joinee)).toEqual({ class: "same-operator", group: GROUP });
    expect(await h.enter(await presenter(h.w, "another human's face"))).toEqual({ class: "contracted", group: null });
  });

  test("RED: the joinee's device set aside sorts contracted; CONTROL: raised, same-operator", async () => {
    const h = await standGate();
    h.asideDevices.add(JOINEE_DEVICE);
    expect((await h.enter(h.joinee)).class).toBe("contracted");
    h.asideDevices.delete(JOINEE_DEVICE);
    expect((await h.enter(h.joinee)).class).toBe("same-operator");
  });

  test("RED: a joinee the issued book never noted sorts contracted", async () => {
    const h = await standGate({ noted: false });
    expect((await h.enter(h.joinee)).class).toBe("contracted");
  });
});
