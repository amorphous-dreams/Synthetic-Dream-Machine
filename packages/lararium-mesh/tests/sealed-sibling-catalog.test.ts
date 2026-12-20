/**
 * sealed-sibling-catalog — one catalog document keeps one bag identity, whether its face stands worn or only lit.
 *
 * A face's own catalog half rests sealed under the shared catalog bag id (`FACE_CATALOG_BAG_ID`) and that face's own key. Today the
 * vessel's map names ONE catalog document, the worn face's. `sealedBagMap`'s `siblingDocs` names a lit sibling's half by the same
 * bag id and the sibling's own face, so a half sealed while its face stood worn opens as it was sealed, with no re-seal:
 *
 *   S1  a half sealed under today's map (its face worn) opens, bytes the same, while another face is worn and this one only lit
 *       (the sibling's own key opens it, never the worn face's), and again once this face is worn after a restart.
 *   S2  the worn face's own key never opens a sibling's half: with the sibling closed (it leaves the list) the document maps to nothing.
 *   S3  the sibling's entry names the shared bag id: no second bag id appears for the same document.
 */
import { describe, expect, it } from "vitest";
import { Repo, type AutomergeUrl, type Chunk, type StorageAdapterInterface, type StorageKey } from "@automerge/automerge-repo";
import { faceProofSubjectRef } from "../src/face-proof-subjects.js";
import { FACE_CATALOG_BAG_ID } from "../src/index.js";
import { answerDocStoreAsks, composeSealedRest, sealedBagMap, vesselDocStoreDoor } from "../src/sealed-rest.js";
import type { RecordSigner } from "../src/sealed-records.js";
import { vessel, world, type Vessel } from "./content-key-fixture.js";

type Session = { readonly id: string; readonly subject: string; readonly signer: RecordSigner };
const NOTE = "the-notes-wiki-recipe-of-the-sibling";
const name = (key: StorageKey): string => key.join("\u0000");
const starts = (key: string, prefix: StorageKey): boolean => key.split("\u0000").slice(0, prefix.length).join("\u0000") === name(prefix);

function adapter(): StorageAdapterInterface & { readonly bytes: Map<string, Uint8Array> } {
  const bytes = new Map<string, Uint8Array>();
  return {
    bytes,
    async load(key) { const got = bytes.get(name(key)); return got ? Uint8Array.from(got) : undefined; },
    async save(key, data) { bytes.set(name(key), Uint8Array.from(data)); },
    async remove(key) { bytes.delete(name(key)); },
    async loadRange(prefix): Promise<Chunk[]> { return [...bytes].filter(([k]) => starts(k, prefix)).map(([k, data]) => ({ key: k.split("\u0000"), data: Uint8Array.from(data) })); },
    async removeRange(prefix) { for (const k of [...bytes.keys()]) if (starts(k, prefix)) bytes.delete(k); },
  };
}

/** One standing of the vessel: `worn` is the face the session wears; `siblings` the lit faces besides it, each with its own holder. */
function stand(inner: StorageAdapterInterface, worn: Vessel, siblings: ReadonlyArray<{ vessel: Vessel; docs: string[] }>, wornDocs: string[]) {
  const subject = (v: Vessel): string => faceProofSubjectRef(v.chain.scope);
  const holders = new Map<string, Vessel>([[subject(worn), worn], ...siblings.map((s) => [subject(s.vessel), s.vessel] as const)]);
  const channel = new MessageChannel();
  const port = (p: MessagePort) => ({ post: (msg: unknown) => p.postMessage(msg), listen: (cb: (msg: unknown) => void) => { const h = (e: MessageEvent) => cb(e.data); p.addEventListener("message", h as never); p.start(); return () => p.removeEventListener("message", h as never); } });
  const vesselSide = port(channel.port1), islandSide = port(channel.port2);
  const asks = new Map<string, { verb: string; session: Session }>();
  answerDocStoreAsks(islandSide, {
    async seal({ bagId, values, ask }) {
      const booked = asks.get(ask.requestId);
      if (!booked) return { refusal: "signer-unavailable" } as never;
      const holder = holders.get(booked.session.subject)!;
      return holder.holder.sealValues({ bagId, values, signer: booked.session.signer });
    },
    // The island opens each value through the holder of the face the vessel names, never the worn face's for another's.
    open: ({ face, ...args }) => (face === undefined ? worn : holders.get(face) ?? worn).holder.openValue(args),
  });
  const map = sealedBagMap({
    face: () => subject(worn),
    bags: () => [FACE_CATALOG_BAG_ID],
    docsOf: (bagId) => (bagId === FACE_CATALOG_BAG_ID ? wornDocs : []),
    siblingDocs: () => siblings.flatMap((s) => s.docs.map((documentId) => ({ documentId, face: subject(s.vessel), bagId: FACE_CATALOG_BAG_ID }))),
  });
  let repo: Repo | null = null;
  const rest = composeSealedRest<Session>({
    inner, bagOf: map.bagOf, bagRecord: map.bagRecord, namesClear: map.names, sessionFace: () => subject(worn),
    openFaces: () => [...holders.keys()],
    door: vesselDocStoreDoor<Session>(() => vesselSide, {
      book: (ask, verb, session) => { asks.set(ask, { verb, session }); return () => asks.delete(ask); },
      idPrefix: "sibling-catalog", faceKeyOf: (subj) => (subj === null ? undefined : subj),
    }),
    flushRepo: async () => { await repo?.flush(); },
  });
  return { rest, map, subject, seat: (r: Repo) => { repo = r; } };
}

describe("a lit sibling's catalog half keeps its bag identity (S1 to S3)", () => {
  it("S1 — a half sealed while its face was worn opens, bytes the same, when that face is only lit, and again worn after a restart", async () => {
    const w = world();
    const a = await vessel(w, "face-a");
    const b = await vessel(w, "face-b");
    const inner = adapter();
    // TODAY'S CODE: face B stands worn, and its half maps under the worn face's one catalog document.
    const names: string[] = [];
    const today = stand(inner, b, [], names);
    const repoT = new Repo({ storage: today.rest.store, network: [] });
    today.seat(repoT);
    const sealed = repoT.create<{ note?: string }>();
    names.push(sealed.documentId);
    const session: Session = { id: "s-b", subject: today.subject(b), signer: b.signer };
    today.rest.wrote(sealed.documentId, session);
    sealed.change((d) => { d.note = NOTE; });
    await repoT.flush();
    await today.rest.store.flush();
    const atRest = new Map([...inner.bytes].filter(([k]) => k.startsWith(sealed.documentId)).map(([k, v]) => [k, Uint8Array.from(v)] as const));
    expect(atRest.size).toBeGreaterThan(0);
    await repoT.shutdown();

    // LIT: face A is worn, face B only lit; the half maps under B's own face, with the shared bag id.
    a.restart(); b.restart();
    const lit = stand(inner, a, [{ vessel: b, docs: [sealed.documentId] }], []);
    expect(lit.map.bagOf(sealed.documentId)).toEqual({ bagId: FACE_CATALOG_BAG_ID, face: lit.subject(b) });
    const repoL = new Repo({ storage: lit.rest.store, network: [] });
    const found = await repoL.find<{ note?: string }>(sealed.documentId as unknown as AutomergeUrl);
    expect(found.doc()?.note).toBe(NOTE);
    await repoL.shutdown();

    // WORN AGAIN after a restart: B stands worn and names its own half; the bytes at rest never moved.
    a.restart(); b.restart();
    const again = stand(inner, b, [{ vessel: a, docs: [] }], [sealed.documentId]);
    expect(again.map.bagOf(sealed.documentId)).toEqual({ bagId: FACE_CATALOG_BAG_ID, face: again.subject(b) });
    const repoA = new Repo({ storage: again.rest.store, network: [] });
    const foundAgain = await repoA.find<{ note?: string }>(sealed.documentId as unknown as AutomergeUrl);
    expect(foundAgain.doc()?.note).toBe(NOTE);
    await repoA.shutdown();
    for (const [key, bytes] of atRest) expect(inner.bytes.get(key), `bytes at ${key.slice(0, 24)} stay as sealed`).toEqual(bytes);
  });

  it("S2 and S3 — a closed sibling's document maps to nothing, and the sibling's entry names the shared bag id alone", async () => {
    const w = world();
    const a = await vessel(w, "face-a");
    const b = await vessel(w, "face-b");
    const inner = adapter();
    const open = stand(inner, a, [{ vessel: b, docs: ["b-half"] }], ["a-half"]);
    expect(open.map.bagOf("b-half")).toEqual({ bagId: FACE_CATALOG_BAG_ID, face: open.subject(b) });
    expect(open.map.bagOf("a-half")).toEqual({ bagId: FACE_CATALOG_BAG_ID, face: open.subject(a) });
    expect(open.map.names("b-half")).toBe(true);
    const closed = stand(inner, a, [], ["a-half"]);
    expect(closed.map.bagOf("b-half")).toBeNull();
    expect(closed.map.names("b-half")).toBe(false);
  });
});
