/**
 * direct-store — run a store command the way a CLI runs it with no vessel standing: hold the store for the act
 * (`ownedStore`) and hand the command that holder's Repo.
 *
 * `direct(runX)(opts)` reads as the command itself, so a suite calls a door exactly as the direct path does. The
 * store is `opts.storageDir` when the suite names one, else this root's own (`larDataDir()`).
 */
import type { Repo } from "@automerge/automerge-repo";
import { ownedStore, vesselPlace } from "../src/owned-store.js";
import { foundingPlace } from "../src/commands/init.js";
import { larDataDir, larSealHome } from "../src/vessel-paths.js";

type Opener = { readonly ownedStore: typeof ownedStore; readonly vesselPlace: typeof vesselPlace; readonly foundingPlace: typeof foundingPlace };

/** `direct` over one copy of the package: a suite that runs built commands opens through the built opener (`direct-built`). */
export const directOver = (open: Opener) =>
  /** A door that reads the charter takes `sealHome`; a suite that names none gets this root's own, as the CLI supplies it. */
  <O extends { readonly repo: Repo }, R, X extends unknown[]>(
    run: (opts: O, ...rest: X) => Promise<R>,
  ): (opts: Omit<O, "repo" | "sealHome"> & { readonly storageDir?: string; readonly sealHome?: string }, ...rest: X) => Promise<R> =>
    async (opts, ...rest) =>
      open.ownedStore(opts.storageDir ?? larDataDir(), "custody" in opts ? await open.foundingPlace(opts as unknown as Parameters<typeof foundingPlace>[0]) : await open.vesselPlace(),
        (repo) => run({ sealHome: larSealHome(), ...opts, repo } as unknown as O, ...rest));

export const direct = directOver({ ownedStore, vesselPlace, foundingPlace });

/** Hold this vessel's own place over `storageDir` for one act, as a direct command holds it. */
export const holdStore = async <T>(storageDir: string, act: (repo: Repo) => Promise<T>): Promise<T> =>
  ownedStore(storageDir, await vesselPlace(), act);
