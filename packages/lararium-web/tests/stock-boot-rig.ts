/**
 * THE STOCK-BOOT WITNESS RIG (plan step 0, `lar:///ha.ka.ba/memory/forge/plans/the-page-stands-as-stock-tiddlywiki`).
 *
 * One boot of the stock TiddlyWiki core over the test page's own `window.document`, with the disabled startup set a caller names
 * (empty: every stock startup runs). The feed rides today's road: `standMirror` opens the record port, the boot set and the wiki's
 * records land in `$tw.preloadTiddlers` before startup, and the port adaptor carries every later record. No syncadaptor, no saver.
 *
 * WHAT THIS PAGE HOLDS: a vitest tester iframe's document (real `window`, real `document.body`, real viewport), the house's two
 * plugins, the port stub of `glass-rig.ts`. WHAT IT LACKS, against the served page: the hand-kept `index.html` and its console
 * panels, a vessel worker and its islands (the stub answers one snapshot and whatever a test teaches it), a real wiki's record
 * count, the projection sink, the route door, the page's own CSS. A pass here says the core stood on a bare document; it says
 * nothing of a fight with those absent parts.
 *
 * The rig counts and never gates: each startup's run, its page touches and its throw land in `runs`.
 */
import { standMirror } from "../src/glass/stand.js";
import { forgetEvidence, rig } from "./glass-rig.js";
import housePlugin from "../../lararium-tw5/plugins/lares-memetic-wikitext.json";
import larariumPlugin from "../../lararium-tw5/plugins/lares-lararium.json";

/** `spans` counts the later startups that ran INSIDE this one's call (an async startup calls the queue on from its own callback), so its time and touches hold theirs too, and the boot's own close when it ran last. */
export type StartupRun = { name: string; ran: boolean; ms?: number; threw?: string; touched: string[]; why?: string; spans?: number };
type Page = Record<string, string | number | boolean>;

/** What a startup can change on the page, read cheaply before and after each one. */
const pageState = (calls: Record<string, number>, listened: string[]): Page => ({
  "document.title": document.title,
  "body.class": document.body.className,
  "html.class": document.documentElement.className,
  "head <style>": document.head.querySelectorAll("style").length,
  "head <link rel=icon>": Array.from(document.head.querySelectorAll("link[rel~='icon']"), link => (link as HTMLLinkElement).href.slice(0, 48)).join(" | "),
  "body children": document.body.childElementCount,
  "location.hash": location.hash,
  "window.onbeforeunload": typeof window.onbeforeunload === "function",
  "window.onerror": typeof window.onerror === "function",
  "listeners": listened.length,
  ...calls,
});
const diff = (before: Page, after: Page, listened: string[]): string[] => {
  const out: string[] = [];
  for (const key of Object.keys(after)) {
    if (before[key] === after[key]) continue;
    if (key === "listeners") out.push(`listeners +[${listened.slice(Number(before[key])).join(",")}]`);
    else out.push(`${key}: ${JSON.stringify(before[key])} -> ${JSON.stringify(String(after[key]).slice(0, 90))}`);
  }
  return out;
};

export interface StockBootOptions {
  /** `stock` boots with `disabled` (default empty); `mirror` boots today's page (six startups off, camera in a shadow root) as the control. */
  mode?: "stock" | "mirror";
  disabled?: readonly string[];
  /** Plugins beside the house's two. */
  plugins?: Record<string, unknown>[];
  /** The wiki's own records, preloaded before startup; `omitted: ["text"]` hands one with its body still on the far shore. */
  records?: Array<{ title: string; fields: Record<string, string>; omitted?: string[] }>;
  /** Elements a test plants in the body before the boot begins (a splash). */
  plant?: () => void;
  /** How the stub answers a `call` ask. */
  answerCall?: (ask: Record<string, any>) => Record<string, unknown>;
}

export async function stockBoot(options: StockBootOptions = {}) {
  forgetEvidence();
  const mode = options.mode ?? "stock";
  const r = await rig({ records: options.records ?? [] });
  const inputs = await r.seams.readInputs();
  const preloadedTiddlers = [housePlugin as Record<string, unknown>, larariumPlugin as Record<string, unknown>, ...(options.plugins ?? [])];
  // THE PAGE'S TRAPS: each counts a call and passes nothing on, so a stock startup that reaches for one reads in the table.
  const calls: Record<string, number> = { "window.open()": 0, "prompt()": 0, "alert()": 0, "confirm()": 0, "history.pushState()": 0, "history.replaceState()": 0 };
  const listened: string[] = [];
  const stock = { open: window.open, prompt: window.prompt, alert: window.alert, confirm: window.confirm,
    push: history.pushState, replace: history.replaceState, winListen: window.addEventListener, docListen: document.addEventListener,
    error: console.error, warn: console.warn };
  const said: string[] = [];
  window.open = ((...args: unknown[]) => { calls["window.open()"]!++; said.push(`window.open(${String(args[0]).slice(0, 60)})`); return null; }) as typeof window.open;
  window.prompt = (() => { calls["prompt()"]!++; return null; }) as typeof window.prompt;
  window.alert = (() => { calls["alert()"]!++; }) as typeof window.alert;
  window.confirm = (() => { calls["confirm()"]!++; return false; }) as typeof window.confirm;
  history.pushState = function (this: History, ...args: Parameters<History["pushState"]>) { calls["history.pushState()"]!++; return stock.push.apply(this, args); };
  history.replaceState = function (this: History, ...args: Parameters<History["replaceState"]>) { calls["history.replaceState()"]!++; return stock.replace.apply(this, args); };
  window.addEventListener = function (this: Window, type: string, ...rest: any[]) { listened.push(`window:${type}`); return (stock.winListen as any).call(this, type, ...rest); } as typeof window.addEventListener;
  document.addEventListener = function (this: Document, type: string, ...rest: any[]) { listened.push(`document:${type}`); return (stock.docListen as any).call(this, type, ...rest); } as typeof document.addEventListener;
  console.error = (...args: unknown[]) => { said.push(`console.error: ${args.map(String).join(" ").slice(0, 400)}`); };
  console.warn = (...args: unknown[]) => { said.push(`console.warn: ${args.map(String).join(" ").slice(0, 240)}`); };
  // A stock listener that throws inside a wiki change runs on a microtask, past every caller: the page hears it as an `error` event.
  // The witness counts it and keeps it from the runner, which would read it as a failed run.
  const uncaught = (event: ErrorEvent): void => {
    said.push(`uncaught: ${String(event.error?.stack ?? event.message).split("\n").slice(0, 3).join(" | ").slice(0, 400)}`);
    event.preventDefault(); event.stopImmediatePropagation();
  };
  stock.winListen.call(window, "error", uncaught as EventListener, true);
  const restore = (): void => {
    window.removeEventListener("error", uncaught as EventListener, true);
    window.open = stock.open; window.prompt = stock.prompt; window.alert = stock.alert; window.confirm = stock.confirm;
    history.pushState = stock.push; history.replaceState = stock.replace;
    window.addEventListener = stock.winListen; document.addEventListener = stock.docListen;
    console.error = stock.error; console.warn = stock.warn;
  };

  options.plant?.();
  if (options.answerCall) r.onPlace(msg => {
    if (msg.type !== "port:ask" || msg.kind !== "call") return;
    queueMicrotask(() => r.port.deliver({ type: "port:answer", portId: msg.portId, askId: msg.askId, status: "answered", result: options.answerCall!(msg) } as never));
  });

  const runs: StartupRun[] = [];
  const marks: Record<string, number> = {};
  let engine: any;
  let leftover: StartupRun[] = [];
  /** Wrap every startup the boot gathered, at the first step of the queue: the wrap times it, reads the page around it and passes its throw on. */
  const onInstance = (tw: any): void => {
    engine = tw; marks["instance"] = performance.now();
    const next = tw.boot.executeNextStartupTask;
    let wrapped = false;
    tw.boot.executeNextStartupTask = (callback: unknown) => {
      if (!wrapped) {
        wrapped = true; marks["startups-begin"] = performance.now();
        (tw.boot.remainingStartupModules as any[]).forEach((task, at) => {
          const run = task.startup;
          const name = String(task.name ?? `(unnamed #${at})`);
          task.startup = function (this: unknown, ...args: unknown[]) {
            const before = pageState(calls, listened);
            const noted: StartupRun = { name, ran: true, touched: [] };
            runs.push(noted);
            const at = runs.length;
            const began = performance.now();
            const finish = (): void => { if (runs.length > at) noted.spans = runs.length - at; noted.ms = Math.round((performance.now() - began) * 10) / 10; noted.touched = diff(before, pageState(calls, listened), listened); marks[`after:${name}`] = performance.now(); };
            try { const result = run.apply(this, args); finish(); return result; }
            catch (error) { noted.threw = String((error as Error)?.stack ?? error).split("\n").slice(0, 4).join(" | ").slice(0, 420); finish(); throw error; }
          };
        });
      }
      const more = next(callback);
      if (!more) {
        // The queue ran dry: whatever still waits names why (disabled, another platform, or an `after` that never stood).
        leftover = (tw.boot.remainingStartupModules as any[]).map(task => ({ name: String(task.name ?? "(unnamed)"), ran: false, touched: [],
          why: tw.boot.disabledStartupModules.includes(task.name) ? "disabled" : !tw.boot.doesTaskMatchPlatform(task) ? `platform ${String(task.platforms)}` :
            `waits after ${(task.after ?? []).filter((dep: string) => !tw.boot.executedStartupModules[dep]).join(",") || "?"}` }));
      }
      return more;
    };
  };

  marks["begin"] = performance.now();
  let mirror: Awaited<ReturnType<typeof standMirror>>;
  try {
    mirror = await standMirror(r.options, { ...r.seams, readInputs: async () => ({ ...inputs, preloadedTiddlers }),
      ...(mode === "stock" ? { stockBoot: { disabled: options.disabled ?? [], onInstance } } : {}) });
  } catch (error) { restore(); throw error; }
  marks["stood"] = performance.now();
  if (mirror.kind !== "mirror") { restore(); r.host.remove(); throw new Error(`the page engine did not stand: ${mirror.why}`); }
  const frame = (): Promise<void> => new Promise(resolve => requestAnimationFrame(() => resolve()));
  await frame(); await frame();
  marks["two-frames"] = performance.now();
  const tw = mirror.tw as any;
  const since = (from: string, to: string): number | null => (marks[from] !== undefined && marks[to] !== undefined ? Math.round(marks[to]! - marks[from]!) : null);
  /** Where a widget of the engine painted: the page's own body under a stock boot, the shadow root under the mirror. */
  const ground: ParentNode = mode === "stock" ? document.body : r.host.shadowRoot!;
  return {
    r, mirror, tw, engineAtBoot: engine, runs, calls, listened, said, marks, since, ground, frame,
    leftover: () => leftover,
    alerts: (): Array<{ title: string; text: string }> => (tw.wiki.filterTiddlers("[prefix[$:/temp/lares/alert/]]") as string[])
      .map(title => ({ title, text: String(tw.wiki.getTiddlerText(title) ?? "").split("\n").slice(0, 3).join(" | ").slice(0, 400) })),
    /** Let the engine's deferred refresh and the port's microtasks run. */
    async settle(ms = 0): Promise<void> { await new Promise(resolve => setTimeout(resolve, ms)); await frame(); },
    close(): void {
      restore();
      try { (mirror as { unmount(): void }).unmount(); } catch { /* an engine that died mid-probe has nothing left to give back */ }
      // A stock boot wrote into the page itself; the witness clears what the core left so a later file starts bare.
      tw.pageContainer?.remove?.(); tw.styleElement?.remove?.();
      r.host.remove();
    },
  };
}

/** One run per line, readable in a terminal and greppable by its prefix. */
export const report = (label: string, lines: Array<string | [string, unknown]>): void => {
  const text = lines.map(line => (typeof line === "string" ? line : `${line[0]}: ${typeof line[1] === "string" ? line[1] : JSON.stringify(line[1])}`));
  console.log(`\n[stock-witness] ===== ${label} =====\n${text.map(line => `[stock-witness] ${line}`).join("\n")}`);
};
export const startupLines = (runs: StartupRun[], leftover: StartupRun[]): string[] => [
  ...runs.map(run => `startup ${run.name} | ran ${noted.ms}ms${noted.spans ? ` (spans the ${noted.spans} startups after it and the boot's close)` : ""} | ${noted.threw ? `THREW ${noted.threw}` : "clean"} | touched: ${noted.touched.join("; ") || "nothing on the page"}`),
  ...leftover.map(run => `startup ${run.name} | DID NOT RUN (${run.why})`),
];
