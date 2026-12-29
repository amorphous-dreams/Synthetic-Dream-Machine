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
 * stays shut, a seeding peer that stays away from a vessel that dialed it before (`seeding-peer.ts`). Before that, the
 * splash's own line says it, with the splash's two buttons (try again, start without the house).
 *
 * A TAB WHOSE OWN FACE THE VESSEL REFUSES. Two codes read so, each with a plain sentence of its own: `face-not-worn` (the face
 * stands worn no more) and `no-custody-slot` (this browser holds no sealed copy of it: burned from here, or never sealed
 * here). The page offers one press that forgets this tab's face selection and loads again: on the splash its first button
 * carries that press, and over a standing wiki the alert does. The person presses; nothing turns by itself. No words name a
 * face id.
 *
 * THE WAITING BUILD, FOR THE OFFER THAT MOVES CANON (`kept-build.ts`). The vessel boots from its own kept code, always; a newer
 * build from the seeding peer rests beside it and waits. The page shows it as one tiddler, `$:/temp/lares/build/waiting` (fields
 * `build`, `verified` yes or no, `files`, `standing`; absent where none waits), and offers one door, `window.lares.build`:
 * `reading()` the latest read, `read()` a fresh one, `take()` the person's accept (the pointer moves; the caller reloads).
 * The page itself calls `take()` nowhere: the surface that raises the canon offer does.
 *
 * THE PORT FOLLOWS THE VESSEL. One transport serves the page for its whole life and places through whichever vessel stands
 * now. When another vessel stands under the tab (this tab took the floor from one that closed, or the boot ran again), the
 * transport says `transport:rebound`, and the engine's port opens again on the new vessel and sends what waited.
 */
import { paintCeremonyAsk, settleCeremonyAsk } from "../ceremony-page.js";
import { makePortTransport } from "../port-transport.js";
import { bootVessel, type StoodVessel } from "./vessel-boot.js";
import { standPage } from "./stand-page.js";
import { standWikisBeside, type WikisBeside } from "@lararium/tw5/page";
import { makeWikiPorts } from "./wikis-beside-ports.js";
import { makeVesselReadings } from "./vessel-readings.js";
import { ISLAND_FAULT_PHASE } from "@lararium/mesh/lararium-vessel";
import { dressAsk, keepAnsweredFloor, makeCanonStanding } from "./canon-standing.js";
import { readBuilds } from "../kept-build.js";
import pageWiki from "virtual:lares-page-wiki";
import { waitWords } from "@lararium/mesh/nalu";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { standOnSurface } from "./surface-fallback.js";
import { standUnsentWrites } from "./unsent-writes.js";
import { forgetTabFace } from "../vessel-port.js";
import { makeFacesReading } from "./faces-reading.js";
import { defaultReadFace } from "../live-status.js";

/** True in the walk build alone (`LAR_WALK_DOOR=1`); the default build's page carries no walk door. */
declare const __LAR_WALK_DOOR__: boolean;

const boot = bootVessel();
/**
 * THE WRITES AN EARLIER PAGE STILL OWED THE HOUSE (`unsent-writes.ts`): this tab names itself and takes what ended tabs left
 * while the vessel boots; each wiki's port sends its own once it stands.
 */
/** The face this page's session stands admitted under, as the vessel's status says it ahead of the ports; null before. */
let admittedFace: string | null = null;
const unsent = standUnsentWrites(undefined, () => admittedFace);
let unsentOf: Awaited<typeof unsent> | null = null;
const house = ((window as unknown as { lares?: Record<string, unknown> }).lares ??= {});
house["boot"] = boot;
/** What the page knows of its vessel, for the vessel console's two `$:/temp` tiddlers (`vessel-readings.ts`). */
const readings = makeVesselReadings();
boot.on(readings.hear);
/** The faces this browser holds, for the faces pane's `$:/temp` tiddlers (`faces-reading.ts`). */
const faces = makeFacesReading({ readFace: () => defaultReadFace(location), unsent: () => unsentOf });
boot.on((event) => { if (event.kind === "status" && event.status.face !== undefined) admittedFace = event.status.face; });
boot.on(faces.hear);
/** What a keeper waits on (`tools/page-walk.mjs`): `{ painted: true }` once the story river paints, or `{ fault }`. */
house["painted"] = readings.painted();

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
/** The codes that refuse this tab's own face, each with the sentence a person reads; null where the code names another thing. */
const faceWordsOf = (refusal: unknown): string | null =>
  refusal === "face-not-worn" ? "This tab's face no longer stands worn in this browser."
    : refusal === "no-custody-slot" ? "This browser holds no sealed copy of this tab's face."
      : null;
const FORGET_PRESS_WORDS = "Forget this tab's face and load again";
const forgetAndReload = (): void => { forgetTabFace(); location.reload(); };
/** True while the splash's first button carries the forget press. */
let forgets = false;
const againWords = splash<HTMLButtonElement>("[data-lar-boot-again]")?.textContent ?? "";
/** Offer the splash's first button: as the forget press where `forget`, as the boot's retry otherwise. */
const offerAgain = (forget: boolean): void => {
  forgets = forget;
  const button = splash<HTMLButtonElement>("[data-lar-boot-again]");
  if (button) button.textContent = forget ? FORGET_PRESS_WORDS : againWords;
  offer("again", true);
};
splash<HTMLButtonElement>("[data-lar-boot-again]")?.addEventListener("click", () => {
  if (forgets) { forgetAndReload(); return; }
  offer("again", false); say("trying again"); boot.again();
});
splash<HTMLButtonElement>("[data-lar-boot-local]")?.addEventListener("click", () => { offer("local", false); boot.bootLocal(); });
splash<HTMLButtonElement>("[data-lar-boot-safe]")?.addEventListener("click", () => { location.hash = "#:safe"; location.reload(); });

/**
 * A TAB THAT DIED MID-BOOT SAYS SO ON ITS NEXT LOAD. The page sets one key as its boot begins and clears it once the wiki
 * paints. A load that finds the key set knows the last one ended unpainted (a phone that ran out of memory on a heavy wiki, a
 * tab closed mid-boot): the splash says so and offers TiddlyWiki's own safe mode, which boots with every plugin but the core
 * set aside. A browser that withholds storage (a private window) keeps no key, and the splash says nothing.
 */
const BOOT_BEGAN = "lares:boot-began";
const bootKey = (act: "read" | "set" | "clear"): boolean => {
  try {
    if (act === "read") return localStorage.getItem(BOOT_BEGAN) !== null;
    if (act === "set") localStorage.setItem(BOOT_BEGAN, "1"); else localStorage.removeItem(BOOT_BEGAN);
  } catch { /* storage withheld: no key, no word */ }
  return false;
};
if (bootKey("read")) {
  say("the last load of this page ended before the wiki painted");
  const safe = splash<HTMLButtonElement>("[data-lar-boot-safe]");
  if (safe) safe.hidden = location.hash === "#:safe";
}
bootKey("set");

const RELOAD = `<$button message="tm-browser-refresh">Reload this page</$button>`;

/** The build that waits beside this vessel's own, as one tiddler a surface reads; absent where none waits. */
const BUILD_WAITING = "$:/temp/lares/build/waiting";
const showBuild = (): void => {
  const tw = page?.tw as unknown as { wiki: { addTiddler(tiddler: unknown): void; deleteTiddler(title: string): void }; Tiddler: new (fields: Record<string, unknown>) => unknown } | undefined;
  if (!tw) return;
  const reading = boot.state().build;
  const waiting = reading?.waiting ?? null;
  if (waiting === null) { tw.wiki.deleteTiddler(BUILD_WAITING); return; }
  tw.wiki.addTiddler(new tw.Tiddler({ title: BUILD_WAITING, build: waiting.build, verified: waiting.verified ? "yes" : "no", files: String(waiting.files), standing: reading?.standing ?? "",
    text: `Another build (${waiting.build.slice(0, 12)}) waits beside this vessel's own, ${waiting.verified ? "verified whole" : "unverified"}.` }));
};
/** The door the canon offer's surface calls: the build that waits, and the person's accept that takes it. */
house["build"] = { reading: () => boot.state().build, read: () => readBuilds(), take: () => boot.takeBuild() };

/**
 * End one of the vessel's standing waits by its name (the page plugin's `tm-lares-end-wait` listener calls this): the same
 * `vessel end <wait>` a person types at a console, through the vessel's own verb door.
 */
house["endWait"] = async (wait: string): Promise<string> => {
  if (!vessel) throw new Error("no vessel stands under this page");
  const answer = await vessel.vessel.verb(["vessel", "end", ...waitWords(wait)], location.origin) as { outcome?: unknown } | null;
  return JSON.stringify(answer?.outcome ?? answer ?? null);
};

/**
 * Take the canon the seeding peer offers (the canon alert's button sends `tm-lares-take-canon`): the same `canon take` a person
 * types at a console, through the vessel's own verb door. The next boot mounts it; this boot keeps what it stands on.
 */
const takeCanon = async (): Promise<unknown> => {
  if (!vessel) throw new Error("no vessel stands under this page");
  return keepAnsweredFloor(() => localStorage, await vessel.vessel.verb(["canon", "take"], location.origin));
};
house["takeCanon"] = takeCanon;
/** Go back from the canon this vessel took (the Herm window's Vessel tab sends `tm-lares-canon-back`): the `canon back` verb. */
const canonBack = async (): Promise<unknown> => {
  if (!vessel) throw new Error("no vessel stands under this page");
  return keepAnsweredFloor(() => localStorage, await vessel.vessel.verb(["canon", "back"], location.origin));
};
house["canonBack"] = canonBack;
/** The canon this page stands on and the floor that waits, as page-local tiddlers (`canon-standing.ts`). */
const canon = makeCanonStanding(takeCanon, {
  // THE WAITING BUILD's seam (`window.lares.build`, the kept-code stream): read at each use, absent where no such door stands.
  build: () => {
    const door = house["build"] as { reading?: () => { waiting?: { build?: unknown; verified?: unknown } | null } | null | undefined; take?: () => unknown } | undefined;
    const waiting = door?.reading?.()?.waiting;
    return door && typeof door.take === "function" && waiting && typeof waiting.build === "string"
      ? { build: waiting.build, verified: waiting.verified === true, take: () => door.take!() } : null;
  },
  reload: () => location.reload(),
  back: canonBack,
  // WHO OFFERS: the page reads its seed at its own origin (`genesisSeedBase`), so that origin names the seeding peer.
  peer: location.origin,
});
boot.on(canon.hear);

/**
 * Make a face that wears the pet name a person gave (the page plugin's `tm-lares-found-face` listener calls this): the boot's
 * own founding door, which carries the ask across one reload.
 */
house["foundFace"] = (name: unknown) => boot.found(name);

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
/** The ports of the wikis beside the face: each asks the vessel that stands now. */
const ports = makeWikiPorts({
  vessel: () => {
    const now = vessel?.vessel;
    return now ? { place: (surface, binding, msg) => now.ports.place(surface, binding, msg), close: (binding) => now.ports.close(binding), openWiki: (surface) => now.openWiki(surface) } : null;
  },
  actor: () => vessel?.did ?? "",
  journal: (word) => unsentOf?.(word),
});

const stand = async (stood: StoodVessel): Promise<void> => {
  const run = ++standRun;
  standing?.ends.abort();
  const mine = { ends: new AbortController(), booting: false };
  standing = mine;
  const ended = new Promise<never>((_, reject) => mine.ends.signal.addEventListener("abort", () => reject(new Error("stand-aborted")), { once: true }));
  ended.catch(() => { /* an abort no step awaits any more */ });
  try {
    unsentOf = await Promise.race([unsent, ended]);
    const journalOf = unsentOf;
    // THE PAGE STANDS WHERE ITS VESSEL SAYS: on a worn face's daemon wiki, or on the herm. A wiki whose island does not open
    // before any engine boots leaves the page on the herm, which says so in plain words; no page stays blank for it.
    const { made, surface, fell } = await standOnSurface(stood.activeWikiId, HERM_WIKI_SLUG, async (at) => {
      wiki = at;
      // The wiki this page stands in, for the page plugin's startups, which run before the engine's own `$tw.lares.here` seats.
      house["here"] = at;
      say(`asking the vessel for ${at}'s boot set`);
      const names = await Promise.race([stood.vessel.mirrorInputs(at), ended]);
      if (!names) throw new Error(`the vessel names no boot set for ${at}`);
      say(`waiting on ${at}'s handoff`);
      return standPage({
        names, wikiUri: at, actor: stood.did, journal: journalOf(at), signal: mine.ends.signal, pageWiki: [pageWiki.plugin], localTitles: [pageWiki.plugin["title"]!], booting: () => { mine.booting = true; },
        transport: { send: message => transport.send(message), onMessage: listener => transport.onMessage(message => listener(message as never)) },
      });
    }, () => !mine.booting && !mine.ends.signal.aborted);
    if (fell !== null) { console.warn(`[page] ${fell}`); say(fell, "err"); }
    page = made;
    house["page"] = made;
    // Whose trail this page writes on: the margin's "is this note mine" (`lar.note.mine`) asks the engine, and no tiddler holds the key.
    ((made.tw as unknown as { lares: Record<string, unknown> }).lares)["trailKey"] = () => vessel?.trailKey ?? null;
    readings.seat(made.tw as never);
    canon.seat(made.tw as never);
    faces.seat(made.tw as never);
    // Another tab may light or darken a face while this one rests: its return reads the faces afresh.
    window.addEventListener?.("focus", () => { void faces.returned(); });
    // The alert's forget press (a refusal of this tab's face): the root widget hears it.
    (made.tw as unknown as { rootWidget?: { addEventListener(type: string, listener: () => boolean): void } }).rootWidget
      ?.addEventListener("tm-lares-forget-face", () => { forgetAndReload(); return true; });
    // The faces pane's switch press: the vessel tells this tab alone which face to wear, the boot reloads under it, and that
    // face's own unlock admits it.
    (made.tw as unknown as { rootWidget?: { addEventListener(type: string, listener: (event: { param?: string }) => boolean): void } }).rootWidget
      ?.addEventListener("tm-lares-switch-face", (press) => {
        void faces.choose(Number(press.param)).catch((error: unknown) => made.alert("faces", `This tab stays on the face it wears: ${error instanceof Error ? error.message : String(error)}`));
        return true;
      });
    // A vessel that dialed its seeding peer before, and finds it away: one plain line. One that never dialed says nothing.
    const away = boot.state().peerAway;
    if (away !== null) made.alert("peer", away);
    showBuild();
    // The wikis the person pins beside the face, each on a port of its own (`wikis-beside-ports.ts`).
    wikisBeside = standWikisBeside(made.tw as never, { here: surface, ...(fell === null ? {} : { said: fell }), ...ports.options,
      left: { read: () => journalOf.left(), drop: (word, title) => journalOf(word).drop(title) } });
    if (fell !== null) made.alert("wiki", fell);
    // THE HERM STANDS BENEATH a page that draws another wiki: live in its own island, its records in a store of its own beside
    // this engine, its settings falling through at the lowest rank, and each canon page drawn by its `lar://herm/…` address. A
    // page that stands in the herm itself opens nothing here.
    if (surface !== HERM_WIKI_SLUG) wikisBeside.open(HERM_WIKI_SLUG, "beneath");
    // The wiki painted: this load ended whole.
    readings.paint();
    bootKey("clear");
    if (reboundWaits !== null) { const reason = reboundWaits; reboundWaits = null; transport.deliver({ type: "transport:rebound", reason }); }
  } catch (error) {
    if (run !== standRun) return;     // a later stand took over; its own outcome speaks
    const why = error instanceof Error ? error.message : String(error);
    console.error(`[page] the wiki did not stand: ${why}`);
    readings.fault(wiki ?? "this page's wiki", why);
    const faceWords = faceWordsOf((error as { refusal?: unknown } | null)?.refusal);
    if (faceWords !== null) { say(faceWords, "err"); offerAgain(true); }
    else { say(`the wiki did not stand: ${why}`, "err"); offer("again", false); }
  } finally { if (run === standRun) standing = null; }
};

boot.on((event) => {
  if (event.kind === "phase") say(event.phase, event.phase.startsWith(ISLAND_FAULT_PHASE) ? "err" : "info");
  // NO CLOCK DECIDES WHEN THE PERSON MAY START WITHOUT THE HOUSE: the offer stands from the moment the probe goes out until
  // the house answers it, so two events show and hide the button.
  else if (event.kind === "probing") { say("asking the house"); offer("local", true); }
  else if (event.kind === "relay") offer("local", false);
  // A later run the seeding peer answers clears the line; one it stays away from raises it.
  else if (event.kind === "peer") { if (event.away === null) page?.settle("peer"); else page?.alert("peer", event.away); }
  else if (event.kind === "build") showBuild();
  else if (event.kind === "ended") {
    // Before the wiki stands the splash says why and offers the boot again; after it, the core's alert rail does.
    const faceWords = faceWordsOf(event.refusal);
    say(faceWords ?? event.why, "err");
    offerAgain(faceWords !== null);
    const head = faceWords ?? `This tab's vessel ended (${event.stage}): ${event.why}`;
    const press = faceWords !== null ? `<$button message="tm-lares-forget-face">${FORGET_PRESS_WORDS}</$button>` : RELOAD;
    page?.alert("vessel", `${head}\n\nWhat you change from here stays in this page alone until it stands again.\n\n${waitingWords()}\n\n${press}`);
  }
  else if (event.kind === "ask") {
    paintCeremonyAsk(document, { ...event.ask, takeover: event.takeover }, { broker: event.broker, port: event.port, refused: event.refused });
    dressAsk(document, event.ask.askId);
  }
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
      ports.rebound(reason);
      if (page) transport.deliver({ type: "transport:rebound", reason });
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
