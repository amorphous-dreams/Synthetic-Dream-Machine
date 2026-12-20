import { forgePasses } from "../src/modules/forge-passes.js";
/**
 * kilo (proposals): THE WATCHER READS SEAT MIRRORS AND SPIRIT STREAMS AND PROPOSES (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo#/passes). Each
 * proposal lands on the story river and no pass acts. Move 1: a free circle proposes the next Spirit from the held-out map.
 * Driven over a Map for the law and over a booted wiki for the module's hearer and the river.
 */
import { describe, expect, test, vi } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { proposePass, PROPOSAL, SEAT, LANE_HEAD, HELD_OUT_MAP, type KiloWiki } from "../src/kilo.js";
import { standKilo, KILO_FAULT, KILO_UNRUN, type KiloPass, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { benchTitleOf } from "@lararium/mesh/config-defaults";
import { heardTitleOf } from "../src/talos-pass.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import { INVITATION, TRIGGER_STATE } from "../src/memory-aftermath-pass.js";
import { gaugeTitle } from "../src/flowstate-gauges.js";
import { dialTitle } from "../src/flowstate-dials.js";

const sha = "a".repeat(40);
const MAP = [
  "! The held-out map", "!! Waits a crest", "* not an entry", "!! Held off, nearby",
  "# [[lar:///ha.ka.ba/memory/forge/weave]] -> burns a thing",
  "# [[lar:///ha.ka.ba/memory/forge/lanai-watch]]",
  "# [[lar:///ha.ka.ba/memory/forge/kukulu-seed]]",
  "# [[lar:///ha.ka.ba/memory/forge/lane-found]]",
  "!! Held off, farther", "# [[lar:///ha.ka.ba/memory/forge/never-this]]",
].join("\n");

export function house() {
  const store = new Map<string, Record<string, string>>();
  const river: string[] = [];
  const wiki: KiloWiki = {
    get: (t) => store.get(t),
    put: (f) => { store.set(f["title"]!, { ...f }); },
    remove: (t) => { store.delete(t); },
    titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort(),
    open: (t) => { if (!river.includes(t)) river.push(t); },
  };
  const rec = (title: string, fields: Record<string, string>) => store.set(title, { title, ...fields });
  rec(HELD_OUT_MAP, { text: MAP });
  const seat = (lane: string, status = "live", n = 1) => rec(`${SEAT}${lane}/${n}`, { status });
  const head = (lane: string, ancestry = "ahead") => rec(`${LANE_HEAD}${lane}`, { about: `spirit/${lane}@${sha}`, ancestry });
  return { store, river, wiki, rec, seat, head };
}
const proposals = (h: ReturnType<typeof house>, kind: string) => [...h.store.keys()].filter((t) => t.startsWith(`${PROPOSAL}${kind}/`));

describe("kilo move 1: a free circle proposes the next Spirit", () => {
  test("fewer seated Spirits than the reach dial proposes the first map entry that stands unseated", () => {
    const h = house(); h.seat("weave");
    proposePass(h.wiki);
    expect(proposals(h, "summon")).toEqual([`${PROPOSAL}summon/lanai-watch`]);
    expect(h.store.get(`${PROPOSAL}summon/lanai-watch`)).toMatchObject({ kind: "summon", spirit: "lanai-watch", status: "proposed" });
    expect(h.river).toEqual([`${PROPOSAL}summon/lanai-watch`]);
  });
  test("a full circle proposes nothing, and a filled slot withdraws a standing proposal", () => {
    const h = house(); h.seat("weave"); proposePass(h.wiki);
    h.seat("lanai-watch"); proposePass(h.wiki);
    expect(proposals(h, "summon")).toEqual([]);
  });
  test("the reach dial widens the circle; a landed lane never re-proposes; a second pass writes nothing", () => {
    const h = house(); h.rec(dialTitle("reach"), { value: "3" });
    h.seat("weave"); h.head("lanai-watch", "in-develop"); h.seat("lanai-watch", "revoked");
    proposePass(h.wiki);
    expect(proposals(h, "summon")).toEqual([`${PROPOSAL}summon/kukulu-seed`]);
    const seen = JSON.stringify([...h.store]);
    proposePass(h.wiki);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("an answered proposal stays as the mind left it", () => {
    const h = house(); proposePass(h.wiki);
    const t = `${PROPOSAL}summon/weave`;
    h.store.set(t, { ...h.store.get(t)!, status: "accepted" });
    h.seat("weave"); proposePass(h.wiki);
    expect(h.store.get(t)!["status"]).toBe("accepted");
  });
});

describe("kilo move 2: a closed reach with no pushed commit reads as a stall", () => {
  test("a revoked seat and no lane-head proposes a re-summon naming the fresh start", () => {
    const h = house(); h.seat("ferry", "revoked");
    proposePass(h.wiki);
    expect(proposals(h, "resummon")).toEqual([`${PROPOSAL}resummon/ferry`]);
    expect(h.store.get(`${PROPOSAL}resummon/ferry`)).toMatchObject({ kind: "resummon", spirit: "ferry", status: "proposed" });
    expect(h.store.get(`${PROPOSAL}resummon/ferry`)!["text"]).toMatch(/fresh start/);
    expect(h.river).toContain(`${PROPOSAL}resummon/ferry`);
  });
  test("a pushed head, an open seat beside the closed one, or a landed lane reads as no stall", () => {
    const a = house(); a.seat("ferry", "revoked"); a.head("ferry");
    proposePass(a.wiki); expect(proposals(a, "resummon")).toEqual([]);
    const b = house(); b.seat("ferry", "revoked", 1); b.seat("ferry", "live", 2);
    proposePass(b.wiki); expect(proposals(b, "resummon")).toEqual([]);
  });
  test("the head arriving withdraws the proposal; a second pass writes nothing", () => {
    const h = house(); h.seat("ferry", "revoked"); proposePass(h.wiki);
    const seen = JSON.stringify([...h.store]);
    proposePass(h.wiki); expect(JSON.stringify([...h.store])).toBe(seen);
    h.head("ferry"); proposePass(h.wiki);
    expect(proposals(h, "resummon")).toEqual([]);
  });
});

const STREAMS = "lar:///ha.ka.ba/memory/stream/";
describe("kilo move 3: a beat marked question proposes an answer read from the Spirit's own record", () => {
  const ask = (h: ReturnType<typeof house>, tail = "ferry-aaaa1111-where-does-the-bridge-stand", over: Record<string, string> = {}) =>
    h.rec(`${STREAMS}${tail}`, { stream: "ferry", mode: "question", note: "where does the bridge stand on the far bank?", ...over });
  test("the question proposes the record's lines that share its words, citing the beat and the record", () => {
    const h = house(); ask(h);
    h.rec("lar:///ha.ka.ba/memory/forge/ferry", { text: "! Ferry\nThe bridge stands on the far bank, north of the ford.\nThe ferryman rests at dusk.\n!! Other\nNothing else." });
    proposePass(h.wiki);
    const t = `${PROPOSAL}answer/ferry-aaaa1111-where-does-the-bridge-stand`;
    expect(proposals(h, "answer")).toEqual([t]);
    expect(h.store.get(t)).toMatchObject({ kind: "answer", spirit: "ferry", about: `${STREAMS}ferry-aaaa1111-where-does-the-bridge-stand`, record: "lar:///ha.ka.ba/memory/forge/ferry", status: "proposed" });
    expect(h.store.get(t)!["text"]).toContain("The bridge stands on the far bank");
    expect(h.store.get(t)!["text"]).not.toContain("ferryman rests");
  });
  test("a record with no matching line still proposes, naming that no line answers", () => {
    const h = house(); ask(h); h.rec("lar:///ha.ka.ba/memory/forge/ferry", { text: "Unrelated prose about tides." });
    proposePass(h.wiki);
    expect(h.store.get(`${PROPOSAL}answer/ferry-aaaa1111-where-does-the-bridge-stand`)!["text"]).toMatch(/No line of the record answers/);
  });
  test("a beat answered in a later entry's caused-by, or a beat not marked question, proposes nothing and a standing proposal withdraws", () => {
    const h = house(); ask(h); proposePass(h.wiki);
    expect(proposals(h, "answer")).toHaveLength(1);
    h.rec(`${STREAMS}ferry-bbbb2222-the-bridge-stands-north`, { stream: "ferry", note: "north", "caused-by": `${STREAMS}ferry-aaaa1111-where-does-the-bridge-stand` });
    proposePass(h.wiki);
    expect(proposals(h, "answer")).toEqual([]);
    const k = house(); ask(k, "ferry-cccc3333-a-beat", { mode: "sketch" }); proposePass(k.wiki);
    expect(proposals(k, "answer")).toEqual([]);
  });
});

describe("kilo move 4: one gauge entry per Spirit per cycle", () => {
  const beat = (h: ReturnType<typeof house>, pet: string, k: number) => h.rec(`${STREAMS}${pet}-${String(k).padStart(8, "0")}-b`, { stream: pet, note: `beat ${k}` });
  test("each Spirit's entry counts its beats, commits and closes, and reads the cycle as the closes the house holds", () => {
    const h = house(); beat(h, "ferry", 1); beat(h, "ferry", 2); beat(h, "weave", 3);
    h.seat("ferry", "revoked", 1); h.seat("ferry", "live", 2); h.seat("weave", "revoked"); h.head("ferry");
    proposePass(h.wiki);
    expect(h.store.get(gaugeTitle("ferry"))).toMatchObject({ arm: "ferry", beats: "2", commits: "1", closes: "1", cycle: "2" });
    expect(h.store.get(gaugeTitle("weave"))).toMatchObject({ arm: "weave", beats: "1", commits: "0", closes: "1", cycle: "2" });
  });
  test("a head's own commit count wins; the burn the ledger wrote beside it stays; a second pass writes nothing", () => {
    const h = house(); beat(h, "ferry", 1); h.head("ferry"); h.store.get(`${LANE_HEAD}ferry`)!["commits"] = "4";
    h.rec(gaugeTitle("ferry"), { arm: "ferry", burn: "0.3", pace: "0.55" });
    proposePass(h.wiki);
    expect(h.store.get(gaugeTitle("ferry"))).toMatchObject({ burn: "0.3", pace: "0.55", commits: "4", beats: "1" });
    const seen = JSON.stringify([...h.store]);
    proposePass(h.wiki);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a question's own entry counts as a beat; a root record with no note counts none", () => {
    const h = house(); h.rec(`${STREAMS}ferry`, { stream: "ferry" }); beat(h, "ferry", 1);
    proposePass(h.wiki);
    expect(h.store.get(gaugeTitle("ferry"))!["beats"]).toBe("1");
  });
});

describe.skipIf(wikiSkip)(`kilo (proposals) in a booted wiki${skipNote}`, () => {
  test("the hearer proposes on a seat change and opens the proposal on the story river", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: HELD_OUT_MAP, text: MAP }, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    e.wiki.addTiddler({ title: `${SEAT}weave/1`, status: "live" });
    await new Promise((r) => setTimeout(r, 20));
    expect(e.wiki.tiddlerExists(`${PROPOSAL}summon/lanai-watch`)).toBe(true);
    expect(e.wiki.filterTiddlers("[list[$:/StoryList]]")).toContain(`${PROPOSAL}summon/lanai-watch`);
  });
  test("a question beat and a stall land as proposals and a gauge entry stands for each Spirit, in the booted wiki", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: HELD_OUT_MAP, text: MAP }, { title: "lar:///ha.ka.ba/memory/forge/ferry", text: "The bridge stands on the far bank." }, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    e.wiki.addTiddler({ title: `${STREAMS}ferry-aaaa1111-q`, stream: "ferry", mode: "question", note: "where does the bridge stand?" });
    e.wiki.addTiddler({ title: `${SEAT}ghost/1`, status: "revoked" });
    await new Promise((r) => setTimeout(r, 20));
    expect(e.wiki.getTiddler(`${PROPOSAL}answer/ferry-aaaa1111-q`)?.fields["text"]).toContain("far bank");
    expect(e.wiki.tiddlerExists(`${PROPOSAL}resummon/ghost`)).toBe(true);
    expect(e.wiki.getTiddler(gaugeTitle("ferry"))?.fields["beats"]).toBe("1");
  });
  test("a wiki whose pointer stands absent hears nothing: no gauge entry and no proposal lands there", async () => {
    const e = await bootTestWiki({ tiddlers: [{ title: HELD_OUT_MAP, text: MAP }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    e.wiki.addTiddler({ title: `${SEAT}weave/1`, status: "live" });
    e.wiki.addTiddler({ title: `${STREAMS}ferry-aaaa1111-q`, stream: "ferry", mode: "question", note: "where?" });
    await new Promise((r) => setTimeout(r, 20));
    expect(e.wiki.tiddlerExists(`${PROPOSAL}summon/lanai-watch`)).toBe(false);
    expect(e.wiki.tiddlerExists(gaugeTitle("ferry"))).toBe(false);
  });
  test("the forge's pointer names placement and talos: a run fact lands a heard record and no proposal; a pointer naming none hears no run", async () => {
    const forge = await bootTestWiki({ tiddlers: [{ title: HELD_OUT_MAP, text: MAP }, { title: KILO_POINTER, kumu: "kilo", passes: "placement talos" }] });
    standKilo(forge.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    const seat = { forge: "node", repo: "amorphous-dreams-Synthetic-Dream-Machine" }, branch = "bench/ahi/ahi.crosses.east";
    forge.wiki.addTiddler({ title: benchTitleOf(seat, branch)!, head: "r1", state: "ready", tree: "t1", staged: "t1", build: "0", tests: "0:a.test.ts", branch, seat: "node/amorphous-dreams-Synthetic-Dream-Machine", ...seat });
    forge.wiki.addTiddler({ title: `${SEAT}weave/1`, status: "live" });
    await new Promise((r) => setTimeout(r, 20));
    expect(forge.wiki.getTiddler(heardTitleOf(seat, branch)!)?.fields).toMatchObject({ ready: "yes", branch: "bench/ahi/ahi.crosses.east" });
    expect(forge.wiki.tiddlerExists(`${PROPOSAL}summon/lanai-watch`)).toBe(false);
    const plain = await bootTestWiki({ tiddlers: [{ title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(plain.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    plain.wiki.addTiddler({ title: benchTitleOf(seat, branch)!, head: "r1", state: "ready", tree: "t1", staged: "t1", build: "0", tests: "", branch, ...seat });
    await new Promise((r) => setTimeout(r, 20));
    expect(plain.wiki.tiddlerExists(heardTitleOf(seat, branch)!)).toBe(false);
  });
  test("a pointer naming aftermath invites the lane a seat change lands; a pointer naming none, or a wiki with none, invites nothing", async () => {
    const landed = [{ title: `${LANE_HEAD}ferry`, about: `spirit/ferry@${sha}`, ancestry: "in-develop" }];
    const herm = await bootTestWiki({ tiddlers: [...landed, { title: KILO_POINTER, kumu: "kilo", passes: "aftermath" }] });
    standKilo(herm.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    herm.wiki.addTiddler({ title: `${SEAT}ferry/1`, status: "revoked" });
    await new Promise((r) => setTimeout(r, 20));
    expect(herm.wiki.getTiddler(`${INVITATION}ferry`)?.fields).toMatchObject({ "aftermath-notice": "owed", subscribable: "aftermath" });
    for (const pointer of [[{ title: KILO_POINTER, kumu: "kilo" }], []]) {
      const plain = await bootTestWiki({ tiddlers: [...landed, ...pointer] });
      standKilo(plain.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
      plain.wiki.addTiddler({ title: `${SEAT}ferry/1`, status: "revoked" });
      plain.wiki.addTiddler({ title: TRIGGER_STATE, text: "1" });
      await new Promise((r) => setTimeout(r, 20));
      expect(plain.wiki.tiddlerExists(`${INVITATION}ferry`)).toBe(false);
    }
  });
  test("a hand moving the trigger counter asks the whole walk where the pointer names aftermath", async () => {
    const herm = await bootTestWiki({ tiddlers: [{ title: `${LANE_HEAD}ferry`, about: `spirit/ferry@${sha}`, ancestry: "in-develop" }, { title: `${SEAT}ferry/1`, status: "revoked" }, { title: KILO_POINTER, kumu: "kilo", passes: "aftermath" }] });
    standKilo(herm.wiki as unknown as KiloTw5Wiki, { passes: () => forgePasses });
    herm.wiki.addTiddler({ title: TRIGGER_STATE, text: "1" });
    await new Promise((r) => setTimeout(r, 20));
    expect(herm.wiki.tiddlerExists(`${INVITATION}ferry`)).toBe(true);
  });
});

test("a late registered named pass hears only while named and runs once", () => {
  const records = new Map<string, { fields: Record<string, unknown> }>();
  records.set(KILO_POINTER, { fields: { title: KILO_POINTER, passes: "external" } });
  const wiki: KiloTw5Wiki = {
    getTiddler: (title) => records.get(title),
    addTiddler: (fields) => { records.set(String(fields.title), { fields }); },
    deleteTiddler: (title) => { records.delete(title); },
    filterTiddlers: () => [], addEventListener: () => {},
  };
  const registry: Array<{ name: string; hears: (titles: string[]) => boolean; run: () => void }> = [];
  const hear = standKilo(wiki, { passes: () => registry });
  let runs = 0;
  const pass = { name: "external", hears: (titles: string[]) => titles.includes("moved"), run: () => { runs++; } };
  registry.push(pass, pass);
  hear({ unrelated: {} });
  expect(runs).toBe(0);
  hear({ moved: {} });
  expect(runs).toBe(1);
  records.set(KILO_POINTER, { fields: { title: KILO_POINTER, passes: "" } });
  hear({ moved: {} });
  expect(runs).toBe(1);
});

test("kilo carries no forge pass of its own: with the registry empty, a pointer naming talos and vulcan walks nothing", () => {
  const seat = { forge: "node", repo: "amorphous-dreams-Synthetic-Dream-Machine" }, bench = benchTitleOf(seat, "bench/ahi/ahi.crosses.east")!;
  for (const [passes, walks] of [[[], false], [forgePasses, true]] as const) {
    let asked = 0;
    const records = new Map<string, { fields: Record<string, unknown> }>([[KILO_POINTER, { fields: { title: KILO_POINTER, passes: "talos vulcan" } }]]);
    const hear = standKilo({
      getTiddler: (title) => records.get(title),
      addTiddler: (fields) => { if (fields.title !== KILO_UNRUN) asked++; records.set(String(fields.title), { fields }); },
      deleteTiddler: (title) => { asked++; records.delete(title); },
      filterTiddlers: () => { asked++; return []; }, addEventListener: () => {},
    }, { passes: () => passes });
    asked = 0;
    hear({ [bench]: {} });
    expect(asked > 0).toBe(walks);
  }
});

/** A Map-backed wiki holding the pointer alone, and what the log heard. */
function spokenWiki(passes: string) {
  const records = new Map<string, { fields: Record<string, unknown> }>([[KILO_POINTER, { fields: { title: KILO_POINTER, passes } }]]);
  const wiki: KiloTw5Wiki = {
    getTiddler: (title) => records.get(title),
    addTiddler: (fields) => { records.set(String(fields.title), { fields }); },
    deleteTiddler: (title) => { records.delete(title); },
    filterTiddlers: () => [], addEventListener: () => {},
  };
  const log = vi.spyOn(console, "warn").mockImplementation(() => {});
  return { records, wiki, log, said: () => log.mock.calls.map((c) => String(c[0])) };
}

test("RED a pass the pointer names and nobody runs says so, once, and the word leaves once it registers (silent.pass.finds-its-voice)", () => {
  const { records, wiki, log, said } = spokenWiki("placement talos vulcan");
  try {
    const registry: KiloPass[] = [];
    const hear = standKilo(wiki, { passes: () => registry });
    hear({ anything: {} });
    expect(records.get(KILO_UNRUN)?.fields).toMatchObject({ passes: "talos vulcan" });
    hear({ again: {} });
    expect(said().filter((line) => line.includes("talos vulcan")), "one word per move, never one per change").toHaveLength(1);
    registry.push(...forgePasses);
    hear({ later: {} });
    expect(records.has(KILO_UNRUN)).toBe(false);
    records.set(KILO_POINTER, { fields: { title: KILO_POINTER, passes: "placement proposals aftermath floor grade pulama offering compact" } });
    hear({ later: {} });
    expect(records.has(KILO_UNRUN), "kilo's own passes need no registration").toBe(false);
  } finally { log.mockRestore(); }
});

test("RED a pass that throws is named, and the passes after it still run; a clean run lifts the word", () => {
  const { records, wiki, log, said } = spokenWiki("first second");
  try {
    let broken = true, ran = 0;
    const hear = standKilo(wiki, { passes: () => [
      { name: "first", hears: () => true, run: () => { if (broken) throw new Error("a torn record"); } },
      { name: "second", hears: () => true, run: () => { ran++; } },
    ] });
    hear({ moved: {} });
    expect(ran, "the pass after the fault runs").toBe(1);
    expect(records.get(`${KILO_FAULT}first`)?.fields).toMatchObject({ pass: "first", why: "Error: a torn record" });
    expect(said().some((line) => line.includes("the first pass threw"))).toBe(true);
    broken = false;
    hear({ moved: {} });
    expect(records.has(`${KILO_FAULT}first`)).toBe(false);
  } finally { log.mockRestore(); }
});

test("RED kilo's own word wakes no hearer: two hearers of unlike registries never answer each other", () => {
  const { records, wiki, log } = spokenWiki("talos");
  try {
    const bare = standKilo(wiki), full = standKilo(wiki, { passes: () => forgePasses });
    bare({ moved: {} });
    expect(records.has(KILO_UNRUN)).toBe(true);
    full({ [KILO_UNRUN]: {} });
    expect(records.has(KILO_UNRUN), "the word's own change moves nothing").toBe(true);
    full({ moved: {} });
    expect(records.has(KILO_UNRUN)).toBe(false);
  } finally { log.mockRestore(); }
});
