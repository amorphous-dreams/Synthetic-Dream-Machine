/**
 * vessel-boot — the browser vessel's boot, as state and events, with no DOM.
 *
 * The page builds one vessel worker beside its keeper (or follows the tab that already leads the origin's store), hands it the
 * served genesis seed and waits for its word that it stands. This module carries that whole road and paints nothing: every
 * reading leaves as an event, and `state()` answers the latest of each, so a tiddler surface can read them through a status
 * tiddler later. It asks the person nothing either: an ask the vessel raises (an unlock, a place card) leaves as an event with
 * the doors its ceremony needs, and the caller decides how to show it.
 *
 * THE ROAD, in order:
 *   1. the arrival probe: an origin that answers as a lararium's Pronaos gets dialled at its own relay; any other boots local;
 *   2. the floor card and place AID this origin kept, read alone (the doors that set them wait on a tiddler surface);
 *   3. the served seed, then the anchor check against the hearth's arrival descriptor before any crossing; where the seeding
 *      peer serves no seed, the seed this vessel last stood on or its own founding record carries the boot, with no crossing
 *      (`seeding-peer.ts`), and a `peer` event says who answered;
 *   4. the tab's place: a ceremony broker and Web Locks let the origin's tabs share one vessel (one owner, the rest follow its
 *      port); without either, this tab leads alone;
 *   5. an owner's keeper reads the bundle's closure before the first vessel worker loads a byte of it;
 *   6. `hello`, then the vessel's `status{vessel}`: it stands.
 *
 * A VESSEL MAY STAND MORE THAN ONCE under one page: a tab that followed takes the floor when its owner closes, and `again`
 * boots afresh. Each stand leaves as a `stood` event; `stood` (the promise) answers the first alone, so a caller that holds a
 * port rebinds on every `stood` event.
 *
 * A FACE TO WEAR NEXT: where the vessel's status names one (`wearNext`, as after a founding beside standing faces) and the tab
 * keeps another, the tab selects it and the page reloads (`turnTabFace`), so the next hello wears it.
 *
 * WHAT THIS BOOT LEAVES OUT, each by intent (the join road gets designed afresh as tiddlers):
 *   - a skinny step-down and its crash record: no tab keeps evidence of a dead boot or steps the next boot down to a smaller
 *     surface; a boot that ends here says so by `ended`.
 *   - the reset stand-down: the reset tab asked every other tab to release the store before it cleared it. No reset door
 *     stands in the browser now (`lares reset` at a terminal clears a house), so no tab asks and none stands down.
 *   - the console door and its verbs (`window.lares(...)` typed at a console): no page door speaks to the vessel by verb;
 *     the engine's own `$tw.lares.callDoor` crosses the record port.
 *   - finish-join, the floor and invite carriage doors, the fleet doors, the phone seat, the page instruments and
 *     the `?c4trace` worker route: all browser UI or its instruments, set aside as examples.
 * FOUNDING, as an act with no paint: `found(name)` carries a person's ask for a face, and the pet name they gave it, across
 * one reload, and that boot's hello asks the vessel for it (`found-face.ts`); the page's `tm-lares-found-face` calls it.
 * KEPT, as an act with no paint: "boot local" under a relay probe that never answers (`bootLocal()` ends the probe by the
 * person's word, and the boot goes on with no house dialled).
 */
import { serveOverflow } from "@lararium/browser/sealed-overflow";
import { requestDurableStorage, storageFloorReport, vesselLeaderLockName } from "@lararium/browser/page";
import { OPFS_HOLD_LOCK } from "../ceremony-protocol.js";
import { releaseOpfsOf } from "@lararium/browser/opfs-hold";
import type { GenesisSeed } from "@lararium/mesh/genesis-doc";
import { readHearthFloorCard } from "@lararium/mesh/hearth-floor-pins";
import type { StandingWait } from "@lararium/mesh/nalu";
import { standCeremonyBroker } from "../ceremony-page.js";
import { standFloorTab } from "../floor-tab.js";
import { faceWhoOf, foundingHello, makeFoundingDoor, takeStashedFounding, type FoundingAct } from "./found-face.js";
import { arrivalSeedAnchor, genesisCrossingVerdict, genesisSeedBase } from "../genesis-anchor.js";
import { keepMountedFloor, nextMountOf, readMountedFloor } from "./canon-standing.js";
import { peerAwayWords, readPeerSeed, VESSEL_DIALED_KEY, VESSEL_STOOD_KEY, vesselMark, type PeerSeed } from "./seeding-peer.js";
import { BUILD_TAKEN, clearLeftBuilds, holdOwnCode, keepPeerBuild, keepSeed, ownCodeLeft, readBuilds, takeWaitingBuild, type BuildReading } from "../kept-build.js";
import { arrivalRelayUrl, defaultReadFace, keptFloorOf } from "../live-status.js";
import { keptFloorCarriage } from "./floor-carriage.js";
import { servePageWards } from "@lararium/browser/page-ward";
import { pageLifeOf } from "../page-life.js";
import { standVesselPort, turnTabFace, vesselWorkerOfPort, WORKER_FAILED, type VesselAsk, type VesselPort, hasMoved } from "../vessel-port.js";
import type { VesselStatus } from "../vessel-protocol.js";
// `?worker&url`: Vite builds each worker through its worker pipeline and yields the built file's URL. A URL handed on
// indirectly would inline as a `data:` URI, where the worker's own dynamic imports cannot resolve.
import wikiWorkerUrlStr from "../workers/wiki.worker.ts?worker&url";
import vesselWorkerUrlStr from "../workers/vessel.worker.ts?worker&url";
import keeperWorkerUrlStr from "../workers/keeper.worker.ts?worker&url";
import sharedKeeperUrlStr from "../workers/keeper.shared-worker.ts?worker&url";

const VESSEL_IDB = "lares:vessel";

/** The vessel as it stands: its port, the public names it reported, and this tab's place among the origin's tabs. */
export interface StoodVessel {
  readonly vessel: VesselPort;
  readonly did: string;
  readonly verifyingKey: string;
  /** The wiki the vessel shows first; the page's engine opens its port on this one. */
  readonly activeWikiId: string;
  readonly wikiAwaits: string | null;
  /** The face this tab wears, or null where it wears none: another vessel takes this page's wiki only under the same one. */
  readonly face: string | null;
  readonly relayUrl: string | null;
  readonly tab: "owner" | "follower";
}

type EndStage = "seed" | "anchor" | "custody" | "open";

/** Every reading the boot gives off. A surface paints what it chooses; the boot waits on none of them. */
export type VesselBootEvent =
  | { readonly kind: "phase"; readonly phase: string }
  /** The arrival probe went out; until `relay` follows, `bootLocal()` may end it. */
  | { readonly kind: "probing" }
  | { readonly kind: "relay"; readonly relayUrl: string | null }
  /** Who answered for the seed this run (`seed`), and the one line to show where a vessel that dialed before finds its seeding
   *  peer away (`away`: null where the peer answered, and where this vessel never dialed). */
  | { readonly kind: "peer"; readonly seed: PeerSeed["kind"]; readonly away: string | null }
  /** What this browser keeps of the vessel's code: the build that stands, and one that waits for the person's accept. */
  | { readonly kind: "build"; readonly build: BuildReading }
  | { readonly kind: "note"; readonly note: BootNoteKind; readonly tone: "info" | "warn"; readonly text: string }
  | { readonly kind: "status"; readonly status: VesselStatus }
  | { readonly kind: "waits"; readonly waits: readonly StandingWait[] }
  | { readonly kind: "storage"; readonly storage: StorageSaid }
  /** The vessel asks the person. `port` and `refused` carry the ceremony's two doors back to the vessel; `broker` names the ceremony's broker. */
  | { readonly kind: "ask"; readonly ask: VesselAsk; /** True where this tab took the vessel over from another tab and has not stood since. */ readonly takeover: boolean; readonly broker: ReturnType<typeof standCeremonyBroker>; readonly port: (port: MessagePort) => void; readonly refused: (refusal: string) => void }
  | { readonly kind: "ask-settled"; readonly askId: string }
  | { readonly kind: "port-message"; readonly binding: string; readonly islandKey: string; readonly msg: unknown }
  | { readonly kind: "stood"; readonly stood: StoodVessel }
  /** The boot ended short of a standing vessel, or a standing vessel ended: `stage` names where, and `refusal` carries the
   *  vessel's code where it named one. `again` boots afresh. `unmade` names the face this boot went out to make beside standing
   *  ones: those stay whole, and a fresh load of the page stands on them. */
  | { readonly kind: "ended"; readonly stage: EndStage; readonly why: string; readonly refusal?: string; readonly unmade?: string };

/** What one boot note speaks of: the latest note of each kind stands in `state().notes`. */
export type BootNoteKind = "keeper" | "bundle" | "bundle-floor" | "kept-build" | "anchor" | "crossing" | "floor-card";

/** The browser's answer on this origin's storage: the eviction class the page asked for, and the floor line where one stands. */
export interface StorageSaid {
  readonly persistence: "persistent" | "best-effort" | "unknown";
  /** The floor in words (the seven-day line on a best-effort origin); null where storage persists. */
  readonly floor: string | null;
  readonly reason: string;
}

/** The latest of each reading, for a caller that arrives late. */
export interface VesselBootState {
  readonly phases: readonly string[];
  readonly relayUrl: string | null | undefined;
  readonly status: VesselStatus | null;
  readonly waits: readonly StandingWait[];
  readonly notes: Readonly<Partial<Record<BootNoteKind, { readonly tone: "info" | "warn"; readonly text: string }>>>;
  readonly storage: StorageSaid | null;
  /** Who answered for the seed on the latest run; null before the seed read. */
  readonly seed: PeerSeed["kind"] | null;
  /** The one line for a vessel that dialed before and finds its seeding peer away; null where the peer answered or it never dialed. */
  readonly peerAway: string | null;
  /** The build that stands and the one that waits (`kept-build.ts`); null before the boot read them. */
  readonly build: BuildReading | null;
  readonly asks: readonly VesselAsk[];
  readonly stood: StoodVessel | null;
  readonly ended: { readonly stage: EndStage; readonly why: string; readonly refusal?: string } | null;
}

export interface VesselBootEnv {
  readonly location: Location;
  readonly window: Window;
  readonly document: Document;
  readonly fetch: (input: string, init?: RequestInit) => Promise<Response>;
}

/**
 * Boot this tab's vessel. Returns at once: `stood` settles when the vessel stands (it never rejects; a boot that ends short
 * says so by an `ended` event and leaves `stood` pending until `again` brings one up).
 */
export function bootVessel(env: VesselBootEnv = { location, window, document, fetch: (input, init) => fetch(input, init) }) {
  const listeners = new Set<(event: VesselBootEvent) => void>();
  const phases: string[] = [];
  const asks = new Map<string, VesselAsk>();
  let relay: string | null | undefined;
  let status: VesselStatus | null = null;
  let waits: readonly StandingWait[] = [];
  const notes: Partial<Record<BootNoteKind, { tone: "info" | "warn"; text: string }>> = {};
  let storage: StorageSaid | null = null;
  let seedFrom: PeerSeed["kind"] | null = null;
  let peerAway: string | null = null;
  let build: BuildReading | null = null;
  const marks = (): Storage => env.window.localStorage;
  let stoodAs: StoodVessel | null = null;
  /** The founding act this tab carried across its reload, until a vessel stands on it (a boot retry carries it again). */
  let founding: FoundingAct | null = null;
  const tabStorage = (): Storage | null => { try { return sessionStorage; } catch { return null; } };
  /** This tab's own code, by the path its build names it under. */
  const ownCode = new URL(import.meta.url).pathname;
  holdOwnCode(navigator.locks, ownCode);
  const taken = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(BUILD_TAKEN);
  /** What the page says of its own words: which still wait to rest, and when one does. Null until the page hands it over. */
  let words: { unkept(): readonly string[]; onRested(hear: () => void): () => void; /** Say that this tab turns later. */ waits(): void } | null = null;
  let turning = false;
  /** ONE BROWSER RUNS ONE BUILD: a tab on a build the person moved off loads the standing one, once each of its words rests. */
  const turnOnceRested = async (): Promise<void> => {
    if (turning || !words || !await ownCodeLeft(ownCode) || turning || !words) return;
    turning = true;
    const page = words;
    const turn = (): boolean => { if (page.unkept().length > 0) return false; env.location.reload(); return true; };
    if (turn()) return;
    page.waits();
    const stop = page.onRested(() => { if (turn()) stop(); });
  };
  taken?.addEventListener("message", () => { void turnOnceRested(); });
  let endedAs: { stage: EndStage; why: string; refusal?: string } | null = null;
  let settle!: (stood: StoodVessel) => void;
  const stood = new Promise<StoodVessel>((resolve) => { settle = resolve; });
  const emit = (event: VesselBootEvent): void => { for (const listener of listeners) listener(event); };
  const note = (kind: BootNoteKind, tone: "info" | "warn", text: string): void => { (tone === "warn" ? console.warn : console.log)(`[vessel] ${text}`); notes[kind] = { tone, text }; emit({ kind: "note", note: kind, tone, text }); };
  const end = (stage: EndStage, why: string, refusal?: string): void => {
    endedAs = { stage, why, ...(refusal ? { refusal } : {}) };
    console.error(`[vessel] ${why}`);
    emit({ kind: "ended", ...endedAs, ...(endedAs.stage === "open" && founding !== null && founding.beside.length > 0 ? { unmade: faceWhoOf(founding.name) } : {}) });
    hearNext();
  };
  /** Whoever waits on the vessel after the one that left: the next stand wakes them, and so does a boot that ends without one. */
  let awaitingNext: Array<() => void> = [];
  const hearNext = (): void => { const waiting = awaitingNext; awaitingNext = []; for (const wake of waiting) wake(); };
  /**
   * ASK ONLY TO READ, and the question follows this page to whichever vessel stands: a tab that closes takes its vessel along, and the
   * next one answers. An act never comes here, since the vessel that left may have run it. Null where no vessel stands.
   */
  const reads = async <T>(ask: (vessel: VesselPort) => Promise<T>): Promise<T | null> => {
    for (;;) {
      const asked = stoodAs;
      if (!asked) return null;
      try { return await ask(asked.vessel); } catch (error) {
        if (!hasMoved(error) || endedAs !== null) throw error;
        if (stoodAs === asked) await new Promise<void>((wake) => { awaitingNext.push(wake); });
        if (stoodAs === asked) throw error;
      }
    }
  };

  const workerScriptUrl = new URL(wikiWorkerUrlStr, import.meta.url);
  const vesselWorkerUrl = new URL(vesselWorkerUrlStr, import.meta.url);
  const keeperWorkerUrl = new URL(keeperWorkerUrlStr, import.meta.url);
  const sharedKeeperUrl = new URL(sharedKeeperUrlStr, import.meta.url);
  const ceremonyBroker = standCeremonyBroker();

  // THE KEEPER: one per origin where the browser offers a SharedWorker, each tab at its own door to it; elsewhere one dedicated
  // worker per page, whose light ends with the tab. It reads the closure record the build wrote and re-hashes every file it names
  // on its own thread, then says so (`bundle`); the first vessel worker loads only after that word.
  const sharedKeeper = typeof SharedWorker !== "undefined";
  type KeeperDoor = Pick<MessagePort, "postMessage" | "addEventListener">;
  let keeperDoor: KeeperDoor | null = null;
  /** Whether this page's keeper started: true at its first word, false where its worker failed ahead of one. */
  let keeperBundle: Promise<boolean> | null = null;
  let servedImage: string | null = null;
  let vesselStood!: () => void;
  const vesselStands = new Promise<void>((resolve) => { vesselStood = resolve; });
  const keeperBesidePage = (): KeeperDoor => {
    if (keeperDoor) return keeperDoor;
    let door: KeeperDoor;
    let fails: EventTarget;
    let open = (): void => {};
    if (sharedKeeper) {
      const shared = new SharedWorker(sharedKeeperUrl, { type: "module", name: "lares-keeper" });
      door = shared.port; fails = shared; open = () => shared.port.start();
      servePageWards(shared.port, { locks: navigator.locks, name: `lares:keeper-page:${crypto.randomUUID()}` });
    } else {
      const own = new Worker(keeperWorkerUrl, { type: "module", name: "lares-keeper" });
      door = own; fails = own;
      note("keeper", "info", "this browser shares no keeper between tabs: its light ends with this tab");
    }
    keeperBundle = new Promise<boolean>((read) => {
      door.addEventListener("message", (e: Event) => {
        const said = (e as MessageEvent).data as { t?: unknown; image?: unknown; reading?: unknown; why?: unknown; floor?: unknown; floorReading?: unknown; floorWhy?: unknown } | null;
        if (said?.t !== "bundle") return;
        servedImage = typeof said.image === "string" ? said.image : null;
        if (servedImage === null) note("bundle", "warn", `bundle ${String(said.reading)}: ${String(said.why)}`);
        if (typeof said.floor !== "string") note("bundle-floor", "warn", `bundle floor ${String(said.floorReading)}: ${String(said.floorWhy)}`);
        read(true);
      });
      fails.addEventListener("error", () => read(false));
    });
    open();
    keeperDoor = door;
    return door;
  };
  /** A vessel worker beside the page's keeper: the keeper's act door reaches it ahead of every page message. The door names the
   *  floor this vessel mounts, as an earlier stand left it (`canon-standing.ts`); null at a first arrival. */
  const vesselWorkerBesideKeeper = (): Worker => {
    const keeper = keeperBesidePage();
    const worker = new Worker(vesselWorkerUrl, { type: "module", name: "lares-vessel" });
    const { port1, port2 } = new MessageChannel();
    keeper.postMessage({ t: "vessel", mounted: readMountedFloor(marks) }, [port1]);
    worker.postMessage({ t: "keeper:port" }, [port2]);
    // A FULL DATABASE'S SEALED FILES rest in this page's own storage, over a port the worker holds ahead of every hello.
    const overflow = new MessageChannel();
    serveOverflow(overflow.port1, () => env.window.localStorage);
    worker.postMessage({ t: "overflow:port" }, [overflow.port2]);
    return worker;
  };

  /** What this session's keystore last read. A clear one seals no key, so no build waits on its keeper's word. */
  let custody: VesselStatus["custody"];
  /** The person's passphrase, proved at the keeper, admits the waiting build (`build take`). */
  const admitBuild = async (): Promise<string | null> => {
    if (custody === "clear") return null;
    if (!stoodAs) throw new Error("no vessel stands in this tab, so nothing here asks for your passphrase");
    return (await stoodAs.vessel.verb(["build", "take"], defaultReadFace(env.location)) as { image: string }).image;
  };

  /** The vessel this tab leads or follows, and the files' hold it keeps for a worker it built itself. */
  let leading: { readonly vessel: VesselPort; readonly stopLife: () => void; readonly letGo: (() => void) | null; readonly releaseFiles: (() => Promise<void>) | null } | null = null;
  /** The reset stood this tab down: nothing boots here again before the page loads afresh. */
  let down = false;
  /** THE FILES A VESSEL WORKER MAY HOLD: the tab holds `OPFS_HOLD_LOCK` shared for its worker, since the worker's own locks free
   *  at terminate before its OPFS handles do. */
  const holdFiles = (): (() => void) => {
    let letGo = (): void => {};
    const held = new Promise<void>((resolve) => { letGo = resolve; });
    void navigator.locks?.request(OPFS_HOLD_LOCK, { mode: "shared" }, () => held).catch(() => { /* an engine that refuses the lock holds nothing */ });
    return () => letGo();
  };
  const standVessel = (handlers: Parameters<typeof standVesselPort>[1], port?: MessagePort): VesselPort => {
    if (leading) { leading.stopLife(); leading.vessel.terminate(); leading.letGo?.(); leading = null; }
    const owned = port ? null : vesselWorkerBesideKeeper();
    const vessel = standVesselPort(owned ?? vesselWorkerOfPort(port!), handlers);
    // The page's life signals cross to the vessel: a hidden page asks the wiki islands to drain, a leaving one closes its session.
    const stopLife = pageLifeOf(env.window, env.document)((life) => vessel.pageLife(life));
    leading = { vessel, stopLife, letGo: owned ? holdFiles() : null, releaseFiles: owned ? () => releaseOpfsOf(owned) : null };
    return vessel;
  };

  interface Boot { readonly relayUrl: string | undefined; readonly floor: ReturnType<typeof keptFloorOf>["floor"]; readonly floorAnchor: ReturnType<typeof keptFloorOf>["anchor"];
    /** The seeding peer answered for the seed this run: only then does the boot ask it for its build. */
    readonly peerAnswers: boolean;
    /** The seed and its CAS base, absent where the vessel opens on what this browser holds (`seeding-peer.ts`). */
    readonly seed: { readonly genesisCasBaseUrl: string; readonly genesisSeed: GenesisSeed; readonly seedCid: string } | null }

  const lead = async (boot: Boot, port?: MessagePort): Promise<void> => {
    if (down) return;
    // THE CLOSURE VERIFIES BEFORE THE FIRST VESSEL WORKER LOADS a byte of it.
    // EVERY TAB STANDS AT THE SHARED KEEPER'S DOOR, a follower included: the keeper's thread ends with its last connected tab,
    // so a follower's door holds the keys standing while the owner reloads.
    if (sharedKeeper) keeperBesidePage();
    if (!port) {
      keeperBesidePage();
      const started = await keeperBundle;
      if (down) return;
      // NO VESSEL STANDS WITHOUT ITS KEEPER, which it waits for: the start ends by name, the next tab in the queue leads, and another
      // try builds the keeper afresh.
      if (!started) {
        keeperDoor = null;
        floorTab?.stepAside();
        end("open", "the worker that keeps this browser's keys did not start; try again, or reload this page", "keeper-failed");
        return;
      }
      vesselStood();
    }
    let openedYet = false, worn: string | null = null;
    let opened!: (vessel: NonNullable<VesselStatus["vessel"]>) => void;
    let ended!: (why: { readonly why: string; readonly stage: "custody" | "open"; readonly refusal: string | undefined }) => void;
    const reported = new Promise<NonNullable<VesselStatus["vessel"]>>((resolve) => { opened = resolve; });
    const stopped = new Promise<{ readonly why: string; readonly stage: "custody" | "open"; readonly refusal: string | undefined }>((resolve) => { ended = resolve; });
    const vessel: VesselPort = standVessel({
      onPhase: (phase) => { phases.push(phase); emit({ kind: "phase", phase }); },
      onWaits: (standing) => { waits = standing; emit({ kind: "waits", waits }); },
      onPortMessage: (binding, islandKey, msg) => emit({ kind: "port-message", binding, islandKey, msg }),
      onStatus: (next) => {
        status = next;
        if (next.custody !== undefined) custody = next.custody;
        // Each status says one part, and the face comes before the vessel that wears it.
        if (next.face !== undefined) worn = next.face;
        emit({ kind: "status", status: next });
        turnTabFace(next, () => env.location.reload());
        if (next.canon) keepMountedFloor(marks, nextMountOf(next.canon));
        if (next.vessel) opened(next.vessel);
        // THE FACE'S LAST SESSION CLOSED AND THE VESSEL RESTS AT ITS FLOOR: a page the browser restores from its back-forward
        // cache holds a session that stands closed, so it boots afresh and asks for its unlock again.
        if (next.floor === "floor" && openedYet) env.window.addEventListener("pageshow", (e) => { if ((e as PageTransitionEvent).persisted) env.location.reload(); }, { once: true });
      },
      onAsk: (ask) => {
        asks.set(ask.askId, ask);
        emit({ kind: "ask", ask, takeover, broker: ceremonyBroker, port: (ceremonyPort) => vessel.ceremonyPort(ask.askId, ceremonyPort), refused: (refusal) => vessel.ceremonyRefused(ask.askId, refusal) });
      },
      onAskSettled: (askId) => { asks.delete(askId); emit({ kind: "ask-settled", askId }); },
      onEnded: (why, stage, refusal) => { ended({ why, stage, refusal }); if (openedYet) end(stage, why, refusal); },
    }, port);
    vessel.hello({
      idbName: VESSEL_IDB, hostId: "elyncia-browser", wikiId: "herm",
      ...(boot.seed ? { genesisSeed: boot.seed.genesisSeed, genesisCasBaseUrl: boot.seed.genesisCasBaseUrl } : {}),
      workerScriptUrl: workerScriptUrl.href,
      ...(boot.relayUrl ? { relayUrl: boot.relayUrl } : {}),
      ...(boot.floor ? { floorCard: boot.floor.text } : {}),
      ...(boot.floorAnchor ? { floorAnchor: boot.floorAnchor } : {}),
      // THE FOUNDING ACT RIDES THIS HELLO: the ask, and the pet name the person gave the face.
      ...(founding ? foundingHello(founding) : {}),
    });
    const outcome = await Promise.race([reported.then((v) => ({ kind: "stood" as const, v })), stopped.then((e) => ({ kind: "ended" as const, e }))]);
    // A leader whose vessel REFUSED to open keeps the lead (no other tab could open the store either); `again` retries. One whose
    // vessel thread failed ends that thread, lets the files go and steps aside, so the next tab in the queue leads.
    if (outcome.kind === "ended") {
      if (!port && outcome.e.refusal === WORKER_FAILED && leading?.vessel === vessel) {
        const failed = leading;
        leading = null;
        failed.stopLife(); failed.vessel.terminate(); failed.letGo?.();
        floorTab?.stepAside();
      }
      end(outcome.e.stage, outcome.e.why, outcome.e.refusal);
      void turnOnceRested();
      return;
    }
    openedYet = true;
    takeover = false;
    endedAs = null;
    founding = null;
    stoodAs = { vessel, did: outcome.v.did, verifyingKey: outcome.v.verifyingKey, activeWikiId: outcome.v.activeWikiId, wikiAwaits: outcome.v.wikiAwaits ?? null, face: worn,
      relayUrl: boot.relayUrl ?? null, tab: port ? "follower" : "owner" };
    vesselMark(marks, VESSEL_STOOD_KEY, true);
    // THE VESSEL KEEPS ITS OWN CODE (`kept-build.ts`): the build it runs stands in this browser, and its next waking asks no peer
    // for it. A newer build the seeding peer serves rests beside it and WAITS; the person's accept alone takes it (`takeBuild`).
    const hearBuild = (reading: BuildReading): void => { build = reading; emit({ kind: "build", build: reading }); };
    const cleared = clearLeftBuilds(navigator.locks);
    void turnOnceRested();
    if (!port && boot.peerAnswers) {
      void cleared.then(keepPeerBuild).then(async (kept) => {
        if ("why" in kept) { note("kept-build", "warn", `this vessel kept no build from its seeding peer this load: ${kept.why}`); hearBuild(await readBuilds()); return; }
        if (kept.waiting) note("kept-build", "info", `a newer build ${kept.waiting.build.slice(0, 12)} waits beside this vessel's own (${kept.waiting.verified ? "verified whole" : "unverified"}): it takes over by the person's accept alone`);
        else note("kept-build", "info", `this vessel keeps its own code (build ${String(kept.standing).slice(0, 12)}): it starts from it with no peer in reach`);
        hearBuild(kept);
      });
      if (boot.seed) void keepSeed(boot.seed.seedCid);
    } else void cleared.then(readBuilds).then(hearBuild);
    // The page alone may ask `navigator.storage.persist()`, so the boot asks it and reports the floor's reading.
    void requestDurableStorage().then((reading) => { storage = { persistence: reading.persistence, floor: storageFloorReport(reading), reason: reading.reason }; emit({ kind: "storage", storage }); }).catch(() => { /* an unreadable storage surface reports nothing */ });
    env.window.addEventListener("online", () => vessel.reconnect());
    emit({ kind: "stood", stood: stoodAs });
    settle(stoodAs);
    hearNext();
  };

  let floorTab: ReturnType<typeof standFloorTab> | null = null;
  /** The latest run's boot: a tab that asks for the store later stands on what that run read. */
  let bootNow: Boot;
  /** `followed`: this tab rode another tab's vessel. `takeover`: the floor then fell to it, and its own vessel has yet to stand. */
  let followed = false;
  let takeover = false;
  /** The person's word that ends a pending probe; a no-op once the probe answered. */
  let pressLocal = (): void => {};
  const run = async (): Promise<void> => {
    if (down) return;
    endedAs = null;
    phases.length = 0;
    // The founding door stashed its act; this boot takes it, and the vessel founds a face wearing the name over its floor.
    founding = founding ?? takeStashedFounding(tabStorage());
    const local = new Promise<void>((resolve) => { pressLocal = resolve; });
    emit({ kind: "probing" });
    const probed = await arrivalRelayUrl(env.location, (input, init) => env.fetch(input, init), local);
    relay = probed ?? null;
    emit({ kind: "relay", relayUrl: relay });
    const { floor, anchor: floorAnchor } = keptFloorOf(keptFloorCarriage(() => localStorage, env.location.origin), readHearthFloorCard);
    // The seed and its CAS blobs come off the hearth's own /genesis alone; no URL key chooses them.
    const genesisCasBaseUrl = genesisSeedBase(env.location.origin);
    const served = await readPeerSeed(genesisCasBaseUrl, (input) => env.fetch(input, { cache: "no-store" }), vesselMark(marks, VESSEL_STOOD_KEY));
    // A SEED THE PEER DID NOT SERVE THIS LOAD DIALS NOTHING: no anchor reads against it, so the vessel stands local.
    const relayUrl = served.kind === "served" ? probed : undefined;
    if (probed && !relayUrl) { relay = null; emit({ kind: "relay", relayUrl: null }); }
    seedFrom = served.kind;
    if (served.kind === "unserved") { peerAway = null; emit({ kind: "peer", seed: served.kind, away: null }); end("seed", served.why); return; }
    // ONE PLAIN LINE, and only for a vessel that dialed this peer before: one that never dialed lost no peer.
    peerAway = served.kind !== "served" && vesselMark(marks, VESSEL_DIALED_KEY) ? peerAwayWords(env.location.origin) : null;
    if (served.kind === "held") console.warn(`[vessel] the seeding peer at ${env.location.origin} served no seed (${served.why}): this vessel opens on its founding record and the files it holds`);
    else if (served.kind === "kept") console.warn(`[vessel] the seeding peer at ${env.location.origin} does not answer: this vessel boots on the seed it last stood on`);
    emit({ kind: "peer", seed: served.kind, away: peerAway });
    // THE ANCHOR, before any crossing: a served seed whose CID differs from the one the hearth's descriptor names refuses by name.
    if (relayUrl && served.kind === "served") {
      const verdict = genesisCrossingVerdict(served.cid, await arrivalSeedAnchor(relayUrl, (input) => env.fetch(input, { cache: "no-store" })), { pageOrigin: env.location.origin });
      if (verdict.kind === "refuse") { end("anchor", verdict.text); return; }
      if (verdict.kind === "uncompared") note("anchor", "warn", verdict.text);
      note("crossing", "info", `CROSSING → ${relayUrl}`);
      vesselMark(marks, VESSEL_DIALED_KEY, true);
      if (floor && floor.card === null) note("floor-card", "warn", "the floor card this browser kept does not read");
      else if (floor && !floorAnchor) note("floor-card", "warn", "the floor card carries no weight alone: it files only against the place AID");
    } else note("crossing", "info", "PURE LOCAL BOOT: no node vessel dialled");
    const boot: Boot = { relayUrl, floor, floorAnchor, peerAnswers: served.kind === "served", seed: served.kind === "held" ? null : { genesisCasBaseUrl, genesisSeed: served.seed as GenesisSeed, seedCid: served.cid } };
    bootNow = boot;
    const broker = await ceremonyBroker;
    if ("refusal" in broker || !navigator.locks) { await lead(boot); return; }
    if (floorTab) {
      if (floorTab.role() === "owner") await lead(boot);
      else if (floorTab.role() === "follower") env.location.reload();
      else floorTab.ask();
      return;
    }
    floorTab = standFloorTab({
      locks: navigator.locks, lockName: vesselLeaderLockName(VESSEL_IDB), tabSession: crypto.randomUUID(),
      broker: {
        post: (m, t) => broker.worker.postMessage(m, t ?? []),
        renewed: broker.renewed,
        listen: (listener) => {
          const receive = (e: MessageEvent): void => listener(e.data, e.ports);
          navigator.serviceWorker.addEventListener("message", receive);
          return () => navigator.serviceWorker.removeEventListener("message", receive);
        },
      },
      pageLife: pageLifeOf(env.window, env.document),
      // A FOLLOWER'S ASK WAITS ON THE STAND: the leader builds its vessel only once its keeper read the bundle, so a port asked
      // meanwhile answers from the vessel that stands then.
      lead: () => { takeover = followed; void lead(bootNow); return { mintPort: (w, s) => vesselStands.then(() => leading ? leading.vessel.mintPort(w, s) : null) }; },
      follow: (port) => { followed = true; void lead(bootNow, port); },
      waits: () => { const phase = "waiting for another open tab to share its house"; phases.push(phase); emit({ kind: "phase", phase }); },
    });
  };
  void run();

  return {
    stood,
    /** Subscribe to every reading from here on; `state()` answers what came before. */
    on(listener: (event: VesselBootEvent) => void): () => void { listeners.add(listener); return () => { listeners.delete(listener); }; },
    state: (): VesselBootState => ({ phases: [...phases], relayUrl: relay, status, waits, notes: { ...notes }, storage, seed: seedFrom, peerAway, build, asks: [...asks.values()], stood: stoodAs, ended: endedAs }),
    /** THE PERSON'S ACCEPT TAKES THE WAITING BUILD (`kept-build.ts`): the pointer moves, and the next load runs it. The caller
     *  reloads. A build that waits unverified, or none, answers `why` and moves nothing. */
    async takeBuild(): Promise<{ readonly taken: string } | { readonly why: string }> {
      const answer = await takeWaitingBuild(admitBuild);
      const reading = await readBuilds();
      build = reading;
      emit({ kind: "build", build: reading });
      if ("taken" in answer) taken?.postMessage(answer.taken);
      return answer;
    },
    /** The page hands over the reading of its own words, so an accept in another tab turns this one once they rest. */
    turnsWith(reading: NonNullable<typeof words>): void { words = reading; void turnOnceRested(); },
    /** Ask the vessel a question that only reads; a vessel that leaves hands it to the next. */
    reads,
    /** End a relay probe that has not answered: the boot goes on with no house dialled. */
    bootLocal(): void { pressLocal(); },
    /**
     * THE FOUNDING DOOR (`found-face.ts`): the person names a face, the act rides this tab's storage for one boot, and the page
     * loads again. The act names the faces this browser holds now, read off the vessel that stands; with none standing, a first.
     */
    found: makeFoundingDoor({
      storage: tabStorage,
      standing: async () => {
        if (!stoodAs) return [];
        const read = await reads((vessel) => vessel.verb(["vessel", "read"], defaultReadFace(env.location))) as { faces?: { named?: unknown } } | null;
        const named = read?.faces?.named;
        if (!Array.isArray(named) || !named.every((face) => typeof face === "string")) throw new Error("the vessel did not say which faces stand here");
        return named as string[];
      },
      reload: () => env.location.reload(),
    }),
    /**
     * STAND THIS TAB DOWN for a reset the person confirmed (`reset-tab.ts`): its vessel worker lets go of the files first and then
     * ends, and the keeper drops its keys and ends with it. Nothing boots here until the page loads again.
     */
    standDown(): void {
      if (down) return;
      down = true;
      const held = leading;
      leading = null;
      held?.stopLife();
      const end = (): void => { held?.vessel.terminate(); held?.letGo?.(); };
      if (held?.releaseFiles) void held.releaseFiles().then(end); else end();
      keeperDoor?.postMessage({ t: "end" });
    },
    /** Boot again after an `ended` (an unlock the person declined, a store another tab held): a fresh worker, the same road. */
    again(): void { if (endedAs !== null) { stoodAs = null; void run(); } },
  };
}
