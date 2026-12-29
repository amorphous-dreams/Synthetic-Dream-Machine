/**
 * face-join-effect — A SEATED HEARTH SEATS A DEVICE THAT ASKS TO JOIN ITS FACE.
 *
 * The effect the worn face's intent door pays for `face-join`. It reads the face's hive, its PersonaGroup plane, the lease and the dyad
 * reading, and lands the grant as a record on that plane. It reads no wiki engine, so whoever stands the door runs it.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-join-effect
 */
import type { makeCatalogAccessor } from "@lararium/tw5";
import type { Repo } from "@lararium/mesh/automerge-repo";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import type { IslandMsg_Manifest } from "@lararium/mesh/island-protocol";
import { personaBagIdFor } from "@lararium/mesh/persona-scope";
import { bareId as bareKey } from "./bare-id.js";
import { requireDyadReader, type DyadReader } from "./dyad-reader.js";
import type { FaceBindings } from "./face-bindings.js";
import { homeStoreOf } from "./home-store.js";
import type { LeaseFrontier } from "./lease-frontier.js";
import type { FaceHand } from "./face-hand.js";
import type { FaceJoinSummons } from "./face-join.js";
import { runFaceJoinOperation } from "./face-join-operation.js";

export interface FaceJoinPorts {
  readonly repo: Repo;
  readonly auth: NonNullable<IslandMsg_Manifest["daemonAuth"]>;
  readonly catalog: ReturnType<typeof makeCatalogAccessor> | null;
  readonly doorOf: FaceBindings["doorOf"];
  /** The worn face's signing hand. */
  readonly hand: () => FaceHand;
  readonly lease: () => Promise<LeaseFrontier>;
  readonly dyadReading: DyadReader | undefined;
}

export type FaceJoinEffect = (args: Record<string, unknown>, at: { readonly intentId: string; readonly pinnedAtom: string }) => Promise<Record<string, unknown>>;

export function faceJoinEffect(ports: FaceJoinPorts): FaceJoinEffect {
  const { auth } = ports, group = auth.personaGroupId!;
  return async (args, at) => {
    const ownEdge = auth.deviceEdge;
    if (!ownEdge) {
      throw new Error(
        "face-join: this vessel carries no device edge of its own, so it can name no root to " +
        "verify a joinee against — stop the vessel and lift the place with `lares found hearth=true name='<label>'`.",
      );
    }
    const summons = args["summons"] as FaceJoinSummons | undefined;
    if (!summons || typeof summons !== "object") {
      throw new Error("face-join: no summons in args — carry {contactCard, deviceEdge}.");
    }
    const operationStore = ports.catalog ? await homeStoreOf(ports.catalog, personaBagIdFor(group)) : null;
    if (!operationStore) throw new Error("face-join: the face's PersonaGroup plane is unresolved");
    // A HEARTH NEVER SEATS ITSELF.
    //
    // A summons rides the daemon doc, and the daemon doc fleet-syncs across the operator's own devices — so every
    // seated vessel sees it, and every one of them runs this verb over the SAME PersonaGroup under the
    // SAME root. The joinee's own island would pass its own gate (the edge it presents was signed by the
    // root its boot pins) and seat itself, while the hearth seats it too: two writers, one group, one
    // seat, racing to re-key. The joinee is exactly the vessel that must not answer, and it knows itself
    // by the key it just presented.
    if (summons.deviceEdge?.deviceVerifyingKey?.toLowerCase() === ownEdge.deviceVerifyingKey.toLowerCase()) {
      return {
        verb: "face-join", admitted: false, self: true,
        reason: "this vessel IS the joinee — a summons is answered by the hearth that holds the face, never by the device asking to join it.",
      };
    }
    // The lease read, off this vessel's own state: every slot under this group's prefix, folded
    // by max — the SAME read every admission door shares. An unavailable frontier seats nobody.
    const lease = await ports.lease();
    if (lease.kind === "unavailable") {
      throw new Error(`face-join: current lease frontier unavailable (${lease.why}) — no seat moves`);
    }
  
    // THE WORN FACE'S OWN HIVE INVITES: it meets the joinee's card, seats it with `edit` in the circle, and hands over
    // what the joinee may hold. It ends nobody's seat; a face not lit has no door, and the ask refuses by that name.
    const hive = await ports.doorOf(ports.hand().key);
    const joinProvider = {
      receiveContactCard: async (bytes: Uint8Array) => ({ id: await hive.meet(bytes) }),
      verifyGroupMembership:    async (a: string, g: string) => ({ ok: (await hive.seats(g)).has(bareKey(a)) }),
      addGroupMember:           (a: string, g: string) => hive.seat(g, bareKey(a), "edit"),
      eventsForPeer:            (peer: string) => hive.eventsFor(bareKey(peer)),
      contactCard:              () => hive.card(),
    };
    // THE DYAD'S READING, asked of the vessel once for the device this summons names: the gate reads it
    // twice (before and after the card binds) and must read one answer.
    const joineeKey = typeof summons.deviceEdge?.deviceVerifyingKey === "string" ? summons.deviceEdge.deviceVerifyingKey : "";
    const joineeDyad = await requireDyadReader(ports.dyadReading, "the join gate")(ownEdge.personaRootDid, joineeKey);
    // THE FOUNDER'S OWN STANDING, read apart from the joinee's: the grant this hearth signs carries its authority.
    const founderDyad = await requireDyadReader(ports.dyadReading, "the grant founder")(ownEdge.personaRootDid, ownEdge.deviceVerifyingKey);
    if (!auth.personaKel) throw new Error("face-join: founder persona-KEL proof unavailable — no seat moves");
    const founderKel = auth.personaKel;
    if (!ports.catalog) throw new Error("face-join: the face's PersonaGroup plane is unresolved");
    // The plane rests as a private-synced home: the grant, its own writer, takes the home road (`homeOf`).
    const planeHandle = ports.catalog.homeOf ? await ports.catalog.homeOf(personaBagIdFor(group)) : await ports.catalog.find(personaBagIdFor(group));
    if (!planeHandle) throw new Error("face-join: the face's PersonaGroup plane is unresolved");
    // THE LATER GRANT LANDS AS A RECORD on the PersonaGroup plane — the doc the joinee already syncs by
    // membership — signed under this face's atom and carrying its root-signed edge, so the joinee's own kit
    // verifies it offline against the root it pinned and takes the seat by its own act. The outcome names the
    // record (`recordTitle`, `recordCid`, the plane's heads after the write) and never carries it: a caller that
    // must know what the join granted reads the record off the plane once its history holds those heads.
    return runFaceJoinOperation({
      provider: joinProvider, summons,
      ctx: {
        personaRootDid:         ownEdge.personaRootDid,
        hearthTrueName:         ownEdge.hearthTrueName,
        personaGroupId:         group,
        leaseEpoch:             lease.n,
        dyad:                   () => joineeDyad,
      },
      founderEdge: ownEdge, signGrant: ports.hand().sign, operationSeal: ports.hand().operationSeal,
      founderProof: { personaKel: founderKel, dyad: (key) => key.toLowerCase() === ownEdge.deviceVerifyingKey.toLowerCase() ? founderDyad : "unknown" },
      operationStore,
      grantPlane: { store: new AutomergeDocStore(planeHandle, personaBagIdFor(group)), heads: () => planeHandle.heads() },
      fence: { intentId: at.intentId, pinnedAtom: at.pinnedAtom, ownAtom: ports.hand().key },
    });
  };
}
