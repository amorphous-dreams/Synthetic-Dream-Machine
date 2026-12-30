/**
 * A TIDDLER PAST ONE SYNC MESSAGE rests in the house and reaches no other device: the port adaptor lists it under
 * `SAVING_PREFIX`, on every page that shows it, until it shrinks.
 */
import { afterEach, describe, expect, it } from "vitest";
import { makeGlassPortAdaptor, SAVING_PREFIX } from "../src/glass-port-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { pump, realPort, WORKING } from "./record-port-real-rig.js";

type Rig = Awaited<ReturnType<typeof realPort>>;
const opened: Rig[] = [];
afterEach(async () => { for (const rig of opened.splice(0)) await rig.close(); });

/** One page over an island: a fresh store and a fresh adaptor, on `rig` where an earlier page stood there. */
async function page(portId: string, rig?: Rig) {
  const island = rig ?? await realPort({}, await bootTestWiki());
  if (!rig) opened.push(island);
  const wiki = await bootTestWiki();
  const listeners = new Set<(msg: any) => void>();
  let delivered = island.messages.length;
  const adaptor = makeGlassPortAdaptor({ wiki: wiki.wiki, Tiddler: wiki.$tw.Tiddler, portId, wikiUri: "wiki", actor: portId, width: "full",
    transport: { send(msg: { type: string; [key: string]: unknown }) { void island.send(msg as never); }, onMessage(listener: (msg: any) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; } } });
  const settle = async () => { for (let i = 0; i < 6; i++) { await pump(); const batch = island.messages.slice(delivered); delivered = island.messages.length; for (const msg of batch) for (const listener of listeners) listener(msg); } await pump(); };
  await settle();
  /** The house rests a tiddler, whichever hand wrote it. */
  const add = (title: string, text: string): Promise<unknown> => island.composite.put({ tiddler: { title, text } }, { kind: "tw-local", instanceId: "hand" }, { bag: WORKING });
  const text = (title: string): string | null => wiki.wiki.tiddlerExists(title) ? wiki.wiki.getTiddlerText(title) ?? null : null;
  /** What the wiki lists as staying on this vessel. */
  const says = (): string[] => (wiki.wiki.filterTiddlers(`[all[tiddlers]prefix[${SAVING_PREFIX}]sort[]]`) as string[]).map((at) => {
    const f = wiki.wiki.getTiddler(at)!.fields as Record<string, string>;
    return `${f["saving-title"]}: ${f["state"]}`;
  });
  return { rig: island, adaptor, settle, add, text, says };
}

describe.skipIf(wikiSkip)(`a tiddler past one sync message${skipNote}`, () => {
  it("says it stays here, on this page and the next, until it shrinks; CONTROL: one of 3 MB says nothing", async () => {
    const p = await page("p");
    await p.add("Picture", "x".repeat(3 * 1024 * 1024)); await p.add("Tome", "x".repeat(17 * 1024 * 1024));
    await p.settle();
    expect(p.adaptor.quiescent()).toBe(true);
    expect(p.says()).toEqual(["Tome: here"]);
    const q = await page("q", p.rig);
    await q.settle();
    expect([q.text("Tome")?.length, q.says()]).toEqual([17 * 1024 * 1024, ["Tome: here"]]);
    await q.add("Tome", "short now");
    await q.settle(); await p.settle();
    expect([q.says(), p.says(), p.text("Tome")]).toEqual([[], [], "short now"]);
  });
});
