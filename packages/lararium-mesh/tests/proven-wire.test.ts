import { expect, it } from "vitest";
import { ProvenWire, wireKey, type WireKey, type WirePorts } from "../src/proven-wire.js";

const [laptop, phone, stranger] = [1, 2, 3].map((n) => wireKey(new Uint8Array(32).fill(n))) as [WireKey, WireKey, WireKey];

/** One end: what it heard, whom it met, and every frame it put out. */
function end(make: (ports: WirePorts) => ProvenWire) {
  const at = { out: [] as Uint8Array[], met: [] as string[], heard: [] as Uint8Array[], fell: 0, wire: null as unknown as ProvenWire };
  at.wire = make({ frame: (bytes: Uint8Array) => { at.out.push(bytes); }, stood: (peer: string) => { at.met.push(peer); }, heard: (message: Uint8Array) => { at.heard.push(message); }, fell: () => { at.fell += 1; } });
  return at;
}
type End = ReturnType<typeof end>;
const dial = (key: WireKey, peer: string): End => end((ports) => ProvenWire.dial(key, peer, ports));
const answer = (key: WireKey): End => end((ports) => ProvenWire.answer(key, ports));
/** Carry every waiting frame across, both ways, until both fall silent. */
function carry(a: End, b: End): Uint8Array[] {
  const passed: Uint8Array[] = [];
  while (a.out.length + b.out.length > 0) {
    for (const [from, to] of [[a, b], [b, a]] as const) for (const frame of from.out.splice(0)) { passed.push(frame); to.wire.hear(frame); }
  }
  return passed;
}

it("each side learns the name the other proved, and long words arrive whole both ways", () => {
  const a = dial(phone, laptop.id), b = answer(laptop);
  carry(a, b);
  expect([a.met, b.met]).toEqual([[laptop.id], [phone.id]]);
  const long = new Uint8Array(200_000).map((_, at) => at % 251), sizes: number[] = [];
  a.wire.send(long); b.wire.send(new Uint8Array(0)); b.wire.send(Uint8Array.of(7));
  for (const frame of carry(a, b)) sizes.push(frame.length);
  expect(b.heard).toEqual([long]);
  expect(a.heard).toEqual([new Uint8Array(0), Uint8Array.of(7)]);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(65_535);
});

it("whoever picks up in the called vessel's place learns nothing and stands nowhere", () => {
  const a = dial(phone, laptop.id), b = answer(stranger);
  carry(a, b);
  expect([a.met, b.met, b.fell]).toEqual([[], [], 1]);
});

it("a caller who names another vessel falls", () => {
  const a = dial({ id: phone.id, pair: stranger.pair }, laptop.id), b = answer(laptop);
  carry(a, b);
  expect([a.met, b.met, b.fell]).toEqual([[], [], 1]);
});

it("a recorded call never stands, and hears nothing it can open", () => {
  const a = dial(phone, laptop.id), b = answer(laptop), all = [...a.out], again = answer(laptop);
  b.wire.hear(a.out.shift()!); a.wire.hear(b.out.shift()!);
  all.push(...a.out);
  for (const frame of all) again.wire.hear(frame);
  expect([again.met, again.fell]).toEqual([[], 1]);
});

it("a changed, doubled or missing frame ends the wire", () => {
  const spoil: ((frames: Uint8Array[]) => Uint8Array[])[] = [([f, ...rest]) => [f!.map((byte, at) => at === 5 ? byte ^ 1 : byte), ...rest], ([f, ...rest]) => [f!, f!, ...rest], ([, ...rest]) => rest];
  for (const change of spoil) {
    const a = dial(phone, laptop.id), b = answer(laptop);
    carry(a, b);
    a.wire.send(Uint8Array.of(1)); a.wire.send(Uint8Array.of(2));
    for (const frame of change(a.out.splice(0))) b.wire.hear(frame);
    expect(b.fell).toBe(1);
    expect(b.heard.length).toBeLessThan(2);
  }
});
