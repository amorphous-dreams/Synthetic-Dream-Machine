/**
 * devices-on-pages: the devices of each face a page wears, drawn on that face's pages and drawn again as its own record of them moves.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/lost-device
 */
import type { Repo } from "@lararium/mesh/automerge-repo";
import { listedDevices, type DevicesHere, EdgeDeviceError } from "@lararium/keyhive/lost-device";
import { DEVICES_STATE_VERB } from "@lararium/tw5";
import { browserFaceDevices } from "./browser-face-devices.js";
import { keptOverlays } from "./browser-fleet-root.js";

export interface DevicesOnPages {
  /** The devices of a face lit here, read now, and the prefix its card answers to. */
  read(face: string): Promise<{ readonly prefix: string; readonly devices: DevicesHere }>;
  /** Draw them on that face's pages, or on one page alone. */
  draw(face: string, session?: string): void;
  stop(): void;
}

export function devicesOnPages(at: {
  readonly idbName: string; readonly repo: Repo;
  /** The island this vessel's persona-KEL board keys on. */
  readonly kelIsland: string;
  readonly paint: (face: string, verb: string, args: Record<string, unknown>, session?: string) => void;
}): DevicesOnPages {
  const { idbName, repo, kelIsland, paint } = at, heard = new Map<string, () => void>();
  let stopped = false;
  const read = async (face: string) => {
    const overlay = (await keptOverlays(idbName))[face];
    if (!overlay) throw new EdgeDeviceError("that face rests on no record of this browser, so its devices read from no list here.");
    return browserFaceDevices({ idbName, repo, group: face, overlay, kelIsland });
  };
  const draw = (face: string, session?: string): void => {
    void read(face).then(({ devices }) => {
      if (stopped) return;
      if (!heard.has(face)) {
        const moved = (): void => { draw(face); };
        devices.record.on("change", moved);
        heard.set(face, () => { devices.record.off("change", moved); });
      }
      paint(face, DEVICES_STATE_VERB, { devices: listedDevices(devices) }, session);
    }).catch((err: unknown) => { console.warn(`[devices] the devices of this face stay undrawn: ${err instanceof Error ? err.message : String(err)}`); });
  };
  return { read, draw, stop: () => { stopped = true; for (const end of heard.values()) end(); heard.clear(); } };
}
