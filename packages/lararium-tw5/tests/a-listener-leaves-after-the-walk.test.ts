/**
 * A LISTENER LEAVES A CHANGE EVENT AFTER THE WALK. TiddlyWiki's `dispatchEvent` walks its live listener list by index, so a listener that
 * leaves inside the walk hides the change from a later one. Each owner that may stop from inside a change event leaves through
 * `leaveTheWalk`: it stands on the list until the walk ends, and the one call it may still hear does nothing.
 */
import { afterEach, describe, expect, test } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { leaveTheWalk } from "../src/leave-the-walk.js";
import { openLent } from "../src/modules/open-lent-wiki.js";
import { WatchBook, type WatchWiki } from "../src/modules/watch.js";
import { seatStockPage } from "../src/page-stand.js";
import { standRefusedWords } from "../src/refused-words.js";
import { pinTitle, standWikisBeside } from "../src/wikis-beside.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

/** One turn of the loop: every microtask and every change event TiddlyWiki queued has run. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
type Listener = (changes: Record<string, unknown>) => void;
const listeners = (wiki: any): Listener[] => wiki.eventListeners?.change ?? [];
/** The change listeners `run` added to `wiki`, in the order they joined. */
const added = <T>(wiki: any, run: () => T): { made: T; joined: Listener[] } => {
  const before = new Set(listeners(wiki));
  const made = run();
  return { made, joined: listeners(wiki).filter((listener) => !before.has(listener)) };
};
let pokes = 0;
/** Run `stop` from inside a change event of `wiki`: each of `mine` stands until the walk ends, and leaves after. */
async function leaves(wiki: any, tw: any, mine: readonly Listener[], stop: () => void): Promise<void> {
  let within: boolean[] | undefined;
  const closer = (): void => {
    if (within) return;
    stop();
    within = mine.map((listener) => listeners(wiki).includes(listener));
  };
  wiki.addEventListener("change", closer);
  wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/test/poke", text: String(++pokes) }));
  await turn();
  wiki.removeEventListener("change", closer);
  expect(within, "each listener stands until the walk ends").toEqual(mine.map(() => true));
  expect(mine.map((listener) => listeners(wiki).includes(listener)), "and leaves after it").toEqual(mine.map(() => false));
}
const find = (widget: any, hit: (widget: any) => boolean): any => hit(widget) ? widget : (widget.children ?? []).map((child: any) => find(child, hit)).find(Boolean);
const port = (word: string) => ({ portId: `port-${word}`, wikiUri: word, actor: "me", width: "full" as const,
  transport: { send: () => {}, onMessage: () => () => {} } as never });

describe.skipIf(!!wikiSkip)(`a listener that leaves a change event${skipNote}`, () => {
  const stops: Array<() => void> = [];
  afterEach(() => { for (const stop of stops.splice(0)) stop(); });
  const boot = async (): Promise<any> => (await bootTestWiki()).$tw as any;

  for (const [name, leave, heard] of [
    ["by the core's own remove, the next listener never hears", (wiki: any, listener: Listener) => wiki.removeEventListener("change", listener), []],
    ["by leaveTheWalk, the next listener hears", leaveTheWalk, ["second", "third"]],
  ] as const) {
    test(`a first listener that leaves inside the event: ${name}`, async () => {
      const tw = await boot(), said: string[] = [];
      const first: Listener = () => { leave(tw.wiki, first); };
      tw.wiki.addEventListener("change", first);
      tw.wiki.addEventListener("change", () => { said.push("second"); });
      tw.wiki.addEventListener("change", () => { said.push("third"); });
      tw.wiki.addTiddler(new tw.Tiddler({ title: "Poke" }));
      await turn();
      expect(said).toEqual(heard.length === 0 ? ["third"] : heard);
    });
  }

  test("the lent wiki's opener, as its wiki stands", async () => {
    const tw = await boot(), opened: string[] = [], heard: string[] = [];
    const { joined } = added(tw.wiki, () => openLent(tw, { bag: "lar:///t/camp", nexus: "n" }, (word) => { opened.push(word); }));
    tw.wiki.addEventListener("change", (changes: Record<string, unknown>) => { if ("$:/temp/lares/switcher" in changes) heard.push("switcher"); });
    tw.wiki.addTiddler(new tw.Tiddler({ title: "$:/temp/lares/switcher", list: "camp-shore" }));
    await turn();
    expect(opened).toEqual(["camp-shore"]);
    expect(heard, "the next listener hears the change the opener left on").toEqual(["switcher"]);
    expect(listeners(tw.wiki).includes(joined[0]!), "and the opener left").toBe(false);
  });

  test("the refused-words keeper", async () => {
    const tw = await boot();
    const { made: keeper, joined } = added(tw.wiki, () => standRefusedWords(tw));
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Diary", text: "typed" }));
    keeper.keep({ title: "Diary", reason: "save-refused" });
    await turn();
    await leaves(tw.wiki, tw, joined, () => keeper.stop());
    const before = tw.wiki.allTitles().length;
    tw.wiki.deleteTiddler("Diary");
    joined[0]!({ Diary: { deleted: true } });
    expect(tw.wiki.allTitles().length, "a late call takes no alert away").toBe(before - 1);
  });

  test("the page's dirty state", async () => {
    const tw = await boot();
    let painted = 0;
    const held = tw.saverHandler;
    tw.saverHandler = { isDirty: () => false, updateDirtyStatus: () => { painted++; } };
    const { made: page, joined } = added(tw.wiki, () => seatStockPage({ tw, here: "daemon", unkept: () => [], onRefused: () => () => {}, onRested: () => () => {}, call: async () => ({ status: "answered", answer: {} }) }));
    stops.push(() => { tw.saverHandler = held; });
    await turn();
    // The keeper's listener joins first and the page's own last; the draft words between them belong to another hand.
    await leaves(tw.wiki, tw, [joined[0]!, joined.at(-1)!], () => page.close());
    const before = painted;
    joined.at(-1)!({});
    await turn();
    expect(painted).toBe(before);
  });

  test("the watch book", async () => {
    const tw = await boot();
    const { made: book, joined } = added(tw.wiki, () => new WatchBook(tw.wiki as unknown as WatchWiki));
    book.bind({ id: "w", filter: "[prefix[Poke]]", recipe: "r", face: "me", view: tw.wiki, visible: () => true });
    await turn();
    await leaves(tw.wiki, tw, joined, () => book.close());
    const before = book.runs;
    joined[0]!({ Poke: { modified: true } });
    expect([book.runs, book.ids()]).toEqual([before, []]);
  });

  test("the port's adaptor", async () => {
    const tw = await boot(), sent: unknown[] = [];
    const { made: adaptor, joined } = added(tw.wiki, () => makeGlassPortAdaptor({ wiki: tw.wiki, Tiddler: tw.Tiddler, ...port("wiki"), transport: { send: (message: unknown) => { sent.push(message); }, onMessage: () => () => {} } as never }));
    await leaves(tw.wiki, tw, [joined[0]!], () => adaptor.close());
    const before = sent.length;
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Late", text: "typed" }));
    joined[0]!({ Late: { modified: true } });
    expect(sent.length).toBe(before);
  });

  test("the wikis beside, as the page closes them all", async () => {
    const tw = await boot();
    const { made: wikis, joined } = added(tw.wiki, () => standWikisBeside(tw, { here: "daemon", port }));
    // The skin switch, the pin, the far writes' own (another hand's), then the wait board.
    const mine = [joined[0]!, joined[1]!, joined.at(-1)!];
    await leaves(tw.wiki, tw, mine, () => wikis.close());
    tw.wiki.addTiddler(new tw.Tiddler({ title: pinTitle("camp"), text: "yes" }));
    for (const listener of mine) listener({ [pinTitle("camp")]: { modified: true } });
    expect(wikis.list()).toEqual([]);
  });

  test("a wiki beside, as an unpin lets it go", async () => {
    const tw = await boot(), moved: string[] = [];
    const wikis = standWikisBeside(tw, { here: "daemon", port, moved: (_wiki, why) => { moved.push(why); } });
    stops.push(() => wikis.close());
    const camp = wikis.pin("camp")!;
    await turn();
    const own = listeners(camp.wiki).at(-1)!;
    await leaves(camp.wiki, tw, [own], () => { wikis.unpin("camp"); });
    const before = moved.length;
    own({ Room: { normal: true } });
    expect(moved.length, "a late call tells of no change").toBe(before);
  });

  /** A wiki beside drawn by its widget, and one `<$edit-lar-text>` over a draft. */
  const drawn = async (tw: any, text: string) => {
    const root = tw.wiki.makeWidget(tw.wiki.parseText("text/vnd.tiddlywiki", text), { document: tw.fakeDocument });
    root.render(tw.fakeDocument.createElement("div"), null);
    await turn();
    return root;
  };

  test("the wiki widget", async () => {
    const tw = await boot();
    const wikis = standWikisBeside(tw, { here: "daemon", port });
    stops.push(() => wikis.close());
    wikis.pin("camp");
    await turn();
    const widget = find(await drawn(tw, `<$lar-wiki address="lar://camp/"/>`), (one) => one.hearing !== undefined);
    const { wiki, listener } = widget.hearing;
    await leaves(wiki, tw, [listener], () => widget.unhear());
    let refreshed = 0;
    widget.refreshChildren = () => { refreshed++; return false; };
    listener({ Room: { normal: true } });
    expect(refreshed).toBe(0);
  });

  test("the edit box", async () => {
    const tw = await boot();
    tw.wiki.addTiddler(new tw.Tiddler({ title: "Draft of 'lar:///t/a'", "draft.of": "lar:///t/a", "draft.title": "lar:///t/a", text: "words" }));
    const widget = find(await drawn(tw, `<$edit-lar-text tiddler="Draft of 'lar:///t/a'"/>`), (one) => one.hearing !== undefined);
    const { wiki, listener } = widget.hearing;
    await leaves(wiki, tw, [listener], () => widget.onDestroy());
    tw.wiki.addTiddler(new tw.Tiddler(tw.wiki.getTiddler("Draft of 'lar:///t/a'"), { "draft.title": "lar:///t/b" }));
    const under = widget.callsUnder;
    listener({ "Draft of 'lar:///t/a'": { modified: true } });
    expect(widget.callsUnder).toBe(under);
  });
});
