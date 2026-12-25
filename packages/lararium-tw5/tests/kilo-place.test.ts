/**
 * kilo-place: THE SPRITE'S DUTY (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). AN OWED ACT IS A STREAM TIDDLER
 * (lar:///ha.ka.ba/memory/rulings/an-owed-act-is-a-stream-tiddler): `<shrine>/<bearing>` breathing `owed`, its fields the needs.
 * The pass places it by those fields over the place records and lays `place` and the msg fields onto the same tiddler, only what
 * lacks (or names the refusing clause in an act stream of the Agathodaemon sprite's shrine, never in the owed stream),
 * converges, and acts nowhere. A `# owed ·` line in prose owes nothing. Driven over a Map for the law (place records read from
 * the plugin's own tiddlers) and over a booted wiki for the hearer and its pointer.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { owedKeyOf, placePass, placeOwed, sourceOf, CROWDING, KILO_POINTER, PLACE, PLACEMENT, SPRITE, UNMATCHED, type Fields, type PlaceWiki } from "../src/kilo-place.js";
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
/** An owed stream tiddler: plain words, `breath: owed`, and the fields it needs. */
const owed = (fields: Record<string, string> = {}, title = STREAM): Record<string, string> => ({ title, text: "Read the far bank, plain words about the crossing.", breath: "owed", ...fields });
const KEY = owedKeyOf(STREAM);

describe("sourceOf: a stream tiddler under a shrine; never its root, a slot or an entry", () => {
  test("a stream reads as a source; the root, every slot, an entry and other titles never do", () => {
    expect(sourceOf(STREAM)).toEqual({ pet: "ferry", shrine: SHRINE, stream: "bridge.reads.far-bank" });
    for (const t of [SHRINE, `${SHRINE}#/intent`, `${SHRINE}#/kulana`, `${SHRINE}#/streams`, `${STREAM}/ah/0123abcd`, "lar:///ha.ka.ba/memory/owed/a"]) expect(sourceOf(t), t).toBeNull();
  });
  test("the key names the stream: another stream takes another key", () => {
    expect(owedKeyOf(`${SHRINE}/other`)).not.toBe(KEY);
  });
});

describe("placeOwed: a hard filter on declared needs, then the soft preference", () => {
  test("the work a person names picks the room: read or nothing said on the lanai, change in the forge, a seat's bench there too", () => {
    for (const asks of [{}, { cap: "claude-cli" }, { work: "read", cap: "codex-cli" }]) expect(placeOwed(asks, PLACES)).toMatchObject({ placed: "herm-lanai" });
    for (const cap of ["claude-cli", "codex-cli", "seat"]) expect(placeOwed({ work: "change", cap }, PLACES)).toMatchObject({ placed: "forge-node" });
    const at = placeOwed({ work: "mend", cap: "claude-cli" }, PLACES);
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses work mend \(declares read change\).*herm-lanai refuses work mend \(declares read\)/);
  });
  test("a shell need filters the lanai out and places on forge-node", () => {
    expect(placeOwed({ "need-shell": "yes", "need-toolchain": "git" }, PLACES)).toMatchObject({ placed: "forge-node" });
  });
  test("a need no place meets names each place's refusing clause", () => {
    const at = placeOwed({ "need-toolchain": "cargo" }, PLACES);
    expect(at.placed).toBeNull();
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses toolchain cargo \(declares git node\).*herm-lanai refuses toolchain cargo/);
  });
  test("an unknown declaration never holds: a place whose web reads unknown refuses a web need", () => {
    const at = placeOwed({ "need-web": "yes", "need-shell": "yes" }, new Map<string, Fields>([["herm-lanai", LANAI], ["forge-node", { ...FORGE, web: "unknown" }]]));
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
  test("an owed stream takes the msg on its own tiddler, which the porch keeper reads: the one msg shape and the place; its breath stays owed; no prompt, no wake record", () => {
    const h = house([owed({ cap: "claude-cli" })]);
    expect(placePass(h.wiki).woke).toEqual([STREAM]);
    expect(h.store.get(STREAM)).toMatchObject({
      title: STREAM, "msg-to": STREAM, "msg-from": PLACEMENT, "caused-by": `${STREAM}@${KEY}`, listenable: "owed", subscribable: "om",
      breath: "owed", place: "herm-lanai", "doors-only": "true", cap: "claude-cli",
    });
    expect(h.store.get(STREAM)!["act"]).toBeUndefined();
    expect(h.store.get(STREAM)!["prompt"]).toBeUndefined();
    expect(h.store.get(STREAM)!["text"]).toBe(owed()["text"]);
    expect([...h.store.keys()].filter((t) => t.includes("/memory/wake/"))).toEqual([]);
  });
  test("a `# owed ·` line in prose owes nothing: neither in #/intent nor in a stream's words", () => {
    const line = "# owed · ''Read the far bank.'' need-shell=yes place=forge-node";
    const h = house([{ title: `${SHRINE}#/intent`, text: line }, { title: STREAM, text: line }]);
    const n = h.writes();
    expect(placePass(h.wiki)).toEqual({ woke: [], unmatched: [], open: 0, crowded: false, crossing: [] });
    expect(h.writes()).toBe(n);
  });
  test("a stream's own fields stand: the pass lays only the msg keys it lacks", () => {
    const h = house([owed({ place: "forge-node", cap: "codex-cli", tags: "kept" })]);
    placePass(h.wiki);
    expect(h.store.get(STREAM)).toMatchObject({ cap: "codex-cli", tags: "kept", place: "forge-node", breath: "owed", subscribable: "om" });
  });
  test("THE ISLAND FIRST: an owed stream whose msg-to names another island stays whole, named as a crossing; its own island strips", () => {
    const there = "lar://forge/ha.ka.ba/shrine/spirit/ferry/bridge.reads.far-bank";
    // No island on the pointer: this wiki answers to hostless addresses alone, so a forge-bound stream crosses.
    const h = house([owed({ "msg-to": there }), { title: KILO_POINTER }]);
    const n = h.writes();
    expect(placePass(h.wiki)).toMatchObject({ woke: [], unmatched: [], open: 0, crossing: [STREAM] });
    expect(h.writes()).toBe(n);
    expect(h.store.get(STREAM)!["place"]).toBeUndefined();
    // The forge wiki's pointer names its island: the same msg-to reads here, stripped, and the owed stream places.
    const f = house([owed({ "msg-to": there }), { title: KILO_POINTER, island: "forge" }]);
    expect(placePass(f.wiki)).toMatchObject({ woke: [STREAM], crossing: [] });
    // CONTROL: another realm's word, or another seat's, ahead of the same wiki crosses still.
    for (const to of [`kahu:${there}`, there.replace("forge", "mara@forge")]) expect(placePass(house([owed({ "msg-to": to }), { title: KILO_POINTER, island: "forge" }]).wiki), to).toMatchObject({ woke: [], crossing: [STREAM] });
    // A hostless msg-to always reads here.
    const g = house([owed({ "msg-to": STREAM })]);
    expect(placePass(g.wiki)).toMatchObject({ woke: [STREAM], crossing: [] });
  });
  test("a forge-placed stream carries place=forge-node and no doors-only word, so the forge keeper alone takes it", () => {
    const h = house([owed({ "need-shell": "yes", "need-toolchain": "git" })]);
    placePass(h.wiki);
    expect(h.store.get(STREAM)).toMatchObject({ place: "forge-node", "need-shell": "yes" });
    expect(h.store.get(STREAM)!["doors-only"]).toBeUndefined();
  });
  test("converges: a second pass, and a peer's pass over the same records, writes nothing", () => {
    const h = house([owed()]);
    expect(placePass(h.wiki).woke).toEqual([STREAM]);
    const seen = JSON.stringify([...h.store]), n = h.writes();
    placePass(h.wiki); placePass(h.wiki, [STREAM]);
    expect(h.writes()).toBe(n);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a stream breathing anything but owed belongs to its keeper: the pass never touches it", () => {
    const h = house([owed()]);
    placePass(h.wiki);
    h.store.set(STREAM, { ...h.store.get(STREAM)!, breath: "om", pid: "42" });
    placePass(h.wiki);
    expect(h.store.get(STREAM)).toMatchObject({ breath: "om", pid: "42" });
    const fresh = house([{ title: STREAM, text: "a stream with no breath", place: "" }, { title: `${SHRINE}/x`, breath: "hum", text: "done" }]);
    expect(placePass(fresh.wiki).woke).toEqual([]);
    expect(fresh.store.get(STREAM)).toEqual({ title: STREAM, text: "a stream with no breath", place: "" });
  });
  test("an unmatched stream stands visibly unmatched in the sprite's shrine (the msg shape), the stream untouched, and clears once a place answers", () => {
    const h = house([owed({ "need-toolchain": "cargo" })]);
    const before = { ...h.store.get(STREAM)! };
    const mark = `${UNMATCHED}${KEY}`;
    expect(mark.startsWith(`${SPRITE}/`)).toBe(true);
    expect(placePass(h.wiki).unmatched).toEqual([mark]);
    expect(h.store.get(mark)).toMatchObject({ "msg-to": SPRITE, "msg-from": STREAM, "caused-by": `${STREAM}@${KEY}`, listenable: "owed", breath: "refused", refused: "place-unmatched", owed: STREAM });
    expect(h.store.get(mark)!["why"]).toMatch(/toolchain cargo/);
    expect(h.store.get(STREAM)).toEqual(before);
    h.store.set(`${PLACE}forge-node`, { ...FORGE, toolchain: "git node cargo" });
    placePass(h.wiki);
    expect(h.store.has(mark)).toBe(false);
    expect(h.store.get(STREAM)!["place"]).toBe("forge-node");
  });
  test("an unmatched stream that stops owing, or leaves, takes its record with it; the sprite's other act streams stand", () => {
    const other = { title: `${SPRITE}/kulana-note`, text: "a fact the sprite keeps" };
    const h = house([owed({ "need-toolchain": "cargo" }), other]);
    placePass(h.wiki);
    const mark = `${UNMATCHED}${KEY}`;
    h.store.set(STREAM, owed({ "need-toolchain": "cargo", breath: "hum" }));
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(false);
    h.store.set(STREAM, owed({ "need-toolchain": "cargo" }));
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(true);
    h.store.delete(STREAM);
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(mark)).toBe(false);
    expect(h.store.get(other.title)).toEqual(other);
  });
  test("a pass heard on one stream reads that stream alone", () => {
    const other = `${SHRINE}/other`;
    const h = house([owed(), owed({}, other)]);
    expect(placePass(h.wiki, [other]).woke).toEqual([other]);
    expect(h.store.get(STREAM)!["place"]).toBeUndefined();
  });
  test("past the pointer's bound the house names the crowding aloud, places every stream still, and the record leaves as the count falls", () => {
    const titles = ["a.one.x", "b.two.x", "c.three.x"].map((b) => `${SHRINE}/${b}`);
    const h = house([{ title: KILO_POINTER, kumu: "kilo", bound: "2" }, ...titles.map((t) => owed({}, t))]);
    const answer = placePass(h.wiki);
    expect(answer).toMatchObject({ open: 3, crowded: true });
    expect(answer.woke).toHaveLength(3);
    expect(h.store.get(CROWDING)).toMatchObject({ open: "3", bound: "2" });
    h.store.set(titles[2]!, { ...h.store.get(titles[2]!)!, breath: "om" });
    placePass(h.wiki, [titles[2]!]);
    expect(h.store.has(CROWDING)).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`kilo hears an owed stream in a booted wiki${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("where the pointer stands, an owed stream landing takes the msg on its own tiddler, at the herm lanai", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed());
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields).toMatchObject({ breath: "owed", place: "herm-lanai", "doors-only": "true", subscribable: "om", "msg-to": STREAM });
    expect(String(e.wiki.getTiddler(STREAM)?.fields["text"])).toMatch(/^Read the far bank/);
  });
  test("a place record moving re-reads every stream: an unmatched stream places once a place answers", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed({ "need-toolchain": "cargo" }));
    await settle();
    const mark = `${UNMATCHED}${KEY}`;
    expect(String(e.wiki.getTiddler(mark)?.fields["why"])).toMatch(/cargo/);
    e.wiki.addTiddler({ ...FORGE, toolchain: "git node cargo" });
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields["place"]).toBe("forge-node");
    expect(e.wiki.tiddlerExists(mark)).toBe(false);
  });
  test("the plugin's own place records answer: an owed forge stream whose needs the forge meets takes place=forge-node", async () => {
    // No place laid as a tiddler: the lares-lararium plugin ships both place records as shadows, and kilo reads them there.
    const e = await bootTestWiki({ tiddlers: [{ title: KILO_POINTER, kumu: "kilo", passes: "placement" }] });
    expect(e.wiki.tiddlerExists(`${PLACE}forge-node`)).toBe(false);
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed({ cap: "codex-cli", model: "gpt-6-luna", "need-shell": "yes", "need-lares-door": "yes" }));
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields).toMatchObject({ breath: "owed", place: "forge-node", subscribable: "om" });
    expect(e.wiki.tiddlerExists(`${UNMATCHED}${KEY}`)).toBe(false);
  });
  test("a wiki whose pointer stands absent writes nothing; laying the pointer wakes it over what already stands", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed());
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields["place"]).toBeUndefined();
    e.wiki.addTiddler({ title: KILO_POINTER, kumu: "kilo" });
    await settle();
    expect(e.wiki.getTiddler(STREAM)?.fields["place"]).toBe("herm-lanai");
  });
});
