/**
 * kilo-place: THE SPRITE'S DUTY (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). An owed intent places by its needs over the
 * place records, the pass writes the wake (or names the refusing clause on the intent), converges, and acts nowhere. Driven over a
 * Map for the law (place records read from the plugin's own tiddlers) and over a booted wiki for the hearer and its pointer.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { placePass, placeOwed, CROWDING, KILO_POINTER, OWED, PLACE, WAKE, type Fields, type PlaceWiki } from "../src/kilo-place.js";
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
const owed = (slug: string, fields: Record<string, string> = {}): Record<string, string> =>
  ({ title: `${OWED}${slug}`, to: "ferry", bearing: "bridge.reads.far-bank", shrine: "lar:///ha.ka.ba/shrine/spirit/ferry@abc", cap: "claude-cli", prompt: "read the far bank", ...fields });

describe("placeOwed: a hard filter on declared needs, then the soft preference", () => {
  test("an intent naming no place and no need beyond its cap breathes on the herm lanai, the default summon place", () => {
    expect(placeOwed(owed("a"), PLACES)).toMatchObject({ placed: "herm-lanai" });
  });
  test("a shell need filters the lanai out and places on forge-node", () => {
    expect(placeOwed(owed("a", { "need-shell": "yes", "need-toolchain": "git" }), PLACES)).toMatchObject({ placed: "forge-node" });
  });
  test("a need no place meets names each place's refusing clause", () => {
    const at = placeOwed(owed("a", { "need-toolchain": "cargo" }), PLACES);
    expect(at.placed).toBeNull();
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses toolchain cargo \(declares git node\).*herm-lanai refuses toolchain cargo/);
  });
  test("an unknown declaration never holds: forge-node's web reads unknown", () => {
    const at = placeOwed(owed("a", { "need-web": "yes", "need-shell": "yes" }), PLACES);
    expect(at.placed === null && at.clause).toMatch(/forge-node refuses web yes \(declares unknown\)/);
  });
  test("a named place that fails the filter refuses outright; no other place answers in its stead", () => {
    const at = placeOwed(owed("a", { place: "herm-lanai", "need-shell": "yes" }), PLACES);
    expect(at.placed).toBeNull();
    expect(at.placed === null && at.clause).not.toMatch(/forge-node/);
  });
  test("a need the matcher does not know refuses with its cure, never passes silently", () => {
    const at = placeOwed(owed("a", { "need-gpu": "yes" }), PLACES);
    expect(at.placed === null && at.clause).toMatch(/gpu \(no place declares it; teach the place records the need first\)/);
  });
  test("a named place with no record, and a wiki holding no place, refuse by name", () => {
    expect(placeOwed(owed("a", { place: "forge-mars" }), PLACES)).toMatchObject({ placed: null, clause: "place forge-mars: no place record stands for it in this wiki" });
    expect(placeOwed(owed("a"), new Map())).toMatchObject({ placed: null, clause: "no place record stands in this wiki" });
  });
});

describe("placePass: writes only what lacks, acts nowhere", () => {
  test("a placed intent writes one wake the porch keeper reads: tag wake, breath ask, place, doors-only, the intent's own fields", () => {
    const h = house([owed("a")]);
    expect(placePass(h.wiki).woke).toEqual([`${WAKE}owed-a`]);
    expect(h.store.get(`${WAKE}owed-a`)).toEqual({
      title: `${WAKE}owed-a`, tags: "wake", breath: "ask", place: "herm-lanai", owed: `${OWED}a`, "doors-only": "true",
      to: "ferry", bearing: "bridge.reads.far-bank", shrine: "lar:///ha.ka.ba/shrine/spirit/ferry@abc", cap: "claude-cli", prompt: "read the far bank",
    });
  });
  test("a forge wake carries place=forge-node and no doors-only word, so the forge keeper alone takes it", () => {
    const h = house([owed("b", { "need-shell": "yes" })]);
    placePass(h.wiki);
    const wake = h.store.get(`${WAKE}owed-b`)!;
    expect(wake["place"]).toBe("forge-node");
    expect(wake["doors-only"]).toBeUndefined();
    expect(wake["need-shell"]).toBeUndefined();
  });
  test("converges: a second pass, and a peer's pass over the same records, writes nothing", () => {
    const h = house([owed("a"), owed("c", { "need-toolchain": "cargo" })]);
    placePass(h.wiki);
    const seen = JSON.stringify([...h.store]), n = h.writes();
    placePass(h.wiki); placePass(h.wiki, [`${OWED}a`, `${OWED}c`]);
    expect(h.writes()).toBe(n);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a wake already standing belongs to its keeper: the pass never rewrites its breath", () => {
    const h = house([owed("a")]);
    placePass(h.wiki);
    h.store.set(`${WAKE}owed-a`, { ...h.store.get(`${WAKE}owed-a`)!, breath: "om", pid: "42" });
    placePass(h.wiki);
    expect(h.store.get(`${WAKE}owed-a`)).toMatchObject({ breath: "om", pid: "42" });
  });
  test("an unmatched intent stands visibly unmatched with its clause, and clears it once a place answers", () => {
    const h = house([owed("c", { "need-toolchain": "cargo" })]);
    expect(placePass(h.wiki).unmatched).toEqual([`${OWED}c`]);
    expect(h.store.get(`${OWED}c`)!["unmatched"]).toMatch(/toolchain cargo/);
    expect(h.store.has(`${WAKE}owed-c`)).toBe(false);
    h.store.set(`${PLACE}forge-node`, { ...FORGE, toolchain: "git node cargo" });
    placePass(h.wiki);
    expect(h.store.get(`${OWED}c`)!["unmatched"]).toBeUndefined();
    expect(h.store.get(`${WAKE}owed-c`)!["place"]).toBe("forge-node");
  });
  test("a landed intent wakes nothing and counts no crowding", () => {
    const h = house([owed("a", { landed: "lar:///ha.ka.ba/memory/wake/owed-a" })]);
    expect(placePass(h.wiki)).toEqual({ woke: [], unmatched: [], open: 0, crowded: false });
  });
  test("a pass heard on one intent reads that intent alone", () => {
    const h = house([owed("a"), owed("b")]);
    expect(placePass(h.wiki, [`${OWED}b`]).woke).toEqual([`${WAKE}owed-b`]);
    expect(h.store.has(`${WAKE}owed-a`)).toBe(false);
  });
  test("past the pointer's bound the house names the crowding aloud, places every intent still, and the record leaves as the count falls", () => {
    const h = house([{ title: KILO_POINTER, kumu: "kilo", bound: "2" }, owed("a"), owed("b"), owed("c")]);
    const answer = placePass(h.wiki);
    expect(answer).toMatchObject({ open: 3, crowded: true });
    expect(answer.woke).toHaveLength(3);
    expect(h.store.get(CROWDING)).toMatchObject({ open: "3", bound: "2" });
    h.store.set(`${OWED}c`, { ...h.store.get(`${OWED}c`)!, landed: "yes" });
    placePass(h.wiki, [`${OWED}c`]);
    expect(h.store.has(CROWDING)).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`kilo hears an owed intent in a booted wiki${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("where the pointer stands, an owed intent landing writes its wake on the herm lanai", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed("a"));
    await settle();
    expect(e.wiki.getTiddler(`${WAKE}owed-a`)?.fields).toMatchObject({ breath: "ask", place: "herm-lanai", "doors-only": "true" });
  });
  test("a place record moving re-reads every owed intent: an unmatched one wakes once a place answers", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed("c", { "need-toolchain": "cargo" }));
    await settle();
    expect(String(e.wiki.getTiddler(`${OWED}c`)?.fields["unmatched"])).toMatch(/cargo/);
    e.wiki.addTiddler({ ...FORGE, toolchain: "git node cargo" });
    await settle();
    expect(e.wiki.getTiddler(`${WAKE}owed-c`)?.fields["place"]).toBe("forge-node");
    expect(e.wiki.getTiddler(`${OWED}c`)?.fields["unmatched"]).toBeUndefined();
  });
  test("a wiki whose pointer stands absent writes nothing; laying the pointer wakes it over what already stands", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(owed("a"));
    await settle();
    expect(e.wiki.tiddlerExists(`${WAKE}owed-a`)).toBe(false);
    e.wiki.addTiddler({ title: KILO_POINTER, kumu: "kilo" });
    await settle();
    expect(e.wiki.tiddlerExists(`${WAKE}owed-a`)).toBe(true);
  });
});
