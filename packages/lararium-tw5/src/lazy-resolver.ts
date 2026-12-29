/**
 * lazy-resolver — the READ side of the skinny handle (content-resolution.mem #tw5-shore).
 *
 * The write side (LOAD → `landSkinnyHandle`) lands a SKINNY HANDLE in the CRDT: an oversized
 * body leaves the doc for the `cid/` CAS tier, and the tiddler that stands in the wiki carries
 * `_is_skinny`, `_canonical_uri`, `_integrity`, `textCid` — and NO `text`. TW5 already built the
 * lazy engine for exactly this shape: `getTiddlerText` sees `_is_skinny !== undefined` + no
 * `text`, fires `dispatchEvent("lazyLoad", title)`, and returns the "loading" default
 * (`wiki.js:1485`). This house owns the syncer, so it answers that ONE event with the resolver —
 * we RIDE TW5's machinery, never fork it.
 *
 * The resolver walks the body home lazily (on render, not eagerly): read the content-address the
 * handle names, pull the bytes from the corpus CAS via `resolveByCid`, re-verify
 * `cid == sha256(bytes)` (Island Sovereignty — trust CONTENT, never the host), then splice the
 * `text` into the VM tiddler, dropping the `_is_skinny` marker (TW5 reads the marker, never the text, as "loading").
 * The engine enqueue door is redirected through the shore's landing queue,
 * so the splice meets the landed ledger before the packed engine applies it. The lazy body remains a
 * VM value and never becomes a store write when its fields equal the landed handle.
 *
 * THE CID HASHES THE RAW BYTES (THE BLOB LAW, content-handle.ts): the CAS holds `photo.png` as
 * its file bytes. The VM's `text` for a type TW5 registers `base64` (`$tw.config.contentTypeInfo`)
 * is the base64 of those bytes — TW5's own expectation, the form its image widget emits as a
 * `data:` URI — so the resolver re-encodes; a utf8 type splices the bytes decoded as utf8.
 *
 * A PICTURE NEVER LANDS HERE: its bytes reach the engine as an address the engine draws from (`bodies-by-cid.ts`), so no copy of
 * them stands as text. This resolver serves the bodies that still land as text: a text pointer, a sound, a video, a font, a PDF.
 *
 * Source discrimination (`skinnyCid`): a `textCid` names the CAS key directly; a media
 * `_canonical_uri` scheme-discriminates — a `lar:///…/cid/<hash>` resolves by CID, a web2
 * `http(s)://`/`data:` src is left to the native/DOM path (inert in Node) and never resolved
 * here. A PENDING (CAS miss) or an integrity fault leaves the handle skinny — "loading" holds,
 * a later render re-fires and re-tries; the body is never faked.
 *
 * CANON STANDS WHOLE: a floor record arrives with its text at the mount and never asks here. This resolver serves pointers
 * alone, a record that names raw bytes by `textCid` or `_canonical_uri` (a shelf, a blob).
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution#/tw5-shore
 */

import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { casKeyOfCanonicalUri } from "@lararium/mesh/pointer-address";
import { CoalesceSeat } from "@lararium/mesh/nalu";
import { base64Of } from "./bodies-by-cid.js";
import { shelfRead } from "./pointer-or-words.js";
import type { TW5Engine } from "./tw5-vm.js";
import type { LaresTw5Extension } from "./types/lares-globals.js";

/** A carrier body resolver over the corpus CAS — the fs-less worker's shore onto the
 *  process-shared byte plane (the kernel's `host.resolveByCid`). */
export type CarrierResolver = (cid: string) => Promise<Uint8Array | null>;

/** How many lazy bodies one wiki resolves at once; further asks wait their turn (see `installLazyResolver`). */
export const LAZY_RESOLVES_IN_FLIGHT = 16;

/** Does the VM's registry register this type `base64`? Reads `$tw.config.contentTypeInfo`. */
function registersBase64(tw5: TW5Engine, type: unknown): boolean {
  const cfg = (tw5.$tw as unknown as { config?: { contentTypeInfo?: Record<string, { encoding?: string }> } }).config;
  return typeof type === "string" && cfg?.contentTypeInfo?.[type]?.encoding === "base64";
}

/**
 * Read the CAS content-address a skinny handle points its body at, or null when this record
 * carries no lar-native body to resolve. `textCid` wins (the direct CAS key); else a
 * `_canonical_uri` is scheme-discriminated — a content address (`lar:///…/cid/<hash>`,
 * `ni:///sha-256;…`, `cid:<hex>`) yields its CAS key, a web2 src yields null so the native path keeps it.
 */
export function skinnyCid(fields: Record<string, unknown>): string | null {
  const textCid = fields["textCid"];
  if (typeof textCid === "string" && textCid.length > 0) return textCid;
  const canonical = fields["_canonical_uri"];
  if (typeof canonical === "string") return casKeyOfCanonicalUri(canonical);
  return null;
}

/**
 * Install the read-side `lazyLoad` resolver on a booted island's wiki. Returns an unsubscribe fn.
 * A no-op (returns a no-op unsubscribe) when the wiki exposes no event surface.
 */
export function installLazyResolver(tw5: TW5Engine, resolveByCid: CarrierResolver): () => void {
  const wiki = tw5.$tw.wiki as {
    getTiddler?: (t: string) => { fields?: Record<string, unknown> } | undefined;
    addEventListener?: (name: string, fn: (t: string) => void) => void;
    removeEventListener?: (name: string, fn: (t: string) => void) => void;
  };
  if (typeof wiki.addEventListener !== "function") return () => {};
  // A title enters `enqueued` once its body has been handed to the shore queue — TW5 may
  // re-fire lazyLoad before the drain lands the `text`, and a duplicate resolve would waste a
  // CAS pull. A PENDING / integrity-fault title stays OUT of the set, so a later render re-tries.
  const enqueued = new Set<string>();
  const inflight = new Set<string>();

  // The expanded body differs from the skinny standing tiddler, so the queue applies the splice;
  // the ledger then holds the expanded object and the change it raises reads as foam.
  const land = (title: string, fields: Record<string, unknown>): void => {
    const { lares } = tw5.$tw as unknown as LaresTw5Extension;
    if (typeof lares?.enqueueNalu !== "function") {
      console.error(`[lazy-resolver] ShoreQueueUnavailableError: cannot land resolved body for ${title}; start the wiki shore before resolving lazy bodies`);
      return;
    }
    lares.enqueueNalu({
      title,
      record: { tiddler: { ...fields, title } as never },
      origin: { kind: "crdt-remote", edgeIsland: "cas-rehydrate" },
    });
    enqueued.add(title);
  };

  const resolveOne = async (title: string): Promise<void> => {
    const standing = wiki.getTiddler?.(title)?.fields;
    if (!standing) return;
    if (typeof standing["text"] === "string") return;   // already hydrated — nothing to pull
    if (String(standing["type"] ?? "").startsWith("image/")) return;   // the picture shore draws it
    const cid = skinnyCid(standing);
    if (!cid) return;                                   // web2 media src or a non-skinny miss — native path owns it
    if (enqueued.has(title) || inflight.has(title)) return;

    inflight.add(title);
    try {
      const fields: Record<string, unknown> = standing;
      const bytes = await resolveByCid(cid);
      if (!bytes) return;                               // PENDING (CAS miss) — leave "loading", a later render re-tries
      const got = sha256HexBytesSync(bytes);
      if (got !== cid) {                                // integrity fault — never splice unverified bytes
        console.error(`[lazy-resolver] CAS integrity fault for ${title}: textCid ${cid} != hash(bytes) ${got}`);
        return;
      }
      // The VM's `text` takes the form TW5's registry expects for the type: base64 of the raw
      // bytes for a base64 type (the image widget emits it as a `data:` URI), else the utf8 decode.
      const base64 = registersBase64(tw5, fields["type"]);
      const text = base64 ? base64Of(bytes) : new TextDecoder().decode(bytes);
      // THE MARKER LEAVES WITH THE LANDING: TW5's `getTiddlerText` tests `_is_skinny` and never the text (wiki.js:1491),
      // so a body landed beside the marker would read "loading" forever. `textCid` stays: the projector reads the handle by it.
      const { _is_skinny: _landed, ...handle } = fields as Record<string, string>;
      shelfRead(tw5.$tw, cid, text);
      land(title, { ...handle, text });
    } finally {
      inflight.delete(title);
    }
  };

  // THE DRAIN HOLDS A COUNT, NEVER A CLOCK (clockless D): the nalu coalesce seat on counted lanes resolves at most
  // `LAZY_RESOLVES_IN_FLIGHT` bodies at once; a title asked past that waits in arrival order (once, however often TW5 re-fires
  // it; a re-fire during its resolve owes one more) and starts as any resolve settles, so one silent CAS read holds one lane
  // and never the rest. A render that asks a whole list of skinny titles at once walks the CAS a few reads deep, and the
  // island's task queue stays free for its ports.
  const seat = new CoalesceSeat<string>({
    lanes: LAZY_RESOLVES_IN_FLIGHT,
    run: (title) => resolveOne(title),
    yieldPort: () => Promise.resolve(),
    report: (error, title) => console.error(`[lazy-resolver] ${String(title)}: ${error instanceof Error ? error.message : String(error)}`),
  });
  const handler = (title: string): void => { seat.mark(title); };
  wiki.addEventListener("lazyLoad", handler);
  return () => { wiki.removeEventListener?.("lazyLoad", handler); void seat.settle(); };
}
