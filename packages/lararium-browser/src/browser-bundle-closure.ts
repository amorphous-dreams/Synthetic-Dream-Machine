/**
 * browser-bundle-closure — THE IMAGE A BROWSER VESSEL RUNS: the digest of the code bundle the surface served (pulama-browser K5).
 *
 * A browser has no container image. Its vessel's code closure rides the bundle the origin served: the build writes one closure
 * record (`bundle-closure.json`) naming every code file it emitted with its sha256, and the record's own sha256 names the image.
 * The keeper worker reads the record, fetches every file it names and re-hashes each against its line on its own thread (the
 * page's thread loads no vessel byte); only a closure whose every byte matches answers an image. The page builds its vessel
 * worker only after the keeper's word, from the same origin URLs, which the immutable cache answers with the bytes the keeper
 * just verified; the keeper serves keys only to an admitted image.
 *
 * WHY THE SAME URL AND NOT A `blob:` WORKER. A worker spawned from a `blob:` URL resolves no relative import, no
 * `new URL(…, import.meta.url)` worker or wasm, so spawning from verified bytes would mean rewriting the whole closure's import
 * graph into blob URLs at every boot. And it would buy nothing against a hostile origin: the worker that would rewrite and spawn comes
 * from that same origin, so a hostile origin serves a keeper that reports any digest it likes (the open edge of
 * `held-leaves/gems/design/two-stacks.tid`). What admission CAN hold, it holds here: a bundle the person never admitted (a new
 * deploy, a partly stale cache, a tampered file) reads another digest or no digest, and the keeper keeps its keys.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */

/** The served path of the build's closure record. */
export const BUNDLE_CLOSURE_PATH = "/bundle-closure.json";

/** One file the build emitted, by its served path and sha256. */
export interface BundleClosureFile { readonly path: string; readonly sha256: string }
/** The closure record the build writes beside its assets. */
export interface BundleClosure { readonly schema: "lararium-bundle-closure"; readonly files: readonly BundleClosureFile[] }

/** The image the page verified, or the reading of why it holds none. */
export type ServedBundle =
  | { readonly ok: true; readonly image: string; readonly files: number }
  | { readonly ok: false; readonly reading: "bundle-closure-absent" | "bundle-closure-malformed" | "bundle-closure-mismatch"; readonly why: string };

export interface ServedBundlePorts {
  readonly origin: string;
  readonly fetchFn?: typeof fetch;
  /** sha256 of bytes, as lowercase hex; the page's own SubtleCrypto where absent. */
  readonly sha256?: (bytes: Uint8Array) => Promise<string>;
}

const HEX64 = /^[0-9a-f]{64}$/;

async function subtleSha256(bytes: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  return [...digest].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Parse a closure record's bytes, or null where they name no closure (every path served-absolute, every digest 64 hex). */
export function parseBundleClosure(bytes: Uint8Array): BundleClosure | null {
  let v: unknown;
  try { v = JSON.parse(new TextDecoder().decode(bytes)); } catch { return null; }
  const r = v as { schema?: unknown; files?: unknown } | null;
  if (!r || r.schema !== "lararium-bundle-closure" || !Array.isArray(r.files) || r.files.length === 0) return null;
  for (const f of r.files as Array<{ path?: unknown; sha256?: unknown } | null>) {
    if (!f || typeof f.path !== "string" || !f.path.startsWith("/") || f.path.includes("..") || typeof f.sha256 !== "string" || !HEX64.test(f.sha256)) return null;
  }
  return r as BundleClosure;
}

/**
 * Read the bundle this origin served: the closure record, then every file it names, each re-hashed. Answers the record's sha256
 * as the image where every byte matches; a missing record, a malformed one, or one file whose bytes differ answers its reading.
 * The files read one at a time: the closure walks a count, never a clock.
 */
export async function readServedBundle(ports: ServedBundlePorts): Promise<ServedBundle> {
  const doFetch = ports.fetchFn ?? globalThis.fetch.bind(globalThis);
  const sha = ports.sha256 ?? subtleSha256;
  const bytesAt = async (path: string, cache: RequestCache): Promise<Uint8Array | null> => {
    const res = await doFetch(`${ports.origin}${path}`, { cache }).catch(() => null);
    return res?.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  };
  const record = await bytesAt(BUNDLE_CLOSURE_PATH, "no-store");
  if (!record) return { ok: false, reading: "bundle-closure-absent", why: `this origin serves no ${BUNDLE_CLOSURE_PATH}` };
  const closure = parseBundleClosure(record);
  if (!closure) return { ok: false, reading: "bundle-closure-malformed", why: `${BUNDLE_CLOSURE_PATH} names no closure` };
  for (const file of closure.files) {
    const bytes = await bytesAt(file.path, "default");
    if (!bytes) return { ok: false, reading: "bundle-closure-mismatch", why: `${file.path} answers no bytes` };
    const got = await sha(bytes);
    if (got !== file.sha256) return { ok: false, reading: "bundle-closure-mismatch", why: `${file.path} hashes ${got.slice(0, 12)}…, the closure names ${file.sha256.slice(0, 12)}…` };
  }
  return { ok: true, image: await sha(record), files: closure.files.length };
}
