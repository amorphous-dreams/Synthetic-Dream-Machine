/**
 * entry — the served page's one script.
 *
 * It boots this tab's vessel (`vessel-boot.ts`), opens one record port on the wiki the vessel shows first (the herm), and stands
 * ONE stock TiddlyWiki engine over this document from that port's handoff (`stand-page.ts`). The page shell
 * (`lar:///ha.ka.ba/lararium/tw5/ui/page-shell`) carries a splash inside `tc-remove-when-wiki-loaded`; the core's own `render`
 * startup removes it when the wiki paints.
 *
 * WHAT THE PAGE SHOWS BEFORE THE WIKI STANDS: the splash, and where the vessel asks the person (an unlock, a place card), the
 * ceremony's own notice (`ceremony-page.ts`), since no vessel under custody opens without it. Every other reading of the boot
 * rests on `window.lares.boot` (`state()`, `on()`), for a tiddler surface to read later.
 *
 * WHAT THE PAGE SAYS ONCE THE WIKI STANDS rides the core's alert tiddlers (`page.alert`): a vessel that ended, a port that
 * stays shut. Before that, the splash's own line says it, with the splash's two buttons (try again, start without the house).
 *
 * THE PORT FOLLOWS THE VESSEL. One transport serves the page for its whole life and places through whichever vessel stands
 * now. When another vessel stands under the tab (this tab took the floor from one that closed, or the boot ran again), the
 * transport says `transport:rebound`, and the engine's port opens again on the new vessel and re-sends what waited
 * (`port-reopen.ts`).
 */
import { paintCeremonyAsk, settleCeremonyAsk } from "../ceremony-page.js";
import { makePortTransport } from "../port-transport.js";
import { bootVessel, type StoodVessel } from "./vessel-boot.js";
import { standPage } from "./stand-page.js";
import { standWikisBeside, type WikisBeside } from "@lararium/tw5/page";
import { makeWikiPorts } from "./wikis-beside-ports.js";
import { makeVesselReadings } from "./vessel-readings.js";

/** True in the walk build alone (`LAR_WALK_DOOR=1`); the default build's page carries no walk door. */
declare const __LAR_WALK_DOOR__: boolean;

const boot = bootVessel();
const house = ((window as unknown as { lares?: Record<string, unknown> }).lares ??= {});
house["boot"] = boot;
/** What the page knows of its vessel, for the vessel console's two `$:/temp` tiddlers (`vessel-readings.ts`). */
const readings = makeVesselReadings();
boot.on(readings.hear);

type Page = Awaited<ReturnType<typeof standPage>>;
/** The vessel that stands under this tab now; the transport places through it. */
let vessel: StoodVessel | null = null;
let wiki: string | null = null;
let page: Page | null = null;
/** The stand under way, if any: its count, the hand that ends its handoff, and whether its engine began to boot. */
let standRun = 0;
let standing: { readonly ends: AbortController; booting: boolean } | null = null;
/** A vessel that stood while the engine booted: the port rebinds once the engine stands. */
let reboundWaits: string | null = null;
const transport = makePortTransport({
  doors: {
    place: (surface, binding, msg) => vessel ? vessel.vessel.ports.place(surface, binding, msg) : { ok: false, reason: "vessel-absent" },
    close: (binding) => vessel?.vessel.ports.close(binding),
  },
  surface: () => wiki,
});
house["portBinding"] = transport.binding;
/** The wikis that stand beside the face: each rides a transport and a binding of its own through the same vessel doors. */
let wikisBeside: WikisBeside | null = null;
const ports = makeWikiPorts({
  vessel: () => vessel ? { place: vessel.vessel.ports.place, close: vessel.vessel.ports.close, openWiki: vessel.vessel.openWiki } : null,
  actor: () => vessel?.did ?? "",
  trouble: (word, trouble) => {
    if (!page) return;
    if (trouble.kind === "gave-up") page.alert(`wiki/${word}`, `The road to ''${word}'' stays shut (${trouble.reason}).\n\n${waitingWords()}\n\n${RELOAD}`);
    else if (trouble.kind === "reopened") page.settle(`wiki/${word}`);
  },
});
/** A reading for a surface or a walk: how many port messages of each type the vessel's reply door carried to this page. */
const heard: Record<string, number> = {};
house["portHeard"] = heard;

const splash = <T extends HTMLElement>(selector: string): T | null => document.querySelector<T>(`.tc-remove-when-wiki-loaded ${selector}`);
/** The splash's own line: the boot's latest word, in the shell's splash while it stands. */
const say = (text: string, tone: "info" | "err" = "info"): void => {
  const line = splash<HTMLElement>("[data-lar-boot-line]");
  if (line) { line.textContent = text; line.dataset["tone"] = tone; }
};
/** Show or hide one of the splash's own buttons (the shell tiddler carries them; the page builds none). */
const offer = (name: "again" | "local", shown: boolean): void => { const button = splash<HTMLButtonElement>(`[data-lar-boot-${name}]`); if (button) button.hidden = !shown; };
splash<HTMLButtonElement>("[data-lar-boot-again]")?.addEventListener("click", () => { offer("again", false); say("trying again"); boot.again(); });
splash<HTMLButtonElement>("[data-lar-boot-local]")?.addEventListener("click", () => { offer("local", false); boot.bootLocal(); });
let probeTimer: ReturnType<typeof setTimeout> | null = null;
/** How long a relay probe may pend before the splash offers the person a start without the house. */
const PROBE_PATIENCE_MS = 4000;

const RELOAD = `<$button message="tm-browser-refresh">Reload this page</$button>`;

/** What still stands only in this page, as words for an alert. */
const waitingWords = (): string => {
  const titles = [...(page?.unkept() ?? []), ...(wikisBeside?.unkept() ?? [])];
  return titles.length === 0 ? "Nothing you changed waits in this page."
    : `''These changes have not reached the house, and a reload loses them:'' ${titles.slice(0, 12).map((title) => `<$text text="${title.replace(/"/g, "&quot;")}"/>`).join(", ")}${titles.length > 12 ? `, and ${titles.length - 12} more` : ""}. Copy what you need before you reload.`;
};

/**
 * Stand the engine on the vessel that stands now. A vessel that leaves while the handoff still waits (this tab's owner closed)
 * ends that handoff, and the stand begins again on the next vessel; once the engine boots it runs to its end, and the port
 * rebinds after.
 */
const stand = async (stood: StoodVessel): Promise<void> => {
  const run = ++standRun;
  standing?.ends.abort();
  const mine = { ends: new AbortController(), booting: false };
  standing = mine;
  const ended = new Promise<never>((_, reject) => mine.ends.signal.addEventListener("abort", () => reject(new Error("stand-aborted")), { once: true }));
  ended.catch(() => { /* an abort no step awaits any more */ });
  try {
    const surface = stood.activeWikiId;
    wiki = surface;
    say(`asking the vessel for ${surface}'s boot set`);
    const names = await Promise.race([stood.vessel.mirrorInputs(surface), ended]);
    if (!names) throw new Error(`the vessel names no boot set for ${surface}`);
    say(`waiting on ${surface}'s handoff`);
    const made = await standPage({
      names, wikiUri: surface, actor: stood.did, signal: mine.ends.signal, booting: () => { mine.booting = true; },
      transport: { send: message => transport.send(message), onMessage: listener => transport.onMessage(message => listener(message as never)) },
      trouble: (trouble) => {
        if (!page) return;
        if (trouble.kind === "gave-up") page.alert("port", `The road to ''${surface}'' stays shut (${trouble.reason}).\n\n${waitingWords()}\n\n${RELOAD}`);
        else if (trouble.kind === "reopened") page.settle("port");
      },
    });
    page = made;
    house["page"] = made;
    readings.seat(made.tw as never);
    wikisBeside = standWikisBeside(made.tw as never, { here: surface, ...ports.options });
    if (reboundWaits !== null) { const reason = reboundWaits; reboundWaits = null; transport.deliver({ type: "transport:rebound", reason }); }
  } catch (error) {
    if (run !== standRun) return;     // a later stand took over; its own outcome speaks
    const why = error instanceof Error ? error.message : String(error);
    console.error(`[page] the wiki did not stand: ${why}`);
    say(`the wiki did not stand: ${why}`, "err");
    offer("again", false);
  } finally { if (run === standRun) standing = null; }
};

boot.on((event) => {
  if (event.kind === "phase") say(event.phase);
  else if (event.kind === "probing") { probeTimer = setTimeout(() => { say("the house has not answered yet"); offer("local", true); }, PROBE_PATIENCE_MS); }
  else if (event.kind === "relay") { if (probeTimer !== null) clearTimeout(probeTimer); probeTimer = null; offer("local", false); }
  else if (event.kind === "ended") {
    // Before the wiki stands the splash says why and offers the boot again; after it, the core's alert rail does.
    say(event.why, "err");
    offer("again", true);
    page?.alert("vessel", `This tab's vessel ended (${event.stage}): ${event.why}\n\nWhat you change from here stays in this page alone until it stands again.\n\n${waitingWords()}\n\n${RELOAD}`);
  }
  else if (event.kind === "ask") paintCeremonyAsk(document, event.ask, { broker: event.broker, port: event.port, refused: event.refused });
  else if (event.kind === "ask-settled") settleCeremonyAsk(document, event.askId);
  else if (event.kind === "stood") {
    const first = vessel === null;
    const changed = vessel !== null && vessel.vessel !== event.stood.vessel;
    vessel = event.stood;
    // THE WALK DOOR (walk build only): a harness restarts the daemon island through the vessel that stands now.
    if (typeof __LAR_WALK_DOOR__ !== "undefined" && __LAR_WALK_DOOR__) {
      const walk = window as unknown as Record<string, unknown>;
      walk["__larRestartDaemonIsland"] = (reason: string) => event.stood.vessel.restartDaemonIsland(reason);
      // The vessel says `ended` by its own post, the road a true end takes.
      walk["__larEndVessel"] = (why: string) => event.stood.vessel.walkEnd(why);
    }
    offer("again", false);
    page?.settle("vessel");
    if (first) void stand(event.stood);
    // ANOTHER VESSEL STANDS UNDER THE TAB: the engine's port opens again on it; one still in its handoff rebinds once it stands.
    else if (changed) {
      const reason = event.stood.tab === "owner" ? "tab-took-the-floor" : "vessel-stood-again";
      if (page) { transport.deliver({ type: "transport:rebound", reason }); ports.rebound(reason); }
      // A handoff that still waits rides the vessel that left: it ends, and the stand begins again here.
      else if (standing && !standing.booting) void stand(event.stood);
      else if (standing) reboundWaits = reason;
      else void stand(event.stood);
    }
  }
  // The vessel's reply door feeds the page's one transport, for its own binding alone.
  else if (event.kind === "port-message") {
    const type = String((event.msg as { type?: unknown } | null)?.type ?? "untyped");
    heard[type] = (heard[type] ?? 0) + 1;
    // The handoff's progress, in the splash's own line: the snapshot arrives in chunks, and a large wiki takes many.
    const chunk = event.msg as { i?: unknown; n?: unknown };
    if (type === "port:snapshot" && page === null && typeof chunk.i === "number" && typeof chunk.n === "number") say(`reading the wiki: ${chunk.i} of ${chunk.n}`);
    if (event.binding === transport.binding) transport.deliver(event.msg);
    else ports.deliver(event.binding, event.msg);
  }
});
// A boot that stood before this listener seated (none does today; the boot runs async) still gets its stand.
const already = boot.state().stood;
if (already && vessel === null) { vessel = already; void stand(already); }
