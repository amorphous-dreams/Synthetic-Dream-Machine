/**
 * THE WRITE ROAD, WHOLE: stock TiddlyWiki pages, each behind its own record port, over one real island whose layers rest in real Automerge
 * documents (`wiki-shore-rig.ts`). The older port rig stands on a memory store, which holds no history and merges nothing.
 */
import { hasRecordPort } from "../src/record-port-handler.js";
import { makeGlassPortAdaptor, type GlassJournal } from "../src/glass-port-adaptor.js";
import { standRefusedWords } from "../src/refused-words.js";
import { seatShore } from "../src/island-recipe.js";
import type { IslandContext } from "../src/island-context.js";
import { readPortVesselMsg } from "@lararium/mesh/record-port";
import { viewWiki } from "../src/wiki-view.js";
import { bootTestWiki } from "./test-wiki.js";
import { BAGS, shore, turns } from "./wiki-shore-rig.js";

type Layers = Parameters<typeof shore>[0];
type Docs = Record<"canon" | "working" | "personal", Uint8Array>;
interface Listening { readonly id: string; readonly adaptor: { quiescent(): boolean }; readonly road: Road; post(msg: unknown): void; close(): void }
interface Road {
  /** What the island posts waits unread. */ holdsPosts: boolean;
  /** What the island posts goes nowhere. */ lose: boolean;
  /** No vessel takes a message. */ shut: boolean;
  /** What the page sends goes nowhere. */ mute: boolean;
  /** The road shuts once this many more writes left. */ shutAfter: number;
}

/**
 * One island. `like` opens it over another island's documents, as a second device of the same wiki stands: its own store, its own engine,
 * its own name, and nothing shared but history.
 */
export async function house(layers: Layers = {}, like?: { readonly docs: Docs; readonly name: string }, more: { seatless?: boolean; /** Raw bytes this vessel holds, by hash. */ shelf?: ReadonlyMap<string, Uint8Array> } = {}) {
  const pages = new Set<Listening>();
  const grant = { edits: true, seatless: more.seatless === true };
  async function stand(over: Layers, docs?: Docs) {
    const s = await shore(over, { seatless: grant.seatless, ...(docs ? { docs } : {}), ...(like ? { instanceId: like.name } : {}) });
    seatShore(s.engine, s.adaptor);
    const cap = hasRecordPort({ mayEdit: () => grant.edits, bagGrant: () => true });
    let up = true;
    const ctx = { wikiUri: "wiki", composite: s.composite, tw5: s.engine, handles: new Map(), recipe: { wikiSlug: "wiki" },
      saveBagOf: (title: string, fields?: Record<string, unknown>) => s.adaptor.saveBagOf(title, fields), deleteBagOf: (title: string) => s.adaptor.deleteBagOf(title),
      resolveByCid: async (cid: string) => more.shelf?.get(cid) ?? null,
      post: (msg: { portId?: string }) => { if (up) for (const page of [...pages]) if (page.id === msg.portId) page.post(msg); } } as unknown as IslandContext;
    const cleanup = await cap.onEa?.(ctx);
    return { s, signal: (msg: { type: string }) => { if (up) cap.onSignal?.(msg.type, msg, ctx); },
      down: async () => { up = false; if (typeof cleanup === "function") await cleanup(); } };
  }
  let island = await stand(layers, like?.docs);
  const docsNow = (): Docs => ({ canon: island.s.export("canon"), working: island.s.export("working"), personal: island.s.export("personal") });

  /** Every road runs until each page rests, or a bounded while passes. */
  async function idle(): Promise<void> {
    for (let round = 0, still = 0; round < 150 && still < 3; round++) {
      await turns(6); await new Promise((resolve) => setTimeout(resolve, 3)); await island.s.rest();
      still = [...pages].every((p) => p.adaptor.quiescent() || p.road.shut || p.road.lose || p.road.mute || p.road.holdsPosts) ? still + 1 : 0;
    }
  }
  /** One stock page. `person` signs its edits; `journal` rests its unanswered writes outside it, as a browser's storage does. */
  async function page(id: string, more: { person?: string; journal?: GlassJournal; /** Typed before the island's first word reaches the page. */ early?: readonly Record<string, unknown>[]; /** The page reads this island as another wiki beside its own, through the view (`wiki-view.ts`). */ beside?: string } = {}) {
    const engine = await bootTestWiki(), wiki = (more.beside ? viewWiki(engine.$tw as any, more.beside).wiki : engine.$tw.wiki) as any, Tiddler = engine.$tw.Tiddler as any;
    let listener: (msg: any) => void = () => {}, clock = 0;
    const road: Road = { holdsPosts: false, lose: false, shut: false, mute: false, shutAfter: Infinity };
    const waiting: any[] = [], writes: any[] = [], count = { opens: -1, posts: 0 };   // the page's own first open stands uncounted
    const adaptor = makeGlassPortAdaptor({ wiki, Tiddler, portId: id, wikiUri: "wiki", actor: id, width: "full", ...(more.journal ? { journal: more.journal } : {}),
      transport: {
        send(msg: any) {
          if (msg.type === "port:open") count.opens++;
          const reason = !readPortVesselMsg(msg) ? "port-malformed" : road.shut ? "port-unleased" : null;
          if (reason !== null) { listener({ type: "transport:refused", reason, portId: id, opening: msg.type === "port:open" }); return; }
          if (road.mute) return;
          if (msg.type === "port:write") { writes.push(...msg.records); count.posts++; if (--road.shutAfter <= 0) road.shut = true; }
          setImmediate(() => island.signal(msg));
        },
        onMessage(next) { listener = next; return () => { listener = () => {}; }; } } });
    for (const fields of more.early ?? []) wiki.addTiddler(new Tiddler(fields));
    const words = standRefusedWords(engine.$tw as never);
    adaptor.onRefused(words.keep);
    // TiddlyWiki's own navigator, the widget the page template stands around the story: its messages open and save a draft.
    const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", "<$navigator story='$:/StoryList' history='$:/HistoryList'/>"), { document: engine.$tw.fakeDocument });
    root.render((engine.$tw.fakeDocument as any).createElement("div"), null);
    const findNavigator = (w: any): any => w.getStoryList && w.storyTitle ? w : (w.children ?? []).map(findNavigator).find(Boolean);
    const navigator = findNavigator(root);
    (engine.$tw as any).rootWidget ??= root;
    const say = (type: string, param: string): void => { navigator.dispatchEvent({ type, param, tiddlerTitle: param }); };
    const stamp = () => ({ modified: `202612240000${String(++clock).padStart(5, "0")}`, modifier: more.person ?? id });
    const self = {
      id, wiki, Tiddler, document: engine.$tw.fakeDocument as any, utils: engine.$tw.utils as any, adaptor, road, writes, stamp, opens: () => count.opens, posts: () => count.posts,
      post: (msg: any) => { if (road.lose) return; if (road.holdsPosts) waiting.push(msg); else listener(msg); },
      hear: () => { road.holdsPosts = false; for (const msg of waiting.splice(0)) listener(msg); },
      /** Another vessel stands under the page, and the road serves again. */
      reopen: () => { Object.assign(road, { shut: false, lose: false, mute: false, shutAfter: Infinity }); listener({ type: "transport:rebound" }); },
      /** A person's edit: the standing tiddler with some fields moved, stamped as the page stamps it. */
      type: (title: string, fields: Record<string, unknown>) => wiki.addTiddler(new Tiddler(wiki.getTiddler(title), fields, stamp(), { title })),
      /** The edit button: TiddlyWiki opens a draft, or shows the draft this page already holds of the title. Answers the draft's title. */
      open: (title: string): string => { say("tm-edit-tiddler", title); return wiki.findDraft(title); },
      /** Keys typed into an open draft, as the edit fields write them. */
      draftType: (draft: string, fields: Record<string, unknown>) => wiki.addTiddler(new Tiddler(wiki.getTiddler(draft), fields, { title: draft })),
      /** The tick button on a draft. */
      save: (draft: string): void => say("tm-save-tiddler", draft),
      text: (title: string): string | undefined => wiki.tiddlerExists(title) ? wiki.getTiddlerText(title) : undefined,
      field: (title: string, name: string): string => wiki.getTiddler(title)?.getFieldString(name) ?? "",
      /** Every draft of a title the page shows, by title. */
      drafts: (of?: string): Record<string, string> => Object.fromEntries((wiki.filterTiddlers("[all[tiddlers]has[draft.of]]") as string[]).filter((t) => of === undefined || wiki.getTiddler(t).fields["draft.of"] === of).map((t) => [t, wiki.getTiddler(t).fields.text])),
      alerts: (): string[] => wiki.filterTiddlers("[tag[$:/tags/Alert]]"),
      /** What the page says has not reached the house. */
      unsent: (): string[] => [...new Set([...adaptor.waitingTitles(), ...adaptor.unkeptDrafts()])].sort(),
      close: () => { words.stop(); adaptor.close(); pages.delete(self); },
    };
    pages.add(self);
    await idle();
    return self;
  }
  return {
    page, idle, grant, docsNow, get s() { return island.s; },
    /** The island leaves and another stands over the same documents, with nothing of the first one's memory. `meanwhile` runs between. */
    restart: async (meanwhile?: () => Promise<void>): Promise<void> => {
      await island.down();
      await meanwhile?.();
      const { s } = island, docs = docsNow();
      await s.stop();
      island = await stand({}, docs);
      for (const p of pages) p.post({ type: "port:gone", portId: p.id, reason: "island-restarted" });
      await idle();
    },
    /** A field as the working layer holds it, a list joined by spaces. */
    held: (title: string, name: string): string | undefined => {
      const { record } = island.s.working.readNow(title), value = (record?.tiddler as Record<string, unknown> | undefined)?.[name];
      return record === null || record.meta?.deleted || value === undefined ? undefined : Array.isArray(value) ? value.join(" ") : String(value);
    },
    close: async () => { for (const p of [...pages]) p.close(); await island.down(); await island.s.stop(); },
  };
}

/** Two devices of one wiki, a page on each. Nothing crosses between them until `sync`, which merges the documents both ways. */
export async function twoHouses(layers: Layers = {}) {
  const one = await house(layers), two = await house({}, { docs: one.docsNow(), name: "shore-road-two" });
  const a = await one.page("a", { person: "ana" }), b = await two.page("b", { person: "ben" });
  const idle = async (): Promise<void> => { await one.idle(); await two.idle(); };
  return {
    one, two, a, b, idle,
    /** Until neither device holds a change the other lacks: a draft one of them raises crosses too. */
    sync: async (): Promise<void> => {
      await idle();
      for (let round = 0; round < 3; round++) {
        for (const bag of [BAGS.working]) { one.s.handles[bag]!.merge(two.s.handles[bag]!); two.s.handles[bag]!.merge(one.s.handles[bag]!); }
        await turns(12); await idle();
      }
    },
    close: async (): Promise<void> => { await one.close(); await two.close(); },
  };
}
