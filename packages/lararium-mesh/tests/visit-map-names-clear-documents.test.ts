/**
 * visit-map-names-clear-documents — THE MAP A VISIT ASKS NAMES A CLEAR DOCUMENT TOO (lar:///ha.ka.ba/lares/api/pono/lar-uri, `lar://B@notes/x`).
 *
 * A shared wiki's working layer rests clear under the custody narrowing, so `holdsSealed` reads it as not held even after the island
 * announced its slot: a visit that asked it refused every shared wiki (`cross-face-wiki-unreached`: the vessel's map names no document).
 * `namesDocument` reads the map the visit means: sealed, mapped, or named clear.
 */
import { describe, expect, test } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { SealedDocumentStore } from "../src/sealed-doc-store.js";
import { answerRestAsk, type CapabilityRecord } from "../src/capability-record.js";
import { vesselRestAsker } from "../src/sealed-rest.js";

function memoryAdapter(): StorageAdapterInterface {
  const bytes = new Map<string, Uint8Array>();
  const k = (key: StorageKey) => key.join("\u0000");
  return {
    load: async (key) => bytes.get(k(key)),
    save: async (key, data) => { bytes.set(k(key), data); },
    remove: async (key) => { bytes.delete(k(key)); },
    loadRange: async (prefix) => [...bytes].filter(([key]) => key.startsWith(k(prefix))).map(([key, data]) => ({ key: key.split("\u0000"), data }) as Chunk),
    removeRange: async (prefix) => { for (const key of [...bytes.keys()]) if (key.startsWith(k(prefix))) bytes.delete(key); },
  };
}

const CLEAR_BAG = "lar:///ha.ka.ba/wikis/notes/working";

function clearStore() {
  const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
  // A vessel that holds a roster (`namesClear`) and maps no bag sealed: every working layer rests clear.
  const roster = new Set<string>();
  const store = new SealedDocumentStore({
    inner: memoryAdapter(), bagOf: () => null, sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse,
    namesClear: (id: string) => roster.has(id),
  } as never);
  return { store, roster };
}

describe("a visit's map names a document the vessel carries clear", () => {
  test("RED: an announced clear working layer reads as not sealed, and as named; a document never announced reads as neither", async () => {
    const { store, roster } = clearStore();
    new Repo({ storage: store, network: [] });
    const announced = "DocAnnouncedClear1111111111";
    const stranger = "DocNeverNamed2222222222222";
    roster.add(announced);
    store.nameDocument(announced, CLEAR_BAG);
    expect(await store.holdsSealed(announced), "the sealed reading cannot name a clear document: the live gap").toBe(false);
    expect(await store.namesDocument(announced)).toBe(true);
    expect(await store.namesDocument(stranger), "a document no map names stays unnamed, so a visit refuses it by name").toBe(false);
  });

  test("the rest ask answers a named reading beside the sealed one, and a vessel with no door refuses by name", async () => {
    const { store, roster } = clearStore();
    new Repo({ storage: store, network: [] });
    roster.add("DocAnnouncedClear1111111111");
    const caps: CapabilityRecord = { restsSealed: (id) => store.holdsSealed(id), restsNamed: (id) => store.namesDocument(id) };
    expect(await answerRestAsk(caps, { requestId: "r1", documentId: "DocAnnouncedClear1111111111", reads: "named" })).toMatchObject({ named: true });
    expect(await answerRestAsk(caps, { requestId: "r2", documentId: "DocAnnouncedClear1111111111" })).toMatchObject({ sealed: false });
    expect(await answerRestAsk({ restsSealed: caps.restsSealed }, { requestId: "r3", documentId: "x", reads: "named" })).toMatchObject({ refused: "rest-unread" });
  });

  test("the island's named asker round-trips the vessel's named answer, and the sealed asker keeps reading sealed", async () => {
    const { store, roster } = clearStore();
    new Repo({ storage: store, network: [] });
    roster.add("DocAnnouncedClear1111111111");
    const caps: CapabilityRecord = { restsSealed: (id) => store.holdsSealed(id), restsNamed: (id) => store.namesDocument(id) };
    // One in-process port: the island's post reaches the vessel's answer, whose reply reaches the island's listener.
    const listeners = new Set<(m: unknown) => void>();
    const port = {
      post: (msg: unknown) => { void answerRestAsk(caps, msg as never).then((reply) => { for (const l of listeners) l(reply); }); },
      listen: (cb: (m: unknown) => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; },
    };
    const named = vesselRestAsker(port, { idPrefix: "t-named", reads: "named" });
    const sealed = vesselRestAsker(port, { idPrefix: "t-sealed" });
    expect(await named("DocAnnouncedClear1111111111")).toBe(true);
    expect(await sealed("DocAnnouncedClear1111111111")).toBe(false);
  });
});
