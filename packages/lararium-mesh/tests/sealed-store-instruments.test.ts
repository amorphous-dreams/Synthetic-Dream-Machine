/**
 * sealed-store-instruments — A SAVE OR A LOAD THE SEALED REST HOLDS BACK NAMES WHY.
 *
 * Three instruments, each read both ways:
 *   · a save the holder refused (`save-unsealed`) tells `onHeld` the holder's own refusal and its cause, never a bare word;
 *   · a hydrating load that waits tells `onHydrationWait`, once per document, which refusal it waits on and which bag holds it;
 *   · a vessel-held home whose key has not opened (`locked`) refuses `holder-locked` by name: at once where the store does
 *     not hydrate, and named while it waits where it does, opening once the key stands (the restart this wait exists for).
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/owed
 */
import { describe, expect, it } from "vitest";
import { type AutomergeUrl, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import * as A from "@automerge/automerge";
import { faceProofSubjectRef } from "../src/face-proof-subjects.js";
import { composeSealedRest } from "../src/sealed-rest.js";


/** A floor-filed home beside the secret home: it answers the floor's rest key, held until that key stands. */
import { vessel, world } from "./content-key-fixture.js";

const BAG = "lar:///ha.ka.ba/@test/bags/garden-notes";

function memoryAdapter(): StorageAdapterInterface & { readonly bytes: Map<string, Uint8Array> } {
  const bytes = new Map<string, Uint8Array>();
  const name = (key: StorageKey): string => key.join("\u0000");
  const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    bytes,
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> {
      return [...bytes].filter(([key]) => starts(key, prefix)).map(([key, data]) => ({ key: key.split("\u0000"), data: Uint8Array.from(data) }));
    },
    async removeRange(prefix) { for (const key of [...bytes.keys()]) if (starts(key, prefix)) bytes.delete(key); },
  };
}
const unsettled = Symbol("unsettled");

describe("a save the holder refused names the holder's refusal and its cause", () => {
  it("`save-unsealed` reaches onHeld with the refusal and the cause the door gave", async () => {
    const w = world();
    const a = await vessel(w, "a");
    const own = faceProofSubjectRef(a.chain.scope);
    const held: { refusal: string; error?: string; cause?: string }[] = [];
    const rest = composeSealedRest<{ id: string; subject: string }>({
      inner: memoryAdapter(), bagOf: () => ({ bagId: BAG, face: own }), sessionFace: () => own,
      door: { seal: async () => ({ refusal: "writer-not-capable", cause: "the face registers no such bag" }) as never, open: (args) => a.holder.openValue(args) },
      flushRepo: async () => {},
      onHeld: (h) => held.push(h as never),
    });
    const doc = A.change(A.init<{ note?: string }>(), (d) => { d.note = "x"; });
    rest.book.book("2MZ5fCHpbqBkTqmhQ8Gm4hTJ5cDS", { id: "s", subject: own });
    await rest.store.save(["2MZ5fCHpbqBkTqmhQ8Gm4hTJ5cDS", "incremental", "k"], A.save(doc));
    // The notice names the row behind the document (its bag and face) and where the save rests while it waits.
    expect(held).toEqual([{ refusal: "save-unsealed", documentId: "2MZ5fCHpbqBkTqmhQ8Gm4hTJ5cDS", error: "writer-not-capable", cause: "the face registers no such bag", bagId: BAG, face: own, rests: "memory" }]);
  });

  it("CONTROL: a save no session booked names `save-unbooked` alone, with no holder refusal", async () => {
    const own = "face-subject";
    const held: unknown[] = [];
    const rest = composeSealedRest<{ id: string; subject: string }>({
      inner: memoryAdapter(), bagOf: () => ({ bagId: BAG, face: own }), sessionFace: () => own,
      door: { seal: async () => { throw new Error("never asked"); }, open: async () => { throw new Error("never asked"); } },
      flushRepo: async () => {}, onHeld: (h) => held.push(h),
    });
    await rest.store.save(["2MZ5fCHpbqBkTqmhQ8Gm4hTJ5cDS", "incremental", "k"], A.save(A.change(A.init<{ n?: number }>(), (d) => { d.n = 1; })));
    expect(held).toEqual([{ refusal: "save-unbooked", documentId: "2MZ5fCHpbqBkTqmhQ8Gm4hTJ5cDS", bagId: BAG, face: own, rests: "memory" }]);
  });
});

void ({} as AutomergeUrl);
