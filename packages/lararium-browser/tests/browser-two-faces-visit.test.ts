/**
 * browser-two-faces-visit — TWO LIT FACES IN ONE REAL VESSEL, and a visit from one face's wiki to the other's, in Chromium
 * (kina: lar:///ha.ka.ba/kina/the-house-speaks-part-of-the-address, "No browser test lights two faces").
 *
 * The walk founds face A, then face B beside it, in one browser store (real IndexedDB, real WebCrypto, the real founding
 * ceremony). It boots the whole vessel wearing B, its daemon island a real worker over the tree's own genesis, and B writes one
 * meme/tiddler into its own daemon wiki. It boots again wearing A, lights B through `faceProviders.lit`, and asks the daemon's
 * verb door, as A's session, for B's meme/tiddler by address; then B locks and A asks again. Each face wears a pet name, and its
 * label on this origin's shelf names its seat in an address.
 *
 *   V1  the get answers B's meme/tiddler by address
 *   V2  the documents A's vessel holds keep the same heads across the visit, and A's own wiki still misses the title: nothing copied
 *   V3  once B locks, the same get refuses by the lock's own name (`face-not-open`), where before it answered
 *   V4  the get answers B's meme/tiddler in a named wiki by address, through the vessel's map
 *   V5  no message the vessel posts to any worker carries either face's seed: each island learns public keys alone
 *
 * Each case reads the one walk.
 *
 * Meme: lar:///ha.ka.ba/kina/the-house-speaks-part-of-the-address
 */
import { beforeAll, describe, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { askIslandVerb } from "@lararium/mesh/island-verb-ask";
import { newRequestId } from "@lararium/mesh/verb-tiddler";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { keySightings, watchWorkerPosts } from "../../../tests/harness/key-sightings.js";
import { browserFaceAtom, requireBrowserFaceAtomSeed } from "../src/browser-face-atom.js";
import { lockFaceCustody } from "../src/browser-face-custody.js";
import { makeBrowserPersonaPetnameStore } from "../src/browser-vessel-identity.js";
import { readBrowserFaceLabels } from "../src/browser-face-labels.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

const PATH = "lar:///two.faces.visit/b-alone";
const ADDRESS = "lar://birch@/two.faces.visit/b-alone";
const NAMED = "lar://lararium/two.faces.visit/b-named";
const NAMED_ADDRESS = "lar://birch@lararium/two.faces.visit/b-named";
const TEXT = `held by face B alone ${crypto.randomUUID()}`;

/** The tree's own genesis, read off disk through the runner: its dev server would serve an extensionless CAS blob as a module. */
const GENESIS_BASE = `${location.origin}/__two-faces-genesis`;
const fromDisk = async (rel: string): Promise<Uint8Array> =>
  Uint8Array.from(atob(await commands.readFile(`../../genesis/${rel}`, "base64")), (c) => c.charCodeAt(0));
/** Answer the boot's genesis fetches off disk; every other request passes through. */
function serveGenesis(): () => void {
  const real = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(GENESIS_BASE)) return real(input, init);
    try { return new Response(await fromDisk(url.slice(GENESIS_BASE.length + 1)) as BodyInit); } catch { return new Response(null, { status: 404 }); }
  }) as typeof fetch;
  return () => { globalThis.fetch = real; };
}

const halted = (extra: Partial<BrowserVesselOptions>): BrowserVesselOptions =>
  ({ onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); }, ...extra }) as BrowserVesselOptions;

type Asked = { readonly out?: Record<string, unknown>; readonly reason?: string | null; readonly message?: string };
interface Face { readonly key: string; readonly ordinal: number }

/** One verb through the daemon's verb door, placed as a session wearing `face` places it. */
const askAs = (v: BrowserVesselResult, face: Face, verb: string, args: Record<string, unknown>): Promise<Asked> => askIslandVerb({
  answers: v.daemon.answers,
  placeVerb: (o) => v.daemon.placeVerb({ ...o, origin: "channel", face: face.key, ordinal: face.ordinal }),
  verb, args, requestedBy: face.key, requestId: newRequestId(),
}).answer.then((out) => ({ out }), (e: { reason?: string | null; message?: string }) => ({ reason: e.reason ?? null, message: e.message ?? String(e) }));
const said = (r: Asked | undefined): string => !r ? "never asked" : r.out ? JSON.stringify(r.out).slice(0, 300) : `refused ${r.reason ?? "(no name)"}: ${r.message}`;
/** Does the answer carry B's own text? */
const carries = (r: Asked | undefined): boolean => JSON.stringify(r?.out ?? null).includes(TEXT);
/** A read that answered and found nothing at the title. */
const misses = (r: Asked | undefined): boolean => r?.out !== undefined && r.out["tiddler"] === null && r.out["miss"] !== undefined;

const walk: Record<string, Asked> = {};
let sightings: { manifests: number; lights: number; paths: string[] } | null = null;
let heads: { held: number; moved: string[]; arrived: string[]; arrivedOfB: string[] } | null = null;

beforeAll(async () => {
  const idbName = `two-faces-visit-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel(halted({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
  const a = await foundedGroupOf(idbName);
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel(halted({ idbName, foundFace: { beside: [a] }, faceCard: testCardAsk, faceName: "moth", askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
  const b = await foundedGroupOf(idbName);
  for (const group of [a, b]) await bindSyntheticFace(idbName, group);
  const A: Face = { key: (await browserFaceAtom(idbName, a)).key, ordinal: 0 };
  const B: Face = { key: (await browserFaceAtom(idbName, b)).key, ordinal: 1 };
  const petnames = await makeBrowserPersonaPetnameStore(idbName);
  await petnames.set(A.ordinal, "amber");
  await petnames.set(B.ordinal, "birch");
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = (face: string) => openBrowserVessel({
    idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
    daemonWorkerUrl: new URL("./fixtures/two-faces-daemon.worker.ts", import.meta.url),
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis(), posts = watchWorkerPosts(Worker);
  const seeds = [await requireBrowserFaceAtomSeed(idbName, a), await requireBrowserFaceAtomSeed(idbName, b)].map((seed) => seed.slice());
  const bDocs = new Set<string>();
  try {
    // B's own wear names its daemon slots, and B leaves one meme/tiddler in its own daemon wiki.
    const asB = await boot(b);
    try {
      walk["bPut"] = await askAs(asB, B, "tiddler-put", { title: PATH, text: TEXT, recipe: "default" });
      walk["bReads"] = await askAs(asB, B, "tiddler-get", { title: PATH, recipe: "default" });
      walk["bPutNamed"] = await askAs(asB, B, "tiddler-put", { title: NAMED, text: TEXT });
      for (const id of Object.keys(asB.repo.handles)) bDocs.add(id);
    } finally { await asB.close(); }

    const v = await boot(a);
    try {
      walk["lit"] = { out: { lit: await v.faceProviders.lit(b), faces: [...v.litFaces()] } };
      walk["aOwnBefore"] = await askAs(v, A, "tiddler-get", { title: PATH });
      const read = (): Map<string, string> => new Map(Object.entries(v.repo.handles).map(([id, h]) => [id, JSON.stringify(h.heads() ?? null)]));
      const before = read();
      walk["v1"] = await askAs(v, A, "tiddler-get", { title: ADDRESS });
      walk["v4"] = await askAs(v, A, "tiddler-get", { title: NAMED_ADDRESS });
      const after = read();
      const arrived = [...after.keys()].filter((id) => !before.has(id));
      // A blank document a visit reads past (B's catalog floor at its derived address) holds no record: nothing copied.
      const blank = (id: string): boolean => Object.keys((v.repo.handles[id as keyof typeof v.repo.handles]?.doc() as { tiddlers?: object } | undefined)?.tiddlers ?? {}).length === 0;
      heads = { held: before.size, moved: [...after].filter(([id, h]) => before.has(id) && before.get(id) !== h).map(([id]) => id), arrived, arrivedOfB: arrived.filter((id) => bDocs.has(id) || blank(id)) };
      walk["aOwnAfter"] = await askAs(v, A, "tiddler-get", { title: PATH });
      // B LOCKS: its custody key leaves, and the vessel drops its light as the keeper's close drops it.
      lockFaceCustody(idbName, b);
      await v.faceProviders.drop(b, "the face locked");
      walk["v3"] = await askAs(v, A, "tiddler-get", { title: ADDRESS });

    } finally { await v.close(); }
  } finally { unserve(); posts.stop(); }
  sightings = { manifests: posts.sent.filter((m) => (m as { daemonAuth?: { atom?: { key?: string } } }).daemonAuth?.atom?.key !== undefined).length,
    lights: posts.sent.filter((m) => (m as { type?: string }).type === "daemon:face-lit").length,
    paths: [...new Set(seeds.flatMap((seed) => posts.sent.flatMap((m) => keySightings(m, seed))))] };
  for (const [what, r] of Object.entries(walk)) console.log(`[two-faces] ${what} → ${said(r)}`);
  console.log(`[two-faces] heads → ${JSON.stringify(heads)}`);
  console.log(`[two-faces] labels → ${JSON.stringify(await readBrowserFaceLabels())}`);
});

describe("two lit faces in one Chromium vessel: a visit by address", () => {
  test("the walk stands: B writes its own meme/tiddler, and both faces light in A's vessel", () => {
    expect(said(walk["bPut"]), "B's own put lands").not.toMatch(/^refused|^never/);
    expect(carries(walk["bReads"]), `B reads its own meme/tiddler back: ${said(walk["bReads"])}`).toBe(true);
    expect(walk["lit"]?.out?.["lit"], "B lights beside the worn face").toBe("lit");
    expect(misses(walk["aOwnBefore"]), `A's own wiki holds no such title: ${said(walk["aOwnBefore"])}`).toBe(true);
  });

  test("V1: the get answers B's meme/tiddler by address", () => {
    expect(said(walk["v1"]), "the visit answers").not.toMatch(/^refused|^never/);
    expect(carries(walk["v1"]), "the answer carries B's own text").toBe(true);
  });

  test("V2: the documents A's vessel holds keep their heads across the visit, and A's own wiki still misses the title", () => {
    expect(heads?.moved, "no document's heads moved").toEqual([]);
    // A document the visit opens arrives in the vessel's Repo: B's own, which B's wear held already, never a new one.
    expect(heads?.arrived, "every document that arrived is one B's own wear held, or blank").toEqual(heads?.arrivedOfB);
    expect(misses(walk["aOwnAfter"]), `nothing copied into A's own wiki: ${said(walk["aOwnAfter"])}`).toBe(true);
  });

  test("V4: the get answers B's meme/tiddler in a named wiki by address", () => {
    expect(said(walk["bPutNamed"]), "B's put into its named wiki lands").not.toMatch(/^refused|^never/);
    expect(carries(walk["v4"]), `the visit to B's named wiki answers: ${said(walk["v4"])}`).toBe(true);
  });

  test("V3: once B locks, the same get refuses by the lock's own name, where before it answered", () => {
    expect(carries(walk["v1"]), `before the lock the get answered: ${said(walk["v1"])}`).toBe(true);
    expect(walk["v3"]?.reason, said(walk["v3"])).toBe("face-not-open");
  });

  test("V5: no message to any worker carries a face's seed", () => {
    expect([sightings?.manifests, sightings?.lights].every((n) => (n ?? 0) > 0), "the worn face's manifest and B's light both crossed").toBe(true);
    expect(sightings?.paths, "each seed stays with the vessel").toEqual([]);
  });
});
