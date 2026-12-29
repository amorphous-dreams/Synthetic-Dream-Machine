/**
 * leave-the-walk: a listener that leaves from inside a change event costs its neighbour nothing, and hears nothing more itself.
 */
import { describe, expect, it } from "vitest";
import { hearChanges } from "../src/leave-the-walk.js";

type Changes = Record<string, unknown>;

/** The core's own walk: the live list, by index. */
function wikiOf(): { listeners: ((c: Changes) => void)[]; addEventListener(t: "change", l: (c: Changes) => void): void; removeEventListener(t: "change", l: (c: Changes) => void): void; say(c: Changes): void } {
  const listeners: ((c: Changes) => void)[] = [];
  return {
    listeners,
    addEventListener: (_type, listener) => { listeners.push(listener); },
    removeEventListener: (_type, listener) => { const at = listeners.indexOf(listener); if (at >= 0) listeners.splice(at, 1); },
    say(changes) { for (let i = 0; i < listeners.length; i++) listeners[i]!(changes); },
  };
}

describe("hearChanges", () => {
  it("lets the next listener hear the batch in which one leaves", async () => {
    const wiki = wikiOf(), heard: string[] = [];
    const leave = hearChanges<Changes>(wiki, () => { heard.push("first"); leave(); });
    hearChanges<Changes>(wiki, () => { heard.push("second"); });
    wiki.say({ a: 1 });
    expect(heard).toEqual(["first", "second"]);
    await Promise.resolve();
    expect(wiki.listeners).toHaveLength(1);
  });

  it("hears nothing after it leaves, even while its place in the list still stands", () => {
    const wiki = wikiOf(), heard: string[] = [];
    const leave = hearChanges<Changes>(wiki, () => { heard.push("late"); });
    leave();
    expect(wiki.listeners).toHaveLength(1);
    wiki.say({ a: 1 });
    expect(heard).toEqual([]);
  });

  it("leaves where the sandbox holds no queueMicrotask", async () => {
    const kept = globalThis.queueMicrotask;
    try {
      (globalThis as { queueMicrotask?: unknown }).queueMicrotask = undefined;
      const wiki = wikiOf();
      hearChanges<Changes>(wiki, () => {})();
      await Promise.resolve();
      expect(wiki.listeners).toHaveLength(0);
    } finally { globalThis.queueMicrotask = kept; }
  });
});
