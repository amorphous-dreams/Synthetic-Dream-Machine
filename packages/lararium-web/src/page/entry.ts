/**
 * entry — the served page's one script.
 *
 * It boots this tab's vessel (`vessel-boot.ts`), stands this tab's own wiki on this thread over the vessel's documents
 * (`standPageIsland`), and seats the house on that engine (`seatStockPage`); each wiki
 * that stands beside the face rides a record port of its own (`wikis-beside-ports.ts`). The page shell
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
 * did not open: dark, or its light refused; it stands in this browser yet) and `no-custody-slot` (this browser holds no sealed copy of it: burned from here, or never sealed
 * here). The page offers one press that forgets this tab's face selection and loads again: on the splash its first button
 * carries that press, and over a standing wiki the alert does. The person presses; nothing turns by itself. No words name a
 * face id.
 *
 * THE WAITING BUILD, FOR THE OFFER THAT MOVES CANON (`kept-build.ts`). The vessel boots from its own kept code, always; a newer
 * build from the seeding peer rests beside it and waits. The page shows it as one tiddler, `$:/temp/lares/build/waiting` (fields
 * `build`, `verified` yes or no, `files`, `standing`; absent where none waits), and offers one door, `window.lares.build`:
 * `reading()` the latest read, `read()` a fresh one, `take()` the person's accept (the pointer moves; the caller reloads).
 * The page itself calls `take()` nowhere: the surface that raises the canon offer does.
 */
import { paintCeremonyAsk, settleCeremonyAsk } from "../ceremony-page.js";
import { bootVessel, type StoodVessel } from "./vessel-boot.js";
import { addressIn, pageCallOf, seatStockPage, standWikisBeside, type WikisBeside } from "@lararium/tw5/page";
import { standPageIsland } from "@lararium/browser/page-island";
import { makeWikiPorts } from "./wikis-beside-ports.js";
import { makeVesselReadings } from "./vessel-readings.js";
import { noRoom } from "@lararium/mesh/document-backend";
import { ISLAND_FAULT_PHASE } from "@lararium/mesh/lararium-vessel";
import { dressAsk, keepAnsweredFloor, keepMountedFloor, makeCanonStanding } from "./canon-standing.js";
import { readBuilds } from "../kept-build.js";
import { waitWords } from "@lararium/mesh/nalu";
import { HERM_WIKI_SLUG } from "@lararium/mesh/lar-uris";
import { standOnSurface } from "./surface-fallback.js";
import { standResetOffer } from "./reset-offer.js";
import { landOlderWords, wordsWaiting } from "./older-words.js";
import { forgetTabFace } from "../vessel-port.js";
import { hasMoved } from "../vessel-port.js";
import { makeFacesReading } from "./faces-reading.js";
import { joinRoad, seatJoin } from "./join-panel.js";
import { defaultReadFace } from "../live-status.js";

/** True in the walk build alone (`LAR_WALK_DOOR=1`); the default build's page carries no walk door. */
declare const __LAR_WALK_DOOR__: boolean;

const boot = bootVessel();
/** The face this page's session stands admitted under, as the vessel's status says it ahead of the ports; null before. */
let admittedFace: string | null = null;
const house = ((window as unknown as { lares?: Record<string, unknown> }).lares ??= {});
house["boot"] = boot;
/** What the page knows of its vessel, for the vessel console's two `$:/temp` tiddlers (`vessel-readings.ts`). */
const readings = makeVesselReadings();
boot.on(readings.hear);
/** The faces this browser holds, for the faces pane's `$:/temp` tiddlers (`faces-reading.ts`). */
const faces = makeFacesReading({ readFace: () => defaultReadFace(location), waiting: () => wordsWaiting(admittedFace) });
boot.on((event) => { if (event.kind === "status" && event.status.face !== undefined) admittedFace = event.status.face; });
boot.on(faces.hear);
/** What a keeper waits on (`tools/page-walk.mjs`): `{ painted: true }` once the story river paints, or `{ fault }`. */
house["painted"] = readings.painted();

type Page = ReturnType<typeof seatStockPage>;
/** The vessel that stands under this tab now. */
let vessel: StoodVessel | null = null;
let wiki: string | null = null;
let page: Page | null = null;
/** The stand under way, if any: its count. */
let standRun = 0;
/** The wikis that stand beside the face: each rides a transport and a binding of its own through the vessel's doors. */
let wikisBeside: WikisBeside | null = null;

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
  refusal === "face-not-worn" ? "This tab's face did not open in this browser. The face itself stays here: load the page again to try once more, or let this tab go on without it."
    : refusal === "no-custody-slot" ? "This browser holds no sealed copy of this tab's face."
      : null;
/** What a person reads where the house did not stand: a full device by its cure, any other cause in its own words. */
const whyWords = (why: string): string => noRoom(why) ? "This device has no room left, so the house could not stand here. Free some space, then press Try again." : why;
const FORGET_PRESS_WORDS = "Drop this tab's choice of face and load again";
const forgetAndReload = (): void => { forgetTabFace(); location.reload(); };
const GO_ON_WORDS = "Go on with the faces already here";
/** What the splash's first button does: the boot's retry, the forget press, or a fresh load that leaves an unmade face behind. */
type AgainPress = "retry" | "forget" | "go-on";
let againPress: AgainPress = "retry";
const againWords = splash<HTMLButtonElement>("[data-lar-boot-again]")?.textContent ?? "";
/** Offer the splash's first button as one of its three presses. The reset stands beside the retry alone: the other two lead back to faces that stay whole. */
const offerAgain = (press: AgainPress): void => {
  againPress = press;
  const button = splash<HTMLButtonElement>("[data-lar-boot-again]");
  if (button) button.textContent = press === "forget" ? FORGET_PRESS_WORDS : press === "go-on" ? GO_ON_WORDS : againWords;
  offer("again", true);
  offerReset(press === "retry");
};
/** The last button of the splash: a reset of this browser, offered only where the house could not stand (`reset-offer.ts`). */
const offerReset = standResetOffer({ button: () => splash<HTMLButtonElement>("[data-lar-boot-reset]"), standDown: () => { boot.standDown(); },
  say: (words) => { say(words); page?.alert("vessel", words); } });
splash<HTMLButtonElement>("[data-lar-boot-again]")?.addEventListener("click", () => {
  if (againPress === "forget") { forgetAndReload(); return; }
  if (againPress === "go-on") { location.reload(); return; }
  offer("again", false); offerReset(false); say("trying again"); boot.again();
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
 * End one of the vessel's standing waits by its name (the house plugin's `tm-lares-end-wait` listener calls this): the same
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
/** Accept the release the person's Nexus counts (the release notice sends `tm-lares-accept-release`): the `floor accept` verb. */
const acceptRelease = async (): Promise<unknown> => {
  if (!vessel) throw new Error("no vessel stands under this page");
  const answer = await vessel.vessel.verb(["floor", "accept"], location.origin) as { ok?: unknown; pin?: { manifest?: unknown } } | null;
  if (answer?.ok === true) keepMountedFloor(() => localStorage, answer.pin?.manifest);
  return answer;
};
house["acceptRelease"] = acceptRelease;
/** What the board of the person's Nexus shows beside the release this vessel accepted: `vessel read` carries it. */
const floorStatus = async (): Promise<unknown> => vessel ? (await boot.reads((now) => now.verb(["vessel", "read"], location.origin)) as { floorPin?: unknown } | null)?.floorPin : null;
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
  release: floorStatus,
  accept: acceptRelease,
  // WHO OFFERS: the page reads its seed at its own origin (`genesisSeedBase`), so that origin names the seeding peer.
  peer: location.origin,
});
boot.on(canon.hear);

/**
 * Make a face that wears the pet name a person gave (the house plugin's `tm-lares-found-face` listener calls this): the boot's
 * own founding door, which carries the ask across one reload.
 */
house["foundFace"] = (name: unknown) => boot.found(name);

/** What still stands only in this page, as words for an alert. */
const waitingWords = (): string => {
  const titles = [...(page?.unkept() ?? []), ...(wikisBeside?.unkept() ?? [])];
  return titles.length === 0 ? "Nothing you changed waits in this page."
    : `''These changes have not reached the house, and a reload loses them:'' ${titles.slice(0, 12).map((title) => `<$text text="${title.replace(/"/g, "&quot;")}"/>`).join(", ")}${titles.length > 12 ? `, and ${titles.length - 12} more` : ""}. Copy what you need before you reload.`;
};

/** The ports of the wikis beside the face: each asks the vessel that stands now. */
const ports = makeWikiPorts({
  vessel: () => {
    const now = vessel?.vessel;
    return now ? { place: (surface, binding, msg) => now.ports.place(surface, binding, msg), close: (binding) => now.ports.close(binding), openWiki: (surface) => boot.reads((next) => next.openWiki(surface)) } : null;
  },
  actor: () => vessel?.did ?? "",
});

/** Carry this page's standing wiki to the vessel that stands now; null until the wiki stands. */
let carryOver: ((stood: StoodVessel) => Promise<void>) | null = null;
/** True from the vessel's word that this page's wiki ended until the page joined a vessel again. */
let wikiEnded = false;

/** Seat the house on the page's engine, on the vessel that stands now. */
const stand = async (stood: StoodVessel): Promise<void> => {
  const run = ++standRun;
  try {
    /** True once these titles of the page's own wiki rest. */
    let rested = async (_titles: readonly string[]): Promise<boolean> => false;
    // THE PAGE STANDS WHERE ITS VESSEL SAYS: on a worn face's daemon wiki, or on the herm. A wiki whose island does not open
    // before any engine boots leaves the page on the herm, which says so in plain words; no page stays blank for it.
    const { made, surface, fell } = await standOnSurface(stood.activeWikiId, HERM_WIKI_SLUG, async (at) => {
      wiki = at;
      // The wiki this page stands in, for the house plugin's startups, which run before the engine's own `$tw.lares.here` seats.
      house["here"] = at;
      const { port1, port2 } = new MessageChannel();
      const standing = standPageIsland({ port: port1,
        ended: () => { wikiEnded = true; page?.alert("wiki", `The house closed this page's wiki. What you change from here stays in this page alone.\n\n${RELOAD}`); } });
      // Whichever half refuses first speaks: the vessel by its own code, or the engine by its fault.
      const refused = stood.vessel.standWiki(at, port2).then(() => new Promise<never>(() => {}));
      const { context, rejoin } = await Promise.race([standing, refused]);
      // ANOTHER VESSEL TAKES THE SAME WIKI: this page keeps its engine and each word not yet rested, and joins that vessel as one more peer.
      carryOver = async (next) => {
        if (next.activeWikiId !== at || next.face !== stood.face) throw new Error("the house stands on another face now");
        const { port1: mine, port2: theirs } = new MessageChannel();
        const turnedAway = next.vessel.standWiki(at, theirs).then(() => new Promise<never>(() => {}));
        await Promise.race([rejoin(mine), turnedAway]);
        wikiEnded = false;
        page?.settle("wiki");
      };
      rested = async (titles) => ((await context.titlesRested?.(titles)) as { rested?: boolean } | undefined)?.rested === true;
      return seatStockPage({ tw: context.tw5.$tw, here: at, call: pageCallOf(context, (subject, args) => vessel!.vessel.callWiki(at, subject, args)),
        unkept: () => context.owedTitles?.() ?? [], onRested: (hear) => context.onRested?.(hear) ?? (() => {}) });
    }, () => page === null);
    if (fell !== null) { console.warn(`[page] ${fell}`); say(fell, "err"); }
    page = made;
    house["page"] = made;
    // A build taken in another tab turns this one, once each word it holds has rested; until then the page says what it waits for.
    boot.turnsWith({ unkept: () => [...made.unkept(), ...(wikisBeside?.unkept() ?? [])], onRested: (hear) => made.onMoved(hear),
      waits: () => made.alert("build", `Another tab took a newer build of this page. This page loads again once its last changes reach the house.\n\n${waitingWords()}`) });
    readings.seat(made.tw as never);
    canon.seat(made.tw as never);
    faces.seat(made.tw as never);
    seatJoin(made.tw as never, joinRoad(() => vessel?.vessel ?? null));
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
    wikisBeside = standWikisBeside(made.tw as never, { here: surface, ...(fell === null ? {} : { said: fell }), ...ports.options });
    if (fell !== null) made.alert("wiki", fell);
    // THE HERM STANDS BENEATH a page that draws another wiki: live in its own island, its records in a store of its own beside
    // this engine, its settings falling through at the lowest rank, and each canon page drawn by its `lar://herm/…` address. A
    // page that stands in the herm itself opens nothing here.
    if (surface !== HERM_WIKI_SLUG) wikisBeside.open(HERM_WIKI_SLUG, "beneath");
    void landOlderWords({ tw: made.tw as never, here: surface, shared: HERM_WIKI_SLUG, face: stood.face, address: addressIn, rested, say: (words) => made.alert("older-words", words) })
      .catch((error: unknown) => console.warn(`[page] an older page's words stay where they rest: ${error instanceof Error ? error.message : String(error)}`));
    // The wiki painted: this load ended whole.
    readings.paint();
    bootKey("clear");
  } catch (error) {
    if (run !== standRun) return;     // a later stand took over; its own outcome speaks
    if (hasMoved(error)) return;      // the vessel left mid-stand: the next one stands this wiki, or the boot says why none does
    const why = error instanceof Error ? error.message : String(error);
    console.error(`[page] the wiki did not stand: ${why}`);
    readings.fault(wiki ?? "this page's wiki", why);
    const faceWords = faceWordsOf((error as { refusal?: unknown } | null)?.refusal);
    if (faceWords !== null) { say(faceWords, "err"); offerAgain("forget"); }
    else { say(noRoom(why) ? whyWords(why) : `the wiki did not stand: ${why}`, "err"); offer("again", false); offerReset(true); }
  }
};

/** Join this page's own wiki on the vessel that stands now, or say why it stays apart. */
const joinAgain = (stood: StoodVessel): void => {
  void carryOver?.(stood).catch((error: unknown) => {
    if (hasMoved(error)) return;      // this vessel left too: the one after it asks again
    page?.alert("vessel", `This page did not join the vessel that stands now: ${error instanceof Error ? error.message : String(error)}\n\n${waitingWords()}\n\n${RELOAD}`);
  });
};
// ANOTHER TAB'S ACT STOOD THE HOUSE AGAIN (a face joined there): this page keeps its engine and its words, waits, and joins once its face lights.
// Each wiki beside it opens its road again on the same word.
boot.on((event) => {
  if (event.kind !== "status" || !vessel) return;
  if (event.status.floor === "lighting" && wikiEnded) page?.alert("wiki", "The house stands up again for another tab. What you change waits in this page and reaches the house in a moment.");
  if (event.status.stoodAgain) { ports.rebound("vessel-stood-again"); if (wikiEnded) joinAgain(vessel); }
});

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
    if (event.why !== whyWords(event.why)) console.error(`[page] ${event.why}`);
    const unmade = event.unmade === undefined ? null : `${event.unmade} was not made: ${whyWords(event.why).replace(/^(?:boot failed|no face was founded): /, "")} The faces already here stay as they were.`;
    say(faceWords ?? unmade ?? whyWords(event.why), "err");
    offerAgain(faceWords !== null ? "forget" : unmade !== null ? "go-on" : "retry");
    const head = faceWords ?? `This tab's vessel ended (${event.stage}): ${whyWords(event.why)}`;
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
    // THE WALK DOOR (walk build only): a harness ends the vessel that stands now.
    if (typeof __LAR_WALK_DOOR__ !== "undefined" && __LAR_WALK_DOOR__) {
      const walk = window as unknown as Record<string, unknown>;
      // The vessel says `ended` by its own post, the road a true end takes.
      walk["__larEndVessel"] = (why: string) => event.stood.vessel.walkEnd(why);
    }
    offer("again", false); offerReset(false);
    page?.settle("vessel");
    if (first) void stand(event.stood);
    // ANOTHER VESSEL STANDS UNDER THE TAB: each port beside opens again on it.
    else if (changed) {
      ports.rebound(event.stood.tab === "owner" ? "tab-took-the-floor" : "vessel-stood-again");
      if (!page || carryOver === null) void stand(event.stood);
      else joinAgain(event.stood);
    }
  }
  // The vessel's reply door feeds the ports of the wikis beside, each by its binding.
  else if (event.kind === "port-message") {
    ports.deliver(event.binding, event.msg);
  }
});
// A boot that stood before this listener seated (none does today; the boot runs async) still gets its stand.
const already = boot.state().stood;
if (already && vessel === null) { vessel = already; void stand(already); }
