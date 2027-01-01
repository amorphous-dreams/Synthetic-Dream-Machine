/**
 * THE WRITE ROAD, WHOLE: one stock TiddlyWiki that saves through its own shore into real Automerge documents (`wiki-shore-rig.ts`), with
 * TiddlyWiki's own navigator to open and save its drafts. A second hand writes from another device's store, and its document merges in.
 */
import { seatBodies } from "../src/bodies-by-cid.js";
import { draftsTakeWords } from "../src/draft-takes-words.js";
import { seatShore } from "../src/island-recipe.js";
import { BAGS, shore, turns } from "./wiki-shore-rig.js";

type Layers = Parameters<typeof shore>[0];
type Docs = Record<"canon" | "working" | "personal", Uint8Array>;
type Shore = Awaited<ReturnType<typeof shore>>;
const other = { kind: "crdt-remote", edgeIsland: "brother" } as const;

/**
 * One wiki. `like` opens it over another wiki's documents, as a second device of the same wiki stands: its own store, its own engine, its own
 * name, and nothing shared but history.
 */
export async function house(layers: Layers = {}, like?: { readonly docs: Docs; readonly name: string }, more: { seatless?: boolean; person?: string; /** Raw bytes this vessel holds, by hash. */ shelf?: ReadonlyMap<string, Uint8Array> } = {}) {
  async function stand(over: Layers, docs?: Docs) {
    const s: Shore = await shore(over, { seatless: more.seatless === true, ...(docs ? { docs } : {}), ...(like ? { instanceId: like.name } : {}) });
    seatShore(s.engine, s.adaptor);
    const $tw = s.engine.$tw as any, bodies = seatBodies(s.engine, async (cid) => more.shelf?.get(cid) ?? null), fill = draftsTakeWords($tw.wiki, $tw.Tiddler);
    // TiddlyWiki's own navigator, the widget the page template stands around the story: its messages open and save a draft.
    const root = $tw.wiki.makeWidget($tw.wiki.parseText("text/vnd.tiddlywiki", "<$navigator story='$:/StoryList' history='$:/HistoryList'/>"), { document: $tw.fakeDocument });
    root.render($tw.fakeDocument.createElement("div"), null);
    const find = (w: any): any => w.getStoryList && w.storyTitle ? w : (w.children ?? []).map(find).find(Boolean);
    const held = $tw.rootWidget; $tw.rootWidget = root;
    return { s, navigator: find(root), leave: async () => { fill(); bodies.stop(); $tw.rootWidget = held; await s.stop(); } };
  }
  let island = await stand(layers, like?.docs), clock = 0;
  const docsNow = (): Docs => ({ canon: island.s.export("canon"), working: island.s.export("working"), personal: island.s.export("personal") });
  const idle = async (): Promise<void> => { for (let round = 0; round < 3; round++) { await turns(4); await island.s.rest(); } };

  /** The page over this wiki, and what a person does on it. */
  const tw = (): any => island.s.engine.$tw, wiki = (): any => tw().wiki;
  const say = (type: string, param: string): void => { island.navigator.dispatchEvent({ type, param, tiddlerTitle: param }); };
  const stamp = () => ({ modified: `202612240000${String(++clock).padStart(5, "0")}`, modifier: more.person ?? "p" });
  const p = {
    get wiki() { return wiki(); }, get Tiddler() { return tw().Tiddler; }, get document() { return tw().fakeDocument; }, get utils() { return tw().utils; }, get adaptor() { return island.s.adaptor; }, stamp,
    /** A person's edit: the standing tiddler with some fields moved, stamped as the page stamps it. */
    type: (title: string, fields: Record<string, unknown>): void => wiki().addTiddler(new (tw().Tiddler)(wiki().getTiddler(title), fields, stamp(), { title })),
    /** The edit button: TiddlyWiki opens a draft, or shows the draft this page already holds of the title. Answers the draft's title. */
    open: (title: string): string => { say("tm-edit-tiddler", title); return wiki().findDraft(title); },
    /** Keys typed into an open draft, as the edit fields write them. */
    draftType: (draft: string, fields: Record<string, unknown>): void => wiki().addTiddler(new (tw().Tiddler)(wiki().getTiddler(draft), fields, { title: draft })),
    /** The tick button on a draft. */
    save: (draft: string): void => say("tm-save-tiddler", draft),
    text: (title: string): string | undefined => wiki().tiddlerExists(title) ? wiki().getTiddlerText(title) : undefined,
    field: (title: string, name: string): unknown => wiki().getTiddler(title)?.fields[name],
    field: (title: string, name: string): string => wiki().getTiddler(title)?.getFieldString(name) ?? "",
    /** Every draft of a title the page shows, by title. */
    drafts: (of?: string): Record<string, string> => Object.fromEntries((wiki().filterTiddlers("[all[tiddlers]has[draft.of]]") as string[]).filter((t) => of === undefined || wiki().getTiddler(t).fields["draft.of"] === of).map((t) => [t, wiki().getTiddler(t).fields.text])),
    alerts: (): string[] => wiki().filterTiddlers("[tag[$:/tags/Alert]]"),
    /** What the page says has not reached a store. */
    unsent: (): string[] => [...island.s.adaptor.pendingTitles()].sort(),
  };
  return {
    p, idle, docsNow, get s() { return island.s; },
    /** Another hand's edit of a working page: that device reads the page, moves some fields, and its document meets this one. */
    hand: async (title: string, fields: Record<string, unknown>): Promise<void> => {
      await island.s.peer("working", async (store) => { const { record } = store.readNow(title); await store.put({ tiddler: { ...record?.tiddler, ...fields, title } }, other); });
      await idle();
    },
    /** The wiki closes, landing what it still owes, and another stands over the same documents, with nothing of the first one's memory. */
    restart: async (): Promise<void> => { await island.s.adaptor.awaitWikiDispatch(); await island.s.adaptor.stop(); const docs = docsNow(); await island.leave(); island = await stand({}, docs); await idle(); },
    /** A field as the working layer holds it, a list joined by spaces. */
    held: (title: string, name: string): string | undefined => {
      const { record } = island.s.working.readNow(title), value = (record?.tiddler as Record<string, unknown> | undefined)?.[name];
      return record === null || record.meta?.deleted || value === undefined ? undefined : Array.isArray(value) ? value.join(" ") : String(value);
    },
    close: (): Promise<void> => island.leave(),
  };
}

/** Two devices of one wiki, a page on each. Nothing crosses between them until `sync`, which merges the documents both ways. */
export async function twoHouses(layers: Layers = {}) {
  const one = await house(layers, undefined, { person: "ana" }), two = await house({}, { docs: one.docsNow(), name: "shore-road-two" }, { person: "ben" });
  const idle = async (): Promise<void> => { await one.idle(); await two.idle(); };
  return {
    one, two, a: one.p, b: two.p, idle,
    /** Until neither device holds a change the other lacks: a draft one of them raises crosses too. */
    sync: async (): Promise<void> => {
      await idle();
      for (let round = 0; round < 3; round++) {
        one.s.handles[BAGS.working]!.merge(two.s.handles[BAGS.working]!); two.s.handles[BAGS.working]!.merge(one.s.handles[BAGS.working]!);
        await turns(12); await idle();
      }
    },
    close: async (): Promise<void> => { await one.close(); await two.close(); },
  };
}
