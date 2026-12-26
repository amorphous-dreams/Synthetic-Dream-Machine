/**
 * forwarders-burn-when-unread (lar:///ha.ka.ba/course/forwarders-burn-when-unread): a rename leaves a forwarder; a get that answers
 * it "moved to ..." lays ONE mark beside it, no clock; kilo's `forwarders` pass lists the forwarders no read went through since
 * their move, as a filter a hand runs. Driven on a real engine through the rename and get doors.
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeTiddlerGetReactor, makeTiddlerRenameReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { FORWARDERS_PASS, MARK_PREFIX, QUIET_FILTER, QUIET_LIST } from "../src/forwarder-pass.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { restIn } from "./door-rig.js";
import { bagOfLayers, seatLayerAnswers } from "../src/bag-of.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const ctx: VerbContext = { daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) };
const A = { recipe: "default" } as const;

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }] });
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const landings: Promise<void>[] = [];
  composite.subscribe((change) => {
    landings.push((async () => {
      const top = await composite.resolveLayered(change.title);
      if (top && !top.record.meta?.deleted) engine.wiki.addTiddler({ ...(top.record.tiddler as Record<string, unknown>) });
      else if (engine.wiki.tiddlerExists(change.title)) engine.wiki.deleteTiddler(change.title);
    })());
  });
  const landed = async (): Promise<void> => { while (landings.length > 0) await landings.shift(); };
  const writeFamily = composite.writeFamily.bind(composite);
  composite.writeFamily = async (...change) => { await writeFamily(...change); await landed(); };
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  /** A record the working layer holds, as a hearth rests it. */
  seatLayerAnswers(engine.wiki, { bagOf: bagOfLayers(composite), canonOf: () => undefined });
  const rest = (title: string, fields: Record<string, string>): Promise<void> => restIn({ wiki: engine.wiki, composite }, DAEMON, { title, ...fields });
  return { engine, opts, rest };
}

describe.skipIf(wikiSkip)(`forwarders burn when unread${skipNote}`, () => {
  test("a read through a forwarder lays its mark once; the pass lists the quiet ones, a hand runs the filter; empty means nothing to burn", async () => {
    const r = await rig();
    const wiki = r.engine.wiki;
    wiki.addTiddler({ title: KILO_POINTER, passes: FORWARDERS_PASS });
    const standing = standKilo(wiki as unknown as KiloTw5Wiki);
    for (const t of ["lar:///a.b.c/one", "lar:///a.b.c/two"]) await r.rest(t, { text: `words of ${t}` });
    const rename = makeTiddlerRenameReactor(r.opts), get = makeTiddlerGetReactor(r.opts);
    for (const t of ["one", "two"]) expect(await rename({ ...A, title: `lar:///a.b.c/${t}`, to: `lar:///a.b.c/${t}-now` }, ctx)).toMatchObject({ decision: "renamed" });
    standing({ [KILO_POINTER]: {} });
    const quiet = () => wiki.filterTiddlers(QUIET_FILTER);
    // both forwarders stand unread: the filter and the pass's record agree
    expect(quiet().sort()).toEqual(["lar:///a.b.c/one", "lar:///a.b.c/two"]);
    expect(wiki.getTiddler(QUIET_LIST)!.fields["filter"]).toBe(QUIET_FILTER);
    expect(wiki.filterTiddlers(`[list[${QUIET_LIST}]]`).sort()).toEqual(quiet().sort());
    // CONTROL: a read of the NEW title is no read through a forwarder
    await get({ ...A, title: "lar:///a.b.c/one-now" }, ctx);
    expect(wiki.tiddlerExists(`${MARK_PREFIX}lar:///a.b.c/one`)).toBe(false);
    // a get that answers "moved to" counts as read, by one mark carrying the target it saw
    expect(await get({ ...A, title: "lar:///a.b.c/one" }, ctx)).toHaveProperty("movedTo");
    expect(wiki.getTiddler(`${MARK_PREFIX}lar:///a.b.c/one`)!.fields["read-through"]).toBe("lar:///a.b.c/one-now");
    standing({ [`${MARK_PREFIX}lar:///a.b.c/one`]: {} });
    expect(quiet()).toEqual(["lar:///a.b.c/two"]);
    expect(wiki.filterTiddlers(`[list[${QUIET_LIST}]]`)).toEqual(["lar:///a.b.c/two"]);
    // the second read lays nothing more
    const mark = wiki.getTiddler(`${MARK_PREFIX}lar:///a.b.c/one`);
    await get({ ...A, title: "lar:///a.b.c/one" }, ctx);
    expect(wiki.getTiddler(`${MARK_PREFIX}lar:///a.b.c/one`)).toBe(mark);
    // the last read empties the list: nothing to burn
    await get({ ...A, title: "lar:///a.b.c/two" }, ctx);
    standing({ [`${MARK_PREFIX}lar:///a.b.c/two`]: {} });
    expect(quiet()).toEqual([]);
    expect(wiki.getTiddler(QUIET_LIST)!.fields["text"]).toMatch(/nothing to burn/);
    // a retargeted forwarder reads unread again: its mark names the old target
    wiki.addTiddler({ title: "lar:///a.b.c/one", "forward-to": "lar:///a.b.c/elsewhere", text: "x" });
    expect(quiet()).toEqual(["lar:///a.b.c/one"]);
  });
});
