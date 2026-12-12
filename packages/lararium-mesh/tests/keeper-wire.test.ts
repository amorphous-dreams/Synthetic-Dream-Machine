/**
 * keeper-wire — the one keeper codec every vessel kind speaks (node pūlama over a unix socket, browser keeper worker over a
 * `MessagePort`), and its port channel.
 *
 *   W1  bytes ride `{ $b }` in standard base64 and come back whole, at sizes past one string-spread chunk
 *   W2  a refusal raises the class the reader's own table names; `PulamaRefused` stands in every table; an unknown name raises
 *       a plain Error under that name
 *   W3  RED: a `MessagePort` channel carries the same encoded line the pair carries, in order, frames sent before the far end
 *       listens included; a line that forms no frame closes both ends; `close` reaches the far end's `onClose`
 */
import { describe, expect, test } from "vitest";
import {
  PulamaRefused, decodeFrame, encodeFrame, keeperChannelPair, keeperPortChannel, packRefusal, unpackBytes, unpackRefusal,
  type KeeperFrame, type KeeperPort,
} from "../src/keeper-wire.js";

const portOf = (p: MessagePort): KeeperPort => p as unknown as KeeperPort;

describe("the keeper codec", () => {
  test("W1 bytes ride as standard base64 and return whole", () => {
    const big = new Uint8Array(100_000).map((_, i) => (i * 31) % 256);
    const line = encodeFrame({ t: "res", id: 1, ok: true, v: { plaintext: big, small: new Uint8Array([0, 255]) } });
    expect(line).toContain(`{"$b":"AP8="}`);
    const back = decodeFrame(line)!;
    const v = back["v"] as { plaintext: Uint8Array; small: Uint8Array };
    expect(v.plaintext).toEqual(big);
    expect(Array.from(v.small)).toEqual([0, 255]);
    expect(unpackBytes({ $b: Buffer.from("keeper").toString("base64") })).toEqual(new Uint8Array(Buffer.from("keeper")));
    expect(decodeFrame("[1]")).toBeNull();
  });

  test("W2 a refusal raises the reader's own class", () => {
    class FaceLocked extends Error { override readonly name = "FaceLocked"; constructor(readonly custodyId: string) { super(custodyId); } }
    const packed = packRefusal(Object.assign(new FaceLocked("fc-1"), { message: "face fc-1 rests unopened" }));
    const raised = unpackRefusal(packed, { FaceLocked: (p) => new FaceLocked(p.custodyId ?? "") });
    expect(raised).toBeInstanceOf(FaceLocked);
    expect((raised as FaceLocked).custodyId).toBe("fc-1");
    expect(raised.message).toBe("face fc-1 rests unopened");
    const refused = unpackRefusal(packRefusal(new PulamaRefused("outside-the-lei", "face 2")));
    expect(refused).toBeInstanceOf(PulamaRefused);
    expect((refused as PulamaRefused).reading).toBe("outside-the-lei");
    const other = unpackRefusal({ name: "Elsewhere", message: "m" });
    expect(other.name).toBe("Elsewhere");
    expect(other).not.toBeInstanceOf(PulamaRefused);
  });
});

describe("a keeper channel over a MessagePort", () => {
  test("W3 RED: the port carries the pair's own lines in order, and a close or a broken line ends both sides", async () => {
    const { port1, port2 } = new MessageChannel();
    const vessel = keeperPortChannel(portOf(port1));
    const keeper = keeperPortChannel(portOf(port2));
    const frames: KeeperFrame[] = [
      { t: "hello", offer: { lei: "l" }, life: { id: "life-1" } },
      { t: "req", id: 1, op: "read", a: { home: "identity", file: "f", bytes: new Uint8Array([1, 2, 3]) } },
    ];
    for (const f of frames) vessel.send(f);
    const heard: KeeperFrame[] = [];
    const both = new Promise<void>((resolve) => keeper.onFrame((f) => { heard.push(f); if (heard.length === 2) resolve(); }));
    await both;
    const pair = keeperChannelPair();
    for (const f of frames) pair.vessel.send(f);
    expect(heard.map((f) => encodeFrame(f))).toEqual(pair.lines.fromVessel);

    const closed = new Promise<string>((resolve) => vessel.onClose(() => resolve("vessel")));
    const keeperClosed = new Promise<string>((resolve) => keeper.onClose(() => resolve("keeper")));
    keeper.close();
    expect(await Promise.all([closed, keeperClosed])).toEqual(["vessel", "keeper"]);
    // A closed channel sends nothing and hears its close at once.
    vessel.send({ t: "req", id: 2, op: "read", a: {} });
    expect(await new Promise<string>((resolve) => vessel.onClose(() => resolve("again")))).toBe("again");

    const broken = new MessageChannel();
    const b = keeperPortChannel(portOf(broken.port2));
    const bClosed = new Promise<boolean>((resolve) => b.onClose(() => resolve(true)));
    broken.port1.postMessage("not a frame");
    expect(await bClosed).toBe(true);
    broken.port1.close();
  });
});
