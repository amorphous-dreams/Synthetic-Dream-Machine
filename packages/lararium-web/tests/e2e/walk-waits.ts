/**
 * e2e/walk-waits — A WALK SAYS WHAT IT STILL WAITS ON (no clock decides a walk).
 *
 * A walk waits on states the page names, and a slow machine reaches them late, so nothing here ends a wait. Every half minute a
 * standing wait says its own name and lists what the page still holds: the writes not yet at the vessel
 * (`window.lares.page.unkept()`, and the wikis beside it) and the wait board's standing waits. A hung walk thus names its cause
 * while it hangs.
 *
 * A walk hands each browser context it opens to `reportsWaits`, and leaves `timeout` off its waits or names `LIMIT`.
 */
import type { BrowserContext, Page } from "playwright";
import { named } from "./page-rest.js";

/** The longest wait a timer can hold, some twenty-four days: past the end of any walk. */
export const LIMIT = 2 ** 31 - 1;

/** How long the report listens for a hung page before it says the page answers nothing. */
const ANSWER = 10_000;

interface Reading {
  readonly unkept: readonly string[] | null;
  readonly beside: readonly unknown[];
  readonly waits: ReadonlyArray<{ readonly wait: string; readonly waitsOn: string; readonly blocker?: string; readonly ends: string }>;
}

/** What `page` still waits on, in words. A page that answers nothing says so. */
export async function standingWaits(page: Page): Promise<string> {
  let timer: NodeJS.Timeout | undefined;
  const silent = new Promise<string>((tell) => { timer = setTimeout(() => tell("the page answers nothing: its thread hangs"), ANSWER); });
  const read = page.evaluate((): Reading => {
    const at = window as unknown as { lares?: { page?: { unkept(): readonly string[] }; boot?: { state(): { waits?: Reading["waits"] } } }; $tw?: { lares?: { wikis?: { unkept(): readonly unknown[] } } } };
    return { unkept: at.lares?.page?.unkept() ?? null, beside: at.$tw?.lares?.wikis?.unkept() ?? [], waits: at.lares?.boot?.state().waits ?? [] };
  }).then(({ unkept, beside, waits }) => [
    `unkept writes: ${unkept === null ? "no page seated yet" : unkept.length === 0 ? "none" : unkept.join(", ")}`,
    `wikis beside still unkept: ${beside.length === 0 ? "none" : JSON.stringify(beside)}`,
    `wait board: ${waits.length === 0 ? "no wait stands" : waits.map((w) => `${w.wait} waits on ${w.waitsOn}${w.blocker ? ` (held by ${w.blocker})` : ""}, ends by ${w.ends}`).join("; ")}`,
  ].join("\n")).catch((error: unknown) => `the page gave no reading: ${String(error).split("\n")[0]}`);
  try { return await Promise.race([read, silent]); } finally { clearTimeout(timer); }
}

/** The page's own words for a press that ran nothing: a refused act, a panel it could not draw, an error nobody caught. */
const FELL = /did not run:|did not take its|^\[pageerror\]/;

/**
 * Read until `settled`, looking twice a second. A page that loads again mid-read answers at the next look. `lines` holds what the page has
 * printed; `fells` ends the walk by the page's own words where a press ran nothing, for a walk that expects no such line.
 */
export async function until<T>(what: string, read: () => Promise<T>, settled: (it: T) => boolean, lines: readonly string[], { fells = false }: { readonly fells?: boolean } = {}): Promise<T> {
  let it: T | undefined;
  const looks = async (): Promise<T> => {
    for (;;) {
      const got = await read().then((value) => ({ value }), (error: unknown) => { if (/context was destroyed|navigat/i.test(String(error))) return null; throw error; });
      if (got !== null) { it = got.value; if (settled(got.value)) return got.value; }
      const fault = fells ? lines.find((line) => FELL.test(line)) : undefined;
      if (fault !== undefined) throw new Error(`${what}: ${fault}`);
      await new Promise((done) => { setTimeout(done, 500); });   // clockless: P — the pause spaces two looks; the state read alone ends the wait
    }
  };
  return named(what, looks(), async () => ({ it, page: lines.slice(-6) }));
}

type Waiter = (...args: unknown[]) => Promise<unknown>;
const PAGE_WAITS = ["waitForFunction", "waitForSelector", "waitForURL", "waitForEvent", "waitForLoadState", "goto", "reload"];
const LOCATOR_WAITS = ["waitFor", "click", "dblclick", "fill", "press", "pressSequentially", "hover", "check", "selectText", "selectOption", "innerText", "innerHTML", "textContent", "inputValue", "getAttribute", "boundingBox", "evaluate", "screenshot"];
const patched = new WeakSet<object>(), reported = new WeakSet<Error>();

/** One waiting call's own words: a locator names itself; every other wait names its predicate, selector or event. */
function wordsOf(on: unknown, method: string, args: readonly unknown[]): string {
  const first = LOCATOR_WAITS.includes(method) ? String(on) : String(args[0] ?? "");
  const arg = method === "waitForFunction" && args[1] !== undefined ? ` with ${JSON.stringify(args[1])}` : "";
  return `${method} ${first.replace(/\s+/g, " ").slice(0, 300)}${arg.slice(0, 200)}`;
}

/** Wrap each waiting method `proto` holds, once: a `TimeoutError` leaves with the wait's name and the page's standing waits. */
function wrap(proto: object, methods: readonly string[], says: (method: string) => boolean, pageOf: (on: unknown) => Page): void {
  if (patched.has(proto)) return;
  patched.add(proto);
  const held = proto as Record<string, Waiter | undefined>;
  for (const method of methods) {
    const own = held[method];
    if (typeof own !== "function") continue;
    held[method] = async function (this: unknown, ...args: unknown[]) {
      const words = wordsOf(this, method, args), asks = () => standingWaits(pageOf(this));
      // A page's wait runs through its main frame, so the frame's call says the words and the page's passes them on. No frame waits for an event.
      const wait = own.apply(this, args);
      try { return await (says(method) ? named(words, wait, asks) : wait); } catch (error) {
        if (!(error instanceof Error) || error.name !== "TimeoutError" || reported.has(error)) throw error;
        const told = new Error(`still waiting on ${words}\n${await standingWaits(pageOf(this))}\n${error.message}`, { cause: error });
        told.name = "TimeoutError";
        reported.add(told);
        throw told;
      }
    };
  }
}

function watch(page: Page): void {
  wrap(Object.getPrototypeOf(page) as object, PAGE_WAITS, (method) => method === "waitForEvent", (on) => on as Page);
  wrap(Object.getPrototypeOf(page.mainFrame()) as object, PAGE_WAITS, () => true, (on) => (on as { page(): Page }).page());
  wrap(Object.getPrototypeOf(page.locator("html")) as object, LOCATOR_WAITS, () => true, (on) => (on as { page(): Page }).page());
}

/** Let every wait of `context` stand until its own state comes, saying what it waits on meanwhile. Answers `context`. */
export function reportsWaits<C extends BrowserContext>(context: C): C {
  context.setDefaultTimeout(LIMIT);
  for (const page of context.pages()) watch(page);
  context.on("page", watch);
  return context;
}

/** Every motion on the page that ends has ended. A motion that repeats for ever (the house's corner mark breathes) keeps nobody waiting. */
export const motionsRest = async (page: Page): Promise<void> => {
  await page.waitForFunction(() => document.getAnimations().every((motion) => motion.playState !== "running" || motion.effect?.getComputedTiming().iterations === Infinity), undefined, { timeout: LIMIT });
};
