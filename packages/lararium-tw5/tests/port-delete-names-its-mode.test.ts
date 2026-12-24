/**
 * A DELETE NAMES ITS MODE ON THE PORT, over a real wiki, its shore and two layers: `canon` beneath, `working` above. `reveal`
 * retracts the working record and the canon copy surfaces; `kapae` hides the canon copy, and a later write beneath stays hidden
 * (lar:///ha.ka.ba/lares/api/pono/recipe-layer-model#/delete-reveals-or-shadows).
 */
import { describe, expect, test } from "vitest";
import { makeGlassPortAdaptor } from "../src/glass-port-adaptor.js";
import { transactionDigest } from "../src/record-port-log.js";
import { AtomicMemoryStore } from "./atomic-memory-store.js";
import { ofType, open, pump, realPort } from "./record-port-real-rig.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const foreign = { kind: "tw-local", instanceId: "foreign" } as const;
const rec = (title: string, text: string) => ({ tiddler: { title, text } });

async function layered(o: { top?: string; below?: string }) {
  const engine = await bootTestWiki(), r = await realPort({}, engine), canon = new AtomicMemoryStore("canon");
  await r.composite.addLayer({ bagId: "canon", store: canon, writable: false }, 0);
  if (o.below !== undefined) await canon.put(rec("Map", o.below), foreign);
  if (o.top !== undefined) await r.defaultStore.put(rec("Map", o.top), foreign);
  await pump();
  let tx = 0;
  const leave = async (mode: "reveal" | "kapae") => {
    await r.send({ type: "port:write", portId: "p", txId: `t${++tx}`, records: [{ title: "Map", fields: {}, tombstone: true, mode }] });
    await pump();
    return ofType(r.messages, "port:written").at(-1)!;
  };
  const working = async () => { const held = await r.defaultStore.get("Map"); return held === null ? "absent" : held.meta?.deleted ? "kapae" : held.tiddler.text; };
  const entries = () => ofType(r.messages, "port:changes").flatMap((m) => m.entries).filter((e) => e.title === "Map").map((e) => e.deleted ? "gone" : e.fields["text"]);
  return { ...r, engine, canon, leave, working, entries, shows: () => engine.$tw.wiki.getTiddlerText("Map") };
}

describe.skipIf(!!wikiSkip)(`a delete names its mode on the port${skipNote}`, () => {
  test("port-reveal-surfaces-the-lower-copy: the working record retracts, the wiki and every port read the canon copy", async () => {
    const r = await layered({ top: "mine", below: "canon" });
    await r.send(open);
    expect(await r.leave("reveal")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["absent", "canon", ["canon"]]);
    await r.close();
  });

  test("port-kapae-hides-the-lower-copy, and a later write beneath stays hidden from the wiki and from every port", async () => {
    const r = await layered({ top: "mine", below: "canon" });
    await r.send(open);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["kapae", undefined, ["gone"]]);
    await r.canon.put(rec("Map", "canon, added again"), foreign);
    await pump();
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["kapae", undefined, ["gone"]]);
    await r.close();
  });

  test("port-kapae-over-nothing-beneath still stands, so the sender's word decides and never the layers", async () => {
    const r = await layered({ top: "mine" });
    await r.send(open);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect(await r.working()).toBe("kapae");
    await r.close();
  });

  test("port-reveal-refuses-a-lower-record: where the topmost record rests beneath the layer this page writes, nothing moves; CONTROL: a kapae hides it, and a title no layer holds leaves quietly", async () => {
    const r = await layered({ below: "canon" });
    await r.send(open);
    expect(await r.leave("reveal")).toMatchObject({ status: "refused", reason: "reveal-top-unwritable" });
    expect([await r.working(), r.shows(), r.entries()]).toEqual(["absent", "canon", []]);
    expect(await r.leave("kapae")).toMatchObject({ status: "applied" });
    expect([await r.working(), r.shows()]).toEqual(["kapae", undefined]);
    await r.close();
    const none = await layered({});
    await none.send(open);
    expect(await none.leave("reveal")).toMatchObject({ status: "applied" });
    await none.close();
  });

  test("port-digest-reads-the-mode: one txId never carries both acts", () => {
    const of = (mode: "reveal" | "kapae") => transactionDigest([{ title: "Map", fields: {}, tombstone: true, mode }]);
    expect(of("reveal")).not.toBe(of("kapae"));
  });

  test("a page's own delete shows the copy beneath, and its hide leaves the page without one", async () => {
    const r = await layered({ top: "mine", below: "canon" }), page = await bootTestWiki();
    const listeners = new Set<(msg: any) => void>();
    let read = 0, serial = 0, queue = Promise.resolve();
    const drain = () => { for (; read < r.messages.length; read++) for (const listener of [...listeners]) listener(r.messages[read]); };
    const idle = async () => { for (let i = 0; i < 4; i++) { await pump(); await queue; drain(); } };
    const glass = makeGlassPortAdaptor({ wiki: page.wiki as never, Tiddler: page.$tw.Tiddler as never, portId: "g", wikiUri: "wiki", actor: "me", width: "full", mintTx: () => `tx-${++serial}`,
      transport: { send(msg) { queue = queue.then(() => r.send(msg as { type: string })).then(drain); }, onMessage(l) { listeners.add(l); return () => { listeners.delete(l); }; } } });
    await idle();
    expect(page.wiki.getTiddlerText("Map")).toBe("mine");
    page.wiki.deleteTiddler("Map");
    await idle();
    expect([page.wiki.getTiddlerText("Map"), await r.working()]).toEqual(["canon", "absent"]);
    const raised = glass.raiseKapae("Map");
    await idle();
    expect(await raised).toMatchObject({ status: "answered" });
    expect([page.wiki.getTiddlerText("Map"), await r.working(), r.shows()]).toEqual([undefined, "kapae", undefined]);
    glass.close(); await idle(); await r.close();
  });
});
