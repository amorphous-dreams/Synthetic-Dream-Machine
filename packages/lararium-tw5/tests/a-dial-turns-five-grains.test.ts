/**
 * A DIAL TURNS FIVE GRAINS. A window draws its pages at one of five grains (pulse, beat, measure, arc, theme: the seed's
 * aperture dial, and the grains the doors answer a read at). One template per grain rides the body cascade, chosen by the
 * window's lens; a five-stop dial in the title bar turns it. Door and page read ONE has-stack for what a grain contains
 * (`grain-parts.ts`): the first describe asks both roads and compares the parts each names, never the drawn text.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import type { TW5Engine } from "../src/tw5-vm.js";
import { deserializeCarrier } from "../src/deserializer.js";
import { grainSlots } from "../src/grain-parts.js";
import { memeGradient } from "../src/read-gradient.js";
import { APERTURE_RANKS } from "../src/modules/aperture.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const ROOT = "lar:///ha.ka.ba/garden/notes/first-seed", PLAIN = "lar:///ha.ka.ba/garden/notes/second", RECORD = "$:/config/garden/depth";
const body = (role: string): string => [
  "```toml meta", `title = "${ROOT}"`, 'type = "text/memetic-wikitext+tiddlywiki"', ...(role ? [`role = "${role}"`] : []), "```", "",
  "! First seed", "",
  "<<~ ahu slot=`#/entry`>>", "", "!! Entry", "", "Seed words open the page.", "", "A second paragraph.", "",
  "<<~ ahu slot=`#/entry/deep`>>", "", "Deeper words.", "", "<<~/ahu>>", "", "<<~/ahu>>", "",
  "<<~ ahu slot=`#/close`>>", "", "Closing words.", "", "<<~/ahu>>",
].join("\n");
const STATE = "$:/temp/lares/aperture/$:/StoryList";

describe("what a grain contains", () => {
  const text = body("a page for the dial");
  const names = (rank: (typeof APERTURE_RANKS)[number]): string[] => grainSlots(rank, text).map((slot) => slot.slot);

  test("each grain names its parts of the has-stack", () => {
    expect(names("pulse")).toEqual([]);
    expect(names("beat")).toEqual(["#/entry"]);
    expect(names("measure")).toEqual(["#/entry", "#/close"]);
    expect(names("arc")).toEqual(names("theme"));
    expect(names("arc").length).toBe(3);
    expect(grainSlots("measure", text)[0]!.first).toBe("Entry · Seed words open the page.");
  });

  test("the door's read holds every part the page names, in the same order, and the arc names the door's stack whole", () => {
    for (const rank of APERTURE_RANKS) {
      const door = memeGradient({ text, canonicalHash: "sha256-test" }, { aperture: rank }).slots.map((slot) => slot.slot);
      const page = names(rank);
      expect(door.filter((slot) => page.includes(slot)), rank).toEqual(page);
      if (rank === "arc" || rank === "theme") expect(page, rank).toEqual(door);
    }
  });
});

describe.skipIf(wikiSkip)(`the dial on a page${skipNote}`, () => {
  let e: TW5Engine;
  const page = (title: string, story = "$:/StoryList"): string => {
    e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$let tv-story-list="${story}"><$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler></$let>` });
    return e.wiki.renderTiddler("text/html", "$:/temp/test/draws");
  };
  const lens = (rank: string | null, state = STATE): void => {
    if (rank === null) (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler(state); else e.setTiddler({ title: state, text: rank });
  };
  const at = (title: string, rank: string | null): string => { lens(rank); try { return page(title); } finally { lens(null); } };
  const seat = (role: string): void => { for (const record of deserializeCarrier(frameCarrier({ head: { uri: ROOT, namespace: "⊙" }, body: body(role) }), { title: ROOT }).records) e.setTiddler(record as Record<string, string>); };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const dial = (html: string): { off: boolean; at: string | null; stops: string[] } => {
    const from = html.search(/<span[^>]*class="lar-dial[ "]/), last = html.indexOf('data-lar-grain="theme"', html.indexOf("<button", from));
    const group = html.slice(from, html.indexOf("</button>", last));
    return { off: group.includes("lar-dial-off"), at: group.match(/<button[^>]*class="[^"]*lar-dial-at[^"]*"[^>]*data-lar-grain="([a-z]+)"/)?.[1] ?? group.match(/<button[^>]*data-lar-grain="([a-z]+)"[^>]*class="[^"]*lar-dial-at/)?.[1] ?? null, stops: [...group.matchAll(/<button[^>]*data-lar-grain="([a-z]+)"/g)].map((hit) => hit[1]!) };
  };

  beforeAll(async () => {
    e = await bootTestWiki();
    seat("a page for the dial");
    e.setTiddler({ title: PLAIN, text: "! A heading\n\nThe second note's ''first'' block.\n\nIts second block.", tags: "garden" });
    e.setTiddler({ title: RECORD, text: "3", caption: "How deep the beds run" });
    e.setTiddler({ title: "Room 4", text: "The kettle rests on the stove.", tags: "garden", modified: "20261227170806957", modifier: "gecko" });
    e.setTiddler({ title: "$:/garden/sheet", text: ".a { color: red; }\n\n.b { color: blue; }", tags: "garden" });
  });

  test("`lar.has` answers the slots a grain names, and a slot's first line", () => {
    const ask = (filter: string): string[] => e.wiki.filterTiddlers(filter) as string[];
    expect(ask(`[[${ROOT}]lar.has[measure]]`)).toEqual(["#/entry", "#/close"]);
    expect(ask(`[[${ROOT}]lar.has[beat]]`)).toEqual(["#/entry"]);
    expect(ask(`[[${ROOT}]lar.has[pulse]]`)).toEqual([]);
    expect(ask(`[[${ROOT}]lar.has:first[#/close]]`)).toEqual(["Closing words."]);
    expect(ask(`[[${PLAIN}]lar.has[measure]]`)).toEqual([]);
    expect(() => ask(`[[${ROOT}]lar.has[whole]]`)).toThrow(/no such grain/);
  });

  test("with no lens named a window rests at arc: the page whole, with its bands", () => {
    const html = page(ROOT);
    expect(html).toContain("lar-band-head");
    expect(plain(html)).toContain("Closing words.");
    expect(dial(html)).toEqual({ off: false, at: "arc", stops: ["pulse", "beat", "measure", "arc", "theme"] });
  });

  test("pulse draws the name and the trail alone", () => {
    const html = at(ROOT, "pulse");
    expect(html).toContain(`class="lar-trail`);
    expect(plain(html)).not.toContain("Seed words");
    expect(html).not.toContain("lar-band");
    expect(html).not.toContain("tc-tag-label");
    expect(dial(html).at).toBe("pulse");
    expect(page("Room 4")).toContain("tc-subtitle");
    const room = at("Room 4", "pulse");
    expect(room).not.toContain("tc-subtitle");
    expect(plain(room)).not.toContain("kettle");
  });

  test("beat draws the card: what the page says of itself, else the first block of its first section", () => {
    const said = at(ROOT, "beat");
    expect(said).toMatch(/<p class="lar-beat-said">a page for the dial<\/p>/);
    expect(plain(said)).not.toContain("Seed words");
    expect(said).not.toContain("lar-band");
    seat("");
    const first = at(ROOT, "beat");
    expect(plain(first)).toContain("Seed words open the page.");
    expect(plain(first)).not.toContain("A second paragraph.");
    expect(plain(first)).not.toContain("Closing words.");
    seat("a page for the dial");
  });

  test("beat on a page with no sections draws the first block of its own words, past a heading; a `$:/` page's block draws plain", () => {
    const html = at(PLAIN, "beat");
    expect(html).toMatch(/The second note's <strong>first<\/strong> block\./);
    expect(plain(html)).not.toContain("Its second block.");
    const sheet = at("$:/garden/sheet", "beat");
    expect(sheet).toMatch(/<p class="lar-beat-plain">\.a \{ color: red; \}<\/p>/);
  });

  test("measure draws the outline: each top-level section's mark and first line, a press away", () => {
    const html = at(ROOT, "measure");
    const lines = [...html.matchAll(/<div class="lar-measure-line">([\s\S]*?)<\/div>/g)].map((hit) => plain(hit[1]!));
    expect(lines).toEqual(["⟪#/entry⟫ Entry · Seed words open the page.", "⟪#/close⟫ Closing words."]);
    expect(html).toContain(`href="#${encodeURIComponent(`${ROOT}#/entry`)}"`);
    expect(html).not.toContain("lar-band");
    expect(plain(at(PLAIN, "measure"))).toContain("first block.");
  });

  test("theme draws the page whole, then its country", () => {
    const html = at(ROOT, "theme");
    expect(html).toContain("lar-band-head");
    expect(html).toContain("lar-grain-country");
    expect(html.indexOf("lar-band-foot")).toBeLessThan(html.indexOf("lar-grain-country"));
    expect(page(ROOT)).not.toContain("lar-grain-country");
  });

  test("a window holds its own lens, a face holds the default, and a word outside the dial reads as arc", () => {
    lens("pulse", "$:/temp/lares/aperture/$:/other/story");
    expect(dial(page(ROOT)).at).toBe("arc");
    expect(dial(page(ROOT, "$:/other/story")).at).toBe("pulse");
    e.setTiddler({ title: "$:/config/lares/aperture", text: "measure" });
    expect(dial(page(ROOT)).at).toBe("measure");
    expect(dial(page(ROOT, "$:/other/story")).at).toBe("pulse");
    lens(null, "$:/temp/lares/aperture/$:/other/story");
    e.setTiddler({ title: "$:/config/lares/aperture", text: "whole" });
    expect(dial(page(ROOT)).at).toBe("arc");
    (e.wiki as unknown as { deleteTiddler(title: string): void }).deleteTiddler("$:/config/lares/aperture");
  });

  test("measure draws each line as words: emphasis, code and a fence's language render, and nothing in a quoted line runs", () => {
    const OTHER = "lar:///ha.ka.ba/garden/notes/marked";
    const marked = ["```toml meta", `title = "${OTHER}"`, 'type = "text/memetic-wikitext+tiddlywiki"', "```", "",
      "<<~ ahu slot=`#/head`>>", "", "!! Ahu", "", "//ahu// — a ''heap'' with `#/name` inside.", "", "<<~/ahu>>", "",
      "<<~ ahu slot=`#/schema`>>", "", "!! Schema", "", "```toml", "x = 1", "```", "", "<<~/ahu>>", "",
      "<<~ ahu slot=`#/calls`>>", "", "See {{leak-source}} and <$text text=\"LEAK-TWO\"/> here.", "", "<<~/ahu>>"].join("\n");
    for (const record of deserializeCarrier(frameCarrier({ head: { uri: OTHER, namespace: "⊙" }, body: marked }), { title: OTHER }).records) e.setTiddler(record as Record<string, string>);
    e.setTiddler({ title: "leak-source", text: "LEAK-ONE" });
    const html = at(OTHER, "measure");
    const lines = [...html.matchAll(/<span class="lar-measure-first">([\s\S]*?)<\/span><\/div>/g)].map((hit) => hit[1]!);
    expect(lines.length).toBe(3);
    expect(lines[0]).toMatch(/Ahu · <em>ahu<\/em> — a <strong>heap<\/strong> with <code>#\/name<\/code> inside\./);
    expect(lines[1]).toMatch(/^Schema · <code>toml<\/code>$/);
    expect(lines[2]).toContain("{{leak-source}}");
    expect(html).not.toContain("LEAK-ONE");
    expect(lines[2]).not.toMatch(/See .*LEAK-TWO here/);
    expect(html).not.toContain("```");
  });

  test("a record knows a card and the whole: its value at beat, its table from measure up, and no dial", () => {
    const rest = page(RECORD), pulse = at(RECORD, "pulse"), beat = at(RECORD, "beat");
    expect(rest).toContain("lar-record");
    expect(rest).not.toContain(`class="lar-dial"`);
    expect(plain(at(RECORD, "measure"))).toBe(plain(rest));
    expect(plain(at(RECORD, "theme"))).toBe(plain(rest));
    expect(pulse).not.toContain("lar-record");
    expect(pulse).toContain("lar-at-pulse");
    expect(beat).toContain("lar-at-beat");
    expect(beat).not.toContain(`class="tc-view-field-table`);
    expect(beat).toMatch(/<code class="lar-beat-value">3<\/code>/);
    expect(beat).toMatch(/<span class="lar-beat-said">How deep the beds run<\/span>/);
    expect(beat).not.toContain(`class="lar-dial"`);
  });

  test("a tool's card says one line and offers its press; from measure up the tool draws its own body", () => {
    e.setTiddler({ title: "lar:///ha.ka.ba/garden/tools/almanac", "lar-kind": "tool", description: "When to sow, by the moon", text: "<$button>sow</$button> the almanac's own body" });
    const TOOL = "lar:///ha.ka.ba/garden/tools/almanac";
    const beat = at(TOOL, "beat");
    expect(beat).toMatch(/<span class="lar-beat-said">When to sow, by the moon<\/span>/);
    expect(beat).toMatch(/<button[^>]*class="[^"]*lar-beat-press[^"]*"[^>]*>open<\/button>/);
    expect(plain(beat)).not.toContain("almanac's own body");
    expect(beat).not.toContain(`class="lar-dial"`);
    expect(plain(at(TOOL, "measure"))).toContain("almanac's own body");
    expect(plain(page(TOOL))).toContain("almanac's own body");
  });
});
