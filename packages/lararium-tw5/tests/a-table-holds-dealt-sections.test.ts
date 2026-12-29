/**
 * A TABLE HOLDS DEALT SECTIONS. A plain tiddler tagged `$:/tags/lares/Table` keeps a list of section addresses, and draws each
 * one as a card through the section's own frame template. A card edits and saves home: the section's record takes the words,
 * the page it lives in reads them, and the table keeps only addresses.
 */
import { beforeAll, describe, expect, test } from "vitest";
import { frameCarrier } from "@lararium/memetic-frame";
import type { TW5Engine } from "../src/tw5-vm.js";
import { deserializeCarrier } from "../src/deserializer.js";
import { GLOBAL_IMPORT, bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const QUICK = "lar:///ha.ka.ba/garden/game/quickstart", BEAST = "lar:///ha.ka.ba/garden/game/bestiary";
const ROLLS = `${QUICK}#/rolls`, BURDENS = `${QUICK}#/burdens`, VOMES = `${BEAST}#/vomes`;
const TABLE = "lar:///ha.ka.ba/garden/game/tables/friday-night";
const page = (title: string, sections: Array<[string, string]>): string => ["```toml meta", `title = "${title}"`, 'type = "text/memetic-wikitext+tiddlywiki"', "```", "",
  ...sections.flatMap(([slot, words]) => [`<<~ ahu slot=\`#/${slot}\`>>`, "", words, "", "<<~/ahu>>", ""])].join("\n");

type Widget = { attributes?: Record<string, string>; actions?: string; domNodes?: unknown[]; children?: Widget[]; invokeActionString?: (a: string, t: unknown, e: unknown, v?: object) => void };

describe.skipIf(wikiSkip)(`a table holds dealt sections${skipNote}`, () => {
  let e: TW5Engine;
  type Wiki = { makeWidget(parser: unknown, options: object): { render(p: unknown, n: null): void } & Widget; parseTiddler(t: string): unknown; getTiddlerText(t: string): string | undefined; getTiddler(t: string): { fields: Record<string, unknown> } | undefined; deleteTiddler(t: string): void; filterTiddlers(f: string): string[] };
  const wiki = (): Wiki => e.wiki as never;
  const source = (title: string): void => e.setTiddler({ title: "$:/temp/test/draws", type: "text/vnd.tiddlywiki", text: `${GLOBAL_IMPORT}\\import [all[shadows+tiddlers]tag[$:/tags/Macro]!is[draft]]\n<$navigator story="$:/StoryList" history="$:/HistoryList"><$tiddler tiddler="${title}"><$transclude $tiddler="$:/core/ui/ViewTemplate" $mode="block"/></$tiddler></$navigator>` });
  const draw = (title: string): string => { source(title); return e.wiki.renderTiddler("text/html", "$:/temp/test/draws"); };
  const plain = (html: string): string => html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const cardsOf = (html: string): string[] => [...html.matchAll(/data-lar-card="([^"]+)"/g)].map((m) => m[1]!);
  /** The widget tree of a drawn page, and every button in it that wears `within`, each beside the card it stands in. */
  const buttons = (title: string, within: string): Array<{ card: string; widget: Widget }> => {
    source(title);
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
    const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
    root.render(fake.createElement("div"), null);
    const found: Array<{ card: string; widget: Widget }> = [];
    const walk = (w: Widget, card: string): void => {
      const a = w.attributes ?? {};
      const here = a["data-lar-card"] ?? card;
      if (String(a["class"] ?? "").split(" ").includes(within)) found.push({ card: here, widget: w });
      for (const child of w.children ?? []) walk(child, here);
    };
    walk(root, "");
    return found;
  };
  const press = (title: string, within: string, card: string): void => {
    const hit = buttons(title, within).find((b) => b.card === card);
    expect(hit, `no ${within} on ${card}`).toBeDefined();
    hit!.widget.invokeActionString!(hit!.widget.actions!, hit!.widget, {});
  };

  beforeAll(async () => {
    e = await bootTestWiki();
    for (const [title, sections] of [[QUICK, [["rolls", "Roll two dice and keep the higher."], ["burdens", "Each burden weighs one slot."]]], [BEAST, [["vomes", "Vomes drift above the salt flats."], ["slimes", "Slimes keep to the drains."]]]] as Array<[string, Array<[string, string]>]>) {
      for (const record of deserializeCarrier(frameCarrier({ head: { uri: title, namespace: "⊙" }, body: page(title, sections) }), { title }).records) e.setTiddler(record as Record<string, string>);
    }
    e.setTiddler({ title: TABLE, tags: "$:/tags/lares/Table", list: [ROLLS, VOMES, BURDENS].join(" "), text: "Friday's working table." });
  });

  test("a table draws each listed section as a card through the section's own template, with its home page linked", () => {
    const html = draw(TABLE);
    expect(cardsOf(html)).toEqual([ROLLS, VOMES, BURDENS]);
    expect(html.match(/<section class="lar-ahu /g)).toHaveLength(3);
    expect(plain(html)).toContain("Roll two dice and keep the higher.");
    expect(plain(html)).toContain("Vomes drift above the salt flats.");
    expect(plain(html)).not.toContain("Slimes keep to the drains.");
    expect(html).toContain("lar-mark-pencil");
    expect(html).toContain(`href="#${encodeURIComponent(BEAST)}"`);
    expect(plain(html)).toContain("Friday's working table.");
  });

  test("the pencil on a card, a change, and done: the section's record and its page read the new words, and the table stands unchanged", () => {
    const before = { ...wiki().getTiddler(TABLE)!.fields };
    press(TABLE, "lar-mark-pencil", BURDENS);
    const draft = wiki().filterTiddlers(`[field:draft.of[${BURDENS}]]`)[0]!;
    expect(draft).toBeDefined();
    expect(draw(TABLE)).toMatch(/<textarea[^>]*>[^<]*Each burden weighs one slot\./);
    e.setTiddler({ ...(wiki().getTiddler(draft)!.fields as Record<string, string>), title: draft, text: "Each burden weighs TWO slots." });
    press(TABLE, "lar-ahu-done", BURDENS);
    expect(wiki().getTiddler(draft)).toBeUndefined();
    expect(wiki().getTiddlerText(BURDENS)).toContain("Each burden weighs TWO slots.");
    const home = draw(QUICK);
    expect(plain(home)).toContain("Each burden weighs TWO slots.");
    expect(plain(home)).toContain("Roll two dice and keep the higher.");
    expect(home.match(/<section class="lar-ahu /g)).toHaveLength(2);
    expect(wiki().getTiddler(TABLE)!.fields).toEqual(before);
    expect(plain(draw(TABLE))).toContain("Each burden weighs TWO slots.");
    expect(wiki().filterTiddlers(`[list[$:/StoryList]]`)).not.toContain(BURDENS);
  });

  test("pulse deals the cards face down, glyph and name alone; a press turns one up", () => {
    e.setTiddler({ title: "$:/temp/lares/aperture/$:/StoryList", text: "pulse" });
    try {
      const down = draw(TABLE);
      expect(cardsOf(down)).toEqual([ROLLS, VOMES, BURDENS]);
      expect(down).not.toContain(`<section class="lar-ahu `);
      expect(plain(down)).toContain("rolls");
      expect(plain(down)).not.toContain("Roll two dice");
      press(TABLE, "lar-card-back", VOMES);
      const one = draw(TABLE);
      expect(one.match(/<section class="lar-ahu /g)).toHaveLength(1);
      expect(plain(one)).toContain("Vomes drift");
    } finally {
      for (const t of wiki().filterTiddlers("[prefix[$:/temp/lares/aperture]]")) wiki().deleteTiddler(t);
    }
  });

  test("the table's own dial turns every card down and up again", () => {
    try {
      press(TABLE, "lar-table-down", "");
      expect(draw(TABLE)).not.toContain(`<section class="lar-ahu `);
      press(TABLE, "lar-table-up", "");
      expect(draw(TABLE).match(/<section class="lar-ahu /g)).toHaveLength(3);
    } finally {
      for (const t of wiki().filterTiddlers("[prefix[$:/temp/lares/aperture]]")) wiki().deleteTiddler(t);
    }
  });

  test("a card's face belongs to its table: flipping it leaves the section's own stop, and the page's card, alone", () => {
    const stop = (): string => { e.setTiddler({ title: "$:/temp/test/asks", type: "text/vnd.tiddlywiki", text: `<$text text={{{ [[${VOMES}]lar.lens[]] }}}/>` }); return e.wiki.renderTiddler("text/plain", "$:/temp/test/asks").trim(); };
    const states = (): string[] => wiki().filterTiddlers("[prefix[$:/temp/lares/aperture-card/]]");
    try {
      press(TABLE, "lar-table-down", "");
      expect(stop()).toBe("arc");
      expect(states()).toContain(`$:/temp/lares/aperture-card/$:/StoryList/${TABLE}/${VOMES}`);
      expect(states()).not.toContain(`$:/temp/lares/aperture-card/$:/StoryList/${VOMES}`);
      press(TABLE, "lar-card-back", VOMES);
      expect(draw(TABLE).match(/<section class="lar-ahu /g)).toHaveLength(1);
      expect(states()).not.toContain(`$:/temp/lares/aperture-card/$:/StoryList/${VOMES}`);
      e.setTiddler({ title: "$:/temp/lares/aperture/$:/StoryList", text: "pulse" });
      expect(stop()).toBe("pulse");
    } finally {
      for (const t of wiki().filterTiddlers("[prefix[$:/temp/lares/aperture]]")) wiki().deleteTiddler(t);
    }
  });

  test("the core's list drag reorders the cards, and a section dropped on the table joins the list", () => {
    const list = (): string[] => wiki().filterTiddlers(`[list[${TABLE}]]`);
    const drop = (on: string, title: string): void => {
      const fake = (e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }).fakeDocument;
      source(TABLE);
      const root = wiki().makeWidget(wiki().parseTiddler("$:/temp/test/draws"), { document: fake });
      root.render(fake.createElement("div"), null);
      const found: Array<{ card: string; w: Widget & { droppableActions?: string; performActions?: (t: string, e: unknown) => void } }> = [];
      const walk = (w: Widget & { droppableActions?: string; getVariable?: (n: string) => string }, card: string): void => {
        if (w.droppableActions) found.push({ card: w.getVariable!("currentTiddler"), w: w as never });
        for (const child of w.children ?? []) walk(child as never, card);
      };
      walk(root as never, "");
      const target = found.find((f) => f.card === on);
      expect(target, `no drop place on ${on || "the table's foot"}`).toBeDefined();
      target!.w.performActions!(title, {});
    };
    const tw = e.$tw as unknown as { keyboardManager?: unknown };
    tw.keyboardManager ??= { getEventModifierKeyDescriptor: () => "normal" };
    drop(ROLLS, BURDENS);
    expect(list()).toEqual([BURDENS, ROLLS, VOMES]);
    drop("", `${BEAST}#/slimes`);
    expect(list()).toEqual([BURDENS, ROLLS, VOMES, `${BEAST}#/slimes`]);
  });

  const HANDLE = /<[a-z]+[^>]*draggable="true"[^>]*>(?:(?!<\/[a-z]+>).)*?#\/rolls/;
  const SWITCH = "$:/config/lares/table/MarkDrags";

  test("a section's mark is a handle a person can drag, while the switch reads yes, as it ships", () => {
    expect(wiki().getTiddlerText(SWITCH)).toBe("yes");
    expect(draw(QUICK)).toMatch(HANDLE);
    expect(draw(TABLE)).toMatch(HANDLE);
  });

  test("at anything else a mark draws as the bare button, on a page and on a table", () => {
    try {
      for (const word of ["no", ""]) {
        e.setTiddler({ title: SWITCH, text: word });
        for (const title of [QUICK, TABLE]) {
          const html = draw(title);
          expect(html, `${title} at "${word}"`).not.toMatch(HANDLE);
          expect(html).toMatch(/<span class="lar-mark"><a[^>]*class="[^"]*lar-mark-word[^"]*"[^>]*>#\/rolls<\/a>/);
        }
      }
    } finally {
      wiki().deleteTiddler(SWITCH);
    }
    expect(draw(QUICK)).toMatch(HANDLE);
  });
});
