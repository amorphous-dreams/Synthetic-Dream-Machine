/**
 * face-who — HOW A LINE A PERSON READS NAMES A FACE: `<pet-name>@daemon`. Every face wears a pet name. A face stands as a realm
 * and `daemon` names the daemon wiki inside it, so the word reads as the address and the folder do (`lar://<pet-name>@daemon/…`,
 * `faces/<pet-name>/wikis/daemon`). The key-id form serves machines: an id code keeps, never a line's word.
 *
 * A handle in a line (`h3`) names a fault: this device's label shelf gave that handle no name, or two. Mend the shelf, not the line.
 *
 * Each process and thread seats ONE reader over this device's own label shelf (`speakFacesBy`); the names stay on the device that holds them.
 *
 * Platform-blind: no node: imports, no DOM.
 */
import type { FaceLabel } from "./face-label.js";
import { sha256HexSync } from "./crypto.js";
import { DAEMON_WIKI_SLUG } from "./wiki-recipe.js";

type PetNameReader = (handleIndex: number) => string | null;
let petNameAt: PetNameReader = () => null;

/** Seat this thread's reader of pet names. */
export const speakFacesBy = (read: PetNameReader): void => { petNameAt = read; };

/** The pet name the shelf's labels give one handle; two labels that disagree name nobody. */
export function petNameOn(labels: Iterable<FaceLabel>, handleIndex: number): string | null {
  const names = new Set<string>();
  for (const label of labels) if (label.handleIndex === handleIndex) names.add(label.petname);
  return names.size === 1 ? [...names][0]! : null;
}

/** The word a line speaks for a face. A caller that already read the face's pet name hands it in; the shelf answers for the rest. */
export function faceWho(handleIndex: number, petname?: string | null): string {
  let pet: string | null = petname?.trim() ? petname : null;
  if (pet === null) try { pet = petNameAt(handleIndex); } catch { /* a shelf that reads nothing gives no name */ }
  return pet === null ? `h${handleIndex}` : `${pet}@${DAEMON_WIKI_SLUG}`;
}

/**
 * THE KEY-ID A PERSON'S TRAIL STANDS UNDER (`lar:///ha.ka.ba/shrine/daemon/<key-id>`), off the face's lineage name (its persona KEL's
 * prefix): public, one per face on every device that wears it, and standing through a turn of its keys. Hex, since a prefix parts
 * two names by letter case alone, which some disks cannot. A PersonaGroup's id never stands here: it names the face's private planes.
 */
export const trailKeyOf = (lineage: string): string => sha256HexSync(lineage).slice(0, 12);

/** The word a line speaks for a face a record names by its handle (`h3`, or a typed `3`); any other word stands as it came. */
export function handleWho(handle: string): string {
  const at = /^h?(\d+)$/.exec(handle)?.[1];
  return at === undefined ? handle : faceWho(Number(at));
}
