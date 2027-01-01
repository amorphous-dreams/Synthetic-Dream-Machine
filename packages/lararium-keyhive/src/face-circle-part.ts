/**
 * face-circle-part — what a worn face's backup takes of its circle: enough for a new device to rejoin beside the card, alone.
 *
 * Every part reads off this device as it stands: the closed circle key as the card's last act left it, the public events that key missed
 * off the face's own hive, the signed acts off its persona plane and the acts this device still carries for it, and the fleet's
 * signed frontier off the fleet's board. Nothing here opens the circle key, and no peer gets asked.
 *
 * One order for both shores. What a vessel keeps in its own way, files on node and the keystore in a browser, comes in by `FaceCircleShore`.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/face-circle-part
 */
import type { IdentityAnchors } from "@lararium/mesh/anchor-store";
import type { Repo } from "@lararium/mesh/automerge-repo";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { faceRecordsOf, readFace } from "@lararium/mesh/face-reading";
import { findOrThrow } from "@lararium/mesh/find-or-throw";
import { stoodDocumentBytes } from "@lararium/mesh/stood-document";
import { bytesToBase64 } from "@lararium/mesh/keeper-wire";
import { fleetEdgeBoardDocUrl, materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import type { FaceBundleCircle } from "@lararium/mesh/face-bundle";
import { fleetFrontierCarriage } from "@lararium/mesh/fleet-frontier";
import { peopleInLayer } from "./face-book.js";
import { sayMissedAbroad, standSeatAbroad } from "./face-abroad-seats.js";
import { NexusSeatWaits } from "./nexus-home.js";
import { homesOf } from "./repo-homes.js";
import { wikiLayers } from "@lararium/mesh/layer-address";
import type { FaceAnchor } from "@lararium/mesh/face-anchor";
import type { PersonaKelEvent } from "@lararium/mesh/persona-kel";
import { DAEMON_WIKI_SLUG } from "@lararium/mesh/wiki-recipe";
import type { FaceWays } from "./face-ways.js";
import { closedCirclesOf, faceDevicesRecord } from "@lararium/mesh/face-devices-record";

/** A face's circle for its backup, and how many people the names book in it names: null where that book has not reached this device. */
export interface FaceCircleRead { readonly circle: FaceBundleCircle; readonly people: number | null }

/** What one vessel keeps of the face, each part read the way that vessel keeps it. A null names a part it lacks. */
export interface FaceCircleShore {
  /** The face's own anchors on this vessel. */
  readonly anchors: IdentityAnchors | null;
  /** The sealed anchor this vessel took the face under. */
  accepted(group: string): Promise<FaceAnchor | null>;
  /** The address of the face's persona plane. */
  personaUrl(group: string): Promise<string | null>;
  /** The signed acts this vessel still carries for the face, in its sealed home. */
  carried(): Promise<LarDoc | null>;
  /** The face's key history, root first. */
  chain(prefix: string): Promise<readonly PersonaKelEvent[]>;
  /** The face's private name, a fresh copy on each call: whoever derives from it wipes what it got. */
  privateName(group: string): Promise<Uint8Array | null>;
  /** The face's ways to other people's Nexuses. */
  ways(group: string, device: string): Promise<FaceWays>;
}

/** The circle of the worn face, or the name of the part this device lacks. `wornKey` names the hive the face stands on. */
export async function readFaceCircle(repo: Repo, shore: FaceCircleShore, wornKey: string): Promise<FaceCircleRead | { readonly lacks: string }> {
  const { anchors } = shore;
  if (!anchors?.circle) return { lacks: "the face's closed circle key" };
  const { personaGroupId: group, meshCabalDocIdHex: meshCabal, signerDid } = anchors, circle = (await closedCirclesOf(repo, group, anchors.circle))[0]!;
  const personaUrl = await shore.personaUrl(group);
  const accepted = await shore.accepted(group);
  const hive = homesOf(repo).hives.face(wornKey)?.hive;
  if (!personaUrl) return { lacks: "the face's persona plane" };
  if (!accepted) return { lacks: "the face's sealed anchor" };
  if (!hive) return { lacks: "the face's hive, lit" };
  const persona = await findOrThrow(repo, personaUrl, "the face's persona plane").catch(() => null);
  if (!persona) return { lacks: "the face's persona plane, held here" };
  const acts = faceRecordsOf([persona.doc(), (await shore.carried()) ?? undefined], group);
  // THE PLANES RIDE AS THE DOCUMENTS THEY ARE, history and all: their addresses came by chance, so no new device could begin one
  // again, and a copy written fresh would never merge with the one another device holds.
  const named = readFace(await shore.chain(anchors.personaKelPrefix!), accepted)?.project([...acts], group).planes ?? {};
  const planes: Record<string, string> = { [personaUrl]: bytesToBase64(stoodDocumentBytes(persona)) };
  for (const url of [named["intents"], named["identities"]]) {
    const held = url ? await findOrThrow(repo, url, "a plane of the face").catch(() => null) : null;
    if (held) planes[held.url] = bytesToBase64(stoodDocumentBytes(held));
  }
  // THE FACE'S OWN RECORD RIDES TOO: it says where the face went beyond its own hearth, and keeps the closed keys of its circles there.
  const own = await faceDevicesRecord(repo, group), ways = await shore.ways(group, wornKey);
  for (const nexus of ways.all().keys()) {
    const ports = ways.at(nexus), home = await standSeatAbroad(ports).catch((error: unknown) => { if (error instanceof NexusSeatWaits) return null; throw error; });
    if (home) await sayMissedAbroad(ports, home);
  }
  planes[own.url] = bytesToBase64(stoodDocumentBytes(own));
  // AND THE FACE'S PRIVATE LAYER, whole, where its names book rests: the people it follows, its words for them, and the signed proofs beside
  // them. A lone device gets all of it back, and a later meeting with another device merges as any two copies do. A book that has not
  // reached this device holds no backup up: the root weighs more, and the cut says what it lacks.
  const name = await shore.privateName(group);
  if (!name) return { lacks: "the face's private name" };
  const book = await findOrThrow(repo, wikiLayers(name, DAEMON_WIKI_SLUG).personal, "the face's names book").catch(() => null);
  if (book) planes[book.url] = bytesToBase64(stoodDocumentBytes(book));
  const root = signerDid!.toLowerCase().replace(/^0x/, "");
  const board = await materializeSharedLarDoc(repo, fleetEdgeBoardDocUrl(root), "board:edge-kapae");
  return { people: book && peopleInLayer(book), circle: {
    ...circle, missed: (await hive.eventsFor(circle.key)).map(bytesToBase64), group, meshCabal, personaUrl, planes,
    acts: JSON.parse(JSON.stringify(acts)) as unknown[], leaseEpoch: accepted.frontier.leaseEpoch,
    frontier: JSON.parse(JSON.stringify(fleetFrontierCarriage(board.doc(), root))) as FaceBundleCircle["frontier"],
  } };
}
