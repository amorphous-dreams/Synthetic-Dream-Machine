/**
 * kept-visit — A VISIT LEAVES THE BROWSER ALL IT NEEDS TO STAND AGAIN ALONE.
 *
 * The house that serves a page invites a peer; it never becomes a condition for that peer's next waking
 * (lar:///ha.ka.ba/lares/api/pono/local-first). The seed's blobs already rest in the browser's own CAS (`browser-genesis`). This
 * module keeps the rest: the page and ceremony documents, every code file the bundle's closure names, the closure and the seed.
 *
 * ONE VISIT, ONE CACHE, WHOLE OR ABSENT. Each code file re-hashes against its closure line, the closure against the image the
 * keeper verified, and the seed against the CID this boot read; the page document names only code the closure names. The mark
 * lands last, so the broker (`public/ceremony-broker.js`), which answers from it when the house stays silent, never serves a
 * half-kept visit or a mix of two. An older visit leaves once the newer one stands marked.
 */
import { BUNDLE_CLOSURE_PATH, GENESIS_SEED_PATH, parseBundleClosure } from "@lararium/browser/bundle-closure";

/** The broker spells both names again: a classic worker script imports nothing. */
export const KEPT_VISIT_PREFIX = "lares-visit-";
export const KEPT_VISIT_MARK = "/lares-visit-whole";

const DOCUMENTS = ["/", "/ceremony.html"] as const;

async function sha256Hex(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Keep this visit. Answers how many files it holds, or why it kept none; it never throws, since a boot never waits on it. */
export async function keepVisit(visit: { readonly image: string; readonly seedCid: string }): Promise<{ readonly kept: number } | { readonly why: string }> {
  if (typeof caches === "undefined") return { why: "this browser holds no cache here" };
  try {
    const read = async (path: string, cache: RequestCache, want?: string): Promise<{ response: Response; bytes: ArrayBuffer }> => {
      const response = await fetch(path, { cache });
      if (!response.ok) throw new Error(`${path} answered ${response.status}`);
      const bytes = await response.clone().arrayBuffer();
      if (want !== undefined && await sha256Hex(bytes) !== want) throw new Error(`${path} hashes apart from the bytes this boot verified`);
      return { response, bytes };
    };
    const documents = await Promise.all(DOCUMENTS.map(async (path) => ({ path, ...await read(path, "no-store") })));
    const digests = await Promise.all(documents.map((d) => sha256Hex(d.bytes)));
    const name = `${KEPT_VISIT_PREFIX}${await sha256Hex(new TextEncoder().encode([visit.image, visit.seedCid, ...digests].join("\n")).buffer as ArrayBuffer)}`;
    const cache = await caches.open(name);
    let kept = (await cache.keys()).length;
    if (!await cache.match(KEPT_VISIT_MARK)) {
      const closureRead = await read(BUNDLE_CLOSURE_PATH, "no-store", visit.image);
      const closure = parseBundleClosure(new Uint8Array(closureRead.bytes));
      if (!closure) throw new Error(`${BUNDLE_CLOSURE_PATH} names no closure`);
      const named = new Set(closure.files.map((f) => f.path));
      for (const { path, bytes } of documents) {
        for (const [, asset] of new TextDecoder().decode(bytes).matchAll(/["'](\/assets\/[^"']+\.(?:m?js|css|wasm))["']/g)) {
          if (!named.has(asset!)) throw new Error(`${path} names ${asset}, which the closure names not`);
        }
      }
      const seed = await read(GENESIS_SEED_PATH, "no-store", visit.seedCid);
      for (const { path, response } of documents) await cache.put(path, response);
      await cache.put(BUNDLE_CLOSURE_PATH, closureRead.response);
      await cache.put(GENESIS_SEED_PATH, seed.response);
      for (const file of closure.files) await cache.put(file.path, (await read(file.path, "default", file.sha256)).response);
      await cache.put(KEPT_VISIT_MARK, new Response("whole"));
      kept = (await cache.keys()).length;
    }
    for (const other of await caches.keys()) if (other.startsWith(KEPT_VISIT_PREFIX) && other !== name) await caches.delete(other);
    return { kept };
  } catch (error) {
    return { why: error instanceof Error ? error.message : String(error) };
  }
}
