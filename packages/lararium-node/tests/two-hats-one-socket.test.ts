/**
 * two-hats-one-socket — can two lit hats of one vessel answer on ONE sync gate and ONE listening adapter?
 *
 * The rig stands the real parts: one `vesselGate` for one Nexus, the grant ring and the device books over each hat's
 * own readers, `gateSyncServer`, and one adapter seated by `seatGateLeg`. A device of each hat and a contracted peer
 * dial that one gate; every session the gate seats then joins the one adapter.
 *
 *   T1  readers that span both hats: each hat's device sorts same-operator and reads its own hat's alias
 *   T2  RED twin: readers that name the worn hat alone sort the other hat's device as a contracted peer of the worn one
 *   T3  a contracted peer names no hat of this vessel, so it reads the worn hat's alias whichever hat it meant
 *
 * Canon: lar:///ha.ka.ba/lares/docs/pono/residency-follows-the-contract#/faces-sit-flat
 */
import { afterEach, describe, expect, test } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { cbor } from "@automerge/automerge-repo/slim";
import type { GateSession } from "@lararium/mesh/face-gate-door";
import type { GateSessionChannel } from "@lararium/mesh/gate-session-channel";
import type { SealedMessage } from "@lararium/mesh/sealed-carriage";
import { wireIdentityOf } from "@lararium/mesh/wire-identity-door";
import { dial, presenter, world, type Presenter, type World } from "../../lararium-mesh/tests/face-gate-fixture.js";
import { faceDeviceBook } from "../src/face-device-book.js";
import type { FaceJoinRecord } from "../src/fleet-join-custody.js";
import { gateGrantRing } from "../src/gate-rings.js";
import { gateShadowRing } from "../src/gate-shadow-ring.js";
import { gateSyncServer } from "../src/gate-sync-server.js";
import type { CarriedNexusReading } from "../src/nexus-carriage.js";
import { ListeningWSServerAdapter } from "../src/open-node-vessel.js";
import { vesselGate } from "../src/vessel-gates.js";
import { gateLegs, gateSessionSettles, seatGateLeg } from "../src/wire-legs.js";

class MemoryStore implements StorageAdapterInterface {
  readonly #records = new Map<string, { key: StorageKey; data: Uint8Array }>();
  async load(key: StorageKey) { return this.#records.get(key.join("\u0000"))?.data; }
  async save(key: StorageKey, data: Uint8Array) { this.#records.set(key.join("\u0000"), { key: [...key], data }); }
  async remove(key: StorageKey) { this.#records.delete(key.join("\u0000")); }
  async loadRange(prefix: StorageKey): Promise<Chunk[]> { return [...this.#records.values()].filter((r) => prefix.every((p, i) => r.key[i] === p)); }
  async removeRange(prefix: StorageKey) { for (const [name, r] of [...this.#records]) if (prefix.every((p, i) => r.key[i] === p)) this.#records.delete(name); }
}

const GROUP_A = "0x" + "aa".repeat(32), GROUP_B = "0x" + "bb".repeat(32);
const ATOM_A = "a0".repeat(32), ATOM_B = "b0".repeat(32);

interface Hat { readonly group: string; readonly atom: string; readonly device: Presenter }

/** What one hat holds of its own face: its record, and the scope its held root signs for. */
const recordOf = (hat: Hat): FaceJoinRecord => ({ personaGroup: hat.group, rootKey: "ee".repeat(32), certificates: [hat.device.certificate], grants: [], issued: [] });
const holdingOf = (hat: Hat) => ({ personaGroup: hat.group, rootKey: "ee".repeat(32), scopes: [hat.device.scope] });

const downs: Array<() => Promise<void>> = [];
afterEach(async () => { for (const down of downs.splice(0).reverse()) await down(); });

/** One vessel wearing A: one gate, one adapter, whose readers answer for `answering`. */
async function standVessel(answeringOf: (a: Hat, b: Hat) => readonly Hat[]) {
  const w = await world();
  const a: Hat = { group: GROUP_A, atom: ATOM_A, device: await presenter(w, "hat a") };
  const b: Hat = { group: GROUP_B, atom: ATOM_B, device: await presenter(w, "hat b") };
  const peer = await presenter(w, "contracted peer");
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

  const wire = wireIdentityOf({ store: new MemoryStore(), face: null }), sessionLegs = gateLegs(() => GROUP_A);
  let connected!: () => void;
  const ready = new Promise<void>((r) => { connected = r; });
  const gateSync = gateSyncServer({ adapterConnected: ready, settle: gateSessionSettles(wire, sessionLegs) });
  const network = seatGateLeg(wire, new ListeningWSServerAdapter(gateSync.wss as never), gateSync, sessionLegs);
  void network.connected.then(connected);
  const repo = new Repo({ storage: wire.storage, peerId: wire.peerId, network: [network] });
  downs.push(async () => { gateSync.close(); await repo.shutdown(); });
  await network.connected;

  /** Dial the one gate, then join the one adapter; answer the class the gate sorted and the peer id the adapter spoke. */
  const enter = async (who: Presenter, peerId: string) => {
    const outcome = (await dial(mine, who)).gate;
    expect(outcome.outcome).toBe("attached");
    const session = seated.at(-1)!;
    const spoke = new Promise<string>((resolve) => {
      const inbox: SealedMessage[] = [{ kind: "sync", bytes: cbor.encode({ type: "join", senderId: peerId, peerMetadata: {}, supportedProtocolVersions: ["1"] }) } as unknown as SealedMessage];
      let end: ((m: null) => void) | null = null, state = "open";
      gateSync.onOpen({
        get state() { return state; }, closedBy: null,
        send(_kind: string, bytes: Uint8Array) { const word = cbor.decode(bytes) as { type: string; senderId: string }; if (word.type === "peer") resolve(word.senderId); },
        recv: () => inbox.length > 0 ? Promise.resolve(inbox.shift()!) : new Promise<null>((r) => { end = r; }),
        close() { state = "closed"; end?.(null); },
      } as unknown as GateSessionChannel, session);
    });
    return { class: session.class, group: session.face?.personaGroup ?? null, peerId: await spoke };
  };
  const aliasOf = async (group: string): Promise<string> => (await wire.alias({ face: group, nexus: w.nexus })).peerId;
  return { a, b, peer, enter, aliasOf };
}

describe("two lit hats on one gate and one listening adapter", () => {
  test("T1: readers that span both hats sort each hat's device same-operator, each under its own alias", async () => {
    const v = await standVessel((a, b) => [a, b]);
    const a = await v.enter(v.a.device, "device-of-a"), b = await v.enter(v.b.device, "device-of-b");
    expect(a).toEqual({ class: "same-operator", group: GROUP_A, peerId: await v.aliasOf(GROUP_A) });
    expect(b).toEqual({ class: "same-operator", group: GROUP_B, peerId: await v.aliasOf(GROUP_B) });
    expect(a.peerId).not.toBe(b.peerId);
  });

  test("T2: readers that name the worn hat alone sort the other hat's device as a contracted peer of the worn one", async () => {
    const v = await standVessel((a) => [a]);
    expect((await v.enter(v.a.device, "device-of-a")).class).toBe("same-operator");
    expect(await v.enter(v.b.device, "device-of-b")).toEqual({ class: "contracted", group: null, peerId: await v.aliasOf(GROUP_A) });
  });

  test("T3: a contracted peer names no hat here, so it reads the worn hat's alias", async () => {
    const v = await standVessel((a, b) => [a, b]);
    expect(await v.enter(v.peer, "contracted-peer")).toEqual({ class: "contracted", group: null, peerId: await v.aliasOf(GROUP_A) });
  });
});
