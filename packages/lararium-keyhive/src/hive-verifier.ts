/**
 * hive-verifier — whether a lit face may read or write a bag, answered from that face's own books and its own hive.
 *
 * A FACE'S OWN BAG NEEDS NO SEAT FROM ANYBODY. The vessel names the bags a face holds, its catalog names each bag it minted, and
 * its layers stand at addresses only its private name computes. For those the face answers yes.
 *
 * A BAG ANOTHER FACE HANDED OVER ANSWERS FROM THE HIVE. The catalog entry bears the hand-over's stamp and the locks it handed;
 * the face's hive says what power its device holds on them. A reader reads, a writer writes, and a seat that ended answers no.
 *
 * A SHARED WORKING LAYER answers the same way through `layer-standing`: the layer the face stands in, and whether it writes there.
 *
 * A WIKI WHOSE LAYERS THIS ISLAND NEVER LAID answers `layers-unlaid` for its slots, which asks the door to mount it first.
 *
 * A BOOK A REALM SHARES answers from the realm's own list, as the vessel folded it: whoever stands in the realm reads, and a keeper the
 * list names writes. House canon never answers here, since the Kahu predicate keeps it.
 *
 * A FACE THAT STANDS SHUT HAS NO DOOR, so it answers no, by a name that says so. Nothing here answers for another face.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/hive-port
 */
import type { LarDoc } from "@lararium/mesh/base-doc";
import type { CapabilityVerifier, CapabilityVerifyResult } from "@lararium/mesh/capability";
import { documentIdOfUrl } from "@lararium/mesh/document-id";
import { isHouseCanonBag } from "@lararium/mesh/kahu-canon-reach";
import { ownEntry, storedDeleted, type StoredLarRecord } from "@lararium/mesh/stored-value";
import { tiddlerText } from "@lararium/mesh/base-doc";
import { wikiSlotOf } from "@lararium/mesh/wiki-island-reach";
import type { HiveDoor } from "./hive-port.js";
import type { HeldLayer } from "./layer-standing.js";
import { handedLocks } from "./share-apply.js";

/** One lit face as the verifier reads it. */
export interface VerifiedFace {
  readonly door: () => Promise<Pick<HiveDoor, "id" | "power" | "handed">>;
  /** The face's own catalog, or null where this island holds no address for it. */
  readonly catalog: () => Promise<LarDoc | null | undefined>;
  /** Whether the vessel's books name this bag as the face's own. */
  readonly owns: (bag: string) => boolean;
  /** The layer of a wiki this face stands in (`layerStanding`), null for a wiki whose working layer the device or the place holds; absent where this island lays no wiki layers for the face. */
  readonly working?: (slug: string) => Promise<HeldLayer | null>;
  /** Whether this island laid that wiki's layers in this life. Absent, every wiki reads as laid. */
  readonly laid?: (slug: string) => boolean;
  /** A book a realm shares with this face (`realmBookHeld`), or null; absent where the realm's list speaks for another face. */
  readonly realm?: (bag: string) => Promise<{ readonly writes: boolean } | null>;
}

export interface HiveVerifierPorts {
  /** The lit face a presenter names, or the words of why none answers. */
  face(presenter: string): Promise<VerifiedFace | { readonly refused: string }>;
}

const no = (reason: string, more: Partial<CapabilityVerifyResult> = {}): CapabilityVerifyResult => ({ ok: false, reason, ...more });
const reads = (power: string | null): boolean => power !== null && power !== "relay";
const writes = (power: string | null): boolean => power === "edit" || power === "admin";

export function hiveVerifier(ports: HiveVerifierPorts): CapabilityVerifier {
  return {
    async verify({ presenter, bagUrl, access }) {
      const face = await ports.face(presenter);
      if ("refused" in face) return no(face.refused);
      const slot = wikiSlotOf(bagUrl);
      if (slot && face.laid && !face.laid(slot.slug) && !face.owns(bagUrl)) return no(`layers-unlaid: this island never laid the layers of "${slot.slug}"; mount the wiki, then ask again`, { kind: "layers-unlaid", bagUrl });
      if (slot?.kind === "working" && face.working) {
        let layer: HeldLayer | null;
        try { layer = await face.working(slot.slug); } catch (cause) { return no(cause instanceof Error ? cause.message : String(cause)); }
        if (layer !== null && layer.owner === null) return { ok: true, reason: "own-layer" };
        if (layer !== null) return access === "read" || layer.writes ? { ok: true, reason: "seated" }
          : no(`read-only-seat: this face reads the shared layer of "${slot.slug}" and holds no pen there; its owner gives one with \`lares wiki share ${slot.slug} write=<face>\``);
      }
      const named = ownEntry((await face.catalog())?.tiddlers, bagUrl) as StoredLarRecord | undefined;
      const entry = named !== undefined && !storedDeleted(named as never) ? named : undefined;
      const locks = handedLocks(entry);
      if (locks !== null) {
        const url = tiddlerText(entry as never);
        if (!url || documentIdOfUrl(url) === null) return no(`bag-unnamed: the entry handed over for ${bagUrl} names no document`);
        const door = await face.door();
        // The home trusts each lock the entry names, seated yet or not, so a seat that lands later opens the words under it.
        await door.handed(documentIdOfUrl(url)!, locks);
        const powers = await Promise.all(locks.map((lock) => door.power(lock, door.id)));
        if (powers.some(access === "read" ? reads : writes)) return { ok: true, reason: "seated" };
        return no(powers.some(reads)
          ? `read-only-seat: this face reads ${bagUrl} and holds no pen there; its owner gives one by sharing it for writing`
          : `no-seat: this face's hive holds no seat on ${bagUrl}; its owner shares it again, or this device has yet to hear of the seat`);
      }
      if (entry !== undefined || face.owns(bagUrl) || slot !== null && face.working !== undefined) return { ok: true, reason: "own" };
      const book = isHouseCanonBag(bagUrl) ? null : await face.realm?.(bagUrl) ?? null;
      if (book !== null) return access === "read" || book.writes ? { ok: true, reason: "realm-book" }
        : no(`read-only-seat: this face reads ${bagUrl} from the realm that shares it and keeps no pen there; ask for one with \`lares nexus realm-bag ${bagUrl} join=true\``);
      return no(`bag-unnamed: neither the vessel nor this face's catalog names ${bagUrl} as this face's own`);
    },
  };
}
