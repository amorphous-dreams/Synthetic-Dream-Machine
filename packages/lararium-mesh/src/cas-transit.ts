/**
 * cas-transit — the REMOTE leg of `cad` resolution: a member FETCHES a sealed ciphertext body it does not hold
 * locally, across the mesh, and VERIFIES it secret-free before it ever returns.
 *
 * THE SHAPE (modeled, not libp2p). A minimal Bitswap-style exchange over our OWN member↔relay transport — the
 * five messages, no dependency pulled: `want-have` / `have` / `dont-have` (discovery) and `want-block` / `block`
 * (fetch). A member broadcasts `want-have(cid)` to its session peers + the bag-tracker relay; holders answer
 * `have`, the rest `dont-have`; the member then `want-block`s a holder and receives the ciphertext `block`.
 *
 * DHT-FREE DISCOVERY (canon: hint → peers → bag-tracker). Discovery rides the EXISTING member↔relay connections
 * plus the relay's bag-tracker index (`cid → holders`) — NEVER a global DHT. Stock Bitswap falls to a DHT when no
 * session peer answers; HERE the bag-tracker IS that fallback authority, so the path stays inside the Nexus causal
 * island. A DHT, if ever added, sits BEHIND an `oracle`-plane rendezvous (its own causal-island boundary) — never this
 * path.
 *
 * SECRET-FREE VERIFY (verify-cap ⊥ read-cap). The relay serving the block AND the fetcher receiving it BOTH run
 * `verifyCiphertextCid(bytes, cid)` — `BLAKE3(bytes) == cid`, holding NO key and NO secret. That check proves the
 * bytes match the address the fetcher asked for, and nothing about whether that address belongs in a bag: a reader
 * opens the sealed value afterward (`openPrivateBody`) under its bag's content key, an authorized address and the
 * digest its pointer names, and the sealed value's own commitment and segment tags refuse a swapped, cut or
 * re-ordered body. The transit layer carries ciphertext and reads nothing.
 *
 * FAIL-CLOSED: bytes failing `BLAKE3(bytes) == cid` are REJECTED — never cached, never returned (a corrupt/hostile
 * relay cannot poison the local CAS). `dont-have` from every peer + the tracker resolves to `null` (an explicit
 * miss) — never a partial or unverified body. The relay holds only ciphertext + cid, so it cannot leak plaintext.
 *
 * DEFERRED (follow-on): the bao/BLAKE3 outboard tree for INCREMENTAL / range verification (Iroh's model — verify a
 * sub-range without the whole blob). Whole-blob `verifyCiphertextCid` is correct and sufficient today; bao is the
 * streaming upgrade, wire-compatible, and lands when large-body range-fetch needs it.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/content-resolution#/cad-storage
 */

import { verifyCiphertextCid, CIPHERTEXT_CID_ALGO } from "./ciphertext-cas.js";
import { parseDigest } from "./agile-digest.js";
import { sha256HexBytesSync } from "./crypto.js";

/** The two classes a cid names: a SEALED body (`blake3:` — ciphertext under the seal registry) or a CLEARTEXT
 *  `cid/` blob (bare hex / `sha256:`). The gate on the serve side and the verify on the fetch side both read this. */
export type CidDigestClass = "sealed" | "cleartext";

/** A bare 64-char hex cleartext cid — the `cid/` blob address the library store mints (`sha256` of the bytes,
 *  a CID grammar of its own, not an agile digest field). It is read here explicitly, never through `parseDigest`,
 *  which refuses a bare value. */
const BARE_CID_HEX = /^[0-9a-fA-F]{64}$/;

/** Read a cid's class off its own tag. A malformed cid reads CLEARTEXT-shaped and fails every verify downstream. */
export function cidDigestClass(cid: string): CidDigestClass {
  if (BARE_CID_HEX.test(cid)) return "cleartext";
  try { return parseDigest(cid).algo === CIPHERTEXT_CID_ALGO ? "sealed" : "cleartext"; } catch { return "cleartext"; }
}

/**
 * THE CLASS-AWARE VERIFY. A `blake3:` cid verifies as ciphertext (BLAKE3); a `sha256:` cid, or a bare `cid/` blob
 * address, as a cleartext blob (sha256 of the bytes). Bytes that do not recompute to the cid are rejected, and so is any other algorithm tag.
 */
export function verifyCidBytes(bytes: Uint8Array, cid: string): boolean {
  const bare = BARE_CID_HEX.test(cid);
  let parsed: { algo: string; hex: string };
  if (bare) {
    parsed = { algo: "sha256", hex: cid.toLowerCase() };
  } else {
    try { parsed = parseDigest(cid); } catch { return false; }
  }
  if (!bare && parsed.algo === CIPHERTEXT_CID_ALGO) return verifyCiphertextCid(bytes, cid);
  // An algorithm tag this verify does not implement REFUSES: bytes named under an unknown tag were never checked under
  // it, and their SHA-256 digest proves nothing about that name.
  if (parsed.algo !== "sha256") return false;
  return sha256HexBytesSync(bytes).toLowerCase() === parsed.hex.toLowerCase();
}

/** A holder handle — an opaque peer id the transport routes a `want-block` to (a session peer or the relay). */
export type CasHolder = string;

/** The five wire messages, modeled as a discriminated union — the shape, carried over our own transport. */
export type CasTransitMessage =
  | { readonly type: "want-have";  readonly cid: string }                         // discovery ask
  | { readonly type: "have";       readonly cid: string }                         // "I hold it"
  | { readonly type: "dont-have";  readonly cid: string }                         // "I do not"
  | { readonly type: "want-block"; readonly cid: string }                         // fetch ask
  | { readonly type: "block";      readonly cid: string; readonly bytes: Uint8Array };  // the ciphertext

/** Build a `have` (a holder's affirmative). */
export const have      = (cid: string): CasTransitMessage => ({ type: "have",       cid });
/** Build a `block` (the ciphertext answer). */
export const block     = (cid: string, bytes: Uint8Array): CasTransitMessage => ({ type: "block", cid, bytes });

/**
 * The member's view of the transport — DHT-free by construction. `discover` broadcasts `want-have(cid)` to the
 * session peers + the bag-tracker relay and answers the holders that said `have`: all at once (an array, empty =
 * nobody answered), or one by one as each answers (an async iterable), so a holder that answers early gets asked
 * before a silent one finishes discovery. `fetchBlock` `want-block`s ONE holder and resolves its ciphertext bytes, or
 * `null` on a `dont-have` / a failed transfer. Each call takes the asker's signal: an aborted signal means the asker
 * left (it won elsewhere, or the person withdrew), and the transport frees what it holds for that ask. NEITHER call
 * carries any secret — the transport moves ciphertext + cids only.
 */
export interface CasTransitTransport {
  /** DHT-free discovery: want-have → the holders that answered HAVE (session peers ∪ bag-tracker). */
  discover(cid: string, signal?: AbortSignal): Promise<readonly CasHolder[]> | AsyncIterable<CasHolder>;
  /** want-block ONE holder → its ciphertext bytes, or `null` (dont-have / failed transfer). */
  fetchBlock(cid: string, holder: CasHolder, signal?: AbortSignal): Promise<Uint8Array | null>;
}

/** How one holder leg ended: its bytes verified, it answered none, its bytes failed the verify, it threw, or the
 *  fetch left it unanswered because another leg won (or the asker withdrew). */
export type CasLegOutcome = "verified" | "dont-have" | "mismatch" | "fault" | "cancelled";

/** One holder leg's account. */
export interface CasLegAccount {
  readonly holder: CasHolder;
  readonly outcome: CasLegOutcome;
}

/** How a transit fetch runs: the asker's signal, and the most holder legs that fly at once. */
export interface CasFetchOptions {
  /** the asker's withdrawal: an abort cancels every leg and rejects the fetch with the signal's reason */
  readonly signal?: AbortSignal;
  /** the most holder legs in flight at once (at least 1) */
  readonly legs?: number;
  /** hears each leg's account as it ends — losing legs read `cancelled` at the moment the winner lands */
  readonly onLeg?: (account: CasLegAccount) => void;
}

/** Four holders asked at once: one silent holder costs a quarter of the flight, never the read. */
export const CAS_TRANSIT_LEGS = 4;

/** Read `discover`'s answer one holder at a time, whichever shape the transport answers in. */
async function* holdersOf(answer: Promise<readonly CasHolder[]> | AsyncIterable<CasHolder>): AsyncGenerator<CasHolder> {
  if (Symbol.asyncIterator in answer) { yield* answer; return; }
  yield* await answer;
}

/**
 * FETCH a sealed body over the mesh, verifying secret-free BEFORE returning. Holders arrive from discovery (DHT-free)
 * and up to `legs` of them get asked at once; the FIRST body that recomputes to the cid wins, every other leg gets its
 * signal aborted and reads `cancelled` in the account. A leg that answers nothing, throws, or answers bytes that fail
 * the verify frees its slot for the next holder — so one holder that never answers holds only its own slot, and a
 * later honest holder still lands the read. The FETCHER re-verifies every candidate (`verifyCidBytes`) — a relay's
 * own serve-side check is never trusted blindly. Answers `null` only once discovery has ended and every holder leg
 * has ended without a verified body (an explicit miss); while a silent leg still flies and no other holder stays to
 * ask, the fetch stays pending until that leg ends or the asker withdraws — silence never reads as a miss.
 */
export function fetchCidOverTransit(
  cid: string,
  transport: CasTransitTransport,
  opts: CasFetchOptions = {},
): Promise<Uint8Array | null> {
  const width = Math.max(1, Math.floor(opts.legs ?? CAS_TRANSIT_LEGS));
  const outer = opts.signal;
  if (outer?.aborted) return Promise.reject(outer.reason);
  return new Promise<Uint8Array | null>((resolve, reject) => {
    const discovery = new AbortController();
    const flying = new Map<CasHolder, AbortController>();
    const queue: CasHolder[] = [];
    const tried = new Set<CasHolder>();
    let discovered = false;
    let done = false;
    const account = (holder: CasHolder, outcome: CasLegOutcome): void => { opts.onLeg?.({ holder, outcome }); };
    const finish = (): void => {
      done = true;
      outer?.removeEventListener("abort", withdraw);
      discovery.abort();
      for (const [holder, leg] of flying) { leg.abort(); account(holder, "cancelled"); }
      flying.clear();
    };
    function withdraw(): void {
      if (done) return;
      finish();
      reject(outer!.reason);
    }
    outer?.addEventListener("abort", withdraw, { once: true });
    const settleIfSpent = (): void => {
      if (done || !discovered || queue.length > 0 || flying.size > 0) return;
      finish();
      resolve(null);                                       // dont-have everywhere → explicit fail-closed miss
    };
    const pump = (): void => {
      while (!done && flying.size < width && queue.length > 0) {
        const holder = queue.shift()!;
        const leg = new AbortController();
        flying.set(holder, leg);
        void (async () => {
          let outcome: CasLegOutcome;
          let bytes: Uint8Array | null = null;
          try {
            bytes = await transport.fetchBlock(cid, holder, leg.signal);
            // bytes present but not recomputing to the cid → tampered/corrupt → REJECT, never cache
            outcome = bytes === null ? "dont-have" : verifyCidBytes(bytes, cid) ? "verified" : "mismatch";
          } catch { outcome = "fault"; }
          if (done || flying.get(holder) !== leg) return; // a leg the fetch already cancelled ends unheard
          flying.delete(holder);
          account(holder, outcome);
          if (outcome === "verified") { finish(); resolve(bytes); return; }
          pump();
          settleIfSpent();
        })();
      }
    };
    void (async () => {
      try {
        for await (const holder of holdersOf(transport.discover(cid, discovery.signal))) {
          if (done) return;
          if (tried.has(holder)) continue;
          tried.add(holder);
          queue.push(holder);
          pump();
        }
      } catch { /* a discovery fault ends discovery; holders already found still get asked */ }
      if (done) return;
      discovered = true;
      settleIfSpent();
    })();
  });
}

/** A local CAS read: the bytes for a cid held on THIS island, or `null` on a local miss (the existing shore). */
export type LocalCasRead = (cid: string) => Uint8Array | null | Promise<Uint8Array | null>;
/** A local CAS write-through: cache a REMOTELY-fetched, ALREADY-VERIFIED body so the next read is local. */
export type LocalCasCache = (cid: string, bytes: Uint8Array) => void | Promise<void>;

/**
 * Compose the LOCAL-first `resolveByCid` with the REMOTE transit leg: try local, and take a local hit only where its
 * bytes still match the address (`verifyCidBytes`); on a miss, fetch over transit
 * (DHT-free discovery + secret-free verify); cache the verified body write-through; return it. A remote body that
 * fails verify never reaches `cache` (only `fetchCidOverTransit`'s verified return path feeds it), so the local
 * CAS holds ONLY self-proving bytes. Still a miss everywhere → `null` (the caller faults, never reads a wrong body).
 * The asker's signal withdraws the remote leg: the read rejects with the signal's reason and caches nothing.
 */
export function makeCidResolver(
  local: LocalCasRead,
  transit: CasTransitTransport,
  cache: LocalCasCache,
  opts: Omit<CasFetchOptions, "signal"> = {},
): (cid: string, signal?: AbortSignal) => Promise<Uint8Array | null> {
  return async (cid: string, signal?: AbortSignal): Promise<Uint8Array | null> => {
    const localBytes = await local(cid);
    // A local hit returns only where its bytes still recompute to the address. Bytes altered at rest read as a
    // miss, so the transit leg answers and a holder never opens what its own disk changed.
    if (localBytes !== null && verifyCidBytes(localBytes, cid)) return localBytes;   // a sound local hit — no transit
    const remote = await fetchCidOverTransit(cid, transit, { ...opts, ...(signal ? { signal } : {}) });
    if (remote === null) return null;                      // fail-closed miss
    await cache(cid, remote);                              // write-through the VERIFIED body (fetch already re-verified)
    return remote;
  };
}
