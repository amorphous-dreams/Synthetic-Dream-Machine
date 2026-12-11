/**
 * The one keeper session server (`@lararium/mesh/keeper-serve`) serves a browser keystore through the browser holder port, as it
 * serves a node's custody holder: a hello seats a session over the lit set, a lit face's record opens, a sibling face's record refuses
 * `outside-the-lei`, a warded record refuses `needs-the-human`, a face closes in two phases (the `closing` frame, then the vessel's
 * `face.closed` locks its key), and the whole lock drops the place unlock. Chromium (IndexedDB, Web Locks).
 */
import { describe, expect, it } from "vitest";
import { KEEPER_PROTOCOL, keeperChannelPair, type KeeperFrame } from "@lararium/mesh/keeper-wire";
import { serveKeeper } from "@lararium/mesh/keeper-serve";
import { litFacesOf, type LitFaces } from "@lararium/mesh/lit-faces";
import { browserCustodyUnlocked, custodyRecordValue, lockBrowserCustody, openedCustodySlot, sealBrowserKeystore, unlockBrowserCustody, writeKeystoreRecord } from "../src/browser-custody.js";
import { heldFaceIds, readFaceIndexEntries } from "../src/browser-face-custody.js";
import { KEYSTORE_HOME, browserKeeperHolder } from "../src/browser-keeper-holder.js";
import { FLOOR_REST_KEY_INFO } from "@lararium/mesh/domains";
import { bindSyntheticBrowserCustodySlot } from "./browser-custody-fixture.js";

const lit = (...ordinals: number[]): LitFaces => { const p = litFacesOf(ordinals); if (!p.ok) throw new Error(p.message); return p.faces; };

/** A vessel end that asks one operation at a time and hears each answer by its id. */
function vesselEnd(channel: ReturnType<typeof keeperChannelPair>["vessel"]) {
  const frames: KeeperFrame[] = [];
  const waits: Array<() => void> = [];
  channel.onFrame((f) => { frames.push(f); for (const w of waits.splice(0)) w(); });
  const next = async (pred: (f: KeeperFrame) => boolean): Promise<KeeperFrame> => {
    for (;;) {
      const at = frames.findIndex(pred);
      if (at >= 0) return frames.splice(at, 1)[0]!;
      await new Promise<void>((r) => waits.push(r));
    }
  };
  let id = 0;
  return {
    next,
    ask: async (op: string, a: Record<string, unknown>) => {
      const mine = ++id;
      channel.send({ t: "req", id: mine, op, a });
      return next((f) => f.t === "res" && f["id"] === mine);
    },
  };
}

describe("browser keeper holder: the one session server over the browser keystore", () => {
  it("serves the lit face, refuses the sibling and the ward, closes a face in two phases, and locks whole", async () => {
    const idb = `keeper-holder-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idb, "group-a", "group-b");
    await unlockBrowserCustody(idb, [{ kind: "passphrase", passphrase: "browser fixture custody slot" }]);
    const atomA = new Uint8Array(32).fill(7), atomB = new Uint8Array(32).fill(9);
    await writeKeystoreRecord(idb, "face-atom/group-a", atomA);
    await writeKeystoreRecord(idb, "face-atom/group-b", atomB);
    await writeKeystoreRecord(idb, "secret-home", new Uint8Array([4, 5, 6]));
    const index = await readFaceIndexEntries(idb);
    const custodyIdA = index[0]!.custodyId, custodyIdB = index[1]!.custodyId;

    const holder = await browserKeeperHolder(idb);
    const server = serveKeeper({ holder, gate: { admit: async () => ({ ok: true, scope: { faces: lit(0), coldReads: [] } }) }, derives: [] });
    const pair = keeperChannelPair();
    server.accept(pair.pulama);
    const v = vesselEnd(pair.vessel);
    pair.vessel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {} });
    const session = await v.next((f) => f.t === "session");
    expect((session["standing"] as { faces: string[] }).faces).toEqual([custodyIdA]);

    const place = await v.ask("record.read", { home: KEYSTORE_HOME, file: "secret-home" });
    expect(place["ok"]).toBe(true);
    const placeBytes = (place["v"] as { reading: string; plaintext: Uint8Array });
    expect(placeBytes.reading).toBe("opens");
    expect(custodyRecordValue("secret-home", placeBytes.plaintext)).toEqual(new Uint8Array([4, 5, 6]));
    const floor = await v.ask("record.read", { home: KEYSTORE_HOME, file: "floor-rest" });
    expect((floor["err"] as { reading: string }).reading, "no session reads the floor's rest seed").toBe("needs-the-human");

    const a = await v.ask("record.read", { home: KEYSTORE_HOME, file: "face-atom/group-a" });
    expect((a["v"] as { plaintext: Uint8Array }).plaintext).toEqual(atomA);
    const b = await v.ask("record.read", { home: KEYSTORE_HOME, file: "face-atom/group-b" });
    expect(b["ok"]).toBe(false);
    expect((b["err"] as { reading: string }).reading).toBe("outside-the-lei");
    const ward = await v.ask("record.read", { home: KEYSTORE_HOME, file: `face-root/${custodyIdA}` });
    expect((ward["err"] as { reading: string }).reading).toBe("needs-the-human");

    // A write through the session lands under the face's own key and reads back.
    const wrote = await v.ask("record.write", { home: KEYSTORE_HOME, file: "face-atom/group-a", plaintext: new Uint8Array(32).fill(3) });
    expect(wrote["ok"]).toBe(true);
    const back = await v.ask("record.read", { home: KEYSTORE_HOME, file: "face-atom/group-a" });
    expect((back["v"] as { plaintext: Uint8Array }).plaintext).toEqual(new Uint8Array(32).fill(3));

    // THE TWO-PHASE CLOSE: the key stands until the vessel answers.
    const closing = await server.closeFace(0);
    expect(closing).toEqual({ reading: "closing", face: 0, unanswered: 1 });
    const told = await v.next((f) => f.t === "closing");
    expect(told["custodyId"]).toBe(custodyIdA);
    expect(heldFaceIds(idb)).toContain(custodyIdA);
    await v.ask("face.closed", { custodyId: custodyIdA, opening: told["opening"] });
    expect(heldFaceIds(idb)).not.toContain(custodyIdA);
    expect(heldFaceIds(idb)).toContain(custodyIdB);

    await server.lock();
    expect(browserCustodyUnlocked(idb)).toBe(false);
    expect(heldFaceIds(idb)).toEqual([]);
    holder.dispose();
  });

  it("holds an unlit keeper's hello on pending and lets it through once the place unlocks", async () => {
    const idb = `keeper-holder-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idb, "group-a");
    const holder = await browserKeeperHolder(idb);
    await holder.lock();
    const server = serveKeeper({ holder, gate: { admit: async () => ({ ok: true, scope: { faces: lit(0), coldReads: [] } }) }, derives: [] });
    const pair = keeperChannelPair();
    server.accept(pair.pulama);
    const v = vesselEnd(pair.vessel);
    pair.vessel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {} });
    expect((await v.next((f) => f.t === "pending"))["reading"]).toBe("pulama-locked");
    await unlockBrowserCustody(idb, [{ kind: "passphrase", passphrase: "browser fixture custody slot" }]);
    const session = await v.next((f) => f.t === "session");
    // The face stays dark until its own unlock: the standing names it waiting.
    expect((session["standing"] as { waiting: number[] }).waiting).toEqual([0]);
    holder.dispose();
  });

  it("lets a held hello through once a FOUNDING's first seal opens the place, as an unlock does (ceremony-e2e K2)", async () => {
    // A fresh store holds no tree: the founding's bind-first SEALS it, and the seal leaves the place open. The holder hears that
    // opening as it hears an unlock, loads the floor's rest seed, and the held hello passes; before the cure the seal told no
    // listener, so the keeper never lit and the founding vessel waited forever on its first keystore read.
    const idb = `keeper-holder-${crypto.randomUUID()}`;
    const holder = await browserKeeperHolder(idb);
    const server = serveKeeper({ holder, gate: { admit: async () => ({ ok: true, scope: { faces: lit(0), coldReads: [] } }) }, derives: [] });
    const pair = keeperChannelPair();
    server.accept(pair.pulama);
    const v = vesselEnd(pair.vessel);
    pair.vessel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {} });
    expect((await v.next((f) => f.t === "pending"))["reading"]).toBe("pulama-locked");
    const sealed = await sealBrowserKeystore(idb, { kind: "passphrase", passphrase: "browser fixture custody slot" });
    expect(browserCustodyUnlocked(idb)).toBe(true);
    expect(openedCustodySlot(idb), "the seal names the slot it opened through, as an unlock does").toBe(sealed.slot);
    const session = await v.next((f) => f.t === "session");
    expect(session["t"]).toBe("session");
    const read = await v.ask("record.read", { home: KEYSTORE_HOME, file: "secret-home" });
    expect((read["v"] as { reading: string }).reading).toBe("absent");
    holder.dispose();
  });

  it("a place lock beside a live session tells the session it shut, with no child, and the lock itself lands (ceremony-e2e K2)", async () => {
    // The session server tells each live session the holder's standing moved. A place lock drops the floor's rest seed first,
    // so a standing told after it carries no derived child; before the cure the server asked the holder to derive anyway, the
    // derive refused `pulama-locked` inside the lock's own listener, and the lock act failed with it.
    const idb = `keeper-holder-${crypto.randomUUID()}`;
    await bindSyntheticBrowserCustodySlot(idb, "group-a");
    await unlockBrowserCustody(idb, [{ kind: "passphrase", passphrase: "browser fixture custody slot" }]);
    const holder = await browserKeeperHolder(idb);
    const server = serveKeeper({ holder, gate: { admit: async () => ({ ok: true, scope: { faces: lit(0), coldReads: [] } }) }, derives: [FLOOR_REST_KEY_INFO] });
    const pair = keeperChannelPair();
    server.accept(pair.pulama);
    const v = vesselEnd(pair.vessel);
    pair.vessel.send({ t: "hello", protocol: KEEPER_PROTOCOL, offer: {} });
    const session = await v.next((f) => f.t === "session");
    expect(Object.keys(session["derived"] as object), "CONTROL: an open place derives its child").toEqual([FLOOR_REST_KEY_INFO]);
    expect(() => lockBrowserCustody(idb)).not.toThrow();
    expect(browserCustodyUnlocked(idb)).toBe(false);
    const told = await v.next((f) => f.t === "ev");
    expect(told["derived"], "a shut place sends no child").toEqual({});
    holder.dispose();
  });
});
