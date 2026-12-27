/**
 * device-daemon-docs — the documents one device alone holds, each filed by its OWNER, never by the face lit now: each face's daemon
 * canon, which the vessel's fixed-title state names (`daemon-canon/<face>`, its secret home), and the veil floor's own documents.
 *
 * THE FLOOR'S REGISTRY RESTS IN THE PLACE'S DAEMON DOCUMENT (the-veil-ladder#/the-base-model, in-house ruling 2026-11-12). A
 * place holds no secret home until a face lands (operator ruling 2026-11-09), and the floor stands before any face,
 * so the floor's own documents take their names where the place already keeps its pointers: the daemon document, under
 * `FLOOR_REGISTRY_ROOT`. `readFloor` files those tiddlers; `readState` files a face's canon.
 *
 * A document keeps its first owner: a later entry naming it under another face moves nothing.
 *
 * ONE TABLE, EVERY VESSEL CLASS (operator ruling: idempotent-by-intent and isomorphic-by-intent parity).
 */
import { wikiUri, DAEMON_BAG_ID, bagUri } from "./lar-uris.js";
import { VESSEL_STATE_HOME } from "./vessel-state.js";
import { daemonFaceCanonBag, wikiSlotUri } from "./wiki-recipe.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { documentIdOfUrl } from "./document-id.js";
import { plainField } from "./stored-value.js";

/** Every tiddler of the floor's registry rests under this prefix of the place's daemon document. */
export const FLOOR_REGISTRY_ROOT = `${DAEMON_BAG_ID}/floor/`;
/**
 * THE VEIL FLOOR'S WIKI SLOTS (the-veil-ladder#/the-base-model: every vessel holds "its own local content, no group"). A wiki's
 * working layer a vessel stands with no face, and the canon document of a wiki it mints there, each rest in a floor document
 * the daemon document names (`floor/slot/<slug>/<kind>`, kind `working` or `canon`); the vessel owns it.
 */
export const FLOOR_SLOT_ROOT = `${FLOOR_REGISTRY_ROOT}slot/`;
/**
 * THE FLOOR DOCUMENTS A FACE LIFTED (`floor/lifted/<group>/<documentId>`): each names that document until a later stand of the
 * vessel burns it. The floor slot it left stands free, so no mount and no other face reaches the document by that slot. Its
 * `floor-slot` field (`<slug>/<kind>`) keeps the document filed as the floor's; a document no floor slot named carries none
 * and files nowhere here.
 */
export const FLOOR_LIFTED_ROOT = `${FLOOR_REGISTRY_ROOT}lifted/`;
/** The floor tiddler naming a floor document `group` lifted. */
export function floorLiftedTitle(group: string, documentId: string): string { return `${FLOOR_LIFTED_ROOT}${encodeURIComponent(group)}/${documentId}`; }
/** Whether `title` names a tiddler of the floor's registry (the projection withholds each: `isFloorRegistryTitle`). */
export function isFloorRegistryTitle(title: string): boolean { return title.startsWith(FLOOR_REGISTRY_ROOT); }
/** The floor tiddler naming the floor's `kind` slot of wiki `slug`. */
export function floorSlotTitle(slug: string, kind: string): string { return `${FLOOR_SLOT_ROOT}${encodeURIComponent(slug)}/${kind}`; }
/** The wiki and kind a floor-slot tiddler names, or null where the title names none. */
export function floorSlotOf(title: string): { readonly slug: string; readonly kind: string } | null {
  if (!title.startsWith(FLOOR_SLOT_ROOT)) return null;
  const [slug, kind, ...rest] = title.slice(FLOOR_SLOT_ROOT.length).split("/");
  if (!slug || !kind || rest.length > 0) return null;
  try { return { slug: decodeURIComponent(slug), kind }; } catch { return null; }
}

/** Where the vessel state names each face's daemon canon: `<secret home>/daemon-canon/<relation>`. */
export const DAEMON_CANON_TITLE_ROOT = `${VESSEL_STATE_HOME}/daemon-canon/` as const;

/** The state tiddler naming the face `relation`'s daemon canon (`bags/daemon-<F>`). */
export function daemonCanonTitle(relation: string): string { return `${DAEMON_CANON_TITLE_ROOT}${encodeURIComponent(relation)}`; }

type Owner =
  | { readonly kind: "floor" }
  | { readonly kind: "canon"; readonly relation: string }
  | { readonly kind: "unnamed" };

export interface DeviceDaemonDocs {
  /** Read every face's daemon canon the vessel state names; answers whether any filing moved. */
  readState(stateDoc: LarDoc | null | undefined): boolean;
  /** Read every floor document the place's daemon document names (`FLOOR_REGISTRY_ROOT`); answers whether any filing moved. */
  readFloor(daemonDoc: LarDoc | null | undefined): boolean;
  /** An island announced a floor slot's document before its first byte: held until the floor's registry names it. */
  announced(bagId: string, documentId: string): boolean;
  /** Is `documentId` a device document of any owner (the vessel-only share verdict reads this)? */
  has(documentId: string): boolean;
  /** Every device document filed here, floor slots included. */
  ids(): string[];
  /**
   * Is `documentId` a VEIL FLOOR wiki slot (the vessel's own wiki content, announced or named)? It stays on this vessel like
   * every device document, and unlike the rest it reaches the house's own WIKI islands too: the wiki island mounts it as the
   * wiki's working layer. It never reaches a wire peer or a sibling, and a layer of the daemon wiki reaches no other wiki.
   */
  floorWiki(documentId: string): boolean;
  /**
   * THE LIFT RELEASES A FLOOR DOCUMENT (the-veil-ladder#/the-base-model, in-house Ruling 2): a wiki's canon document the veil
   * floor minted leaves the vessel's class when a face lifts it with the same document id. Only a veil floor's WIKI document
   * releases (never a canon of a face); a released document never files as the
   * floor's again in this process, whatever a stale state tiddler still names. Answers the bag it stood filed under, or null
   * where nothing released.
   */
  release(documentId: string): string | null;
}

/** The daemon wiki's own layers: the daemon island alone mounts them, so no floor document of theirs reaches another wiki's island. */
const DAEMON_LAYERS = `${wikiUri("daemon")}/`;

export function deviceDaemonDocs(): DeviceDaemonDocs {
  const owners = new Map<string, { readonly bagId: string; readonly owner: Owner }>();
  const released = new Set<string>();
  const floorWikiFiled = (documentId: string): { readonly bagId: string; readonly owner: Owner } | null => {
    const filed = owners.get(documentId);
    return filed !== undefined && !filed.bagId.startsWith(DAEMON_LAYERS) && (filed.owner.kind === "floor" || filed.owner.kind === "unnamed") ? filed : null;
  };
  const file = (documentId: string, bagId: string, owner: Owner): boolean => {
    if (released.has(documentId) && (owner.kind === "floor" || owner.kind === "unnamed")) return false;
    const filed = owners.get(documentId);
    if (filed !== undefined && filed.owner.kind !== "unnamed") return false;
    if (filed !== undefined && owner.kind === "unnamed") return false;
    owners.set(documentId, { bagId: filed?.bagId ?? bagId, owner });
    return true;
  };
  return {
    readState(stateDoc) {
      let moved = false;
      const canonPrefix = DAEMON_CANON_TITLE_ROOT;
      for (const [title, record] of Object.entries(stateDoc?.tiddlers ?? {})) {
        const documentId = documentIdOfUrl(tiddlerText(record));
        if (!documentId) continue;
        if (title.startsWith(canonPrefix)) {
          const relation = decodeURIComponent(title.slice(canonPrefix.length));
          let bagId: string;
          try { bagId = daemonFaceCanonBag(relation); } catch { continue; }
          moved = file(documentId, bagId, { kind: "canon", relation }) || moved;
        }
      }
      return moved;
    },
    readFloor(daemonDoc) {
      let moved = false;
      for (const [title, record] of Object.entries(daemonDoc?.tiddlers ?? {})) {
        if (!title.startsWith(FLOOR_REGISTRY_ROOT)) continue;
        const documentId = documentIdOfUrl(tiddlerText(record));
        if (!documentId) continue;
        if (title.startsWith(FLOOR_SLOT_ROOT) || title.startsWith(FLOOR_LIFTED_ROOT)) {
          const named = floorSlotOf(title.startsWith(FLOOR_SLOT_ROOT) ? title : `${FLOOR_SLOT_ROOT}${String(plainField(record, "floor-slot") ?? "")}`);
          if (!named) continue;
          // `canon` names the wiki's own canon bag (`bags/<slug>`); every other kind names that wiki slot.
          moved = file(documentId, named.kind === "canon" ? bagUri(named.slug) : wikiSlotUri(named.slug, named.kind as never), { kind: "floor" }) || moved;
        }
      }
      return moved;
    },
    announced: (bagId, documentId) => file(documentId, bagId, { kind: "unnamed" }),
    has: (documentId) => owners.has(documentId),
    floorWiki: (documentId) => floorWikiFiled(documentId) !== null,
    release(documentId) {
      const filed = floorWikiFiled(documentId);
      if (filed === null) return null;
      owners.delete(documentId);
      released.add(documentId);
      return filed.bagId;
    },
    ids: () => [...owners.keys()],
  };
}
