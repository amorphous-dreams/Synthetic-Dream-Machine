/**
 * browser-bundle-closure — the image a browser vessel runs (pulama-browser K5). REDS:
 *   · a closure whose every file re-hashes to its line answers the record's own sha256 as the image;
 *   · one file whose bytes differ, or that the origin no longer serves, answers `bundle-closure-mismatch` and no image;
 *   · CONTROLS: no record answers `bundle-closure-absent`; a record that names no closure (a path outside the origin, a short
 *     digest) answers `bundle-closure-malformed`; the record reads past every cache, each file through the cache.
 */
import { describe, expect, test } from "vitest";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { BUNDLE_CLOSURE_PATH, parseBundleClosure, readServedBundle } from "../src/browser-bundle-closure.js";

const ORIGIN = "https://hearth.example";
const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
const sha256 = async (b: Uint8Array): Promise<string> => sha256HexBytesSync(b);

function originOf(files: Record<string, Uint8Array>, asked: Array<[string, RequestCache | undefined]> = []): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    asked.push([url, init?.cache]);
    const bytes = files[url.slice(ORIGIN.length)];
    return bytes ? new Response(new Uint8Array(bytes), { status: 200 }) : new Response("absent", { status: 404 });
  }) as typeof fetch;
}

const WORKER = enc("self.onmessage = () => {};"), WASM = enc("\u0000asm");
const recordOf = (files: Record<string, Uint8Array>): Uint8Array =>
  enc(JSON.stringify({ schema: "lararium-bundle-closure", files: Object.entries(files).map(([path, b]) => ({ path, sha256: sha256HexBytesSync(b) })) }));

describe("readServedBundle", () => {
  test("a closure whose every file matches answers its record's sha256 as the image", async () => {
    const record = recordOf({ "/assets/vessel.worker-x.js": WORKER, "/assets/a.wasm": WASM });
    const asked: Array<[string, RequestCache | undefined]> = [];
    const read = await readServedBundle({ origin: ORIGIN, sha256, fetchFn: originOf({ [BUNDLE_CLOSURE_PATH]: record, "/assets/vessel.worker-x.js": WORKER, "/assets/a.wasm": WASM }, asked) });
    expect(read).toEqual({ ok: true, image: sha256HexBytesSync(record), files: 2 });
    expect(asked[0]).toEqual([`${ORIGIN}${BUNDLE_CLOSURE_PATH}`, "no-store"]);
    expect(asked.slice(1).every(([, cache]) => cache === "default")).toBe(true);
  });

  test("one file whose bytes differ, or that the origin no longer serves, answers no image", async () => {
    const record = recordOf({ "/assets/vessel.worker-x.js": WORKER, "/assets/a.wasm": WASM });
    const swapped = await readServedBundle({ origin: ORIGIN, sha256, fetchFn: originOf({ [BUNDLE_CLOSURE_PATH]: record, "/assets/vessel.worker-x.js": enc("another bundle"), "/assets/a.wasm": WASM }) });
    expect(swapped).toMatchObject({ ok: false, reading: "bundle-closure-mismatch" });
    const gone = await readServedBundle({ origin: ORIGIN, sha256, fetchFn: originOf({ [BUNDLE_CLOSURE_PATH]: record, "/assets/vessel.worker-x.js": WORKER }) });
    expect(gone).toMatchObject({ ok: false, reading: "bundle-closure-mismatch" });
  });

  test("CONTROLS: no record reads absent; a record that names no closure reads malformed", async () => {
    expect(await readServedBundle({ origin: ORIGIN, sha256, fetchFn: originOf({}) })).toMatchObject({ ok: false, reading: "bundle-closure-absent" });
    const outside = enc(JSON.stringify({ schema: "lararium-bundle-closure", files: [{ path: "https://elsewhere/x.js", sha256: "a".repeat(64) }] }));
    expect(await readServedBundle({ origin: ORIGIN, sha256, fetchFn: originOf({ [BUNDLE_CLOSURE_PATH]: outside }) })).toMatchObject({ ok: false, reading: "bundle-closure-malformed" });
    expect(parseBundleClosure(enc(JSON.stringify({ schema: "lararium-bundle-closure", files: [{ path: "/a.js", sha256: "abc" }] })))).toBeNull();
    expect(parseBundleClosure(enc(JSON.stringify({ schema: "lararium-bundle-closure", files: [] })))).toBeNull();
    expect(parseBundleClosure(enc("not json"))).toBeNull();
  });
});
