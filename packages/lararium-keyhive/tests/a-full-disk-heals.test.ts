/** Mara's disk fills under the hive itself: at each sealed piece, or at every write. She frees some space, saves again, and both saves read back. */
import { expect, test } from "vitest";
import { openRepo, type Repo } from "@lararium/mesh/automerge-repo";
import type { PieceRest } from "@lararium/mesh/piece-trade";
import { Hive } from "../src/hive.js";
import { HiveBackend, type Fold } from "../src/hive-backend.js";

type Note = { words: Record<string, string> };
const FULL = "ENOSPC: no space left on device";

/** One vessel's disk: pieces, keys, locks and folds. `full` names the part that takes no byte. */
class Disk {
  full: "pieces" | "all" | null = null;
  writes = 0;
  readonly #pieces = new Map<string, Map<string, Uint8Array>>();
  readonly #locks: [string, string][] = [];
  readonly #folds = new Map<string, Fold[]>();
  #keys: Uint8Array | null = null;
  #room(part?: "pieces"): void { if (this.full === part || this.full === "all") throw new Error(FULL); }
  async stand(): Promise<Repo> {
    const at = (store: string): Map<string, Uint8Array> => this.#pieces.get(store) ?? this.#pieces.set(store, new Map()).get(store)!;
    const rest: PieceRest = { names: async (s) => [...at(s).keys()], read: async (s, n) => at(s).get(n) ?? null, write: async (s, n, p) => { this.#room("pieces"); this.writes += 1; at(s).set(n, Uint8Array.from(p)); }, drop: async (s) => { this.#pieces.delete(s); } } as PieceRest;
    const hive = await Hive.open({ seed: async () => new Uint8Array(32).fill(7), rest: { read: async () => this.#keys, swap: async (next) => { this.#room(); this.#keys = Uint8Array.from(next); } } });
    const folds = { read: async (s: string) => this.#folds.get(s) ?? [], write: async (s: string, fold: Fold) => { this.#folds.set(s, [...this.#folds.get(s) ?? [], fold]); }, drop: async (s: string) => { this.#folds.delete(s); } };
    return openRepo({ backend: new HiveBackend({ hive, rest, folds, locks: { all: async () => [...this.#locks], add: async (store, lock) => { this.#locks.push([store, lock]); } }, fault: () => {} } as ConstructorParameters<typeof HiveBackend>[0]) });
  }
}

for (const part of ["pieces", "all"] as const) {
  test(`${part}: a save the full disk refused rests with the next one, written once, and both read back after a restart`, async () => {
    const disk = new Disk(), repo = await disk.stand(), note = await repo.create<Note>({ words: {} });
    await note.change((doc) => { doc.words["first"] = "kept"; });
    await repo.flush();
    disk.full = part;
    const refused = await note.change((doc) => { doc.words["seed"] = "one"; }).then(() => "rested", String);
    expect(refused).toContain("ENOSPC");
    expect(await note.change((doc) => { doc.words["leaf"] = "two"; }).then(() => "rested", String)).toContain("ENOSPC");
    disk.full = null;
    disk.writes = 0;
    await note.change((doc) => { doc.words["leaf"] = "two"; });
    await repo.flush();
    expect(disk.writes, "one piece for each save").toBe(2);
    expect({ ...note.doc()!.words }).toEqual({ first: "kept", seed: "one", leaf: "two" });
    const after = await (await disk.stand()).find<Note>(note.url);
    expect({ ...after.doc()!.words }).toEqual({ first: "kept", seed: "one", leaf: "two" });
  });
}
