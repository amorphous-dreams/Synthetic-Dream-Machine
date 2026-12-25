import { describe, expect, it } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort } from "./record-port-real-rig.js";

/**
 * A SEAT MOVES UNDER AN OPEN GLASS WITH ONE EDIT UNANSWERED. Two real port handlers stand in turn over one store: the old island,
 * then the new one, whose write ledger starts empty. The old one may have taken the edit and lost its receipt on the way out.
 */
async function moved(o: { taken: boolean; then?: string; erase?: boolean }) {
  const wiki = await bootTestWiki();
  const old = await realPort();
  await old.defaultStore.put({ tiddler: { title: "Page", text: "base", caption: "c" }, meta: {} }, { kind: "local" } as never);
  const next = await realPort({}, undefined, { composite: old.composite });
  const landings: Array<string | null> = [];
  let serial = 0;
  const link = (port: typeof old, portId: string, lost: () => boolean) => {
    const listeners = new Set<(msg: any) => void>();
    let read = 0, queue = Promise.resolve();
    const drain = () => { for (; read < port.messages.length; read++) { const msg = port.messages[read] as any; if (!(lost() && msg.type !== "port:snapshot")) for (const l of [...listeners]) l(msg); } };
    const placed: any[] = [];
    return { placed, idle: async () => { for (let i = 0; i < 4; i++) { await queue; await pump(); drain(); } },
      options: { wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId, wikiUri: "wiki", actor: "me", width: "full" as const, mintTx: () => `tx-${++serial}`,
        transport: { send(msg: any) { placed.push(msg); if (msg.type === "port:write" && lost() && !o.taken) return; queue = queue.then(() => port.send(msg)).then(drain); },
          onMessage(l: (msg: any) => void) { listeners.add(l); return () => { listeners.delete(l); }; } } } };
  };
  let leaving = false;
  const a = link(old, "a", () => leaving), b = link(next, "b", () => false);
  const first = makeGlassPortAdaptor(a.options);
  await a.idle();
  old.composite.subscribe((change) => { if (change.title === "Page") landings.push((change.record?.tiddler as { text?: string } | undefined)?.text ?? null); });
  leaving = true;                                                              // from here the old island's words are lost
  if (o.erase) wiki.wiki.deleteTiddler("Page"); else wiki.wiki.addTiddler(new wiki.$tw.Tiddler({ title: "Page", text: "mine" }));
  await a.idle();
  if (o.then) { wiki.wiki.addTiddler(new wiki.$tw.Tiddler({ title: "Page", text: o.then })); await a.idle(); }
  expect(first.pendingWrites()).toHaveLength(1);
  expect(landings).toEqual(o.taken ? [o.erase ? null : "mine"] : []);
  const kept = { adopt: first.pendingWrites(), inheritTags: first.tagImages(), inheritDeferred: first.deferredTitles(), inheritLanded: first.landedTitles() };
  first.close();
  const second = makeGlassPortAdaptor({ ...b.options, ...kept });
  await b.idle();
  const reading = { landings, writes: b.placed.filter((m) => m.type === "port:write").map((m) => m.txId), quiet: second.quiescent(), text: wiki.wiki.getTiddler("Page")?.fields["text"] };
  second.close(); await b.idle(); await old.close(); await next.close();
  return reading;
}

describe.skipIf(!!wikiSkip)(`a glass re-opens over a moved seat${skipNote}`, () => {
  it("an edit the old island took, its receipt lost, goes again whole under its own txId and settles", async () => {
    expect(await moved({ taken: true })).toEqual({ landings: ["mine", "mine"], writes: ["tx-1"], quiet: true, text: "mine" });
  });
  it("CONTROL an edit the old island never took lands once on the new one, under its own txId", async () => {
    expect(await moved({ taken: false })).toEqual({ landings: ["mine"], writes: ["tx-1"], quiet: true, text: "mine" });
  });
  it("words typed behind an edit that landed go out after it, and the screen keeps them", async () => {
    expect(await moved({ taken: true, then: "mine, more" })).toEqual({ landings: ["mine", "mine", "mine, more"], writes: ["tx-1", "tx-2"], quiet: true, text: "mine, more" });
  });
  it("an erasure lands once either way", async () => {
    expect(await moved({ taken: true, erase: true })).toEqual({ landings: [null], writes: ["tx-1"], quiet: true, text: undefined });
    expect(await moved({ taken: false, erase: true })).toEqual({ landings: [null], writes: ["tx-1"], quiet: true, text: undefined });
  });
});
