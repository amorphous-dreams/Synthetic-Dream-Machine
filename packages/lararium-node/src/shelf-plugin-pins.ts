/**
 * THE SHELF PLUGINS THE BAKE CARRIES, PINNED BY CID. `scripts/shelf-plugin-pins.json` names each one by `{id, sha256}` (with
 * its version word and licence as the shelf index states them); the body itself rests on the library realm's shelf and reads
 * by that cid through `libraryBlobReader`. Each enters the genesis seed as a `recipe-plugin` blob, the class the forge plugin
 * rides: outside the fixed boot set, mounted only where a wiki's `floor-plugins` names its id. The pin file sits outside the
 * plugin root `deriveGenesisActorSeed` folds, so a pinned plugin moves no genesis identity.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { GenesisPluginEntry } from "@lararium/mesh/genesis-doc";

export interface ShelfPluginPin {
  readonly id:       string;
  readonly sha256:   string;
  readonly version?: string;
  readonly license?: string;
}

/** The tracked pin file, beside the bake script that reads it. */
export const SHELF_PLUGIN_PINS = fileURLToPath(new URL("../scripts/shelf-plugin-pins.json", import.meta.url));

export function readShelfPluginPins(path: string = SHELF_PLUGIN_PINS): ShelfPluginPin[] {
  return JSON.parse(readFileSync(path, "utf8")) as ShelfPluginPin[];
}

/**
 * One `recipe-plugin` entry per pin whose body `read` serves by cid. A pin the shelf holds no body for enters no seed and
 * `absent` hears its id: every wiki naming it then mounts without it, and the mount names it (`missingFloorPlugins`).
 */
export function collectShelfPlugins(
  pins: readonly ShelfPluginPin[],
  read: (cid: string) => Uint8Array | null,
  absent: (pin: ShelfPluginPin) => void = () => {},
): GenesisPluginEntry[] {
  const entries: GenesisPluginEntry[] = [];
  for (const pin of pins) {
    const blob = read(pin.sha256);
    if (!blob) { absent(pin); continue; }
    entries.push({
      id: pin.id, ...(pin.version && { version: pin.version }), sha256: pin.sha256, mimeType: "application/json", blob,
      kind: "recipe-plugin", ...(pin.license && { license: pin.license }),
    });
  }
  return entries;
}
