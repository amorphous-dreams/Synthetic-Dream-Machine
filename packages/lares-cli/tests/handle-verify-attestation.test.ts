/**
 * ★ A MINTED ATTESTATION MUST HAVE A DOOR THAT CHECKS IT ★
 *
 * `lares handle attest "<claim>"` mints a signed statement under the head Handle key on two platforms, and
 * before this door stood, `verifyAttestation` (@lararium/mesh handle-kel) reached NO production caller — the
 * whole tree held one occurrence of the name, its own declaration. A recogniser who received such a statement
 * held a guarantee nothing could run.
 *
 * THE SPLIT THIS FILE FENCES. `verify-attestation` runs the CHAIN-VERIFY half alone: does the chain the
 * statement claims under verify structurally, stand unburned, match the statement's prefix, seat the very head
 * the statement bound, and sign it with that head's Handle key? It consults NO board and NO network. A pass
 * proves THE HANDLE SAID IT — never that the claim holds in the world. The SURFACE-VERIFY half (does DNS agree
 * that this Handle controls example.net?) is a separate act this door refuses to imply.
 *
 * The sharp vectors, each with its CONTROL:
 *   · a well-formed CURRENT attestation passes,
 *   · one bound to a head the chain has since ROTATED PAST refuses as STALE,
 *   · one whose chain is BURNED refuses — a buried name claims nothing,
 *   · a Handle the reader never met refuses NOT-FOUND rather than guessing a chain,
 *   · every refusal rides `emit`, so an agent under `json=true` reads a verdict and never bare prose.
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its root acts carry no ward route, and the suite's person answers (seat-harness#/the-ward).
seatSuiteWard();
import { describe, test, expect, vi, afterEach, beforeEach } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
vi.mock("../src/env.js", async (orig) => ({ ...(await orig<typeof import("../src/env.js")>()), vesselDid: async () => `0x${"ab".repeat(32)}` }));
const asks: unknown[] = [];
let held: readonly unknown[] | null = null;
vi.mock("../src/verb-call.js", async (orig) => ({
  ...(await orig<typeof import("../src/verb-call.js")>()),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    asks.push([verb, args]);
    return { requestId: "t", verb, status: "done", results: { summary: { ok: true, output: { verb, nym: args["nym"], chain: held } } } };
  },
}));
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mintHandleInception,
  mintHandleRotation,
  mintHandleBurn,
  attestUnderHead,
  handleKeyDigestOf,
  type HandleKelEvent,
  type HandleAttestation,
  type HandleClaim,
} from "@lararium/mesh/handle-kel";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { sealKeySetHash } from "@lararium/mesh/wax-stamp";
import { dispatch } from "../src/bin/lares.js";

afterEach(() => vi.restoreAllMocks());

// With no card carried, the house answers the history it holds of that one person: each test lays what it answers.
beforeEach(() => { asks.length = 0; held = null; });

/** Capture what an AGENT reads: stdout alone. Prose on stderr is the human's channel and never parsed. */
function captureJson(): { lines: string[] } {
  const lines: string[] = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { lines.push(String(chunk)); return true; });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
  return { lines };
}

const parse = (lines: readonly string[]) =>
  JSON.parse(lines.join("")) as { ok: boolean; data?: Record<string, unknown>; error?: { code?: string; message?: string } };

const HANDLE_SEED_A = new Uint8Array(32).fill(51);   // the inception Handle key
const HANDLE_SEED_B = new Uint8Array(32).fill(52);   // the key a rotation seats
const OWNER_SEED    = new Uint8Array(32).fill(61);   // the owning persona's head op-key
const RECOVERY_SEED = new Uint8Array(32).fill(81);
const OWNER_PREFIX  = "persona-owner-of-the-face";
/** The worked structured edge: a DNS-control claim over a documentation domain. */
const DNS_CLAIM: HandleClaim = { surface: "dns-control", domain: "example.net" };

/** A founded 1-of-1 Handle — the degenerate personal face, its chain and its two signers. */
async function foundFace() {
  const handleKeyDid    = `0x${await ed25519VerifyingKeyFromSeed(HANDLE_SEED_A)}`;
  const recoverySetHash = sealKeySetHash([await ed25519VerifyingKeyFromSeed(RECOVERY_SEED)], 1);
  const inception       = mintHandleInception(handleKeyDid, OWNER_PREFIX, recoverySetHash, handleKeyDigestOf(`0x${await ed25519VerifyingKeyFromSeed(HANDLE_SEED_B)}`));
  return { inception, signA: ed25519SignerFromSeed(HANDLE_SEED_A) };
}

/** Write a carried card (the recogniser's chain source) and the statement to a scratch dir. */
function scratch(nym: string, chain: readonly HandleKelEvent[], statement: HandleAttestation) {
  const dir = mkdtempSync(join(tmpdir(), "lares-attest-"));
  const cardPath = join(dir, "card.json");
  writeFileSync(cardPath, JSON.stringify({ nym, chain }), "utf8");
  return { cardPath, statementArg: JSON.stringify(statement) };
}

describe("★ lares handle verify-attestation — the READER-LOCAL chain-verify door ★", () => {
  test("a well-formed CURRENT attestation HOLDS against the carried chain", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    const { cardPath, statementArg } = scratch(inception.prefix, [inception], stmt);

    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`, "json=true"]);
    expect(code, "a holding attestation exits clean").toBe(0);
    const out = parse(cap.lines);
    expect(out.ok).toBe(true);
    expect(out.data?.["verdict"]).toBe("holds");
    expect(out.data?.["claimSurface"], "the surface KIND rides the machine channel").toBe("dns-control");
    expect(out.data?.["claimSubject"], "and the foreign subject beside it").toBe("example.net");
    // THE SPLIT, ON THE MACHINE CHANNEL: an agent must not read a chain-verify as a surface-verify.
    expect(out.data?.["chainVerify"]).toBe("verified");
    expect(out.data?.["surfaceVerify"]).toBe("out-of-scope");
  });

  test("★ STALE — an attestation bound to a head the chain ROTATED PAST refuses ★", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    const rot = await mintHandleRotation({
      head: inception, freshHandleKeyDid: `0x${await ed25519VerifyingKeyFromSeed(HANDLE_SEED_B)}`,
      ownerAuthMemberPrefix: OWNER_PREFIX, ownerHeadOpKeyDid: `0x${await ed25519VerifyingKeyFromSeed(OWNER_SEED)}`,
      sign: ed25519SignerFromSeed(OWNER_SEED), nextHandleKeyDigest: `hkeynext-${"ef".repeat(32)}`,
    });
    expect(rot.ok, rot.ok ? "" : rot.reason).toBe(true);
    if (!rot.ok) return;
    const { cardPath, statementArg } = scratch(inception.prefix, [inception, rot.event], stmt);

    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`, "json=true"]);
    expect(code, "a refused verdict exits non-zero so a script branches").toBe(4);
    const out = parse(cap.lines);
    expect(out.ok).toBe(false);
    expect(out.data?.["verdict"]).toBe("refused");
    expect(String(out.error?.message), "the reason names the staleness").toMatch(/stale/i);
  });

  test("★ BURNED — an attestation under a buried name refuses ★", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    const burn = await mintHandleBurn({ head: inception, sign: signA });
    expect(burn.ok, burn.ok ? "" : burn.reason).toBe(true);
    if (!burn.ok) return;
    const { cardPath, statementArg } = scratch(inception.prefix, [inception, burn.event], stmt);

    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`, "json=true"]);
    expect(code).toBe(4);
    const out = parse(cap.lines);
    expect(out.ok).toBe(false);
    expect(String(out.error?.message)).toMatch(/burn/i);
  });

  test("CONTROL — a TAMPERED claim refuses, so the pass above rests on the signature and not on the shape", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    const bent = { ...stmt, claim: { surface: "dns-control", domain: "example.org" } as HandleClaim };
    const { cardPath, statementArg } = scratch(inception.prefix, [inception], bent);

    const cap = captureJson();
    expect(await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`, "json=true"])).toBe(4);
    expect(parse(cap.lines).ok).toBe(false);
  });

  test("an UNMET Handle refuses NOT-FOUND — the reader never guesses a chain it does not hold", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);

    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", JSON.stringify(stmt), "json=true"]);
    expect(code, "an unmet Handle is not-found, never a false verdict").toBe(3);
    const out = parse(cap.lines);
    expect(out.ok).toBe(false);
    expect(out.error?.code).toBe("not-found");
  });

  test("with no card, the history the names book holds checks the statement, and a name since ended refuses", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    held = [inception];
    const cap = captureJson();
    expect(await dispatch(["handle", "verify-attestation", JSON.stringify(stmt), "json=true"])).toBe(0);
    expect(asks).toEqual([["circle-list", { nym: inception.prefix }]]);
    expect(parse(cap.lines).data).toMatchObject({ verdict: "holds", chainSource: "names-book" });

    const burn = await mintHandleBurn({ head: inception, sign: signA });
    if (!burn.ok) throw new Error(burn.reason);
    held = [inception, burn.event];
    cap.lines.length = 0;
    expect(await dispatch(["handle", "verify-attestation", JSON.stringify(stmt), "json=true"])).toBe(4);
    expect(parse(cap.lines).data).toMatchObject({ verdict: "refused", chainSource: "names-book" });
  });

  test("a MALFORMED statement refuses as usage, through the emit choke point", async () => {
    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", "{not json", "json=true"]);
    expect(code).toBe(2);
    const out = parse(cap.lines);
    expect(out.ok).toBe(false);
    expect(out.error?.code).toBe("usage");
  });

  test("CONTROL — at a TTY the door prints prose and emits NO machine payload", async () => {
    // `emit` renders JSON under `json=true` OR off-TTY, and vitest is NEVER a TTY: without this the control
    // would pass for the wrong reason.
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    const { cardPath, statementArg } = scratch(inception.prefix, [inception], stmt);
    const wasTty = process.stdout.isTTY;
    Object.defineProperty(process.stdout, "isTTY", { value: true, configurable: true });
    try {
      const cap = captureJson();
      const code = await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`]);
      expect(code).toBe(0);
      expect(cap.lines.join(""), "a human's channel carries no machine payload").toBe("");
    } finally {
      Object.defineProperty(process.stdout, "isTTY", { value: wasTty, configurable: true });
    }
  });
});

describe("★ `lares handle attest` takes a STRUCTURED edge, and prose mints nothing ★", () => {
  // The operator's ruling (2026-09-13): a claim reads as a structured causal-island edge — a named surface,
  // a named foreign subject — never as prose. The door's spelling follows the union: `--surface` names the
  // adapter family's entry, `--subject` names the foreign name it reaches. NO BACK-COMPAT: the prose
  // positional the door once took now refuses, rather than minting an edge no adapter answers.
  // These refusals all land BEFORE any vessel work, so they need no founded vessel to run.

  test("PROSE REFUSES — the positional claim the door once took mints nothing now", async () => {
    const cap = captureJson();
    const code = await dispatch(["handle", "attest", "controls example.net", "json=true"]);
    expect(code, "a prose claim refuses as usage").toBe(2);
    const out = parse(cap.lines);
    expect(out.ok).toBe(false);
    expect(out.error?.code).toBe("usage");
    expect(String(out.error?.message), "and the refusal teaches the structured spelling").toMatch(/surface=<dns-control/);
  });

  test("an UNKNOWN surface refuses and NAMES the adapter family's entries", async () => {
    const cap = captureJson();
    const code = await dispatch(["handle", "attest", "surface=carrier-pigeon", "subject=somewhere", "json=true"]);
    expect(code).toBe(2);
    const out = parse(cap.lines);
    expect(String(out.error?.message)).toMatch(/dns-control/);
    expect(String(out.error?.message)).toMatch(/kowloon-actor/);
  });

  test("a surface with NO subject refuses — an edge with no far end reaches nothing", async () => {
    const cap = captureJson();
    expect(await dispatch(["handle", "attest", "surface=dns-control", "json=true"])).toBe(2);
    expect(parse(cap.lines).error?.code).toBe("usage");
  });

});

describe("★ the verify door refuses a statement whose claim is not a structured edge ★", () => {
  test("a PROSE claim on the wire verifies nothing — the reader fails closed on the structure", async () => {
    const { inception, signA } = await foundFace();
    const stmt = await attestUnderHead([inception], DNS_CLAIM, signA);
    // CONTROL — the same statement, structure intact, holds (proven above); here only the claim degrades.
    const prose = { ...stmt, claim: "controls example.net" as unknown as HandleClaim };
    const { cardPath, statementArg } = scratch(inception.prefix, [inception], prose);
    const cap = captureJson();
    const code = await dispatch(["handle", "verify-attestation", statementArg, `card=${cardPath}`, "json=true"]);
    expect(code, "a prose claim never reads as a verified edge").toBe(2);
    expect(parse(cap.lines).ok).toBe(false);
  });
});

