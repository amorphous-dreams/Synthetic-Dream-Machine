import { expect, test } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { faceAtomKeyFromSeed } from "@lararium/mesh/face-atom";
import { makeOfferShowReactor, type VerbContext } from "@lararium/tw5";
import { seatedCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { faceAsks } from "../src/face-ask.js";
import { faceOffer } from "../src/face-offer.js";
import { lightAFace } from "../src/house-verbs.js";
import { offerBoardOver } from "../src/house-reads.js";

const WORKING = "lar:///ha.ka.ba/wikis/herm/working", TITLE = "lar:///ha.ka.ba/lares/docs/pono/face-offer";

test("each face offers its own page under its own offer key", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  try {
    const nexus = (await seatedCharter({ seats: 3, threshold: 1 })).aid;
    const atoms = [1, 2].map((n) => faceAtomKeyFromSeed(new Uint8Array(32).fill(n), "aa".repeat(32)));
    const faces = atoms.map((atom, handleIndex) => ({ atom: { key: atom.key }, handleIndex }));
    const stores = await Promise.all(faces.map(async (_, i) => {
      const composite = new CompositeStore(), store = new AutomergeDocStore(await repo.create(emptyLarDoc()), WORKING);
      await composite.addLayer({ bagId: WORKING, store, writable: true });
      await store.put({ tiddler: { title: TITLE, text: `words-${i}` } }, { kind: "tw-local", instanceId: "test" });
      return composite;
    }));
    const asks = faceAsks({ placeVerifyingKey: "f".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
    const board = offerBoardOver(repo), reads = { nexus: async () => nexus, canon: async () => null, board };
    const offer = faceOffer(asks, (face) => {
      const i = face.handleIndex!;
      return { ...reads, composite: stores[i]!, tw5: {} as never, signer: () => async () => ({ key: atoms[i]!.key, sign: atoms[i]!.sign }) };
    });
    const context = (presenter: string) => ({ presenter, cap: async () => ({ ok: true }), invocation: { requestId: "r", action: "offer-make" } } as unknown as VerbContext);
    const made = await Promise.all(faces.map((face) => offer({ bag: "lararium", titles: [TITLE] }, context(face.atom.key))));
    expect(made).toEqual([expect.objectContaining({ ok: true, landed: true }), expect.objectContaining({ ok: true, landed: true })]);
    const show = makeOfferShowReactor(reads);
    for (let i = 0; i < faces.length; i++) {
      expect(await show({ cid: made[i]!["cid"] }, context(faces[i]!.atom.key))).toMatchObject({ offerer: atoms[i]!.key, diffs: [{ title: TITLE, fields: expect.arrayContaining([expect.objectContaining({ field: "text", offered: `words-${i}` })]) }] });
    }
    await expect(offer({ bag: "lararium", titles: [TITLE] }, context(""))).rejects.toMatchObject({ reason: "waking-floor" });
  } finally { await repo.shutdown(); }
});
