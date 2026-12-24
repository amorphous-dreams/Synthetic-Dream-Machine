declare const __LAR_WALK_DOOR__: boolean;
/**
 * lararium-web — the Web-surface assembly.
 *
 * This package owns page composition and the visible projection edge: it resolves served Worker assets,
 * builds the vessel worker (the browser vessel runs there, on its own thread: `workers/vessel.worker.ts`), paints returned
 * frames, and relays named DOM events and bounded input back over the vessel port (`vessel-port.ts`). It owns no TW5 truth: the one engine it runs in the page is the MIRROR (DreamDOM D3), unprivileged,
 * holding no keys and no truth, booted through one private door that takes the D2 port binding and fed by that port alone.
 * Direct web-surface tests remain small; the browser vessel and TW5 seams carry their own focused coverage.
 */

/**
 * @lararium/web — DOM, Vite, and projection capability atoms for the Web-surface assembly.
 *
 * A sovereign causal island boots in the browser (its own key, IndexedDB, genesis
 * bytes) and — when a hearth's porch is reachable — reads the Nexus's floor off it (the node-less
 * path: an anon browser vessel consuming the read-only substrate, the elyncia.app
 * story), verifying every step on the vessel worker's thread. Location-agnostic: served from localhost / LAN / elyncia.app,
 * the vessel always runs in this browser; the origin is a static host, never an authority.
 */
import { mountFleetRootDoor, mountFleetSeatDoor } from "./fleet/fleet-root-door.js";
import { showCarriage, takeCarriage } from "./fleet/carriage-panel.js";
import { createLoafBuffer } from "./loaf-buffer.js";
import {
  DAEMON_SURFACE_ID, requestDurableStorage, storageFloorReport, vesselLeaderLockName, type HearthFloorRead,
} from "@lararium/browser/page";
import { phoneSeatExplanation, ambientPhoneSeatHost, seedRestStatus } from "./phone-seat.js";
import { selectTabFace, standVesselPort, vesselWorkerOfPort, VesselRefused, type VesselAsk, type VesselPort } from "./vessel-port.js";
import type { VesselStatus } from "./vessel-protocol.js";
import { paintCeremonyAsk, paintResetAsk, resetAskAnswer, settleCeremonyAsk, standCeremonyBroker, standingAsks } from "./ceremony-page.js";
import { OPFS_HOLD_LOCK, RESET_CHANNEL } from "./ceremony-protocol.js";
import { OPFS_RELEASE } from "@lararium/browser/opfs-hold";
import { originAskRecord } from "./ceremony/reset-core.js";
import { standResetTab } from "./reset-tab.js";
import { paintJoinsWaiting, type JoinWaitingDoors } from "./fleet/join-waiting.js";
import type { GenesisSeed } from "@lararium/mesh/genesis-doc";
import { LAR_WHOLE_VALUE_MAX_CHARS } from "@lararium/mesh/lar-camera";
import { readFloorCardCarriage, readHearthFloorCard } from "@lararium/mesh/hearth-floor-pins";
import { createProjectionSink } from "./projection-sink.js";
import { pageLifeOf, paintRest } from "./page-life.js";
import { createWaits } from "./wait-glass.js";
import { waitBoard, waitWords, type StandingWait } from "@lararium/mesh/nalu";
import { pagePortDelivery, standPagePort } from "./page-port.js";
import { standPageMirror } from "./page-mirror.js";
import { pageReadings, toneOfClass } from "./console-readings.js";
import { paintPaneLabel } from "./pane-label.js";
import { standFloorTab } from "./floor-tab.js";
import { defaultReadFace, keptFloorOf, readFloorCarriage, mountLiveStatus, sameOriginRelayUrl, arrivalRelayUrl } from "./live-status.js";
// The materialize-fresh boot artifact: the PLAIN-DATA oracle seed (seed.json), read off the genesis base the page's URL names
// (the hearth's Pronaos serves its own). The page carries no seed of its own, and checks the one it reads against the hearth's
// arrival descriptor before it crosses (`genesis-anchor.ts`).
import { arrivalSeedAnchor, genesisCrossingVerdict, genesisSeedBase, readServedSeed } from "./genesis-anchor.js";
import { keepVisit } from "./kept-visit.js";
import { ConsoleRefused, standConsoleVerbs } from "./console-verbs.js";
import { installConsoleDoor, readVesselBesidePage, standConsoleDoor } from "./console-door.js";
// `?worker&url` — Vite builds each worker shim through its worker pipeline and yields the built
// bundle's URL (a real /assets file). A standalone `new URL("./x.ts", import.meta.url)` passed
// INDIRECTLY to the vessel got inlined as a `data:` URI, where the worker's dynamic imports
// (keyhive-WASM-first, then the chain) cannot resolve — the daemon/wiki boot's silent death.
import daemonWorkerUrlStr from "./workers/daemon.worker.ts?worker&url";
import wikiWorkerUrlStr  from "./workers/wiki.worker.ts?worker&url";
// The vessel worker: the browser vessel's own thread. The page builds it and talks to it over its port alone.
import vesselWorkerUrlStr from "./workers/vessel.worker.ts?worker&url";
import keeperWorkerUrlStr from "./workers/keeper.worker.ts?worker&url";

const daemonWorkerUrl  = new URL(daemonWorkerUrlStr, import.meta.url);
const workerScriptUrl = new URL(wikiWorkerUrlStr,  import.meta.url);
const vesselWorkerUrl = new URL(vesselWorkerUrlStr, import.meta.url);
const keeperWorkerUrl = new URL(keeperWorkerUrlStr, import.meta.url);
// C4's explicit diagnostic flag travels only to the daemon Worker, on that worker's own script URL. A harness raises it in this
// tab's sessionStorage before the page loads; the page's address carries no switch (its query and fragment stay TW5's own).
// Ordinary browser boots create the exact same worker URL they carried before.
const C4_TRACE_KEY = "lares:c4trace";
const c4TraceAsked = (): boolean => { try { return sessionStorage.getItem(C4_TRACE_KEY) === "1"; } catch { return false; } };
if (c4TraceAsked()) {
  daemonWorkerUrl.searchParams.set("c4trace", "1");
}
const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;

const VESSEL_IDB = "lares:vessel";

// Page instruments report what the browser exposes. They never decide whether a boot succeeds.
const vesselLoaf = createLoafBuffer();
const vesselLoafSupported = typeof PerformanceObserver !== "undefined"
  && PerformanceObserver.supportedEntryTypes.includes("long-animation-frame");
if (vesselLoafSupported) {
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      const frame = entry as PerformanceEntry & { blockingDuration?: number };
      vesselLoaf.push({ startTime: frame.startTime, duration: frame.duration, blockingDuration: frame.blockingDuration ?? 0 });
    }
  }).observe({ type: "long-animation-frame", buffered: true });
}
let firstPaintReported = false;
let firstPaintHeap: number | null = null;
const showPageInstruments = (): void => {
  const vessel = document.getElementById("vessel");
  if (!vessel || !firstPaintReported) return;
  const show = (label: string, value: string): void => {
    const existing = [...vessel.querySelectorAll<HTMLElement>(".line")]
      .find((item) => item.querySelector(".k")?.textContent === label)?.querySelector<HTMLElement>(".v");
    if (existing) existing.textContent = value;
    else textLine(vessel, label, value);
    pageReadings.set(label, value);
  };
  show("LoAF", vesselLoafSupported ? `${vesselLoaf.observed()} observed` : "absent");
  show("heap after first paint", firstPaintHeap === null ? "absent" : `${firstPaintHeap} bytes`);
};
function reportFirstPaint(): void {
  if (firstPaintReported) return;
  firstPaintReported = true;
  requestAnimationFrame(() => {
    const heap = (performance as Performance & { memory?: { usedJSHeapSize?: number } }).memory?.usedJSHeapSize;
    firstPaintHeap = typeof heap === "number" ? heap : null;
    const reading = {
      longAnimationFrames: vesselLoafSupported ? { supported: true, observed: vesselLoaf.observed(), entries: [...vesselLoaf.entries()] } : { supported: false, reading: "absent" },
      heapAfterFirstPaint: typeof heap === "number" ? { bytes: heap } : { reading: "absent" },
    };
    (window as Window & { __larVesselMetrics?: typeof reading }).__larVesselMetrics = reading;
    console.log("[vessel] page instruments", reading);
    showPageInstruments();
  });
}

/**
 * THIS TAB'S CUSTODY DOOR (operator ruling 2026-10-18: each browser tab asks for its own unlock, and no unlock
 * crosses between tabs; the ceremony, operator ruling 2026-11-05: "Approve"). The vessel worker raises the ask;
 * the page paints its public words and one button, and the button opens the clean ceremony document, which takes the
 * secret and sends its bytes down its own brokered port to the vessel worker. The page paints no secret form and holds
 * no byte of a route. The broker stands at the floor, with no secret held.
 */
const ceremonyBroker = standCeremonyBroker();

function paintAsk(ask: VesselAsk, vessel: VesselPort): void {
  paintCeremonyAsk(document, ask, { broker: ceremonyBroker, port: (port) => vessel.ceremonyPort(ask.askId, port), refused: (refusal) => vessel.ceremonyRefused(ask.askId, refusal) });
}

function settleAsk(askId: string): void { settleCeremonyAsk(document, askId); }

function textLine(parent: HTMLElement, k: string, v: string, cls = ""): void {
  const d = document.createElement("div");
  d.className = "line";
  const ke = document.createElement("span"); ke.className = "k"; ke.textContent = k;
  const ve = document.createElement("span"); ve.className = "v " + cls; ve.textContent = v;
  d.append(ke, ve);
  parent.appendChild(d);
}
/** The readings a page id says too (`console-readings.ts`): the mirror lists them as tiddlers. */
const READING_OF_ID: Readonly<Record<string, string>> = { "status": "status", "floor-status": "floor" };
function set(id: string, text: string, cls = ""): void {
  const el = $(id); el.textContent = text; el.className = "v " + cls;
  const reading = READING_OF_ID[id];
  if (reading) pageReadings.set(reading, text, toneOfClass(cls));
}

// The floor — the Nexus's one public answer. The page reads it only through its own vessel, which fetches the hearth's porch
// (`/floor/<Nexus AID>`) and the head release's blobs by CID, and verifies every step here: the epoch lineage re-derives the
// AID the floor card (or the admit) carries, the head release seals as a seat of its epoch under the cabal's approval of the
// manifest's exact bytes, and each blob hashes to its CID. The read face is the node that served this page, and no URL
// names another. The read records no acceptance: the page's running floor stays the genesis floor it booted on.
type FloorReader = (baseUrl: string) => Promise<HearthFloorRead>;
async function readFloor(read: FloorReader): Promise<void> {
  const readFace = defaultReadFace(location);
  const say = (text: string, cls = ""): void => set("floor-status", text, cls);
  say(`reading the porch at ${readFace} …`);
  try {
    const r = await read(readFace);
    if (r.ok) {
      const floorEl = $("floor"); floorEl.replaceChildren();
      textLine(floorEl, "status", "✓ verified floor", "ok");
      textLine(floorEl, "release", r.head.cid.slice(0, 16) + "…");
      textLine(floorEl, "epoch", r.head.body.epoch.slice(0, 22) + "…");
      pageReadings.set("floor", "✓ verified floor", "ok");
      pageReadings.set("floor release", r.head.cid.slice(0, 16) + "…");
      pageReadings.set("floor epoch", r.head.body.epoch.slice(0, 22) + "…");
      textLine(floorEl, "prior", r.head.body.prior ? r.head.body.prior.slice(0, 16) + "…" : "(the Nexus's first release)");
      textLine(floorEl, "manifest", r.head.body.manifest);
      for (const [slug, held] of Object.entries(r.entries).sort(([a], [b]) => (a < b ? -1 : 1))) textLine(floorEl, `${slug} entries`, String(Object.keys(held).length));
      for (const refused of r.refused) textLine(floorEl, "set aside", `${refused.keyCid.slice(0, 16)}… ${refused.reason}${refused.detail ? ` (${refused.detail})` : ""}`, "warn");
    } else {
      say(`✗ ${r.reason}${r.detail ? ` — ${r.detail}` : ""}`, "warn");
    }
  } catch (e) {
    say(`✗ ${e instanceof Error ? e.message : String(e)}`, "warn");
  }
}

// The projection-nalu sink: one pane, painted by whichever surface holds the vessel's projection gate. The
// sink scopes revisions to a surface and stamps each returned event with the surface that painted its target
// (`projection-sink`); boot arms its return leg once the vessel stands.
const projectionSink = createProjectionSink($("projection"), { inputMaxChars: LAR_WHOLE_VALUE_MAX_CHARS, addressBar: true });

/**
 * THE ACT TO FINISH A JOIN, carried across one boot: the name of the face to open, and nothing else. The admit enters the vessel
 * at the identity seat, before the PersonaGroup, the relay caps and the Handle stand, so a landed join re-enters through boot.
 * The answer itself rests in the vessel's own custody until the face stands, so a boot that stops costs the person nothing: the
 * read here removes the act, and the next plain load stands where this browser stood before, with the join still waiting.
 */
const FINISH_JOIN_KEY = "lares:finish-join";
function takeFinishJoin(): string | null {
  try {
    const face = sessionStorage.getItem(FINISH_JOIN_KEY);
    if (face) sessionStorage.removeItem(FINISH_JOIN_KEY);
    return face || null;
  } catch { return null; }
}
/** Boot again to finish the join that waits for `face`. */
function finishJoin(face: string): void {
  try { sessionStorage.setItem(FINISH_JOIN_KEY, face); }
  catch {
    $("admit-status").textContent = "✗ this browser withholds sessionStorage, so the page cannot carry the act across its reload. The answer stays kept here.";
    $("admit-status").className = "err";
    return;
  }
  location.reload();
}
/** The joins that wait in this browser, as the vessel last named them, painted with the acts a standing vessel offers. */
let joinsWaiting: NonNullable<VesselStatus["joins"]> = [];
let joinDoors: JoinWaitingDoors | null = null;
const paintJoins = (): void => paintJoinsWaiting($("join-waiting"), joinsWaiting, joinDoors);

/**
 * The place AID a person handed across apart from the floor card, kept per origin so the next arrival anchors without handing it
 * again. localStorage holds a per-viewer convenience: a private window or blocked storage reads none, and the card then refuses
 * `place-unanchored` until the AID is handed again.
 */
const FLOOR_ANCHOR_KEY = "lares:floor-anchor";
function keptFloorAnchor(): { readonly aid: string; readonly via: "transfer" } | null {
  try {
    const aid = localStorage.getItem(`${FLOOR_ANCHOR_KEY}:${location.origin}`);
    return aid && /^[0-9a-f]{64}$/.test(aid) ? { aid, via: "transfer" } : null;
  } catch { return null; }
}
function keepFloorAnchor(anchor: { readonly aid: string }): void {
  try { localStorage.setItem(`${FLOOR_ANCHOR_KEY}:${location.origin}`, anchor.aid); } catch { /* nothing kept */ }
}

/**
 * The hearth's floor card a person carried in at the carriage door, kept per origin beside the anchor so the next arrival reads
 * under it without carrying it again. A public, signed claim: it opens nothing, and it files only against the anchor.
 */
const FLOOR_CARD_KEY = "lares:floor-card";
function keptFloorCard(): string | null {
  try { return localStorage.getItem(`${FLOOR_CARD_KEY}:${location.origin}`); } catch { return null; }
}
function keepFloorCard(text: string): boolean {
  try { localStorage.setItem(`${FLOOR_CARD_KEY}:${location.origin}`, text); return true; } catch { return false; }
}
/**
 * THE FLOOR'S CARRIAGE DOOR: the hearth's floor card and the place AID reach this device by a person's hand (paste, file or QR off
 * the hearth's banner), each by its own act, and never by a URL (the fragment stays the wiki's own permalink). A card or an
 * anchor that reads rests per origin and the page boots again under it.
 */
function mountFloorCarriageDoor(): void {
  const host = document.getElementById("floor-carriage-door");
  if (!host || host.dataset["larWired"]) return;
  host.dataset["larWired"] = "1";
  const said = document.getElementById("floor-carriage-status");
  const say = (text: string, cls: string): void => { if (said) { said.textContent = text; said.className = cls; } };
  takeCarriage(host, {
    label: "the hearth's floor card, or its place AID",
    onText: (text) => {
      const carried = readFloorCarriage(text, { file: readFloorCardCarriage, card: readHearthFloorCard });
      if (carried === null) { say("✗ neither a floor card file nor a place AID: carry the card the hearth's banner prints, then the AID on its own line.", "err"); return; }
      if (carried.kind === "card" && carried.card === null) { say("✗ the floor card does not read: carry the whole card the hearth's banner prints.", "err"); return; }
      const kept = carried.kind === "card" ? keepFloorCard(carried.text) : (keepFloorAnchor(carried), keptFloorAnchor()?.aid === carried.aid);
      if (!kept) { say("✗ this browser withholds storage, so nothing carried rests here.", "err"); return; }
      say(carried.kind === "card" ? "✓ floor card kept · booting under it" : "✓ place anchor kept · booting under it", "ok");
      location.reload();
    },
  });
}

/**
 * THE INVITE DOOR: a Nexus's invite seed comes in here alone, pasted or opened as a file, never
 * off the URL (the-veil-ladder #/the-base-model, ruling 5). The page hands the text to its keeper's hand, which reads the seed
 * and admits its Nexus floor pin and bundle under the place tree; the anon floor stood first and stays. A tab that built no
 * keeper says so.
 */
function mountInviteDoor(): void {
  const host = document.getElementById("invite-carriage-door");
  if (!host || host.dataset["larWired"]) return;
  host.dataset["larWired"] = "1";
  const said = document.getElementById("invite-carriage-status");
  const say = (text: string, cls: string): void => { if (said) { said.textContent = text; said.className = cls; } };
  takeCarriage(host, {
    label: "a Nexus's invite seed",
    onText: (text) => {
      void keeperHand("invite", { seed: text }).then(
        (v) => { const r = v as { nexus?: string }; say(`✓ invited · the keeper admits ${String(r.nexus ?? "the Nexus").slice(0, 18)}…'s floor pin and bundle`, "ok"); },
        (e: unknown) => say(`✗ ${e instanceof Error ? e.message : String(e)}`, "err"));
    },
  });
}

/** The fleet-join file a paste carries, by its `kind`: an offer to request against, an answer to land, or neither. */
function fleetJoinFileOf(text: string): { readonly kind: "fleet-join-offer" | "fleet-join-answer"; readonly value: unknown } | null {
  let value: unknown;
  try { value = JSON.parse(text.trim()); } catch { return null; }
  const kind = typeof value === "object" && value !== null ? (value as { kind?: unknown }).kind : undefined;
  return kind === "fleet-join-offer" || kind === "fleet-join-answer" ? { kind, value } : null;
}

/**
 * Mount the identity + admit surface: this vessel names its own key, writes the command that starts a fleet join,
 * and takes the files back as pastes. THE FLEET-JOIN DOOR: the root holder's offer pastes in, and this browser
 * answers with its request (its face-scoped keys mint here); the root holder's answer pastes in, and this browser
 * lands it, keeps it, and re-enters boot on it. The paste box reads a fleet-join offer or answer only.
 *
 * The alternative path costs a human a devtools console on a phone. The key, the command, and the door
 * all live on the page instead — the vessel says the one thing only it holds, and reads back the one
 * thing only the node can sign. `fleetJoinFileOf` adjudicates: a refusal states itself and the page
 * stands unchanged, because a garbled paste means the admit DID NOT ARRIVE, never that an attack landed.
 */
function mountAdmitSurface(verifyingKeyHex: string, vessel: VesselPort): void {
  const keyEl = $("vessel-key"), cmdEl = $("admit-cmd"), statusEl = $("admit-status");
  const paste = document.getElementById("admit-paste") as HTMLTextAreaElement | null;
  const apply = document.getElementById("admit-apply") as HTMLButtonElement | null;
  keyEl.textContent = verifyingKeyHex;
  cmdEl.textContent = "lares fleet join offer out=offer.json";

  // Copy where the platform grants a clipboard; SELECT where it does not (an insecure origin, an older
  // browser). A selected span is a thumb away from the OS copy affordance, so the path never dead-ends.
  const copyFrom = (el: HTMLElement, btn: HTMLButtonElement, current: () => boolean): void => {
    const text = el.textContent ?? "";
    const done = (label: string): void => { if (current()) btn.textContent = label; };
    void (async () => {
      try { await navigator.clipboard.writeText(text); done("copied ✓"); }
      catch {
        const r = document.createRange(); r.selectNodeContents(el);
        const s = getSelection(); s?.removeAllRanges(); s?.addRange(r);
        done("selected — copy");
      }
    })();
  };
  for (const [btnId, srcEl] of [["copy-key", keyEl], ["copy-cmd", cmdEl]] as const) {
    const btn = document.getElementById(btnId) as HTMLButtonElement | null;
    if (!btn) continue;
    btn.dataset["label"] = btn.textContent ?? "copy";
    let generation = 0;
    const restore = (): void => { generation++; btn.textContent = btn.dataset["label"]!; };
    btn.addEventListener("pointerleave", restore);
    btn.addEventListener("blur", restore);
    btn.addEventListener("click", () => {
      restore();
      const copyGeneration = generation;
      copyFrom(srcEl, btn, () => generation === copyGeneration);
    });
  }

  if (!paste || !apply) return;
  apply.addEventListener("click", () => {
    const file = fleetJoinFileOf(paste.value);
    if (file) {
      apply.disabled = true;
      void (async () => {
        try {
          if (file.kind === "fleet-join-offer") {
            // Another join standing pending would strand this page: the human may abandon it here, by name.
            // A JOIN MINTS FACE SECRETS (the face-scoped key, then the address secret): the vessel binds the slot first, in this tab.
            const text = paste.value;
            const request = await vessel.joinOffer(text).catch(async (err: unknown) => {
              if (!(err instanceof VesselRefused && err.refusal === "join-pending")) throw err;
              if (!confirm("Another fleet join stands pending in this browser. Abandon it, and request against this offer instead?")) throw err;
              await vessel.joinAbandon((file.value as { personaGroup: string }).personaGroup);
              return vessel.joinOffer(text);
            });
            paste.value = request.text;
            paste.select();
            // leaf-fleet (Leaf-Wright): the request also shows as a file to save and QR codes for the root holder's lens.
            const shown = document.getElementById("admit-carriage");
            if (shown) showCarriage(shown, { text: request.text, fileName: "request.json", label: "this browser's fleet-join request" });
            statusEl.textContent = "✓ request minted — carry it back to the root holder (its page's fleet door takes it by paste, file or camera; a node takes `lares fleet join answer <request-file>`), then paste the answer here.";
            statusEl.className = "ok";
            return;
          }
          const landed = await vessel.joinAnswer(paste.value);
          statusEl.textContent = `✓ answer landed — signed by ${landed.signerDid.slice(0, 12)}… · re-entering boot`;
          statusEl.className = "ok";
          paste.value = "";
          finishJoin(landed.face);
        } catch (err) {
          statusEl.textContent = err instanceof VesselRefused && err.refusal !== undefined ? `✗ refused — ${err.message}` : `✗ ${String(err)}`;
          statusEl.className = "err";
        } finally { apply.disabled = false; }
      })();
      return;
    }
    statusEl.textContent = "✗ not a fleet-join offer or answer — paste the whole offer or answer file.";
    statusEl.className = "err";
  });
}

/**
 * THE FOUNDING DOOR (the-veil-ladder#/the-base-model, in-house ruling 5): a person asks this vessel for a face of its own by
 * an ACT on the page's own surface (the identity panel's button), never by a URL. A founding lands inside the vessel's boot,
 * so the act re-enters boot the way a fleet-join landing does: the ask rides this tab's sessionStorage for exactly one boot
 * (this read removes it) and the page boots again. No query string and no fragment selects a founding, so the address bar
 * stays the wiki's own.
 */
const FOUND_STASH_KEY = "lares:found-face";
/** What the person's founding act asked for: a face alone (the identity panel's button), or a face and then its first fleet offer. */
type FoundingAsk = "face" | "offer";
/** One founding act, and the faces that stood when the person acted: the vessel founds one more beside exactly those, or a first where none stood. */
type FoundingAct = { readonly ask: FoundingAsk; readonly beside: readonly string[] };
function takeStashedFounding(): FoundingAct | null {
  let asked: string | null = null;
  try { asked = sessionStorage.getItem(FOUND_STASH_KEY); } catch { return null; }
  if (!asked) return null;
  try { sessionStorage.removeItem(FOUND_STASH_KEY); } catch { /* the read already holds the ask */ }
  const [ask, ...beside] = asked.split(" ");
  return { ask: ask === "offer" ? "offer" : "face", beside };
}
/** Carry a person's founding act across one boot. Answers false where this browser withholds the stash. */
function askFounding(ask: FoundingAsk, beside: readonly string[] = []): boolean {
  try { sessionStorage.setItem(FOUND_STASH_KEY, [ask, ...beside].join(" ")); }
  catch { set("status", "✗ this browser withholds sessionStorage, so the founding ask cannot reach boot here.", "err"); return false; }
  location.reload();
  return true;
}
/** The founding act names the faces standing now, read off the vessel; an unread roster founds nothing, and the page says so. */
async function foundBesideWhatStands(): Promise<void> {
  const vessel = leading?.vessel;
  if (!vessel?.greeting()) { askFounding("face"); return; }
  try {
    const read = await vessel.verb(["vessel", "read"], defaultReadFace(location)) as { faces?: { named?: unknown } } | null;
    const named = read?.faces?.named;
    if (!Array.isArray(named)) throw new Error("the vessel named no roster of its faces");
    askFounding("face", named as string[]);
  } catch (err) { set("status", `✗ no face was founded: ${err instanceof Error ? err.message : String(err)}`, "err"); }
}
/** Wire the identity panel's founding button: one tap stashes the ask and boots again. */
function mountFoundingDoor(): void {
  const button = document.getElementById("found-face");
  if (!button || button.dataset["larWired"]) return;
  button.dataset["larWired"] = "1";
  button.addEventListener("click", () => { void foundBesideWhatStands(); });
}

/** The relay this page dials, once its arrival probe answered: null names a local boot. */
let dialledRelay: string | null = null;
/** The face whose join this page took up and has not yet seen stand (a boot retry carries it). */
let pendingJoin: string | null = null;
/** Whether this boot named that join as waiting: one named and then gone landed here, and one never named says nothing. */
let pendingJoinNamed = false;
/** A founding ask this page took off its stash and has not yet seen stand (a boot retry carries it). */
let pendingFounding: FoundingAct | null = null;
/** This tab's place among the origin's tabs: stood once per page, before the first lead or follow. */
let floorTab: ReturnType<typeof standFloorTab> | null = null;
function offerBootRetry(): void {
  if (document.getElementById("retry-unlock")) return;
  const offer = (id: string, text: string, act: () => void): void => {
    const button = document.createElement("button");
    button.id = id;
    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", () => { button.remove(); act(); });
    $("status").insertAdjacentElement("afterend", button);
  };
  // THE WAY BACK FROM A JOIN THAT DID NOT OPEN: a plain load carries no act to finish it, so this browser opens as it stood
  // before the answer, its paste box with it, and the join goes on waiting. A join this boot named and then saw end has landed: the
  // face lives here now, nothing remains to leave, and the retry opens it.
  if (pendingJoinNamed && !joinsWaiting.some((join) => join.face === pendingJoin)) {
    pendingJoin = null;
    $("status").append(" The join itself finished: this browser holds the face now, and a retry opens it.");
  }
  if (pendingJoin !== null) offer("leave-join", "Open this browser without finishing the join", () => { location.reload(); });
  offer("retry-unlock", "Unlock and retry", () => { void bootVessel(); });
}

async function probeArrivalWithLocalButton(): Promise<string | undefined> {
  const button = document.createElement("button");
  button.id = "boot-local";
  button.type = "button";
  button.textContent = "Boot local";
  const pressed = new Promise<void>((resolve) => { button.addEventListener("click", () => resolve(), { once: true }); });
  $("status").insertAdjacentElement("afterend", button);
  try { return await arrivalRelayUrl(location, (input, init) => fetch(input, init), pressed); }
  finally { button.remove(); }
}

async function bootVessel(): Promise<void> {
  for (const id of ["retry-unlock", "leave-join"]) document.getElementById(id)?.remove();
  const phasesEl = $("phases");
  phasesEl.replaceChildren();
  pageReadings.restartPhases();
  const paint = (p: string): void => {
    const d = document.createElement("div"); d.className = "phase"; d.textContent = p;
    phasesEl.appendChild(d);
    pageReadings.phase(p);
  };

  set("status", "booting…");
  // THE RELAY: an origin that answers as a lararium's Pronaos is dialled at its own relay; any other origin keeps the local boot.
  // No URL names a relay. While the probe pends, a "boot local" button is the person's own word: its press resolves the race.
  const relayUrl = await probeArrivalWithLocalButton();
  dialledRelay = relayUrl ?? null;
  // THE FLOOR CARD AND ITS ANCHOR come in at the carriage door (paste, file or QR), each by its own act, and rest per origin: the
  // card is what a device at the floor reads under, and the place AID is conveyed apart from it (the card alone never anchors, so
  // without one the card files nothing and says so). The address bar carries neither: its fragment stays the wiki's permalink.
  const { floor, anchor: floorAnchor } = keptFloorOf({ card: keptFloorCard(), anchor: keptFloorAnchor() }, readHearthFloorCard);
  mountFloorCarriageDoor();
  mountInviteDoor();
  // The person's act to finish a join, taken for this boot: the vessel opens that face on the answer it keeps.
  const joining = pendingJoin ?? takeFinishJoin();
  pendingJoin = joining;
  pendingJoinNamed = false;
  // The founding door stashed its ask; this boot takes it and the vessel founds a face over its floor.
  const foundingAsk = pendingFounding ?? takeStashedFounding();
  pendingFounding = foundingAsk;
  const founding = foundingAsk !== null;
  mountFoundingDoor();
  // The seed and its CAS blobs come off the hearth's own /genesis alone; no URL key chooses them.
  const genesisCasBaseUrl = genesisSeedBase(location.origin);
  // THE SEED, then THE ANCHOR, before any crossing: a served seed whose CID differs from the one the hearth's own descriptor
  // names refuses by name, in the vessel's status line and the console, and the relay stays undialled.
  let served: Awaited<ReturnType<typeof readServedSeed>>;
  try { served = await readServedSeed(genesisCasBaseUrl, (input) => fetch(input, { cache: "no-store" })); }
  catch (error) {
    const text = error instanceof Error ? error.message : String(error);
    console.error(`[vessel] ${text}`);
    set("status", text, "err");
    return;
  }
  if (relayUrl) {
    const verdict = genesisCrossingVerdict(served.cid, await arrivalSeedAnchor(relayUrl, (input) => fetch(input, { cache: "no-store" })), { pageOrigin: location.origin });
    if (verdict.kind === "refuse") {
      console.error(`[vessel] ${verdict.text}`);
      set("status", verdict.text, "err");
      const admitStatus = document.getElementById("admit-status");
      if (admitStatus) { admitStatus.textContent = `✗ ${verdict.text}`; admitStatus.className = "err"; }
      return;
    }
    if (verdict.kind === "uncompared") console.warn(`[vessel] ${verdict.text}`);
  }
  // A local boot and a CROSSED boot look identical from the outside: both render, both say "ready". So
  // the vessel names which one it just performed. A shore nobody can see is a shore nobody watches, and an
  // absent crossing that reports nothing reads exactly like a crossing that worked.
  if (relayUrl) {
    console.log(`[vessel] CROSSING → ${relayUrl}`);
    if (floor && floor.card === null) console.warn("[vessel] the floor card this browser kept does not read: carry the card the hearth's banner prints in at the carriage door again");
    else if (floor && !floorAnchor) console.warn("[vessel] the floor card carries no weight alone: carry the place AID the hearth's banner prints on its own line in at the carriage door");
  } else {
    console.log(
      "[vessel] PURE LOCAL BOOT — no node vessel dialled.\n" +
      "         To cross: open the page a hearth's banner prints (the hearth's own origin answers with its relay); this device stands at its floor, and a face joins it by the fleet-join door.",
    );
  }
  const boot = { paint, relayUrl, floor, floorAnchor, joining, founding, foundingAsk, genesisCasBaseUrl, genesisSeed: served.seed as GenesisSeed, seedCid: served.cid };
  const broker = await ceremonyBroker;
  if ("refusal" in broker || !navigator.locks) { await lead(boot); return; }
  if (floorTab) {
    if (floorTab.role() === "owner") await lead(boot);
    else if (floorTab.role() === "follower") location.reload();
    return;
  }
  floorTab = standFloorTab({
    locks: navigator.locks, lockName: vesselLeaderLockName(VESSEL_IDB), tabSession: crypto.randomUUID(),
    broker: {
      post: (m, t) => broker.worker.postMessage(m, t ?? []),
      listen: (listener) => {
        const receive = (e: MessageEvent): void => listener(e.data, e.ports);
        navigator.serviceWorker.addEventListener("message", receive);
        return () => navigator.serviceWorker.removeEventListener("message", receive);
      },
    },
    pageLife: pageLifeOf(window, document),
    // A FOLLOWER'S ASK WAITS ON THE STAND: the leader builds its vessel only once its keeper read the bundle (`keeperBundle`),
    // so a port asked meanwhile answers from the vessel that stands then, never a null the follower would hold forever. A
    // SURVIVOR THAT FOLLOWED FIRST still holds its port into the owner that left until its own vessel stands: the ask waits
    // for the vessel this tab owns, never the one it followed.
    lead: () => { void lead(boot); return { mintPort: (w, s) => vesselStands.then(() => leading ? leading.vessel.mintPort(w, s) : null) }; },
    follow: (port) => { void lead(boot, port); },
  });
}

/** The vessel this tab leads: its worker and the port the page talks to it through. A retry builds a fresh one. `files` stands
 *  where this tab built the worker itself: its release and the files' hold it keeps for it. */
let leading: { readonly vessel: VesselPort; readonly stopLife: () => void; readonly files: OwnedFiles | null } | null = null;

/**
 * THE FILES A VESSEL WORKER MAY HOLD (`@lararium/browser/opfs-hold`). The tab holds `OPFS_HOLD_LOCK` shared for its worker, since
 * the worker's own locks free at terminate before its OPFS handles do; `release` asks the worker (and the islands it spawned)
 * to close every handle and open no more, and settles on its answer. `letGo` frees the hold. A worker that never answers keeps
 * the hold, and the reset's burn names the wait.
 */
interface OwnedFiles { release(): Promise<void>; letGo(): void }
/** The stood-down worker's cold end while its release still waits; null once it answered or the person ended it. */
let endingHolder: (() => void) | null = null;
/** THE PAGE'S OWN WAIT BOARD: the waits only this page holds (the stood-down worker's files), beside the vessel worker's board.
 *  The glass lists both, and the page's console door ends its own as `vessel end <wait>`. */
const pageWaits = waitBoard((err) => console.error("[page] a wait road failed", err));
pageWaits.stand(() => endingHolder ? [{
  wait: "files",
  waitsOn: "this tab's vessel worker to let go of its files, which the reset's burn waits on",
  blocker: null,
  ends: "the worker ends cold and the files' hold frees; its lingering handles may refuse the burn once, and the burn then retries on your word",
  end: () => { const end = endingHolder; endingHolder = null; end?.(); pageWaits.moved(); return { ended: "vessel worker" }; },
}] : []);
let vesselWaits: readonly StandingWait[] = [];
/** THE BOARDS AS TIDDLERS: both boards' standing waits, which each mirror the page stands mounts (`wait-glass.ts`). */
const glassWaits = createWaits();
const paintBoards = (): void => glassWaits.set([...vesselWaits, ...pageWaits.standing()]);
pageWaits.onMoved(paintBoards);
function ownedFiles(worker: Worker): OwnedFiles {
  let letGo = (): void => {};
  const held = new Promise<void>((resolve) => { letGo = resolve; });
  void navigator.locks?.request(OPFS_HOLD_LOCK, { mode: "shared" }, () => held).catch(() => { /* an engine that refuses the lock holds nothing */ });
  return {
    release: () => {
      const { port1, port2 } = new MessageChannel();
      const answered = new Promise<void>((resolve) => { port1.onmessage = () => { port1.close(); resolve(); }; });
      worker.postMessage({ t: OPFS_RELEASE }, [port2]);
      return answered;
    },
    letGo: () => letGo(),
  };
}

/** THE KEEPER WORKER: one per page, standing beside every vessel worker the page builds, so a rebuilt vessel finds the store's
 *  keys where they rest (`@lararium/browser/keeper`). A tab that follows another's vessel builds none. */
let keeperWorker: Worker | null = null;

/** The faces the keeper's hand last read, by ordinal: the page's `pulama close h<N>` lines stand for these. */
let keeperFaces: readonly number[] = [];

/** THE KEEPER'S HAND DOOR, the page's own (never a vessel's): one verb, its answer or its refusal by reading. A page that built
 *  no keeper (a tab following another's vessel) holds no hand. */
function keeperHand(verb: "status" | "lock" | "admit" | "unadmit" | "invite", args: { readonly faces?: readonly number[]; readonly force?: boolean; readonly image?: string; readonly floor?: string; readonly nexus?: string | null; readonly seed?: string } = {}): Promise<unknown> {
  const keeper = keeperWorker;
  if (!keeper) return Promise.reject(new ConsoleRefused("keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"));
  const { port1, port2 } = new MessageChannel();
  const answer = new Promise<unknown>((resolve, reject) => {
    port1.onmessage = (e: MessageEvent) => {
      port1.close();
      const r = e.data as { ok: true; v: unknown } | { ok: false; reading: string; message: string };
      if (r.ok) resolve(r.v); else reject(new ConsoleRefused(r.reading, r.message));
    };
  });
  keeper.postMessage({ t: "hand", verb, args }, [port2]);
  return answer.then(async (v) => {
    const status = verb === "status" ? v : await keeperHand("status").catch(() => null);
    const faces = (status as { faces?: { face: number }[] } | null)?.faces;
    if (Array.isArray(faces)) keeperFaces = faces.map((f) => f.face);
    return v;
  });
}

/**
 * THE BUNDLE THIS PAGE RUNS (pulama-browser K5): the keeper worker reads the closure record the build wrote and re-hashes every
 * file it names on its own thread (the page's thread loads no vessel byte), then says so (`bundle`). The page builds its first
 * vessel worker only after that word, so the worker loads from the cache the bytes the keeper verified; the keeper serves keys
 * only to an admitted image (`@lararium/browser/keeper`), and a closure that fails to verify leaves every vessel at its floor.
 */
let servedImage: string | null = null;
/** The floor manifest the origin's seed names, as the keeper read it (admission's second root); null where none read. */
let servedFloor: string | null = null;
let keeperBundle: Promise<void> | null = null;
/** Settles once this tab, as OWNER, passed the bundle's read and builds its vessel (a follower's port ask waits on it). */
let vesselStood!: () => void;
const vesselStands = new Promise<void>((resolve) => { vesselStood = resolve; });
function keeperBesidePage(): Worker {
  if (keeperWorker) return keeperWorker;
  const keeper = new Worker(keeperWorkerUrl, { type: "module", name: "lares-keeper" });
  keeperBundle = new Promise<void>((read) => {
    keeper.addEventListener("message", (e: MessageEvent) => {
      const said = e.data as { t?: unknown; image?: unknown; reading?: unknown; why?: unknown } | null;
      if (said?.t !== "bundle") return;
      servedImage = typeof said.image === "string" ? said.image : null;
      if (servedImage === null) console.warn(`[bundle] ${String(said.reading)}: ${String(said.why)}`);
      const floor = (said as { floor?: unknown }).floor;
      servedFloor = typeof floor === "string" ? floor : null;
      if (servedFloor === null) console.warn(`[bundle] ${String((said as { floorReading?: unknown }).floorReading)}: ${String((said as { floorWhy?: unknown }).floorWhy)}`);
      read();
    });
    keeper.addEventListener("error", () => read());
  });
  keeperWorker = keeper;
  return keeper;
}

/** A vessel worker beside the page's keeper: the keeper's act door reaches it ahead of every page message. */
function vesselWorkerBesideKeeper(): Worker {
  const keeper = keeperBesidePage();
  const worker = new Worker(vesselWorkerUrl, { type: "module", name: "lares-vessel" });
  const { port1, port2 } = new MessageChannel();
  keeper.postMessage({ t: "vessel" }, [port1]);
  worker.postMessage({ t: "keeper:port" }, [port2]);
  return worker;
}

/** The vessel worker the page builds: the vessel's whole boot runs on that worker's own thread. */
function standVessel(handlers: Parameters<typeof standVesselPort>[1], port?: MessagePort): VesselPort {
  if (leading) { leading.stopLife(); leading.vessel.terminate(); leading.files?.letGo(); leading = null; }
  const owned = port ? null : vesselWorkerBesideKeeper();
  const vessel = standVesselPort(owned ?? vesselWorkerOfPort(port!), handlers);
  // The page's life signals cross to the vessel (`page:life`): a hidden page asks the wiki islands to drain, a leaving one closes its vessel session.
  const stopLife = pageLifeOf(window, document)((life) => vessel.pageLife(life));
  leading = { vessel, stopLife, files: owned ? ownedFiles(owned) : null };
  return vessel;
}

/** The seed's resting state as the page says it: the vessel names it, the page words it. */
function seedRestLine(status: VesselStatus): { readonly text: string; readonly ok: boolean } | null {
  if (status.seedRest === undefined) return null;
  if (status.seedRest === "wrapped-passphrase") return { text: "sealed under this browser's passphrase slot", ok: true };
  // THE VEIL FLOOR, SAID PLAINLY (the-veil-ladder: the throwaway rung): nothing asked this person for a passphrase, so nothing
  // here outlives this browser's storage or resists someone who reads it.
  if (status.seedRest === "open-veil") return { text: "open: an unbound veil at the throwaway rung. This browser's key and what it writes rest under no passphrase; join a face or bind a slot to keep them.", ok: false };
  const wrap = status.seedRest === "wrapped-prf" ? { keyClass: status.seedWrapClass ?? "unnamed" } : null;
  return { text: seedRestStatus(wrap), ok: wrap !== null };
}

async function lead(boot: { paint: (p: string) => void; relayUrl: string | undefined; floor: ReturnType<typeof keptFloorOf>["floor"]; floorAnchor: ReturnType<typeof keptFloorOf>["anchor"];
  joining: string | null; founding: boolean; foundingAsk: FoundingAct | null; genesisCasBaseUrl: string; genesisSeed: GenesisSeed; seedCid: string }, port?: MessagePort): Promise<void> {
  const { paint, relayUrl, floor, floorAnchor, joining, founding, foundingAsk, genesisCasBaseUrl, genesisSeed, seedCid } = boot;
  // THE CLOSURE VERIFIES BEFORE THE FIRST VESSEL WORKER LOADS a byte of it (`keeperBesidePage`).
  if (!port) { keeperBesidePage(); await keeperBundle; vesselStood(); }
  $("mirror").setAttribute("data-lar-tab", port ? "follower" : "owner");
  // The mirror stands once the first frame names the surface the page shows; the vessel's word that it stands comes after its open returns.
  let mirrorTrigger: (() => void) | null = null;
  /** Put on another face this browser holds: the page keeps the choice and loads again under it (the standing page names what still waits). */
  /** The face that goes on once the page's last save is answered; each answer on the page's port asks again. */
  let wearWaits: string | null = null;
  let wearNext = (face: string): void => { selectTabFace(face); location.reload(); };
  let mirrorShownSync: (() => void) | null = null;
  // ONE WIKI, TWO CAMERAS (daemon-surface): the console paints the daemon's panes, and home shows a wiki's own pages. Where home shows the
  // daemon's wiki both carry one surface name, so the page holds which of the two the person asked for.
  // A wiki picked from the console's list paints its own frame, and that leaves the console.
  let atConsole = false;
  let seedLine: { readonly text: string; readonly ok: boolean } | null = null;
  let paintSeed: (() => void) | null = null;
  let openedYet = false;
  let opened!: (vessel: NonNullable<VesselStatus["vessel"]>) => void;
  let ended!: (why: { readonly why: string; readonly stage: "custody" | "open" }) => void;
  const stood = new Promise<NonNullable<VesselStatus["vessel"]>>((resolve) => { opened = resolve; });
  const stopped = new Promise<{ readonly why: string; readonly stage: "custody" | "open" }>((resolve) => { ended = resolve; });
  const vessel = standVessel({
    onPhase: (p) => { paint(p); projectionSink.setBreath("lares", { phase: p }); },
    onWaits: (waits) => { vesselWaits = waits; paintBoards(); },
    onFrame: (frame) => { if (projectionSink.apply(frame) === "painted" && frame.keys.some((key) => key.key === "lar:surface")) { reportFirstPaint(); if (frame.surface !== DAEMON_SURFACE_ID) atConsole = false; mirrorTrigger?.(); } mirrorShownSync?.(); },
    // The daemon picked from the console's own list opens its pages: home, one surface name apart from the console it left.
    onHome: () => { atConsole = false; projectionSink.awaitSurface(DAEMON_SURFACE_ID); mirrorTrigger?.(); mirrorShownSync?.(); },
    onControlResult: (_surface, result) => { projectionSink.applyResult(result); },
    onControlPending: (_surface, eventId) => { projectionSink.applyPending(eventId); },
    onPortMessage: (binding, islandKey, msg) => { pagePortDelivery.onPortMessage(binding, islandKey, msg); if (wearWaits !== null) wearNext(wearWaits); },
    onStatus: (status) => {
      if (status.rest) paintRest(document, status.rest);
      if (status.vessel) opened(status.vessel);
      if (status.wearNext) wearNext(status.wearNext);
      if (status.joins) { joinsWaiting = status.joins; pendingJoinNamed ||= joinsWaiting.some((join) => join.face === pendingJoin); paintJoins(); }
      // THE FACE'S LAST SESSION CLOSED (this page left) AND THE VESSEL RESTS AT ITS FLOOR: a page the browser restores from its
      // back-forward cache holds a session that stands closed, so it boots afresh and asks for its unlock again.
      if (status.floor === "floor" && openedYet) window.addEventListener("pageshow", (e) => { if (e.persisted) location.reload(); }, { once: true });
      const line = seedRestLine(status);
      if (line) { seedLine = line; paintSeed?.(); }
    },
    onAsk: (ask) => paintAsk(ask, vessel),
    onAskSettled: settleAsk,
    onEnded: (why, stage) => {
      ended({ why, stage });
      // A vessel that stood and then ended says so; the retry builds a fresh worker.
      if (openedYet) { set("status", why, "err"); offerBootRetry(); }
    },
  }, port);
  vessel.hello({
    idbName: VESSEL_IDB, hostId: "elyncia-browser", wikiId: "herm", genesisSeed, genesisCasBaseUrl,
    daemonWorkerUrl: daemonWorkerUrl.href, workerScriptUrl: workerScriptUrl.href,
    ...(relayUrl ? { relayUrl } : {}),
    ...(floor ? { floorCard: floor.text } : {}),
    ...(floorAnchor ? { floorAnchor } : {}),
    ...(joining ? { finishJoin: joining } : {}),
    // THE FOUNDING ACT ASKS FOR A FACE: the page's own door (the identity panel's button) carries the ask; a bare arrival stands the veil floor.
    ...(founding ? { foundFace: foundingAsk?.beside.length ? { beside: foundingAsk.beside } : true as const } : {}),
  });
  joinDoors = null;
  paintJoins();
  const outcome = await Promise.race([stood.then((v) => ({ kind: "stood" as const, v })), stopped.then((e) => ({ kind: "ended" as const, e }))]);
  if (outcome.kind === "ended") {
    // A leader whose vessel refused to open keeps the lead (no other tab could open the store either) and offers the retry; its
    // followers hear `parked` and wait on its surface. A keystore left locked says so plainly.
    set("status", outcome.e.why, outcome.e.stage === "custody" ? "warn" : "err");
    offerBootRetry();
    return;
  }
  openedYet = true;
  const result = outcome.v;
  // A harness-only door, compiled out of every default build.
  if (__LAR_WALK_DOOR__) (window as Window & { __larRestartDaemonIsland?: (reason: string) => Promise<{ restarts: number; leg: string }> }).__larRestartDaemonIsland = (reason: string) => vessel.restartDaemonIsland(reason);
  // and the walk's ward act: one ward act over `bytes`, its passphrase asked through the ceremony like every ward act.
  if (__LAR_WALK_DOOR__) (window as Window & { __larWalkWardAct?: (bytes: number[]) => Promise<{ key: string; signature: string }> }).__larWalkWardAct = (bytes: number[]) => vessel.walkWardAct(Uint8Array.from(bytes));
  pendingJoin = null;
  joinDoors = {
    paste: () => { const toggle = document.getElementById("lar-console-toggle") as HTMLInputElement | null; if (toggle) toggle.checked = true; $("admit-paste").focus(); },
    finish: finishJoin,
    abandon: vessel.joinAbandon,
  };
  paintJoins();
  pendingFounding = null;
  // Identity custody stays in the browser vessel. The web surface renders the public receipt the vessel reported.
  const did = result.did;
  mountAdmitSurface(result.verifyingKey, vessel);
  // ── leaf-fleet (Leaf-Wright): the root holder's door. It paints a face only where this browser holds that face's root. ──
  const fleetRootHost = document.getElementById("fleet-root-door");
  // THE FIRST OFFER FOUNDS THE FACE: a veil's offer asks the founding door, and the boot that founded for it shows the offer.
  if (fleetRootHost) mountFleetRootDoor(fleetRootHost, vessel.fleetRoot, { found: { ask: () => { askFounding("offer"); }, resume: foundingAsk?.ask === "offer" } });
  // THE CARRIED SEAT: a face this browser joined asks its seat by file; a kept grant restarts the daemon island in place, and its seat reads it.
  // A READ-ONLY INSTRUMENT (leaf-fleet): the active wiki's working layer as this vessel mounted it, beside `larMirrorReading`.
  // Two leaves of one face read one working layer address for one slug; live convergence between them still needs a road.
  Object.defineProperty($("vessel"), "larWorkingLayerReading", { configurable: true, value: () => vessel.fleetSeat.workingLayer() });
  const fleetSeatHost = document.getElementById("fleet-seat-door");
  if (fleetSeatHost) mountFleetSeatDoor(fleetSeatHost, vessel.fleetSeat, { onKept: (face) => {
    // The kept grant lifts the face at this browser's place, and the place session stands only at boot: re-enter it.
    console.log(`[vessel] a carried seat grant rests for face ${face.slice(0, 12)}…; the page boots again, lifts the face at its place and seats it`);
    location.reload();
  } });
  // ── /leaf-fleet ──
  if (relayUrl) {
    console.log(`[vessel] this leaf's key: ${did}`);
    console.log("[vessel] to join a face's fleet: on the root holder, offer the face (a browser's fleet door, or a node's `lares fleet join offer out=offer.json`), then paste the offer here");
  }
  void readFloor(vessel.readFloor);           // the vessel stands, so it reads and verifies the hearth's floor
  // THE VISIT RESTS: this boot's own files stay with the browser, so its next waking asks no house for them (`kept-visit`).
  if (!port && servedImage) void keepVisit({ image: servedImage, seedCid }).then((visit) => {
    if ("why" in visit) console.warn(`[vessel] this browser kept no visit, so a reload still needs the house: ${visit.why}`);
    else console.log(`[vessel] this browser keeps the whole visit (${visit.kept} files): it stands again with the house away`);
  });
  // Arm the interactivity RETURN leg (click and text halves): each event carries its source surface.
  projectionSink.arm({ sendControlEvent: vessel.sendControlEvent });
  // The page's port road: one transport over the vessel's port doors; replies reach it for its own binding alone.
  // The mirror serves one wiki for its life: the binding's traffic follows the surface it stood on, never the projection's later switches.
  let mirrorSurface: string | null = null;
  const pageBinding = standPagePort(vessel.ports, () => mirrorSurface);
  // The mirror: unprivileged, fed by this binding alone, booted from the inputs the vessel names for the shown surface.
  // A floor leaves the none projection beneath exactly as it stands; the host element carries the outcome in `data-lar-mirror`.
  let mirrorStanding = false;
  let standingMirror: { pending(): number; unkept(): readonly string[]; unmount(): void } | null = null;
  // The person reads the mirror only while the surface it serves is the surface shown: a summon of another surface (the daemon) shows the floor, and the way back shows the mirror again.
  mirrorShownSync = () => {
    paintPaneLabel($("projection-wiki"), projectionSink.surface());
    const host = $("mirror");
    const word = host.getAttribute("data-lar-mirror");
    const standing = word === "skinny" || word === "full";
    host.setAttribute("data-lar-shown", standing && !atConsole && mirrorSurface !== null && projectionSink.surface() === mirrorSurface ? "mirror" : "floor");
  };
  // A WEAR LEAVES THIS PAGE, so it leaves nothing behind: a write still waiting holds it till the answer lands, and a draft the house
  // refused stops it by name.
  const putOn = wearNext;
  wearNext = (face) => {
    wearWaits = null;
    const said = $("unkept-words"), [draft] = standingMirror?.unkept() ?? [];
    if (draft !== undefined) { said.textContent = `"${draft}" rests nowhere but this page. Copy it or throw it away, then press "Wear this face" again.`; return; }
    if ((standingMirror?.pending() ?? 0) > 0) { said.textContent = "Your last words still save. The other face goes on once they rest."; wearWaits = face; return; }
    said.textContent = "";
    putOn(face);
  };
  /** Where a link walks: the page to open once its wiki shows here. */
  let walksTo: { wiki: string; title: string } | null = null;
  const walk = async (address: string): Promise<void> => {
    const read = await vessel.readAddress(address);
    if ("refused" in read) throw new Error(read.refused);
    // Named before the wiki opens: its first frame may land ahead of the answer, and the mirror asks then where to arrive.
    walksTo = read;
    const refused = await vessel.openWiki(read.wiki);
    if (refused !== null) { walksTo = null; throw new Error(`${read.wiki} did not open: ${refused}`); }
    projectionSink.awaitSurface(read.wiki);
  };
  /** Put the mirror down, so the next trigger stands one afresh on the wiki shown then. */
  const letMirrorGo = (): void => { standingMirror?.unmount(); standingMirror = null; mirrorStanding = false; mirrorSurface = null; };
  mirrorTrigger = () => {
    const shown = projectionSink.surface();
    if (atConsole || shown === null) return;
    // A MIRROR SERVES ONE WIKI: another one shown takes its place. A write still waiting keeps it, and the next frame asks again.
    // So does a draft the house refused: its words would go with the page, so the page keeps them and says which.
    if (standingMirror && mirrorSurface !== shown && standingMirror.pending() === 0) {
      const [draft] = standingMirror.unkept();
      $("unkept-words").textContent = "";
      if (draft === undefined) letMirrorGo();
      else $("unkept-words").textContent = `"${draft}" rests nowhere but the page you left (${mirrorSurface ?? "its wiki"}). Go back there and copy it or throw it away, then open this wiki.`;
    } else if (standingMirror && mirrorSurface === shown) $("unkept-words").textContent = "";
    if (mirrorStanding) return;
    mirrorStanding = true;
    mirrorSurface = shown;
    void standPageMirror({ port: pageBinding, host: $("mirror"), actor: did, surface: () => mirrorSurface,
      mirrorInputs: vessel.mirrorInputs, readings: pageReadings, open: walk,
      arrives: () => { const to = walksTo?.wiki === shown ? walksTo.title : null; if (to !== null) walksTo = null; return to; },
      // The wait board's button ends a wait by the console door's own `vessel end <wait>`: one act, console or click.
      waits: { model: glassWaits, end: (argv) => consoleDoor(...argv) }, onState: (state) => console.warn(`[mirror] ${state.kind}`, state),
      // Stock's "refresh" boots the mirror afresh from a new handoff; the page itself stays. A write still waiting holds it, as it holds a leave.
      reload: () => {
        if (!standingMirror) throw new Error("no mirror stands");
        if (standingMirror.pending() > 0) throw new Error("a write still waits for its answer");
        if (standingMirror.unkept().length > 0) throw new Error(`"${standingMirror.unkept()[0]}" rests nowhere but this page: copy it or throw it away first`);
        letMirrorGo();
        queueMicrotask(() => mirrorTrigger?.());
      } })
      .then((stood) => {
        if (stood.kind !== "floor") { standingMirror = stood; mirrorTrigger?.(); return; }   // the person may have moved on while it booted
        console.warn(`[mirror] the none projection stays: ${stood.why}`);
        // Nothing to mirror yet (the vessel names no inputs, or its island could not serve the open): the next painted frame asks again.
        if (stood.why === "mirror-inputs-absent" || stood.why.startsWith("port-reset:")) { mirrorStanding = false; mirrorSurface = null; }
      })
      .catch((err: unknown) => console.warn("[mirror] stand refused:", err));
  };
  mirrorTrigger();
  // The UNIVERSAL summon (the reachability affordance): host chrome overlays EVERY
  // wiki, so this button + chord flips the projection gate to the daemon from any
  // active surface — a pure gate flip (both surfaces already mounted), no reboot.
  // Distinct from the daemon-scoped $:/temp/lares/surface toggle inside the widget.
  // A second summon leaves the console for the wiki the page shows.
  const summon = (): void => {
    atConsole = !atConsole;
    const to = atConsole ? DAEMON_SURFACE_ID : mirrorSurface ?? result.activeWikiId;
    projectionSink.awaitSurface(to); vessel.setActiveSurface(to); mirrorShownSync?.();
  };
  const summonBtn = document.getElementById("summon-daemon") as HTMLButtonElement | null;
  if (summonBtn) { summonBtn.disabled = false; summonBtn.addEventListener("click", summon); }
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) { e.preventDefault(); summon(); }
  });
  const vesselEl = $("vessel"); vesselEl.replaceChildren();
  // Each line says its reading too; the model keeps the safe lines alone and words a document URL as standing or absent.
  const vrow = (k: string, v: string, cls = "", reading: string | null = v): void => { textLine(vesselEl, k, v, cls); pageReadings.set(k, reading, toneOfClass(cls)); };
  vrow("status", "live — sovereign local island", "ok");
  vrow("did", did);
  vrow("origin", location.origin);
  vrow("relay", relayUrl ?? `not pinned · ${sameOriginRelayUrl(location)}`);
  mountLiveStatus(vesselEl, vessel.connectionState, pageReadings, vessel.reconnect);
  window.addEventListener("online", () => vessel.reconnect());
  vrow("wiki", result.activeWikiId);
  if (result.wikiAwaits) vrow("wiki awaits", result.wikiAwaits, "warn");
  vrow("wiki doc", result.wikiDocUrl ?? "(the floor: no live canon document on this vessel)", "", result.wikiDocUrl ?? null);
  vrow("floor doc", result.floorDocUrl ?? "(local genesis)", "", result.floorDocUrl ?? null);
  showPageInstruments();
  // THE SEVEN-DAY CLOCK, REPORTED — the eviction class + estimate() as one line (never a fault), and the
  // PHONE SEAT's offer beneath it, rendered only where the clock stands and the page is not yet installed. The page alone
  // offers `navigator.storage.persist()`, so the page asks it.
  void requestDurableStorage().then((reading) => {
    const floor = storageFloorReport(reading);
    if (floor) { console.log(floor); vrow("storage", floor.replace(/^\[vessel\] storage floor: /, ""), "warn"); }
    const offer = phoneSeatExplanation(ambientPhoneSeatHost(reading.persistence));
    if (offer) textLine(vesselEl, "phone seat", offer, "warn");
  }).catch(() => { /* an unreadable storage surface reports nothing — never a fault */ });
  // THE SEED AT REST — the vessel names its resting state (sealed under this browser's slot tree, a passkey wrap and its class,
  // or no wrap), and the page words it once the vessel reports it.
  paintSeed = () => { if (seedLine) { vrow("seed", seedLine.text, seedLine.ok ? "ok" : "warn"); seedLine = null; } };
  paintSeed();
}

/**
 * THE CONSOLE DOOR (`console-door.ts`): `lares("vessel", "read")` from the browser's console answers what the CLI's `json=true`
 * prints. It seats before the boot, so it answers a vessel that stands locked, half-founded or not at all; the vessel's own
 * lines cross this tab's one port, and a tab whose vessel worker has not greeted it says so by name.
 */
const vesselAtDoor = {
  vessel: () => {
    const vessel = leading?.vessel;
    return vessel && vessel.greeting() ? (argv: readonly string[]) => vessel.verb(argv, defaultReadFace(location)) : null;
  },
  vesselAbsent: () => leading ? "this tab's vessel worker has sent no greeting yet" : "no vessel worker stands for this tab yet",
};
/** What the page itself knows, public: its origin, its tab's place among the origin's tabs, the relay it dials, the boot's own
 *  status line, the asks it still shows, and the entry asset this page loaded (the build's own fingerprint; the page holds no revision). */
const pageReading = () => ({
  origin: location.origin,
  tab: resetTab?.stoodDown() ? "stood-down-for-reset" : floorTab?.role() ?? "alone",
  relay: dialledRelay,
  boot: document.getElementById("status")?.textContent ?? "stood",
  asks: standingAsks(document),
  entry: new URL(import.meta.url).pathname,
});
/**
 * THE RESET (browser-vessel-lift#/the-reset): the device's holder returns this browser vessel to its anon floor, whatever
 * state it stands in. The page's part burns nothing: `vessel reset` paints the reset ask, its button opens the ceremony
 * document, and that document takes the holder's confirmation through the confirm gate (a passphrase where this browser
 * holds custody, typed words at a bare floor) and burns the place. Every tab of the origin hears the ceremony on
 * one channel (`reset-tab.ts`): it stands its vessel down on the ceremony's word and boots afresh once the place burned.
 */
const resetChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel(RESET_CHANNEL) : null;
const resetTab = resetChannel ? standResetTab({
  listen: (listener) => resetChannel.addEventListener("message", (e: MessageEvent) => listener(e.data)),
  // The keeper stands down beside its vessel: neither holds the store, or a key to it, while the burn runs.
  // The vessel worker lets go of its files first and says so (`OPFS_RELEASE`); only then does the tab end it and free the files'
  // hold the burn waits on, so no OPFS handle rides a dying worker's teardown.
  standDown: () => {
    const held = leading;
    leading = null;
    held?.stopLife();
    const keeper = keeperWorker;
    keeperWorker = null;
    const end = (): void => { held?.vessel.terminate(); keeper?.terminate(); held?.files?.letGo(); };
    // A worker that never answers holds the files until the person ends it on the page's board (`vessel end files`).
    endingHolder = end;
    pageWaits.moved();
    void (held?.files?.release() ?? Promise.resolve()).then(() => { if (endingHolder === end) { endingHolder = null; pageWaits.moved(); } end(); });
  },
  reload: () => location.reload(),
  session: (() => { try { return sessionStorage; } catch { return null; } })(),
  settle: settleAsk,
  say: (words) => {
    const notice = document.querySelector<HTMLElement>(".ceremony-ask[data-ask=\"reset\"]") ?? document.body.insertAdjacentElement("afterbegin", Object.assign(document.createElement("div"), { className: "ceremony-ask" })) as HTMLElement;
    notice.setAttribute("role", "alert");
    notice.replaceChildren(document.createTextNode(words));
  },
  // The two readings a tab checks a channel word against, named here: the origin's ask record and this page's own notices.
  record: originAskRecord(),
  shows: (askId) => standingAsks(document).some((ask) => ask.kind === "reset" && ask.askId === askId),
}) : null;
const pageVerbs = standConsoleVerbs(() => [
  // EVERY WAIT ON THIS PAGE'S BOARD stands its end as a line while it stands, the vessel worker's lines beside it.
  ...pageWaits.standing().map((wait) => ({ path: ["vessel", "end", ...waitWords(wait.wait)],
    summary: `end ${wait.wait}, which waits on ${wait.waitsOn}: ${wait.ends}`,
    run: async () => {
      const ended = pageWaits.end(wait.wait, `a person ended ${wait.wait} at the console door`);
      if (!ended) throw new ConsoleRefused("wait-settled", `${wait.wait} settled before the person's end reached it`);
      return { ended: ended.wait, waitsOn: ended.waitsOn, blocker: ended.blocker, ends: ended.ends, outcome: ended.outcome };
    } })),
  { path: ["vessel", "read"], summary: "read this browser vessel: its place, standing, faces, relay, floor pin, pending asks, standing waits and custody at rest, beside what this page knows",
    run: () => readVesselBesidePage(pageReading, vesselAtDoor) },
  { path: ["pulama", "status"], summary: "read this browser's keeper: how the place stands, each face by ordinal and whether it stands lit, each face closing with the sessions still to answer",
    waits: () => keeperWorker ? null : ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const,
    run: () => keeperHand("status") },
  { path: ["pulama", "lock"], summary: "lock this browser's whole place at its keeper: every session drops, every face's key and the place key zero-fill; the next boot asks its unlock",
    waits: () => keeperWorker ? null : ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const,
    run: () => keeperHand("lock") },
  { path: ["pulama", "admit"], summary: `admit the bundle this page runs (${servedImage ? `${servedImage.slice(0, 12)}…` : "no verified image"}) at this browser's keeper, so its vessel gets keys; the place stands unlocked first`,
    waits: () => keeperWorker ? null : ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const,
    run: () => keeperHand("admit") },
  { path: ["pulama", "unadmit"], summary: "end the admission of the bundle this page runs at this browser's keeper: its vessel gets no keys at its next session",
    waits: () => !keeperWorker ? ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const
      : servedImage ? null : ["pulama-image-unverified", "this page verified no image for the bundle it runs"] as const,
    run: () => keeperHand("unadmit", { image: servedImage! }) },
  { path: ["pulama", "admit", "floor"], summary: `admit the floor this origin's seed names (${servedFloor ? `${servedFloor.slice(0, 12)}…` : "none read"}) as this browser's anon floor pin, the innermost; the place stands unlocked first`,
    waits: () => !keeperWorker ? ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const
      : servedFloor ? null : ["pulama-floor-unverified", "the keeper read no floor off this origin's seed"] as const,
    run: () => keeperHand("admit", { floor: servedFloor!, nexus: null }) },
  { path: ["pulama", "unadmit", "floor"], summary: "end this browser's anon floor pin at its keeper: a vessel on that floor gets no keys at its next session unless a Nexus pin names it",
    waits: () => keeperWorker ? null : ["keeper-absent", "this tab built no keeper: the tab that holds this browser's vessel holds its hand"] as const,
    run: () => keeperHand("unadmit", { nexus: null }) },
  ...keeperFaces.map((face) => ({ path: ["pulama", "close", `h${face}`], summary: `close face h${face} live, in two phases: the vessel flushes its saves and drops the face, then the keeper locks its key`,
    run: () => keeperHand("lock", { faces: [face] }) })),
  { path: ["vessel", "reset"], summary: "return this browser vessel to its anon floor: paints the reset ask, whose ceremony takes the holder's confirmation (this browser's passphrase where it holds custody, typed words where it holds none) and then burns every store this site holds here, in every tab",
    waits: () => resetChannel ? null : ["reset-channel-absent", "this engine carries no BroadcastChannel, so the ceremony cannot tell this site's tabs to let go; clear this site's data in the browser's own settings"] as const,
    run: async () => {
      const answer = resetAskAnswer(document, paintResetAsk(document));
      if ("refusal" in answer) throw new ConsoleRefused(answer.refusal, answer.why);
      return answer;
    } },
]);
const consoleDoor = standConsoleDoor({ page: pageVerbs, ...vesselAtDoor });
installConsoleDoor(window, consoleDoor);
// ONE VISIBLE CONTROL for a device with no console: the vessel panel's button calls the same door, and its answer reads beside it.
const resetButton = document.getElementById("reset-vessel");
resetButton?.addEventListener("click", () => {
  void consoleDoor("vessel", "reset").then((answer) => {
    const said = document.getElementById("reset-vessel-status");
    if (said) { said.textContent = answer.ok ? "the reset ask stands at the top of this page" : `✗ ${answer.error.message}`; said.className = answer.ok ? "ask" : "err"; }
    if (answer.ok) window.scrollTo({ top: 0 });
  });
});

void bootVessel();
