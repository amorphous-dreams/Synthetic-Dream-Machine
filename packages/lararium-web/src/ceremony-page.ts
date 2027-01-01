/**
 * ceremony-page — the surface page's part in the unlock ceremony (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-ceremony).
 *
 * The page paints no secret form. It registers the broker (the service worker) at the floor, with no secret held; on the
 * vessel's ask it paints the ask's public words and one button. The button mints a fresh MessageChannel, transfers one end
 * to the vessel worker and the other to the broker, and opens the ceremony document as a window with no opener, so the page
 * holds no handle to the window and no end of the channel. A page that cannot stand the broker names its refusal to the
 * vessel and never falls back to a form of its own.
 */
import { CEREMONY_BROKER_PATH, CEREMONY_DOCUMENT_PATH, type CeremonyAskKind, type PageAskKind, type PageToBroker } from "./ceremony-protocol.js";
import { forgetResetAsk, holdResetAsk, originAskLocks, originAskRecord, recordResetAsk, resetLosesBlock, type AskLocks, type AskRecord } from "./ceremony/reset-core.js";

export interface PageCeremonyEnv { readonly isSecureContext: boolean; readonly hasServiceWorker: boolean }

/** The refusal a page stands under before it may open a ceremony, or null. */
export function pageCeremonyRefusal(env: PageCeremonyEnv): string | null {
  if (!env.isSecureContext) return "ceremony-needs-secure-context";
  if (!env.hasServiceWorker) return "ceremony-broker-absent";
  return null;
}

/**
 * The broker as it stands, or the refusal that keeps it down. The browser takes a newer broker script while a tab stays open, and
 * the worker of the tab's own load then hears nothing more: `worker` reads the page's controller at each use, so nobody keeps an
 * old one. `renewed` tells each later change; whatever word still waits on an answer goes again there.
 */
export type CeremonyBroker = { readonly worker: ServiceWorker; renewed(listener: () => void): void } | { readonly refusal: string };

/**
 * Register the broker and stand as its controlled page (the broker's `matchAll` reads controlled windows alone).
 *
 * Three ways the page comes to stand, none on a clock: it loads controlled; a worker still installing claims it on its own
 * `activate` (first load); or the registration already stands ACTIVE and controls this page not, where no activation follows
 * and so no claim arrives by itself. That last one follows a reset: a same-origin window that outlives the burn (the ceremony
 * document reached by a plain navigation, which `window.close()` never shuts) keeps the unregistered worker alive, the
 * reloaded page loads uncontrolled, and its `register()` revives that registration without a second `activate`. The page
 * then ASKS the active worker to claim (`broker:claim`) and stands on the `controllerchange` that claim raises.
 */
export async function standCeremonyBroker(env: { readonly isSecureContext: boolean; readonly container: ServiceWorkerContainer | null } = {
  isSecureContext: window.isSecureContext, container: "serviceWorker" in navigator ? navigator.serviceWorker : null,
}): Promise<CeremonyBroker> {
  const { container } = env;
  const refusal = pageCeremonyRefusal({ isSecureContext: env.isSecureContext, hasServiceWorker: container !== null });
  if (refusal || !container) return { refusal: refusal ?? "ceremony-broker-absent" };
  /** Between two controllers the page reads none: the last one stands in, and `renewed` follows. */
  const stand = (first: ServiceWorker): CeremonyBroker => {
    let last = first;
    return { get worker() { return last = container.controller ?? last; }, renewed: (listener) => container.addEventListener("controllerchange", listener) };
  };
  try {
    const registration = await container.register(CEREMONY_BROKER_PATH, { scope: "/", type: "classic" });
    if (container.controller) return stand(container.controller);
    return await new Promise<CeremonyBroker>((resolve) => {
      const changed = (): void => {
        if (!container.controller) return;
        container.removeEventListener("controllerchange", changed);
        resolve(stand(container.controller));
      };
      container.addEventListener("controllerchange", changed);
      changed();
      // An active worker that controls this page not will activate no second time: ask it for the claim. (A worker still
      // installing hears nothing here; its own activation claims.)
      if (!container.controller) registration.active?.postMessage({ t: "broker:claim" } satisfies PageToBroker);
    });
  } catch {
    return { refusal: "ceremony-broker-absent" };
  }
}

/**
 * Open the ceremony for one ask: one channel end to the vessel (`toVessel`, transferred), the other to the broker, and the
 * ceremony document in a window with no opener.
 */
export function openCeremony(askId: string, broker: ServiceWorker, toVessel: (port: MessagePort) => void,
  open: (url: string, target: string, features: string) => unknown = (u, t, f) => window.open(u, t, f)): void {
  const channel = new MessageChannel();
  toVessel(channel.port1);
  broker.postMessage({ t: "ceremony:offer", askId } satisfies PageToBroker, [channel.port2]);
  // `noopener`: the platform answers null and the ceremony's window carries no opener, so neither side scripts the other.
  open(`${CEREMONY_DOCUMENT_PATH}#ask=${encodeURIComponent(askId)}`, "_blank", "noopener");
}

/** The ask's public words as the page holds them. */
export interface PageAsk { readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly words: string;
  /** True where this tab took the vessel over from the tab that held it: its unlock notice says why it asks. */
  readonly takeover?: boolean }

/** What an unlock notice leads with in a tab that took the vessel over: that tab holds no key, so it asks. */
const TAKEOVER_WORDS = "The tab that held this browser's vessel closed or loaded again, so this tab holds it now.";

/** What an ask's notice reaches: the broker as it stands, and the vessel's two answers for this ask. */
export interface AskNoticeDoors {
  readonly broker: Promise<CeremonyBroker>;
  readonly port: (port: MessagePort) => void;
  readonly refused: (refusal: string) => void;
  readonly open?: (askId: string, broker: ServiceWorker, toVessel: (port: MessagePort) => void) => void;
}

/** Each ask kind in the page's words: the label its button carries, and what the boot status entry says the vessel waits on. */
const ASK_WORDS: Record<PageAskKind, { readonly open: string; readonly waits: string }> = {
  "reset": { open: "Continue to reset", waits: "the holder's confirmation that resets this browser's vessel" },
  "unlock": { open: "open the unlock ceremony", waits: "this browser's unlock" },
  "bind-first": { open: "open the first passphrase ceremony", waits: "a first passphrase" },
  "clear": { open: "open the custody clear ceremony", waits: "the passphrase that clears this browser's custody" },
  "ward": { open: "open the ward act ceremony", waits: "this face's passphrase for one ward act" },
  "card": { open: "open the card ceremony", waits: "your card, written down and typed back" },
  "hand": { open: "open the hand act ceremony", waits: "your passphrase for one hand act" },
};

/**
 * THE BOOT STATUS ENTRY SAYS WHO THE BOOT WAITS ON. While an ask stands unrefused the entry names it; a second ask re-words the entry;
 * the last settle hands the entry back as it read before. The entry carries the `ask` class and never `warn` or `err` (a harness
 * reads those as a verdict), and a verdict another hand wrote stays as written. A live page holds no such entry: nothing moves.
 */
function wordBootStatus(doc: Document): void {
  const status = doc.getElementById("status");
  if (!status) return;
  const ours = status.dataset["larWaits"];
  if (ours !== undefined && status.textContent !== ours) { delete status.dataset["larWaits"]; delete status.dataset["larBefore"]; return; }
  // A reset ask waits on no boot: the vessel boots on beneath it, so the entry never words it.
  const pending = doc.querySelector<HTMLElement>(".ceremony-ask:not([data-refusal]):not([data-ask=\"reset\"])");
  if (pending) {
    if (ours === undefined) {
      if (["warn", "err", "ok"].some((verdict) => status.classList.contains(verdict))) return;
      status.dataset["larBefore"] = status.textContent ?? "";
    }
    const words = ASK_WORDS[pending.dataset["ask"] as CeremonyAskKind];
    const text = `waiting on you: the vessel asks for ${words.waits}. The button at the top of this page opens its ceremony.`;
    status.textContent = text; status.className = "v ask"; status.dataset["larWaits"] = text;
  } else if (ours !== undefined) {
    status.textContent = status.dataset["larBefore"] ?? ""; status.className = "v";
    delete status.dataset["larWaits"]; delete status.dataset["larBefore"];
  }
}

/**
 * Paint one ask at the top of the page: its public words and one button that opens the ceremony document. The button names its
 * own ask, so a second ask in one boot reads as another ask, and the boot status entry says the vessel waits on the person.
 */
export function paintCeremonyAsk(doc: Document, ask: PageAsk, doors: AskNoticeDoors): void {
  const notice = doc.createElement("div");
  notice.className = "ceremony-ask";
  notice.setAttribute("role", "alert");
  notice.dataset["ask"] = ask.kind;
  notice.dataset["askId"] = ask.askId;
  const say = doc.createElement("div");
  say.textContent =
    ask.kind === "unlock" ? `${ask.takeover ? `${TAKEOVER_WORDS} ` : ""}This browser asks for a passphrase, and the ceremony says whose (${ask.act}${ask.words ? `, ${ask.words}` : ""}).`
      : ask.kind === "bind-first" ? ask.words || "This browser's vessel asks for a first passphrase before it holds a face's secrets."
        : ask.kind === "ward" ? `This face asks for its passphrase for one ward act (${ask.act}).`
          : ask.kind === "card" ? "The ceremony window asks for a cold card, or for a backup file's passphrase. Its own words say which: a new card to write on paper and type back, the card your face grew from, or that passphrase. Nothing lands until it reads."
          : ask.kind === "hand" ? `This browser asks your passphrase for one hand act (${ask.act}).`
          : "This browser's vessel asks for its passphrase to clear its custody.";
  const go = doc.createElement("button");
  go.type = "button"; go.className = "ceremony-open"; go.textContent = ASK_WORDS[ask.kind].open;
  const refuse = (refusal: string): void => {
    doors.refused(refusal);
    notice.dataset["refusal"] = refusal;
    say.textContent = `The unlock ceremony cannot stand here: ${refusal}.`;
    go.remove();
    wordBootStatus(doc);
  };
  go.addEventListener("click", () => {
    void doors.broker.then((broker) => {
      if ("refusal" in broker) { refuse(broker.refusal); return; }
      (doors.open ?? openCeremony)(ask.askId, broker.worker, doors.port);
      notice.dataset["opened"] = "true";
      go.textContent = "the ceremony stands in its own window";
    });
  });
  notice.append(say, go);
  doc.body.prepend(notice);
  wordBootStatus(doc);
  // A page that stands no broker refuses at once, by name, and offers no form of its own.
  void doors.broker.then((broker) => { if ("refusal" in broker) refuse(broker.refusal); });
}

/** Open the reset ceremony: the ceremony document in a window with no opener, the ask's id on its own navigation. No port and no broker: nothing secret crosses. */
export function openResetCeremony(askId: string, open: (url: string, target: string, features: string) => unknown = (u, t, f) => window.open(u, t, f)): void {
  open(`${CEREMONY_DOCUMENT_PATH}#reset=${encodeURIComponent(askId)}`, "_blank", "noopener");
}

const originStorage = (): Storage | null => { try { return localStorage; } catch { return null; } };
/**
 * THE RESET ASK (browser-vessel-lift#/the-reset), painted in the idiom of every other ask: a notice at the top of the page and
 * one button that names its ask. The page's script burns nothing: the button opens the ceremony document, which takes the
 * holder's confirmation through the confirm gate (`ceremony/critical-gate.ts`: a passphrase where this browser holds custody,
 * typed words at a bare floor) and burns the place itself. The boot page's own button calls this where the house could not stand
 * (`page/reset-offer.ts`). One reset ask stands at a time; a second call answers the standing one's id. The notice says what
 * this browser would lose, and names the gate, never how this browser's custody stands.
 *
 * THE PAGE RECORDS THE ASK IT RAISES (`reset-core.ts`, the ask record): the ceremony burns only for an id this origin's record
 * names, so the paint writes it, each press writes it again before the ceremony opens, and "not now" forgets it. Where the
 * storage takes no byte (it stands full, or withholds itself), the page holds the ask as a lock until the notice leaves. A page
 * with neither cannot stand its ceremony: the notice says so (`reset-unrecorded`) and offers no button to it.
 */
const askHolds = new Map<string, () => void>();
export function paintResetAsk(doc: Document, mint: () => string = () => crypto.randomUUID(), open: (askId: string) => void = openResetCeremony,
  record: AskRecord | null = originAskRecord(), holds: Pick<Storage, "length" | "key"> | null = originStorage(), locks: AskLocks | null = originAskLocks()): string {
  const standing = doc.querySelector<HTMLElement>(".ceremony-ask[data-ask=\"reset\"]");
  if (standing?.dataset["askId"]) return standing.dataset["askId"];
  const askId = mint();
  const notice = doc.createElement("div");
  notice.className = "ceremony-ask";
  notice.setAttribute("role", "alert");
  notice.dataset["ask"] = "reset";
  notice.dataset["askId"] = askId;
  const say = doc.createElement("div");
  const calm = doc.createElement("p");
  calm.className = "reset-calm"; calm.style.opacity = "0.75";
  calm.textContent = "Nothing happens yet. The next window asks you to confirm, with this browser's passphrase or by typing a few words.";
  say.append(resetLosesBlock(doc, holds), calm);
  const go = doc.createElement("button");
  go.type = "button"; go.className = "ceremony-open"; go.textContent = ASK_WORDS.reset.open;
  const unrecorded = (): void => {
    notice.dataset["refusal"] = "reset-unrecorded";
    say.textContent = "The reset ceremony cannot stand here: reset-unrecorded. This browser gives this site no storage and no locks, so the page cannot record the ask its ceremony checks. Clear this site's data in the browser's own settings to reset it.";
    go.remove();
  };
  /** Hold the ask where the record took no byte. A grant that lands after the notice left lets go at once. */
  const hold = async (): Promise<boolean> => {
    if (askHolds.has(askId)) return true;
    const letGo = await holdResetAsk(locks, askId);
    if (letGo === null) return false;
    if (!notice.isConnected || askHolds.has(askId)) letGo(); else askHolds.set(askId, letGo);
    return notice.isConnected;
  };
  const stands = (): void => {
    open(askId); notice.dataset["opened"] = "true"; go.textContent = "the reset ceremony stands in its own window (press to open it again)";
  };
  go.addEventListener("click", () => {
    if (recordResetAsk(record, askId) || askHolds.has(askId)) { stands(); return; }
    void hold().then((held) => { if (held) stands(); else if (notice.isConnected) unrecorded(); });
  });
  const not = doc.createElement("button");
  // THE DECLINE CARRIES ITS OWN CLASS: `ceremony-open` names the one door that opens the ceremony, on every ask.
  not.type = "button"; not.className = "ceremony-withdraw"; not.textContent = "Not now";
  not.addEventListener("click", () => { forgetResetAsk(record, askId); settleCeremonyAsk(doc, askId); });
  notice.append(say, not, go);
  doc.body.prepend(notice);
  if (!recordResetAsk(record, askId)) { if (locks === null) unrecorded(); else void hold().then((held) => { if (!held && notice.isConnected) unrecorded(); }); }
  not.focus();
  return askId;
}

/** The vessel settled an ask: its notice leaves the page. */
export function settleCeremonyAsk(doc: Document, askId: string): void {
  askHolds.get(askId)?.(); askHolds.delete(askId);
  for (const notice of doc.querySelectorAll<HTMLElement>(".ceremony-ask")) if (notice.dataset["askId"] === askId) notice.remove();
  wordBootStatus(doc);
}

/** One ask as the page still shows it: its kind, and whether its button still waits, its ceremony window opened, or the page refused it. */
export interface StandingPageAsk { readonly askId: string; readonly kind: string; readonly ceremony: "button-waits" | "window-opened" | "refused"; readonly refusal: string | null }

/**
 * THE ASKS THE PAGE STILL SHOWS, read off its own notices in the order a person reads them (newest first). The notices carry
 * the whole record, so this reading and the page never disagree: a settled ask reads absent because its notice left.
 */
export function standingAsks(doc: Document): readonly StandingPageAsk[] {
  return [...doc.querySelectorAll<HTMLElement>(".ceremony-ask")].map((notice) => {
    const refusal = notice.dataset["refusal"] ?? null;
    return {
      askId: notice.dataset["askId"] ?? "", kind: notice.dataset["ask"] ?? "",
      ceremony: refusal !== null ? "refused" as const : notice.dataset["opened"] === "true" ? "window-opened" as const : "button-waits" as const,
      refusal,
    };
  });
}
