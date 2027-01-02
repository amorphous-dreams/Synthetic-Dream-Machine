import { deriveRegisterBags, litFaceOwnBags } from "./register-bags.js";
import { personaScopedBagIds } from "./persona-scope.js";
import { type IdentityAnchors } from "./anchor-store.js";
import { type JoinedFaceAuth } from "./island-protocol.js";
import { hex } from "./crypto.js";

type FaceAnchor = JoinedFaceAuth["faceAnchor"];
type Chain = JoinedFaceAuth["personaKel"]["chain"];

/** The local reads required to build each unlocked sibling's independent gate input. */
export interface JoinedFaceAuthPorts {
  readonly ordinals: () => readonly number[];
  /** The seated face, which the manifest carries itself; null where nobody sits. */
  readonly mounted: number | null;
  readonly current: (ordinal: number) => boolean;
  readonly unlocked: (ordinal: number) => Promise<boolean>;
  readonly anchors: (ordinal: number) => Promise<IdentityAnchors | null>;
  readonly anchor: (group: string) => Promise<FaceAnchor | null>;
  /** The face's key log. `hearth` names the Nexus its signed edge binds: a face that joined from another Nexus keeps its log on that board. */
  readonly chain: (prefix: string, hearth: string) => Promise<Chain | null>;
  /** The document of the board that log rests on, for a door that reads it live; the mounted face's own board where unnamed. */
  readonly board?: (prefix: string, hearth: string) => Promise<string>;
  /** The public key of the atom this vessel keeps for the face, read off its custody record; null where it keeps none. */
  readonly atomKey: (group: string) => Promise<string | null>;
  readonly addressSecret: (group: string) => Promise<Uint8Array | null>;
  /** THE LIT SET: the face's relation, read off its own proved log (`faceRelationOf`); null where no proof names one. */
  readonly relation?: (group: string) => Promise<string | null>;
  /** A LIT SIBLING'S PROVEN PLANES (sibling-plane-mount): its intents and persona planes as its own signed log names them; null
   *  where no proof stands, and the sibling's door then stands none. The proof mounts nothing (`mountPlanes` does). */
  readonly planes?: (group: string) => Promise<{ readonly persona: string; readonly intents: string } | null>;
  /** Mount the proven pair for the face's lit life: called once, after the face's last standing check, with no await between,
   *  so a close that lands while the proof reads mounts nothing. */
  readonly mountPlanes?: (group: string, planes: { readonly persona: string; readonly intents: string }) => void;
  readonly log: (line: string) => void;
}

/**
 * The served faces the composition still owes a light: every face the lit set serves that is neither the daemon mount nor lit
 * beside it, in ordinal order. A face the pūlama lights after the composition stood joins the served set by the pūlama's
 * standing event; until it lights, the daemon island refuses its presenter (`no provider for face`). Where nobody sits, every
 * served face owes its light; a locked house serves none.
 */
export function unlitServedFaces(served: readonly number[], mount: number | null, lit: ReadonlySet<number>): number[] {
  return [...new Set(served)].filter((o) => o !== mount && !lit.has(o)).sort((a, b) => a - b);
}

/** A torn sibling cannot take the mounted face's boot down. A sibling receives the vessel ground and the bags it OWNS while lit
 *  (`litFaceOwnBags`: the daemon wiki's layers, its daemon canon by its relation, its catalog half, its selves record), so its own memory seals
 *  under its own hive; its planes need their own face proof, and the mounted slot's user wiki bags and the house canon belong to
 *  the mounted face. Each entry names its handle index and relation, so a face-named wave finds it. */
export async function joinedFaceAuth(ports: JoinedFaceAuthPorts): Promise<JoinedFaceAuth[]> {
  // EACH FACE READS ON ITS OWN: no face's custody-backed reads wait behind another's; the answer keeps ordinal order.
  const each = await Promise.all(ports.ordinals().map((ordinal) => ordinal === ports.mounted ? Promise.resolve(null) : oneJoinedFace(ports, ordinal)));
  return each.filter((face): face is JoinedFaceAuth => face !== null);
}

/** THE MOUNT LANDS AFTER THE LAST CHECK: the caller has just read the face current, and nothing awaits before this returns. */
function mountAfterLastCheck(ports: JoinedFaceAuthPorts, group: string, facePlanes: { readonly persona: string; readonly intents: string } | null): Record<string, never> {
  if (facePlanes) ports.mountPlanes?.(group, facePlanes);
  return {};
}

/** One sibling's gate input, or null where it stands shut, moved, or reads torn (the log names it). */
async function oneJoinedFace(ports: JoinedFaceAuthPorts, ordinal: number): Promise<JoinedFaceAuth | null> {
  {
    let secret: Uint8Array | null = null;
    try {
      if (!ports.current(ordinal)) return null;
      if (!await ports.unlocked(ordinal) || !ports.current(ordinal)) return null;
      const pins = await ports.anchors(ordinal);
      if (!ports.current(ordinal)) return null;
      if (!pins?.personaGroupId || !pins.signerDid || !pins.personaKelPrefix || !pins.deviceEdge) throw new Error("identity anchors missing");
      const group = pins.personaGroupId;
      const anchor = await ports.anchor(group);
      if (!ports.current(ordinal)) return null;
      const chain = await ports.chain(pins.personaKelPrefix, pins.deviceEdge.hearthTrueName);
      if (!ports.current(ordinal)) return null;
      const board = await ports.board?.(pins.personaKelPrefix, pins.deviceEdge.hearthTrueName);
      if (!ports.current(ordinal)) return null;
      const key = await ports.atomKey(group);
      if (!ports.current(ordinal)) return null;
      if (!anchor) throw new Error("no sealed anchor rests here for it");
      if (!chain?.length) throw new Error("no board this vessel holds carries its key log");
      if (!key) throw new Error("this vessel keeps no atom for it");
      if (key !== pins.deviceEdge.deviceVerifyingKey) throw new Error("atom differs from device edge");
      secret = await ports.addressSecret(group);
      if (!ports.current(ordinal)) return null;
      const relation = (await ports.relation?.(group)) ?? null;
      if (!ports.current(ordinal)) return null;
      const facePlanes = (await ports.planes?.(group)) ?? null;
      if (!ports.current(ordinal)) return null;
      return { atom: { key }, personaGroupId: group, faceAnchor: anchor, handleIndex: ordinal,
        ...(relation ? { faceRelation: relation } : {}), ...(facePlanes ? { facePlanes } : {}),
        personaKel: { prefix: pins.personaKelPrefix, chain, ...(board ? { board } : {}) }, deviceEdge: pins.deviceEdge, signerDid: pins.signerDid,
        ...(pins.meshCabalDocIdHex ? { meshCabalDocIdHex: pins.meshCabalDocIdHex } : {}),
        ...(secret ? { faceAddressSecret: hex(secret) } : {}),
        ...mountAfterLastCheck(ports, group, facePlanes), registerBags: deriveRegisterBags({ fleets: [], wikiBags: [...litFaceOwnBags(relation, group),
          // ITS PROVEN PLANES SEAL UNDER ITS OWN HIVE for its lit life: the intents and persona planes alone, and only where proved.
          ...(facePlanes ? [personaScopedBagIds(group).persona, personaScopedBagIds(group).intents] : [])] }) };
    } catch (e) {
      ports.log(`joined face h${ordinal} skipped: ${e instanceof Error ? e.message : String(e)}`);
    } finally { secret?.fill(0); }
  }
  return null;
}

