/** A MSG lands its whole words once, on its writer's stream, and its reader finds it until they answer. `msg-log` holds how the graph reads. */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, test } from "vitest";
import { birthHashOf } from "../src/msg-verbs.js";
import { STREAM_STAGE } from "../src/msg-log.js";
import { shrineMsgTitle } from "../src/msg-wire.js";
import { owedOf, readerOf } from "../src/shrine-hearing.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { userIdOf } from "@lararium/mesh/user-id";
import { sha256HexSync } from "@lararium/mesh/crypto";
import { islandLabelTitle } from "@lararium/mesh/spirit-summons";
import { DAEMON, SEALED, callRig, everywhere, refusalOf, restIn, rig, type Answer, type By, type Cap, type CallRig, idOf, speaks } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
// @ts-expect-error The observer is an ESM tool, not a TypeScript package.
import { vesselNotices } from "../../../tools/vessel-notices.mjs";

let r: CallRig;
/** The msg card and the renderer its page draws through. */
const msgRig = async (): Promise<CallRig> => {
  const c = await callRig({ cards: ["lar:///engine.msg.lands"] });
  c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
  return c;
};
const msg = (params: Record<string, unknown>, by?: By): Promise<Answer> => r.call("msg", params, by);
/** Land a msg and answer its title. */
const send = async (stream: string, note: string, more: Record<string, unknown> = {}): Promise<string> => (await msg({ stream, note, ...more }))["title"];
const titles = async (filter: string, by?: By): Promise<string[]> => (await r.filter({ filter }, by))["titles"];
const inbox = async (stream: string, by?: By): Promise<string[]> => (await msg({ stream, mu: "?0" }, by))["inbox"].map((entry: Answer) => entry["title"]);
const stage = (): Promise<string[]> => titles(`[prefix[${STREAM_STAGE}]]`);
const shrine = (pet: string): string => `lar:///ha.ka.ba/shrine/spirit/${pet}`;
const FERRY = "lar://forge/ha.ka.ba/shrine/spirit/ferry/the-act";

describe.skipIf(wikiSkip)(`a msg${skipNote}`, () => {
  beforeEach(async () => { r = await msgRig(); });

  test("its words land whole, its note their first line, and it follows no other", async () => {
    const words = ["carry the ewer whole", "b".repeat(900)].join("\n");
    const first = await msg({ stream: "skein", note: words, carry: "*!", "drift-ward": "nobody ran it" });
    expect(first["decision"]).toBe("put");
    expect(r.fields(first["title"])).toMatchObject({ stream: "skein", text: words, note: "carry the ewer whole …", mu: "*!", "drift-ward": "nobody ran it", created: expect.stringMatching(/^\d{17}$/) });
    await r.put({ title: first["title"], fields: { note: "edited" } });
    expect(r.fields((await msg({ stream: "skein", note: "one line" }))["title"])!["prev"]).toBeUndefined();
    expect(await stage()).not.toContain(`${STREAM_STAGE}skein`);
    const long = r.fields(await send("skein", "d".repeat(2000)))!;
    expect([long["text"].length, [...long["note"]].length]).toEqual([2000, 300]);
  });

  test("a reply in the margin carries its passage, edge spaces and all; another passage makes another msg", async () => {
    const passage = { "note-of": "Room 4", "annotate-text": "tide", "annotate-prefix": "the ", "annotate-suffix": " turns" };
    const at = await send("skein", "agreed", { to: "alpha", ...passage });
    expect(r.fields(at)).toMatchObject({ text: "agreed", ...passage });
    expect(await send("skein", "agreed", { to: "alpha", ...passage })).toBe(at);
    expect(await send("skein", "agreed", { to: "alpha", ...passage, "annotate-prefix": "a " })).not.toBe(at);
  });

  test("said twice stands once, whatever order it names its causes in; one new word makes a new msg", async () => {
    const a = await send("alpha", "ask a"), b = await send("alpha", "ask b"), reply = { stream: "skein", to: "alpha", note: "answered both" };
    const first = await msg({ ...reply, "caused-by": `${b} ${a}` });
    const again = await msg({ ...reply, "caused-by": `${a} ${b}` });
    expect([again["title"], again["decision"], again["delivers"]]).toEqual([first["title"], "exists", undefined]);
    const virtual = `${STREAM_STAGE}skein-${birthHashOf({ from: shrine("skein"), causedBy: [a, b], to: "alpha", words: "answered both" })}-answered-both`;
    expect(first["title"]).toBe(shrineMsgTitle("alpha", shrine("skein"), virtual));
    expect(r.stands(virtual)).toBe(false);
    expect(r.fields(first["title"])).toMatchObject({ text: "answered both", "msg-from": shrine("skein"), "msg-to": shrine("alpha"), listenable: "msg", subscribable: "hear" });
    const more = await msg({ ...reply, "caused-by": `${a} ${b}`, note: "answered both\nand more" });
    expect(more["title"]).not.toBe(first["title"]);
  });

  test("lands whole at its reader's shrine; a wiki this house cannot write to refuses by name, and nothing lands", async () => {
    for (const [params, from, note] of [[{ to: "tern" }, shrine("skein"), "one"], [{ to: "tern", from: FERRY }, FERRY, "two"], [{ to: shrine("tern") }, shrine("skein"), "three"]] as const) {
      const sent = await msg({ stream: "skein", note, ...params });
      expect(sent["delivers"]).toBe(sent["title"]);
      expect(r.fields(sent["title"])).toMatchObject({ text: note, "msg-to": shrine("tern"), "msg-from": from });
    }
    expect((await msg({ stream: "skein", note: "a thought" }))["delivers"]).toBeUndefined();
    expect((await msg({ stream: "skein", to: "github.com/o/r@develop", note: "wave" }))["delivers"]).toBeUndefined();
    // A label names a wiki and opens no door to it.
    r.wiki.addTiddler({ title: "lar:///ha.ka.ba/lararium/islands/kahu/herm", owner: "kahu", slug: "herm", petname: "herm", space: "herm" });
    const before = await titles("[all[tiddlers]]");
    for (const [to, reason] of [["kahu:lar://herm/ha.ka.ba/shrine/spirit/tern", "wiki-unreached"], ["lar://nowhere/ha.ka.ba/shrine/spirit/tern", "address-out-of-reach"]] as const) {
      await expect(msg({ stream: "skein", to, note: "a word" }), to).rejects.toMatchObject({ reason });
    }
    expect(await titles("[all[tiddlers]]")).toEqual(before);
  });

  test("the vessel's own notice lands whole in the forge's wiki, and its stream reads it as owed", async () => {
    const forge = await rig({ as: "forge" });
    r = await callRig({ cards: ["lar:///engine.msg.lands"], wikis: { forge } });
    await r.seatCanon(forge, "lar:///engine.msg.lands");
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const queued: Answer[] = [], waits = `${shrine("owl")}/watch.house.waits`;
    await vesselNotices({ records: async () => [{ title: waits, breath: "om" }], enqueue: (intent: Answer) => queued.push(intent), pour: async () => {} })("standing");
    const sent = await r.call(queued[0]!["args"].verb, queued[0]!["args"].params);
    const at = String(sent["title"]).replace(/^(?:forge:lar:|lar:\/\/forge)\/*/, "lar:///");
    expect(forge.fields(at)).toMatchObject({ "msg-to": waits, text: expect.stringMatching(/^vessel standing/) });
    expect(owedOf([[at, forge.fields(at)!]], readerOf(waits)!)).toEqual([at]);
    expect(await stage(), "the writer's wiki keeps no copy").toEqual([]);
  });

  test("an answer lands in the wiki its address names, whole, beside the note it answers; its writer alone may withdraw it", async () => {
    const herm = await rig({ as: "herm" });
    r = await callRig({ cards: ["lar:///engine.msg.lands"], wikis: { herm } });
    await r.seatCanon(herm, "lar:///engine.msg.lands");
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const trail = "lar:///ha.ka.ba/shrine/daemon", keys = ["kahu-kel", "guest-kel"].map((face) => ({ ...speaks(face), cap: everywhere })), [me, other] = keys as [By, By];
    const mine = idOf("kahu-kel"), theirs = idOf("guest-kel"), note = `${trail}/${theirs}/ah/01`;
    await herm.seat(DAEMON, { title: note, text: "why four seats?", "note-of": "Room 4" });
    const words = "the fifth waits\nfor whoever comes", passage = { "note-of": "Room 4", "annotate-text": " tide " };
    const reply = { stream: "daemon", note: words, "caused-by": note, ...passage };
    const sent = await msg({ ...reply, to: `lar://herm${trail.slice("lar://".length)}/${theirs}` }, me);
    const at = String(sent["title"]).replace(/^(?:herm:lar:|lar:\/\/herm)\/*/, "lar:///");
    expect(herm.fields(at)).toMatchObject({ text: words, stream: `daemon-${mine}`, "msg-from": `${trail}/${mine}`, "msg-to": `${trail}/${theirs}`, "caused-by": note, ...passage });
    expect(herm.fields(at)!["place"]).toBeUndefined();
    expect(herm.fields(`${STREAM_STAGE}daemon-${mine}`)).toBeUndefined();
    expect(await stage()).toEqual([]);
    const leave = { stream: "daemon", mu: "00", title: `lar://herm${at.slice("lar://".length)}` };
    await expect(msg(leave, other)).rejects.toMatchObject({ reason: "msg-not-yours" });
    await expect(msg(reply)).rejects.toMatchObject({ reason: "speaker-unknown" });
    expect(await msg(leave, me)).toMatchObject({ decision: "retracted" });
    expect(herm.stands(at)).toBe(false);
  });

  test("a Spirit's letter to another wiki names the realm it left", async () => {
    const herm = await rig({ as: "herm" });
    r = await callRig({ cards: ["lar:///engine.msg.lands"], wikis: { herm }, source: { faceRealms: () => ({ kahu: "default" }) } });
    await r.seatCanon(herm, "lar:///engine.msg.lands");
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const sent = await msg({ stream: "skein", to: "lar://herm/ha.ka.ba/shrine/spirit/tern", note: "two\nlines" }, everywhere);
    const at = String(sent["title"]).replace(/^(?:herm:lar:|lar:\/\/herm)\/*/, "lar:///");
    expect(herm.fields(at)).toMatchObject({ text: "two\nlines", "msg-from": `kahu:${shrine("skein")}`, "msg-to": shrine("tern") });
  });

  test("a letter to another face leaves one whole record, waits for a locked face, and carries its refusal", async () => {
    const left: Record<string, any>[] = [];
    const by: By = { ...speaks("mara"), cap: everywhere }, say = (params: Record<string, unknown>): Promise<Answer> => msg(params, by), me = `lar://${idOf("mara")}@/`;
    let outcome: any = { status: "landed", id: "one" };
    r = await callRig({ cards: ["lar:///engine.msg.lands"], source: {
      faceRealms: () => ({ mara: "default" }), visits: () => ({ self: 0, lit: { other: 1 }, dark: ["quiet"] }),
      leave: async (input) => { left.push(input); return outcome; },
    } });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const to = "other:lar:///ha.ka.ba/shrine/spirit/tern";
    const answer = await say({ stream: "skein", to, note: "whole\nwords" });
    expect(answer).toMatchObject({ landed: true, face: "other" });
    expect(answer["title"]).toMatch(/^other:lar:\/\/\//);
    expect(left[0]).toMatchObject({ verb: "tiddler-put", face: "other", args: { create: true, fields: { text: "whole\nwords", "msg-from": `${me}ha.ka.ba/shrine/spirit/skein` } } });
    expect(r.stands(left[0]!["args"]["title"])).toBe(false);
    const firstTitle = left[0]!["args"]["title"];
    await say({ stream: "skein", to, note: "whole\nwords" });
    expect(left[1]!["args"]["title"]).toBe(firstTitle);
    const own = "lar:///ha.ka.ba/memory/example";
    await r.put({ title: own, text: "sender's record", create: true });
    await say({ stream: "skein", to, note: "an answer", about: own, "caused-by": own });
    expect(left.at(-1)!["args"]["fields"]).toMatchObject({ about: own.replace("lar:///", me), "caused-by": own.replace("lar:///", me) });
    expect(JSON.stringify(left.map(({ args }) => args)), "RED: the name a person gave their own face stays home").not.toMatch(/mara/);
    await msg({ stream: "skein", to, note: "unsigned" });
    expect(left.at(-1)!["args"]["fields"]["msg-from"], "a letter nobody signs still leaves").toBe("lar:///ha.ka.ba/shrine/spirit/skein");
    const count = left.length;
    await say({ stream: "skein", to, note: "preview", mu: "_0" });
    expect(left.length).toBe(count);
    outcome = { status: "owed", id: "two" };
    expect(await say({ stream: "skein", to: to.replace("other:", "quiet:"), note: "waiting" })).toMatchObject({ owed: true });
    outcome = { status: "refused", reason: "no-seat", detail: "other has no seat" };
    await expect(say({ stream: "skein", to, note: "refuse" })).rejects.toMatchObject({ reason: "no-seat" });
    await expect(say({ stream: "skein", title: `other:${firstTitle}`, mu: "00" })).rejects.toMatchObject({ reason: "msg-withdraw-cross-face" });
  });

  test("a message names a face by its seat in a named wiki", async () => {
    const garden = await rig({ as: "garden" }), left: Record<string, any>[] = [];
    r = await callRig({ cards: ["lar:///engine.msg.lands"], wikis: { garden }, source: {
      faceRealms: () => ({ mara: "default" }), visits: () => ({ self: 0, lit: { other: 1 }, dark: [] }),
      leave: async (input) => { left.push(input); return { status: "landed", id: "one" }; },
    } });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    const answer = await msg({ stream: "skein", to: "lar://other@garden/ha.ka.ba/shrine/spirit/tern", note: "garden" });
    expect(left[0]).toMatchObject({ face: "other", wiki: "garden", ordinal: 1, args: { create: true } });
    expect(answer["title"]).toContain("garden/");
    expect(garden.stands(left[0]!["args"]["title"])).toBe(false);
    await r.seatCanon(garden, "lar:///engine.msg.lands");
    await r.call("lar://garden/engine.msg.lands", { stream: "skein", to: "other:lar:///ha.ka.ba/shrine/spirit/tern", note: "from garden" }, { ...speaks("mara"), cap: everywhere });
    expect(left.at(-1)!["args"]["fields"]["msg-from"]).toBe(`lar://${userIdOf(sha256HexSync("mara"), "garden")}@garden/ha.ka.ba/shrine/spirit/skein`);
  });

  test("a letter to another face speaks each address by the wiki's own word, never by the name its writer keeps", async () => {
    const left: Record<string, any>[] = [];
    r = await callRig({ cards: ["lar:///engine.msg.lands"], source: {
      faceRealms: () => ({ mara: "default" }), visits: () => ({ self: 0, lit: { other: 1 }, dark: [] }),
      leave: async (input) => { left.push(input); return { status: "landed", id: "one" }; },
    } });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.wiki.addTiddler({ title: islandLabelTitle("worn", "garden"), owner: "worn", slug: "garden", petname: "shed", space: "garden" });
    const by: By = { ...speaks("mara"), cap: everywhere }, to = "other:lar:///ha.ka.ba/shrine/spirit/tern";
    await msg({ stream: "skein", to, note: "look at lar://shed/ha.ka.ba/beds\nand lar://nowhere/x", about: "lar://shed/ha.ka.ba/beds" }, by);
    const { fields } = left[0]!["args"];
    expect(fields).toMatchObject({ text: "look at lar://garden/ha.ka.ba/beds\nand lar://nowhere/x", about: "lar://garden/ha.ka.ba/beds" });
    expect(JSON.stringify(left[0]!["args"]), "RED: the writer's own name for a wiki stays home").not.toMatch(/shed/);
  });

  test("an answer finds the face behind the id a letter carries, and says so where that face rests locked", async () => {
    const left: Record<string, any>[] = [], lit = new Set(["mara"]);
    r = await callRig({ cards: ["lar:///engine.msg.lands"], source: {
      faceRealms: () => ({ other: "default" }), leave: async (input) => { left.push(input); return { status: "landed", id: "one" }; },
      visits: () => ({ self: 1, lit: lit.has("mara") ? { mara: 0 } : {}, dark: lit.has("mara") ? [] : ["mara"], whoOf: (id, wiki) => (lit.has("mara") && id === userIdOf(sha256HexSync("mara"), wiki) ? "mara" : null) }),
    } });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    for (const from of [`lar://${idOf("mara")}@/`, `lar://${idOf("mara")}@daemon/`]) {
      await msg({ stream: "tern", to: `${from}ha.ka.ba/shrine/spirit/skein`, note: `back to ${from}` }, { ...speaks("other"), cap: everywhere });
      expect(left.at(-1)).toMatchObject({ face: "mara", args: { fields: { "msg-to": shrine("skein"), "msg-from": `lar://${idOf("other")}@/ha.ka.ba/shrine/spirit/tern` } } });
    }
    lit.clear();
    await expect(msg({ stream: "tern", to: `lar://${idOf("mara")}@/ha.ka.ba/shrine/spirit/skein`, note: "to a locked face" })).rejects.toMatchObject({ reason: "address-who-unknown" });
    expect(left).toHaveLength(2);
  });

  test("a session answers to the name its title wears: the entry keeps the stream's own address", async () => {
    for (const to of ["owl:familiar/watch.house.waits", "lar://owl:familiar@hearth/watch.house.waits"]) {
      const { title } = await msg({ stream: "skein", to, note: `to ${to}` });
      expect(r.fields(title)!["to"]).toBe(`${shrine("owl")}/watch.house.waits`);
    }
  });

  test("one it cannot place refuses by name before anything lands, its stream's root included", async () => {
    for (const [params, reason] of [
      [{ stream: "skein" }, "note-needed"], [{ note: "x" }, "stream-unnamed"], [{ stream: "weave#1", note: "x" }, "stream-malformed"], [{ stream: "skein", to: "Lares Alpha", note: "x" }, "to-malformed"], [{ stream: "skein", to: "github.com/o/r", note: "x" }, "to-malformed"],
      [{ stream: "skein", from: "not an address", to: "tern", note: "x" }, "from-malformed"], [{ stream: "skein", to: "lar://nowhere/ha.ka.ba/shrine/spirit/tern", note: "x" }, "address-out-of-reach"], [{ stream: "skein", prev: "lar:///nowhere", note: "x" }, "param-unknown"],
      [{ stream: "skein", topic: "x", note: "x" }, "param-unknown"], [{ summoned: `ferry@lar://forge/ha.ka.ba/shrine/spirit/kite/the-act`, note: "x" }, "stream-unnamed"],
    ] as const) await expect(msg(params), JSON.stringify(params)).rejects.toMatchObject({ reason });
    expect(await msg({ stream: "skein", note: "a preview", mu: "_" })).toMatchObject({ dry: "summary", decision: "put" });
    expect(await stage()).toEqual([]);
  });

  test("rests in its reader's inbox until they answer; an answer this face cannot read never counts", async () => {
    const ask = await send("skein", "the first ask", { to: "alpha" }), other = await send("skein", "the second ask", { to: "alpha" });
    await send("skein", "to another", { to: "tern" });
    const read = async (by?: By): Promise<string[][]> => [await inbox("alpha", by), await titles("[lares.inbox[alpha]]", by)];
    expect(await read()).toEqual([[ask, other].sort(), [ask, other].sort()]);
    await restIn(r, SEALED, { title: `${STREAM_STAGE}alpha-00000000-sealed`, stream: "alpha", "caused-by": other, note: "sealed" });
    const blind: Cap = async (_access, bag) => (bag === SEALED ? { ok: false, reason: "no-grant" } : { ok: true });
    await send("alpha", "read it", { "caused-by": ask });
    expect([await read(blind), await read()]).toEqual([[[other], [other]], [[], []]]);
  });

  test("a summoned stream reads its own bearing's letters and counts the pet's; a person reads the letters on their trail", async () => {
    const own = await send("skein", "to your bearing", { to: `${shrine("ferry")}/the-act` }), pets = await send("skein", "to the pet", { to: "ferry" });
    const read = await msg({ stream: "ferry", from: FERRY, mu: "?0" });
    expect([read["inbox"].map((entry: Answer) => entry["title"]), read["pets"]]).toEqual([[own], 1]);
    expect(await inbox("ferry")).toEqual([pets]);
    const me: By = { ...speaks("kahu-kel"), cap: async () => ({ ok: true }) }, trail = `lar:///ha.ka.ba/shrine/daemon/${idOf("kahu-kel")}`;
    const mine = await send("skein", "for you", { to: trail });
    expect(await inbox("daemon", me)).toEqual([mine]);
    await msg({ stream: "daemon", note: "heard", "caused-by": mine }, me);
    expect(await inbox("daemon", me)).toEqual([]);
  });

  test("its writer may withdraw it while nobody has answered", async () => {
    const answered = await send("skein", "answer me", { to: "alpha" });
    await send("alpha", "answered", { "caused-by": answered });
    const spare = await send("skein", "never mind", { to: "alpha" });
    const refused = await refusalOf(msg({ stream: "skein", mu: "00", title: answered }));
    expect([refused.reason, refused.cure]).toEqual(["msg-answered", `<<~ lares act=\`msg\` stream=\`skein\` caused-by=\`${answered}\` note=\`<the correction>\`>>`]);
    await expect(msg({ stream: "alpha", mu: "00", title: spare })).rejects.toMatchObject({ reason: "msg-not-yours" });
    await expect(msg({ stream: "skein", mu: "00" })).rejects.toMatchObject({ reason: "msg-absent" });
    expect(await msg({ stream: "skein", mu: "00", title: spare })).toMatchObject({ decision: "retracted", title: spare });
    expect([r.stands(spare), r.stands(answered)]).toEqual([false, true]);
  });

  test("a doubt it carries reads open until someone answers it, and moot once the words it points at move", async () => {
    const draft = async (name: string, text: string): Promise<string> => { const title = `lar:///ha.ka.ba/memory/draft/${name}`; return `${title}@${(await r.call("put", { title, text, create: true }))["hash"]}`; };
    const one = await draft("one", "the first draft"), two = await draft("two", "another");
    const mine = await send("skein", "built", { about: one, "drift-ward": "nobody ran it" }), theirs = await send("tern", "read", { about: two, "drift-ward": "the law may part" });
    await send("tern", "no doubt here", { about: one });
    const states = async (): Promise<string[][]> => Promise.all(["open", "contacted", "moot"].map((state) => titles(`[lares.clues[${state}]]`)));
    expect(await states()).toEqual([[mine, theirs].sort(), [], []]);
    expect((await msg({ stream: "skein", mu: "?0" }))["clues"]).toMatchObject([{ title: mine, ward: "nobody ran it" }]);
    await send("alpha", "ran it", { "caused-by": mine });
    await r.call("put", { title: "lar:///ha.ka.ba/memory/draft/two", text: "rewritten" });
    expect(await states()).toEqual([[], [mine], [theirs]]);
    expect((await msg({ stream: "skein", mu: "?0" }))["clues"]).toEqual([]);
  });

});

describe.skipIf(wikiSkip)(`a summoned msg${skipNote}`, () => {
  const word = `ferry@${FERRY}`;
  beforeEach(async () => { r = await msgRig(); });

  test("takes its stream and its sender from the summons; a word the caller says wins, and another stream takes no sender", async () => {
    for (const [params, stream, from] of [[{}, "ferry", FERRY], [{ from: "lar:///elsewhere/a.b.c" }, "ferry", "lar:///elsewhere/a.b.c"], [{ stream: "tern" }, "tern", undefined], [{ summoned: "ferry" }, "ferry", undefined]] as const) {
      const { title } = await msg({ summoned: word, note: `as ${stream} ${from}`, ...params });
      expect([r.fields(title)!["stream"], r.fields(title)!["from"]]).toEqual([stream, from]);
    }
  });

  test("lands the same record from the terminal and from the python seat", async (t) => {
    const { callPlan } = await import("../../lares-cli/src/commands/call.js");
    const words = { to: "kite", note: "built\nthe floor ran it", "drift-ward": "nobody ran it", "ooda-ha": "closed 1↺" };
    const none = (): never => { throw new Error("no read"); };
    const cli = (await callPlan({ command: "msg", positional: Object.entries(words).map(([k, v]) => `${k}=${v}`), options: {}, flags: {} }, { read: none, stdin: none, summoned: () => word })).plan.args as Answer;
    const venv = join(homedir(), ".venv/bin/python");
    const script = [
      "import sys, json", `sys.path.insert(0, ${JSON.stringify(new URL("../../lararium-sensorium/scripts/", import.meta.url).pathname)})`, "import lares_mcp", "calls = []",
      "lares_mcp.uds.call = lambda verb, args, **kw: (calls.append(args), {'results': {'summary': {'ok': True, 'output': {}}}})[1]",
      "act = lares_mcp.build_mcp(lares_mcp.DaemonCoordinator(wing='w'))._tool_manager.get_tool('act').fn", `act(address='lar:///engine.msg.lands', args=json.loads(${JSON.stringify(JSON.stringify(words))}))`, "print(json.dumps(calls[-1]))",
    ].join("\n");
    const ran = spawnSync(process.env["LARES_PYTHON"] ?? (existsSync(venv) ? venv : "python3"), ["-c", script], { encoding: "utf8", timeout: 50_000, env: { ...process.env, LARES_SUMMONED: word } });
    if (ran.status !== 0) return t.skip();
    const seat = JSON.parse(ran.stdout.trim().split("\n").pop()!) as Answer, landed: Answer[] = [];
    for (const plan of [cli, seat]) {
      r = await msgRig();
      const { created: _c, modified: _m, ...fields } = r.fields((await r.call(plan["verb"], plan["params"]))["title"])!;
      landed.push(fields);
    }
    expect(landed[0]).toMatchObject({ stream: "ferry", from: FERRY, to: "kite", text: words.note });
    expect(landed[1]).toEqual(landed[0]);
  });
});
