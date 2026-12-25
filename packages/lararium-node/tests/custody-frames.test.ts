/**
 * The custody door on the verb socket: `unlock`, `lock` and `custody` frames, handled ahead of every verb.
 *
 *   F1  a frame of any other shape passes the door untouched (the verb seat's).       control: a custody frame stays
 *   F2  an unlock that opens recomposes sovereign ONCE; one that opens nothing recomposes nothing.
 *   F3  a lock on an unlocked holder drops the key and recomposes at the floor; on a locked one it does neither.
 *   F4  two unlocks sent together stand ONE sovereign composition.
 *   F5  nothing the door logs or answers carries the credential.
 *   F6  a recomposition that throws answers its own caller by name and leaves the door serving the next frame.
 *   F7  an unlock frame with no usable credential refuses before the holder hears of it.
 *   F8  an unlock whose composition lands at the floor drops the key again: held and standing never disagree.
 *   F9  the door holds a short line: past it a frame refuses at once, and an act whose caller left never runs.
 *
 * The `act` frame: one act of the sealed-act table, run against the key a person already opened.
 *   A1  an act at an unlocked holder runs with NO credential: the holder hears no second unlock.   control: the unlock it rode on
 *   A2  an act at a locked holder refuses `custody-locked` and never runs.                           control: unlocked, it runs
 *   A3  an act the table does not name refuses `unknown-act` by name, and the caller's text reaches no log.
 *   A4  a frame that carries any key beside `op`, `act` and `args` (a credential, say) refuses whole, and nothing runs.
 *   A5  arguments outside an act's own shape refuse `bad-args` before any record opens.
 *   A6  the door logs an act's name and how it ended, and never an argument, an answer or a refusal's words.
 *   A7  an act's fault answers its caller by name (a record that reads torn carries its home, file and reading) and the
 *       door serves the next frame.
 *   A8  an act waits its turn behind an unlock in flight, and a lock that follows waits behind the act.
 *
 * The `backup` frame: one face's bundle body, cut once the frame's own route proves.
 *   B1  a backup at an unlocked holder proves the vessel's route FIRST, then cuts, and answers the body sealed.
 *   B2  a locked vessel refuses `custody-locked`: no proof runs and nothing gets cut.
 *   B3  a route that opens no slot refuses `no-slot-opens` with the attempts left, and nothing gets cut; spent
 *       attempts refuse `attempts-spent` carrying `attemptsLeft: 0` and the spent words.                                     control: the right route cuts
 *   B4  a frame that misses its shape, or carries any key beside its four, refuses whole before the holder hears.
 *   B5  a cut that refuses answers its own name; a custody fault answers the record it met.
 *   B6  the door logs how the cut ended and never the route, the bundle key or the sealed body.
 *   B7  a door with no cut wired refuses `backup-unavailable`.
 *
 * The `face-route` frame: the human route the next new face binds, parked for one founding.
 *   R1  a passphrase route parks, and the next face founding takes it once; a second founding finds none.   control: nothing parked refuses by name
 *   R2  a frame missing its shape, carrying a stray key, or carrying a paper pin refuses whole and parks nothing.
 *   R3  the door logs that a route parked and never the route.
 */
import { EventEmitter } from "node:events";
import type { Socket } from "node:net";
import { beforeEach, describe, expect, test } from "vitest";
import { custodyFrameHandler, CUSTODY_LINE } from "../src/custody-frames.js";
import { CustodyRecordUnavailable, UNLOCK_ATTEMPTS_PER_BOOT as BOUND, type CustodyHolder, type HolderProof, type HolderUnlock } from "../src/custody-holder.js";
import { BackupRefused, type FaceBundleCut } from "../src/face-bundle-cut.js";
import { runSealedAct } from "../src/sealed-acts.js";
import { mountedFaceOrdinal, setMountedFace } from "../src/node-vessel-identity.js";
import { listFaceCustodyIds } from "../src/identity-anchors.js";
import { faceRouteBindDigest, FaceRouteAbsent, FaceRouteRefused, gatherFaceRoute, seatFaceRoute, withFaceRoute } from "../src/face-route.js";

import type { Credential } from "@lararium/mesh/keyslot-door";

const RIGHT = "frames-test-passphrase-right";

function fakeSock(): { sock: Socket; answer: Promise<Record<string, unknown>> } {
  let settle!: (a: Record<string, unknown>) => void;
  const answer = new Promise<Record<string, unknown>>((r) => { settle = r; });
  const sock = Object.assign(new EventEmitter(), { end: (line: string) => settle(JSON.parse(line) as Record<string, unknown>) }) as unknown as Socket;
  return { sock, answer };
}

function harness(opts: {
  recomposeThrows?: boolean; recomposeRefuses?: boolean; slowMs?: number; runAct?: (act: string, args: unknown) => Promise<Record<string, unknown>>;
  backup?: (face: number, bundleKey: Uint8Array) => Promise<FaceBundleCut>;
} = {}) {
  let unlocked = false;
  let spent = 0;
  const heard: unknown[] = [];
  const proved: unknown[] = [];
  const holder = {
    unlock: async (creds: readonly Credential[]): Promise<HolderUnlock> => {
      heard.push(creds);
      if (unlocked) return { reading: "already-unlocked" };
      if (spent >= BOUND) return { reading: "attempts-spent" };
      const ok = creds.some((c) => c.kind === "passphrase" && c.passphrase === RIGHT);
      if (!ok) { spent += 1; return { reading: "no-slot-opens", attemptsLeft: BOUND - spent }; }
      unlocked = true;
      return { reading: "opens", slot: "slot-1", opener: [0] };
    },
    proves: async (creds: readonly Credential[]): Promise<HolderProof> => {
      proved.push(creds);
      if (!unlocked) return { reading: "locked" };
      if (spent >= BOUND) return { reading: "attempts-spent" };
      if (creds.some((c) => c.kind === "passphrase" && c.passphrase === RIGHT)) return { reading: "proves", opener: [0] };
      spent += 1;
      return { reading: "no-slot-opens", attemptsLeft: BOUND - spent };
    },
    lock: async () => { unlocked = false; },
    unlockFace: async (_face: unknown) => ({ reading: "opens", custodyId: "00".repeat(16), ordinal: 0, slot: "face-slot" }),
    unlockFaces: async () => [],
    unlockedFaces: () => [],
    faceStanding: async () => null,
    isUnlocked: () => unlocked,
    attemptsLeft: () => BOUND - spent,
    openedSlot: () => (unlocked ? "slot-1" : null),
    readRecord: async () => ({ reading: "locked" }),
    writeRecord: async () => {},
    openColdRecord: async () => { throw new Error("unused"); },
    derive: () => new Uint8Array(),
  } as unknown as CustodyHolder;
  const recomposed: boolean[] = [];
  const logs: string[] = [];
  const handle = custodyFrameHandler({
    holder, testScratch: false,
    standing: () => "herm",
    recompose: async (sovereign) => {
      recomposed.push(sovereign);
      await new Promise((r) => setTimeout(r, opts.slowMs ?? 15));
      if (opts.recomposeThrows) throw new Error("the composition fell over");
      if (opts.recomposeRefuses && sovereign) return { standing: "herm", refused: "a face it cannot prove" };
      return { standing: sovereign ? "hearth" : "herm" };
    },
    onLog: (line) => logs.push(line),
    ...(opts.runAct ? { runAct: opts.runAct } : {}),
    ...(opts.backup ? { backup: opts.backup } : {}),
  });
  const send = (frame: unknown, gone = false): { consumed: boolean; answer: Promise<Record<string, unknown>> } => {
    const { sock, answer } = fakeSock();
    if (gone) (sock as unknown as { destroyed: boolean }).destroyed = true;
    return { consumed: handle(frame, sock), answer };
  };
  return { send, recomposed, logs, heard, proved, holder };
}

const unlockFrame = (passphrase: string) => ({ op: "unlock", credentials: [{ kind: "passphrase", passphrase }] });

describe("the custody door", () => {
  test("F1 — a verb, a receipt query and a cancel pass the door; a custody frame stays", () => {
    const h = harness();
    expect(h.send({ verb: "tiddler-get", requestedBy: "did:key:x" }).consumed).toBe(false);
    expect(h.send({ op: "receipt", requestId: "r" }).consumed).toBe(false);
    expect(h.send({ op: "cancel", requestId: "r" }).consumed).toBe(false);
    expect(h.send(null).consumed).toBe(false);
    expect(h.send({ op: "custody" }).consumed).toBe(true);
  });

  test("F2 — an opening unlock recomposes sovereign once; a miss recomposes nothing", async () => {
    const h = harness();
    const miss = await h.send(unlockFrame("wrong")).answer;
    expect(miss).toMatchObject({ op: "unlock", reading: "no-slot-opens", attemptsLeft: BOUND - 1, standing: "herm" });
    expect(String(miss["warning"])).toContain(`${BOUND - 1} of ${BOUND} tries remain`);
    expect(h.recomposed).toEqual([]);
    const hit = await h.send(unlockFrame(RIGHT)).answer;
    expect(hit).toMatchObject({ op: "unlock", reading: "opens", slot: "slot-1", standing: "hearth", held: true });
    expect(h.recomposed).toEqual([true]);
  });

  test("F2b — every miss carries the tries left and the climbing words; the spent reading carries 0 (five tries, the alarm from the third)", async () => {
    const h = harness();
    const answers: Array<Record<string, unknown>> = [];
    for (let i = 1; i <= BOUND + 1; i++) answers.push(await h.send(unlockFrame(`wrong-${i}`)).answer);
    expect(answers.map((a) => a["reading"])).toEqual([...Array(BOUND).fill("no-slot-opens"), "attempts-spent"]);
    expect(answers.map((a) => a["attemptsLeft"])).toEqual([4, 3, 2, 1, 0, 0]);
    expect(answers.slice(0, 2).every((a) => !/CAREFUL|LAST TRY|SPENT/.test(String(a["warning"])))).toBe(true);
    expect(String(answers[2]!["warning"])).toMatch(/^CAREFUL/);
    expect(String(answers[3]!["warning"])).toMatch(/^LAST TRY/);
    expect(String(answers[4]!["warning"])).toMatch(/^SPENT/);
    expect(String(answers[5]!["warning"])).toMatch(/^SPENT/);
  });

  test("F3 — lock drops the key and recomposes at the floor; a second lock does neither", async () => {
    const h = harness();
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send({ op: "lock" }).answer).toMatchObject({ op: "lock", locked: true, was: "unlocked", standing: "herm" });
    expect(h.holder.isUnlocked()).toBe(false);
    expect(h.recomposed).toEqual([true, false]);
    expect(await h.send({ op: "lock" }).answer).toMatchObject({ locked: true, was: "locked" });
    expect(h.recomposed).toEqual([true, false]);
    expect(await h.send({ op: "custody" }).answer).toMatchObject({ op: "custody", unlocked: false, slot: null, attemptsLeft: BOUND, standing: "herm" });
  });

  test("F4 — two unlocks sent together stand one sovereign composition", async () => {
    const h = harness();
    const [a, b] = [h.send(unlockFrame(RIGHT)), h.send(unlockFrame(RIGHT))];
    const answers = [await a.answer, await b.answer].map((x) => x["reading"]);
    expect(answers.sort()).toEqual(["already-unlocked", "opens"]);
    expect(h.recomposed).toEqual([true]);
  });

  test("F5 — no log line and no answer carries the credential", async () => {
    const h = harness();
    const answers = [await h.send(unlockFrame("a-wrong-secret-guess")).answer, await h.send(unlockFrame(RIGHT)).answer];
    const spoken = JSON.stringify(answers) + h.logs.join("\n");
    expect(spoken).not.toContain(RIGHT);
    expect(spoken).not.toContain("a-wrong-secret-guess");
    expect(h.logs.join("\n")).toContain("slot slot-1");          // CONTROL: the door did log, and logged the slot
  });

  test("F6 — a recomposition that throws names itself to its caller; the door serves the next frame", async () => {
    const h = harness({ recomposeThrows: true });
    expect(await h.send(unlockFrame(RIGHT)).answer).toMatchObject({ status: "error", refusal: { reason: "custody-act-failed" }, errorMessage: "the composition fell over" });
    expect(await h.send({ op: "custody" }).answer).toMatchObject({ op: "custody", unlocked: true });
  });

  test("F7 — an unlock with no usable credential refuses before the holder hears of it", async () => {
    const h = harness();
    for (const bad of [{ op: "unlock" }, { op: "unlock", credentials: [] }, { op: "unlock", credentials: [{ kind: "passphrase" }] }, { op: "unlock", credentials: "x" }]) {
      expect(await h.send(bad).answer).toMatchObject({ status: "error", refusal: { reason: "bad-custody-frame" } });
    }
    expect(h.heard).toEqual([]);
    expect(h.recomposed).toEqual([]);
  });

  test("F8 — an unlock whose composition lands at the floor drops the key again", async () => {
    const h = harness({ recomposeRefuses: true });
    const a = await h.send(unlockFrame(RIGHT)).answer;
    expect(a).toMatchObject({ op: "unlock", reading: "opens", standing: "herm", refused: "a face it cannot prove", held: false });
    expect(h.holder.isUnlocked(), "no key rests over a floor").toBe(false);
    // CONTROL: a composition that stands keeps the key.
    const ok = harness();
    expect(await ok.send(unlockFrame(RIGHT)).answer).toMatchObject({ held: true, standing: "hearth" });
    expect(ok.holder.isUnlocked()).toBe(true);
  });

  test("F9 — past the door's line a frame refuses at once; an act whose caller left never runs", async () => {
    const h = harness({ slowMs: 40 });
    const first = h.send(unlockFrame(RIGHT));                       // holds the chain while it recomposes
    await new Promise((r) => setTimeout(r, 5));                     // its turn began: it no longer waits in line
    const gone = h.send({ op: "lock" }, true);                      // its caller left before its turn
    const waiting = Array.from({ length: CUSTODY_LINE - 1 }, () => h.send({ op: "lock", face: 99 }));
    const over = await h.send({ op: "lock", face: 99 }).answer;            // one past the line
    expect(over).toMatchObject({ status: "error", refusal: { reason: "custody-door-busy" } });
    await first.answer;
    for (const w of waiting) expect(await w.answer, "a waiting frame ran its turn and answered").toMatchObject({ op: "lock", locked: true, was: "locked", face: 99 });
    void gone;
    expect(h.recomposed, "the departed caller's lock never ran").toEqual([true]);
    expect(h.holder.isUnlocked()).toBe(true);
  });
});

describe("the custody door's act frame", () => {
  /** A door whose acts get counted and answered by a stand-in: the frame's own law, apart from any record. */
  function acting(run?: (act: string, args: unknown) => Promise<Record<string, unknown>>) {
    const ran: Array<{ act: string; args: unknown }> = [];
    const h = harness({ runAct: async (act, args) => { ran.push({ act, args }); return run ? run(act, args) : { held: "ANSWER-CANARY" }; } });
    return { ...h, ran };
  }

  test("A1 — an act at an unlocked holder runs with no credential: the holder hears no second unlock", async () => {
    const h = acting();
    await h.send(unlockFrame(RIGHT)).answer;
    expect(h.heard.length).toBe(1);                                    // CONTROL: the one unlock a person performed
    expect(await h.send({ op: "act", act: "persona.roots", args: {} }).answer).toEqual({ op: "act", act: "persona.roots", result: { held: "ANSWER-CANARY" } });
    expect(await h.send({ op: "act", act: "persona.roots" }).answer).toMatchObject({ op: "act", result: { held: "ANSWER-CANARY" } });
    expect(h.heard.length, "an act never asks the holder to open").toBe(1);
    expect(h.recomposed).toEqual([true]);                              // and never recomposes
    expect(h.ran.length).toBe(2);
  });

  test("A2 — an act at a locked holder refuses custody-locked and never runs", async () => {
    const h = acting();
    const a = await h.send({ op: "act", act: "persona.roots", args: {} }).answer;
    expect(a).toMatchObject({ op: "act", status: "error", refusal: { reason: "custody-locked" } });
    expect(String(a["errorMessage"])).toContain("lares wear");
    expect(h.ran).toEqual([]);
    expect(h.heard).toEqual([]);                                       // a refused act opens nothing
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send({ op: "act", act: "persona.roots", args: {} }).answer).toMatchObject({ op: "act", act: "persona.roots" });   // CONTROL
    await h.send({ op: "lock" }).answer;
    expect(await h.send({ op: "act", act: "persona.roots", args: {} }).answer).toMatchObject({ refusal: { reason: "custody-locked" } });
    expect(h.ran.length).toBe(1);
  });

  test("A3 — an act the table does not name refuses by name, and the caller's text reaches no log", async () => {
    const h = harness({ runAct: (act, args) => runSealedAct(act, args, { kelHead: null, hosting: null, backup: null, island: null, personaSelves: null, walk: null }) });
    await h.send(unlockFrame(RIGHT)).answer;
    const a = await h.send({ op: "act", act: "vault.export-everything-CALLER-TEXT", args: {} }).answer;
    expect(a).toMatchObject({ op: "act", status: "error", refusal: { reason: "unknown-act" } });
    expect(String(a["errorMessage"])).toContain("vault.export-everything-CALLER-TEXT");            // the caller reads the name it sent
    expect(h.logs.join("\n")).not.toContain("CALLER-TEXT");
    expect(h.logs.at(-1)).toBe("act (an act the table does not name): refused (unknown-act)");
  });

  test("A4 — a frame that carries a key beside op, act and args refuses whole, and nothing runs", async () => {
    const h = acting();
    await h.send(unlockFrame(RIGHT)).answer;
    for (const stray of [
      { op: "act", act: "persona.roots", args: {}, credentials: [{ kind: "passphrase", passphrase: "a-credential-on-an-act" }] },
      { op: "act", act: "persona.roots", args: {}, requestedBy: "did:key:x" },
      { op: "act", args: {} },
      { op: "act", act: 7, args: {} },
    ]) {
      expect(await h.send(stray).answer).toMatchObject({ op: "act", status: "error", refusal: { reason: "bad-custody-frame" } });
    }
    expect(h.ran).toEqual([]);
    expect(h.heard.length).toBe(1);                                    // the stray credential reached no holder
    expect(h.logs.join("\n")).not.toContain("a-credential-on-an-act");
  });

  test("A5 — arguments outside an act's own shape refuse bad-args before any record opens", async () => {
    const h = harness({ runAct: (act, args) => runSealedAct(act, args, { kelHead: null, hosting: null, backup: null, island: null, personaSelves: null, walk: null }) });
    await h.send(unlockFrame(RIGHT)).answer;
    for (const args of [{ handleIndex: 0, petname: "x", passphrase: "an-argument-no-record-named" }, { handleIndex: -1, petname: "x" }, { handleIndex: 0 }, "not-a-record", [1]]) {
      expect(await h.send({ op: "act", act: "petname.set", args }).answer).toMatchObject({ op: "act", status: "error", refusal: { reason: "bad-args" } });
    }
    // The harness holder answers every record `locked`: a refusal that reached a record would read otherwise.
    expect(await h.send({ op: "act", act: "petname.set", args: { handleIndex: 0, petname: "x" } }).answer).not.toMatchObject({ refusal: { reason: "bad-args" } });   // CONTROL: a sound shape passes the table
  });

  test("A6 — the door logs an act's name and how it ended, never an argument, an answer or a refusal's words", async () => {
    const h = acting(async (act) => {
      if (act === "petname.set") throw new Error("REFUSAL-WORDS that quote a pet-name");
      return { held: "ANSWER-CANARY" };
    });
    await h.send(unlockFrame(RIGHT)).answer;
    await h.send({ op: "act", act: "petname.entries", args: { note: "ARG-CANARY" } }).answer;
    const refused = await h.send({ op: "act", act: "petname.set", args: { handleIndex: 0, petname: "ARG-CANARY-2" } }).answer;
    expect(refused).toMatchObject({ status: "error", errorMessage: "REFUSAL-WORDS that quote a pet-name", refusal: { reason: "act-failed" } });   // the caller hears the words
    const logged = h.logs.join("\n");
    for (const secret of ["ANSWER-CANARY", "ARG-CANARY", "REFUSAL-WORDS"]) expect(logged).not.toContain(secret);
    expect(h.logs.slice(-2)).toEqual(["act petname.entries: done", "act petname.set: refused (act-failed)"]);   // CONTROL: the door did log both
  });

  test("A7 — an act's fault answers by name with the record it met, and the door serves the next frame", async () => {
    const h = acting(async () => { throw new CustodyRecordUnavailable("identity", ".persona-roster.json", "torn"); });
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send({ op: "act", act: "persona.roots", args: {} }).answer).toMatchObject({
      op: "act", status: "error", refusal: { reason: "record-unavailable", home: "identity", file: ".persona-roster.json", reading: "torn" },
    });
    expect(await h.send({ op: "custody" }).answer).toMatchObject({ op: "custody", unlocked: true });
  });

  test("A8 — an act waits behind an unlock in flight, and a lock that follows waits behind the act", async () => {
    const order: string[] = [];
    const h = harness({ slowMs: 30, runAct: async () => { order.push("act-start"); await new Promise((r) => setTimeout(r, 20)); order.push("act-end"); return {}; } });
    const unlocking = h.send(unlockFrame(RIGHT));
    const act = h.send({ op: "act", act: "persona.roots", args: {} });
    const locking = h.send({ op: "lock" });
    expect(await act.answer).toMatchObject({ op: "act", act: "persona.roots" });   // sent while locked; ran once the unlock stood
    await unlocking.answer;
    expect(await locking.answer).toMatchObject({ op: "lock", was: "unlocked" });
    expect(order).toEqual(["act-start", "act-end"]);
    expect(h.recomposed).toEqual([true, false]);                                      // the lock recomposed after the act ended
  });
});

describe("the custody door's backup frame", () => {
  const KEY = "5a".repeat(32);
  const BODY = Uint8Array.from({ length: 48 }, (_, i) => 0xc0 ^ i);
  const cut: FaceBundleCut = {
    sealedBody: BODY, holds: [{ bagId: "lar:///ha.ka.ba/@test/bags/garden-notes", founding: "11".repeat(32), keyVersion: "22".repeat(32) }],
    face: { handleIndex: 2, verifyingKey: "ab".repeat(32) },
    carries: { keyEvents: 1, faceProofKeys: 0, handleBookRecords: 0, petname: false, handle: false, recoveryContacts: 0 },
  };
  const backupFrame = (passphrase: string, over: Record<string, unknown> = {}) => ({ op: "backup", credentials: [{ kind: "passphrase", passphrase }], face: 2, key: KEY, ...over });
  function cutting(run?: (face: number, bundleKey: Uint8Array) => Promise<FaceBundleCut>) {
    const cuts: Array<{ face: number; key: string }> = [];
    const h = harness({ backup: async (face, bundleKey) => { cuts.push({ face, key: Buffer.from(bundleKey).toString("hex") }); return run ? run(face, bundleKey) : cut; } });
    return { ...h, cuts };
  }

  test("B1 — a backup proves the vessel's route first, then cuts, and answers the body sealed", async () => {
    const h = cutting();
    await h.send(unlockFrame(RIGHT)).answer;
    const a = await h.send(backupFrame(RIGHT)).answer;
    expect(a).toEqual({ op: "backup", sealedBody: Buffer.from(BODY).toString("base64"), holds: cut.holds, face: cut.face, carries: cut.carries });
    expect(h.proved.length).toBe(1);
    expect(h.cuts).toEqual([{ face: 2, key: KEY }]);
    expect(h.heard.length, "a backup never asks the holder to open").toBe(1);
    expect(h.recomposed).toEqual([true]);
  });

  test("B1 — the bundle key handed to the cut reads zero once the cut settles", async () => {
    let held!: Uint8Array;
    const h = cutting(async (_face, bundleKey) => { held = bundleKey; expect(bundleKey.some((b) => b !== 0)).toBe(true); return cut; });
    await h.send(unlockFrame(RIGHT)).answer;
    await h.send(backupFrame(RIGHT)).answer;
    expect(held.every((b) => b === 0)).toBe(true);
  });

  test("B2 — a locked vessel refuses custody-locked: no proof runs and nothing gets cut", async () => {
    const h = cutting();
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ op: "backup", status: "error", refusal: { reason: "custody-locked" } });
    expect(h.proved).toEqual([]);
    expect(h.cuts).toEqual([]);
    await h.send(unlockFrame(RIGHT)).answer;                              // CONTROL: unlocked, the same frame cuts
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ op: "backup", face: cut.face });
  });

  test("B3 — a route that opens no slot refuses with the attempts left and cuts nothing; spent attempts refuse by name", async () => {
    const h = cutting();
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send(backupFrame("frames-wrong-1")).answer).toMatchObject({ op: "backup", status: "error", refusal: { reason: "no-slot-opens", attemptsLeft: BOUND - 1 } });
    for (let i = 2; i <= BOUND; i++) await h.send(backupFrame(`frames-wrong-${i}`)).answer;
    const spentAnswer = await h.send(backupFrame(RIGHT)).answer;
    expect(spentAnswer).toMatchObject({ op: "backup", status: "error", refusal: { reason: "attempts-spent", attemptsLeft: 0 } });
    expect(String(spentAnswer["errorMessage"])).toMatch(/SPENT/);
    expect(h.cuts).toEqual([]);
    const control = cutting();                                            // CONTROL: the right route, first, cuts
    await control.send(unlockFrame(RIGHT)).answer;
    expect(await control.send(backupFrame(RIGHT)).answer).toMatchObject({ op: "backup", face: cut.face });
  });

  test("B4 — a frame that misses its shape or carries a stray key refuses whole before the holder hears", async () => {
    const h = cutting();
    await h.send(unlockFrame(RIGHT)).answer;
    const bent: Record<string, unknown>[] = [
      backupFrame(RIGHT, { out: "/tmp/elsewhere" }), backupFrame(RIGHT, { act: "persona.roots" }),
      backupFrame(RIGHT, { key: "5A".repeat(32) }), backupFrame(RIGHT, { key: KEY.slice(2) }), backupFrame(RIGHT, { key: 7 }),
      backupFrame(RIGHT, { face: -1 }), backupFrame(RIGHT, { face: "2" }), backupFrame(RIGHT, { face: 1.5 }),
      backupFrame(RIGHT, { credentials: [] }), backupFrame(RIGHT, { credentials: [{ kind: "passphrase" }] }),
    ];
    for (const frame of bent) expect(await h.send(frame).answer).toMatchObject({ op: "backup", status: "error", refusal: { reason: "bad-custody-frame" } });
    expect(h.proved).toEqual([]);
    expect(h.cuts).toEqual([]);
  });

  test("B5 — a cut that refuses answers its own name; a custody fault answers the record it met; the door serves on", async () => {
    let fault: Error = new BackupRefused("face-not-worn", "this vessel wears h0");
    const h = cutting(async () => { throw fault; });
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ op: "backup", status: "error", errorMessage: "this vessel wears h0", refusal: { reason: "face-not-worn" } });
    fault = new CustodyRecordUnavailable("identity", ".persona-roster.json", "torn");
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ refusal: { reason: "record-unavailable", home: "identity", file: ".persona-roster.json", reading: "torn" } });
    fault = new Error("the port closed");
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ refusal: { reason: "backup-failed" } });
    expect(await h.send({ op: "custody" }).answer).toMatchObject({ op: "custody", unlocked: true });
  });

  test("B6 — the door logs how a cut ended and never the route, the bundle key or the sealed body", async () => {
    const h = cutting();
    await h.send(unlockFrame(RIGHT)).answer;
    const done = await h.send(backupFrame(RIGHT)).answer;
    const missed = await h.send(backupFrame("frames-wrong-canary")).answer;
    const logged = h.logs.join("\n");
    expect(logged).toContain("backup: done");
    expect(logged).toContain("backup: refused (no-slot-opens)");
    for (const secret of [RIGHT, "frames-wrong-canary", KEY, Buffer.from(BODY).toString("base64"), "garden-notes", "ab".repeat(32)]) expect(logged).not.toContain(secret);
    for (const secret of [RIGHT, "frames-wrong-canary", KEY]) expect(JSON.stringify([done, missed])).not.toContain(secret);
  });

  test("B7 — a door with no cut wired refuses backup-unavailable", async () => {
    const h = harness();
    await h.send(unlockFrame(RIGHT)).answer;
    expect(await h.send(backupFrame(RIGHT)).answer).toMatchObject({ op: "backup", status: "error", refusal: { reason: "backup-unavailable" } });
    expect(h.proved).toEqual([]);
  });
});

describe("the face-route frame", () => {
  const DIGEST = faceRouteBindDigest("persona-new", { handleIndex: 1 });
  const ROUTE = { op: "face-route", purpose: "persona-new", argsDigest: DIGEST, slots: [{ t: 1, pins: [{ kind: "passphrase", passphrase: "face-route-secret" }] }] };

  test("a route serves only its intended operation, once", async () => {
    seatFaceRoute(null);
    const h = harness();
    const answer = await h.send(ROUTE).answer;
    const ref = (answer as { ref: string }).ref;
    expect(ref).toMatch(/^[0-9a-f]{64}$/);
    // Another founding, even at the same label, cannot consume the parked route.
    await expect(gatherFaceRoute("h1")).rejects.toBeInstanceOf(FaceRouteAbsent);
    await expect(withFaceRoute(ref, "bundle.restore", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
    await expect(withFaceRoute(ref, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
    const wrongIndex = (await h.send(ROUTE).answer as { ref: string }).ref;
    await expect(withFaceRoute(wrongIndex, "persona-new", faceRouteBindDigest("persona-new", { handleIndex: 2 }), () => gatherFaceRoute("h2"))).rejects.toBeInstanceOf(FaceRouteRefused);
    await expect(withFaceRoute(wrongIndex, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
    // CONTROL: a fresh reference reaches its own operation and spends once.
    const own = (await h.send(ROUTE).answer as { ref: string }).ref;
    expect(await withFaceRoute(own, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).toEqual(ROUTE.slots);
    await expect(withFaceRoute(own, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
    await expect(withFaceRoute(ref, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
  });

  test("a restore binds the same sealed bundle bytes and target at both ends", async () => {
    seatFaceRoute(null);
    const h = harness();
    const body = Buffer.from("a sealed body");
    const bind = faceRouteBindDigest("bundle.restore", { body: body.toString("base64"), as: 3 });
    const park = async () => (await h.send({ ...ROUTE, purpose: "bundle.restore", argsDigest: bind }).answer as { ref: string }).ref;
    const own = await park();
    expect(await withFaceRoute(own, "bundle.restore", faceRouteBindDigest("bundle.restore", { body, as: 3 }), () => gatherFaceRoute("h3"))).toEqual(ROUTE.slots);
    for (const args of [{ body: Buffer.from("another bundle"), as: 3 }, { body, as: 4 }]) {
      const ref = await park();
      await expect(withFaceRoute(ref, "bundle.restore", faceRouteBindDigest("bundle.restore", args), () => gatherFaceRoute("h3"))).rejects.toBeInstanceOf(FaceRouteRefused);
      await expect(withFaceRoute(ref, "bundle.restore", bind, () => gatherFaceRoute("h3"))).rejects.toBeInstanceOf(FaceRouteRefused);
    }
    await expect(withFaceRoute(own, "bundle.restore", bind, () => gatherFaceRoute("h3"))).rejects.toBeInstanceOf(FaceRouteRefused);
  });

  test("abandoned routes fall out of bounded storage and refuse by name", async () => {
    const h = harness();
    const first = (await h.send(ROUTE).answer as { ref: string }).ref;
    for (let i = 0; i < 4; i++) await h.send(ROUTE).answer;
    await expect(withFaceRoute(first, "persona-new", DIGEST, () => gatherFaceRoute("h1"))).rejects.toBeInstanceOf(FaceRouteRefused);
  });

  test("R2 — a bad shape, a stray key or a paper pin refuses whole and parks nothing", async () => {
    seatFaceRoute(null);
    const h = harness();
    for (const bad of [
      { op: "face-route" }, { op: "face-route", slots: [] }, { ...ROUTE, credentials: [] }, { ...ROUTE, argsDigest: undefined }, { ...ROUTE, argsDigest: "bad" },
      { op: "face-route", slots: [{ t: 1, pins: [{ kind: "paper", sheets: ["a"] }] }] },
      { op: "face-route", slots: [{ t: 0, pins: [{ kind: "passphrase", passphrase: "x" }] }] },
    ]) {
      expect(await h.send(bad).answer).toMatchObject({ status: "error", refusal: { reason: "bad-custody-frame" } });
    }
    await expect(gatherFaceRoute("h1")).rejects.toBeInstanceOf(FaceRouteAbsent);
  });

  test("R3 — the log names that a route parked and never the route", async () => {
    seatFaceRoute(null);
    const h = harness();
    await h.send(ROUTE).answer;
    expect(h.logs.join("\n")).toContain("face-route: parked");
    expect(h.logs.join("\n")).not.toContain("face-route-secret");
  });
});

describe("the unlock frame names the face the composition mounts", () => {
  test("U1 — an unlock that opens and names a face mounts it for the life of the unlock; CONTROL: a bad index refuses before the holder hears, and mounts nothing", async () => {
    setMountedFace(undefined);
    const h = harness();
    await h.send({ ...unlockFrame(RIGHT), face: 2 }).answer;
    expect(mountedFaceOrdinal()).toBe(2);
    setMountedFace(undefined);
    const bad = await harness().send({ ...unlockFrame(RIGHT), face: -1 }).answer;
    expect(bad).toMatchObject({ status: "error", refusal: { reason: "bad-custody-frame" } });
    expect(mountedFaceOrdinal()).toBeUndefined();
    setMountedFace(undefined);
  });
});

describe("the custody state query answers beside the chain (L7)", () => {
  test("a custody query holds on the same socket until the unlock's composition settles", async () => {
    const h = harness({ slowMs: 200 });
    const unlocking = h.send(unlockFrame(RIGHT));
    const reading = h.send({ op: "custody" }).answer;
    await unlocking.answer;
    expect(await reading).toMatchObject({ op: "custody", unlocked: true, composing: false });
  });
});

/**
 * The `census` frame: the saves the standing composition holds in memory, read before a stop.
 *   N1  it answers at once with each held document by id and refusal, beside the chain and with no credential.
 *   N2  while no composition sits it answers `held: null`, never an empty list.     control: no census wired reads null too
 */
describe("the census frame", () => {
  // The mount lives for the process: an earlier suite's unlock may leave one, and the census names it (`worn`), so each
  // census here starts with none worn.
  beforeEach(() => { setMountedFace(undefined); });
  // A held key opens every standing face unless the record names otherwise (`allFacesOpen: false`): the census reads the
  // standing faces off this house's identity store, so the fake's open set follows that store.
  const door = (heldSaves?: () => readonly import("@lararium/mesh/sealed-doc-store").HeldSaves[] | null, unlocked = false, allFacesOpen = true, floorStanding?: () => string | null) => custodyFrameHandler({
    holder: {
      isUnlocked: () => unlocked, openedSlot: () => null, attemptsLeft: () => 3,
      unlockedFaces: () => (unlocked && allFacesOpen ? listFaceCustodyIds().map((f) => f.custodyId) : []),
    } as unknown as CustodyHolder,
    testScratch: false, standing: () => "hearth", recompose: async () => ({ standing: "hearth" }), onLog: () => {},
    ...(heldSaves ? { heldSaves } : {}),
    ...(floorStanding ? { floorStanding } : {}),
  });
  const ask = (handle: ReturnType<typeof door>) => { const { sock, answer } = fakeSock(); expect(handle({ op: "census" }, sock)).toBe(true); return answer; };

  test("the census names the mounted floor and keeps a refused cut visible", async () => {
    let floor = "last verified checkout floor cid-last stands; checkout cut refused: torn carrier";
    const read = door(() => [], false, true, () => floor);
    expect(await ask(read)).toMatchObject({ floor });
    floor = "verified checkout floor cid-new stands";
    expect(await ask(read)).toMatchObject({ floor });
  });

  test("N1 — each held document answers by id, refusal, count and bag, and never a body", async () => {
    const held = [{ documentId: "doc-a", refusal: "save-unbooked" as const, saves: 2, bagId: "lar:///ha.ka.ba/bags/notes" }];
    expect(await ask(door(() => held))).toEqual({ op: "census", held, standing: "hearth", locked: true, everOpened: false });
  });

  test("N2 — no composition sitting answers held null; CONTROL: a door with no census wired answers null", async () => {
    expect(await ask(door(() => null))).toEqual({ op: "census", held: null, standing: "hearth", locked: true, everOpened: false });
    expect(await ask(door())).toEqual({ op: "census", held: null, standing: "hearth", locked: true, everOpened: false });
  });

  test("N3 — the census names whether the key stands shut, so a stop can say unlock first", async () => {
    // Under a held key every standing face reads lit (the fake opens them all), so `facesLit` names each; none standing leaves it absent.
    const lit = listFaceCustodyIds().map((f) => f.ordinal);
    expect(await ask(door(() => [], true))).toEqual({ op: "census", held: [], standing: "hearth", locked: false, everOpened: true, ...(lit.length > 0 ? { facesLit: lit } : {}) });
    expect(await ask(door(() => [], false))).toMatchObject({ locked: true });
    expect(await ask(door(() => [], false)), "a shut node key lights no face").not.toHaveProperty("facesLit");
  });

  test("N5 census-names-the-worn-face: under a held key the census names the face worn; none worn, or a shut key, leaves `worn` absent", async () => {
    setMountedFace(1);
    try {
      expect(await ask(door(() => [], true))).toMatchObject({ locked: false, worn: 1 });
      expect(await ask(door(() => [], false)), "a shut node key wears no face").not.toHaveProperty("worn");
    } finally { setMountedFace(undefined); }
    expect(await ask(door(() => [], true))).not.toHaveProperty("worn");
  });

  test("N4 — under a held key, each standing face whose key stays shut answers in facesLocked; none shut leaves the field absent", async () => {
    const shut = listFaceCustodyIds().map((f) => f.ordinal);
    const answer = await ask(door(() => [], true, false));
    if (shut.length > 0) expect(answer).toMatchObject({ locked: false, facesLocked: shut });
    else expect(answer).not.toHaveProperty("facesLocked");
    expect(await ask(door(() => [], true))).not.toHaveProperty("facesLocked");
    expect(await ask(door(() => [], false)), "a shut node key names no face: the whole key stands locked").not.toHaveProperty("facesLocked");
  });
});
