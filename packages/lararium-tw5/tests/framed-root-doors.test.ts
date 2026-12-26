/**
 * framed-root-doors — every door that can land a FRAMED MEME ROOT (the carrier type, a SOH head still in its text) into a
 * house wiki places it before the record stands: the root stands split into its records, or the door refuses.
 *
 * The house's engines boot the third runtime (`$tw.node` and `$tw.browser` both null), so a `["node"]` startup module never
 * arms there: no listener stands behind these doors, and each door carries the placement law itself.
 *
 *   D0  the house engine boots with neither platform flag
 *   D1  `lares put` founding a framed root lands it split
 *   D2  `lares put` of framed carrier text over a standing plain record lands it split
 *   D3  INGEST of a memetic carrier lands it split
 *   D4  INGEST of a `.tid` whose header names the carrier type over a framed body refuses by name (the meme rides `.mem`)
 *   D4b LOAD of that same `.tid` refuses by name and lands nothing
 *   D5  an editor's draft save of a framed root reaches the store split
 *   D6  a module's `addTiddler` of a framed root reaches the store split
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { bagUri } from "@lararium/mesh/lar-uris";
import { carrierHash } from "@lararium/mesh/crypto";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { framedRootOf } from "../src/place-meme.js";
import { makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { registerActionReactors } from "../src/action-handler.js";
import { VerbTable, type VerbContext } from "../src/verb-dispatcher.js";
import { tw5 } from "./test-tw5.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { openDraft, saveSequence, shoreRig, turns, typeInto, workingBag } from "./wiki-shore-rig.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const CARRIER = "text/memetic-wikitext+tiddlywiki";
const SLOT = "#/a";
const framed = (uri: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${uri.slice(7)}"\n\`\`\`\n\n` +
  `<<~ ahu slot=\`${SLOT}\`>>\n\n! body\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
const kahea = (uri: string): string => `<<~ kahea ahu slot=\`${uri}${SLOT}\`>>`;

/** The law each door keeps: the root stands split (no framed root at its title), its slot stands as its own record. */
const standsSplit = (uri: string, root: Record<string, unknown> | undefined, slot: Record<string, unknown> | undefined): void => {
  expect(root).toBeDefined();
  expect(framedRootOf({ ...root, title: uri })).toBeNull();
  expect(String(root!["text"])).toContain(kahea(uri));
  expect(String(slot?.["text"])).toContain("! body");
};

const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

function putRig() {
  const composite = new CompositeStore();
  const daemon = new MemoryTiddlerStore(bagUri("daemon"));
  composite.addLayer({ bagId: bagUri("daemon"), store: daemon, writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as TiddlerVerbOptions["tw5"] };
  const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: "daemon", because: "sibling-lane", ...args }, ctx());
  const record = async (title: string) => (await daemon.get(title))?.tiddler as Record<string, unknown> | undefined;
  const text = async (title: string) => { const r = await record(title); return r ? String(r["text"] ?? "") : undefined; };
  return { put, text, record };
}

async function ingestRig() {
  const WORKING = "lar:///ha.ka.ba/wikis/door-census/working";
  const repo = openRepo({ backend: new MemoryBackend() });
  const working = new AutomergeDocStore(await repo.create(emptyLarDoc()), WORKING);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: WORKING, store: working, writable: true, defaultWritable: true });
  const table = new VerbTable();
  registerActionReactors(table, { tw5, composite });
  const wave = async (carrier: Record<string, unknown>) => {
    const text = String(carrier["text"]);
    const args = { "source-uri": "file:///scratch/projections/wikis/door-census", "to-bag": WORKING, "change-id": `chg-${Math.random()}`, carriers: [{ diskHash: carrierHash(text), syncedHash: null, ...carrier }] };
    const c: VerbContext = { daemon: composite, cap: async () => ({ ok: true }), asker: "cli",
      invocation: { requestId: "req", title: "lar:///lararium.local.vm/verbs/req", action: "INGEST", args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-15T00:00:00Z" } as Verb } as VerbContext;
    const out = await table.get("INGEST")!(args, c) as Record<string, unknown>;
    return (out["carriers"] as Array<Record<string, unknown>>)[0]!;
  };
  const load = async (carrier: Record<string, unknown>) => {
    const args = { "source-uri": "file:///staged/door-census.tid", "to-bag": WORKING, "change-id": `chg-${Math.random()}`, carriers: [carrier] };
    const c: VerbContext = { daemon: composite, cap: async () => ({ ok: true }),
      invocation: { requestId: "req", title: "lar:///lararium.local.vm/verbs/req", action: "LOAD", args, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-15T00:00:00Z" } as Verb } as VerbContext;
    return await table.get("LOAD")!(args, c) as Record<string, unknown>;
  };
  const record = async (title: string) => { const r = await composite.get(title); return r && !r.meta?.deleted ? r.tiddler as Record<string, unknown> : undefined; };
  return { wave, load, record, shutdown: () => repo.shutdown() };
}

describe.skipIf(wikiSkip)(`the house engine${skipNote}`, () => {
  test("D0 — boots the third runtime: neither platform flag stands, so no node-only startup module arms", async () => {
    const engine = await bootTestWiki();
    const tw = engine.$tw as unknown as { node: unknown; browser: unknown; wiki: unknown };
    expect(tw.wiki).toBeTruthy();
    expect(tw.node).toBeNull();
    expect(tw.browser).toBeNull();
    engine.dispose();
  });
});

describe("the tiddler door places a framed root", () => {
  test("D1 — a put founding a framed root lands the root split and its slot as its own record", async () => {
    const uri = "lar:///t/doors/put-found";
    const r = putRig();
    await r.put({ title: uri, text: framed(uri) });
    standsSplit(uri, await r.record(uri), await r.record(`${uri}${SLOT}`));
  });

  test("D2 — a put of framed carrier text over a standing plain record lands it split", async () => {
    const uri = "lar:///t/doors/put-over-plain";
    const r = putRig();
    await r.put({ title: uri, text: "plain words" });
    expect(await r.text(uri)).toBe("plain words");
    await r.put({ title: uri, text: framed(uri), fields: { type: CARRIER } });
    standsSplit(uri, await r.record(uri), await r.record(`${uri}${SLOT}`));
  });
});

describe.skipIf(wikiSkip)(`the INGEST door places a framed root${skipNote}`, () => {
  test("D3 — a memetic carrier lands split", async () => {
    const uri = "lar:///t/doors/ingest-mem";
    const r = await ingestRig();
    const receipt = await r.wave({ uri, text: framed(uri), ext: ".mem" });
    expect(receipt["decision"]).toBe("ingest");
    standsSplit(uri, await r.record(uri), await r.record(`${uri}${SLOT}`));
    await r.shutdown();
  });

  test("D4 — a `.tid` naming the carrier type over a framed body refuses by name and lands nothing", async () => {
    const uri = "lar:///t/doors/ingest-tid";
    const r = await ingestRig();
    const receipt = await r.wave({ uri, text: `title: ${uri}\ntype: ${CARRIER}\n\n${framed(uri)}`, ext: ".tid" });
    expect(receipt["decision"]).toBe("refuse");
    expect(String(receipt["reason"])).toMatch(/^framed-root-native: /);
    expect(await r.record(uri)).toBeUndefined();
    await r.shutdown();
  });

  test("D4b — LOAD of that same `.tid` refuses by name and lands nothing; CONTROL: its `.mem` twin lands split", async () => {
    const uri = "lar:///t/doors/load-tid";
    const r = await ingestRig();
    await expect(r.load({ title: uri, text: `title: ${uri}\ntype: ${CARRIER}\n\n${framed(uri)}`, ext: ".tid" })).rejects.toThrow(/^framed-root-native: LOAD: /);
    expect(await r.record(uri)).toBeUndefined();
    await r.load({ title: uri, text: framed(uri), ext: ".mem" });
    standsSplit(uri, await r.record(uri), await r.record(`${uri}${SLOT}`));
    await r.shutdown();
  });
});

describe.skipIf(wikiSkip)(`the wiki shore places a framed root before the store holds it${skipNote}`, () => {
  test("D5 — an editor's draft save of a framed root reaches the store split", async () => {
    const uri = "lar:///t/doors/editor-save";
    const r = await shoreRig();
    const draft = openDraft(r, uri, "");
    typeInto(r, draft, framed(uri), { type: CARRIER });
    saveSequence(r, draft);
    await turns(32);
    await r.adaptor.landingIdle();
    const doc = r.doc(workingBag).tiddlers;
    standsSplit(uri, doc[uri]?.tiddler as Record<string, unknown> | undefined, doc[`${uri}${SLOT}`]?.tiddler as Record<string, unknown> | undefined);
    await r.stop();
  });

  test("D6 — a module's addTiddler of a framed root reaches the store split", async () => {
    const uri = "lar:///t/doors/module-write";
    const r = await shoreRig();
    r.wiki.addTiddler(new r.Tiddler({ title: uri, type: CARRIER, text: framed(uri) }));
    await turns(32);
    await r.adaptor.landingIdle();
    const doc = r.doc(workingBag).tiddlers;
    standsSplit(uri, doc[uri]?.tiddler as Record<string, unknown> | undefined, doc[`${uri}${SLOT}`]?.tiddler as Record<string, unknown> | undefined);
    await r.stop();
  });
});
