/**
 * face-on-disk — whether a face stands in the bootstrap on disk, the sentinel a vessel reads at its boot.
 *
 * The stand door and the standing report both decide from this one reading, so neither says what the other denies.
 * Meme: lar:///ha.ka.ba/lares/cli/vessel-door
 */
import { bootFaceStands, readSocialBootstrap } from "@lararium/node/door";

export function faceStandsOnDisk(bootstrap: string): boolean {
  try {
    return bootFaceStands(readSocialBootstrap(bootstrap));
  } catch { return false; }
}
