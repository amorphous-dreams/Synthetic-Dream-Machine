/**
 * kahua-door — the node's door onto a face's kahua stage: the pin the face's founding act signs (the door holds no pin act
 * of its own), the cap and the grant before every lift and withdraw, the proposal on the intents plane, and the facet the stage rides to the face's sessions.
 *
 * Each red stands beside a CONTROL through the same door. Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { describe, expect, test } from "vitest";
import * as Automerge from "@automerge/automerge";
import { generateAutomergeUrl, interpretAsDocumentId, type AutomergeUrl, type DocHandle } from "@automerge/automerge-repo";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { KAHUA_BAG } from "@lararium/mesh/wiki-recipe";
import { KAHUA_PLANE, kahuaBodyDigest, kahuaPlaneUrl, kahuaStageDocUrl, buildKahuaProposal } from "@lararium/mesh/kahua-stage";
import { isFaceScopedBag, personaBagIdFor, personaSiblingBagIds } from "@lararium/mesh/persona-scope";
import { personaMembershipEntries } from "@lararium/mesh/persona-planes";
import { SessionDocumentView } from "@lararium/mesh/session-document-view-door";
import { emptyLarDoc, tiddlerText, type LarDoc } from "@lararium/mesh/base-doc";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { FACE_PLANE } from "@lararium/mesh/face-relation";
import { kahuaMemeDigest, readKahuaStagedMeme } from "@lararium/mesh/kahua-staged";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryRecordsOfGroup, intentId, writeIntentEntry } from "@lararium/mesh/intent-entry";
import { materializeSharedLarDoc } from "@lararium/mesh/deterministic-doc";
import { makeHandLineage, signsAtEpoch } from "@lararium/mesh/hand-lineage";
import { personaActRecordsOfGroup, signFoundingLog, writePersonaAct } from "@lararium/mesh/persona-act-board";
import { projectPersonaLog } from "@lararium/mesh/persona-act";
import { storedLarRecord } from "@lararium/mesh/stored-record";
import { signKahuaActBody, kahuaActBody, type KahuaActBody } from "@lararium/mesh/kahua-stage";
import { deserializeCarrier } from "@lararium/tw5";
import { normalizeMemeSource } from "@lararium/tw5/meme-normalize";
import { kahuaDoor, KahuaRefused, type KahuaDoorPorts } from "../src/kahua-door.js";
import { storeVerbNeedsWard } from "../src/ward-credential.js";
import { bridgeBooks, faceFleetFacets, faceFleetViews } from "../src/face-fleet-view.js";
import { testVesselTag } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const who = async (n: number) => {
  const seed = new Uint8Array(32).fill(n);
  return { key: await ed25519VerifyingKeyFromSeed(seed), sign: ed25519SignerFromSeed(seed) };
};
const GROUP = "kahua-scratch-face";
const RELATION = "6f1c2b9e-4d3a-4e5f-8a7b-0c1d2e3f4a5b";

/**
 * A face as its founding leaves it: the founding log (`signFoundingLog`) names its planes, and `pinned` (the default) adds the
 * kahua stage beside the intents plane under the same root, as `landFaceGenesis` signs it for every founding, node or browser.
 * `pinned: false` stands a log whose founding act named no stage: no act after the founding pins one.
 */
async function face(opts: { readonly pinned?: boolean } = {}) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const root = await who(7), atomA = await who(8), atomB = await who(9);
  const lineage = makeHandLineage([{ epoch: 0, signers: [root.key], threshold: 1 }])!;
  const persona = await repo.create<LarDoc>(emptyLarDoc()), intents = await repo.create<LarDoc>(emptyLarDoc());
  const pinned = opts.pinned !== false;
  const acts = await signFoundingLog({ group: GROUP, personaKelPrefix: "E".repeat(44), rootCommitment: "c", epoch: 0,
    planes: { persona: persona.url, intents: intents.url, [FACE_PLANE]: RELATION, ...(pinned ? { [KAHUA_PLANE]: kahuaStageDocUrl(GROUP) } : {}) }, deviceKey: atomA.key, edgeDigest: "d", vesselTag: await testVesselTag(1, GROUP, atomA.key) }, root);
  if (pinned) await materializeSharedLarDoc(repo, kahuaStageDocUrl(GROUP), "kahua:stage");
  await persona.change((d) => { for (const a of acts) writePersonaAct(d, a); });
  const roots = { n: 0 };
  // THE FACE'S LOCAL CANON bags/daemon-<F>: every lift reads its staged tiddler here (the first crossing, unsigned).
  const canon = await repo.create<LarDoc>(emptyLarDoc());
  /** Stage a tiddler into the local canon as put lands a plain record, and answer the lift's name for it: title and content digest. */
  const st = async (title: string, text: string, fields: Record<string, string> = {}): Promise<{ title: string; digest: string }> => {
    await canon.change((d) => { d.tiddlers[title] = storedLarRecord(title, { ...fields, text }, "put"); });
    return { title, digest: kahuaMemeDigest({ text, fields }) };
  };
  const ports = (over: Partial<KahuaDoorPorts> = {}): KahuaDoorPorts => ({
    repo, group: GROUP, verbs: faceIntentVerbs(),
    projection: () => projectPersonaLog(personaActRecordsOfGroup(persona.doc(), GROUP), { group: GROUP, lineage, authorize: () => true }),
    epoch: () => 0, currentSigner: (key) => key === root.key, atom: atomA, intents,
    rootSigner: async () => { roots.n++; return root; }, cap: async () => ({ held: true }),
    session: () => "cli-session-1",
    faceCanon: async (relation) => (relation === RELATION ? canon : null),
    ...over,
  });
  return { repo, root, atomA, atomB, persona, intents, ports, lineage, roots, canon, st };
}
const planeActs = (persona: DocHandle<LarDoc>, url?: string) =>
  personaActRecordsOfGroup(persona.doc(), GROUP).filter((r) => (r as { body: Record<string, unknown> }).body["plane"] === KAHUA_PLANE && (url === undefined || (r as { body: Record<string, unknown> }).body["url"] === url));
/** Device B's replica of the face's log and intents, offline from A until a test merges them. */
async function replicaB(f: Awaited<ReturnType<typeof face>>, over: Partial<KahuaDoorPorts> = {}) {
  const repoB = openRepo({ backend: new MemoryBackend() });
  const personaB = await repoB.import<LarDoc>(Automerge.save(f.persona.doc()!), { docId: f.persona.documentId });
  const intentsB = await repoB.import<LarDoc>(Automerge.save(f.intents.doc()!), { docId: f.intents.documentId });
  const door = kahuaDoor(f.ports({ repo: repoB, intents: intentsB, atom: f.atomB,
    projection: () => projectPersonaLog(personaActRecordsOfGroup(personaB.doc(), GROUP), { group: GROUP, lineage: f.lineage, authorize: () => true }),
    ...over }));
  return { repoB, personaB, door };
}

describe("the stage pin rides the face's founding act alone", () => {
  test("RED: the door holds no pin act: no mint, no catalog register port, so nothing outside the founding names the stage; CONTROL: the founding pinned the face's derived stage once, and a joining replica reads the same pin", async () => {
    const f = await face();
    expect("mint" in kahuaDoor(f.ports())).toBe(false);
    expect("register" in f.ports()).toBe(false);
    expect(planeActs(f.persona, kahuaStageDocUrl(GROUP))).toHaveLength(1);
    expect(kahuaPlaneUrl(f.ports().projection(), GROUP)).toBe(kahuaStageDocUrl(GROUP));
    expect(planeActs((await replicaB(f)).personaB, kahuaStageDocUrl(GROUP))).toHaveLength(1);
    expect(f.roots.n).toBe(0);
  });

  test("RED: an unpinned face refuses a lift and a list by naming the absent pin (`kahua-unpinned`), opening no root", async () => {
    const f = await face({ pinned: false });
    await expect(kahuaDoor(f.ports()).lift({ ...(await f.st("t", "x")), taint: [], sources: [{ title: "d", revision: "r" }] })).rejects.toThrow(/kahua-unpinned/);
    await expect(kahuaDoor(f.ports()).list()).rejects.toBeInstanceOf(KahuaRefused);
    expect(f.roots.n).toBe(0);
  });

  test("RED: the node's door module carries no boot pin: a boot only adopts the pinned plane act; CONTROL: the door itself still exports", async () => {
    const door = await import("../src/kahua-door.js");
    expect(Object.keys(door)).not.toContain("pinKahuaAtBoot");
    expect(typeof door.kahuaDoor).toBe("function");
  });
});

describe("the lift and withdraw doors", () => {
  const src = [{ title: "daemon/t", revision: "r1" }];
  test("a plane read folds only verified heads and leaves the stage document unmoved", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    expect(await door.list()).toEqual([]);
    expect(await door.get("unknown")).toBeNull();
    const lifted = await door.lift({ ...(await f.st("t", "body")), taint: [], sources: src });
    const heads = Automerge.getHeads(f.persona.doc()!);
    expect((await door.get("t"))?.heads[0]).toMatchObject({ cid: lifted.cid, text: "body" });
    expect((await door.list()).map((item) => item.title)).toEqual(["t"]);
    expect(Automerge.getHeads(f.persona.doc()!)).toEqual(heads);
  });
  test("RED: a lift without the operator's grant refuses by name, and the atom's hand (the AI seat) never stands in for it; CONTROL: the root lifts", async () => {
    const f = await face();
    await expect(kahuaDoor(f.ports({ rootSigner: async () => { throw new Error("custody locked"); } })).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/operator-grant-absent/);
    await expect(kahuaDoor(f.ports({ rootSigner: async () => f.atomA })).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/operator-grant-absent/);
    const lifted = await kahuaDoor(f.ports()).lift({ ...(await f.st("t", "x")), taint: [], sources: src });
    expect((await kahuaDoor(f.ports()).get("t"))?.heads[0]?.cid).toBe(lifted.cid);
  });

  test("a control-shaped title remains content in the selected kahua store", async () => {
    const f = await face();
    for (const title of ["lar:///ha.ka.ba/bags/daemon/outcomes/req-1", "lar:///ha.ka.ba/bags/daemon/summons/r1"]) {
      await kahuaDoor(f.ports()).lift({ ...(await f.st(title, "x")), taint: [], sources: src });
    }
    expect((await kahuaDoor(f.ports()).list()).map((i) => i.title)).toEqual([
      "lar:///ha.ka.ba/bags/daemon/outcomes/req-1", "lar:///ha.ka.ba/bags/daemon/summons/r1",
    ]);
  });

  test("RED: the lōkahi cap gates apart from the grant: no island reads it, or the face does not hold it, and the lift refuses; CONTROL: held, it lifts", async () => {
    const f = await face();
    await expect(kahuaDoor(f.ports({ cap: null })).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/lokahi-cap-unread/);
    await expect(kahuaDoor(f.ports({ cap: async () => ({ held: false, reason: "not a member" }) })).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/lokahi-cap-absent/);
    await expect(kahuaDoor(f.ports({ cap: async () => ({ held: false }) })).withdraw("a".repeat(64))).rejects.toThrow(/lokahi-cap-absent/);
    expect((await kahuaDoor(f.ports()).list())).toEqual([]);
    await kahuaDoor(f.ports()).lift({ ...(await f.st("t", "x")), taint: [], sources: src });
    expect((await kahuaDoor(f.ports()).list()).map((i) => i.title)).toEqual(["t"]);
  });

  test("RED: a lift carrying no taint list refuses; CONTROL: an explicit empty taint list lifts, and the staged tiddler rides as a source even where the hand names none", async () => {
    const f = await face();
    await expect(kahuaDoor(f.ports()).lift({ ...(await f.st("t", "x")), sources: src } as never)).rejects.toThrow(/taint/);
    const lifted = await kahuaDoor(f.ports()).lift({ ...(await f.st("t", "x")), taint: [], sources: [] });
    expect((await kahuaDoor(f.ports()).get("t"))?.heads[0]).toMatchObject({ cid: lifted.cid, sources: [{ title: "t", revision: `staged:${kahuaMemeDigest({ text: "x", fields: {} })}` }] });
  });

  test("RED: a lift whose parent is not the head surfaces a sibling; CONTROL: a lift naming no parent supersedes the standing head", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const v1 = await door.lift({ ...(await f.st("t", "v1")), taint: [], sources: src });
    const v2 = await door.lift({ ...(await f.st("t", "v2")), taint: [], sources: src });
    expect(v2.parent).toBe(v1.cid);
    expect(await door.get("t")).toMatchObject({ status: "standing", heads: [{ cid: v2.cid }] });
    const stale = await door.lift({ ...(await f.st("t", "v2-elsewhere")), taint: [], sources: src, parent: v1.cid });
    const read = await door.get("t");
    expect(read?.status).toBe("siblings");
    expect(read?.heads.map((h) => h.cid).sort()).toEqual([v2.cid, stale.cid].sort());
    await expect(door.lift({ ...(await f.st("t", "v3")), taint: [], sources: src })).rejects.toThrow(/siblings/);
  });

  test("RED: a withdraw drops the item from list and get while history keeps it; CONTROL: a withdraw naming no held revision refuses", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const lifted = await door.lift({ ...(await f.st("t", "x")), taint: [], sources: src });
    await expect(door.withdraw("b".repeat(64))).rejects.toThrow(/withdraw-unknown/);
    await door.withdraw(lifted.cid);
    expect(await door.list()).toEqual([]);
    expect(await door.get("t")).toBeNull();
    expect(await door.history("t")).toMatchObject([{ cid: lifted.cid, withdrawn: true }]);
    // A second device reading the synced stage reads the same.
    expect(await kahuaDoor(f.ports({ atom: f.atomB })).list()).toEqual([]);
  });
});

describe("the lift names a staged tiddler (two crossings: working -> daemon-<F> unsigned, daemon-<F> -> kahua-<F> signed)", () => {
  const src = [{ title: "daemon/t", revision: "r1" }];
  test("RED: a lift naming a tiddler bags/daemon-<F> never held refuses kahua-lift-unstaged, signs nothing and opens no root", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    await expect(door.lift({ title: "never-staged", digest: kahuaMemeDigest({ text: "typed by a hand", fields: {} }), taint: [], sources: src })).rejects.toThrow(/^kahua-lift-unstaged: /);
    expect(f.roots.n).toBe(0);
    expect(await door.list()).toEqual([]);
    // No local canon open at all (a direct act) refuses by the same name, never a body from the hand.
    const { faceCanon: _none, ...direct } = f.ports();
    await expect(kahuaDoor(direct).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/^kahua-lift-unstaged: /);
    await expect(kahuaDoor(f.ports({ faceCanon: async () => null })).lift({ ...(await f.st("t", "x")), taint: [], sources: src })).rejects.toThrow(/^kahua-lift-unstaged: /);
    // A body the hand slips beside the name rides nowhere: the door lifts the staged tiddler's own body.
    const named = await f.st("t", "staged body");
    await door.lift({ ...named, text: "a body the hand typed", taint: [], sources: src } as never);
    expect((await door.get("t"))?.heads[0]?.text).toBe("staged body");
  });

  test("RED: a tiddler that moved since the preview refuses kahua-lift-digest-moved (its body or a field), and lands nothing", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const read = await f.st("t", "as read");
    await f.st("t", "moved after the preview");
    await expect(door.lift({ ...read, taint: [], sources: src })).rejects.toThrow(/^kahua-lift-digest-moved: /);
    const fielded = await f.st("u", "body", { tags: "a" });
    await f.st("u", "body", { tags: "b" });
    await expect(door.lift({ ...fielded, taint: [], sources: src })).rejects.toThrow(/^kahua-lift-digest-moved: /);
    expect(await door.list()).toEqual([]);
    expect(f.roots.n).toBe(0);
  });

  test("CONTROL: a staged tiddler lifts its own body and fields under the grant, the digest in the signed sources; a replay lands nothing and opens no root", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const named = await f.st("t", "the tiddler", { tags: "memory", caption: "C" });
    expect(readKahuaStagedMeme(f.canon.doc(), "t")?.digest).toBe(named.digest);
    const first = await door.lift({ ...named, taint: [], sources: src });
    expect(first.landed).toBe(true);
    const head = (await door.get("t"))!.heads[0]!;
    expect(head).toMatchObject({ cid: first.cid, text: "the tiddler", fields: { tags: "memory", caption: "C" } });
    expect(head.sources).toEqual([{ title: "t", revision: `staged:${named.digest}` }, ...src]);
    const roots = f.roots.n;
    const again = await door.lift({ ...named, taint: [], sources: src });
    expect(again).toEqual({ cid: first.cid, parent: null, landed: false });
    expect(f.roots.n).toBe(roots);
    expect(await door.history("t")).toHaveLength(1);
  });

  test("RED: the door holds no stage act (a tiddler reaches the local canon through the wiki's put); CONTROL: the preview reads a put tiddler back, its kahua- fields never riding, and an absent tiddler names put as the cure", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    expect("stage" in door).toBe(false);
    await f.st("s", "body", { tags: "x", "kahua-cid": "dropped" });
    expect(await door.staged("s")).toMatchObject({ title: "s", text: "body", fields: { tags: "x" }, digest: kahuaMemeDigest({ text: "body", fields: { tags: "x" } }), relation: RELATION });
    expect(f.roots.n).toBe(0);
    await expect(door.staged("absent")).rejects.toThrow(new RegExp(`^kahua-lift-unstaged: .*lares put title="absent" bag=daemon-${RELATION} because=canon-copy-up`));
  });
});

describe("a staged meme stands as a family (ruling A, yin-collapse): the lift reassembles root plus slots, and the root key signs that whole", () => {
  const src = [{ title: "daemon/t", revision: "r1" }];
  const T = "lar:///ha.ka.ba/memory/test/two-slot";
  const q = "`";
  /** A two-slot carrier at `lares meme normalize`'s fixed point, its check already minted over its span. */
  const CARRIER = [
    `<<!DOCTYPE type=${q}memetic-wikitext+tiddlywiki${q} spec=${q}lar:///ha.ka.ba/lares/api/pono/memetic-wikitext${q}>>`, "",
    `<<^ code=${q}&#x0001;${q} from=${q}?${q} to=${q}${T}${q}>>`, `<<^ code=${q}&#x0002;${q}>>`, "",
    "```toml meta", `title = "${T}"`, `type  = "text/memetic-wikitext+tiddlywiki"`, "```", "",
    "! Two slots", "",
    `<<~ ahu slot=${q}#/a${q}>>`, "", "!! A", "", "alpha body", "", "<<~/ahu>>", "",
    `<<~ ahu slot=${q}#/b${q}>>`, "", "!! B", "", "beta body", "", "<<~/ahu>>", "",
    `<<^ code=${q}&#x0003;${q} bcc=${q}ni:///sha-256;S7MzKMYCr0_H8l5pfJn9od5q2QLCmeR3uobQcadS_fw${q}>>`, "",
    `<<^ code=${q}&#x0004;${q} to=${q}?${q}>>`, "",
  ].join("\n");
  /** A framed body landed the way `put` lands it: the wiki's own carrier deserializer splits it into root plus slots. */
  const putFamily = async (canon: DocHandle<LarDoc>, title: string, text: string): Promise<string[]> => {
    const records = deserializeCarrier(text, { title }).records;
    await canon.change((d) => { for (const r of records) d.tiddlers[String(r.title)] = storedLarRecord(String(r.title), Object.fromEntries(Object.entries(r).filter(([k]) => k !== "title").map(([k, v]) => [k, String(v)])), "put"); });
    return records.map((r) => String(r.title));
  };

  test("the fixture stands at normalize's fixed point, and put lands it as a family of three (root, #/a, #/b)", async () => {
    expect(normalizeMemeSource(CARRIER).text).toBe(CARRIER);
    const f = { canon: await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc()) };
    expect(await putFamily(f.canon, T, CARRIER)).toEqual([T, `${T}#/a`, `${T}#/b`]);
  });

  test("RED: the preview and the lift read the whole family, never the root alone; the signed head holds the normalized carrier byte for byte", async () => {
    const f = await face();
    await putFamily(f.canon, T, CARRIER);
    const door = kahuaDoor(f.ports());
    const staged = await door.staged(T);
    expect(staged.text).toBe(CARRIER);
    expect(staged.fields).toEqual({ type: "text/memetic-wikitext+tiddlywiki" });
    const lifted = await door.lift({ title: T, digest: staged.digest, taint: [], sources: src });
    expect(lifted.landed).toBe(true);
    const head = (await door.get(T))!.heads[0]!;
    expect(head.text).toBe(CARRIER);
    expect(normalizeMemeSource(head.text).text).toBe(head.text);
    expect(head.sources[0]).toEqual({ title: T, revision: `staged:${kahuaMemeDigest({ text: CARRIER, fields: staged.fields })}` });
  });

  test("RED: a slot that moved since the preview moves the family's digest, so the lift refuses kahua-lift-digest-moved; CONTROL: a fresh preview lifts the moved slot", async () => {
    const f = await face();
    await putFamily(f.canon, T, CARRIER);
    const door = kahuaDoor(f.ports());
    const read = await door.staged(T);
    await f.canon.change((d) => { d.tiddlers[`${T}#/b`] = storedLarRecord(`${T}#/b`, { type: "text/memetic-wikitext+tiddlywiki", text: "!! B\n\nbeta moved" }, "put"); });
    await expect(door.lift({ title: T, digest: read.digest, taint: [], sources: src })).rejects.toThrow(/^kahua-lift-digest-moved: /);
    expect(f.roots.n).toBe(0);
    const fresh = await door.staged(T);
    expect(fresh.text).toContain("beta moved");
    await door.lift({ title: T, digest: fresh.digest, taint: [], sources: src });
    expect((await door.get(T))!.heads[0]!.text).toBe(fresh.text);
  });
});

describe("the proposal", () => {
  test("RED: a lift naming a proposal whose digest differs refuses; CONTROL: the matching body lifts with the proposer's origin and taint, and an outcome answers the proposal", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const proposed = await door.propose({ proposals: [{ title: "t", revision: "r9", text: "proposed body", taint: ["web:example"] }] });
    expect(intentEntryRecordsOfGroup(f.intents.doc(), GROUP)).toHaveLength(1);
    await expect(door.lift({ ...(await f.st("t", "swapped body")), taint: [], sources: [{ title: "t", revision: "r9" }], proposal: proposed.id })).rejects.toThrow(/proposal-digest/);
    const lifted = await door.lift({ ...(await f.st("t", "proposed body")), taint: [], sources: [{ title: "t", revision: "r9" }], proposal: proposed.id });
    const head = (await door.get("t"))!.heads[0]!;
    expect(head).toMatchObject({ cid: lifted.cid, origin: { seat: f.atomA.key, device: f.atomA.key }, taint: ["web:example"], proposal: proposed.id });
    expect(kahuaBodyDigest("proposed body")).toMatch(/^[0-9a-f]{64}$/);
    const entries = intentEntryRecordsOfGroup(f.intents.doc(), GROUP) as { body: Record<string, unknown> }[];
    expect(entries.filter((e) => e.body["entry"] === "outcome" && e.body["cause"] === proposed.id)).toHaveLength(1);
  });

  test("RED (L4): a proposal lifts once: a second lift citing the same proposal refuses proposal-spent; CONTROL: a fresh proposal lifts", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const first = await door.propose({ proposals: [{ title: "t", revision: "r1", text: "body-1", taint: [] }] });
    await expect(door.lift({ ...(await f.st("t", "body-1")), taint: [], sources: [{ title: "t", revision: "r1" }], proposal: first.id })).resolves.toMatchObject({ cid: expect.any(String) });
    await expect(door.lift({ ...(await f.st("t", "body-1")), taint: [], sources: [{ title: "t", revision: "r1" }], proposal: first.id })).rejects.toThrow(/proposal-spent/);
    const second = await door.propose({ proposals: [{ title: "t", revision: "r2", text: "body-2", taint: [] }] });
    await expect(door.lift({ ...(await f.st("t", "body-2")), taint: [], sources: [{ title: "t", revision: "r2" }], proposal: second.id })).resolves.toMatchObject({ cid: expect.any(String) });
  });
});

describe("the proposal replay guard", () => {
  test("RED: a lift citing a proposal whose issuer the face never admitted refuses, even with a matching digest; CONTROL: the admitted atom's proposal lifts", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports());
    const stranger = await who(42);
    const entry = await buildKahuaProposal({ group: GROUP, signer: stranger, session: "s-x", nonce: "n-x", verbs: faceIntentVerbs(),
      proposals: [{ title: "t", revision: "r1", digest: kahuaBodyDigest("body"), taint: [] }] });
    await f.intents.change((d) => writeIntentEntry(d, entry));
    const foreign = intentId(entry.body as never);
    await expect(door.lift({ ...(await f.st("t", "body")), taint: [], sources: [{ title: "t", revision: "r1" }], proposal: foreign })).rejects.toThrow(/proposal-unknown/);
    expect(await door.list()).toEqual([]);
    const own = await door.propose({ proposals: [{ title: "t", revision: "r1", text: "body", taint: [] }] });
    await expect(door.lift({ ...(await f.st("t", "body")), taint: [], sources: [{ title: "t", revision: "r1" }], proposal: own.id })).resolves.toMatchObject({ cid: expect.any(String) });
  });
});

describe("the facet", () => {
  test("RED: the stage rides its own facet to its face's sessions; another face's session never fetches it; CONTROL: the daemon doc rides apart", async () => {
    await face();
    const stage = { url: kahuaStageDocUrl(GROUP) };
    const groupA = "0x" + "11".repeat(16), groupB = "0x" + "22".repeat(16);
    const daemonUrl = generateAutomergeUrl();
    const boot: Record<string, { text?: string }> = { [DAEMON_BAG_ID]: { text: daemonUrl } };
    for (const group of [groupA, groupB]) {
      for (const e of personaMembershipEntries({ personaGroupId: group, url: generateAutomergeUrl() })) boot[e.title] = e.text != null ? { text: e.text } : {};
      boot[personaSiblingBagIds(personaBagIdFor(group))!.intents] = { text: generateAutomergeUrl() };
    }
    const kahuaOf = (group: string) => (group === groupA ? stage.url : null);
    const facets = faceFleetFacets(boot, groupA, kahuaOf);
    expect(facets).not.toBeNull();
    {
      const kahua = facets!.documents.filter((d) => d.name === "kahua");
      expect(kahua).toEqual([{ name: "kahua", document: stage.url, layer: "library" }]);
      // No face session writes the stage through its view: a lift lands only through the door.
      const view = new SessionDocumentView({ profile: "face", facets: facets! });
      expect(view.write(stage.url).ok).toBe(false);
      expect(view.fetch(String(interpretAsDocumentId(stage.url as AutomergeUrl))).ok).toBe(true);
      expect(facets!.documents.filter((d) => d.name === "daemon").every((d) => d.document !== stage.url)).toBe(true);
    }
    const views = faceFleetViews(() => boot, () => groupA, () => new Set(), kahuaOf);
    const stageId = interpretAsDocumentId(stage.url as AutomergeUrl);
    views.seat("peer-other-face", { personaGroup: groupB });
    expect(views.gateFor("peer-other-face")?.mayFederate(stageId) ?? false).toBe(false);
    views.seat("peer-same-face", { personaGroup: groupA });
    expect(views.gateFor("peer-same-face")?.mayFederate(stageId)).toBe(true);
    views.seat("peer-no-face", null);
    expect(views.gateFor("peer-no-face")).toBeNull();
    // The stage's own view, apart from any bootstrap facet: a face-scoped view with the kahua facet fetches it.
    const own = new SessionDocumentView({ profile: "face", facets: { documents: [{ name: "kahua", document: stage.url, layer: "plane" }], content: [] } });
    expect(own.fetch(String(stageId)).ok).toBe(true);
    views.close();
  });

  test("RED: the stage bag names no face by shape, so its face scoping rides the pin alone; a session of another face the vessel carries reads no stage", async () => {
    expect(isFaceScopedBag(KAHUA_BAG)).toBe(false);
    await face();
    const stage = { url: kahuaStageDocUrl(GROUP) };
    const groupA = "0x" + "33".repeat(16), groupB = "0x" + "44".repeat(16);
    const boot: Record<string, { text?: string }> = { [DAEMON_BAG_ID]: { text: generateAutomergeUrl() } };
    for (const group of [groupA, groupB]) for (const e of personaMembershipEntries({ personaGroupId: group, url: generateAutomergeUrl() })) boot[e.title] = e.text != null ? { text: e.text } : {};
    let worn = groupA;
    // The face switches on the vessel: the stage pinned by face A stays A's; B's session, worn or not, never fetches it,
    // even with A's catalog tiddler still standing among the vessel's books (the bridge the worn face reads).
    const catalog = { tiddlers: { [KAHUA_BAG]: storedLarRecord(KAHUA_BAG, { text: stage.url }, "kahua-pin"), "lar:///ha.ka.ba/wikis/notes": storedLarRecord("lar:///ha.ka.ba/wikis/notes", { text: generateAutomergeUrl() }, "x") } } as unknown as LarDoc;
    const books = bridgeBooks(catalog);
    expect(books.has(String(interpretAsDocumentId(tiddlerText(catalog.tiddlers["lar:///ha.ka.ba/wikis/notes"]) as AutomergeUrl)))).toBe(true);
    const views = faceFleetViews(() => boot, () => worn, () => books, (g) => (g === groupA ? stage.url : null));
    const stageId = interpretAsDocumentId(stage.url as AutomergeUrl);
    worn = groupB;
    views.seat("peer-b", { personaGroup: groupB });
    expect(views.gateFor("peer-b")?.mayFederate(stageId) ?? false).toBe(false);
    views.seat("peer-a", { personaGroup: groupA });
    expect(views.gateFor("peer-a")?.mayFederate(stageId)).toBe(true);
    views.close();
  });
});

describe("the carry door", () => {
  const src = [{ title: "daemon/t", revision: "r1" }];
  /** The face after its root rotates: epoch 1 seats `next`; the history view reads epoch 0's roster. */
  async function rotated() {
    const f = await face();
    const next = await who(17);
    const lineage = makeHandLineage([{ epoch: 0, signers: [f.root.key], threshold: 1 }, { epoch: 1, signers: [next.key], threshold: 1 }])!;
    const after = (over: Partial<KahuaDoorPorts> = {}) => f.ports({
      projection: () => projectPersonaLog(personaActRecordsOfGroup(f.persona.doc(), GROUP), { group: GROUP, lineage, authorize: () => true }),
      epoch: () => 1, currentSigner: (key) => key === next.key, signedAt: (epoch, key) => signsAtEpoch(lineage, epoch, key),
      rootSigner: async () => next, ...over,
    });
    return { ...f, next, after };
  }

  test("RED: after a rotation the earlier items read in history and not standing, and the new root's carry restores them; CONTROL: before the rotation they stand", async () => {
    const f = await rotated();
    const door = kahuaDoor(f.ports({ signedAt: (epoch, key) => epoch === 0 && key === f.root.key }));
    const a = await door.lift({ ...(await f.st("a", "alpha")), taint: [], sources: src });
    const b = await door.lift({ ...(await f.st("b", "beta")), taint: [], sources: src });
    expect((await door.list()).map((i) => i.title)).toEqual(["a", "b"]);
    const now = kahuaDoor(f.after());
    expect(await now.list()).toEqual([]);
    expect((await now.history("a")).map((r) => [r.cid, r.standing])).toEqual([[a.cid, false]]);
    const carried = await now.carry({ cids: [a.cid] });
    expect(carried.carried).toEqual([a.cid]);
    expect((await now.list()).map((i) => i.title)).toEqual(["a"]);
    const all = await now.carry({ all: true });
    expect(all.carried).toEqual([b.cid]);
    expect((await now.list()).map((i) => i.title)).toEqual(["a", "b"]);
    await expect(now.carry({ all: true })).rejects.toThrow(/carry-nothing/);
  });

  test("RED: a carry without the current root in hand, without the cap, or naming no held revision refuses by name and lands nothing; CONTROL: the rotated-out root's hand never carries", async () => {
    const f = await rotated();
    const door = kahuaDoor(f.ports());
    const a = await door.lift({ ...(await f.st("a", "alpha")), taint: [], sources: src });
    await expect(kahuaDoor(f.after({ rootSigner: async () => { throw new Error("custody locked"); } })).carry({ cids: [a.cid] })).rejects.toThrow(/operator-grant-absent/);
    await expect(kahuaDoor(f.after({ rootSigner: async () => f.root })).carry({ cids: [a.cid] })).rejects.toThrow(/operator-grant-absent/);
    await expect(kahuaDoor(f.after({ rootSigner: async () => f.atomA })).carry({ cids: [a.cid] })).rejects.toThrow(/operator-grant-absent/);
    await expect(kahuaDoor(f.after({ cap: async () => ({ held: false }) })).carry({ cids: [a.cid] })).rejects.toThrow(/lokahi-cap-absent/);
    await expect(kahuaDoor(f.after()).carry({ cids: ["e".repeat(64)] })).rejects.toThrow(/carry-unknown/);
    await expect(kahuaDoor(f.after()).carry({})).rejects.toThrow(/carry-nothing/);
    expect(await kahuaDoor(f.after()).list()).toEqual([]);
  });
});

describe("a face that stands open and unworn (the wedge: a walked hearth parked its store door on this face's sealed canon)", () => {
  /** A canon no peer ever answers for: the sealed canon of a face the vessel does not wear, as a walked hearth read it. */
  const never = async (): Promise<never> => new Promise<never>(() => { /* a find no peer answers */ });
  const src = [{ title: "daemon/t", revision: "r1" }];

  /** The chore check as the store door hands it: the face the tiddler names, the daemon mount, the lit set, the asker. */
  const chore = (face: number, mount: number | null, lent: readonly number[] | null = [0, 1]) =>
    ({ face, mount: () => mount, lit: async () => lent, asker: { hand: "cli" as const, session: "cli:test", generation: null } });

  test("RED: staged, lift, withdraw and carry for a lit face the vessel does not mount refuse `chore-face-not-mounted`, naming the face asked and the mount, before any document opens; CONTROL: the stage's reads still answer", async () => {
    const f = await face();
    const lifted = await kahuaDoor(f.ports()).lift({ ...(await f.st("a", "alpha")), taint: [], sources: src });
    let opened = 0;
    const unmounted = kahuaDoor(f.ports({ chore: chore(1, 0), faceCanon: async () => { opened++; return never(); } }));
    const named = /^chore-face-not-mounted: .*h1.*h0/;
    await expect(unmounted.staged("a")).rejects.toThrow(named);
    await expect(unmounted.staged("a")).rejects.toBeInstanceOf(KahuaRefused);
    await expect(unmounted.lift({ title: "a", digest: "0".repeat(64), taint: [] })).rejects.toThrow(named);
    await expect(unmounted.withdraw(lifted.cid)).rejects.toThrow(named);
    await expect(unmounted.carry({ all: true })).rejects.toThrow(named);
    expect(opened).toBe(0);
    // CONTROL: the stage reads for an unmounted face (a seed's preview reads every open face's heads).
    expect((await unmounted.list()).map((i) => i.title)).toEqual(["a"]);
    expect((await unmounted.get("a"))?.status).toBe("standing");
  });

  test("RED: a face outside the lit set refuses `face-dark`, naming the face and the lit set; CONTROL: with no lit set read, the mount and the face asked stand the lit set and the carry alone judges", async () => {
    const f = await face();
    await expect(kahuaDoor(f.ports({ chore: chore(2, 0, [0, 1]) })).staged("b")).rejects.toThrow(/^face-dark: .*h2.*h0, h1/);
    await expect(kahuaDoor(f.ports({ chore: chore(1, 0, null) })).staged("b")).rejects.toThrow(/^chore-face-not-mounted: .*h1.*h0/);
  });

  test("RED: the mounted face's lift and withdraw each carry the chore's receipt mark (the acting face, the asker's hand, its session); reads carry none; CONTROL: a door with no mount (the floor, a direct act) keeps its own refusals and marks nothing", async () => {
    const f = await face();
    const mounted = kahuaDoor(f.ports({ chore: chore(0, 0) }));
    const mark = { acting: 0, asker: "cli", session: "cli:test" };
    const lifted = await mounted.lift({ ...(await f.st("c", "gamma")), taint: [], sources: src });
    expect(lifted).toMatchObject({ landed: true, chore: mark });
    expect((await mounted.withdraw(lifted.cid)).chore).toEqual(mark);
    expect(await mounted.staged("c")).not.toHaveProperty("chore");
    const floor = kahuaDoor(f.ports({ chore: chore(1, null) }));
    const free = await floor.lift({ ...(await f.st("d", "delta")), taint: [], sources: src });
    expect(free).not.toHaveProperty("chore");
  });
});

export { KahuaRefused };

describe("the hand at the pūlama (gate-unifier: a lift under a pūlama refused `operator-grant-absent … needs-the-human`)", () => {
  const src = [{ title: "daemon/t", revision: "r1" }];
  const recordOf = (out: object): KahuaActBody => (out as { terms: { record: KahuaActBody } }).terms.record;

  test("RED: a lift's terms run every gate, answer the ONE unsigned body naming the root as seat, open no root and land nothing; the record the pūlama signs lands over the body built afresh, under another session's door; CONTROL: the stage reads the lift", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports({ rootKey: async () => f.root.key }));
    const tiddler = await f.st("t", "a hand-lifted body");
    const terms = await door.liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true });
    expect(terms).toMatchObject({ terms: { hand: "terms", kind: "kahua-act", key: f.root.key, record: { act: "lift", title: "t", text: "a hand-lifted body", origin: { seat: f.root.key, session: "cli-session-1" } } } });
    expect(f.roots.n).toBe(0);
    expect(await door.list()).toEqual([]);
    // THE PŪLAMA SIGNS the one body (its `sign` door); the vessel lands it, even from a door whose session reads otherwise.
    const signed = await signKahuaActBody(recordOf(terms), f.root);
    const landed = await kahuaDoor(f.ports({ session: () => "cli-session-2" })).liftByHand({ ...tiddler, taint: [], sources: src }, { signed });
    expect(landed).toMatchObject({ landed: true, parent: null });
    expect((await door.get("t"))?.heads[0]).toMatchObject({ cid: (landed as { cid: string }).cid, text: "a hand-lifted body" });
    expect(f.roots.n).toBe(0);
  });

  test("RED: a signed record whose body differs from the act built now refuses `kahua-hand-moved`, one signed by a key outside the roster `operator-grant-absent`, and terms with no root key read `operator-grant-absent`; each lands nothing", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports({ rootKey: async () => f.root.key }));
    const tiddler = await f.st("t", "x");
    const body = recordOf(await door.liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true }));
    const moved = await signKahuaActBody(kahuaActBody({ ...body, taint: ["outside"] } as Parameters<typeof kahuaActBody>[0]), f.root);
    await expect(door.liftByHand({ ...tiddler, taint: [], sources: src }, { signed: moved })).rejects.toThrow(/^kahua-hand-moved: /);
    const stranger = await signKahuaActBody(body, f.atomA);
    await expect(door.liftByHand({ ...tiddler, taint: [], sources: src }, { signed: stranger })).rejects.toThrow(/^operator-grant-absent: /);
    await expect(door.liftByHand({ ...tiddler, taint: [], sources: src }, { signed: "bytes" })).rejects.toThrow(/^kahua-hand-malformed: /);
    await expect(kahuaDoor(f.ports()).liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true })).rejects.toThrow(/^operator-grant-absent: /);
    await expect(kahuaDoor(f.ports({ rootKey: async () => f.atomA.key })).liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true })).rejects.toThrow(/^operator-grant-absent: /);
    expect(await door.list()).toEqual([]);
    expect(f.roots.n).toBe(0);
  });

  test("RED (cold read F1): a signed record carrying a key beside body/signer/sig lands nothing, and what lands holds exactly the signed parts; CONTROL: the clean record lands", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports({ rootKey: async () => f.root.key }));
    const tiddler = await f.st("t", "x");
    const signed = await signKahuaActBody(recordOf(await door.liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true })), f.root);
    await expect(door.liftByHand({ ...tiddler, taint: [], sources: src }, { signed: { ...signed, rider: "unsigned payload" } })).rejects.toThrow(/kahua-act-refused: shape/);
    expect(await door.list()).toEqual([]);
    await door.liftByHand({ ...tiddler, taint: [], sources: src }, { signed });
    const stage = await f.repo.find<LarDoc>(kahuaStageDocUrl(GROUP) as never);
    const texts = Object.values(stage.doc()!.tiddlers).map((r) => tiddlerText(r)).filter((t): t is string => typeof t === "string" && t.startsWith("{"));
    expect(texts.map((t) => Object.keys(JSON.parse(t) as object).sort())).toEqual([["body", "sig", "signer"]]);
  });

  test("RED (cold read F3): a land under a door bound to its own session refuses a record that names another session; CONTROL: a door bound to the terms' session lands it, and an unbound door names the session it carried", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports({ rootKey: async () => f.root.key }));
    const tiddler = await f.st("t", "x");
    const signed = await signKahuaActBody(recordOf(await door.liftByHand({ ...tiddler, taint: [], sources: src }, { terms: true })), f.root);
    await expect(kahuaDoor(f.ports({ session: () => "cli-other", sessionBound: true })).liftByHand({ ...tiddler, taint: [], sources: src }, { signed })).rejects.toThrow(/^kahua-hand-session: /);
    expect(await door.list()).toEqual([]);
    expect(await kahuaDoor(f.ports({ session: () => "cli-other" })).liftByHand({ ...tiddler, taint: [], sources: src }, { signed })).toMatchObject({ landed: true, session: "cli-session-1" });
  });

  test("RED: a withdraw and a carry ride the same hand: terms name one body, the signed record lands; CONTROL: the stage reads the withdraw", async () => {
    const f = await face();
    const door = kahuaDoor(f.ports({ rootKey: async () => f.root.key }));
    const lifted = await door.lift({ ...(await f.st("t", "x")), taint: [], sources: src });
    const terms = await door.withdrawByHand(lifted.cid, { terms: true });
    expect(recordOf(terms)).toMatchObject({ act: "withdraw", target: lifted.cid });
    await door.withdrawByHand(lifted.cid, { signed: await signKahuaActBody(recordOf(terms), f.root) });
    expect(await door.get("t")).toBeNull();
    await expect(door.carryByHand({ cids: [lifted.cid] }, { terms: true })).rejects.toThrow(/carry-nothing/);
  });
});

describe("a kahua hand act opens no ward on the vessel", () => {
  test("RED: a lift's, a withdraw's and a carry's terms and their land each open no ward (the root signs at the pūlama, so the vessel asks no passphrase); CONTROL: the vessel's own lift stays a ward act", () => {
    for (const verb of ["kahua-lift", "kahua-withdraw", "kahua-carry"]) {
      expect(storeVerbNeedsWard(verb, { face: 1, terms: true }), verb).toBe(false);
      expect(storeVerbNeedsWard(verb, { face: 1, signed: {} }), verb).toBe(false);
      expect(storeVerbNeedsWard(verb, { face: 1 }), verb).toBe(true);
    }
  });
});
