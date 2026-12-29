/**
 * browser-two-faces-named-wiki — TWO LIT FACES WRITE ONE NAMED WIKI IN ONE REAL VESSEL, each in its own layers of it
 * (lar:///ha.ka.ba/lares/api/pono/session-contract#/rulings).
 *
 * The walk founds faces A and B in one browser store and boots the whole vessel wearing A, B lit beside it. B never wore this vessel,
 * as a face that joined from another device never has, so its catalog begins here at its first light. Each face's page opens the wiki `lararium` over its own surface and saves one
 * title there. The vessel then boots wearing B.
 *
 *   NW1 RED the save of a face lit beside the worn one lands, in that face's own layer; each face reads its own words, and the other's
 *       page hears nothing of them
 *   NW2 RED the words rest: the vessel boots again wearing B, and B's page reads them
 *   NW3 CONTROL: the herm stands once for the place, so what B saves there reads back on A's page
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift
 */
import { beforeAll, expect, test } from "vitest";
import { commands } from "vitest/browser";
import type { PortHolderMsg } from "@lararium/mesh/record-port";
import { openBrowserVessel, type BrowserVesselOptions, type BrowserVesselResult } from "../src/open-browser-vessel.js";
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

type Heard = { readonly binding: string; readonly surface: string; readonly msg: PortHolderMsg & Record<string, any> };
const heard: Heard[] = [];
const waiting = new Set<() => void>();
const hear = (binding: string, surface: string, msg: PortHolderMsg): void => { heard.push({ binding, surface, msg: msg as Heard["msg"] }); for (const look of [...waiting]) look(); };
/** The first message on a binding that `is` accepts, now or once it arrives. */
const once = (binding: string, is: (msg: Heard["msg"]) => boolean): Promise<Heard["msg"]> => new Promise((done, fail) => {
  const look = (): void => {
    const reset = heard.find((h) => h.binding === binding && h.msg.type === "port:reset");
    const hit = heard.find((h) => h.binding === binding && is(h.msg));
    if (!hit && !reset) return;
    waiting.delete(look);
    if (hit) done(hit.msg); else fail(new Error(`${binding}: ${JSON.stringify(reset!.msg)}`));
  };
  waiting.add(look); look();
});

/** One face's page on one wiki, over that face's own surface. */
async function page(v: BrowserVesselResult, group: string, wiki: string, binding: string) {
  const surface = v.surfaceOf(group)!;
  const place = (msg: Record<string, unknown>): void => { const placed = surface.place(wiki, binding, { portId: binding, ...msg } as never); if (!placed.ok) throw new Error(`${binding} ${String(msg["type"])}: ${placed.reason}`); };
  expect(await surface.wake(wiki, binding), `${binding} wakes ${wiki}`).toBeNull();
  place({ type: "port:open", wikiUri: wiki, width: "story", actor: binding, edits: true, maxBatchBytes: 1 << 20 });
  await once(binding, (m) => m.type === "port:snapshot" && m["i"] === m["n"]);
  let asks = 0;
  return {
    save: async (title: string, text: string): Promise<Record<string, any>> => {
      place({ type: "port:write", records: [{ title, fields: { title, text } }] });
      return (await once(binding, (m) => m.type === "port:written" && m["records"].some((r: { title: string }) => r.title === title)))["records"].find((r: { title: string }) => r.title === title);
    },
    reads: async (title: string): Promise<string | null> => {
      const askId = `load-${++asks}`;
      place({ type: "port:ask", askId, kind: "load", subject: title });
      const answer = await once(binding, (m) => m.type === "port:answer" && m["askId"] === askId);
      return /words of [AB]/.exec(JSON.stringify(answer["result"] ?? null))?.[0] ?? null;
    },
  };
}

const TITLE = "A page both faces keep", AT_HERM = "A page the place keeps";
const saved: Record<string, Record<string, any>> = {}, read: Record<string, string | null> = {};
let rested: string | null = null;

beforeAll(async () => {
  const idbName = `two-faces-named-${crypto.randomUUID()}`, groups: string[] = [];
  for (const name of ["gecko", "moth"]) {
    await bindSyntheticBrowserCustodySlot(idbName);
    await expect(openBrowserVessel(halted({ idbName, foundFace: groups.length ? { beside: [...groups] } : true, faceCard: testCardAsk, faceName: name, askWardRoute: fixtureWardDialog }))).rejects.toBeInstanceOf(BootHalted);
    groups.push(await foundedGroupOf(idbName));
  }
  for (const group of groups) await bindSyntheticFace(idbName, group);
  const [a, b] = groups as [string, string];
  const genesisSeed = JSON.parse(new TextDecoder().decode(await fromDisk("seed.json")));
  const boot = (face: string) => openBrowserVessel({
    idbName, face, wikiId: "lararium", genesisSeed, genesisCasBaseUrl: GENESIS_BASE, askWardRoute: fixtureWardDialog, onPortMessage: hear,
    daemonWorkerUrl: new URL("./fixtures/two-faces-daemon.worker.ts", import.meta.url),
    workerScriptUrl: new URL("./fixtures/two-faces-wiki.worker.ts", import.meta.url),
  } as unknown as BrowserVesselOptions);
  const unserve = serveGenesis();
  try {
    const v = await boot(a);
    try {
      expect(await v.faceProviders.lit(b)).toBe("lit");
      const atA = await page(v, a, "lararium", "a-named"), atB = await page(v, b, "lararium", "b-named");
      saved["b"] = await atB.save(TITLE, "words of B");
      read["a before its own"] = await atA.reads(TITLE);
      saved["a"] = await atA.save(TITLE, "words of A");
      read["a"] = await atA.reads(TITLE); read["b"] = await atB.reads(TITLE);
      const hermB = await page(v, b, "herm", "b-herm"), hermA = await page(v, a, "herm", "a-herm");
      saved["herm"] = await hermB.save(AT_HERM, "words of B");
      read["herm on a"] = await hermA.reads(AT_HERM);
    } finally { await v.close(); }
    const again = await boot(b);
    try { rested = await (await page(again, b, "lararium", "b-again")).reads(TITLE); } finally { await again.close(); }
  } finally { unserve(); }
});

test("NW1 RED each face's save on a named wiki lands in its own layer, and the other's page hears nothing", () => {
  expect([saved["b"]!["refused"], saved["a"]!["refused"]]).toEqual([undefined, undefined]);
  expect(read).toMatchObject({ "a before its own": null, a: "words of A", b: "words of B" });
  const toldOf = (binding: string, words: string): boolean => heard.some((h) => h.binding === binding && JSON.stringify(h.msg).includes(words));
  expect([toldOf("a-named", "words of B"), toldOf("b-named", "words of A")]).toEqual([false, false]);
  expect([toldOf("a-named", "words of A"), toldOf("b-named", "words of B")], "CONTROL: each hears its own").toEqual([true, true]);
  expect([...new Set(heard.map((h) => h.surface))].sort(), "each page hears the word it opened, never a face's key").toEqual(["herm", "lararium"]);
});

test("NW2 RED the words of a face that wrote beside the worn one rest, and it reads them once it wears the vessel", () => {
  expect(rested).toBe("words of B");
});

test("NW3 CONTROL: the herm stands once for the place, whichever face writes there", () => {
  expect([saved["herm"]!["refused"], read["herm on a"]]).toEqual([undefined, "words of B"]);
});
