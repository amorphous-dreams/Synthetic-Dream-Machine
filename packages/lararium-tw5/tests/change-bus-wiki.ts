import type { TiddlerFields } from "../src/deserializer.js";
import type { wikiMemeSink } from "../src/place-meme.js";

export type Changes = Record<string, { modified?: boolean; deleted?: boolean }>;

/** The smallest wiki with a change bus: every write and delete dispatches `change` on a microtask. */
export function fakeWiki() {
  const store = new Map<string, TiddlerFields>();
  const listeners: Array<(c: Changes) => void> = [];
  let pending: Changes = {};
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    const changes = pending;
    pending = {};
    for (const l of listeners) l(changes);
  };
  const enqueue = (title: string, deleted: boolean) => {
    pending[title] = deleted ? { deleted: true } : { modified: true };
    if (!scheduled) { scheduled = true; queueMicrotask(flush); }
  };
  const face = {
    store,
    allTitles: () => [...store.keys()],
    getTiddler: (t: string) => (store.has(t) ? { fields: store.get(t)! } : undefined),
    addTiddler: (f: TiddlerFields) => { store.set(String(f.title), f); enqueue(String(f.title), false); },
    deleteTiddler: (t: string) => { store.delete(t); enqueue(t, true); },
    addEventListener: (type: string, l: (c: Changes) => void) => { if (type === "change") listeners.push(l); },
  };
  // The sink reads `.fields` alone, so this narrow face stands in for the wiki.
  return face as unknown as Omit<typeof face, "getTiddler"> & Pick<Parameters<typeof wikiMemeSink>[0], "getTiddler">;
}
