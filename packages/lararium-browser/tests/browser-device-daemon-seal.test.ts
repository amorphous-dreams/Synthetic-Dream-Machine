/**
 * browser-device-daemon-seal — the browser files its per-device daemon documents as the node does (operator ruling:
 * idempotent-by-intent and isomorphic-by-intent parity between all vessel types).
 *
 * Both vessels read a document's held bag through one order (`vesselHeldBagOf`: the device table by owner, then the held
 * homes) over one table (`deviceDaemonDocs`). The floor's slot seals under the vessel's key whatever the lit state; a group's
 * slot seals under its own face's key and waits held under any other lit state (never the vessel's key, never another face's);
 * a restart that reads the same registries files every document the same way, and the floor's slot reads back. The floor's
 * slot takes its name in the place's daemon document and seals under the floor's rest key, with no secret home standing.
 *
 * RED (the browser's former shape): every daemon device slot filed beside the control document under the vessel's key, so a
 * face's daemon memory never sealed under that face.
 */
import { VESSEL_STATE_HOME } from "@lararium/mesh/vessel-state";
import { describe, expect, test } from "vitest";
import { Repo, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { SealedDocumentStore } from "@lararium/mesh/sealed-doc-store";
import { bindSecretHomeRest } from "@lararium/mesh/secret-home";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type LitDeviceFace } from "@lararium/mesh/device-daemon-docs";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { browserDeviceFiling } from "../src/browser-device-filing.js";

const WORKING = wikiSlotUri("daemon", "working");
const G1 = "group-one";
const F1 = "11111111-1111-4111-8111-111111111111";
const FACE1 = "face-subject-one";
const LIT: LitDeviceFace = { group: G1, relation: F1, face: FACE1 };
const UNLIT: LitDeviceFace = { group: null, relation: null, face: null };
const slot = (group: string) => `${VESSEL_STATE_HOME}/daemon-slot/working/${encodeURIComponent(group)}`;
/** This browser's floor key, as `standBrowserFloorKey` derives it from its `floor-rest` seed. */

/** The browser vessel's composition: its sealed rest over the vessel's OWN filing (`browserDeviceFiling`, which
 *  `openBrowserVessel` composes), so a filing the vessel changes moves this suite with it. */
function browserVessel(inner: StorageAdapterInterface) {
  let repo!: Repo;
  let lit: LitDeviceFace = UNLIT;
  const filing = browserDeviceFiling({ repo: () => repo, litDevices: () => [lit] });
  const refuse = async () => ({ refusal: "signer-unavailable" }) as never;
  const store = new SealedDocumentStore({ inner, bagOf: (id) => filing.bagOf(id), sessionFace: () => null, sessionOf: () => null, seal: refuse, open: refuse, waitOverSealed: true, hydrates: false });
  repo = new Repo({ storage: store, network: [] });
  bindSecretHomeRest(repo, filing.secretHomes.rest((id) => store.holdsSealed(id), () => { store.mapMoved(); void store.reseal(); }));
  return {
    repo, homes: filing.secretHomes, device: filing.deviceDocs,
    bagOf: (id: string, face: LitDeviceFace) => { const prior = lit; lit = face; try { return filing.bagOf(id) ?? undefined; } finally { lit = prior; } },
  };
}

function control(entries: Record<string, string>): LarDoc {
  const doc = emptyLarDoc();
  for (const [title, id] of Object.entries(entries)) doc.tiddlers[title] = storedLarRecord(title, { text: `automerge:${id}` }, "test");
  return doc as LarDoc;
}

function memoryAdapter(): StorageAdapterInterface & { readonly bytes: Map<string, Uint8Array> } {
  const bytes = new Map<string, Uint8Array>();
  const name = (key: StorageKey): string => key.join("\u0000");
  const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);
  return {
    bytes,
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> { return [...bytes].filter(([k]) => starts(k, prefix)).map(([k, data]) => ({ key: k.split("\u0000"), data: Uint8Array.from(data) })); },
    async removeRange(prefix) { for (const k of [...bytes.keys()]) if (starts(k, prefix)) bytes.delete(k); },
  };
}

/**
 * THE LIT SET AT ITS SMALLEST (parity, operator ruling 2026-11-09): the browser vessel files through the node's one table
 * with a set of one. Its lit face's slot seals under that face; a sibling face's slot, which no browser lights, waits held.
 */
describe("the browser's lit set holds one face", () => {
  test("LS-B1 — a set of one files its own face's slot under that face and a sibling's slot held, as the node's table does", () => {
    const vessel = browserVessel(memoryAdapter());
    vessel.device.readState(control({ [slot(G1)]: "g1-doc", [slot("group-two")]: "g2-doc" }));
    expect(vessel.bagOf("g1-doc", LIT)).toEqual({ bagId: WORKING, face: FACE1 });
    expect(vessel.bagOf("g2-doc", LIT)).toEqual({ bagId: WORKING, face: null });
  });
});
