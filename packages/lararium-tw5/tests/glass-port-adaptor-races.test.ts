import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump } from "./record-port-real-rig.js";

async function glass(width: "full" = "full") {
  const wiki = await bootTestWiki();
  const sent: any[] = [];
  const listeners = new Set<(msg: any) => void>();
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler,
    transport: { send(msg) { sent.push(msg); }, onMessage(listener) {
      listeners.add(listener); return () => { listeners.delete(listener); };
    } }, portId: "p", wikiUri: "wiki", actor: "me", width });
  const deliver = (msg: any) => { for (const listener of listeners) listener({ portId: "p", ...msg }); };
  const snapshot = (_id: string, i: number, n: number, records: any[]) =>
    deliver({ type: "port:snapshot", i, n, records });
  const change = (record: any) =>
    deliver({ type: "port:changes", entries: [record] });
  /** The island's answer to one write: each title whole, or whole and refused. */
  const answer = (...records: any[]) => deliver({ type: "port:written", records });
  const writes = () => sent.filter(msg => msg.type === "port:write");
  const text = (title: string) => wiki.wiki.getTiddler(title)?.fields.text;
  return { wiki, sent, adaptor, deliver, snapshot, change, answer, writes, text, flush: pump };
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

  it("reset reopens and replays an unsettled edit; CONTROL changes still land", async () => {
    const g = await glass();
    g.snapshot("first", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    await g.flush();
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.flush();
    expect(g.writes()).toHaveLength(1);
    g.deliver({ type: "port:reset", reason: "island-restarted" });
    expect(g.sent.filter(msg => msg.type === "port:open")).toHaveLength(2);
    expect(g.sent.at(-1)?.type).toBe("port:open");
    expect(g.text("Page")).toBe("local");
    g.snapshot("fresh", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    await g.flush();
    expect(g.text("Page")).toBe("local");
    expect(g.writes()).toHaveLength(2);
    g.change({ title: "Peer", fields: { text: "peer" } });
    await g.flush();
    expect(g.text("Peer")).toBe("peer");
  });

  it("a refused edit stays on screen, and a second tab's landing shows over it never; the next edit goes anew", async () => {
    const g = await glass();
    g.snapshot("one", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    await g.flush();
    g.wiki.setTiddler({ title: "Page", text: "same" }); await g.flush();
    g.change({ title: "Page", fields: { text: "peer" } }); await g.flush();
    g.wiki.setTiddler({ title: "Page", text: "same" }); await g.flush();
    const refused = { title: "Page", fields: { text: "peer" }, refused: "edits-not-granted" };
    g.answer(refused);
    expect([g.text("Page"), g.adaptor.unkeptDrafts()], "a later write of the title still waits").toEqual(["same", []]);
    g.answer(refused);
    expect([g.text("Page"), g.adaptor.unkeptDrafts()]).toEqual(["same", ["Page"]]);
    g.change({ title: "Page", fields: { text: "peer again" } });
    expect(g.text("Page")).toBe("same");
    g.wiki.setTiddler({ title: "Page", text: "more" }); await g.flush();
    g.answer({ title: "Page", fields: { text: "more" } });
    expect(g.adaptor.unkeptDrafts()).toEqual([]);
  });



  it("a bag's arriving tiddler lands from the island and never crosses back; a whole snapshot without it retires it; CONTROL another `$:/temp` title stays the page's own", async () => {
    const g = await glass(), arriving = "$:/temp/lares/arriving/lar:///ha.ka.ba/bags/herm";
    g.wiki.setTiddler({ title: "$:/temp/own", text: "the page's" });
    g.snapshot("one", 1, 1, [{ title: arriving, fields: { bag: "lar:///ha.ka.ba/bags/herm", list: "Page", text: "One page has not arrived." } }, { title: "$:/temp/own", fields: { text: "the island's" } }]);
    await g.flush();
    expect([g.wiki.wiki.getTiddler(arriving)?.fields.bag, g.text("$:/temp/own")]).toEqual(["lar:///ha.ka.ba/bags/herm", "the page's"]);
    g.wiki.setTiddler({ title: arriving, text: "typed here" });
    await g.flush();
    expect(g.writes()).toHaveLength(0);
    g.change({ title: arriving, fields: { bag: "lar:///ha.ka.ba/bags/herm", list: "Page Other", text: "2 pages have not arrived." } });
    await g.flush();
    expect(g.text(arriving)).toBe("2 pages have not arrived.");
    g.snapshot("two", 1, 1, []);
    await g.flush();
    expect([g.wiki.wiki.getTiddler(arriving), g.text("$:/temp/own")]).toEqual([undefined, "the page's"]);
    expect(g.writes()).toHaveLength(0);
  });

  it("same-tick landing preserves a local edit; CONTROL plain landing sends no write", async () => {
    const g = await glass();
    g.snapshot("one", 1, 1, []);
    g.change({ title: "Page", fields: { text: "peer" } });
    await g.flush();
    expect(g.writes()).toHaveLength(0);
    g.change({ title: "Page", fields: { text: "next" } });
    g.wiki.setTiddler({ title: "Page", text: "local" });
    await g.flush();
    expect(g.writes().at(-1)?.records[0].fields.text).toBe("local");
  });

  it("a landed record whose fields TW5 normalizes never echoes back as a local edit; CONTROL a real local edit still posts", async () => {
    const g = await glass();
    g.snapshot("first", 1, 1, [{ title: "Lesson", fields: { text: "body", tags: "Lesson [[Unit 3]]", modified: "20250101000000000", list: "[[Other Page]] Next" } }]);
    await g.flush();
    expect(g.writes()).toEqual([]);
    g.change({ title: "Lesson", fields: { text: "peer body", tags: "Lesson [[Unit 3]]", modified: "20250102000000000" } });
    await g.flush();
    expect(g.writes()).toEqual([]);
    g.wiki.setTiddler({ title: "Lesson", text: "local edit", tags: "Lesson" });
    await g.flush();
    expect(g.writes()).toHaveLength(1);
  });

  it("an adaptor over a port the boot already opened sends no open, holds the booted records as landed, and lands the held ones; CONTROL a fresh adaptor opens", async () => {
    const wiki = await bootTestWiki();
    wiki.setTiddler({ title: "Booted", text: "from the handoff" });
    await pump();
    const sent: any[] = [];
    const listeners = new Set<(msg: any) => void>();
    const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler,
      transport: { send(msg) { sent.push(msg); }, onMessage(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; } },
      portId: "p", wikiUri: "wiki", actor: "me", width: "full",
      opened: { preloaded: [{ title: "Booted", fields: { text: "from the handoff" } }], held: [{ title: "Held", fields: { text: "inert" } }] } });
    await pump();
    expect(sent.filter(msg => msg.type === "port:open")).toEqual([]);
    expect(sent.filter(msg => msg.type === "port:write")).toEqual([]);          // neither the booted record nor the held landing posts itself
    expect(wiki.wiki.getTiddler("Held")?.fields.text).toBe("inert");
    // A whole snapshot that lacks the booted title drops it: the adaptor held it as landed.
    for (const listener of listeners) listener({ type: "port:snapshot", portId: "p", i: 1, n: 1, records: [] });
    await pump();
    expect(wiki.wiki.getTiddler("Booted")).toBeUndefined();
    adaptor.close();
    const g = await glass();
    expect(g.sent.filter(msg => msg.type === "port:open")).toHaveLength(1);       // CONTROL
  });




  it("a save the island kept as typed fires no peer edit", async () => {
    const g = await glass();
    g.snapshot("first", 1, 1, [{ title: "Page", fields: { text: "base" } }]);
    await g.flush();
    let peers = 0; g.adaptor.onPeerEdit(() => peers++);
    g.wiki.setTiddler({ title: "Page", text: "saved" }); await g.flush();
    g.answer({ title: "Page", fields: { text: "saved" } });
    await g.flush();
    expect(peers).toBe(0);
    expect(g.text("Page")).toBe("saved");
  });
});
