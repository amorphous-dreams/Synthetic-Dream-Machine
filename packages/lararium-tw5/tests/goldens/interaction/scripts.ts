/** The interaction goldens: scripts of acts over a frozen world, read from the files beside this one (README.md). */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const GOLDENS_DIR = path.dirname(new URL(import.meta.url).pathname);

export interface GoldenWorld {
  readonly tiddlers: readonly Record<string, string | string[]>[];
  readonly story: readonly string[];
  readonly root: string;
}
export interface GoldenScript {
  readonly golden: string;
  readonly pins: string;
  readonly world?: GoldenWorld;
  readonly surfaces?: Readonly<Record<string, { readonly world: GoldenWorld }>>;
  readonly steps: readonly Record<string, unknown>[];
}

/** Every script beside this file, by file name: derived from the directory, never enumerated. */
export function goldenScripts(): { file: string; script: GoldenScript }[] {
  return readdirSync(GOLDENS_DIR).filter((f) => /^\d\d-.*\.json$/.test(f)).sort()
    .map((file) => ({ file, script: JSON.parse(readFileSync(path.join(GOLDENS_DIR, file), "utf8")) as GoldenScript }));
}

export interface RunHooks {
  /** Move the faked clock (the coalesce window) and let TW5's change beat settle. */
  readonly advance: () => Promise<void>;
  /** Let TW5's change beat settle with no timer moved (so no frame flushes). */
  readonly settle: () => Promise<void>;
}
