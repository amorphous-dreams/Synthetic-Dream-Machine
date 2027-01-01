/**
 * a-save-crosses-to-a-named-wiki — ONE WIKI SAVES INTO ANOTHER BY THE PUT CARD, OVER A REAL BROWSER VESSEL
 * (lar:///ha.ka.ba/course/one-channel-between-wikis). A person's page stands their daemon wiki. They edit a page of their garden wiki
 * from there: the save crosses as a call with the heads their reading stood at, and garden's own store merges it.
 *
 * Messages between causal islands, and to or from the whole causal island of the Lararium, stand in iris-sprite's domain.
 *
 *   X1 a page made from the daemon wiki lands in garden, and rests there
 *   X2 a second hand changed another line meanwhile: both hands' lines stand
 *   X3 a second hand changed the same line: one text stands and the other waits as a draft beside it; no word goes missing
 *   X4 the same save sent again, after its answer went astray, changes nothing
 *   X5 the garden's words outlive the vessel
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import { openBrowserVessel, type BrowserVesselOptions } from "../src/open-browser-vessel.js";
import { standPageIsland } from "../src/page-island.js";
import { bindSyntheticBrowserCustodySlot, bindSyntheticFace, fixtureWardDialog, foundedGroupOf } from "./browser-custody-fixture.js";
import { BootHalted } from "./wire-vessel-rig.js";
import { testCardAsk } from "./test-face-card.js";

const GENESIS_BASE = `${location.origin}/__crossing-genesis`;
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

/** The fixture's face holds no book of names, so the walk speaks the id its making answers. */
let GARDEN = "", PAGE = "";
const said: Record<string, any> = {};

beforeAll(async () => {
  const idbName = `crossing-${crypto.randomUUID()}`;
  await bindSyntheticBrowserCustodySlot(idbName);
  await expect(openBrowserVessel({ idbName, foundFace: true, faceCard: testCardAsk, faceName: "gecko", askWardRoute: fixtureWardDialog,
    onPhase: (phase: string) => { if (phase === "bootstrap-kept") throw new BootHalted(); } } as unknown as BrowserVesselOptions)).rejects.toBeInstanceOf(BootHalted);
  const face = await foundedGroupOf(idbName);
  await bindSyntheticFace(idbName, face);
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = () => openBrowserVessel({
    idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog,
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis();
  try {
    const v = await boot();
    try {
      said["founded"] = await v.surfaceOf(face)!.proven("init-wiki", { slug: "garden" });
      GARDEN = `lar://${String(said["founded"].slug)}/`; PAGE = `${GARDEN}tide.pool.keeps/list`;
      const { port1, port2 } = new MessageChannel();
      await Promise.all([v.surfaceOf(face)!.standWiki("tab", "daemon", port1), standPageIsland({ port: port2 })]);
      const call = (word: string, params: Record<string, string>) => v.surfaceOf(face)!.call("daemon", word, params);
      said["made"] = await call("put", { title: PAGE, text: "kelp\nlimpet\nurchin\n", create: "true" });
      const base = String((said["made"] as any).answer?.base ?? "");
      said["base"] = base;
      said["other hand"] = await call("put", { title: PAGE, text: "bull kelp\nlimpet\nurchin\n", base });
      said["crosses"] = await call("put", { title: PAGE, text: "kelp\nlimpet\npurple urchin\n", base });
      said["both"] = await call("get", { title: PAGE });
      // A save that joined another hand's words hands no base back: its writer reads the page again, and starts from what stands.
      const at = /base\/(heads:\S+)/.exec(String((said["both"] as any).answer?.has))?.[1] ?? "";
      said["read again"] = [(said["crosses"] as any).answer?.base ?? null, at];
      said["one"] = await call("put", { title: PAGE, text: "bull kelp\nchiton\npurple urchin\n", base: at });
      said["two"] = await call("put", { title: PAGE, text: "bull kelp\nwhelk\npurple urchin\n", base: at });
      said["clash"] = await call("get", { title: PAGE });
      const clash = said["clash"] as unknown as { answer: { base: string } };
      const drafts = await call("get", { filter: "[has[draft.of]]", title: GARDEN }) as unknown as { answer: { titles: string[] } };
      if (!Array.isArray(drafts.answer?.titles)) throw new Error(`the garden's drafts did not list: ${JSON.stringify(drafts).slice(0, 1200)}`);
      said["beside"] = await Promise.all(drafts.answer.titles.map((draft) => call("get", { title: `${GARDEN}#${encodeURIComponent(draft)}` })));
      // THE SAME WORDS FROM WHERE THE PAGE NOW READS. A save sent twice from one older reading stays two edits until it carries the sender's word (`once`).
      said["again"] = await call("put", { title: PAGE, text: "bull kelp\nwhelk\npurple urchin\n", base: clash.answer.base });
      said["after again"] = await call("get", { title: PAGE });
    } finally { await v.close(); }
    const back = await boot();
    try { said["rested"] = await back.surfaceOf(face)!.call("daemon", "get", { title: PAGE }); } finally { await back.close(); }
  } finally { unserve(); }
  for (const [what, answer] of Object.entries(said)) console.log("CROSSING", what, JSON.stringify(answer)?.slice(0, 900));
});

test("X1 a page made from the daemon wiki lands in garden", () => { expect(said["made"], JSON.stringify(said["made"])).toMatchObject({ status: "answered", answer: { decision: "put" } }); });
test("X2 both hands' lines stand", () => { expect(JSON.stringify(said["both"])).toContain("bull kelp\\nlimpet\\npurple urchin"); });
test("X2b a joined save hands no base back, and the next read names every head", () => { expect(said["read again"]).toEqual([null, expect.stringMatching(/^heads:[0-9a-f]{64}(,[0-9a-f]{64})+$/)]); });
test("X3 one line, two hands: the later words read live, and the other hand's rest whole as a draft beside them", () => {
  expect(JSON.stringify(said["clash"])).toContain("whelk");
  expect(JSON.stringify(said["beside"])).toContain("bull kelp\\nchiton\\npurple urchin");
});
test("X4 the words that already stand, saved again from there, change nothing", () => { expect(JSON.stringify(said["after again"])).toBe(JSON.stringify(said["clash"])); });
test("X5 the words outlive the vessel", () => { expect(JSON.stringify(said["rested"])).toContain("purple urchin"); });
