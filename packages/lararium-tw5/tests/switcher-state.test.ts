/**
 * switcher-state — the daemon UX widget's IN path.
 *
 * Main pushes the live activation state; the `switcher-state` worker verb writes the
 * LOCAL, volatile $:/temp/lares/switcher tiddler that the projected switcher renders
 * from. This asserts the reactor maps the pushed args onto the tiddler fields the
 * widget reads (`list` = active, plus held/surface/recipeSlug/recipe), and that the
 * state title stays under the $:/temp/ prefix (the confirmed non-sync boundary).
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/daemon-ui-tiddlers#/switcher-state
 */

import { describe, test, expect } from "vitest";
import type { TW5Engine } from "../src/tw5-vm.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { DAEMON_UI_TIDDLERS, makeSwitcherStateReactor, SWITCHER_STATE_TITLE } from "../src/daemon-ui-tiddlers.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

/** A minimal TW5Engine stand-in — the reactor only calls setTiddler. */
function fakeEngine(): { tw5: TW5Engine; written: Array<Record<string, unknown>> } {
  const written: Array<Record<string, unknown>> = [];
  const tw5 = { setTiddler: (fields: Record<string, unknown>) => { written.push(fields); } } as unknown as TW5Engine;
  return { tw5, written };
}

const CTX = {} as VerbContext;   // the reactor ignores context — it closes over the engine

describe("switcher-state reactor", () => {
  test("writes the LOCAL volatile state tiddler under $:/temp/", () => {
    expect(SWITCHER_STATE_TITLE).toBe("$:/temp/lares/switcher");
    expect(SWITCHER_STATE_TITLE.startsWith("$:/temp/")).toBe(true);   // never syncs
  });

  test("maps pushed args onto the fields the widget renders", async () => {
    const { tw5, written } = fakeEngine();
    const reactor = makeSwitcherStateReactor(tw5);

    const result = await reactor(
      { wikis: "notes daemon lab garden", active: "notes daemon lab", held: "notes", surface: "lab", recipeSlug: "notes", recipe: "lar:///ha.ka.ba/bags/notes lar:///ha.ka.ba/bags/shared" },
      CTX,
    );

    expect(result).toEqual({ seeded: true, title: SWITCHER_STATE_TITLE });
    expect(written).toHaveLength(1);
    const t = written[0]!;
    expect(t["title"]).toBe(SWITCHER_STATE_TITLE);
    expect(t["list"]).toBe("notes daemon lab garden");
    expect(t["awake"]).toBe("notes daemon lab");     // the switcher iterates [list[…]]
    expect(t["held"]).toBe("notes");
    expect(t["surface"]).toBe("lab");
    expect(t["recipeSlug"]).toBe("notes");
    expect(t["recipe"]).toBe("lar:///ha.ka.ba/bags/notes lar:///ha.ka.ba/bags/shared");
    expect(typeof t["ts"]).toBe("string");
  });

  test("RED: each wiki the face signs in brings its id under its slug, and a wiki it signs nowhere in brings none", async () => {
    const { tw5, written } = fakeEngine();
    await makeSwitcherStateReactor(tw5)({ wikis: "daemon notes herm", userIds: { daemon: "0123456789ab", notes: "ba9876543210", herm: "" } }, CTX);
    expect(Object.fromEntries(Object.entries(written[0]!).filter(([field]) => field.startsWith("user-id-")))).toEqual({ "user-id-daemon": "0123456789ab", "user-id-notes": "ba9876543210" });
  });

  test("missing args degrade to empty strings, never undefined", async () => {
    const { tw5, written } = fakeEngine();
    const reactor = makeSwitcherStateReactor(tw5);
    await reactor({}, CTX);
    const t = written[0]!;
    expect(t["list"]).toBe("");
    expect(t["held"]).toBe("");
    expect(t["surface"]).toBe("");
    expect(t["recipe"]).toBe("");
  });
});

describe.skipIf(wikiSkip)(`the switcher as a person sees it${skipNote}`, () => {
  test("RED: a wiki another face handed over shows its word, and its button still names the slug it runs under", async () => {
    const e = await bootTestWiki(), body = DAEMON_UI_TIDDLERS.find((t) => (t["text"] ?? "").includes("lares-switcher-entry"))!;
    e.setTiddler(body as Record<string, string>);
    await makeSwitcherStateReactor(e)({ wikis: "notes notes-0123456789", names: { "notes-0123456789": "steward-notes" }, recipeSlug: "notes-0123456789" }, CTX);
    const html = e.wiki.renderTiddler("text/html", body["title"]!);
    const shown = [...html.matchAll(/data-lares-wiki="([^"]*)"[^>]*>([^<]*)</g)].map((hit) => [hit[1], hit[2]!.trim()]);
    expect(shown).toEqual([["notes", "notes"], ["notes-0123456789", "steward-notes"]]);
    expect(html).toMatch(/Recipe —\s*steward-notes/);
    await makeSwitcherStateReactor(e)({ wikis: "notes" }, CTX);
    expect(e.wiki.renderTiddler("text/html", body["title"]!), "with no wiki on the surface the heading says none").toContain("(none)");
  });
});

describe.skipIf(wikiSkip)(`a wiki I made reads by my word${skipNote}`, () => {
  const HOME = "id-homehomehomehomehomehomeho", NOTES = "id-notesnotesnotesnotesnotesn";
  test("RED: a wiki and a realm's home each show what my own book calls them, and a word one wears offers no button", async () => {
    const e = await bootTestWiki(), body = DAEMON_UI_TIDDLERS.find((t) => (t["text"] ?? "").includes("lares-switcher-entry"))!;
    e.setTiddler(body as Record<string, string>);
    e.setTiddler({ title: `$:/lares/names/${HOME}`, names: "realm", caption: "Garden" });
    e.setTiddler({ title: `$:/lares/names/${NOTES}`, names: "wiki", caption: "notes" });
    await makeSwitcherStateReactor(e)({ wikis: `herm ${HOME} ${NOTES}`, recipeSlug: HOME }, CTX);
    const typed = "$:/temp/lares/state/new-realm", draw = (word: string) => { e.setTiddler({ title: typed, slug: word }); return e.wiki.renderTiddler("text/html", body["title"]!); };
    const html = draw("seeds");
    expect([...html.matchAll(/data-lares-wiki="([^"]*)"[^>]*>([^<]*)</g)].map((hit) => hit[2]!.trim())).toEqual(["herm", "notes", "Garden"]);
    expect(html).toMatch(/Recipe —\s*Garden/);
    expect(html, "CONTROL: a free word offers its buttons").toContain("data-lares-new-wiki");
for (const word of ["garden", "notes", "herm"]) { const taken = draw(word); expect(taken, word).not.toContain("data-lares-new-wiki"); expect(taken, word).toContain("stands already"); }
  });
  test("the Wikis tab shows my word for a wiki held beside", async () => {
    const e = await bootTestWiki(), tab = "lar:///ha.ka.ba/lararium/tw5/ui/wiki-switcher";
    e.setTiddler({ title: `$:/lares/names/${NOTES}`, names: "wiki", caption: "my notes" });
    e.setTiddler({ title: "$:/temp/lares/wikis-offered", list: `${NOTES} herm` });
    const html = e.wiki.renderTiddler("text/html", tab);
    expect(html).toContain("my notes"); expect(html).toContain(">herm<");
  });
});

describe.skipIf(!!wikiSkip)(`the page makes a wiki in the realm its person presses${skipNote}`, () => {
  interface Drawn { readonly children?: readonly Drawn[]; readonly parseTreeNode?: { readonly type?: string }; getAttribute?(name: string): string | undefined; invokeActions?(by: unknown, event: unknown): boolean }
  const walk = (one: Drawn): Drawn[] => [one, ...(one.children ?? []).flatMap(walk)];

  const WORK = "id-work", PLAY = "id-play", NOTES = "id-notes", LOOSE = "id-loose", book = (id: string, names: string, caption: string, realm?: string) => ({ title: `$:/lares/names/${id}`, names, caption, ...(realm ? { tags: `$:/lares/names/${realm}` } : {}) });
  const stood = async () => {
    const e = await bootTestWiki(), tw = e.$tw as unknown as { fakeDocument: { createElement(tag: string): unknown } }, verb = "lar:///lararium.local.vm/verb/init-wiki";
    const wiki = e.wiki as unknown as { makeTranscludeWidget(title: string, options: object): Drawn & { render(parent: unknown, next: null): void } };
    for (const tiddler of DAEMON_UI_TIDDLERS) e.setTiddler(tiddler as never);
    const surface = DAEMON_UI_TIDDLERS.find((one) => String((one as unknown as { text?: unknown }).text).includes("lares-wiki-new-btn"))! as unknown as { title: string };
    for (const page of [book(WORK, "realm", "work"), book(PLAY, "realm", "play"), book(NOTES, "wiki", "notes", WORK), book(LOOSE, "wiki", "loose")]) e.setTiddler(page as never);
    await makeSwitcherStateReactor(e)({ wikis: `herm ${WORK} ${PLAY} ${NOTES} ${LOOSE}` }, CTX);
    const drawn = () => { const one = wiki.makeTranscludeWidget(surface.title, { document: tw.fakeDocument, parseAsInline: false }); one.render(tw.fakeDocument.createElement("div"), null); return walk(one); };
    const offers = () => drawn().filter((one) => one.parseTreeNode?.type === "button" && one.getAttribute?.("data-lares-new-wiki") !== undefined);
    const calls = (one: Drawn): Drawn[] => walk(one).filter((at) => at.parseTreeNode?.type === "action-call"), pressed = (button: Drawn): unknown[] => calls(button).map((at) => ["$word", "title", "create"].map((name) => at.getAttribute!(name)).join(" ")).concat(e.wiki.getTiddler(verb) === undefined ? [] : ["a second road"]);
    return { e, offers, pressed, html: () => e.wiki.renderTiddler("text/html", surface.title), types: (word: string, realm = "") => e.setTiddler({ title: `$:/temp/lares/state/new-realm${realm === "" ? "" : `/${realm}`}`, slug: word }) };
  };
  test("each realm heads its own wikis, its home first; what stands in no realm comes before them", async () => {
    const { html } = await stood(), text = html(), sections = text.split("data-lares-realm=").slice(1);
    const wikisIn = (part: string): string[] => [...part.matchAll(/data-lares-wiki="([^"]*)"/g)].map((hit) => hit[1]!);
    expect(wikisIn(text.split("data-lares-realm=")[0]!)).toEqual(["herm", LOOSE]);
    expect(sections.map((part) => [/^"([^"]*)"/.exec(part)![1], wikisIn(part)])).toEqual([[PLAY, [PLAY]], [WORK, [WORK, NOTES]]]);
    expect(sections.map((part) => /placeholder="([^"]*)"/.exec(part)![1]), "each box names the realm it makes in").toEqual(["a new wiki in play", "a new wiki in work"]);
  });
  test("a word typed under a realm makes a wiki there, and one typed at the foot founds a realm with its home", async () => {
    const { offers, pressed, types } = await stood(); expect(offers()).toEqual([]);
    types("seeds", WORK); expect(offers().map(pressed)).toEqual([[`lar:///engine.place.makes ${WORK}:lar://seeds/ true`]]);
    types("", WORK); types("garden"); expect(offers().map(pressed)).toEqual([["lar:///engine.place.makes garden:lar:/// true"]]);
  });
  test("each realm may hold a wiki of one word; the word that stands in it already offers no button there", async () => {
    const { offers, pressed, types, html } = await stood();
    types("notes", PLAY); expect(offers().map(pressed)).toEqual([[`lar:///engine.place.makes ${PLAY}:lar://notes/ true`]]);
    types("", PLAY); for (const word of ["notes", "work", "herm"]) { types(word, WORK); expect(offers(), word).toEqual([]); expect(html(), word).toContain("stands already"); }
  });
});
