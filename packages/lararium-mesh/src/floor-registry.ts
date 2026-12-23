/**
 * floor-registry — THE FLOOR'S REGISTRY as the daemon island reads and writes it: the tiddlers of the place's daemon document
 * that name the floor's own documents (`device-daemon-docs` `FLOOR_REGISTRY_ROOT`).
 *
 * THE GATE NAMES THE FLOOR KEY (the-veil-ladder#/the-base-model, in-house ruling 7). A floor tiddler names a document that seals
 * under the floor's rest key (`held-rest-key` `floorRestKey`), so every read and write here passes only where that key
 * stands on the vessel. A locked hearth holds the key shut (`vessel-locked`); a herm never unlocks, so it derives none and
 * registers none (`floor-unkeyed`). Either refuses by name before any tiddler moves: a floor that cannot seal writes nothing.
 *
 * NO SECRET HOME STANDS HERE. A place holds no secret home until a face lands (operator ruling 2026-11-09). The
 * tiddlers rest in the daemon document, which the place founds with itself, rests clear and mirrors nowhere; each names a
 * document id and nothing of its content.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/floor-registry
 */
import { DAEMON_BAG_ID } from "./lar-uris.js";
import { mutableLarRecord, tiddlerText } from "./base-doc.js";
import { FLOOR_REGISTRY_ROOT, floorSlotTitle } from "./device-daemon-docs.js";
import type { CompositeStore } from "./composite-store.js";
import type { ChangeOrigin, LarTiddlerRecord } from "./tiddler-store.js";

/** The refusal of a floor whose rest key does not stand: the key stays shut, or the place derives none at all. */
export const FLOOR_UNKEYED = "floor-unkeyed";
export type FloorKeyRefusal = "vessel-locked" | typeof FLOOR_UNKEYED;

const WHY: Record<FloorKeyRefusal, string> = {
  "vessel-locked": "the vessel's key stays shut, so the floor's rest key derives from nothing until `lares wear` reopens it (it re-dials the pūlama, which reopens it; no route asked where a pūlama stands)",
  [FLOOR_UNKEYED]: "this place derives no floor key (a herm never unlocks), so it stands no floor document and registers none",
};

/**
 * THE HERM'S WIKI PERSISTS (the herm composition's writable top, residency-tiers#/clear-reads). The herm wiki's slot tiddlers
 * (`floor/slot/herm/<kind>`) name documents that rest CLEAR in the vessel replica: the one clear class the sprites write. A
 * herm derives no floor key, and it still stands them: `floor-unkeyed` gates every other floor tiddler, never these. A locked
 * hearth (`vessel-locked`) still holds them shut until its unlock, as it holds every floor tiddler.
 */
const HERM_SLOT_ROOT = floorSlotTitle("herm", "");
const restsClear = (title: string): boolean => title.startsWith(HERM_SLOT_ROOT);

/** The name a floor act refuses under, ahead of the floor's own refusal (`floor-unavailable: <refusal>: <why>`). */
export const FLOOR_UNAVAILABLE = "floor-unavailable";

/** A floor act refused because the floor's rest key does not stand. */
export class FloorUnavailable extends Error {
  override readonly name = "FloorUnavailable";
  constructor(readonly refusal: FloorKeyRefusal) { super(`${FLOOR_UNAVAILABLE}: ${refusal}: ${WHY[refusal]}`); }
}

/** The floor's refusal a message carries across a worker boundary (where the error arrives as its message alone), or null. */
export function floorRefusalOf(message: string): FloorKeyRefusal | null {
  const named = /^floor-unavailable: (vessel-locked|floor-unkeyed):/.exec(message);
  return named ? named[1] as FloorKeyRefusal : null;
}

export interface FloorRegistry {
  /** The refusal this floor answers now, or null where its rest key stands. */
  refusal(): FloorKeyRefusal | null;
  /** The refusal one tiddler answers now: the herm's clear tiddlers stand on a herm (`HERM_SLOT_ROOT`), every other tiddler as `refusal`. */
  refusalFor(title: string): FloorKeyRefusal | null;
  /** The document url a floor tiddler names, or null where it names none. Refuses by name where the floor key does not stand. */
  get(title: string): Promise<string | null>;
  /** Name a floor document (its url) under `title`. Refuses by name where the floor key does not stand. */
  put(title: string, fields: Readonly<Record<string, string>> & { readonly text: string }, tag: string): Promise<void>;
  /** A floor tiddler leaves the registry. */
  remove(title: string, tag: string): Promise<void>;
  /** Every live floor tiddler. */
  entries(): Promise<readonly { readonly title: string; readonly record: LarTiddlerRecord }[]>;
}

const originFor = (tag: string): ChangeOrigin => ({ kind: "lares-verb", requestId: tag.slice(0, 32) });

/**
 * The floor's registry over the daemon island's composite (`daemonStore`, whose daemon bag layer rests in the place's
 * daemon document). `refusal` reads the vessel's answer for this composition: null where the floor's rest key stands.
 * Absent, the registry fails closed as a floor that derives no key. A place's document that opens on ask comes as its opener.
 */
export function floorRegistryOf(store: CompositeStore | (() => Promise<CompositeStore>), refusal: (() => FloorKeyRefusal | null) | undefined): FloorRegistry {
  const daemon = async (): Promise<CompositeStore> => typeof store === "function" ? store() : store;
  const read = (): FloorKeyRefusal | null => refusal ? refusal() : FLOOR_UNKEYED;
  const readFor = (title: string): FloorKeyRefusal | null => { const refused = read(); return refused === FLOOR_UNKEYED && restsClear(title) ? null : refused; };
  const open = (title?: string): void => { const refused = title === undefined ? read() : readFor(title); if (refused !== null) throw new FloorUnavailable(refused); };
  const tiddlerOf = (title: string): string => {
    if (!title.startsWith(FLOOR_REGISTRY_ROOT)) throw new TypeError(`floor-registry: ${JSON.stringify(title)} names no floor tiddler`);
    return title;
  };
  return {
    refusal: read,
    refusalFor: readFor,
    get: async (title) => { open(title); return tiddlerText(await (await daemon()).get(tiddlerOf(title))); },
    put: async (title, fields, tag) => {
      open(title);
      await (await daemon()).put(mutableLarRecord(tiddlerOf(title), { ...fields, kind: "registry", "face-reach": "vessel-only" }, tag), originFor(tag), { bag: DAEMON_BAG_ID });
    },
    remove: async (title, tag) => { open(title); await (await daemon()).removeInBag(DAEMON_BAG_ID, tiddlerOf(title), originFor(tag)); },
    entries: async () => {
      open();
      return (await (await daemon()).entries()).filter((e) => e.title.startsWith(FLOOR_REGISTRY_ROOT) && e.bagId === DAEMON_BAG_ID).map((e) => ({ title: e.title, record: e.record }));
    },
  };
}
