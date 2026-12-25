/**
 * THE PORT ADAPTOR, TRUED AGAINST SHADOWS AND SHARED STORES. Three laws, each over a real TiddlyWiki store and a transport that
 * only records what the adaptor sends:
 *   a. a shadow never speaks for the wiki: a deleted override crosses as a tombstone;
 *   b. a change of shadows alone crosses no port: a plugin landing live sends its own record and none of the titles it packs;
 *   c. two adaptors on one store each send, land and sweep only the titles they own, through their own title map.
 */
import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import type { GlassPortOptions } from "../src/glass-port-adaptor.js";
import { readPortVesselMsg } from "@lararium/mesh/record-port";
import { refusedDeleteAlertTitle, standRefusedWords } from "../src/refused-words.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

type Wire = { title: string; fields: Record<string, string>; tombstone?: boolean; mode?: string; from?: string };
type Store = Awaited<ReturnType<typeof bootTestWiki>>;
/** TiddlyWiki dispatches a change on its own next tick; a few turns of the timer queue let it and the adaptor's follow-up run. */
const turn = async (): Promise<void> => { for (let i = 0; i < 3; i++) await new Promise(resolve => setTimeout(resolve, 0)); };

function port(store: Store, portId: string, extra: Partial<GlassPortOptions> = {}) {
  const sent: Array<Record<string, any>> = [];
  const listeners = new Set<(msg: any) => void>();
  let next = 0;
  const adaptor = makeGlassPortAdaptor({ wiki: store.wiki as never, Tiddler: store.$tw.Tiddler as never, portId, wikiUri: portId, actor: portId, width: "full",
    mintTx: () => `${portId}-${++next}`, ...extra,
    transport: { send(msg) { sent.push(msg); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  return { adaptor, sent,
    writes: (): Wire[] => sent.filter(msg => msg["type"] === "port:write").flatMap(msg => msg["records"] as Wire[]),
    asks: (): string[] => sent.filter(msg => msg["type"] === "port:ask").map(msg => String(msg["subject"])),
    hear(msg: Record<string, unknown>) { for (const listener of listeners) listener({ portId, ...msg }); },
    snapshot(records: Array<{ title: string; fields: Record<string, string>; omitted?: string[]; bag?: string }>, held?: string[]) {
      for (const listener of listeners) listener({ type: "port:snapshot", portId, snapshotId: `s-${++next}`, i: 1, n: 1, ...(held ? { held } : {}), records: records.map((record, seq) => ({ ...record, seq: seq + 1 })) });
    } };
}
const add = (store: Store, fields: Record<string, unknown>): void => { store.wiki.addTiddler(new store.$tw.Tiddler(fields)); };
const plugin = (title: string, shadows: Record<string, string>) => ({ title, type: "application/json", "plugin-type": "plugin",
  text: JSON.stringify({ tiddlers: Object.fromEntries(Object.entries(shadows).map(([shadow, text]) => [shadow, { title: shadow, text }])) }) });

describe.skipIf(!!wikiSkip)(`the port adaptor, trued${skipNote}`, () => {
  it("adaptor-tombstones-a-deleted-override: a deleted tiddler with a shadow beneath crosses as a tombstone, never as the shadow's words", async () => {
    const store = await bootTestWiki();
    const SHADOWED = "$:/config/Witness/Shadowed";
    add(store, plugin("$:/plugins/witness/base", { [SHADOWED]: "the plugin's word" }));
    await turn();
    // The wiki's own override stands landed (a snapshot handed it), so no write waits ahead of the delete.
    const page = port(store, "p");
    page.snapshot([{ title: SHADOWED, fields: { text: "the wiki's own word" } }]);
    await turn();
    expect(store.wiki.getTiddlerText(SHADOWED)).toBe("the wiki's own word");
    expect(page.writes()).toEqual([]);
    store.wiki.deleteTiddler(SHADOWED);
    await turn();
    // PRECONDITION: the shadow shows through, so `getTiddler` still answers the title.
    expect(store.wiki.getTiddlerText(SHADOWED)).toBe("the plugin's word");
    const crossed = page.writes().filter(record => record.title === SHADOWED);
    expect(crossed.length).toBe(1);
    expect(crossed[0]!.tombstone).toBe(true);
    expect(crossed[0]!.mode, "TiddlyWiki's own delete reveals").toBe("reveal");
    expect(crossed[0]!.fields["text"]).toBeUndefined();
  });

  it("adaptor-raises-a-kapae-by-name: the hide-here act sends one leave whose mode reads kapae, and answers once the island does", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Any Title", fields: { text: "words" } }]);
    await turn();
    const raised = page.adaptor.raiseKapae("Any Title");
    await turn();
    expect(store.wiki.tiddlerExists("Any Title")).toBe(false);
    expect(page.writes()).toEqual([{ title: "Any Title", fields: {}, tombstone: true, mode: "kapae" }]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    expect(await raised).toMatchObject({ status: "answered" });
    // A title this page keeps to itself holds no record on the island, so nothing leaves.
    expect(await page.adaptor.raiseKapae("$:/state/mine")).toEqual({ status: "refused", reason: "local-title" });
    expect(page.writes()).toHaveLength(1);
  });

  it("adaptor-kapae-waits-behind-a-write: a hide asked while an edit stands in flight leaves after it, still a kapae; a refused hide gives the words back", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    add(store, { title: "Page", text: "edited" });
    await turn();
    const raised = page.adaptor.raiseKapae("Page");
    await turn();
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    await turn();
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put", "kapae"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "refused", applied: [], failed: [], reason: "edits-not-granted" });
    expect(await raised).toEqual({ status: "refused", reason: "edits-not-granted" });
    await turn();
    expect(store.wiki.getTiddlerText("Page")).toBe("edited");
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it("adaptor-reset-keeps-the-mode: a kapae unanswered when the island restarts goes again as a kapae", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    void page.adaptor.raiseKapae("Page");
    await turn();
    page.hear({ type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 });
    page.snapshot([{ title: "Page", fields: { text: "base" } }]);
    await turn();
    expect(page.writes().map(record => record.mode)).toEqual(["kapae", "kapae"]);
  });

  it("adaptor-reveal-goes-once: a reveal whose lower copy the next snapshot shows landed already, so no second reveal takes the layer beneath", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "working" }]);
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear({ type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 });
    // The same words in both layers: the layer tells the two copies apart, the words never could.
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "beneath" }]);
    await turn();
    expect(page.writes().map(record => record.mode)).toEqual(["reveal"]);
    expect(store.wiki.getTiddlerText("Page")).toBe("mine");
  });

  const reset = { type: "port:reset", reason: "island-restarted", floorSeq: 0, headSeq: 0 };

  it("adaptor-delete-behind-a-save-survives-a-reset: the save landed before the island restarted, and the delete that waited behind it goes once", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    add(store, { title: "Page", text: "edited" });
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(page.adaptor.deferredTitles()).toEqual(["Page"]);
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "edited" }, bag: "working" }]);
    await turn();
    expect(store.wiki.tiddlerExists("Page")).toBe(false);
    expect(page.writes().map(record => record.mode ?? "put")).toEqual(["put", "reveal"]);
    page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [] });
    await turn();
    expect(page.writes()).toHaveLength(2);
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it.each([
    ["the same words", { text: "mine" }],
    ["a stamp the island wrote itself", { text: "mine", modified: "20261224000000000" }],
  ])("adaptor-delete-survives-a-reset beside %s: the copy still rests in the layer the person deleted from, so the delete goes again", async (_why, fields) => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "mine" }, bag: "working" }]);
    await turn();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear(reset);
    page.snapshot([{ title: "Page", fields, bag: "working" }]);
    await turn();
    expect(page.writes().map(record => [record.mode, record.from])).toEqual([["reveal", "working"], ["reveal", "working"]]);
    expect(store.wiki.tiddlerExists("Page")).toBe(false);
  });

  /** A page whose own copy of "Page" landed, with the hand that speaks its refusals. */
  const paged = async (fields: Record<string, string> = { text: "base" }) => {
    const store = await bootTestWiki(), page = port(store, "p"), words = standRefusedWords(store.$tw as never);
    page.adaptor.onRefused(words.keep);
    page.snapshot([{ title: "Page", fields, bag: "working" }]);
    await turn();
    return { store, page, text: (title: string) => store.wiki.getTiddlerText(title), alerts: () => store.wiki.filterTiddlers("[tag[$:/tags/Alert]get[reason]]"),
      answer: (over: Record<string, unknown> = {}) => page.hear({ type: "port:written", txId: page.adaptor.pendingWrites()[0]!.txId, status: "applied", applied: ["(default)"], failed: [], ...over }) };
  };

  it("adaptor-unseen-edit-outlives-a-delete-through-a-reset: the peer's copy stands, and an alert says the delete did not go", async () => {
    const { store, page, text } = await paged();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "a peer's words" }, bag: "working" }]);
    await turn();
    expect(page.writes()).toHaveLength(1);
    expect(text("Page")).toBe("a peer's words");
    expect(store.wiki.getTiddler(refusedDeleteAlertTitle("Page"))?.fields["reason"]).toBe("stale-basis");
  });

  it("adaptor-waiting-titles: a write stays counted from the reset until an answer, and no edit made meanwhile leaves before the snapshot", async () => {
    const { store, page, answer } = await paged();
    add(store, { title: "Page", text: "edited" });
    await turn();
    page.hear(reset);
    expect([page.adaptor.waitingTitles(), page.adaptor.quiescent()]).toEqual([["Page"], false]);
    add(store, { title: "Other", text: "typed on a dead road" });
    await turn();
    expect(page.writes()).toHaveLength(1);
    expect(page.adaptor.waitingTitles().sort()).toEqual(["Other", "Page"]);
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    expect(page.writes().map(record => [record.title, record.fields["text"]])).toEqual([["Page", "edited"], ["Page", "edited"], ["Other", "typed on a dead road"]]);
    answer(); answer();
    expect([page.adaptor.waitingTitles(), page.adaptor.quiescent()]).toEqual([[], true]);
  });

  it("adaptor-edit-outlives-a-peers-delete-through-a-reset: the snapshot lacks the title, and the page sends its words, never a delete", async () => {
    const { store, page, text } = await paged();
    add(store, { title: "Page", text: "edited" });
    await turn();
    page.hear(reset);
    page.snapshot([]);
    await turn();
    expect(text("Page")).toBe("edited");
    expect(page.writes().map(record => record.mode ?? record.fields["text"])).toEqual(["edited", "edited"]);
  });

  it("adaptor-resent-save-overwrites-no-peer: a copy that moved past the page's own stands, the page's words wait in a draft; CONTROL a save that landed goes once", async () => {
    const { store, page, text, alerts } = await paged();
    add(store, { title: "Page", text: "edited" });
    await turn();
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "a peer's words" }, bag: "working" }]);
    await turn();
    expect(page.writes().filter(record => record.title === "Page")).toHaveLength(1);
    expect([text("Page"), text("Draft of 'Page'"), alerts()]).toEqual(["a peer's words", "edited", ["stale-basis"]]);
    const landedOnce = await paged();
    add(landedOnce.store, { title: "Page", text: "edited" });
    await turn();
    landedOnce.page.hear(reset);
    landedOnce.page.snapshot([{ title: "Page", fields: { text: "edited" }, bag: "working" }]);
    await turn();
    expect([landedOnce.page.writes().length, landedOnce.page.adaptor.quiescent()]).toEqual([1, true]);
  });

  it("adaptor-resent-draft-keeps-both: a draft another page moved shows that page's words, and this page's stand beside it as a second draft", async () => {
    const { store, page, text } = await paged();
    const draft = { title: "Draft of 'Page'", "draft.of": "Page", "draft.title": "Page" };
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }, { title: draft.title, fields: { text: "one", "draft.of": "Page", "draft.title": "Page" }, bag: "draft" }]);
    await turn();
    add(store, { ...draft, text: "one, and mine" });
    await turn();
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }, { title: draft.title, fields: { text: "one, and theirs", "draft.of": "Page", "draft.title": "Page" }, bag: "draft" }]);
    await turn();
    expect(text(draft.title)).toBe("one, and theirs");
    const mine = store.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]").filter((title: string) => title !== draft.title);
    expect(mine.map((title: string) => [text(title), store.wiki.getTiddler(title)?.fields["draft.of"]])).toEqual([["one, and mine", "Page"]]);
  });

  it("adaptor-long-text-reads-by-its-stamp: a snapshot that leaves a long text out still tells a landed save from a peer's", async () => {
    for (const [stamp, writes] of [["20261224000000001", 1], ["20261224000000009", 1], ["20261224000000000", 2]] as const) {
      const { store, page, alerts } = await paged({ text: "a book", modified: "20261224000000000" });
      add(store, { title: "Page", text: "a longer book", modified: "20261224000000001" });
      await turn();
      page.hear(reset);
      page.snapshot([{ title: "Page", fields: { modified: stamp }, omitted: ["text"], bag: "working" }]);
      await turn();
      expect(page.writes().filter(record => record.title === "Page").length, stamp).toBe(writes);
      expect(alerts(), stamp).toEqual(stamp.endsWith("9") ? ["stale-basis"] : []);
    }
  });

  it.each([
    ["a title past 1024 letters", "title-too-long", { title: "T".repeat(1100), text: "words" }],
    ["more than 256 fields", "too-many-fields", { title: "Wide", text: "words", ...Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"])) }],
  ])("adaptor-unreadable-write-ends: %s crosses no port, an alert says why and the words stay in the page", async (_why, reason, fields) => {
    const { store, page, alerts } = await paged();
    add(store, fields);
    await turn(); await turn();
    for (const msg of page.sent) expect(readPortVesselMsg(msg), JSON.stringify(msg).slice(0, 80)).not.toBeNull();
    expect(alerts()).toEqual([reason]);
    expect(store.wiki.filterTiddlers("[has[draft.of]get[text]]")).toEqual(["words"]);
    page.hear(reset);
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    expect(page.writes()).toEqual([]);
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it("adaptor-delete-after-a-loaded-body names its layer, and so does one made between a reset and its snapshot", async () => {
    const store = await bootTestWiki(), page = port(store, "p");
    page.snapshot([{ title: "Page", fields: {}, omitted: ["text"], bag: "working" }]);
    await turn();
    void page.adaptor.openBody("Page");
    page.hear({ type: "port:answer", askId: page.sent.at(-1)!["askId"], status: "answered", result: [{ title: "Page", fields: { text: "body" }, seq: 1 }] });
    await turn();
    page.hear(reset);
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(page.writes()).toEqual([]);
    page.snapshot([{ title: "Page", fields: { text: "body" }, bag: "working" }]);
    await turn();
    expect(page.writes()).toMatchObject([{ mode: "reveal", from: "working" }]);
    const skinny = await bootTestWiki(), lazy = port(skinny, "q");
    lazy.snapshot([{ title: "Page", fields: {}, omitted: ["text"], bag: "working" }]);
    void lazy.adaptor.openBody("Page");
    lazy.hear({ type: "port:answer", askId: lazy.sent.at(-1)!["askId"], status: "answered", result: [{ title: "Page", fields: { text: "body" }, seq: 1 }] });
    await turn();
    skinny.wiki.deleteTiddler("Page");
    await turn();
    expect(lazy.writes()).toMatchObject([{ mode: "reveal", from: "working" }]);
  });

  it("adaptor-held-entry-outlives-a-waiting-delete: the page acknowledged a peer's words while its own save travelled, so the delete behind that save refuses and those words show", async () => {
    const { store, page, text, answer, alerts } = await paged();
    add(store, { title: "Page", text: "edited" });
    await turn();
    const { txId } = page.adaptor.pendingWrites()[0]!;
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear({ type: "port:changes", cursor: "c2", entries: [{ title: "Page", seq: 2, fields: { text: "edited" }, omitted: [], bag: "working", causedBy: [txId] }] });
    page.hear({ type: "port:changes", cursor: "c3", entries: [{ title: "Page", seq: 3, fields: { text: "a peer's words" }, omitted: [], bag: "working", causedBy: [] }] });
    answer({ txId });
    await turn();
    expect(page.writes()).toHaveLength(1);
    expect([text("Page"), alerts()]).toEqual(["a peer's words", ["stale-basis"]]);
  });

  it("adaptor-refused-delete-raises-no-title-another-hand-took: the port heard the title go before the refusal came", async () => {
    const { store, page, answer, alerts } = await paged();
    store.wiki.deleteTiddler("Page");
    await turn();
    page.hear({ type: "port:changes", cursor: "c2", entries: [{ title: "Page", seq: 2, fields: {}, deleted: true, omitted: [], causedBy: [] }] });
    let raised = 0;
    page.adaptor.onLanded((change) => { if (!change.deleted) raised++; });
    answer({ status: "refused", applied: [], reason: "reveal-over-kapae" });
    await turn();
    expect([raised, store.wiki.tiddlerExists("Page"), alerts()]).toEqual([0, false, []]);
  });

  it("adaptor-paces-a-burst: forty edits in one tick travel a few at a time in order, and every one lands", async () => {
    const { store, page } = await paged();
    const titles = Array.from({ length: 40 }, (_, i) => `Import ${i}`);
    for (const title of titles) add(store, { title, text: title });
    await turn();
    expect(page.writes().length).toBeLessThan(16);
    expect(page.adaptor.waitingTitles().length).toBe(40);
    const answered = new Set<string>();
    for (let round = 0; round < 60 && !page.adaptor.quiescent(); round++)
      for (const msg of page.sent.filter((sent) => sent["type"] === "port:write" && !answered.has(sent["txId"]))) {
        answered.add(msg["txId"]);
        page.hear({ type: "port:written", txId: msg["txId"], status: "applied", applied: ["(default)"], failed: [] });
      }
    expect(page.writes().map(record => record.title)).toEqual(titles);
    expect(page.adaptor.quiescent()).toBe(true);
  });

  it("adaptor-waits-out-a-full-queue: `write-queue-full` sends the same write again and never takes the words", async () => {
    const { store, page, text, alerts } = await paged();
    add(store, { title: "Page", text: "mine" });
    await turn();
    const { txId } = page.adaptor.pendingWrites()[0]!;
    page.hear({ type: "port:written", txId, status: "refused", applied: [], failed: [], reason: "write-queue-full" });
    await turn();
    expect([text("Page"), alerts(), page.adaptor.quiescent()]).toEqual(["mine", [], false]);
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(page.sent.filter(msg => msg["type"] === "port:write").map(msg => msg["txId"])).toEqual([txId, txId]);
    page.hear({ type: "port:written", txId, status: "applied", applied: ["(default)"], failed: [] });
    expect([text("Page"), page.adaptor.quiescent()]).toEqual(["mine", true]);
  });

  it("adaptor-a-held-title-is-no-absence: a title the snapshot names as moving stands until its own entry follows; CONTROL a title it leaves out unnamed goes", async () => {
    const { page, text } = await paged();
    page.snapshot(["Page", "Still", "Swept"].map((title) => ({ title, fields: { text: "base" }, bag: "working" })));
    await turn();
    page.hear(reset);
    const left: string[] = [];
    page.adaptor.onLanded((change) => { if (change.deleted) left.push(change.title); });
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }], ["Still"]);
    await turn();
    expect([left, text("Still")]).toEqual([["Swept"], "base"]);
    page.hear({ type: "port:changes", cursor: "c9", entries: [{ title: "Still", seq: 8, fields: { text: "a peer's words" }, omitted: [], bag: "working", causedBy: [] }] });
    await turn();
    expect([text("Still"), page.writes()]).toEqual(["a peer's words", []]);
  });

  it("adaptor-paces-an-islands-resets: an island that answers every open with a reset gets asked at each pause, then an alert says the road stays shut; CONTROL a road that opens again goes on", async () => {
    const store = await bootTestWiki(), page = port(store, "p", { reopenDelays: [0, 5, 5] }), words = standRefusedWords(store.$tw as never);
    page.adaptor.onRefused(words.keep);
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    const opens = () => page.sent.filter(msg => msg["type"] === "port:open").length, first = opens();
    const shut = { type: "port:reset", reason: "lagged", floorSeq: 0, headSeq: 0 };
    for (let i = 0; i < 10; i++) { page.hear(shut); await new Promise(resolve => setTimeout(resolve, 15)); }
    expect(opens() - first).toBe(3);
    expect(store.wiki.getTiddler("$:/temp/lares/alert/page/port")?.fields).toMatchObject({ tags: ["$:/tags/Alert"], reason: "lagged" });
    add(store, { title: "Page", text: "typed on a shut road" });
    await turn();
    expect(page.adaptor.waitingTitles()).toEqual(["Page"]);
    // The transport's own road opens it: that reset carries no seq.
    page.hear({ type: "port:reset", reason: "tab-took-the-floor" });
    expect(opens() - first).toBe(4);
    page.snapshot([{ title: "Page", fields: { text: "base" }, bag: "working" }]);
    await turn();
    expect(page.writes().at(-1)?.fields["text"]).toBe("typed on a shut road");
  });

  it("adaptor-asks-a-body-again-after-a-reset: the reader waiting for a text gets it from the port that stands", async () => {
    const store = await bootTestWiki(), page = port(store, "p");
    const skinny = [{ title: "Page", fields: {}, omitted: ["text"], bag: "working" }];
    page.snapshot(skinny);
    await turn();
    const body = page.adaptor.openBody("Page"), call = page.adaptor.call("some-verb");
    page.hear(reset);
    expect(await call).toMatchObject({ status: "refused", reason: "port-reopened" });
    page.snapshot(skinny);
    await turn();
    expect(page.asks()).toEqual(["Page", "some-verb", "Page"]);
    page.hear({ type: "port:answer", askId: page.sent.filter(msg => msg["type"] === "port:ask").at(-1)!["askId"], status: "answered", result: [{ title: "Page", fields: { text: "body" }, seq: 1 }] });
    expect(await Promise.race([body, turn().then(() => "never answered")])).toBe("body");
    expect(store.wiki.getTiddlerText("Page")).toBe("body");
  });

  it("adaptor-reads-no-landing-as-typing: a reset between a peer's landing and TiddlyWiki's word of it raises no draft of words nobody typed", async () => {
    const { page, text, alerts } = await paged();
    page.hear({ type: "port:changes", cursor: "c2", entries: [{ title: "Page", seq: 2, fields: { text: "a peer's words" }, omitted: [], bag: "working", causedBy: [] }] });
    page.hear(reset);
    await turn();
    expect(page.adaptor.waitingTitles()).toEqual([]);
    page.snapshot([{ title: "Page", fields: { text: "the peer's next words" }, bag: "working" }]);
    await turn();
    expect([text("Page"), alerts(), page.writes()]).toEqual(["the peer's next words", [], []]);
  });

  it("adaptor-a-field-a-peer-took-off-leaves: an entry speaks for its whole tiddler", async () => {
    const { store, page } = await paged({ text: "base", tags: "old", caption: "old" });
    page.hear({ type: "port:changes", cursor: "c2", entries: [{ title: "Page", seq: 2, fields: { text: "base" }, omitted: [], bag: "working", causedBy: [] }] });
    await turn();
    expect(Object.keys(store.wiki.getTiddler("Page")!.fields).sort()).toEqual(["bag", "text", "title"].filter(key => key !== "bag"));
  });

  it("adaptor-reveal-names-the-layer-its-own-save-landed-in, read off the save's echo", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    page.snapshot([{ title: "Page", fields: { text: "canon" }, bag: "canon" }]);
    await turn();
    add(store, { title: "Page", text: "mine" });
    await turn();
    const { txId } = page.adaptor.pendingWrites()[0]!;
    page.hear({ type: "port:changes", cursor: "c", entries: [{ title: "Page", seq: 2, fields: { text: "mine" }, omitted: [], bag: "working", causedBy: [txId] }] });
    page.hear({ type: "port:written", txId, status: "applied", applied: ["(default)"], failed: [] });
    store.wiki.deleteTiddler("Page");
    await turn();
    expect(page.writes().at(-1)).toMatchObject({ mode: "reveal", from: "working" });
  });

  it("adaptor-sends-no-shadow-title: a plugin that lands live crosses as its own record and never as the titles it packs", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, plugin("$:/plugins/witness/live", { "$:/config/Witness/LiveA": "a", "$:/witness/live-b": "b" }));
    await turn();
    // PRECONDITION: the engine unpacked the plugin live, so its shadow change events fired.
    expect(store.wiki.getTiddlerText("$:/config/Witness/LiveA")).toBe("a");
    expect(store.wiki.tiddlerExists("$:/config/Witness/LiveA")).toBe(false);
    const titles = page.writes().map(record => record.title);
    expect(titles).toContain("$:/plugins/witness/live");
    expect(titles.filter(title => title === "$:/config/Witness/LiveA" || title === "$:/witness/live-b")).toEqual([]);
  });

  it("adaptor-sends-no-shadow-title CONTROL: a real edit of a title a shadow also holds still crosses", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, plugin("$:/plugins/witness/live", { "$:/config/Witness/LiveA": "a" }));
    await turn();
    add(store, { title: "$:/config/Witness/LiveA", text: "the wiki's own" });
    await turn();
    expect(page.writes().filter(record => record.title === "$:/config/Witness/LiveA").map(record => record.fields["text"]).at(-1)).toBe("the wiki's own");
  });

  const CAMP = "lar://camp/#";
  const camp = { owns: (title: string) => title.startsWith(CAMP),
    titles: { toStore: (wire: string) => `${CAMP}${encodeURIComponent(wire)}`, toWire: (stored: string) => decodeURIComponent(stored.slice(CAMP.length)) } };
  const face = { owns: (title: string) => !title.startsWith(CAMP) };

  it("adaptors-share-a-store: each port sends, lands and sweeps only its own titles, through its own title map", async () => {
    const store = await bootTestWiki();
    const a = port(store, "face", face);
    const b = port(store, "camp", camp);
    // The camp port hands its page by the camp's own title; the store holds it by full address.
    b.snapshot([{ title: "Room 4", fields: { text: "a camp room" } }, { title: "Room 5", fields: { tags: "camp" }, omitted: ["text"] }]);
    a.snapshot([{ title: "Face Page", fields: { text: "a face page" } }, { title: "Face Other", fields: { text: "another" } }]);
    await turn();
    expect(store.wiki.getTiddlerText(`${CAMP}Room%204`)).toBe("a camp room");
    expect(store.wiki.tiddlerExists("Room 4")).toBe(false);
    expect(store.wiki.getTiddlerText("Face Page")).toBe("a face page");
    expect([a.writes(), b.writes()]).toEqual([[], []]);
    // An edit of the camp's page leaves on the camp's port under the camp's own title.
    add(store, { title: `${CAMP}Room%204`, text: "a camp room, edited on the face's page" });
    await turn();
    expect(b.writes().map(record => [record.title, record.fields["text"]])).toEqual([["Room 4", "a camp room, edited on the face's page"]]);
    expect(a.writes()).toEqual([]);
    // An edit of the face's page leaves on the face's port alone.
    add(store, { title: "Face Page", text: "a face page, edited" });
    await turn();
    expect(a.writes().map(record => record.title)).toEqual(["Face Page"]);
    expect(b.writes().length).toBe(1);
    // A body ask names the camp's own title.
    void b.adaptor.openBody(`${CAMP}Room%205`);
    await turn();
    expect(b.asks()).toEqual(["Room 5"]);
    // The face's next whole snapshot sweeps a face title it no longer holds and leaves the camp's standing.
    a.snapshot([{ title: "Face Page", fields: { text: "a face page" } }]);
    await turn();
    expect(store.wiki.tiddlerExists("Face Other")).toBe(false);
    expect(store.wiki.tiddlerExists(`${CAMP}Room%205`)).toBe(true);
    expect(store.wiki.tiddlerExists(`${CAMP}Room%204`)).toBe(true);
    // The camp's next whole snapshot drops a page the camp no longer holds, by its store title, and leaves the face's.
    b.snapshot([{ title: "Room 4", fields: { text: "a camp room" } }]);
    await turn();
    expect(store.wiki.tiddlerExists(`${CAMP}Room%205`)).toBe(false);
    expect(store.wiki.tiddlerExists("Face Page")).toBe(true);
  });

  it("adaptors-share-a-store CONTROL: with no ownership each port writes the other's records (the hazard stands real)", async () => {
    const store = await bootTestWiki();
    const a = port(store, "face");
    const b = port(store, "camp");
    b.snapshot([{ title: "Camp Page", fields: { text: "a camp page" } }]);
    await turn();
    expect(a.writes().map(record => record.title)).toEqual(["Camp Page"]);
  });

  it("adaptor-owns-all-by-default: a single port with no predicate and no map sends every title as the store names it", async () => {
    const store = await bootTestWiki();
    const page = port(store, "p");
    add(store, { title: `${CAMP}Room%204`, text: "any title" });
    add(store, { title: "Plain", text: "plain" });
    await turn();
    expect(page.writes().map(record => record.title).sort()).toEqual(["Plain", `${CAMP}Room%204`].sort());
  });
});
