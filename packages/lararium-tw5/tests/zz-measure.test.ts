// THROWAWAY MEASURE (never committed): the page's opening snapshot, whole against bodiless, no browser.
import { test } from "vitest";
import { Session } from "node:inspector";
import { MessageChannel } from "node:worker_threads";
import { readFileSync } from "node:fs";
import path from "node:path";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc } from "@lararium/mesh/base-doc";
import { realPort, addBag } from "./record-port-real-rig.js";
import { Repo } from "./wiki-shore-rig.js";
import { REPO, houseSkins, vendoredCore } from "./test-wiki.js";
import { readCarrierFiles } from "../src/carrier-files.js";
import { deserializeCarrier } from "../src/deserializer.js";
import { makeBootHandoff } from "../src/glass-handoff.js";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { censusRecords, censusPreloads } from "../src/port-census.js";
import { bootSetTitles, bootSetModuleTitles } from "../src/boot-census.js";
import { naluFieldsOf } from "../src/nalu-form.js";
import { TW5Engine } from "../src/tw5-vm.js";

const ms = (a: number) => Math.round(performance.now() - a);
const gc = (globalThis as any).gc as undefined | (() => void);
const heap = () => { gc?.(); gc?.(); return +(process.memoryUsage().heapUsed / 1048576).toFixed(1); };
const origin = { kind: "crdt-remote", edgeIsland: "x" } as const;

async function run(total: number, width: "full" | "skinny", batch = 262144) {
  const canonRecords = new Map<string, any>();
  for (const c of readCarrierFiles(REPO, "bags")) { try { for (const r of deserializeCarrier(readFileSync(path.join(REPO, c.path), "utf8"), { title: c.path }).records as any[]) canonRecords.set(r.title, r); } catch { /* skip */ } }
  const sizes = JSON.parse(readFileSync(process.env.ZZ_SIZES!, "utf8")) as [number, number][];
  const words = "ahi nalu kalo wai hale tiddler wiki page island CRDT merge <$list filter='[tag[x]]'> \"quoted\" ''bold''\n".repeat(10500);
  const hand: any[] = [], want = Math.max(0, total - canonRecords.size);
  for (let i = 0; i < want; i++) { const [h, t] = sizes[i % sizes.length]!; hand.push({ title: `lar:///ha.ka.ba/daemon/note-${i}`, tags: "note daemon", modified: "20261224000000000", caption: words.slice(0, Math.min(h, 400)).replace(/\n/g, " "), text: words.slice(i % 97, (i % 97) + t) }); }
  const r = await realPort();
  const canon = addBag(r, "lar:///w/canon");
  await canon.writeFamily([...canonRecords.values()].map((tiddler) => ({ tiddler }) as any), [], origin as any);
  const working = new AutomergeDocStore(new Repo({ network: [] }).create(emptyLarDoc()) as any, "lar:///w/notes");
  r.composite.addLayer({ bagId: "lar:///w/notes", store: working as any, writable: true, defaultWritable: false } as any);
  for (let i = 0; i < hand.length; i += 1000) await working.writeFamily(hand.slice(i, i + 1000).map((tiddler) => ({ tiddler }) as any), [], origin as any);

  canonRecords.clear(); hand.length = 0;
  const out: any = { total, width, batch, gc: !!gc };
  // ISLAND: the open to the last snapshot chunk.
  const t0 = performance.now();
  r.ctx; void r.send({ type: "port:open", portId: "p", wikiUri: "wiki", actor: "p", width, edits: true, presence: false, maxRecordBytes: 4 * 1048576, maxBatchBytes: batch } as any);
  const snaps = () => r.messages.filter((m: any) => m.type === "port:snapshot") as any[];
  while (!snaps().some((m) => m.i === m.n)) await new Promise((ok) => setImmediate(ok));
  out.islandMs = ms(t0); out.chunks = snaps().length;
  out.wireMB = +(snaps().reduce((sum, m) => sum + Buffer.byteLength(JSON.stringify(m)), 0) / 1048576).toFixed(1);
  const held = snaps().slice(); r.messages.length = 0;
  const bare = new TW5Engine(); const tb = performance.now(); await bare.boot(vendoredCore(), [...houseSkins()] as any); out.bareBootMs = ms(tb);
  const base = heap();
  const { port1, port2 } = new MessageChannel();
  const hand2 = makeBootHandoff(null, "p", () => "");
  const t1 = performance.now();
  await new Promise<void>((ok) => { port2.on("message", (m) => { if (hand2.take(m)) ok(); }); for (const m of held) port1.postMessage(m); });
  out.crossMs = ms(t1); port1.close(); port2.close();
  out.recordsHeapMB = +(heap() - base).toFixed(1);
  const t2 = performance.now();
  const pre = censusPreloads(houseSkins());
  let census: any = censusRecords(hand2.records(), bootSetTitles(pre.accepted), undefined, bootSetModuleTitles(pre.accepted));
  let seed: any = census.preloaded.map((rec: any) => naluFieldsOf({ title: rec.title, record: { tiddler: rec.fields } } as any));
  out.censusMs = ms(t2);
  out.noText = hand2.records().filter((rec) => rec.fields.text === undefined).length;
  const engine = new TW5Engine(); const t3 = performance.now();
  const session = new Session(); session.connect();
  const post = (m: string, p?: any) => new Promise<any>((ok, no) => session.post(m, p, (e: any, r: any) => e ? no(e) : ok(r)));
  if (process.env.ZZ_PROF) { await post("Profiler.enable"); await post("Profiler.setSamplingInterval", { interval: 500 }); await post("Profiler.start"); }
  await engine.boot(vendoredCore(), [...houseSkins(), ...seed] as any); out.bootMs = ms(t3);
  if (process.env.ZZ_PROF) {
    const { profile } = await post("Profiler.stop");
    const self = new Map<string, number>(); const dt = profile.timeDeltas as number[]; const byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n]));
    profile.samples.forEach((id: number, i: number) => { const f = byId.get(id).callFrame; const k = `${f.functionName || "(anon)"} ${String(f.url).split("/").slice(-1)[0]}:${f.lineNumber}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0)); });
    out.top = [...self].sort((x, y) => y[1] - x[1]).slice(0, 22).map(([k, v]) => `${Math.round(v / 1000)}ms ${k}`);
  }
  const t4 = performance.now();
  makeGlassPortAdaptor({ portId: "p", wikiUri: "wiki", actor: "me", width: "full", wiki: engine.$tw.wiki as any, Tiddler: engine.$tw.Tiddler as any, transport: { send() {}, onMessage: () => () => {} }, opened: { preloaded: census.preloaded, held: census.held } });
  out.seatMs = ms(t4);
  out.extraOverBareMs = out.crossMs + out.censusMs + (out.bootMs - out.bareBootMs) + out.seatMs;
  const wiki = engine.$tw.wiki as any;
  out.titles = wiki.allTitles().length; out.shadows = wiki.allShadowTitles().length;
  const t5 = performance.now(); out.found = wiki.filterTiddlers("[search[hospitality]]").length; out.searchMs = ms(t5);
  seed = null; census = null; (hand2 as any).records = null;
  // The second engine's own weight leaves the sum: the bare engine measured it.
  const withEngine = heap() - base;
  const b2 = heap(); const again = new TW5Engine(); await again.boot(vendoredCore(), [...houseSkins()] as any); const engineMB = heap() - b2;
  out.pageHeapOverBareMB = +(withEngine - engineMB).toFixed(1); out.bareEngineMB = +engineMB.toFixed(1);
  void held.length; void bare; void again;
  console.log("MEASURE " + JSON.stringify(out));
  await r.close();
}

for (const round of [1]) for (const [width, batch] of [["full", 262144]] as const)
  test(`measure ${round} ${width} ${batch}`, async () => { await run(11655, width, batch); }, 600000);
