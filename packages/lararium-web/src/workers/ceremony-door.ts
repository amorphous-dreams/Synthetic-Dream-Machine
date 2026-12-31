/**
 * ceremony-door — the vessel worker's side of the unlock ceremony (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-ceremony).
 *
 * The vessel raises an ask: the page hears its public words (`ask`) and opens the ceremony document; the page mints a fresh
 * MessageChannel, hands this thread one end (`ceremony:port`) and the service worker the other, and keeps neither. The
 * ceremony document claims its end from the service worker, reads the ask this thread sends down the port, and answers on
 * it. The secret's bytes arrive on a transferred ArrayBuffer, decode where the keys rest, and zero at once.
 *
 * WHERE A KEEPER HOLDS THE STORE (`@lararium/browser` keeper-seat), this thread hands the ceremony's port on to the keeper
 * unread: the keeper sends the ask, reads the answer, decodes it (`readCeremonyRoute`) and keeps the route; this thread gets the
 * route's ticket, so no passphrase or passkey output ever reaches it. A CARD ask alone decodes here: its read-back compares
 * against the card this thread printed, whose seed it already holds.
 *
 * The ward takes a passphrase alone: a passkey answer to a ward ask refuses `ward-passkey-refused`. A route the ask did not
 * offer refuses `ceremony-route-refused`. A page that cannot open the ceremony names its refusal (`ceremony:refused`), and the
 * ask rejects with that name; nothing falls back to a form on the surface page.
 *
 * EVERY ASK NAMES ITS FACE: the PersonaGroup it speaks for, or null for this browser itself (the floor's
 * place custody). An ask that names none refuses `ask-face-absent`; a clear names one PersonaGroup, so a clear for this browser
 * (null) refuses `clear-face-absent`; a local handle index `h<N>` names no face (`face-names-a-handle`). A refused ask reaches
 * no page.
 */
import type { Credential } from "@lararium/mesh/keyslot-door";
import type { KeeperRoute, KeeperSeat } from "@lararium/browser";
import type { CeremonyAnswer, CeremonyAsk, CeremonyAskKind, CeremonyPasskey, CeremonyRoute, CeremonyToVessel, VesselToCeremony } from "../ceremony-protocol.js";

/** A refusal by name: the error carries the name and never a byte of a route. */
export class CeremonyRefused extends Error {
  override readonly name = "CeremonyRefused";
  constructor(readonly refusal: string) { super(`${refusal}: the unlock ceremony took no answer for this ask`); }
}

export interface CeremonyAskSpec {
  readonly kind: CeremonyAskKind;
  readonly act: string;
  readonly words?: string;
  /** The PersonaGroup the ask speaks for; null names this browser itself. Required: an ask with none refuses `ask-face-absent`. */
  readonly face: string | null;
  readonly passkeys?: readonly CeremonyPasskey[];
  /** What the window calls that face (`CeremonyAsk.called`). */
  readonly called?: string;
  /** A card ask's printed card: it rides the ceremony's brokered port alone, never the page's word. */
  readonly card?: readonly string[];
}

/** What the door tells the page: the public ask, and its settling. */
export type DoorToPage =
  | { readonly t: "ask"; readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly words: string; readonly face: string | null }
  | { readonly t: "ask:settled"; readonly askId: string };

/** The face an ask names, checked: present, a PersonaGroup or null for this browser, and a PersonaGroup for a clear. */
export function checkAskFace(kind: CeremonyAskKind, face: unknown): string | null {
  if (face === undefined) throw new CeremonyRefused("ask-face-absent");
  if (face !== null && (typeof face !== "string" || face.length === 0)) throw new CeremonyRefused("ask-face-absent");
  if (typeof face === "string" && /^h\d+$/.test(face)) throw new CeremonyRefused("face-names-a-handle");
  if (kind === "clear" && face === null) throw new CeremonyRefused("clear-face-absent");
  return face;
}

const hexOf = (bytes: ArrayBuffer): string => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The routes an ask offers: the ward, a first bind, a card and a hand act take typed text alone; an unlock or a clear takes a passkey too, where one stands. */
export function routesFor(kind: CeremonyAskKind, passkeys: readonly CeremonyPasskey[]): readonly CeremonyRoute[] {
  return kind === "ward" || kind === "bind-first" || kind === "card" || kind === "hand" || passkeys.length === 0 ? ["passphrase"] : ["passphrase", "passkey"];
}

/** Decode one answer for one ask. Every byte the answer carried zero-fills before this returns. */
export function decodeCeremonyAnswer(ask: Pick<CeremonyAsk, "kind" | "routes">, answer: CeremonyAnswer): Credential | null {
  if (answer === null) return null;
  if (answer.kind === "passphrase") {
    if (!(answer.bytes instanceof ArrayBuffer)) throw new CeremonyRefused("ceremony-answer-malformed");
    const bytes = new Uint8Array(answer.bytes);
    try {
      const passphrase = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (passphrase.length === 0) throw new CeremonyRefused("ceremony-answer-empty");
      return { kind: "passphrase", passphrase };
    } catch (e) {
      throw e instanceof CeremonyRefused ? e : new CeremonyRefused("ceremony-answer-malformed");
    } finally { bytes.fill(0); }
  }
  if (answer.kind === "passkey") {
    const id = answer.credentialId instanceof ArrayBuffer ? new Uint8Array(answer.credentialId) : null;
    const out = answer.prfOutput instanceof ArrayBuffer ? new Uint8Array(answer.prfOutput) : null;
    try {
      // THE WARD STAYS PASSPHRASE-ONLY: a passkey never opens a ward act, whatever the ceremony sent.
      if (ask.kind === "ward") throw new CeremonyRefused("ward-passkey-refused");
      if (!ask.routes.includes("passkey")) throw new CeremonyRefused("ceremony-route-refused");
      if (!id || !out || id.length === 0 || out.length !== 32) throw new CeremonyRefused("ceremony-answer-malformed");
      return { kind: "passkey", credentialId: id.slice(), prfOutput: out.slice() };
    } finally { id?.fill(0); out?.fill(0); }
  }
  throw new CeremonyRefused("ceremony-answer-malformed");
}

/**
 * Read one ceremony answer on `port` for `ask`: send the ask down it, read the first answer it names, decode it, then tell the
 * ceremony the ask settled and close the port. Runs where the keys rest (the keeper, or a vessel thread that holds its own).
 */
export function readCeremonyRoute(ask: CeremonyAsk, port: MessagePort): Promise<Credential | null> {
  return new Promise<Credential | null>((resolve, reject) => {
    port.onmessage = (e: MessageEvent) => {
      const msg = e.data as CeremonyToVessel | null;
      if (!msg || msg.t !== "answer" || msg.askId !== ask.askId) return;
      port.onmessage = null;
      try { port.postMessage({ t: "settled", askId: ask.askId } satisfies VesselToCeremony); } catch { /* the ceremony left */ }
      port.close();
      try { resolve(decodeCeremonyAnswer(ask, msg.answer)); } catch (err) { reject(err); }
    };
    port.postMessage(ask);
  });
}

/** An answer a keeper read, as this thread holds it: the ticket, never the route. A keeper's ceremony refusal keeps its name. */
const viaKeeper = async (keeper: KeeperSeat, ask: CeremonyAsk, port: MessagePort): Promise<KeeperRoute | null> => {
  try { return await keeper.route(ask, port); } catch (e) {
    if (e instanceof Error && e.name === "CeremonyRefused") throw new CeremonyRefused((e as { reading?: string }).reading ?? "ceremony-answer-malformed");
    throw e;
  }
};

interface Pending {
  readonly ask: CeremonyAsk;
  resolve(c: Credential | KeeperRoute | null): void;
  reject(e: unknown): void;
  /** The ceremony's port while this thread reads it; "keeper" once it crossed to the keeper, which settles it. */
  port: MessagePort | "keeper" | null;
}

/** Stand the door: `post` reaches the page; the caller feeds `port` and `refused` from the page's messages. `keeper` names the
 *  keeper that holds this vessel's store, where one does. */
export function standCeremonyDoor(post: (msg: DoorToPage) => void, keeper: () => KeeperSeat | null = () => null) {
  const pending = new Map<string, Pending>();
  const settle = (askId: string): Pending | undefined => {
    const p = pending.get(askId);
    pending.delete(askId);
    if (p?.port && p.port !== "keeper") { try { p.port.postMessage({ t: "settled", askId } satisfies VesselToCeremony); } catch { /* the ceremony left */ } p.port.close(); }
    post({ t: "ask:settled", askId });
    return p;
  };

  return {
    /** Raise one ask and wait for the ceremony's answer: decoded, or the keeper's ticket where a keeper holds the store. */
    async ask(spec: CeremonyAskSpec): Promise<Credential | KeeperRoute | null> {
      const face = checkAskFace(spec.kind, (spec as { face?: unknown }).face);
      const askId = crypto.randomUUID();
      const passkeys = spec.passkeys ?? [];
      const words = spec.words ?? "";
      const digest = hexOf(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([askId, spec.kind, spec.act]))));
      const ask: CeremonyAsk = { t: "ask", askId, kind: spec.kind, act: spec.act, digest, face, routes: routesFor(spec.kind, passkeys), passkeys, words,
        ...(spec.called ? { called: spec.called } : {}),
        ...(spec.kind === "card" && spec.card ? { card: [...spec.card] } : {}) };
      return new Promise<Credential | KeeperRoute | null>((resolve, reject) => {
        pending.set(askId, { ask, resolve, reject, port: null });
        post({ t: "ask", askId, kind: spec.kind, act: spec.act, words, face });
      });
    },
    /** The page handed this thread its end of a ceremony channel. A second port for one ask, or a port for no ask, closes unread. */
    port(askId: string, port: MessagePort): void {
      const p = pending.get(askId);
      if (!p || p.port) { try { port.postMessage({ t: "refused", askId, refusal: "ceremony-ask-taken" } satisfies VesselToCeremony); } catch { /* gone */ } port.close(); return; }
      const seat = p.ask.kind === "card" ? null : keeper();
      p.port = seat ? "keeper" : port;
      const read = seat ? viaKeeper(seat, p.ask, port) : readCeremonyRoute(p.ask, port);
      // The reader settled the ceremony's port itself: the door's settle tells the page alone.
      const settled = (): boolean => { p.port = "keeper"; return settle(askId) !== undefined; };
      void read.then((route) => { if (settled()) p.resolve(route); }, (err: unknown) => { if (settled()) p.reject(err); });
    },
    /** The page could not open the ceremony: the ask rejects with that name. */
    refused(askId: string, refusal: string): void {
      const held = settle(askId);
      held?.reject(new CeremonyRefused(refusal));
    },
    /** The asks that still wait, in the order raised: public words alone, and whether a ceremony window holds each one's port. */
    pending(): readonly { readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly face: string | null; readonly ceremony: "unopened" | "open" }[] {
      return [...pending.values()].map((p) => ({ askId: p.ask.askId, kind: p.ask.kind, act: p.ask.act, face: p.ask.face, ceremony: p.port ? "open" as const : "unopened" as const }));
    },
  };
}

export type CeremonyDoor = ReturnType<typeof standCeremonyDoor>;
