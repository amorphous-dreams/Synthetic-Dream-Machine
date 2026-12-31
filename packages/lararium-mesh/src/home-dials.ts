/**
 * home-dials: one gate dial for each lit home. A node and a browser both stand this one module.
 *
 * Each home dials under its own hive wire key and feeds its own backend. One link proves one key, so a link belongs to one
 * home: a link merged over all homes would show a peer which faces share a device.
 *
 * A face's dial stands as the face lights and closes before the face's home darkens. The place's home dials only as the place:
 * its own key and the carriage contract it holds, never a face's chain.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/home-dials
 */
import { GateDial, type DialPresentation, type GateDialOptions } from "./gate-dial.js";
import type { LinkHome } from "./gate-link.js";

/** The one gate every home dials. */
export type HomeGate = Omit<GateDialOptions, "presentation" | "key" | "backend" | "seeks">;

/** One home to dial from: the wire key and backend its links ride (`repo-homes` `linkOf`), what it presents, and whom it seeks. */
export interface HomeDialled extends LinkHome {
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
  /** Darken a home once its dial has hung up. The home reads as leaving from the call on, so a light behind it waits for a fresh one. */
  darken(home: string): Promise<void>;
  /** Each dial presents anew. */
  represent(): void;
  /** Network-up or resume: each dial wakes (`GateDial.wake`). */
  wake(options?: { readonly relink?: boolean }): void;
  close(): Promise<void>;
}

export function homeDials(hives: { darken(key: string, after?: Promise<void>): Promise<void> }, gate: HomeGate | null): HomeDials {
  const standing = new Map<string, GateDial>();
  const drop = async (home: string): Promise<void> => {
    const dial = standing.get(home);
    standing.delete(home);
    await dial?.disconnect();
  };
  return {
    stand(home, { key, backend, presentation, seeks }) {
      if (gate === null) return null;
      let dial = standing.get(home);
      if (!dial) {
        dial = new GateDial({ ...gate, key, backend, presentation, ...(seeks ? { seeks } : {}) });
        standing.set(home, dial);
      }
      return dial;
    },
    dial: (home) => standing.get(home) ?? null,
    async darken(home) { const hung = drop(home); await Promise.all([hung, hives.darken(home, hung)]); },
    represent() { for (const dial of standing.values()) dial.represent(dial.presentation); },
    wake(options) { for (const dial of standing.values()) dial.wake(options); },
    async close() { await Promise.all([...standing.keys()].map(drop)); },
  };
}
