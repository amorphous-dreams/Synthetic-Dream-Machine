/**
 * unsent-writes — THE WRITES THIS PAGE STILL OWES THE HOUSE, kept where the next page finds them.
 *
 * The page's vessel and its wiki islands run in workers the page built, and they end with the page. A write crosses a tick of
 * the wiki, two worker hops and the island's own rest before `port:written` answers it; a reload, a closed tab or a tab the
 * phone ends inside that road took the write with it. So the port adaptor keeps each title's word here in the turn the store
 * takes it (`GlassJournal`, `glass-port-adaptor.ts`), drops it at the island's answer, and the next page sends what still rests.
 * A write the house refused rests with its code (`refused`) and the titles refused beside it (`beside`): the next page shows it and
 * sends it at a person's word alone. A refused save too large for the store keeps a small entry with no words (`lost`, their weight in
 * bytes), so the next page still says which tiddler the house refused and that its words left with the page.
 *
 * THE STORE: `localStorage`, since a write to it completes in the turn that asks, with no event to wait on. One key holds one
 * title's latest word: `lares:unsent:<tab>:<wiki>:<title>`.
 *
 * WHOSE WRITES A PAGE SENDS. Each tab names itself once (`sessionStorage`, which a reload and a restored tab keep) and holds a
 * Web Lock under that name for its document's life. A page sends its own tab's writes: the document that kept them ended when
 * this one loaded. It also takes the writes of every tab whose lock nobody holds or asks for: that tab ended, with or without a
 * `pagehide`. A tab that still lives keeps its own, since its newer word may already ride its port. No clock reads here.
 *
 * WHAT THIS LEAVES OPEN, each by name: a browser that withholds `localStorage` keeps no write (the core's unload warning still
 * stands); an unanswered word past the storage quota rests nowhere, and its earlier word leaves the store too, since a stale word
 * sent later would overwrite a newer one, and no next page knows whether the house took it; a browser without Web Locks sends its own tab's writes and takes no other's; a
 * duplicated tab shares its twin's name until one of them reloads.
 */
import type { GlassJournal } from "@lararium/tw5/page";

const PREFIX = "lares:unsent:";
const TAB_KEY = "lares:unsent-tab";
const TAKE_LOCK = "lares:unsent-take";
const tabLock = (tab: string): string => `lares:unsent-tab:${tab}`;

type Kept = ReturnType<GlassJournal["read"]>[number];

/** The few lock calls this module makes, as `navigator.locks` offers them. */
export interface UnsentLocks {
  request(name: string, callback: () => unknown): Promise<unknown>;
  query(): Promise<{ held?: ReadonlyArray<{ name?: string }>; pending?: ReadonlyArray<{ name?: string }> }>;
}
export interface UnsentWritesEnv {
  /** The stores, each read through a call: a browser that withholds one throws at the read. */
  readonly local: () => Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;
  readonly session: () => Pick<Storage, "getItem" | "setItem">;
  readonly locks: UnsentLocks | undefined;
  readonly mint: () => string;
}

const NONE: GlassJournal = { read: () => [], keep: () => {}, drop: () => {} };
const keyOf = (tab: string, wiki: string, title: string): string => `${PREFIX}${tab}:${encodeURIComponent(wiki)}:${title}`;
/** A key's tab, wiki and title; null for a key of another shape. Neither a tab's name nor an encoded wiki word holds a colon. */
const partsOf = (key: string): { tab: string; wiki: string; title: string } | null => {
  if (!key.startsWith(PREFIX)) return null;
  const tabEnd = key.indexOf(":", PREFIX.length), wikiEnd = tabEnd < 0 ? -1 : key.indexOf(":", tabEnd + 1);
  if (wikiEnd < 0) return null;
  try { return { tab: key.slice(PREFIX.length, tabEnd), wiki: decodeURIComponent(key.slice(tabEnd + 1, wikiEnd)), title: key.slice(wikiEnd + 1) }; } catch { return null; }
};
const recordOf = (text: string | null, title: string): Kept | null => {
  try {
    const read = JSON.parse(text ?? "null") as { fields?: unknown; tombstone?: unknown; mode?: unknown; from?: unknown; refused?: unknown; beside?: unknown; lost?: unknown } | null;
    if (!read || typeof read.fields !== "object" || read.fields === null || Object.values(read.fields).some((value) => typeof value !== "string")) return null;
    const { refused, beside, lost, ...record } = read;
    return { ...(record as Kept), title, ...(typeof refused === "string" ? { refused } : {}), ...(Array.isArray(beside) ? { beside: beside.filter((other) => typeof other === "string") } : {}), ...(typeof lost === "number" ? { lost } : {}) };
  } catch { return null; }
};

/** One journal per wiki, and every edit this tab still holds, by the wiki it names (`left`): the line lists those of a wiki no port here serves. */
export interface UnsentWrites {
  (wiki: string): GlassJournal;
  left(): { readonly wiki: string; readonly title: string; readonly refused?: string }[];
}
/**
 * Stand the page's unsent writes: name this tab, hold its lock, take what ended tabs left, and answer one journal per wiki.
 * It never rejects: a browser that withholds a store answers journals that keep nothing.
 */
export async function standUnsentWrites(env: UnsentWritesEnv = {
  local: () => localStorage, session: () => sessionStorage, mint: () => crypto.randomUUID(),
  locks: typeof navigator === "undefined" ? undefined : navigator.locks as unknown as UnsentLocks | undefined,
}): Promise<UnsentWrites> {
  let local: ReturnType<UnsentWritesEnv["local"]>;
  try { local = env.local(); local.getItem(TAB_KEY); } catch { return Object.assign(() => NONE, { left: () => [] }); }
  const keys = (): string[] => { try { return Array.from({ length: local.length }, (_, i) => local.key(i) ?? "").filter((key) => key.startsWith(PREFIX)); } catch { return []; } };
  const remove = (key: string): void => { try { local.removeItem(key); } catch { /* a store that refuses the removal keeps the word; its next page sends it */ } };
  let tab: string | null = null;
  try { tab = env.session().getItem(TAB_KEY); } catch { /* no tab store: this document names itself afresh, and the take below finds its earlier words */ }
  if (tab === null) { tab = env.mint(); try { env.session().setItem(TAB_KEY, tab); } catch { /* as above */ } }
  const mine = tab;
  if (env.locks) {
    const locks = env.locks;
    try {
      // This document lives: held or still asked for, the lock says so until the document ends. The request never settles.
      void locks.request(tabLock(mine), () => new Promise(() => {})).catch(() => {});
      // One tab takes at a time, so two loading tabs never both send an ended tab's write.
      await locks.request(TAKE_LOCK, async () => {
        const said = await locks.query();
        const live = new Set([...(said.held ?? []), ...(said.pending ?? [])].map((lock) => lock.name));
        for (const key of keys()) {
          const at = partsOf(key);
          if (!at || at.tab === mine || live.has(tabLock(at.tab))) continue;
          const own = keyOf(mine, at.wiki, at.title);
          // This tab's own word of the title stands over an ended tab's: the order between the two reads from no clock.
          try { if (local.getItem(own) === null) local.setItem(own, local.getItem(key) ?? ""); } catch { continue; }
          remove(key);
        }
      });
    } catch { /* a lock manager that refuses leaves each ended tab's words where they rest */ }
  }
  const left: UnsentWrites["left"] = () => keys().flatMap((key) => {
    const at = partsOf(key);
    if (!at || at.tab !== mine) return [];
    let record: Kept | null = null;
    try { record = recordOf(local.getItem(key), at.title); } catch { /* unreadable: its wiki's own read drops it */ }
    return record ? [{ wiki: at.wiki, title: at.title, ...(record.refused === undefined ? {} : { refused: record.refused }) }] : [];
  });
  return Object.assign((wiki: string): GlassJournal => ({
    read(): Kept[] {
      const kept: Kept[] = [];
      for (const key of keys()) {
        const at = partsOf(key);
        if (!at || at.tab !== mine || at.wiki !== wiki) continue;
        let record: Kept | null = null;
        try { record = recordOf(local.getItem(key), at.title); } catch { /* unreadable: it leaves below */ }
        if (record) kept.push(record); else remove(key);
      }
      return kept;
    },
    keep(record): void {
      const key = keyOf(mine, wiki, record.title);
      const text = JSON.stringify(record);
      // A word the store refuses (its quota) rests nowhere, and the title's earlier word leaves with it. A refusal still leaves its trace.
      try { local.setItem(key, text); } catch {
        remove(key);
        if (record.refused === undefined || record.tombstone) return;
        try { local.setItem(key, JSON.stringify({ ...record, fields: {}, lost: record.lost ?? new TextEncoder().encode(text).length })); } catch { /* a store with no room for one line keeps none */ }
      }
    },
    drop(title): void { remove(keyOf(mine, wiki, title)); },
  }), { left });
}
