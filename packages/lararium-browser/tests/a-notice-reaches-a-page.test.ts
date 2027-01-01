/**
 * a-notice-reaches-a-page — WHAT THE HOUSE HAS TO TELL A PERSON REACHES THE PAGE THEY LOOK AT (`page-notices`). In a real vessel a page
 * stands its face's wiki and reads a second one beside it. A press the house refuses says so on that page; a bag that joins the wiki
 * beside raises the vessel's notice, and it crosses that wiki's port to the page. No second engine wakes for either.
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { openBrowserVessel, type BrowserVesselOptions } from "../src/open-browser-vessel.js";
import { standPageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

const GENESIS_BASE = `${location.origin}/__notice-genesis`;
const fromDisk = async (rel: string): Promise<Uint8Array> => Uint8Array.from(atob(await commands.readFile(`../../genesis/${rel}`, "base64")), (c) => c.charCodeAt(0));

const seen: Record<string, unknown> = {};
/** What the port beside said, and the wait for one message on it. */
const said: string[] = [], hearing = new Set<() => void>();
const heard = (is: (said: string) => boolean): Promise<string> => new Promise((done) => { const look = (): void => { const hit = said.find(is); if (hit !== undefined) { hearing.delete(look); done(hit); } }; hearing.add(look); look(); });
const within = (what: Promise<string>): Promise<string> => Promise.race([what, new Promise<string>((done) => setTimeout(() => done("nothing came"), 30_000))]); // clockless: b — a bound on a wait that would otherwise hold the suite; it decides no order

beforeAll(async () => {
  const idbName = `notice-${crypto.randomUUID()}`, real = globalThis.fetch;
  await bindSyntheticBrowserCustodySlot(idbName);
  const halted = { idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog, onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); } };
  await expect(openBrowserVessel(halted as unknown as BrowserVesselOptions)).rejects.toBeInstanceOf(BootHalted);
  const face = await foundedGroupOf(idbName);
  await bindSyntheticFace(idbName, face);
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.startsWith(GENESIS_BASE)) return real(input, init);
    try { return new Response(await fromDisk(url.slice(GENESIS_BASE.length + 1)) as BodyInit); } catch { return new Response(null, { status: 404 }); }
  }) as typeof fetch;
  try {
    const v = await openBrowserVessel({ idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
      onPortMessage: (_binding: string, _surface: string, msg: unknown) => { said.push(JSON.stringify(msg)); for (const look of [...hearing]) look(); },
      workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url) } as unknown as BrowserVesselOptions);
    try {
      const surface = v.surfaceOf(face)!, { port1, port2 } = new MessageChannel();
      const [, page] = await Promise.all([surface.standWiki("tab", "daemon", port1), standPageIsland({ port: port2 })]);
      const { $tw } = page.context.tw5 as any, REFUSED = "$:/temp/lares/alert/house/press";
      /** The page's own button: a pressed verb rests as one tiddler. */
      const press = (verb: string, args: Record<string, string>) => $tw.wiki.addTiddler(new $tw.Tiddler({ title: `lar:///lararium.local.vm/verb/${verb}`, verb, "lares-dispatch": "1",
        ...Object.fromEntries(Object.entries(args).map(([name, value]) => [`arg-${name}`, value])) }));
      const onPage = (title: string) => new Promise<string>((done) => { $tw.wiki.addEventListener("change", (moved: Record<string, unknown>) => { const text = moved[title] && $tw.wiki.getTiddlerText(title); if (text) done(text); }); });
      const refused = onPage(REFUSED);
      press("add-bag", { slug: "garden", bagUrl: "lar:///ha.ka.ba/bags/soup" });
      seen["refused"] = await within(refused);
      seen["made"] = await surface.proven("init-wiki", { slug: "garden" });
      const garden = String((seen["made"] as { slug?: unknown }).slug);
      // A call wakes the wiki, and nobody opened it: the page hears that it runs all the same.
      const SWITCHER = "$:/temp/lares/switcher", running = (): string[] => String($tw.wiki.getTiddler(SWITCHER)?.fields.awake ?? "").split(" ");
      seen["ran before"] = running().includes(garden);
      const runs = new Promise<string>((done) => { $tw.wiki.addEventListener("change", () => { if (running().includes(garden)) done("runs"); }); });
      seen["called"] = await surface.call(garden, "get", { title: "$:/SiteTitle" });
      seen["ran after"] = await within(runs);
      seen["opened wiki"] = await surface.openWiki(garden);
      seen["woke"] = await surface.wake(garden, "beside");
      seen["opened"] = surface.place(garden, "beside", { type: "port:open", portId: "beside", wikiUri: garden, width: "full", actor: "beside", edits: true, maxBatchBytes: 1 << 20 });
      await within(heard((said) => said.includes("port:snapshot")));
      const crossed = heard((said) => said.includes("Bag added to"));
      press("add-bag", { slug: garden, bagUrl: "lar:///ha.ka.ba/bags/crossroads" });
      seen["crossed"] = await within(crossed);
      seen["port"] = said.filter((one) => one.includes("$:/temp/lares/alert/")).map((one) => one.slice(0, 300));
      seen["alerts"] = $tw.wiki.filterTiddlers("[all[tiddlers]prefix[$:/temp/lares/alert/]]").map((t: string) => `${t}: ${$tw.wiki.getTiddlerText(t)}`);
      seen["engines"] = [surface.engines("daemon"), surface.engines(garden)];
    } finally { await v.close(); }
  } finally { globalThis.fetch = real; }
  console.log("NOTICE", JSON.stringify(seen));
});

test("a press the house refuses says so on the page that pressed", () => { expect(seen["refused"]).toContain("add-bag did not run"); });
test("RED: the vessel's notice for a wiki shown beside crosses its port to the page", () => { expect(seen["crossed"], JSON.stringify(seen)).toContain("Bag added to"); });
test("RED: a wiki that came up by another road than this page's shows there as running", () => { expect([seen["ran before"], seen["ran after"]], JSON.stringify(seen["called"])).toEqual([false, "runs"]); });
test("no second engine wakes for either", () => { expect(seen["engines"]).toEqual([["tab"], ["worker"]]); });
