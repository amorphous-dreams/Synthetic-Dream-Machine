import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump } from "./record-port-real-rig.js";

async function glass(held: ReadonlySet<string> = new Set()) {
  const wiki = await bootTestWiki();
  const sent: any[] = [];
  const listeners = new Set<(msg: any) => void>();
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler,
    transport: { send(msg) { sent.push(msg); }, onMessage(listener) {
      listeners.add(listener); return () => { listeners.delete(listener); };
    } }, portId: "p", wikiUri: "wiki", actor: "me", width: "full", held: (title) => held.has(title) });
  const deliver = (msg: any) => { for (const listener of listeners) listener({ portId: "p", ...msg }); };
  const snapshot = (_id: string, i: number, n: number, records: any[]) =>
    deliver({ type: "port:snapshot", i, n, records });
  const change = (record: any) =>
    deliver({ type: "port:changes", entries: [record] });
  /** Everything this port said past its opening and its presence. */
  const said = () => sent.filter(msg => msg.type !== "port:open" && msg.type !== "port:presence");
  /** The titles it asked the island to hand back whole. */
  const loads = () => sent.filter(msg => msg.type === "port:ask" && msg.kind === "load").map(msg => msg.subject);
  const text = (title: string) => wiki.wiki.getTiddler(title)?.fields.text;
  return { wiki, sent, adaptor, deliver, snapshot, change, said, loads, text, flush: pump };
}

describe.skipIf(!!wikiSkip)(`glass port ordered races${skipNote}`, () => {
  it("reconciles a whole snapshot; CONTROL a present title stays", async () => {
    const g = await glass();
    g.snapshot("first", 1, 1, [{ title: "Gone", fields: { text: "old" } },
      { title: "Keep", fields: { text: "old" } }]);
    await g.flush();
    g.snapshot("second", 1, 2, [{ title: "Keep", fields: { text: "new" } }]);
    await g.flush();
    expect(g.text("Gone")).toBe("old");
    expect(g.text("Keep")).toBe("old");
    g.snapshot("second", 2, 2, []);
    await g.flush();
    expect(g.text("Gone")).toBeUndefined();
    expect(g.text("Keep")).toBe("new");
  });

  it("words that wait stand through a reset and its snapshot, and once they rest the port asks for the title; CONTROL changes still land", async () => {
    const held = new Set<string>(), g = await glass(held);
    g.snapshot("first", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    await g.flush();
    held.add("Page");
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.flush();
    g.deliver({ type: "port:reset", reason: "island-restarted" });
    expect([g.sent.filter(msg => msg.type === "port:open").length, g.sent.at(-1)?.type, g.text("Page")]).toEqual([2, "port:open", "local"]);
    g.snapshot("fresh", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    g.change({ title: "Peer", fields: { text: "peer" } });
    await g.flush();
    expect([g.text("Page"), g.text("Peer"), g.said()]).toEqual(["local", "peer", []]);
    held.clear(); g.adaptor.settle();
    expect([g.loads(), g.text("Page")]).toEqual([["Page"], "local"]);
    g.deliver({ type: "port:answer", askId: g.sent.at(-1).askId, status: "answered", result: [{ title: "Page", fields: { text: "local, landed" } }] });
    expect(g.text("Page")).toBe("local, landed");
  });

  it("a bag's arriving tiddler lands from the island and never crosses back; a whole snapshot without it retires it; CONTROL another `$:/temp` title stays the page's own", async () => {
    const g = await glass(), arriving = "$:/temp/lares/arriving/lar:///ha.ka.ba/bags/herm";
    g.wiki.setTiddler({ title: "$:/temp/own", text: "the page's" });
    g.snapshot("one", 1, 1, [{ title: arriving, fields: { bag: "lar:///ha.ka.ba/bags/herm", list: "Page", text: "One page has not arrived." } }, { title: "$:/temp/own", fields: { text: "the island's" } }]);
    await g.flush();
    expect([g.wiki.wiki.getTiddler(arriving)?.fields.bag, g.text("$:/temp/own")]).toEqual(["lar:///ha.ka.ba/bags/herm", "the page's"]);
    g.wiki.setTiddler({ title: arriving, text: "typed here" });
    await g.flush();
    expect(g.said()).toEqual([]);
    g.change({ title: arriving, fields: { bag: "lar:///ha.ka.ba/bags/herm", list: "Page Other", text: "2 pages have not arrived." } });
    await g.flush();
    expect(g.text(arriving)).toBe("2 pages have not arrived.");
    g.snapshot("two", 1, 1, []);
    await g.flush();
    expect([g.wiki.wiki.getTiddler(arriving), g.text("$:/temp/own")]).toEqual([undefined, "the page's"]);
    expect(g.said()).toEqual([]);
  });

  it("words typed in one tick with an arrival stand, whichever came first, and the port asks for a title an arrival reached behind them; CONTROL a plain landing sends nothing", async () => {
    const g = await glass();
    g.snapshot("one", 1, 1, []);
    g.change({ title: "Page", fields: { text: "peer" } });
    await g.flush();
    g.change({ title: "Page", fields: { text: "next" } });
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.flush();
    expect([g.text("Page"), g.said()]).toEqual(["local", []]);
    g.wiki.setTiddler({ title: "Page", text: "local still" });
    g.change({ title: "Page", fields: { text: "peer again" } });
    expect(g.text("Page")).toBe("local still");
    await g.flush();
    expect([g.text("Page"), g.loads()]).toEqual(["local still", ["Page"]]);
  });

  it("a landed record whose fields TW5 normalizes reads as no hand's edit: the next arrival of the same tick shows at once; CONTROL a real local edit sets it by", async () => {
    const g = await glass();
    const lesson = (text: string, modified: string) => ({ title: "Lesson", fields: { text, tags: "Lesson [[Unit 3]]", modified, list: "[[Other Page]] Next" } });
    g.snapshot("first", 1, 1, [lesson("body", "20250101000000000")]);
    g.change(lesson("peer body", "20250102000000000"));
    expect(g.text("Lesson")).toBe("peer body");
    await g.flush();
    expect(g.said()).toEqual([]);
    g.wiki.setTiddler({ title: "Lesson", text: "local edit", tags: "Lesson" });
    g.change(lesson("a later peer", "20250103000000000"));
    expect(g.text("Lesson")).toBe("local edit");
  });
});
