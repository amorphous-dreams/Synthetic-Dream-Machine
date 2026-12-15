/**
 * kilo-place: THE SPRITE'S DUTY (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo). An owed intent stands in a shrine as a
 * `# owed · …` act (its `#/intent` slot or a stream `<shrine>/<stream>`), places by its needs over the place records; the pass
 * writes the wake (or names the refusing clause in kilo's own record, never in the stream), converges, and acts nowhere. Driven over a
 * Map for the law (place records read from the plugin's own tiddlers) and over a booted wiki for the hearer and its pointer.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { owedActsOf, placePass, placeOwed, sourceOf, CROWDING, KILO_POINTER, PLACE, UNMATCHED, WAKE, type Fields, type OwedAct, type PlaceWiki } from "../src/kilo-place.js";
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
/** The wake title the pass writes for the first owed act a line names. */
const wakeOf = (line: string, title = STREAM): string => `${WAKE}owed-${actOf(line, title).key}`;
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

describe("placePass: writes only what lacks, acts nowhere, never into a stream", () => {
  test("an owed act writes one wake the porch keeper reads, speaking its nouns: to, the stream's whole title, place; no prompt", () => {
    const line = owed("cap=claude-cli");
    const h = house([stream([line])]);
    expect(placePass(h.wiki).woke).toEqual([wakeOf(line)]);
    expect(h.store.get(wakeOf(line))).toMatchObject({
      title: wakeOf(line), tags: "wake", breath: "ask", place: "herm-lanai", owed: STREAM, "doors-only": "true",
      to: "ferry", shrine: SHRINE, stream: STREAM, act: "read-the-far-bank", cap: "claude-cli",
    });
    expect(h.store.get(wakeOf(line))!["prompt"]).toBeUndefined();
    expect(h.store.get(wakeOf(line))!["text"]).toMatch(/^Wake ferry: the act it owes in lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/ferry\/bridge\.reads\.far-bank, .*act=read-the-far-bank/);
  });
  test("an owed act in the #/intent slot wakes the same way", () => {
    const line = owed(""), title = `${SHRINE}#/intent`;
    const h = house([{ title, text: line }]);
    placePass(h.wiki);
    expect(h.store.get(wakeOf(line, title))).toMatchObject({ owed: title, stream: title });
  });
  test("a stream holding only unmarked open acts writes nothing", () => {
    const h = house([stream(["# ''Read the near bank.'' a course item", "# ''Cross.'' another"])]);
    const n = h.writes();
    expect(placePass(h.wiki)).toEqual({ woke: [], unmatched: [], open: 0, crowded: false });
    expect(h.writes()).toBe(n);
  });
  test("a forge wake carries place=forge-node and no doors-only word, so the forge keeper alone takes it", () => {
    const line = owed("need-shell=yes need-toolchain=git");
    const h = house([stream([line])]);
    placePass(h.wiki);
    const wake = h.store.get(wakeOf(line))!;
    expect(wake["place"]).toBe("forge-node");
    expect(wake["doors-only"]).toBeUndefined();
    expect(wake["need-shell"]).toBeUndefined();
  });
  test("converges: a second pass, and a peer's pass over the same records, writes nothing", () => {
    const h = house([stream([owed(""), "# owed · ''Ship crates.'' need-toolchain=cargo"])]);
    placePass(h.wiki);
    const seen = JSON.stringify([...h.store]), n = h.writes();
    placePass(h.wiki); placePass(h.wiki, [STREAM]);
    expect(h.writes()).toBe(n);
    expect(JSON.stringify([...h.store])).toBe(seen);
  });
  test("a wake already standing belongs to its keeper: the pass never rewrites its breath", () => {
    const line = owed("");
    const h = house([stream([line])]);
    placePass(h.wiki);
    h.store.set(wakeOf(line), { ...h.store.get(wakeOf(line))!, breath: "om", pid: "42" });
    placePass(h.wiki);
    expect(h.store.get(wakeOf(line))).toMatchObject({ breath: "om", pid: "42" });
  });
  test("an unmatched act stands visibly unmatched in kilo's record, the stream untouched, and clears once a place answers", () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const h = house([stream([line])]);
    const words = h.store.get(STREAM)!["text"];
    const mark = `${UNMATCHED}${actOf(line).key}`;
    expect(placePass(h.wiki).unmatched).toEqual([mark]);
    expect(h.store.get(mark)).toMatchObject({ owed: STREAM, to: "ferry", act: "ship-crates" });
    expect(h.store.get(mark)!["clause"]).toMatch(/toolchain cargo/);
    expect(h.store.get(STREAM)!["text"]).toBe(words);
    expect(h.store.has(wakeOf(line))).toBe(false);
    h.store.set(`${PLACE}forge-node`, { ...FORGE, toolchain: "git node cargo" });
    placePass(h.wiki);
    expect(h.store.has(mark)).toBe(false);
    expect(h.store.get(wakeOf(line))!["place"]).toBe("forge-node");
  });
  test("an unmatched act that closes, or whose stream leaves, takes its record with it", () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const h = house([stream([line])]);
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
  });
  test("a pass heard on one source reads that source alone", () => {
    const other = `${SHRINE}/other`;
    const h = house([stream([owed("")]), stream([owed("")], other)]);
    expect(placePass(h.wiki, [other]).woke).toEqual([wakeOf(owed(""), other)]);
    expect(h.store.has(wakeOf(owed("")))).toBe(false);
  });
  test("past the pointer's bound the house names the crowding aloud, places every act still, and the record leaves as the count falls", () => {
    const acts = ["# owed · ''A.''", "# owed · ''B.''", "# owed · ''C.''"];
    const h = house([{ title: KILO_POINTER, kumu: "kilo", bound: "2" }, stream(acts)]);
    const answer = placePass(h.wiki);
    expect(answer).toMatchObject({ open: 3, crowded: true });
    expect(answer.woke).toHaveLength(3);
    expect(h.store.get(CROWDING)).toMatchObject({ open: "3", bound: "2" });
    h.store.set(STREAM, stream([acts[0]!, acts[1]!, "# landed abc1234 · owed · ''C.''"]));
    placePass(h.wiki, [STREAM]);
    expect(h.store.has(CROWDING)).toBe(false);
  });
});

describe.skipIf(wikiSkip)(`kilo hears an owed intent in a booted wiki${skipNote}`, () => {
  const settle = () => new Promise((r) => setTimeout(r, 20));
  test("where the pointer stands, an owed act landing in a stream writes its wake on the herm lanai", async () => {
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(stream([owed("")]));
    await settle();
    expect(e.wiki.getTiddler(wakeOf(owed("")))?.fields).toMatchObject({ breath: "ask", place: "herm-lanai", "doors-only": "true", to: "ferry" });
  });
  test("a place record moving re-reads every source: an unmatched act wakes once a place answers", async () => {
    const line = "# owed · ''Ship crates.'' need-toolchain=cargo";
    const e = await bootTestWiki({ tiddlers: [LANAI, FORGE, { title: KILO_POINTER, kumu: "kilo" }] });
    standKilo(e.wiki as unknown as KiloTw5Wiki);
    e.wiki.addTiddler(stream([line]));
    await settle();
    const mark = `${UNMATCHED}${actOf(line).key}`;
    expect(String(e.wiki.getTiddler(mark)?.fields["clause"])).toMatch(/cargo/);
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
    expect(e.wiki.tiddlerExists(wakeOf(owed("")))).toBe(false);
    e.wiki.addTiddler({ title: KILO_POINTER, kumu: "kilo" });
    await settle();
    expect(e.wiki.tiddlerExists(wakeOf(owed("")))).toBe(true);
  });
});
