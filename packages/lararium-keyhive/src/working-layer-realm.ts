/**
 * working-layer-realm — EVERY WIKI'S WORKING LAYER RESTS IN A REALM, kept by a private cabal of one human's faces
 * (cabal-realm#/the-working-layer). The daemon wiki alone keeps its face-private working document.
 *
 * THE RULINGS (operator, 2026-11-11): "the multitude of faces reads as a private cabal for 1 human. Pattern integrities!" and
 * "Unpono, rip out old code, enact the full new design, early-alpha law holds." This module carries the Keyhive half:
 *
 *   · THE NAME CONVERGES (`privateCabalRealmId`, mesh): a private cabal of one takes a realm id derived from the owning face
 *     and the wiki's NFC slug, so two devices of one face that stand the wiki offline name one realm and one working layer address,
 *     and their islands converge with no person settling a tie.
 *   · THE KEY STAYS LOCAL (`foundWorkingLayer`): Keyhive mints a Document's identity from a fresh signing key, and no input
 *     derives it, so each vessel mints its own sentinel Document for the derived realm (through `foundCabalRealm`, with NO
 *     glamour and NO announce) and adopts the wiki's working slot (`wikis/<slug>/working`) onto it: that vessel's roster and
 *     its readers of the layer stay ONE list. The vessel's ledger names the Document (`noteWorkingLayerKey`).
 *   · STAND (`standWorkingLayer`): a wiki's first stand under a face notes the derived realm and founds this vessel's key
 *     Document; every later stand finds both. A replay, reboot or retry lands nothing new: every entry names its content.
 *   · ONE WORKING LAYER ON A VESSEL, AND THE SEAT DECIDES THE MOUNT (`seatedWorkingLayers`, `faceWorkingLayerRealm`): one vessel's
 *     ledger serves every face it holds and binds a slug to ONE realm, the cabal of the first face that stood the wiki. A
 *     face mounts the realm whose OWN key Document seats that face's hive (read on that Document, never on whichever
 *     Document the hive maps the slot's bag to); a face no realm seats mounts none and founds none for a slug the ledger
 *     already binds (`working-layer-slug-bound`): it writes its own `personal` layer. Two seats refuse `working-layer-two-realms`.
 *   · THE SEAT READS ITS HAND (`workingLayerWriterSeat`): `admin` writes the working layer, `read` reads it and writes `personal`.
 *   · ADMIT / REMOVE: a member face takes a Keyhive delegation on the key Document (`admin` writer, `read` reader); a removal
 *     rides Keyhive's convergent revoke. No lease, no epoch, no counter. A hard cut forks the realm.
 *   · THE ROSTER'S PROJECTION (`projectWorkingLayerRoster`): the ledger's seat entries mirror what the key Document answers on this
 *     replica, written by this function alone. Keyhive owns membership; a thread with no hive (the wire guard) reads the
 *     mirror and withholds where an entry stands absent.
 *   · LAND (`landWorkingLayer`): the share door's one call per `kind: "wiki"` entry: stand, seat each named face, revoke each face
 *     the roster seats that the entry stopped naming, then project the roster.
 *
 * SCOPE: one vessel, one human's faces (2a). A face of ANOTHER operator (2b) joins once the realm's member consult answers for
 * a peer across operators (cabal-realm#/many-realms OWED: the root map nothing fills); `admitWorkingLayerFace` already takes any
 * Keyhive agent the provider knows, so that seam opens at the consult and nowhere here.
 *
 * DAM: the ledger takes its writes only through mesh's doors (`landWorkingLayerSeat`, `landWorkingLayerLeft`, `landRecords`).
 * Meme: lar:///ha.ka.ba/lares/api/pono/cabal-realm#/the-working-layer
 */
import { askerRefusal } from "@lararium/mesh/hand-refusal";
import {
  ledgerWorkingLayerRealms,
  landWorkingLayerLeft,
  privateCabalRealmId,
  requireWorkingLayerShareable,
  landWorkingLayerSeat,
  workingLayerKeyDocs,
  workingLayerSeats,
  workingLayerTitles,
  WorkingLayerRefusal,
} from "@lararium/mesh/working-layer";
import { landRecords } from "@lararium/mesh/stored-record";
import { realmWorkingLayerDocUrl } from "@lararium/mesh/deterministic-doc";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { type AutomergeUrl } from "@lararium/mesh/automerge";
import { type CabalRealm } from "@lararium/mesh/cabal-realm";
import { type LarDoc } from "@lararium/mesh/base-doc";
import { foundCabalRealm } from "./cabal-realm-ceremony.js";
import type { KeyhiveProvider } from "./keyhive-provider.js";

const bare = (hex: string): string => hex.trim().toLowerCase().replace(/^0x/, "");

/** A document as the ledger writes through it. */
export interface LedgerDoc {
  doc(): LarDoc | undefined;
  change(fn: (d: LarDoc) => void): unknown;
}

/** A founded working layer key: the realm it keys, the derived realm id, the fixed address, and this vessel's key Document. */
export interface FoundedWorkingLayer {
  readonly realm: CabalRealm;
  readonly realmId: string;
  readonly docUrl: AutomergeUrl;
  /** This vessel's sentinel Document id (64 hex): the Document the working slot adopts here. */
  readonly keyDoc: string;
}

/**
 * FOUND this vessel's key Document for a face's private cabal of one: the realm id derives from the face and the slug, the
 * sentinel Document mints fresh (no glamour, no announce), and the working slot adopts it. The shareable gate runs first.
 */
export async function foundWorkingLayer(
  provider: KeyhiveProvider,
  input: { readonly slug: string; readonly face: string; readonly checkoutSourced?: boolean; readonly workspace?: string },
): Promise<FoundedWorkingLayer> {
  requireWorkingLayerShareable(input);
  const realmId = privateCabalRealmId(input.face, input.slug);
  const docUrl = realmWorkingLayerDocUrl(realmId, input.slug);
  const realm = await foundCabalRealm(provider, wikiSlotUri(input.slug, "working"), () => docUrl);
  provider.adoptBag(wikiSlotUri(input.slug, "working"), realm.realmDocIdHex);
  return { realm, realmId, docUrl, keyDoc: bare(realm.realmDocIdHex) };
}

/** Re-seat a known key Document on a provider after a restart: the working slot maps onto it again. */
export function adoptWorkingLayer(provider: KeyhiveProvider, slug: string, keyDoc: string): void {
  provider.adoptBag(wikiSlotUri(slug, "working"), `0x${bare(keyDoc)}`);
}

/**
 * THE WORKING BAG RIDES THE REALM'S KEY DOCUMENT, FOR EVERY SEATED FACE. A composition registers the slots of the wiki a face
 * mounts on a Document of that face's own, so a seated hive may map the working bag elsewhere when the mount asks: the seat
 * moves the mapping onto the realm's key Document, where the roster, the write gate and the content key of the ONE shared
 * layer all read. Without it a share's delegation lands on the owner's own bag Document and seats nobody in the realm.
 */
function rideKeyDoc(provider: KeyhiveProvider, slug: string, keyDoc: string): void {
  if (bare(provider.docIdOfBag(wikiSlotUri(slug, "working")) ?? "") !== bare(keyDoc)) adoptWorkingLayer(provider, slug, keyDoc);
}

/** ADMIT a face (a Keyhive agent the provider knows: exchange contact cards first). A writer takes `admin`, a reader `read`. */
export async function admitWorkingLayerFace(provider: KeyhiveProvider, slug: string, faceAgentHex: string, access: "read" | "write"): Promise<void> {
  await provider.delegate({ audience: faceAgentHex, bagUrl: wikiSlotUri(slug, "working"), access: access === "write" ? "admin" : "read" });
}

/** REMOVE a face: Keyhive's convergent revoke on this vessel's key Document. */
export async function removeWorkingLayerFace(provider: KeyhiveProvider, keyDoc: string, faceAgentHex: string): Promise<void> {
  await provider.revokeSentinelMember(faceAgentHex, `0x${bare(keyDoc)}`);
}

/** Whether a face reads (any grant) or writes (`admin`) the working layer on this replica now. */
export async function workingLayerFaceHolds(provider: KeyhiveProvider, slug: string, faceAgentHex: string, want: "read" | "write"): Promise<boolean> {
  const v = await provider.verify({ bagUrl: wikiSlotUri(slug, "working"), presenter: faceAgentHex, access: want === "write" ? "admin" : "read" });
  return v.ok;
}

/** A write from a face the realm does not hold as a writer refuses `working-layer-not-a-member`, before any byte moves. */
export async function requireWorkingLayerWriter(provider: KeyhiveProvider, slug: string, faceAgentHex: string): Promise<void> {
  if (!(await workingLayerFaceHolds(provider, slug, faceAgentHex, "write"))) {
    throw new WorkingLayerRefusal("working-layer-not-a-member", `the face ${faceAgentHex.slice(0, 18)}… holds no writer's seat in the working layer of "${slug}"`);
  }
}

/** One realm that seats a hive for a slug: the realm, and the key Document of it that this hive reads the seat on. */
export interface SeatedWorkingLayer { readonly realmId: string; readonly keyDoc: string }

/**
 * THE REALMS THAT SEAT THIS HIVE for `slug`: each realm the ledger binds the slug under, kept where one of the key Documents
 * the ledger names for it seats this hive's own agent, AS THIS HIVE'S REPLICA READS THAT DOCUMENT. The reading asks the
 * realm's own Document: a hive maps the working slot's bag to a Document of its own at every composition, where it always
 * holds a hand, so a reading through the bag would seat every face in every realm.
 */
export async function seatedWorkingLayers(provider: KeyhiveProvider, ledger: LarDoc | undefined | null, slug: string): Promise<SeatedWorkingLayer[]> {
  const self = await provider.whoami();
  const out: SeatedWorkingLayer[] = [];
  for (const realmId of ledgerWorkingLayerRealms(ledger, slug)) {
    for (const keyDoc of workingLayerKeyDocs(ledger, realmId, slug)) {
      if (await provider.seatedInDoc(self, keyDoc)) { out.push({ realmId, keyDoc }); break; }
    }
  }
  return out;
}

/** The one realm that seats this hive for `slug`, or null where none does. Two refuse `working-layer-two-realms`: a tie never grants. */
async function seatedWorkingLayer(provider: KeyhiveProvider, ledger: LarDoc | undefined | null, slug: string): Promise<SeatedWorkingLayer | null> {
  const seated = await seatedWorkingLayers(provider, ledger, slug);
  if (seated.length > 1) {
    throw new WorkingLayerRefusal("working-layer-two-realms", `this face holds a seat in ${seated.length} realms for "${slug}" (${seated.map((r) => r.realmId.slice(0, 12)).join(", ")}…); leave one before the wiki mounts its working layer`);
  }
  return seated[0] ?? null;
}

/** Whether the ledger binds `slug` under a realm other than `face`'s own derived cabal: another face of this vessel owns the working layer. */
function boundElsewhere(ledger: LarDoc | undefined | null, slug: string, face: string): boolean {
  const own = privateCabalRealmId(face, slug);
  return ledgerWorkingLayerRealms(ledger, slug).some((realmId) => realmId !== own);
}

/**
 * STAND a wiki's realm under `face`: the realm that already seats this face's hive (its own cabal on a later stand, or one a
 * share seated it in), else the face's derived private cabal of one, noted. This vessel's key Document stands too: the one
 * the ledger names that seats this hive (adopted where the hive has not mapped the slot), else a fresh one founded and
 * named. The founder's seat projects. A face seated in two realms for one slug refuses `working-layer-two-realms`; the daemon
 * wiki refuses `working-layer-face-private`. A face that holds no seat founds no second realm for a slug the ledger already
 * binds to another face's cabal: it refuses `working-layer-slug-bound` (ONE working layer stands for a wiki on a vessel).
 */
export async function standWorkingLayer(provider: KeyhiveProvider, ledger: LedgerDoc, slug: string, face: string): Promise<{ readonly realmId: string; readonly founded: boolean; readonly keyDoc: string }> {
  requireWorkingLayerShareable({ slug });
  const seated = await seatedWorkingLayer(provider, ledger.doc(), slug);
  if (seated !== null) {
    rideKeyDoc(provider, slug, seated.keyDoc);
    return { realmId: seated.realmId, founded: false, keyDoc: seated.keyDoc };
  }
  if (boundElsewhere(ledger.doc(), slug, face)) {
    throw new WorkingLayerRefusal("working-layer-slug-bound", `the working layer of "${slug}" stands on this vessel under another face's realm, and this face holds no seat there; it writes its own personal layer of the wiki until a share seats it`);
  }
  const realmId = privateCabalRealmId(face, slug);
  const noted = ledgerWorkingLayerRealms(ledger.doc(), slug).includes(realmId);
  const f = await foundWorkingLayer(provider, { slug, face });
  await landWorkingLayerSeat(ledger, realmId, slug, face, await provider.whoami(), f.keyDoc);
  return { realmId, founded: !noted, keyDoc: f.keyDoc };
}

/** Who stands a slug's working layer on this vessel, read for one face: every realm the ledger binds it under, and the face's own. */
export interface WorkingLayerOwnership {
  readonly bound: readonly string[];
  /** The face's own derived cabal of one for the slug (`privateCabalRealmId`). */
  readonly own: string;
}

/** Read who stands a slug's working layer for `face`: it reads alone and founds nothing. */
export function workingLayerOwnership(ledger: LarDoc | undefined | null, slug: string, face: string): WorkingLayerOwnership {
  return { bound: ledgerWorkingLayerRealms(ledger, slug), own: privateCabalRealmId(face, slug) };
}

/**
 * RETIRE a face's working layer of `slug` (`lares wiki retire`, the owner face's hand): the ledger's entries binding the slug to the
 * face's OWN cabal (the binding, its key Documents, its seats) leave, so a later stand by any face founds afresh and none meets
 * `working-layer-slug-bound` (the face's hive forgets the working slot's Document through `wikiShellPorts`' `forget`). A slug the ledger binds under another face's
 * realm refuses `working-layer-slug-bound` and drops nothing: only the owner retires its working layer. The key Document's capability
 * events stay where they rest; nothing here revokes or deletes one.
 */
export async function retireWorkingLayer(ledger: LedgerDoc, slug: string, face: string): Promise<{ readonly realmId: string | null; readonly dropped: readonly string[] }> {
  const { bound, own } = workingLayerOwnership(ledger.doc(), slug, face);
  if (bound.some((realmId) => realmId !== own)) {
    throw new WorkingLayerRefusal("working-layer-slug-bound", `the working layer of "${slug}" stands on this vessel under another face's realm; that face retires it`);
  }
  if (!bound.includes(own)) return { realmId: null, dropped: [] };
  const dropped = workingLayerTitles(ledger.doc(), own, slug);
  await landRecords(ledger, {}, dropped);
  return { realmId: own, dropped };
}

/**
 * THE WORKING LAYER PORT UNDER ONE FACE: the realm a wiki's working layer rests in for `face`, read off the vessel's ledger through
 * the face's own hive. The realm that seats the hive answers (`seatedWorkingLayers`). Where none does, a `mint` founds the
 * face's own private cabal of one (`standWorkingLayer`) ONLY for a slug the ledger binds to no other face's realm; a slug another
 * face of the vessel already stands answers null, mint or no mint, and a read answers null. One vessel holds every face's
 * documents, so the seat gates the mount here as the guard gates the wire: a face never mounts a working layer whose Document
 * seats it nowhere, and it founds no second one.
 */
export async function faceWorkingLayerRealm(provider: KeyhiveProvider, ledger: LedgerDoc, slug: string, face: string, mint: boolean): Promise<string | null> {
  const seated = await seatedWorkingLayer(provider, ledger.doc(), slug);
  if (seated === null) return mint && !boundElsewhere(ledger.doc(), slug, face) ? (await standWorkingLayer(provider, ledger, slug, face)).realmId : null;
  rideKeyDoc(provider, slug, seated.keyDoc);
  // The mount reads the roster, so the roster's projection follows it (one owner: Keyhive).
  await projectWorkingLayerRoster(provider, ledger, seated.realmId, slug, new Map([[face, await provider.whoami()]])).catch(() => [] as readonly string[]);
  return seated.realmId;
}

/**
 * WHETHER A WRITE FROM `face` FOUNDS THE WORKING LAYER of `slug`: no realm seats this hive, and the ledger binds the slug under no
 * other face's realm, so the face's first stand founds its private cabal of one (`faceWorkingLayerRealm` with `mint`) and the write
 * lands in the working layer. It reads alone and founds nothing.
 */
export async function workingLayerFoundsOnWrite(provider: KeyhiveProvider, ledger: LarDoc | undefined | null, slug: string, face: string): Promise<boolean> {
  return (await seatedWorkingLayers(provider, ledger, slug)).length === 0 && !boundElsewhere(ledger, slug, face);
}

/**
 * WHETHER THIS HIVE HOLDS A WRITER'S SEAT in the working layer of `slug`: the realm that seats it, read on that realm's own key
 * Document, answers `admin`. A reader's seat, no seat, and two seats all answer false: such a face writes its own `personal`
 * layer of the wiki and never the working layer.
 */
export async function workingLayerWriterSeat(provider: KeyhiveProvider, ledger: LarDoc | undefined | null, slug: string): Promise<boolean> {
  const seated = await seatedWorkingLayers(provider, ledger, slug);
  if (seated.length !== 1) return false;
  return (await provider.accessInDoc(await provider.whoami(), seated[0]!.keyDoc)) === "admin";
}

/**
 * PROJECT THE ROSTER: for each candidate face (its PersonaGroup → the agent this hive knows it by), the seat entry stands where
 * the realm's key Document seats the agent on this replica, and leaves where it does not. Keyhive answers; the ledger mirrors
 * it. The reading asks the key Document the ledger names that seats this hive, else (a replica that adopted the key and
 * noted no entry of it) the Document the hive maps the slot to. Entries whose face no candidate names read again through the
 * agent they carry. Returns the faces the projection holds. On the owner's replica (`notesRemovals`) a seat the ledger held that
 * the Document holds nowhere now leaves ONE removal entry beside its dropped seat entry (the rest seals for the roster).
 */
export async function projectWorkingLayerRoster(
  provider: KeyhiveProvider, ledger: LedgerDoc, realmId: string, slug: string, candidates: ReadonlyMap<string, string> = new Map(),
  /** `notesRemovals`: this projection reads the realm owner's own replica, the hand that revokes (the share door's landing),
   *  so a seat it reads gone was revoked, and it notes the removal the working layer's roll answers. A projection on any other
   *  replica (a seated face's mount) may read a seat it never ingested as absent, so it notes none. */
  opts: { readonly notesRemovals?: boolean } = {},
): Promise<readonly string[]> {
  const self = await provider.whoami();
  let rosterDoc: string | null = null;
  for (const keyDoc of workingLayerKeyDocs(ledger.doc(), realmId, slug)) if (await provider.seatedInDoc(self, keyDoc)) { rosterDoc = keyDoc; break; }
  rosterDoc ??= provider.docIdOfBag(wikiSlotUri(slug, "working"));
  const noted = workingLayerSeats(ledger.doc(), realmId, slug);
  const all = new Map<string, string>([...noted, ...candidates]);
  const held: string[] = [];
  for (const [face, agentHex] of all) {
    const seated = rosterDoc !== null && await provider.seatedInDoc(agentHex, rosterDoc);
    if (seated) { held.push(face); await landWorkingLayerSeat(ledger, realmId, slug, face, agentHex); }
    else if (opts.notesRemovals === true && noted.has(face)) {
      // A SEAT THE LEDGER HELD LEFT: its entry drops, and ONE removal entry names the act the working layer's content-key roll answers
      // (the rest seals for the roster), so a revoke always rotates the working layer's key.
      const was = noted.get(face)!;
      await landWorkingLayerLeft(ledger, realmId, slug, face, was);
    }
    else await landWorkingLayerLeft(ledger, realmId, slug, face);
  }
  return held.sort();
}

/** One member face as the land reads it: its PersonaGroup, its Keyhive agent id on the owner's provider, and its access. */
export interface WorkingLayerMember { readonly face: string; readonly agentHex: string; readonly access: "read" | "write" }

/** The ports one `kind: "wiki"` entry's landing reaches. */
export interface LandWorkingLayerPorts {
  /** The owner face's provider: it stands the realm and seats each member. */
  readonly provider: KeyhiveProvider;
  /** The vessel's own ledger (`edgeLedgerDocUrl` under the vessel's place key). */
  readonly ledger: LedgerDoc;
  readonly ownerFace: string;
  /** True where the wiki's canon stands in the canon source: its one workspace folder rests beside that source and takes no workspace. */
  readonly checkoutSourced?: boolean;
  /**
   * A SEAT CARRIES THE KEYS, SO A PERSON GIVES IT: a face seated on a standing working layer reads its past at once. Where no person's
   * hand placed this landing, `handless` holds the runnable line, and a landing that would seat a fresh face there refuses
   * `seat-needs-a-hand` before any seat moves. Absent: a hand stands behind it. A layer this very landing founds holds no past to give.
   */
  readonly handless?: string;
}

/** What one landing did. */
export interface LandedWorkingLayer {
  readonly slug: string; readonly realmId: string; readonly docUrl: AutomergeUrl;
  readonly founded: boolean; readonly members: number;
  /** How many members this landing seated that the roster did not already hold: a replay seats none. */
  readonly seated: number;
  /** The faces an entry stopped naming, whose seats this landing revoked. */
  readonly removed: readonly string[];
  /** The faces that held a writer's seat and now read alone: each lost its pen and took a reader's seat in this landing. */
  readonly demoted: readonly string[];
}

/**
 * LAND one wiki entry: stand the wiki's realm, seat each member face, revoke each face the roster seats that the entry now leaves
 * unnamed (Keyhive's convergent revoke), then project the roster into the ledger. A replay lands nothing new.
 *
 * A WRITER TURNED READER LOSES ITS PEN: a member the entry names as a reader that still holds a writer's access gets revoked and seated
 * again as a reader, since a second delegation only adds to the first. The revoke leads, as Keyhive's revoke takes every delegation the
 * member holds, so a failure between the two FALLS CLOSED: that face holds no seat, neither pen nor read, and the next landing
 * seats it as a fresh reader. The owner's own seat never enters this walk. A demoted face keeps the keys it read by.
 */
export async function landWorkingLayer(
  entry: { readonly slug: string; readonly workspace?: string },
  members: readonly WorkingLayerMember[],
  ports: LandWorkingLayerPorts,
): Promise<LandedWorkingLayer> {
  requireWorkingLayerShareable({ slug: entry.slug, ...(ports.checkoutSourced !== undefined ? { checkoutSourced: ports.checkoutSourced } : {}), ...(entry.workspace !== undefined ? { workspace: entry.workspace } : {}) });
  const { realmId, founded, keyDoc } = await standWorkingLayer(ports.provider, ports.ledger, entry.slug, ports.ownerFace);
  const named = new Set(members.map((m) => m.face));
  const fresh: WorkingLayerMember[] = [], demoting: WorkingLayerMember[] = [];
  for (const m of members) if (m.face !== ports.ownerFace && m.access === "read" && await workingLayerFaceHolds(ports.provider, entry.slug, m.agentHex, "write")) demoting.push(m);
  else if (!(await workingLayerFaceHolds(ports.provider, entry.slug, m.agentHex, m.access))) fresh.push(m);
  if (!founded && fresh.length > 0 && ports.handless !== undefined) {
    throw new WorkingLayerRefusal("seat-needs-a-hand", `the working layer of "${entry.slug}" already stands, and a new seat reads all of it; a person gives that seat by hand: ${ports.handless}`);
  }
  const removed: string[] = [];
  for (const [face, agentHex] of workingLayerSeats(ports.ledger.doc(), realmId, entry.slug)) {
    if (face === ports.ownerFace || named.has(face)) continue;
    await removeWorkingLayerFace(ports.provider, keyDoc, agentHex);
    removed.push(face);
  }
  for (const m of demoting) {
    await removeWorkingLayerFace(ports.provider, keyDoc, m.agentHex);
    await admitWorkingLayerFace(ports.provider, entry.slug, m.agentHex, "read");
  }
  let seated = 0;
  for (const m of fresh) {
    // A READER TURNED WRITER RESEATS THE SAME WAY: after a demotion's revoke, a pen delegated over the standing read never reads as one.
    if (await ports.provider.seatedInDoc(m.agentHex, keyDoc)) await removeWorkingLayerFace(ports.provider, keyDoc, m.agentHex);
    await admitWorkingLayerFace(ports.provider, entry.slug, m.agentHex, m.access);
    seated++;
  }
  const candidates = new Map<string, string>([[ports.ownerFace, await ports.provider.whoami()], ...members.map((m) => [m.face, m.agentHex] as [string, string])]);
  await projectWorkingLayerRoster(ports.provider, ports.ledger, realmId, entry.slug, candidates, { notesRemovals: true });
  return { slug: entry.slug, realmId, docUrl: realmWorkingLayerDocUrl(realmId, entry.slug), founded, members: members.length, seated, removed: removed.sort(), demoted: demoting.map((m) => m.face).sort() };
}

/**
 * WHETHER A LANDING ASKS UNDER A PERSON'S HAND: a person at their terminal (`cli`), or at their glass once the keeper spent a password
 * pass for it (`tab`); the gate's terminal reading `askerRefusal(…, { terminal: true })`. A seat, a watcher and an ask no door read
 * all answer no.
 */
export function landsUnderAHand(context: { readonly asker?: string }): boolean {
  return askerRefusal(context.asker, { terminal: true }) === null;
}
