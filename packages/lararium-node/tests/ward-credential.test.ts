/**
 * ward-credential — one ward act's route lives for that act alone (seat-harness#/the-ward). No module holds a route between
 * acts or lends one to a concurrent act; a store verb names its route by a one-use ticket bound to that verb and its arguments.
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness#/the-ward
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mountedFaceOrdinal, setMountedFace } from "../src/node-vessel-identity.js";
import { EventEmitter } from "node:events";
import type { Socket } from "node:net";
import { describe, expect, test } from "vitest";
import { spendWardCard, takeWardTicket, wardBindDigest, wardCardOf, wardCredential, wardCredentialsOf } from "../src/ward-credential.js";
import { custodyFrameHandler } from "../src/custody-frames.js";
import type { CustodyHolder } from "../src/custody-holder.js";

const route = (passphrase: string) => [{ kind: "passphrase" as const, passphrase }];

describe("no route outlives its act (S2 cold read, P1-1)", () => {
  test("RED: overlapping unlock acts leave no route behind and lend none to a concurrent act; CONTROL: the unlock hands its route to the composition it stands, as an argument", async () => {
    const wc = await import("../src/ward-credential.js") as unknown as Record<string, unknown>;
    if (typeof wc["duringUnlockAct"] === "function") {
      const during = wc["duringUnlockAct"] as (w: unknown, act: () => Promise<void>) => Promise<void>;
      const read = wc["unlockActWard"] as () => unknown;
      let releaseA!: () => void, releaseB!: () => void;
      const a = during(wardCredential(route("A")), () => new Promise<void>((r) => { releaseA = r; }));
      const b = during(wardCredential(route("B")), () => new Promise<void>((r) => { releaseB = r; }));
      const borrowed = read();
      releaseA(); await a; releaseB(); await b;
      expect(borrowed, "a concurrent act borrowed a running act's route").toBeUndefined();
      expect(read(), "a route outlived both acts").toBeUndefined();
    }
    expect(wc["unlockActWard"], "no module-global route reader stands").toBeUndefined();
    expect(wc["duringUnlockAct"], "no module-global route setter stands").toBeUndefined();

    // CONTROL: the unlock frame hands its own route to the recompose it runs, and to nothing else.
    const priorRoot = process.env["LAR_ROOT"];
    const priorMount = mountedFaceOrdinal();
    const root = mkdtempSync(join(tmpdir(), "ward-unlock-control-"));
    process.env["LAR_ROOT"] = root;
    setMountedFace(undefined);
    try {
      const handed: unknown[] = [];
      let unlocked = false;
      const holder = {
        unlock: async () => { unlocked = true; return { reading: "opens", slot: "s" }; },
        unlockFaces: async () => [], unlockedFaces: () => [], isUnlocked: () => unlocked, faceStanding: async () => null,
      } as unknown as CustodyHolder;
      const handle = custodyFrameHandler({
        holder, testScratch: false, standing: () => "herm", onLog: () => {},
        recompose: async (_sovereign: boolean, ward?: unknown) => { handed.push(ward); return { standing: "hearth" }; },
      } as never);
      const answered = new Promise<void>((resolve) => {
        const sock = Object.assign(new EventEmitter(), { end: () => resolve() }) as unknown as Socket;
        handle({ op: "unlock", credentials: route("the unlock's route") }, sock);
      });
      await answered;
      expect(handed).toHaveLength(1);
      expect(wardCredentialsOf(handed[0] as never)).toEqual(route("the unlock's route"));
    } finally {
      setMountedFace(priorMount);
      if (priorRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = priorRoot;
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("a ticket names its act (S2 cold read, P2-1)", () => {
  const W = () => wardCredential(route("the hand's route"));
  const ARGS = { digest: "d".repeat(64), wiki: "daemon" };
  test("RED: a ticket spent on another verb, on other arguments, or by a racer who read its ref refuses and burns; CONTROL: its own act spends it once", async () => {
    const wc = await import("../src/ward-credential.js") as unknown as {
      parkWardTicket: (w: unknown, bind?: unknown) => string; takeWardTicket: (raw: unknown, use?: unknown) => unknown; wardBindOf?: unknown;
    };
    const park = (args = ARGS, verb = "promote-commit") => wc.parkWardTicket(W(), { verb, args });
    const tryTake = (ref: string, verb: string, args: Record<string, unknown>): unknown => {
      try { return wc.takeWardTicket(ref, { verb, args }); } catch (e) { return e; }
    };
    // Another verb.
    const a = park();
    expect(String(tryTake(a, "kapae-lower", ARGS))).toMatch(/ward-ticket-mismatch/);
    expect(tryTake(a, "promote-commit", ARGS), "a mismatch burns the ticket").toBeUndefined();
    // Other arguments.
    const b = park();
    expect(String(tryTake(b, "promote-commit", { ...ARGS, digest: "e".repeat(64) }))).toMatch(/ward-ticket-mismatch/);
    expect(tryTake(b, "promote-commit", ARGS)).toBeUndefined();
    // A racer who read the ref off the daemon document and spends it on its own act.
    const c = park();
    expect(String(tryTake(c, "promote-commit", { ...ARGS, wiki: "elsewhere" }))).toMatch(/ward-ticket-mismatch/);
    expect(tryTake(c, "promote-commit", ARGS)).toBeUndefined();
    // CONTROL: the act it names spends it, once, at the face it was parked for (the CLI parks with the face it sends).
    const d = park({ ...ARGS, face: 0 } as typeof ARGS);
    const spent = tryTake(d, "promote-commit", { ...ARGS, face: 0, handleIndex: 0, wardRef: d });
    expect(wardCredentialsOf(spent as never)).toEqual(route("the hand's route"));
    expect(tryTake(d, "promote-commit", ARGS), "a ticket spends once").toBeUndefined();
  });

  test("RED: a lock drops every parked ticket, and no more than four stand; CONTROL: a ticket parked after the lock spends", async () => {
    const wc = await import("../src/ward-credential.js") as unknown as {
      parkWardTicket: (w: unknown, bind?: unknown) => string; takeWardTicket: (raw: unknown, use?: unknown) => unknown; dropWardTickets: () => void;
    };
    const bind = { verb: "lei-kui", args: { branch: "x", head: "h" } };
    const parked = wc.parkWardTicket(W(), bind);
    wc.dropWardTickets();
    expect(wc.takeWardTicket(parked, bind)).toBeUndefined();
    const five = [1, 2, 3, 4, 5].map(() => wc.parkWardTicket(W(), bind));
    expect(wc.takeWardTicket(five[0], bind), "the oldest falls out past four").toBeUndefined();
    expect(wc.takeWardTicket(five[4], bind)).toBeDefined();
  });
});

describe("the ward's token and signer (S2 cold read, P3)", () => {
  test("RED: a passkey credential refuses at the token, and a ward signer signs once; CONTROL: a passphrase token mints, and its first signature verifies", async () => {
    expect(() => wardCredential([{ kind: "passkey", credentialId: new Uint8Array([1]), prfOutput: new Uint8Array(32) } as never])).toThrow(/ward-passkey-refused/);
    const { seatScratchCustody } = await import("./custody-seat-fixture.js");
    const { setMountedFace } = await import("../src/node-vessel-identity.js");
    const { landTestRoot } = await import("./support/test-face-root.js");
    const { wardRootSigner } = await import("../src/ward-signer.js");
    const { verifyEd25519 } = await import("@lararium/mesh/ed25519-door");
    const seat = await seatScratchCustody("ward-signer-once");
    try {
      setMountedFace(undefined);
      await seat.holder.foundFace({ ordinal: 0, slots: [{ t: 1, pins: [{ kind: "passphrase", passphrase: "signer route" }] }] });
      await landTestRoot(0, wardCredential(route("signer route")));
      const signer = await wardRootSigner(0, wardCredential(route("signer route")), "a test act");
      const bytes = new TextEncoder().encode("one act");
      expect(verifyEd25519(await signer.sign(bytes), bytes, signer.key)).toBe(true);
      await expect(signer.sign(bytes)).rejects.toThrow(/ward-signer-spent/);
    } finally { setMountedFace(undefined); await seat.drop(); }
  });
});

describe("a ticket names its face too (S2 re-read, P3)", () => {
  test("RED: a ref parked for face 0's act spends on face 1's act nowhere; CONTROL: the session's own keys at that face spend it", async () => {
    const wc = await import("../src/ward-credential.js");
    const args = { digest: "d".repeat(64) };
    const ref = wc.parkWardTicket(wardCredential(route("r")), { verb: "kapae-lower", args: { ...args, face: 0 } });
    expect(() => wc.takeWardTicket(ref, { verb: "kapae-lower", args: { ...args, face: 1, handleIndex: 1 } })).toThrow(/ward-ticket-mismatch/);
    const again = wc.parkWardTicket(wardCredential(route("r")), { verb: "kapae-lower", args: { ...args, face: 0 } });
    expect(wc.takeWardTicket(again, { verb: "kapae-lower", args: { ...args, face: 0, handleIndex: 0 } })).toBeDefined();
  });
});


test("RED: a conflicting handleIndex cannot share a face-bound digest; CONTROL: equal session keys do", async () => {
  const { wardBindDigest } = await import("../src/ward-credential.js");
  const bind = (args: Record<string, unknown>) => wardBindDigest({ verb: "kapae-lower", args });
  expect(bind({ face: 0 })).toBe(bind({ face: 0, handleIndex: 0 }));
  expect(bind({ face: 0 })).not.toBe(bind({ face: 0, handleIndex: 1 }));
});

describe("the card's keys ride the ward frame for one act", () => {
  const card = { rootSeed: "1a".repeat(32), circleSeed: "2b".repeat(32) }, bind = { verb: "edge-seat-end", args: { device: "ab" } }, act = { verb: bind.verb, argsDigest: wardBindDigest(bind) };
  const ask = async (frame: Record<string, unknown>): Promise<{ answer: string; log: string }> => {
    const log: string[] = [], handle = custodyFrameHandler({ holder: { isUnlocked: () => true, unlockedFaces: () => [] } as unknown as CustodyHolder, testScratch: false, standing: () => "hearth", onLog: (line: string) => { log.push(line); }, recompose: async () => ({ standing: "hearth" }) } as never);
    const answer = await new Promise<string>((resolve) => {
      let said = "";
      handle({ op: "ward", ...act, ...frame }, Object.assign(new EventEmitter(), { write: (t: string) => { said += t; return true; }, end: (t?: string) => resolve(said + (t ?? "")) }) as unknown as Socket);
    });
    return { answer, log: log.join("\n") };
  };
  test("the two keys park behind a ticket for the named act, open no ward, reach no answer and no log, and zero-fill once spent", async () => {
    const { answer, log } = await ask({ card }), ref = (JSON.parse(answer) as { ref?: string }).ref;
    expect(ref, answer).toBeDefined();
    for (const seed of Object.values(card)) expect(answer + log).not.toContain(seed);
    const ward = takeWardTicket(ref, bind)!, keys = wardCardOf(ward)!;
    expect(Buffer.from(keys.circleSeed).toString("hex")).toBe(card.circleSeed);
    expect(() => wardCredentialsOf(ward), "no slot door opens on a card").toThrow();
    spendWardCard(ward);
    expect([...keys.rootSeed, ...keys.circleSeed].every((byte) => byte === 0)).toBe(true);
    expect(wardCardOf(ward)).toBeNull();
  });
  test("RED the card stands behind each act its face's public name takes, bound to that act alone", async () => {
    for (const verb of ["handle-publish", "handle-take-down", "handle-put-back", "handle-rotate", "handle-burn", "handle-attest"]) {
      const named = { verb, args: { handleIndex: 0 } }, ref = (JSON.parse((await ask({ card, verb, argsDigest: wardBindDigest(named) })).answer) as { ref?: string }).ref;
      expect(wardCardOf(takeWardTicket(ref, named)!), verb).not.toBeNull();
    }
  });
  test("a card beside a typed route, a word of the card, or half its keys parks nothing, and the card serves no other act", async () => {
    for (const frame of [{ card, credentials: route("x") }, { card: { ...card, code: "x" } }, { card: { rootSeed: card.rootSeed } }, { card, verb: "cabal-vouch" }, {}]) {
      const { answer } = await ask(frame);
      expect(JSON.parse(answer), JSON.stringify(frame)).toMatchObject({ status: "error", refusal: { reason: "bad-custody-frame" } });
    }
  });
});
