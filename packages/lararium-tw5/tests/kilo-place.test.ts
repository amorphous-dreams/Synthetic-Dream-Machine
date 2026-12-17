/**
 * kilo-place: THE SPRITE'S DUTY (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). An owed intent stands in a shrine as a
 * `# owed · …` act (its `#/intent` slot or a stream `<shrine>/<stream>`), places by its needs over the place records; the pass
 * lays `place` and the msg fields onto the owed stream itself, only what lacks (or names the refusing clause in an act stream of
 * the Agathodaemon sprite's shrine, never in the owed stream), converges, and acts nowhere. Driven over a
 * Map for the law (place records read from the plugin's own tiddlers) and over a booted wiki for the hearer and its pointer.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { owedActsOf, placePass, placeOwed, sourceOf, CROWDING, KILO_POINTER, PLACE, PLACEMENT, SPRITE, UNMATCHED, type Fields, type OwedAct, type PlaceWiki } from "../src/kilo-place.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";

/** A shipped place record (`tiddlers-lararium/place-*.tid`) read as its header fields. */
function placeRecord(slug: string): Record<string, string> {
  const text = readFileSync(fileURLToPath(new URL(`../tiddlers-lararium/place-${slug}.tid`, import.meta.url)), "utf8");
  const [header, body] = text.split(/\r?\n\r?\n/, 2);
  const fields: Record<string, string> = { text: body ?? "" };
  for (const line of header!.split(/\r?\n/)) { const i = line.indexOf(": "); fields[line.slice(0, i)] = line.slice(i + 2); }
  return fields;
}
const LANAI = placeRecord("herm-lanai"), FORGE = placeRecord("forge-node");
const PLACES = new Map<string, Fields>([["herm-lanai", LANAI], ["forge-node", FORGE]]);

function house(extra: Record<string, string>[] = []) {
  const store = new Map<string, Record<string, string>>();
  let writes = 0;
  const wiki: PlaceWiki = {
    get: (t) => store.get(t),
    put: (f) => { writes++; store.set(f["title"]!, { ...f }); },
    remove: (t) => { writes++; store.delete(t); },
    titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort(),
  };
  for (const f of [LANAI, FORGE, ...extra]) store.set(f["title"]!, { ...f });
  return { store, wiki, writes: () => writes };
}
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/ferry";
const STREAM = `${SHRINE}/bridge.reads.far-bank`;
/** A stream tiddler whose words hold the given act lines. */
const stream = (lines: string[], title = STREAM): Record<string, string> => ({ title, text: ["Plain words about the crossing.", ...lines].join("\n") });
/** The one act a line owes, read back the way the pass reads it. */
const actOf = (line: string, title = STREAM): OwedAct => owedActsOf(title, line)[0]!;
/** The stream the pass wakes for the first owed act a line names: the stream itself, or `<shrine>/<act>` for an act in #/intent. */
const wakeOf = (line: string, title = STREAM): string => (title.endsWith("#/intent") ? `${SHRINE}/${actOf(line, title).slug}` : title);
const owed = (words: string): string => `# owed · ''Read the far bank.'' ${words}`.trim();

describe("owedActsOf: only an open act that leads with `owed ·` owes a wake", () => {
  test("a shrine's #/intent slot and its streams read as sources; the root, other slots and other titles never do", () => {
    expect(sourceOf(`${SHRINE}#/intent`)).toEqual({ pet: "ferry", shrine: SHRINE, stream: "#/intent" });
    expect(sourceOf(STREAM)).toEqual({ pet: "ferry", shrine: SHRINE, stream: "bridge.reads.far-bank" });
    for (const t of [SHRINE, `${SHRINE}#/kulana`, `${SHRINE}#/streams`, "lar:///ha.ka.ba/memory/owed/a"]) expect(sourceOf(t)).toBeNull();
  });
  test("a course item and a note stay the spirit's own work; a closed owed act owes nothing", () => {
    const text = ["# ''Read the near bank.'' an open act, no mark", owed(""), "# landed abc1234 · owed · ''Cross.'' done", "# owed · done ''Swim.''"].join("\n");
    expect(owedActsOf(STREAM, text).map((a) => a.slug)).toEqual(["read-the-far-bank"]);
  });
  test("the placement words ride as fields, a list's + read as a space; other key=value words stay words alone", () => {
    const act = actOf(owed("place=forge-node cap=codex-cli need-toolchain=git+node need-shell=yes about=lar:///x"));
    expect(act.fields).toEqual({ place: "forge-node", cap: "codex-cli", "need-toolchain": "git node", "need-shell": "yes" });
    expect(act).toMatchObject({ pet: "ferry", shrine: SHRINE, stream: "bridge.reads.far-bank", heading: "Read the far bank" });
  });
  test("the key holds across rewording and names the source: the same act in another stream takes another wake", () => {
    expect(actOf(owed("")).key).toBe(actOf(owed("cap=codex-cli")).key);
    expect(actOf(owed(""), `${SHRINE}/other`).key).not.toBe(actOf(owed("")).key);
  });
});

describe("placeOwed: a hard filter on declared needs, then the soft preference", () => {
  test("an intent naming no place and no need breathes on the herm lanai, the default summon place", () => {
    expect(placeOwed({ cap: "claude-cli" }, PLACES)).toMatchObject({ placed: "herm-lanai" });
  });
  test("a shell need filters the lanai out and places on forge-node", () => {
    expect(placeOwed({ "need-shell": "yes", "need-toolchain": "git" }, PLACES)).toMatchObject({ placed: "forge-node" });
  });
  test("a need no place meets names each place's refusing clause", () => {
    const at = placeOwed({ "need-toolchain": "cargo" }, PLACES);
    expect(at.placed).toBeNull();
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses toolchain cargo \(declares git node\).*herm-lanai refuses toolchain cargo/);
  });
  test("an unknown declaration never holds: forge-node's web reads unknown", () => {
    const at = placeOwed({ "need-web": "yes", "need-shell": "yes" }, PLACES);
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses web yes \(declares unknown\)/);
  });
  test("a named place that fails the filter refuses outright; no other place answers in its stead", () => {
    const at = placeOwed({ place: "herm-lanai", "need-shell": "yes" }, PLACES);
    expect(at.placed).toBeNull();
    expect(at.placed === null && at.clause).not.toMatch(/forge-node/);
  });
  test("a need the matcher does not know refuses with its cure, never passes silently", () => {
    const at = placeOwed({ "need-gpu": "yes" }, PLACES);
    expect(at.placed === null && at.clause).toMatch(/gpu \(no place declares it; teach the place records the need first\)/);
  });
  test("a named place with no record, and a wiki holding no place, refuse by name", () => {
    expect(placeOwed({ place: "forge-mars" }, PLACES)).toMatchObject({ placed: null, clause: "place forge-mars: no place record stands for it in this wiki" });
    expect(placeOwed({}, new Map())).toMatchObject({ placed: null, clause: "no place record stands in this wiki" });
  });
});

describe("placePass: lays only what lacks on the owed stream, acts nowhere", () => {
  test("an owed act lands the msg on its own stream, which the porch keeper reads: the one msg shape, the place, the act; no prompt, no wake record", () => {
    const line = owed("cap=claude-cli");
    const h = house([stream([line])]);
    const words = h.store.get(STREAM)!["text"];
    expect(placePass(h.wiki).woke).toEqual([STREAM]);
    expect(h.store.get(STREAM)).toMatchObject({
      title: STREAM, "msg-to": STREAM, "msg-from": PLACEMENT, "caused-by": `${STREAM}@${actOf(line).key}`, listenable: "owed", subscribable: "om",
      breath: "ask", place: "herm-lanai", "doors-only": "true", act: "read-the-far-bank", cap: "claude-cli",
    });
    expect(h.store.get(STREAM)!["prompt"]).toBeUndefined();
    expect(h.store.get(STREAM)!["text"]).toBe(words);
    expect([...h.store.keys()].filter((t) => t.includes("/memory/wake/"))).toEqual([]);
  });
  test("an owed act in the #/intent slot wakes a stream of its own, `<shrine>/<act>`, holding the act's words", () => {
    const line = owed(""), title = `${SHRINE}#/intent`;
    const h = house([{ title, text: line }]);
    expect(placePass(h.wiki).woke).toEqual([`${SHRINE}/read-the-far-bank`]);
    expect(h.store.get(`${SHRINE}/read-the-far-bank`)).toMatchObject({ "caused-by": `${title}@${actOf(line, title).key}`, act: "read-the-far-bank", breath: "ask" });
    expect(h.store.get(`${SHRINE}/read-the-far-bank`)!["text"]).toMatch(/^ferry owes the act in lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/ferry#\/intent, .*act=read-the-far-bank/);
    expect(h.store.get(title)).toEqual({ title, text: line });
  });
  test("an owed act landed in an entry (`<stream>/ah/<h8>`) lays the msg on the stream it breathes in; the entry stays as it landed", () => {
    const line = owed("cap=claude-cli"), entry = `${STREAM}/ah/0123abcd`;
    const landed = { title: entry, bearing: "bridge.reads.far-bank", breath: "ah", writer: "ferry", created: "20261217050000000", text: line };
    const h = house([stream([]), landed]);
    expect(placePass(h.wiki).woke).toEqual([STREAM]);
    expect(h.store.get(STREAM)).toMatchObject({ "msg-to": STREAM, "caused-by": `${entry}@${actOf(line, entry).key}`, breath: "ask", act: "read-the-far-bank" });
    expect(h.store.get(entry)).toEqual(landed);
  });
  test("a stream's own fields stand: the pass lays only the msg keys it lacks", () => {
    const line = owed("place=forge-node");
    const h = house([{ ...stream([line]), cap: "codex-cli", tags: "kept" }]);
    placePass(h.wiki);
    expect(h.store.get(STREAM)).toMatchObject({ cap: "codex-cli", tags: "kept", place: "forge-node", breath: "ask" });
  });
  test("a stream holding only unmarked open acts writes nothing", () => {
    const h = house([stream(["# ''Read the near bank.'' a course item", "# ''Cross.'' another"])]);
    const n = h.writes();
    expect(placePass(h.wiki)).toEqual({ woke: [], unmatched: [], open: 0, crowded: false, crossing: [] });
    expect(h.writes()).toBe(n);
  });
  test("THE ISLAND FIRST: a stream whose msg-to names another island stays whole, named as a crossing; its own island strips", () => {
    const there = "lar://forge/ha.ka.ba/shrine/spirit/ferry/bridge.reads.far-bank";
    // No island on the pointer: this wiki answers to hostless addresses alone, so a forge-bound stream crosses.
    const h = house([{ ...stream([owed("")]), "msg-to": there }, { title: KILO_POINTER }]);
    const n = h.writes();
    expect(placePass(h.wiki)).toMatchObject({ woke: [], unmatched: [], open: 0, crossing: [STREAM] });
    expect(h.writes()).toBe(n);
    expect(h.store.get(STREAM)!["place"]).toBeUndefined();
    // The forge wiki's pointer names its island: the same msg-to reads here, stripped, and the owed act places.
    const f = house([{ ...stream([owed("")]), "msg-to": there }, { title: KILO_POINTER, island: "forge" }]);
    expect(placePass(f.wiki)).toMatchObject({ woke: [STREAM], crossing: [] });
    // A hostless msg-to always reads here.
    const g = house([{ ...stream([owed("")]), "msg-to": STREAM }]);
    expect(placePass(g.wiki)).toMatchObject({ woke: [STREAM], crossing: [] });
  });
  test("a forge-placed stream carries place=forge-node and no doors-only word, so the forge keeper alone takes it", () => {
    const line = owed("need-shell=yes need-toolchain=git");
    const h = house([stream([line])]);
    placePass(h.wiki);
    const wake = h.store.get(wakeOf(line))!;
    expect(wake["place"]).toBe("forge-node");
    expect(wake["doors-only"]).toBeUndefined();
    expect(wake["need-shell"]).toBeUndefined();
  });
  test("converges: a second pass, and a peer's pass over the same records, writes nothing; one stream answers one owed act at a time", () => {
    const h = house([stream([owed(""), "# owed · ''Ship crates.'' need-toolchain=git"])]);
    expect(placePass(h.wiki).woke).toEqual([STREAM]);
    expect(h.store.get(STREAM)!["act"]).toBe("read-the-far-bank");
    const seen = JSON.stringify([...h.store]), n = h.writes();
    placePass(h.wiki); placePass(h.wiki, [STREAM]);
    expect(h.writes()).toBe(n);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a stream already breathing belongs to its keeper: the pass never rewrites its breath", () => {
    const line = owed("");
    const h = house([stream([line])]);
    placePass(h.wiki);
    h.store.set(STREAM, { ...h.store.get(STREAM)!, breath: "om", pid: "42" });
    placePass(h.wiki);
    expect(h.store.get(STREAM)).toMatchObject({ breath: "om", pid: "42" });
    h.store.set(STREAM, { ...h.store.get(STREAM)!, breath: "hum" });
    expect(placePass(h.wiki).woke).toEqual([]);
    expect(h.store.get(STREAM)!["breath"]).toBe("hum");
  });
  test("an unmatched act stands visibly unmatched in the sprite's shrine (the msg shape), the stream untouched, and clears once a place answers", () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const h = house([stream([line])]);
    const before = { ...h.store.get(STREAM)! };
    const mark = `${UNMATCHED}${actOf(line).key}`;
    expect(mark.startsWith(`${SPRITE}/`)).toBe(true);
    expect(placePass(h.wiki).unmatched).toEqual([mark]);
    expect(h.store.get(mark)).toMatchObject({ "msg-to": SPRITE, "msg-from": STREAM, "caused-by": `${STREAM}@${actOf(line).key}`, listenable: "owed", breath: "refused", refused: "place-unmatched", owed: STREAM, act: "ship-crates" });
    expect(h.store.get(mark)!["why"]).toMatch(/toolchain cargo/);
    expect(h.store.get(STREAM)).toEqual(before);
    h.store.set(`${PLACE}forge-node`, { ...FORGE, toolchain: "git node cargo" });
    placePass(h.wiki);
    expect(h.store.has(mark)).toBe(false);
    expect(h.store.get(STREAM)!["place"]).toBe("forge-node");
  });
  test("an unmatched act that closes, or whose stream leaves, takes its record with it; the sprite's other act streams stand", () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const other = { title: `${SPRITE}/kulana-note`, text: "a fact the sprite keeps" };
    const h = house([stream([line]), other]);
    placePass(h.wiki);
    const mark = `${UNMATCHED}${actOf(line).key}`;
    h.store.set(STREAM, stream([line.replace("# owed", "# landed abc1234 · owed")]));
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(false);
    h.store.set(STREAM, stream([line]));
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(true);
    h.store.delete(STREAM);
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(false);
    expect(h.store.get(other.title)).toEqual(other);
  });
  test("a pass heard on one source reads that source alone", () => {
    const other = `${SHRINE}/other`;
    const h = house([stream([owed("")]), stream([owed("")], other)]);
    expect(placePass(h.wiki, [other]).woke).toEqual([other]);
    expect(h.store.get(STREAM)!["breath"]).toBeUndefined();
  });
  test("past the pointer's bound the house names the crowding aloud, places every act still, and the record leaves as the count falls", () => {
    const acts = ["# owed · ''A.''", "# owed · ''B.''", "# owed · ''C.''"];
    const intent = `${SHRINE}#/intent`;
    const h = house([{ title: KILO_POINTER, kumu: "kilo", bound: "2" }, { title: intent, text: acts.join("\n") }]);
    const answer = placePass(h.wiki);
    expect(answer).toMatchObject({ open: 3, crowded: true });
    expect(answer.woke).toHaveLength(3);
    expect(h.store.get(CROWDING)).toMatchObject({ open: "3", bound: "2" });
    h.store.set(intent, { title: intent, text: [acts[0]!, acts[1]!, "# landed abc1234 · owed · ''C.''"].join("\n") });
    placePass(h.wiki, [intent]);
    expect(h.store.has(CROWDING)).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`kilo hears an owed intent in a booted wiki${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("where the pointer stands, an owed act landing in a stream lays the msg on that stream, at the herm lanai", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(stream([owed("")]));
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields).toMatchObject({ breath: "ask", place: "herm-lanai", "doors-only": "true", subscribable: "om", "msg-to": STREAM, act: "read-the-far-bank" });
    expect(String(e.wiki.getTiddler(STREAM)?.fields["text"])).toMatch(/^Plain words about the crossing\./);
  });
  test("a place record moving re-reads every source: an unmatched act wakes once a place answers", async () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(stream([line]));
    await settle();
    const mark = `${UNMATCHED}${actOf(line).key}`;
    expect(String(e.wiki.getTiddler(mark)?.fields["why"])).toMatch(/cargo/);
    e.wiki.addTiddler({ ...FORGE, toolchain: "git node cargo" });
    await settle();
    expect(e.wiki.getTiddler(wakeOf(line))?.fields["place"]).toBe("forge-node");
    expect(e.wiki.tiddlerExists(mark)).toBe(false);
  });
  test("a wiki whose pointer stands absent writes nothing; laying the pointer wakes it over what already stands", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(stream([owed("")]));
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields["breath"]).toBeUndefined();
    e.wiki.addTiddler({ title: KILO_POINTER, kumu: "kilo" });
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields["breath"]).toBe("ask");
  });
});
