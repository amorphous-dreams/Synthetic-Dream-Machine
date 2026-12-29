import { EventEmitter } from "node:events";
import type { Socket } from "node:net";
import { afterEach, expect, test, vi } from "vitest";
import { faceLives } from "@lararium/mesh/face-lifecycle";
import { custodyFrameHandler, doorDarkLine, servedDark } from "../src/custody-frames.js";
import { setMountedFace } from "../src/node-vessel-identity.js";
import type { CustodyHolder } from "../src/custody-holder.js";

function harness(opts: { pulama?: boolean; lockThrows?: boolean; unlockGate?: Promise<void>; peer?: "ai" | "hand" | "unknown" } = {}) {
  const open = new Set(["0"]);
  const holder = {
    unlock: async () => ({ reading: "already-unlocked" }),
    unlockFace: async ({ ordinal }: { ordinal: number }) => { open.add(String(ordinal)); return { reading: "opens", ordinal }; },
    unlockFaces: async () => { await opts.unlockGate; open.add("1"); return [{ reading: "opens", ordinal: 1 }]; },
    unlockedFaces: () => [...open],
    faceStanding: async ({ ordinal }: { ordinal: number }) => ({ ordinal, custodyId: String(ordinal), unlocked: open.has(String(ordinal)) }),
    lockFace: async (custodyId: string) => { open.delete(custodyId); },
    // Every face here LANDED: its anchors record stands, so each may take the mount.
    readRecord: async () => ({ reading: "opens", plaintext: new Uint8Array() }),
  } as unknown as CustodyHolder;
  const lightFace = vi.fn(async (_ordinal: number) => {});
  const dropFace = vi.fn(async (_ordinal: number) => {});
  const recompose = vi.fn(async () => ({ standing: "hearth" }));
  const releaseFace = vi.fn((_ordinal: number) => {});
  const closeFaces = vi.fn(async () => {});
  const releaseFaces = vi.fn(() => {});
  const holdFace = vi.fn((_ordinal: number) => true);
  const holdFaces = vi.fn(() => true);
  const replayLight = vi.fn(async () => {});
  let unlocked = true;
  const order: string[] = [];
  const lockFace = holder.lockFace.bind(holder);
  (holder as { lockFace: (custodyId: string) => Promise<void> }).lockFace = async (custodyId) => { order.push(`lockFace ${custodyId}`); await lockFace(custodyId); };
  const lock = vi.fn(async () => { order.push("lock"); });
  (holder as unknown as { lock: () => Promise<void>; isUnlocked: () => boolean }).lock = lock;
  (holder as unknown as { isUnlocked: () => boolean }).isUnlocked = () => unlocked;
  if (opts.pulama === true || opts.lockThrows === true) {
    // A pūlama's lent holder refuses every face lock (the person's own act at the pūlama); a local holder may throw.
    (holder as { lockFace: (custodyId: string) => Promise<void> }).lockFace = async () => { order.push("lockFace refused"); throw new Error("needs-the-human: a face's lock"); };
  }
  const handle = custodyFrameHandler({ holder, lightFace, dropFace, releaseFace, releaseFaces, holdFace, holdFaces, replayLight, closeFaces, recompose, standing: () => "hearth", onLog: () => {}, testScratch: false,
    runAct: async () => ({ ran: true }),
    // The line's peer, as the socket reads it (the hand gate's test seam): a hand unless the test names another reading.
    peerOf: async () => opts.peer ?? "hand",
    ...(opts.pulama === true ? { pulama: { standing: () => ({ session: true, waits: null }), dial: async () => ({ session: true, waits: null }), litSet: () => [], tellWorn: () => {} } } : {}) } as unknown as Parameters<typeof custodyFrameHandler>[0]);
  const send = (frame: unknown) => new Promise<Record<string, unknown>>((resolve) => {
    const sock = Object.assign(new EventEmitter(), { end: (line: string) => resolve(JSON.parse(line)) }) as unknown as Socket;
    handle(frame, sock);
  });
  /** A caller who leaves once the frame went in: its socket reads destroyed and every answer goes nowhere. */
  const sendAndLeave = (frame: unknown): void => {
    const sock = Object.assign(new EventEmitter(), { destroyed: false, end: () => {} }) as unknown as Socket & { destroyed: boolean };
    handle(frame, sock);
    sock.destroyed = true;
  };
  const setUnlocked = (yes: boolean): void => { unlocked = yes; };
  return { send, sendAndLeave, open, lightFace, dropFace, recompose, releaseFace, releaseFaces, holdFace, holdFaces, replayLight, closeFaces, lock, order, handle, setUnlocked };
}
afterEach(() => setMountedFace(undefined));
test("locking an open sibling drops its provider without recomposition", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  await h.send({ op: "lock", face: 1 });
  expect(h.dropFace).toHaveBeenCalledExactlyOnceWith(1); expect(h.recompose).not.toHaveBeenCalled();
});
test("unlocking a sibling with the mounted face unchanged lights it without recomposition", async () => {
  setMountedFace(0); const h = harness();
  await h.send({ op: "unlock", all: true, credentials: [{ kind: "passphrase", passphrase: "x" }] });
  expect(h.lightFace).toHaveBeenCalledExactlyOnceWith(1); expect(h.recompose).not.toHaveBeenCalled();
});
test("changing the mounted face recomposes", async () => {
  setMountedFace(0); const h = harness();
  await h.send({ op: "unlock", face: 1, credentials: [{ kind: "passphrase", passphrase: "x" }] });
  expect(h.recompose).toHaveBeenCalledWith(true, expect.anything());
});
test("reopening the mounted face recomposes after its lock", async () => {
  setMountedFace(0); const h = harness();
  await h.send({ op: "lock", face: 0 });
  h.recompose.mockClear();
  await h.send({ op: "unlock", face: 0, credentials: [{ kind: "passphrase", passphrase: "x" }] });
  expect(h.recompose).toHaveBeenCalledWith(true, expect.anything());
  expect(h.lightFace).not.toHaveBeenCalled();
});
test("the sibling key stays open until its provider drops", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  let finish!: () => void;
  h.dropFace.mockImplementation(() => new Promise<void>((resolve) => { finish = resolve; }));
  const pending = h.send({ op: "lock", face: 1 });
  await vi.waitFor(() => expect(finish).toBeTypeOf("function"));
  expect(h.open.has("1")).toBe(true);
  finish(); await pending;
  expect(h.open.has("1")).toBe(false);
});
test("a sibling lock whose provider drop refuses leaves the key open and answers no lock", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  h.dropFace.mockRejectedValueOnce(new Error("island faulted"));
  const answer = await h.send({ op: "lock", face: 1 });
  expect(answer).not.toMatchObject({ locked: true });
  expect(h.open.has("1")).toBe(true);
});

test("SOL R7 (a lock holds the custody line while its drain waits on a session act queued behind it): the face closes ahead of the line, so the act runs and the lock lands", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  // The face's close waits on a session act (admitted work) that rides the custody line itself.
  h.dropFace.mockImplementation(async () => { await h.handle.act("crossing.sign", {}); });
  const answer = await Promise.race([h.send({ op: "lock", face: 1 }), new Promise((r) => setTimeout(() => r("deadlocked"), 3000))]);
  expect(answer).toMatchObject({ locked: true, face: 1 });
  expect(h.open.has("1")).toBe(false);
});

test("SOL R7 (a mounted-face lock drops its key before teardown): the mount closes through its actor before its key locks", async () => {
  setMountedFace(0); const h = harness();
  h.dropFace.mockImplementation(async (ordinal: number) => { h.order.push(`close h${ordinal}`); });
  await h.send({ op: "lock", face: 0 });
  expect(h.order.slice(0, 2)).toEqual(["close h0", "lockFace 0"]);
});

test("SOL R7 (a whole lock tears faces down after the key drops): every face closes through its actor before the vessel's key locks", async () => {
  setMountedFace(0); const h = harness();
  h.closeFaces.mockImplementation(async () => { h.order.push("close every face"); });
  await h.send({ op: "lock" });
  expect(h.order.indexOf("close every face")).toBeGreaterThan(-1);
  expect(h.order.indexOf("close every face")).toBeLessThan(h.order.indexOf("lock"));
});

test("a lock's hold on the face lifts once the key locked, and lifts too when the close faults and the key stays open", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  await h.send({ op: "lock", face: 1 });
  expect(h.releaseFace).toHaveBeenCalledWith(1);
  h.open.add("1"); h.releaseFace.mockClear();
  h.dropFace.mockRejectedValueOnce(new Error("saves still wait"));
  expect(await h.send({ op: "lock", face: 1 })).toMatchObject({ status: "error", refusal: { reason: "face-close-held" } });
  expect(h.open.has("1")).toBe(true);
  expect(h.releaseFace).toHaveBeenCalledWith(1);
});

test("FINDING 1 (a refused lock darkened the mount): under a pūlama the face lock cannot land here, so no close runs ahead of it: the mount and every sibling keep standing", async () => {
  setMountedFace(0); const h = harness({ pulama: true }); h.open.add("1");
  const answer = await h.send({ op: "lock", face: 0 });
  expect(answer).toMatchObject({ status: "error" });
  expect(h.dropFace, "no drain, no dark mount").not.toHaveBeenCalled();
  expect(h.recompose).not.toHaveBeenCalled();
  expect(h.open.has("0")).toBe(true);
});

test("FINDING 1: a local lock whose key did not lock (the holder threw) answers the fault and lifts the hold its close set", async () => {
  setMountedFace(0); const h = harness({ lockThrows: true });
  const answer = await h.send({ op: "lock", face: 0 });
  expect(answer).toMatchObject({ status: "error" });
  expect(h.dropFace).toHaveBeenCalledWith(0);
  expect(h.releaseFace).toHaveBeenCalledWith(0);
  expect(h.open.has("0")).toBe(true);
});

test("FINDING 2 (a caller who leaves strands the hold): a face lock whose close ran ahead runs to its end though its caller left: the key locks and the hold lifts", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  h.sendAndLeave({ op: "lock", face: 1 });
  await vi.waitFor(() => expect(h.releaseFace).toHaveBeenCalledWith(1));
  expect(h.dropFace).toHaveBeenCalledWith(1);
  expect(h.open.has("1"), "the key locked behind the caller who left").toBe(false);
});

test("FINDING 2: a whole lock whose faces closed ahead runs to its end though its caller left: the vessel key locks", async () => {
  setMountedFace(0); const h = harness();
  h.sendAndLeave({ op: "lock" });
  await vi.waitFor(() => expect(h.lock).toHaveBeenCalledOnce());
  expect(h.closeFaces).toHaveBeenCalledOnce();
});

test("FINDING 2: a whole lock over a key already shut lifts every hold its close set", async () => {
  setMountedFace(0); const h = harness(); h.setUnlocked(false);
  expect(await h.send({ op: "lock" })).toMatchObject({ locked: true, was: "locked" });
  expect(h.releaseFaces).toHaveBeenCalledOnce();
  expect(h.lock).not.toHaveBeenCalled();
});

test("FINDING 3 (a whole lock over unsealed saves): a face that did not close whole leaves the vessel key open, names the fault, and lifts every hold", async () => {
  setMountedFace(0); const h = harness();
  h.closeFaces.mockRejectedValueOnce(new Error("face h1 did not close whole, so the key stays open: seal refused"));
  const answer = await h.send({ op: "lock" });
  expect(answer).toMatchObject({ status: "error", refusal: { reason: "face-close-held" } });
  expect(String(answer["errorMessage"])).toContain("face h1");
  expect(h.lock, "the key never locked over unsealed saves").not.toHaveBeenCalled();
  expect(h.releaseFaces).toHaveBeenCalledOnce();
});

test("FINDING 4 (a lock queued behind a recompose): a face lit again under a new composition before its key locks leaves the key open", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  h.holdFace.mockReturnValueOnce(false);
  const answer = await h.send({ op: "lock", face: 1 });
  expect(answer).toMatchObject({ status: "error" });
  expect(String(answer["errorMessage"])).toMatch(/stands lit/);
  expect(h.open.has("1"), "the new life's key stays open").toBe(true);
  expect(h.holdFace).toHaveBeenCalledWith(1);
});

test("B1 (a lock queued behind an unlock locks a lit face with no close): the face read shut at the frame, so no close ran ahead; the unlock lit it; the lock finds it lit in its line and leaves the key open", async () => {
  setMountedFace(0);
  let letUnlock!: () => void;
  const h = harness({ unlockGate: new Promise<void>((r) => { letUnlock = r; }) });
  const lit = new Set<number>([0]);
  h.lightFace.mockImplementation(async (ordinal: number) => { lit.add(ordinal); });
  h.holdFace.mockImplementation((ordinal: number) => !lit.has(ordinal));
  // THE UNLOCK runs first and waits on its route; the lock arrives while face 1 still reads shut.
  const unlocked = h.send({ op: "unlock", all: true, credentials: [{ kind: "passphrase", passphrase: "x" }] });
  const locked = h.send({ op: "lock", face: 1 });
  await new Promise((r) => setTimeout(r, 20));
  expect(h.dropFace, "the face read shut at the frame: no close ran ahead").not.toHaveBeenCalled();
  letUnlock();
  await unlocked;
  expect(lit.has(1), "the unlock lit face 1").toBe(true);
  const answer = await locked;
  expect(answer).toMatchObject({ status: "error" });
  expect(String(answer["errorMessage"])).toMatch(/stands lit/);
  expect(h.open.has("1"), "no key locks under a lit face no close reached").toBe(true);
  expect(h.order).not.toContain("lockFace 1");
});

test("F7: a whole lock finds a face lit in its line (a composition stood again after its close) and leaves the vessel key open, lifting every hold", async () => {
  setMountedFace(0); const h = harness();
  h.holdFaces.mockReturnValueOnce(false);
  const answer = await h.send({ op: "lock" });
  expect(answer).toMatchObject({ status: "error" });
  expect(String(answer["errorMessage"])).toMatch(/stands lit/);
  expect(h.lock).not.toHaveBeenCalled();
  expect(h.releaseFaces).toHaveBeenCalledOnce();
});

test("R9 SERVED BUT DARK: the census names each face its custody serves that stands dark here, its cause and its clearing line; a face the custody does not serve reads nowhere", () => {
  expect(servedDark([{ ordinal: 1, cause: "daemon-down" }, { ordinal: 3, cause: "x" }], [0, 1])).toEqual([
    { face: 1, cause: "daemon-down", note: "h1 served by custody, dark here: its light refused (daemon-down); clear it with `lares pulama light 1` (it replays the lit set), or the next custody event" },
  ]);
});

// An unlock replays the lit set and the stale face refuses again: the note that sends a person there cures nothing.
test("R9 A STALE FACE'S CLEARING LINE NAMES THE RECARD: a face dark for want of a prekey secret reads its recard, at the pūlama's hand door first where custody rests there; never the unlock", () => {
  const cause = "Error: face 0xabc refused: FaceHoldsNoPrekeySecret: [daemon-keyhive] face abc… holds no prekey secret";
  const [lent] = servedDark([{ ordinal: 2, cause }], [0, 2], true);
  expect(lent!.note).toContain("tools/lares-container.sh pulama recard 2");
  expect(lent!.note).toContain("lares vault recard face=2");
  expect(lent!.note.indexOf("pulama recard 2")).toBeLessThan(lent!.note.indexOf("lares vault recard face=2"));
  expect(lent!.note).not.toContain("pulama light");
  const [own] = servedDark([{ ordinal: 2, cause }], [0, 2]);
  expect(own!.note).toContain("lares vault recard face=2");
  expect(own!.note).not.toContain("pulama recard");
  expect(own!.note).not.toContain("pulama light");
});

test("R9 THE DOOR AND THE CENSUS SAY ONE LINE: the session door's dark line for a face reads the census's own note, live from the refused lights; a face with no refused light reads none", () => {
  const cause = "face 0xabc refused: FaceHoldsNoPrekeySecret: [daemon-keyhive] face abc… holds no prekey secret";
  let refused: Array<{ ordinal: number; cause: string }> = [];
  for (const pulama of [true, false]) {
    const line = doorDarkLine(() => refused, pulama);
    refused = [];
    expect(line(2)).toBeNull();
    refused = [{ ordinal: 2, cause }];
    expect(line(2)).toBe(servedDark(refused, [2], pulama)[0]!.note);
    expect(line(1)).toBeNull();
  }
});

test("F4 A WEAR TAKES NO LOSS WORD: a wear frame carrying any loss word refuses bad-custody-frame from every seat, and nothing composes", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  for (const frame of [{ op: "wear", face: 1, acceptLoss: true }, { op: "wear", face: 1, acceptLoss: true, seat: "ai" }]) {
    expect(await h.send(frame)).toMatchObject({ op: "wear", status: "error", refusal: { reason: "bad-custody-frame" } });
  }
  // A frame that claims a terminal's seat lifts nothing either: the only seat word a wear carries is `ai`.
  expect(await h.send({ op: "wear", face: 1, seat: "cli" })).toMatchObject({ op: "wear", status: "error", refusal: { reason: "bad-custody-frame" } });
  expect(h.recompose).not.toHaveBeenCalled();
});

test("F5 CONTROL: a wear moves the mount whatever the peer reads (a seat wears on the operator's word)", async () => {
  setMountedFace(0); const h = harness({ peer: "ai" }); h.open.add("1");
  expect(await h.send({ op: "wear", face: 1 })).toMatchObject({ op: "wear", face: 1 });
});

test("R9 A REFUSED FACE THAT HOLDS CLOSING NAMES ITSELF: the census and the door read one line for it, naming the saves that hold it and the lock that drives its close again", () => {
  const cause = "FaceHoldsNoPrekeySecret: [daemon-keyhive] face abc… holds no prekey secret";
  const [record] = servedDark([], [0, 2], true, [{ ordinal: 2, cause }]);
  expect(record).toMatchObject({ face: 2, cause });
  expect(record!.note).toContain("closing here");
  expect(record!.note).toContain("lares vault lock face=2");
  expect(servedDark([], [0], true, [{ ordinal: 2, cause }]), "a face the custody does not serve reads nowhere").toEqual([]);
  const line = doorDarkLine(() => [], true, () => [{ ordinal: 2, cause }]);
  expect(line(2)).toBe(record!.note);
  expect(line(1)).toBeNull();
});

test("R9 THE CLEARING LINE: an unlock over a held key replays the lit set, so a served face whose light refused lights again", async () => {
  setMountedFace(0); const h = harness();
  expect(await h.send({ op: "unlock", credentials: [{ kind: "passphrase", passphrase: "x" }] })).toMatchObject({ op: "unlock" });
  expect(h.replayLight).toHaveBeenCalledOnce();
  expect(h.recompose).not.toHaveBeenCalled();
});

test("R9 THE CLEARING LINE under a pūlama: an unlock over a standing session replays the lit set", async () => {
  setMountedFace(0); const h = harness({ pulama: true });
  expect(await h.send({ op: "unlock", credentials: [{ kind: "passphrase", passphrase: "x" }] })).toMatchObject({ op: "unlock", reading: "already-unlocked" });
  expect(h.replayLight).toHaveBeenCalledOnce();
});

// A SAVE RESTS OR ITS FLUSH THROWS. The face's close flushes before its key locks, through the real face actor.
const unflushed = (ordinal: number) => {
  const lives = faceLives({
    light: async () => ({ atomKey: null, custody: null }),
    drainSaves: async () => { throw new Error("flush-failed: the store did not take the save"); },
    dropWorker: async () => {}, teardownHost: () => {}, recompose: async () => {}, log: () => {},
  }, { nonce: "unflushed" });
  lives.adopt(ordinal, { atomKey: null, custody: null });
  return lives;
};

test("A FACE LOCK WHOSE FLUSH THROWS keeps the key open and names why", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  const lives = unflushed(1);
  h.dropFace.mockImplementation((ordinal: number) => lives.close(ordinal, "the lock door closes it", { hold: true }));
  const answer = await h.send({ op: "lock", face: 1 });
  expect(answer).toMatchObject({ op: "lock", status: "error", refusal: { reason: "face-close-held" } });
  expect(String(answer["errorMessage"])).toContain("flush-failed: the store did not take the save");
  expect(h.open.has("1")).toBe(true);
  expect(h.order).not.toContain("lockFace 1");
});

test("A WHOLE LOCK WHOSE FLUSH THROWS keeps the vessel key and names the face and why", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  const lives = unflushed(1);
  h.closeFaces.mockImplementation(async () => { await lives.closeAll("a whole lock closes every face", { hold: true, strict: true }); });
  const answer = await h.send({ op: "lock" });
  expect(answer).toMatchObject({ op: "lock", status: "error", refusal: { reason: "face-close-held" } });
  expect(String(answer["errorMessage"])).toContain("h1");
  expect(String(answer["errorMessage"])).toContain("flush-failed: the store did not take the save");
  expect(h.lock).not.toHaveBeenCalled();
});

test("a lock that left words waiting on the disk names them in its answer", async () => {
  setMountedFace(0); const h = harness(); h.open.add("1");
  h.dropFace.mockResolvedValueOnce("garden holds Late" as never);
  expect(await h.send({ op: "lock", face: 1 })).toMatchObject({ locked: true, face: 1, waits: "garden holds Late" });
  expect(h.open.has("1")).toBe(false);
});
