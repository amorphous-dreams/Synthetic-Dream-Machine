/**
 * keeper-wire — THE CODEC between a vessel and the keeper (the pūlama) that holds its custody, on every vessel kind.
 *
 * One frame per line, JSON, the custody door's own style. A vessel asks record operations and derivations; the keeper
 * answers plaintext records and derived children. NO FRAME CARRIES A KEY: the vessel key, the serving key, the custody
 * root, a face's custody key and a ward key rest in the keeper's holder and never enter a frame, and no frame carries
 * a credential either (a passphrase rides nothing).
 *
 * ── THE FRAMES ──────────────────────────────────────────────────────────────────────────────────
 *   vessel → keeper   `hello`   the offer a kūkulu wears (its lei and its vouch) and the vessel life it dials for; the first frame, once
 *                     `req`     one operation: `id`, `op`, `a` (its arguments)
 *   keeper → vessel   `pending` an unlit keeper holds the hello open (`reading: pulama-locked`); the hand's light lets it through
 *                     `session` the hello stands: the session's scope, the holder's standing, the derived children
 *                     `refused` the hello refuses, by reading; the channel closes after it
 *                     `res`     one answer: `id`, `ok`, then `v` (a value) or `err` (a named refusal)
 *                     `ev`      the holder's standing moved (a face opened): the standing and the children again
 *                     `closing` a face closes: the vessel stops serving it and answers the `face.closed` operation
 *
 * Bytes ride as `{ "$b": "<base64>" }` wherever a value holds a `Uint8Array`. A refusal rides by its class name and its own
 * fields, and the far side raises the class its own refusal table names (`unpackRefusal`), so a caller's `instanceof` reads
 * true across the channel.
 *
 * ONE CODEC, MANY CHANNELS: a unix socket on a Node host (node `pulama-socket`), a pair in memory for a suite
 * (`keeperChannelPair`), a `MessagePort` between a browser's vessel worker and its keeper worker (`keeperPortChannel`). The
 * codec names no host, and every channel carries the same encoded lines.
 * THE HELLO NAMES ITS PROTOCOL. The keeper wire outlives one build (a pūlama admits vessel images by digest), so the hello
 * carries `protocol`: the content address of the frame table below (`KEEPER_PROTOCOL`), as the vessel's own hello carries
 * `VESSEL_PROTOCOL`. A keeper that reads another name refuses the hello `protocol-skew`, naming both, so skew between a keeper
 * and a vessel reads as a refusal, never as nothing.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { canonicalJsonBytes, sha256HexBytesSync } from "./crypto.js";

/**
 * THE FRAME TABLE the keeper wire speaks: each frame by its `t`, each field it carries (1 = always, 0 = where it applies), and
 * the laws one shape cannot say. A change here moves `KEEPER_PROTOCOL`; the witness (`tests/keeper-protocol.test.ts`) goes red
 * and prints the address to pin.
 */
export const KEEPER_PROTOCOL_TABLE = {
  vesselToKeeper: {
    hello: { protocol: 1, offer: 1, life: 0 },
    req:   { id: 1, op: 1, a: 1 },
  },
  keeperToVessel: {
    pending: { reading: 1, why: 0 },
    session: { scope: 1, standing: 1, derived: 1 },
    refused: { reading: 1, why: 0 },
    res:     { id: 1, ok: 1, v: 0, err: 0 },
    ev:      { standing: 1, derived: 1 },
    closing: { custodyId: 1, opening: 1 },
  },
  laws: [
    "one frame per line, JSON; bytes ride as {$b: base64} wherever a value holds a Uint8Array",
    "the hello comes first and once; it names its protocol, and a keeper reading another name refuses protocol-skew",
    "a refusal rides a res frame by its class name and its own fields",
    "no frame carries a key or a credential",
    "face.enacts names a lit face by its PersonaGroup, an act and its record; the record and the answer ride as JSON text, their key order kept",
  ],
} as const;

/** A table's content address: sha256 hex over its canonical bytes (`canonicalJson`, keys sorted at every depth). */
export function keeperProtocolAddressOf(table: unknown): string {
  return sha256HexBytesSync(canonicalJsonBytes(table));
}

/** THIS BUILD'S KEEPER PROTOCOL: `keeperProtocolAddressOf(KEEPER_PROTOCOL_TABLE)`, pinned. */
export const KEEPER_PROTOCOL = "8990828f44332caf9dbdd0c147549a225ac08db78fb2140f9ab4770d89e95488";

/** The refusal a keeper gives a hello that names another protocol. */
export const KEEPER_PROTOCOL_SKEW = "protocol-skew";

/** Null where the hello's protocol names this build's, else the refusal with both names in its words. */
export function keeperProtocolSkew(theirs: unknown, mine: string = KEEPER_PROTOCOL): { readonly reading: typeof KEEPER_PROTOCOL_SKEW; readonly why: string } | null {
  if (theirs === mine) return null;
  const named = typeof theirs === "string" && theirs.length > 0 ? `names ${theirs.slice(0, 12)}` : "names no protocol";
  return {
    reading: KEEPER_PROTOCOL_SKEW,
    why: `the vessel and its pūlama come from two builds: the pūlama speaks ${mine.slice(0, 12)} and the vessel's hello ${named}. Run one build on both sides (restart the vessel and the pūlama from one image)`,
  };
}

export type KeeperFrame = { readonly t: string } & Readonly<Record<string, unknown>>;

/** One ordered, framed channel between a vessel and its keeper. `send` encodes before it returns. */
export interface KeeperChannel {
  send(frame: KeeperFrame): void;
  onFrame(listener: (frame: KeeperFrame) => void): void;
  /** Fires once, when either side closes or the transport drops. */
  onClose(listener: () => void): void;
  close(): void;
}

/** The longest line a side reads: one sealed record's plaintext, base64, and its envelope. */
export const KEEPER_MAX_LINE = 96 * 1024 * 1024;

/** A record's reading as the keeper's holder answers it. */
export type RecordReading =
  | { readonly reading: "opens"; readonly plaintext: Uint8Array }
  | { readonly reading: "absent" }
  | { readonly reading: "locked"; readonly custodyId?: string }
  | { readonly reading: "unavailable"; readonly why: string };

/** A refusal the keeper names: a hello it does not serve, an operation outside the session, a keeper that rests unlit. */
export class PulamaRefused extends Error {
  override readonly name = "PulamaRefused";
  constructor(readonly reading: string, detail = "") { super(detail ? `${reading}: ${detail}` : reading); }
}

/** Standard base64 (the `$b` form both channels have always carried), with no host buffer type. */
export function bytesToBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export function base64ToBytes(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Replace every `Uint8Array` in a value with its `{ $b }` form. */
export function packBytes(value: unknown): unknown {
  if (value instanceof Uint8Array) return { $b: bytesToBase64(value) };
  if (Array.isArray(value)) return value.map(packBytes);
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = packBytes(v);
    return out;
  }
  return value;
}

/** The inverse of `packBytes`. */
export function unpackBytes(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(unpackBytes);
  if (typeof value === "object" && value !== null) {
    const keys = Object.keys(value);
    if (keys.length === 1 && keys[0] === "$b" && typeof (value as { $b: unknown }).$b === "string") {
      return base64ToBytes((value as { $b: string }).$b);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = unpackBytes(v);
    return out;
  }
  return value;
}

/** One frame as its line (no newline). */
export function encodeFrame(frame: KeeperFrame): string { return JSON.stringify(packBytes(frame)); }

/** One line as its frame, or null where the line forms none. */
export function decodeFrame(line: string): KeeperFrame | null {
  if (line.length > KEEPER_MAX_LINE) return null;
  let raw: unknown;
  try { raw = JSON.parse(line); } catch { return null; }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw) || typeof (raw as { t?: unknown }).t !== "string") return null;
  return unpackBytes(raw) as KeeperFrame;
}

/** A refusal as it rides a `res` frame: its class name, its message, and the fields its class carries. */
export interface PackedRefusal { readonly name: string; readonly message: string; readonly custodyId?: string; readonly home?: string; readonly file?: string; readonly reading?: string }

export function packRefusal(err: unknown): PackedRefusal {
  if (!(err instanceof Error)) return { name: "Error", message: String(err) };
  const e = err as Error & { custodyId?: unknown; home?: unknown; file?: unknown; reading?: unknown };
  return {
    name: e.name, message: e.message,
    ...(typeof e.custodyId === "string" ? { custodyId: e.custodyId } : {}), ...(typeof e.home === "string" ? { home: e.home } : {}),
    ...(typeof e.file === "string" ? { file: e.file } : {}), ...(typeof e.reading === "string" ? { reading: e.reading } : {}),
  };
}

/** The refusal classes one vessel kind raises, by the class name a packed refusal carries. `PulamaRefused` stands in every table. */
export type RefusalTable = Readonly<Record<string, (p: Partial<PackedRefusal>) => Error>>;

/** Raise the class a packed refusal names, carrying its own message. A name the table does not know raises a plain `Error` under that name. */
export function unpackRefusal(raw: unknown, table: RefusalTable = {}): Error {
  const p = (typeof raw === "object" && raw !== null ? raw : {}) as Partial<PackedRefusal>;
  const message = typeof p.message === "string" ? p.message : "the pūlama refused";
  const make = typeof p.name === "string" && Object.hasOwn(table, p.name) ? table[p.name] : undefined;
  const made = make ? make(p)
    : p.name === "PulamaRefused" ? new PulamaRefused(p.reading ?? "refused")
    : (() => { const e = new Error(message); e.name = typeof p.name === "string" ? p.name : "Error"; return e; })();
  made.message = message;
  return made;
}

/** A record's reading, copied: the bytes a holder hands a decision zero-fill once it returns, so what crosses holds its own. */
export function copyReading(r: RecordReading): RecordReading {
  return r.reading === "opens" ? { reading: "opens", plaintext: Uint8Array.from(r.plaintext) } : r;
}

export const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

/** Whether two readings name the same standing record: the same reading, the same bytes, the same refusal. */
export function sameReading(a: RecordReading, b: RecordReading): boolean {
  if (a.reading !== b.reading) return false;
  if (a.reading === "opens" && b.reading === "opens") return sameBytes(a.plaintext, b.plaintext);
  if (a.reading === "unavailable" && b.reading === "unavailable") return a.why === b.why;
  if (a.reading === "locked" && b.reading === "locked") return a.custodyId === b.custodyId;
  return true;
}

/** A reading as it arrived off the channel, or null where the value forms none. */
export function readingOf(raw: unknown): RecordReading | null {
  const r = raw as { reading?: unknown; plaintext?: unknown; why?: unknown; custodyId?: unknown } | null;
  if (typeof r !== "object" || r === null) return null;
  if (r.reading === "opens" && r.plaintext instanceof Uint8Array) return { reading: "opens", plaintext: r.plaintext };
  if (r.reading === "absent") return { reading: "absent" };
  if (r.reading === "locked") return typeof r.custodyId === "string" ? { reading: "locked", custodyId: r.custodyId } : { reading: "locked" };
  if (r.reading === "unavailable" && typeof r.why === "string") return { reading: "unavailable", why: r.why };
  return null;
}

/**
 * Two ends of one channel, in memory: each `send` encodes its frame to a line at once and the far end decodes it on a later
 * microtask, so a suite crosses the same codec a socket does. `lines` keeps every line each end sent, for a witness to scan.
 */
export function keeperChannelPair(): { readonly vessel: KeeperChannel; readonly pulama: KeeperChannel; readonly lines: { readonly fromVessel: string[]; readonly fromPulama: string[] } } {
  const lines = { fromVessel: [] as string[], fromPulama: [] as string[] };
  let open = true;
  let closing = false;
  const ends = [0, 1].map(() => ({ frames: [] as Array<(f: KeeperFrame) => void>, closes: [] as Array<() => void>, held: [] as KeeperFrame[] }));
  // A close lands behind every frame already sent, as a socket flushes what it wrote before it ends.
  const closeBoth = (): void => {
    if (closing) return;
    closing = true;
    queueMicrotask(() => { open = false; for (const end of ends) for (const l of end.closes) l(); });
  };
  const end = (self: number, sent: string[]): KeeperChannel => ({
    send(frame) {
      if (closing) return;
      const line = encodeFrame(frame);
      sent.push(line);
      queueMicrotask(() => {
        if (!open) return;
        const far = ends[1 - self]!, decoded = decodeFrame(line);
        if (decoded === null) return closeBoth();
        if (far.frames.length === 0) far.held.push(decoded); else for (const l of far.frames) l(decoded);
      });
    },
    onFrame(listener) { const mine = ends[self]!; mine.frames.push(listener); for (const f of mine.held.splice(0)) listener(f); },
    onClose(listener) { ends[self]!.closes.push(listener); },
    close: closeBoth,
  });
  return { vessel: end(0, lines.fromVessel), pulama: end(1, lines.fromPulama), lines };
}

/** The port a `MessageChannel` end offers, on a browser thread and on a Node worker thread alike. */
export interface KeeperPort {
  postMessage(message: unknown): void;
  addEventListener(type: "message", listener: (event: { readonly data: unknown }) => void): void;
  addEventListener(type: "close", listener: () => void): void;
  start?(): void;
  close(): void;
}

/**
 * ONE END OF A KEEPER CHANNEL OVER A `MessagePort`: each frame rides as its encoded line, the same line a socket writes, so
 * the browser's keeper worker and its vessel worker cross the node codec unchanged. A line that forms no frame closes the
 * channel, as a socket's reader does. The end mark rides as `null` (no frame forms it) ahead of the port's own close, so the
 * far side hears the close where the platform raises no `close` event on a port.
 */
export function keeperPortChannel(port: KeeperPort): KeeperChannel {
  const frames: Array<(f: KeeperFrame) => void> = [];
  const held: KeeperFrame[] = [];
  const closes: Array<() => void> = [];
  let open = true;
  const ended = (): void => {
    if (!open) return;
    open = false;
    try { port.close(); } catch { /* the port already closed */ }
    for (const l of closes.splice(0)) l();
  };
  port.addEventListener("message", (event) => {
    if (!open) return;
    if (event.data === null) return ended();
    const decoded = typeof event.data === "string" ? decodeFrame(event.data) : null;
    if (decoded === null) return ended();
    if (frames.length === 0) held.push(decoded); else for (const l of frames) l(decoded);
  });
  port.addEventListener("close", ended);
  port.start?.();
  return {
    send(frame) { if (open) port.postMessage(encodeFrame(frame)); },
    onFrame(listener) { frames.push(listener); for (const f of held.splice(0)) listener(f); },
    onClose(listener) { if (open) closes.push(listener); else listener(); },
    close() { if (!open) return; try { port.postMessage(null); } catch { /* the far end already went */ } ended(); },
  };
}
