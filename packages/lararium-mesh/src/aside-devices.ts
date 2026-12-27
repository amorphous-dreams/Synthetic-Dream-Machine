/**
 * aside-devices: the devices a face's fleet set aside, as its edge board last read whole.
 *
 * A face's home asks here before each word it gives or takes. The key a link proves IS the device's own key, the one a set-aside act
 * names, so no gate, session or certificate stands between the two.
 *
 * THE LAST WHOLE READING HOLDS WHILE A BOARD MOVES. Only a raise that stands closes a device here. A device no board names reads as a
 * stranger, and the store's own seats answer for it. The gates stay shut until the first reading lands (`gate-shadow-ring`).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/aside-devices
 */
import { deviceEdgeId } from "./dyad.js";
import type { EdgeReading } from "./edge-kapae.js";

export class AsideDevices {
  readonly #fleets = new Map<string, ReadonlyMap<string, EdgeReading>>();
  /** A fleet's board read whole. */
  landed(fleetRoot: string, readings: ReadonlyMap<string, EdgeReading>): void { this.#fleets.set(fleetRoot, readings); }
  /** Does a raise stand over this device in any fleet read here? */
  holds(device: string): boolean { return [...this.#fleets].some(([root, readings]) => readings.get(deviceEdgeId(root, device))?.stands === true); }
}
