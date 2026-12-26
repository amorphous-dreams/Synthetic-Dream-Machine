/**
 * two-hats-one-socket — two lit hats of one vessel answer on ONE sync gate.
 *
 * The rig stands the real parts: one `vesselGate` for one Nexus, and the grant ring and device books over each hat's own
 * readers. A device of each hat dials that one gate.
 *
 *   T1  readers that span both hats: each hat's device sorts same-operator under its own hat
 *   T2  RED twin: readers that name the worn hat alone sort the other hat's device as a contracted peer
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import { describe, expect, test } from "vitest";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import { dial, presenter, world, type Presenter, type World } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceDeviceBook } from "../src/face-device-book.js";
import type { FaceJoinRecord } from "../src/fleet-join-custody.js";
import { gateGrantRing } from "../src/gate-rings.js";
import { gateShadowRing } from "../src/gate-shadow-ring.js";
import type { CarriedNexusReading } from "../src/nexus-carriage.js";
import { vesselGate } from "../src/vessel-gates.js";

const GROUP_A = "0x" + "aa".repeat(32), GROUP_B = "0x" + "bb".repeat(32);
const ATOM_A = "a0".repeat(32), ATOM_B = "b0".repeat(32);

interface Hat { readonly group: string; readonly atom: string; readonly device: Presenter }

/** What one hat holds of its own face: its record, and the scope its held root signs for. */
const recordOf = (hat: Hat): FaceJoinRecord => ({ personaGroup: hat.group, rootKey: "ee".repeat(32), certificates: [hat.device.certificate], grants: [], issued: [] });
const holdingOf = (hat: Hat) => ({ personaGroup: hat.group, rootKey: "ee".repeat(32), scopes: [hat.device.scope] });

/** One vessel wearing A: one gate, whose readers answer for `answering`. */
async function standVessel(answeringOf: (a: Hat, b: Hat) => readonly Hat[]) {
  const w = await world();
  const a: Hat = { group: GROUP_A, atom: ATOM_A, device: await presenter(w, "hat a") };
  const b: Hat = { group: GROUP_B, atom: ATOM_B, device: await presenter(w, "hat b") };
  const answering = answeringOf(a, b);
  // One book a hat: a book maps every certificate it reads to ONE own key, and each hat's device key differs.
  const books = await Promise.all(answering.map(async (hat) => {
    const book = faceDeviceBook({ records: async () => [recordOf(hat)], ownVesselKey: async () => hat.atom });
    await book.refresh();
    return book;
  }));
  const seated: GateSession[] = [];
  const gate = vesselGate({
    readings: async () => [{ ...w.held!, aid: w.nexus, via: "consent", island: `island-${w.nexus}`, sealLineage: [], posture: "private" } as unknown as CarriedNexusReading],
    posture: () => "private",
    shadows: gateShadowRing({
      ring: { fold: () => ({ fleets: [], realms: [] }), deviceAside: () => false },
      deviceOf: (p) => books.map((book) => book.deviceOf(p)).find((r) => "device" in r) ?? { unreadable: "face-device-unbound" },
    }),
    grants: gateGrantRing({ joinRecords: () => answering.map(recordOf), rootHoldings: () => answering.map(holdingOf) }),
    withdrawals: w.withdrawals,
    audience: "lar:///ha.ka.ba/bags/daemon",
    onRefuse: () => {}, onShut: () => {},
  }, { bundle: w.bundle, nexus: w.nexus, sessions: { attach: (_socket, session) => ({ open() { seated.push(session); }, abandon() {} }) } });
  const mine = { ...w, gate } as World;

  /** Dial the one gate; answer the class and group it sorted. */
  const enter = async (who: Presenter) => {
    expect((await dial(mine, who)).gate.outcome).toBe("attached");
    const session = seated.at(-1)!;
    return { class: session.class, group: session.face?.personaGroup ?? null };
  };
  return { a, b, enter };
}

describe("two lit hats on one gate", () => {
  test("T1: readers that span both hats sort each hat's device same-operator under its own hat", async () => {
    const v = await standVessel((a, b) => [a, b]);
    expect(await v.enter(v.a.device)).toEqual({ class: "same-operator", group: GROUP_A });
    expect(await v.enter(v.b.device)).toEqual({ class: "same-operator", group: GROUP_B });
  });

  test("T2: readers that name the worn hat alone sort the other hat's device as a contracted peer", async () => {
    const v = await standVessel((a) => [a]);
    expect((await v.enter(v.a.device)).class).toBe("same-operator");
    expect(await v.enter(v.b.device)).toEqual({ class: "contracted", group: null });
  });
});
