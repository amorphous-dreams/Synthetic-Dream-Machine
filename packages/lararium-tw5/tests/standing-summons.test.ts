/**
 * standing-summons: a load raises no change, so a direct call reads what stood at the load (`standing-readers.ts`). The router
 * fires each stored summons once and lays its answer beside it; kilo's lending delivers what stood ahead of the grant.
 */
import { afterEach, describe, expect, test } from "vitest";
import { papaloheMsgTitle, startup as routerStartup } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { readStanding } from "../src/standing-readers.js";
import { STREAM_STAGE } from "../src/msg-log.js";

type Fields = Record<string, unknown>;
const SUMMONS = "lar:///t/button";
const summons = (more: Fields = {}): Fields => ({ title: SUMMONS, verb: "MOVE", listenable: "Pressed", "lares-dispatch": "1", "arg-target": "hearth", ...more });
const ANSWER = papaloheMsgTitle({ fromUri: SUMMONS, toUri: SUMMONS, listenable: "Pressed", subscribable: "MOVE" });

/** One load of a wiki over `store`; `heard: false` stands an engine whose verse events nobody hears. */
function load(store: Map<string, Fields>, heard = true) {
  const fired: Fields[] = [], listeners: Array<(c: Fields) => void> = [];
  let changedTiddlers: Fields = {};
  const wiki = {
    eventListeners: heard ? { "tm-verse-event": [() => {}] } : {},
    get changedTiddlers() { return changedTiddlers; },
    filterTiddlers: (filter: string) => {
      const prefix = /^\[prefix\[(.*?)\]/.exec(filter)?.[1] ?? "", has = [...filter.matchAll(/has\[(.*?)\]/g)].map((m) => m[1]!);
      return [...store.keys()].filter((t) => t.startsWith(prefix) && has.every((f) => store.get(t)![f]));
    },
    getTiddler: (t: string) => (store.has(t) ? { fields: store.get(t)! } : undefined),
    getTiddlerText: (t: string) => store.get(t)?.["text"] as string | undefined,
    addTiddler: (f: Fields) => { store.set(String(f["title"]), { ...f }); changedTiddlers[String(f["title"])] = { modified: true }; },
    deleteTiddler: (t: string) => { store.delete(t); },
    addEventListener: (type: string, fn: (c: Fields) => void) => { if (type === "change") listeners.push(fn); },
    dispatchEvent: (_type: string, event: Fields) => { fired.push(event); },
  };
  const lares: Fields = {};
  (globalThis as { $tw?: unknown }).$tw = { wiki, lares };
  routerStartup();
  const tell = (): void => { while (Object.keys(changedTiddlers).length) { const c = changedTiddlers; changedTiddlers = {}; for (const l of listeners) l(c); } };
  return { wiki, fired, tell, standing: () => { readStanding({ lares }); } };
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("a stored summons", () => {
  test("fires once, and the next load reads its answer; its next words fire again", () => {
    const store = new Map([[SUMMONS, summons()]]);
    const first = load(store);
    first.standing(); first.tell();
    expect(first.fired).toEqual([expect.objectContaining({ uri: SUMMONS, verb: "MOVE", listenable: "Pressed", args: { target: "hearth" } })]);
    expect(store.get(ANSWER)).toMatchObject({ "msg-from": SUMMONS, "msg-to": SUMMONS });

    // The save stamps its bag on the summons; the same summons still reads as answered.
    store.set(SUMMONS, summons({ "$origin-bag": "wikis/home" }));
    const second = load(store);
    second.standing(); second.tell();
    expect(second.fired).toEqual([]);

    store.set(SUMMONS, summons({ "arg-target": "garden" }));
    const third = load(store);
    third.standing(); third.tell();
    expect(third.fired).toHaveLength(1);
  });

  test("one that fired on its own change stays spent at the next load; the same press made again fires again", () => {
    const store = new Map<string, Fields>();
    const live = load(store);
    live.wiki.addTiddler(summons()); live.tell();
    live.wiki.addTiddler(summons()); live.tell();
    expect(live.fired).toHaveLength(2);
    const next = load(store);
    next.standing(); next.tell();
    expect(next.fired).toEqual([]);
  });

  test("written as the seed stands, it fires on its own change alone", () => {
    const at = load(new Map());
    at.wiki.addTiddler(summons());
    at.standing(); at.tell();
    expect(at.fired).toHaveLength(1);
  });

  test("an engine nobody hears spends no summons, and a volatile summons keeps no answer", () => {
    const store = new Map([[SUMMONS, summons()]]);
    const unheard = load(store, false);
    unheard.standing(); unheard.tell();
    expect([unheard.fired, store.has(ANSWER)]).toEqual([[], false]);
    const store2 = new Map<string, Fields>(), glass = load(store2);
    glass.wiki.addTiddler(summons({ title: "lar:///lararium.local.vm/verb/MOVE" })); glass.tell();
    expect(glass.fired).toHaveLength(1);
    expect([...store2.keys()]).toEqual(["lar:///lararium.local.vm/verb/MOVE"]);
  });
});

test("the grant's lending delivers a hand's msg that stood ahead of it, once", () => {
  const entry = `${STREAM_STAGE}iris-sprite-awakens-0123abcd-a-word`;
  const store = new Map<string, Fields>([[entry, { title: entry, stream: "iris-sprite-awakens", to: "vulcan-sprite-awakens", note: "a word" }]]);
  const { wiki, tell } = load(store);
  let granted = false;
  const kilo = standKilo(wiki as unknown as KiloTw5Wiki, { triad: () => granted });
  const msgs = (): string[] => [...store.keys()].filter((t) => t.includes("/msg/hear/"));
  kilo.readStanding(); tell();
  expect(msgs()).toEqual([]);
  granted = true;
  kilo.deliverAll(); tell();
  expect(msgs()).toHaveLength(1);
  const laid = store.get(msgs()[0]!);
  kilo.deliverAll(); tell();
  expect(store.get(msgs()[0]!)).toBe(laid);
});
