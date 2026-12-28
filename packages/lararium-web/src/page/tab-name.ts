/**
 * tab-name — THIS TAB'S NAME: one tab, one name, one lock.
 *
 * The tab's store (`sessionStorage`) carries the name across a reload and a restored tab, and a duplicated tab gets a copy of it.
 * A Web Lock under the name tells the two apart: each document holds its name's lock for its life and asks for a stored name
 * without waiting. A free lock means this document continues that tab. A held one means a twin lives, so this document mints
 * a name of its own, stores it and holds that one. The platform drops a lock with its document, and no clock reads here.
 *
 * The page's hello sends the name as `tabSession` (`vessel-port.ts`), and `unsent-writes.ts` keys its kept writes by it. A
 * browser that withholds either store or locks can tell no reload from a twin: `held` reads false, the hello sends a fresh name
 * each load, and the unsent writes keep the stored one.
 */
const TAB_KEY = "lares:unsent-tab";
export const tabLockName = (tab: string): string => `lares:unsent-tab:${tab}`;

/** The one lock call this module makes, in both shapes `navigator.locks.request` takes. */
export interface TabLocks { request(name: string, ...rest: any[]): Promise<unknown> }
export interface TabNameEnv {
  /** Read through a call: a browser that withholds the store throws at the read. */
  readonly session: () => Pick<Storage, "getItem" | "setItem">;
  readonly locks: TabLocks | undefined;
  readonly mint: () => string;
}
/** The tab's name, and whether this document holds its lock: a held name alone says "this same tab". */
export interface TabClaim { readonly name: string; readonly held: boolean }

/** The names this document already holds, by lock manager: a name it holds itself belongs to no twin. */
const ours = new WeakMap<TabLocks, Set<string>>();
/** Hold `name` for the document's life. False: another document holds it, or the manager refuses. */
const hold = (locks: TabLocks, name: string, ifAvailable: boolean): Promise<boolean> => new Promise<boolean>((resolve, reject) => {
  const granted = (lock: unknown): unknown => {
    if (lock === null) { resolve(false); return undefined; }
    const names = ours.get(locks) ?? new Set<string>();
    ours.set(locks, names.add(name));
    resolve(true);
    return new Promise(() => {}); // never settles: the lock leaves with the document
  };
  void (ifAvailable ? locks.request(tabLockName(name), { ifAvailable: true }, granted) : locks.request(tabLockName(name), () => granted(true))).catch(reject);
});

export async function claimTabName(env: TabNameEnv): Promise<TabClaim> {
  let stored: string | null = null;
  try { stored = env.session().getItem(TAB_KEY); } catch { /* no tab store: this document names itself afresh */ }
  const name = stored ?? env.mint();
  const keep = (word: string): void => { try { env.session().setItem(TAB_KEY, word); } catch { /* as above */ } };
  if (stored === null) keep(name);
  const locks = env.locks;
  if (!locks) return { name, held: false };
  if (ours.get(locks)?.has(name)) return { name, held: true };
  try {
    if (await hold(locks, name, stored !== null)) return { name, held: true };
    const fresh = env.mint();
    keep(fresh);
    return { name: fresh, held: await hold(locks, fresh, false) };
  } catch { return { name, held: false }; } // a manager that refuses tells nothing: the stored word stands
}

const ambient: TabNameEnv = {
  session: () => sessionStorage, mint: () => crypto.randomUUID(),
  locks: typeof navigator === "undefined" ? undefined : navigator.locks as unknown as TabLocks | undefined,
};
let claim: Promise<TabClaim> | null = null;
let said: string | null = null;
/** This document's one claim, shared by every caller. */
export function documentTabClaim(): Promise<TabClaim> {
  return claim ??= claimTabName(ambient).then((own) => { if (own.held) said = own.name; return own; });
}
/**
 * The name this document's hello sends: the held name, as a string once the claim answered and as a promise while it waits.
 * A browser that can hold none answers a fresh name at once.
 */
export function helloTabName(): string | Promise<string> {
  if (said !== null) return said;
  if (!ambient.locks) return ambient.mint();
  try { ambient.session().getItem(TAB_KEY); } catch { return ambient.mint(); }
  return documentTabClaim().then((own) => own.held ? own.name : ambient.mint());
}
