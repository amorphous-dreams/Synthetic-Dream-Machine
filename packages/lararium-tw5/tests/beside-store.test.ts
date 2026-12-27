/**
 * A WIKI BESIDE THE FACE READS ITS OWN TITLES. The page's one engine belongs to the worn face's wiki; a wiki pinned beside it holds
 * its records in a store of its own, under their local titles, and reads the face's shadows beneath (view templates, macros,
 * plugin templates). These tests read where a link, a transclusion, a filter and a `$:/` read resolve, and what crosses between
 * the two stores.
 */
import { describe, expect, test } from "vitest";
import { makeBesideStore } from "../src/beside-store.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const BODY = `link: [[Room 5]] | transclusion: <span class="probe-transclude">{{Room 5}}</span> | filter: <span class="probe-filter"><$list filter="[tag[npc]]"><<currentTiddler>>;</$list></span> | system: <span class="probe-system">{{$:/SiteSubtitle}}</span>`;
const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

async function twoWikis() {
  const engine = await bootTestWiki({ tiddlers: [
    { title: "Room 5", text: "FACE room five" },
    { title: "Face Npc", text: "a face npc", tags: "npc" },
    { title: "$:/SiteSubtitle", text: "FACE subtitle" },
  ] });
  const tw = engine.$tw as any;
  const beside = makeBesideStore(tw);
  const camp = beside.wiki as any;
  for (const fields of [
    { title: "Room 4", text: BODY }, { title: "Room 5", text: "CAMP room five" },
    { title: "Goblin", text: "a camp npc", tags: "npc" }, { title: "$:/SiteSubtitle", text: "CAMP subtitle" },
  ]) camp.addTiddler(new tw.Tiddler(fields));
  return { engine, tw, beside, camp };
}

describe.skipIf(wikiSkip)(`a wiki beside the face holds a store of its own${skipNote}`, () => {
  test("a link, a transclusion, a filter and a $:/ read all resolve in the wiki beside", async () => {
    const { tw, camp } = await twoWikis();
    const html = camp.renderTiddler("text/html", "Room 4");
    expect(html).toContain(`<span class="probe-transclude">CAMP room five</span>`);
    expect(html).toContain(`<span class="probe-filter">Goblin;</span>`);
    expect(html).toContain(`<span class="probe-system">CAMP subtitle</span>`);
    expect(html).toMatch(/class="tc-tiddlylink tc-tiddlylink-resolves"[^>]*href="#Room%205"/);
    // The face reads its own, as before.
    expect(tw.wiki.filterTiddlers("[tag[npc]]")).toEqual(["Face Npc"]);
    expect(tw.wiki.getTiddlerText("Room 5")).toBe("FACE room five");
    expect(tw.wiki.tiddlerExists("Room 4")).toBe(false);
  });

  test("the face's shadows stand beneath, and none of them counts as the wiki's own record", async () => {
    const { tw, camp } = await twoWikis();
    expect(camp.isShadowTiddler("$:/core/ui/ViewTemplate")).toBe(true);
    expect(camp.tiddlerExists("$:/core/ui/ViewTemplate")).toBe(false);
    expect(camp.getTiddler("$:/core/ui/ViewTemplate")).toBe(tw.wiki.getTiddler("$:/core/ui/ViewTemplate"));
    // The house leads the core's frame with a tiddler of its own plugin, so the frame's source reads as the face answers it;
    // a core shadow no house tiddler leads still names the core.
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate")).toBe(tw.wiki.getShadowSource("$:/core/ui/ViewTemplate"));
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate")).toBe("lar:///ha.ka.ba/lararium/plugins/lares/lararium");
    expect(camp.getShadowSource("$:/core/ui/ViewTemplate/body")).toBe("$:/core");
    expect(camp.filterTiddlers("[all[shadows]prefix[$:/core/ui/ViewTemplate/]]").length).toBeGreaterThan(3);
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[$:/tags/ViewTemplate]]").length).toBeGreaterThan(3);
    expect(camp.allTitles().sort()).toEqual(["$:/SiteSubtitle", "Goblin", "Room 4", "Room 5"]);
    // A title the face holds as an ordinary page stays the face's alone.
    expect(camp.getTiddler("Face Npc")).toBeUndefined();
    // The vendored TW5 core's view template paints the wiki's own page: title, body and tags, from the face's shadows.
    const framed = camp.renderText("text/html", "text/vnd.tiddlywiki", `<$tiddler tiddler="Goblin"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler>`);
    expect(framed).toContain("a camp npc");
    expect(framed).toContain("tc-title");
    expect(framed).toContain("npc");
  });

  test("a record of the wiki's own stands over the face's shadow of that title", async () => {
    const { tw, camp } = await twoWikis();
    const shadow = "$:/language/DefaultNewTiddlerTitle";
    expect(camp.getTiddlerText(shadow)).toBe(tw.wiki.getTiddlerText(shadow));
    camp.addTiddler(new tw.Tiddler({ title: shadow, text: "New Camp Page" }));
    expect(camp.getTiddlerText(shadow)).toBe("New Camp Page");
    expect(tw.wiki.getTiddlerText(shadow)).not.toBe("New Camp Page");
    camp.deleteTiddler(shadow);
    expect(camp.getTiddlerText(shadow)).toBe(tw.wiki.getTiddlerText(shadow));
  });

  test("a shadow that lands, changes or leaves in the face tells the wiki beside", async () => {
    const { engine, camp, beside } = await twoWikis();
    const heard: Array<Record<string, unknown>> = [];
    camp.addEventListener("change", (changes: Record<string, unknown>) => heard.push(changes));
    engine.setShadowTiddlers("$:/temp/witness/late", [{ title: "$:/config/Witness/Late", text: "late", tags: "late-tag" }]);
    await tick();
    expect(camp.getTiddlerText("$:/config/Witness/Late")).toBe("late");
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[late-tag]]")).toEqual(["$:/config/Witness/Late"]);
    expect(heard.some((changes) => "$:/config/Witness/Late" in changes)).toBe(true);
    engine.setShadowTiddlers("$:/temp/witness/late", []);
    await tick();
    expect(camp.getTiddler("$:/config/Witness/Late")).toBeUndefined();
    expect(camp.filterTiddlers("[all[shadows+tiddlers]tag[late-tag]]")).toEqual([]);
    // Once the store closes, the face tells it nothing more.
    heard.length = 0;
    beside.close();
    engine.setShadowTiddlers("$:/temp/witness/late", [{ title: "$:/config/Witness/Late", text: "again" }]);
    await tick();
    expect(heard).toEqual([]);
  });
});
