/**
 * browser-two-faces-approvals — TWO LIT FACES IN ONE REAL VESSEL, each booting its own daemon wiki with the plugins it approved
 * (lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set).
 *
 * The walk founds faces A and B in one browser store and boots the whole vessel wearing A, B lit beside it. Each face writes a startup
 * module in its own daemon wiki and approves it, by the verb its own press places. The vessel boots again wearing A, B lights, and the
 * plugin sets each island's worker received get read off the wire.
 *
 *   PA1 RED an approval lands in the ledger of the face that pressed, and in no other
 *   PA2 RED each face's daemon wiki boots with its own approval and without the other's
 *   PA3 RED each lit face's press reaches its own ward answer door, which refuses an ask nobody made by its own name
 *   PA4 RED the wiki, share and circle verbs run at the vessel for the face that asked: each face's wiki stands in its own catalog, a share
 *           crosses to the face it names, a circle answers, and a verb outside a lit sibling's lane still refuses
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { docAtRest } from "@lararium/keyhive/repo-homes";
import { askIslandVerb } from "@lararium/mesh/island-verb-ask";
import { newRequestId } from "@lararium/mesh/verb-tiddler";
import { hatWikiId } from "@lararium/mesh/wiki-recipe";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { promoteDigest } from "@lararium/mesh/promote";
import { promoteWikiItems } from "@lararium/mesh/promote-wiki-items";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { watchWorkerPosts } from "../../../tests/harness/key-sightings.js";
import { browserFaceAtom, readBrowserFaceAddressSecret } from "../src/browser-face-atom.js";
import { browserPromoteStores } from "../src/browser-promoted-store.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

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

interface Face { readonly group: string; readonly key: string; readonly ordinal: number; readonly title: string }
/** One verb as a press of `face` places it, its password proved (`tab`). */
const press = (v: BrowserVesselResult, face: Face, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => askIslandVerb({
  answers: v.daemon.answers, placeVerb: (o) => v.daemon.placeVerb({ ...o, origin: "channel", face: face.key, ordinal: face.ordinal }),
  verb, args, requestedBy: face.key, requestId: newRequestId(), asker: "tab",
}).answer;

let faces: readonly [Face, Face];
let wire: string[] = [];
const said: Record<string, any> = {};
const answered: Record<string, string> = {}, held: Record<string, string[]> = {}, booted: Record<string, string[]> = {}, digests: Record<string, string> = {};

beforeAll(async () => {
  const idbName = `two-faces-approvals-${crypto.randomUUID()}`, groups: string[] = [];
  for (const name of ["gecko", "moth"]) {
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(openBrowserVessel(halted({ idbName, foundFace: groups.length ? { beside: [...groups] } : true, faceCard: testCardAsk, faceName: name, askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
    groups.push(await foundedGroupOf(idbName));
  }
  for (const group of groups) await bindSyntheticFace(idbName, group);
  const face = async (ordinal: number): Promise<Face> => ({ group: groups[ordinal]!, key: (await browserFaceAtom(idbName, groups[ordinal]!)).key, ordinal, title: `$:/approvals/startup-${ordinal}` });
  faces = [await face(0), await face(1)];
  const [a, b] = faces;
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = (worn: Face) => openBrowserVessel({
    idbName, face: worn.group, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
    daemonWorkerUrl: new URL("./fixtures/two-faces-daemon.worker.ts", import.meta.url),
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis(), posts = watchWorkerPosts(Worker);
  try {
    // A face's first wear names its own layers, so B wears the vessel once and writes before it lights beside A.
    const write = (v: BrowserVesselResult, face: Face) => press(v, face, "tiddler-put", { title: face.title, recipe: "default", text: `exports.name = "approved-${face.ordinal}"; exports.startup = function () {};`, fields: { type: "application/javascript", "module-type": "startup" } });
    const alone = await boot(b);
    try { await write(alone, b); } finally { await alone.close(); }
    const first = await boot(a);
    try {
      expect(await first.faceProviders.lit(b.group)).toBe("lit");
      await write(first, a);
      for (const face of faces) {
        const items = await promoteWikiItems({ read: (url) => docAtRest(first.repo, url), catalog: () => null, place: async () => null, addressSecret: () => readBrowserFaceAddressSecret(idbName, face.group) })("daemon");
        const item = items.find((each) => each.title === face.title);
        if (!item) throw new Error(`h${face.ordinal}'s layers hold no ${face.title}`);
        digests[face.ordinal] = promoteDigest(item);
        await press(first, face, "promote-commit", { recipe: "daemon", digest: digests[face.ordinal] });
        answered[face.ordinal] = await press(first, face, "ward-answer", { ask: "ni:///sha-256;nobody-asked", executor: face.key }).then((said) => JSON.stringify(said), String);
      }
      // EACH FACE'S WIKI VERBS, asked of the island and run on the vessel's own table.
      const slugsOf = async (face: Face) => ((await press(first, face, "list-wikis", {}))["wikis"] as { slug: string }[]).map((wiki) => wiki.slug).filter((slug) => /^(burrow|lantern)/.test(slug)).sort();
      const refusal = (asked: Promise<unknown>) => asked.then((answer) => JSON.stringify(answer), String);
      said["made"] = [(await press(first, a, "init-wiki", { slug: "burrow" }))["status"], (await press(first, b, "init-wiki", { slug: "lantern" }))["status"]];
      said["named"] = [await slugsOf(a), await slugsOf(b)];
      said["composed"] = (await press(first, a, "add-bag", { slug: "burrow", bagUrl: "lar:///ha.ka.ba/bags/lararium" }))["slug"];
      said["survey"] = Object.keys(await press(first, a, "wiki-survey", {})).sort();
      said["followed"] = (await press(first, a, "circle-add", { circle: "following", nym: "nym-of-a-friend" }))["members"];
      said["circle"] = (await press(first, a, "circle-list", { circle: "following" }))["members"];
      said["sibling circle"] = await refusal(press(first, b, "circle-list", { circle: "following" }));
      // An entry names each face by its key, as the listing answers it to the face that made the wiki.
      const [owner, reader] = [(await press(first, a, "share-list", { slug: "burrow" }))["maker"], (await press(first, b, "share-list", { slug: "lantern" }))["maker"]];
      await press(first, a, "share-set", { slug: "burrow", kind: "wiki", owner, read: reader, write: reader });
      said["shared"] = await press(first, a, "share-apply", { faces: [{ handleIndex: a.ordinal, petname: "gecko", key: owner }, { handleIndex: b.ordinal, petname: "moth", key: reader }] });
      said["named after the share"] = [await slugsOf(a), await slugsOf(b)];
      said["retired"] = (await press(first, b, "retire-wiki", { slug: "lantern" }))["status"];
      said["named after the retire"] = await slugsOf(b);
    } finally { await first.close(); }
    for (const face of faces) held[face.ordinal] = (await browserPromoteStores(idbName, face.group).ledger.read()).entries.map((entry) => entry.digest);

    const from = posts.sent.length, again = await boot(a);
    try {
      await again.faceProviders.lit(b.group);
      // A hat's island wakes at its first call.
      for (const face of faces) await press(again, face, "tiddler-get", { title: face.title, recipe: "default" });
      expect(await again.surfaceOf(b.group)!.openWiki("daemon")).toBeNull();
      booted[a.ordinal] = [...again.daemon.mountInputs()!.pluginCids];
      booted[b.ordinal] = [...(await again.pool.mountInputsOf(hatWikiId(hearthName(b.key))))!.pluginCids];
      wire = posts.sent.slice(from).map((message) => JSON.stringify(message, (_, value: unknown) => ArrayBuffer.isView(value) || value instanceof MessagePort ? undefined : value) ?? "").filter((text) => text.includes(digests[0]!) || text.includes(digests[1]!));
    } finally { await again.close(); }
  } finally { unserve(); posts.stop(); }
});

test("PA1 RED an approval lands in the ledger of the face that pressed — CONTROL: the two approvals name two plugins", () => {
  expect(digests[0]).not.toBe(digests[1]);
  expect(held).toEqual({ 0: [digests[0]], 1: [digests[1]] });
});

test("PA2 RED each face's daemon wiki boots with its own approval and without the other's", () => {
  const own = (ordinal: number): string[] => booted[ordinal]!.filter((cid) => cid === digests[0] || cid === digests[1]);
  expect([own(0), own(1)]).toEqual([[digests[0]], [digests[1]]]);
  expect(booted[0]!.length, "CONTROL: both boot the same floor beside it").toBe(booted[1]!.length);
  expect(wire.length, "CONTROL: the workers heard the approvals").toBeGreaterThan(0);
  expect(wire.filter((text) => text.includes(digests[0]!) && text.includes(digests[1]!)), "no worker hears both").toEqual([]);
});

test("PA3 RED each lit face's press reaches its own ward answer door, which refuses an ask nobody made by its own name", () => {
  expect([answered[0], answered[1]]).toEqual([expect.stringContaining("ward-ask-unseen"), expect.stringContaining("ward-ask-unseen")]);
});

test("PA4 RED the wiki, share and circle verbs run for the face that asked, and the sibling's fence still stands before them", () => {
  expect(said).toMatchObject({ made: ["minted", "minted"], named: [["burrow"], ["lantern"]], composed: "burrow", survey: ["activation", "catalog", "residency"] });
  expect(said["followed"]).toContain("nym-of-a-friend");
  expect(said["circle"]).toEqual(said["followed"]);
  expect(said["sibling circle"]).toContain("a presenter that is not the mounted face holds none here");
  expect([said["shared"], said["named after the share"]]).toEqual([expect.objectContaining({ ok: true }), [["burrow"], [expect.stringMatching(/^burrow-/), "lantern"]]]);
  expect([said["retired"], said["named after the retire"]]).toEqual(["retired", [expect.stringMatching(/^burrow-/)]]);
});
