/**
 * device-daemon-docs — the per-device daemon documents, each filed by the face that OWNS it, never by the face lit now.
 *
 * The vessel's fixed-title state (`vessel-state`, its secret home) names the daemon wiki's device slots
 * (`daemon-slot/<kind>/<group>`) and each face's daemon canon (`daemon-canon/<face>`), one tiddler each, rewritten in place.
 * A slot's group, or a canon's face, owns the document. A slot the daemon island announces before its registry names it
 * files with no owner until it does.
 *
 * THE FLOOR'S REGISTRY RESTS IN THE PLACE'S DAEMON DOCUMENT (the-veil-ladder#/the-base-model, in-house ruling 2026-11-12). A
 * place holds no secret home until a face lands (operator ruling 2026-11-09), and the floor stands before any face,
 * so the floor's own documents take their names where the place already keeps its pointers: the daemon document, under
 * `FLOOR_REGISTRY_ROOT`. `readFloor` files those tiddlers; `readState` files a face's.
 *
 * A document keeps its first owner: a later entry naming it under another group or face moves nothing.
 *
 * ONE TABLE, EVERY VESSEL CLASS (operator ruling: idempotent-by-intent and isomorphic-by-intent parity).
 */
import { DAEMON_BAG_ID, bagUri } from "./lar-uris.js";
import { VESSEL_STATE_HOME } from "./vessel-state.js";
import { daemonFaceCanonBag, wikiSlotUri } from "./wiki-recipe.js";
import { tiddlerText, type LarDoc } from "./base-doc.js";
import { documentIdOfUrl } from "./document-id.js";
import { ownEntry, plainField, type StoredTiddlers } from "./stored-value.js";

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
/** The daemon wiki's own floor device slots (`floor/daemon-slot/<kind>`): its working, draft and personal memory with no face. */
export const FLOOR_DAEMON_SLOT_ROOT = `${FLOOR_REGISTRY_ROOT}daemon-slot/`;
/** The floor tiddler naming the daemon wiki's floor `kind` device slot. */
export function floorDaemonSlotTitle(kind: string): string { return `${FLOOR_DAEMON_SLOT_ROOT}${kind}`; }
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

/** The daemon wiki's device slot bags share this prefix (`wikis/daemon/<kind>`). */
export const DAEMON_SLOT_PREFIX = wikiSlotUri("daemon", "working").replace(/working$/, "");
/** The daemon wiki's working device slot bag (`wikis/daemon/working`). */
const DAEMON_WORKING_BAG = wikiSlotUri("daemon", "working");

/** Where the vessel state names each face's daemon device slots: `<secret home>/daemon-slot/<kind>/<group>`. */
export const DAEMON_SLOT_TITLE_ROOT = `${VESSEL_STATE_HOME}/daemon-slot/` as const;
/** Where the vessel state names each face's daemon canon: `<secret home>/daemon-canon/<relation>`. */
export const DAEMON_CANON_TITLE_ROOT = `${VESSEL_STATE_HOME}/daemon-canon/` as const;

/** The state tiddler naming `group`'s `kind` device slot of the daemon wiki. */
export function daemonSlotTitle(kind: string, group: string): string { return `${DAEMON_SLOT_TITLE_ROOT}${kind}/${encodeURIComponent(group)}`; }

/** The state tiddler naming the face `relation`'s daemon canon (`bags/daemon-<F>`). */
export function daemonCanonTitle(relation: string): string { return `${DAEMON_CANON_TITLE_ROOT}${encodeURIComponent(relation)}`; }

/**
 * THE HEARTH'S DAEMON WORKING DOCUMENT FOR A FACE (road line `L4f`): the url the vessel's fixed-title state names for
 * `group`'s working slot of the daemon wiki, or null where it names none. The root holder's admit door reads it here and
 * signs it into a joining device's `device-edge` act, so a leaf at its own hearth mounts the document the hearth projects.
 */
export function hearthDaemonOf(stateTiddlers: StoredTiddlers | null | undefined, group: string): string | null {
  const url = tiddlerText(ownEntry(stateTiddlers, daemonSlotTitle("working", group)));
  return typeof url === "string" && url.length > 0 ? url : null;
}

type Owner =
  | { readonly kind: "floor" }
  | { readonly kind: "group"; readonly group: string }
  | { readonly kind: "canon"; readonly relation: string }
  | { readonly kind: "unnamed" };

/** One face lit now, as the device table reads it: its group and its relation. */
export interface LitDeviceFace {
  readonly group: string | null;
  readonly relation: string | null;
}

/** THE LIT SET as the device table reads it: every face open on this vessel now (the worn one among them). */
export type LitDeviceFaces = readonly LitDeviceFace[];

export interface DeviceDaemonDocs {
  /** Read every face's device slot and canon the vessel state names; answers whether any filing moved. */
  readState(stateDoc: LarDoc | null | undefined): boolean;
  /** Read every floor document the place's daemon document names (`FLOOR_REGISTRY_ROOT`); answers whether any filing moved. */
  readFloor(daemonDoc: LarDoc | null | undefined): boolean;
  /** The daemon island announced a device slot's document before its first byte: held until the vessel state names its owner. */
  announced(bagId: string, documentId: string): boolean;
  /** The group whose daemon WORKING slot `documentId` holds, as the vessel state names it; null for every other document
   *  (a draft or personal slot, a canon, a floor slot, a slot no registry names yet). The hearth's share verdict reads it. */
  workingGroupOf(documentId: string): string | null;
  /** The document the vessel state's latest read names as `group`'s daemon WORKING slot, or null: the CURRENT binding, never
   *  a document an earlier tiddler named. The hearth's fleet gate reads it. */
  workingOf(group: string): string | null;
  /** The documents of `bagId` some face of the lit set owns, in filing order. */
  docsOf(bagId: string, lit: LitDeviceFaces): string[];
  /** Is `documentId` a device document of any owner (the vessel-only share verdict reads this)? */
  has(documentId: string): boolean;
  /** Every device document filed here, floor slots included. */
  ids(): string[];
  /**
   * Is `documentId` a VEIL FLOOR wiki slot (the vessel's own wiki content, announced or named)? It stays on this vessel like
   * every device document, and unlike the rest it reaches the house's own WIKI islands too: the wiki island mounts it as the
   * wiki's working layer. It never reaches a wire peer or a sibling.
   */
  floorWiki(documentId: string): boolean;
  /**
   * THE LIFT RELEASES A FLOOR DOCUMENT (the-veil-ladder#/the-base-model, in-house Ruling 2): a wiki's canon document the veil
   * floor minted leaves the vessel's class when a face lifts it with the same document id. Only a veil floor's WIKI document
   * releases (never a daemon device slot, a group's slot or a canon of a face); a released document never files as the
   * floor's again in this process, whatever a stale state tiddler still names. Answers the bag it stood filed under, or null
   * where nothing released.
   */
  release(documentId: string): string | null;
}

export function deviceDaemonDocs(): DeviceDaemonDocs {
  const owners = new Map<string, { readonly bagId: string; readonly owner: Owner }>();
  const released = new Set<string>();
  // THE CURRENT WORKING BINDING per group (road line `L4f`): the latest state read's `daemon-slot/working/<group>` tiddler. A slot the
  // tiddler moves leaves its old document filed yet outside the group's working slot.
  const working = new Map<string, string>();
  const floorWikiFiled = (documentId: string): { readonly bagId: string; readonly owner: Owner } | null => {
    const filed = owners.get(documentId);
    return filed !== undefined && !filed.bagId.startsWith(DAEMON_SLOT_PREFIX) && (filed.owner.kind === "floor" || filed.owner.kind === "unnamed") ? filed : null;
  };
  const file = (documentId: string, bagId: string, owner: Owner): boolean => {
    if (released.has(documentId) && (owner.kind === "floor" || owner.kind === "unnamed")) return false;
    const filed = owners.get(documentId);
    if (filed !== undefined && filed.owner.kind !== "unnamed") return false;
    if (filed !== undefined && owner.kind === "unnamed") return false;
    owners.set(documentId, { bagId: filed?.bagId ?? bagId, owner });
    return true;
  };
  const ownedBy = (owner: Owner, lit: LitDeviceFace): boolean =>
    (owner.kind === "group" && lit.group !== null && owner.group === lit.group)
    || (owner.kind === "canon" && lit.relation !== null && owner.relation === lit.relation);
  // The member of the lit set that owns a document, or null: never a member that does not own it.
  const ownerIn = (owner: Owner, lit: LitDeviceFaces): LitDeviceFace | null => lit.find((l) => ownedBy(owner, l)) ?? null;
  return {
    readState(stateDoc) {
      let moved = false;
      const slotPrefix = DAEMON_SLOT_TITLE_ROOT;
      const canonPrefix = DAEMON_CANON_TITLE_ROOT;
      for (const [title, record] of Object.entries(stateDoc?.tiddlers ?? {})) {
        const documentId = documentIdOfUrl(tiddlerText(record));
        if (!documentId) continue;
        if (title.startsWith(slotPrefix)) {
          const [kind, group] = title.slice(slotPrefix.length).split("/");
          // No state tiddler names the floor: its registry rests in the daemon document (`readFloor`), and no group answers that word.
          if (!kind || !group || group === "floor") continue;
          if (kind === "working") working.set(decodeURIComponent(group), documentId);
          moved = file(documentId, wikiSlotUri("daemon", kind as never), { kind: "group", group: decodeURIComponent(group) }) || moved;
        } else if (title.startsWith(canonPrefix)) {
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
        if (title.startsWith(FLOOR_DAEMON_SLOT_ROOT)) {
          const kind = title.slice(FLOOR_DAEMON_SLOT_ROOT.length);
          if (!kind || kind.includes("/")) continue;
          moved = file(documentId, wikiSlotUri("daemon", kind as never), { kind: "floor" }) || moved;
        } else if (title.startsWith(FLOOR_SLOT_ROOT) || title.startsWith(FLOOR_LIFTED_ROOT)) {
          const named = floorSlotOf(title.startsWith(FLOOR_SLOT_ROOT) ? title : `${FLOOR_SLOT_ROOT}${String(plainField(record, "floor-slot") ?? "")}`);
          if (!named) continue;
          // `canon` names the wiki's own canon bag (`bags/<slug>`); every other kind names that wiki slot.
          moved = file(documentId, named.kind === "canon" ? bagUri(named.slug) : wikiSlotUri(named.slug, named.kind as never), { kind: "floor" }) || moved;
        }
      }
      return moved;
    },
    announced: (bagId, documentId) => file(documentId, bagId, { kind: "unnamed" }),
    docsOf: (bagId, lit) => [...owners].filter(([, f]) => f.bagId === bagId && ownerIn(f.owner, lit) !== null).map(([id]) => id),
    has: (documentId) => owners.has(documentId),
    workingGroupOf(documentId) {
      const filed = owners.get(documentId);
      if (filed === undefined || filed.bagId !== DAEMON_WORKING_BAG || filed.owner.kind !== "group") return null;
      return working.get(filed.owner.group) === documentId ? filed.owner.group : null;
    },
    workingOf: (group) => working.get(group) ?? null,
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
