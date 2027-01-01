/**
 * page-wiki-in-a-vessel — A PAGE RUNS ITS FACE'S DAEMON WIKI OVER A REAL VESSEL (lar:///ha.ka.ba/memory/rulings/the-page-stands-as-the-daemon-wiki).
 *
 * Two faces stand founded in one browser store, A worn and B lit beside it. The vessel hands each face's page one port, and the page
 * stands that face's daemon wiki on its own thread.
 *
 *   V1 A's page stands its wiki, and a save there rests in the vessel past a whole restart
 *   V2 B's page stands B's own wiki: it reads nothing A wrote, and A's page reads nothing of B's
 *   V3 the page holds no document of the vessel's own bag, and names no face's plane
 *   V5 a page that stands the herm holds the place's canon and saves into the herm's own working layer
 *   V6 each face's daemon wiki answers from one engine: its page's, or a worker's that an errand wakes and an arriving page sends off
 *   V7 a page that shows a face's daemon wiki beside its own reads it through a worker's port, which an arriving page leaves standing
 *   V8 each face reads the other's daemon and named wikis by address, lists every wiki and searches them all in one ask; a visit
 *      reads no private layer, and a face that shuts answers none
 *   V9 each face reads its own intents, and a Nexus's offers, with no island of the house between
 *   V10 each page signs as its face does in that wiki alone: two faces apart, the same after a restart, and nobody in the herm
 *   V12 a press on a name act from one face's page runs for that face, and its page alone hears what came of it; this vessel crossed to
 *      no Nexus, so the act refuses for want of a board
 *   V4 a page that left stands no wiki again under its old session, and the vessel still closes
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { lockFaceCustody } from "../src/browser-face-custody.js";
import { makeBrowserPersonaPetnameStore } from "../src/browser-vessel-identity.js";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
import { standPageIsland, type PageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { LARES_DISPATCH_FIELD } from "@lararium/mesh/lar-uris";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

/** The tree's own genesis, read off disk through the runner: its dev server would serve an extensionless CAS blob as a module. */
const GENESIS_BASE = `${location.origin}/__page-wiki-genesis`;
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


/** One tab of one face: its session, and the wiki its page stands. */
async function tab(v: BrowserVesselResult, face: string, session: string, surface = "daemon"): Promise<PageIsland> {
  const { port1, port2 } = new MessageChannel();
  const [, island] = await Promise.all([v.surfaceOf(face)!.standWiki(session, surface, port1), standPageIsland({ port: port2 })]);
  return island;
}
const signs = (island: PageIsland): string => reads(island, "$:/status/UserName") ?? "";
const save = (island: PageIsland, title: string, text: string): void => { const { $tw } = island.context.tw5 as any; $tw.wiki.addTiddler(new $tw.Tiddler({ title, text })); };
const reads = (island: PageIsland, title: string): string | undefined => (island.context.tw5 as any).$tw.wiki.getTiddlerText(title);

/** What each binding heard, and the wait for one message on it. */
const heard: { binding: string; msg: Record<string, any> }[] = [], waiting = new Set<() => void>();
const hear = (binding: string, _surface: string, msg: unknown): void => { heard.push({ binding, msg: msg as Record<string, any> }); for (const look of [...waiting]) look(); };
const once = (binding: string, is: (msg: Record<string, any>) => boolean): Promise<Record<string, any>> => new Promise((done) => {
  const look = (): void => { const hit = heard.find((h) => h.binding === binding && is(h.msg)); if (hit) { waiting.delete(look); done(hit.msg); } };
  waiting.add(look); look();
});
/** Show one face's daemon wiki beside the page's own: open its port, save one page there by the wiki's own call, and read titles back over the port. */
async function beside(v: BrowserVesselResult, face: string, binding: string, writes: { title: string; text: string }) {
  const surface = v.surfaceOf(face)!, place = (msg: Record<string, unknown>) => surface.place("daemon", binding, { portId: binding, ...msg });
  const woke = await surface.wake("daemon", binding);
  const opened = place({ type: "port:open", wikiUri: "daemon", width: "story", actor: binding, edits: true, maxBatchBytes: 1 << 20 });
  if (woke !== null || !opened.ok) return { woke, opened };
  await once(binding, (m) => m["type"] === "port:reset" || (m["type"] === "port:snapshot" && m["i"] === m["n"]));
  const written = await surface.call("daemon", "put", { ...writes, create: "true" });
  return { read: async (title: string) => {
    place({ type: "port:ask", askId: title, kind: "load", subject: title });
    return JSON.stringify(await once(binding, (m) => m["type"] === "port:answer" && m["askId"] === title));
  }, written };
}

const TITLE = "What the tide left";
const seen: Record<string, unknown> = {}, said: Record<string, unknown> = {};
const steps = (what: string, answer: unknown): void => { said[what] = answer; };

beforeAll(async () => {
  const idbName = `page-wiki-${crypto.randomUUID()}`, groups: string[] = [];
  for (const name of ["gecko", "moth"]) {
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(openBrowserVessel(halted({ idbName, foundFace: groups.length ? { beside: [...groups] } : true, faceCard: testCardAsk, faceName: name, askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
    groups.push(await foundedGroupOf(idbName));
  }
  for (const group of groups) await bindSyntheticFace(idbName, group);
  const petnames = await makeBrowserPersonaPetnameStore(idbName);
  for (const [ordinal, pet] of ["amber", "birch"].entries()) await petnames.set(ordinal, pet);
  const [a, b] = groups as [string, string];
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = (face: string) => openBrowserVessel({
    idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog, onPortMessage: hear,
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis();
  try {
    await (await boot(b)).close();
    const v = await boot(a);
    try {
      let mark = performance.now();
      const atA = await tab(v, a, "tab-a");
      seen["a stands in ms"] = Math.round(performance.now() - mark);
      save(atA, TITLE, "words of A");
      seen["bags"] = [...atA.context.composite.layerIds];
      expect(await v.faceProviders.lit(b)).toBe("lit");
      mark = performance.now();
      const atB = await tab(v, b, "tab-b");
      seen["b stands in ms"] = Math.round(performance.now() - mark);
      seen["signs"] = [signs(atA), signs(atB)];
      seen["b before its own"] = reads(atB, TITLE);
      save(atB, TITLE, "words of B");
      seen["a after b"] = reads(atA, TITLE);
      seen["painted"] = (atA.context.tw5 as any).$tw.wiki.getTiddler("$:/temp/lares/switcher")?.fields ?? null;
      const press = (at: PageIsland, verb: string): void => { const { $tw } = at.context.tw5 as any; $tw.wiki.addTiddler(new $tw.Tiddler({ title: `lar:///lararium.local.vm/verb/${verb}`, verb, [LARES_DISPATCH_FIELD]: "1" })); };
      const answer = (at: PageIsland): Record<string, unknown> | undefined => (at.context.tw5 as any).$tw.wiki.getTiddler("$:/temp/lares/face/names/said")?.fields;
      const names = (at: PageIsland): unknown => (at.context.tw5 as any).$tw.wiki.getTiddler("$:/temp/lares/face/names")?.fields["board"];
      press(atB, "face-take-down");
      // The page hears its answer as a tiddler in its own engine; the walk waits for that tiddler to move, and the suite's own limit ends a silence.
      await new Promise<void>((heard) => { const { wiki } = (atB.context.tw5 as any).$tw, look = (): void => { if (answer(atB)?.["band"] === "refused") { wiki.removeEventListener("change", look); heard(); } }; wiki.addEventListener("change", look); look(); });
      seen["pressed"] = { alerts: (atB.context.tw5 as any).$tw.wiki.filterTiddlers("[all[tiddlers]tag[$:/tags/Alert]search:text[did not run]]"), b: answer(atB), a: answer(atA) ?? null, names: [names(atA), names(atB)] };
      await v.pool.closeSession("tab-a");
      await v.endPageWiki("tab-b", "the tab closed");
      for (const [name, face] of [["worn", a], ["beside", b]] as const) {
        const surface = v.surfaceOf(face)!, steps: unknown[] = [[...surface.engines("daemon")]];
        steps.push(await surface.call("daemon", "get", { title: TITLE }), [...surface.engines("daemon")]);
        // A put runs in the worker as the page arrives; the page then holds the only engine, and reads that put.
        const put = surface.call("daemon", "put", { title: `${TITLE} at dawn`, text: name, create: "true" }), island = await tab(v, face, `late-${name}`);
        steps.push(await put, [...surface.engines("daemon")], reads(island, `${TITLE} at dawn`), await surface.call("daemon", "get", { title: `${TITLE} at dawn` }));
        await v.endPageWiki(`late-${name}`, "the tab closed");
        steps.push([...surface.engines("daemon")]);
        seen[name] = steps;
        const shown = await beside(v, face, `beside-${name}`, { title: `${TITLE} beside`, text: `${name} beside` }), lent = [...surface.engines("daemon")];
        const own = await tab(v, face, `own-${name}`), both = [...surface.engines("daemon")];
        seen[`${name} port`] = { shown, lent, both, own: reads(own, `${TITLE} beside`), port: "read" in shown ? await shown.read!(TITLE) : null };
        v.closePort(`beside-${name}`);
        await v.endPageWiki(`own-${name}`, "the tab closed");
      }
      const NAMED = "lar://lararium/two.faces.visit/named", OWN = "lar:///two.faces.visit/own", KEPT = "lar:///two.faces.visit/kept";
      for (const [face, pet] of [[a, "amber"], [b, "birch"]] as const) {
        for (const title of [NAMED, OWN]) steps(`${pet} puts ${title}`, await v.surfaceOf(face)!.call("daemon", "put", { title, text: `driftwood of ${pet}`, create: "true" }));
        steps(`${pet} keeps`, await v.surfaceOf(face)!.call("daemon", "put", { title: KEPT.replace("lar:///", "lar://lararium/"), bag: "personal", text: `secret of ${pet}`, create: "true" }));
      }
      for (const [face, pet, other] of [[a, "amber", "birch"], [b, "birch", "amber"]] as const) {
        const call = (verb: string, params: Record<string, unknown>) => v.surfaceOf(face)!.call("daemon", verb, params);
        seen[`${pet} visits`] = {
          own: await call("get", { title: `${other}:${OWN}` }), named: await call("get", { title: `lar://${other}@lararium/two.faces.visit/named` }),
          kept: await call("get", { title: `lar://${other}@lararium/two.faces.visit/kept` }),
          layers: await call("lar:///engine.layer.reads", { title: `${other}:lar:///` }),
          put: said[`${pet} keeps`], intents: await call("lar:///face.intent.reads", {}), offers: await call("lar:///realm.offer.shows", { nexus: "nexus-of-no-offers" }), untabled: await call("lar:///realm.offer.shows", {}),
          mine: await call("get", { title: "lar://lararium/two.faces.visit/kept" }),
          cards: await call("get", { filter: "[all[wikis]]" }), all: await call("get", { filter: "[all[wikis]] :visit[search[driftwood]]" }),
        };
      }
      mark = performance.now();
      const atHerm = await tab(v, a, "tab-herm", "herm");
      seen["herm stands in ms"] = Math.round(performance.now() - mark);
      seen["herm pages"] = (atHerm.context.tw5 as any).$tw.wiki.filterTiddlers("[all[tiddlers+shadows]prefix[lar:///ha.ka.ba/]count[]]")[0];
      save(atHerm, TITLE, "words of the place");
      seen["herm signs"] = signs(atHerm);
      seen["herm reads"] = reads(atHerm, TITLE);
      await v.pool.closeSession("tab-herm");
      seen["again"] = await tab(v, b, "tab-b").then(() => "stands", (err: unknown) => String(err));
      lockFaceCustody(idbName, b);
      await v.faceProviders.drop(b, "the face locked");
      seen["shut"] = await v.surfaceOf(a)!.call("daemon", "get", { title: `birch:${OWN}` });
    } finally { await v.close(); }
    const again = await boot(a);
    try { const late = await tab(again, a, "tab-a2"); seen["a rested"] = reads(late, TITLE); seen["a signs again"] = signs(late); } finally { await again.close(); }
  } finally { unserve(); }
  console.log("PAGE WIKI", JSON.stringify(seen));
  console.log("PUTS", JSON.stringify(said));
});

test("V1 a save on the page rests past a whole restart", () => { expect(seen["a rested"]).toBe("words of A"); });
test("V2 each face's page stands its own wiki", () => { expect([seen["b before its own"], seen["a after b"]]).toEqual([undefined, "words of A"]); });
test("V3 the page holds its layers, its canon and the floor, and no bag of the vessel's own", () => {
  const bags = seen["bags"] as string[];
  expect(bags).toContain("lar:///ha.ka.ba/wikis/daemon/working");
  expect(bags.filter((bag) => bag === "lar:///ha.ka.ba/bags/daemon" || /persona-|secret/.test(bag))).toEqual([]);
});
test("V5 the herm stands on a page too", () => {
  expect(seen["herm reads"]).toBe("words of the place");
  expect(Number(seen["herm pages"])).toBeGreaterThan(100);
});
test.for([["worn", "words of A"], ["beside", "words of B"]])("V6 the %s face's daemon wiki runs in one engine at every step", ([name, words]) => {
  const [before, got, awake, put, arrived, late, again, after] = seen[name!] as unknown[];
  expect(before, "no page stands").toEqual([]);
  expect(JSON.stringify(got), "a worker woke and read the face's own words").toContain(words);
  expect([awake, put, arrived]).toEqual([["worker"], expect.objectContaining({ status: "answered" }), [`late-${name}`]]);
  expect([late, again, after]).toEqual([name, expect.objectContaining({ status: "answered" }), []]);
});
test.for([["worn", "words of A"], ["beside", "words of B"]])("V7 the %s face's daemon wiki shows beside another page's own, and a page that arrives leaves that port standing", ([name, words]) => {
  const { shown, ...at } = seen[`${name} port`] as Record<string, any>;
  expect(shown["written"], JSON.stringify(shown)).toMatchObject({ status: "answered", answer: { decision: "put" } });
  expect(at).toMatchObject({ lent: ["worker"], both: [`own-${name}`, "worker"], own: `${name} beside` });
  expect(at["port"], "the port still answers").toContain(words);
});
test.for([["amber", "birch"], ["birch", "amber"]])("V8 %s visits %s", ([pet, other]) => {
  const at = seen[`${pet} visits`] as Record<string, any>, text = (key: string): string => JSON.stringify(at[key]);
  for (const key of ["own", "named"]) expect(text(key), key).toContain(`driftwood of ${other}`);
  expect(at["put"], "the private words landed first").toMatchObject({ status: "answered", answer: { layer: "personal" } });
  expect([text("mine").includes(`secret of ${pet}`), at["kept"].status, text("kept").includes("secret")], "a private layer answers its own face alone").toEqual([true, "answered", false]);
  expect(text("cards")).toContain(`${other}:lar:///`);
  expect(at["layers"], text("layers")).toMatchObject({ status: "answered", answer: { visit: true } });
  expect(text("layers")).not.toContain("/temp");
  for (const face of [pet, other]) expect(text("all"), "one ask reads both daemon wikis").toContain(`${face}:${"lar:///two.faces.visit/own"}`);
  expect(text("all")).toContain("two.faces.visit/named");
  expect(at["all"].answer.visited.failed, text("all")).toEqual([]);
});
test.for([["amber"], ["birch"]])("V9 %s reads its own intents and an offer table at the vessel", ([pet]) => {
  const at = seen[`${pet} visits`] as Record<string, any>;
  expect(at["intents"], JSON.stringify(at["intents"])).toMatchObject({ status: "answered", answer: { standing: "stands", entries: [] } });
  expect(at["offers"], JSON.stringify(at["offers"])).toMatchObject({ status: "answered", answer: { nexus: "nexus-of-no-offers", offers: [] } });
  expect(at["untabled"], JSON.stringify(at["untabled"])).toMatchObject({ status: "refused", reason: "offer-no-nexus" });
});
test("V8 a face that shut answers no visit", () => { expect(JSON.stringify(seen["shut"])).toContain("face-not-open"); });
test("V10 each page signs as its face in that wiki", () => {
  const [a, b] = seen["signs"] as string[];
  expect([a, b].every((id) => /^[0-9a-f]{12}$/.test(id!)), JSON.stringify([a, b])).toBe(true);
  expect(a).not.toBe(b);
  expect([seen["a signs again"], seen["herm signs"]]).toEqual([a, ""]);
});
test("V11 the switcher tells a page the id its face signs by in the wiki it shows", () => {
  expect((seen["painted"] as Record<string, unknown> | null)?.["user-id-daemon"]).toBe((seen["signs"] as string[])[0]);
});

test("V12 a press on a name act speaks for the face whose page pressed it", () => {
  const { a, b, names, alerts } = seen["pressed"] as { alerts: string[]; a: unknown; b: Record<string, unknown>; names: unknown };
  expect([a, b["verb"], names]).toEqual([null, "face-take-down", ["unheard", "unheard"]]);
  expect(String(b["text"])).toContain("holds no public WHO board");
  expect(alerts, "the page says it once").toEqual([]);
});
test("V4 a page that left stands nothing under its old session", () => { expect(seen["again"]).toContain("session-ended"); });
