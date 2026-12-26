/**
 * browser-home-dials: one gate dial for each lit home.
 *
 * Each home dials under its own hive wire key and feeds its own backend. One link proves one key, so a link belongs to one
 * home: a link merged over all homes would show a peer which faces share a device.
 *
 * A face's dial stands as the face lights and closes before the face's home darkens. The place's home dials only as the place:
 * its own key and the carriage contract it holds, never a face's chain.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/browser-home-dials
 */
import { GateDial, type DialPresentation, type GateDialOptions } from "@lararium/mesh/gate-dial";
import type { LinkBackend } from "@lararium/mesh/gate-link";
import { wireKey } from "@lararium/mesh/proven-wire";

/** The one gate every home dials. */
export type HomeGate = Omit<GateDialOptions, "presentation" | "key" | "backend" | "seeks">;

export interface HomeDialled {
  /** The home's 32-byte seed. The dial reads its wire key from it at once; the caller keeps and wipes its own copy. */
  readonly seed: Uint8Array;
  readonly backend: LinkBackend;
  readonly presentation: DialPresentation;
  /** Whom this home seeks at the far end, read at each call. */
  readonly seeks?: GateDialOptions["seeks"];
}

/** The other devices a face's own hive seats on its circle. A circle the hive cannot read yet names nobody. */
export async function circleSeeks(hive: { readonly id: string; seats(on: string): Promise<ReadonlyMap<string, unknown>> }, circle: string): Promise<readonly string[]> {
  try { return [...(await hive.seats(circle)).keys()].filter((seat) => seat !== hive.id); } catch { return []; }
}

export interface HomeDials {
  /** Stand a home's dial, uncalled. A home that holds one answers it; no gate answers null. */
  stand(home: string, dialled: HomeDialled): GateDial | null;
  dial(home: string): GateDial | null;
  /** Close a home's dial, then darken the home. */
  darken(home: string): Promise<void>;
  /** A network edge: each dial presents anew. */
  represent(): void;
  close(): Promise<void>;
}

export function browserHomeDials(hives: { darken(key: string): Promise<void> }, gate: HomeGate | null): HomeDials {
  const standing = new Map<string, GateDial>();
  const drop = async (home: string): Promise<void> => {
    const dial = standing.get(home);
    standing.delete(home);
    await dial?.disconnect();
  };
  return {
    stand(home, { seed, backend, presentation, seeks }) {
      if (gate === null) return null;
      let dial = standing.get(home);
      if (!dial) {
        dial = new GateDial({ ...gate, key: wireKey(seed), backend, presentation, ...(seeks ? { seeks } : {}) });
        standing.set(home, dial);
      }
      return dial;
    },
    dial: (home) => standing.get(home) ?? null,
    async darken(home) { await drop(home); await hives.darken(home); },
    represent() { for (const dial of standing.values()) dial.represent(dial.presentation); },
    async close() { await Promise.all([...standing.keys()].map(drop)); },
  };
}
