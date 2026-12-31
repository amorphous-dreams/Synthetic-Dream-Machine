/** Vessels that trade sealed pieces: over links that cut at any message, through a relay, with a peer who lies. */
import { describe, expect, it } from "vitest";
import { utf8Bytes } from "../src/crypto.js";
import { hiveFramed } from "../src/hive-rest.js";
import { PART_BYTES, PieceTrade, pieceName, type PieceLink, type PieceRest } from "../src/piece-trade.js";

const STORE = "store-a";
interface Vessel { readonly id: string; trade: PieceTrade; readonly held: Map<string, Uint8Array>; readonly heard: string[]; readonly faults: unknown[]; sent: number; stand(): void }

function vessel(id: string, may: (peer: string, act: "give" | "take") => boolean = () => true): Vessel {
  const held = new Map<string, Uint8Array>();
  const rest: PieceRest = {
    names: async () => [...held.keys()], read: async (_, name) => held.get(name) ?? null,
    write: async (_, name, piece) => { held.set(name, piece); }, drop: async () => { held.clear(); },
  };
  const at: Vessel = { id, held, heard: [], faults: [], sent: 0, trade: undefined as never, stand: () => {
    at.trade = new PieceTrade({ self: id, rest, may: (peer, _, act) => may(peer, act), heard: (_, pieces) => { at.heard.push(...pieces.map(({ name }) => name)); }, fault: (_, error) => { at.faults.push(error); } });
  } };
  at.stand();
  return at;
}

/** Join two vessels. `cutAfter` drops the link at that many messages. Answers once nothing more travels. */
async function join(a: Vessel, b: Vessel, cutAfter = Infinity): Promise<{ settle(): Promise<void>; cut(): void }> {
  let open = true, passed = 0;
  const line: Array<() => Promise<void>> = [];
  const [toB, toA]: [PieceLink, PieceLink] = [
    { peer: b.id, send: (m) => { if (open && ++passed <= cutAfter) { a.sent += 1; line.push(() => b.trade.hear(toA, m)); } } },
    { peer: a.id, send: (m) => { if (open && ++passed <= cutAfter) { b.sent += 1; line.push(() => a.trade.hear(toB, m)); } } },
  ];
  await Promise.all([a.trade.open(toB), b.trade.open(toA)]);
  return { settle: async () => { do { while (line.length > 0) await line.shift()!(); await new Promise((r) => setImmediate(r)); } while (line.length > 0); }, cut: () => { open = false; a.trade.shut(toB); b.trade.shut(toA); } };
}
const same = (a: Vessel, b: Vessel): boolean => a.held.size === b.held.size && [...a.held.keys()].every((name) => b.held.has(name));

describe("piece-trade", () => {
  it("two vessels cut off at every possible message end up alike, and each piece crosses once", async () => {
    for (let cutAt = 0; cutAt < 14; cutAt += 1) {
      const [a, b] = [vessel("a"), vessel("b")];
      for (const [v, words] of [[a, ["both", "a1", "a2", "a3"]], [b, ["both", "b1", "b2"]]] as const) for (const w of words) await v.trade.add(STORE, utf8Bytes(w));
      const first = await join(a, b, cutAt);
      await first.settle(); first.cut();
      await a.trade.add(STORE, utf8Bytes("while apart"));
      if (cutAt % 2 === 0) { b.stand(); await b.trade.hold(STORE); }   // one side restarts between
      const second = await join(a, b);
      await second.settle();
      expect(same(a, b), `cut at ${cutAt}`).toBe(true);
      expect([a.held.size, a.heard.length, b.heard.length]).toEqual([7, 2, 4]);
      await b.trade.add(STORE, utf8Bytes("live")); await second.settle();
      expect(same(a, b)).toBe(true);
      expect([...a.faults, ...b.faults]).toEqual([]);
    }
  });

  it("two vessels that each call the other hear every word, whichever link each end took up last, and go on over the one that stays", async () => {
    const [a, b] = [vessel("a"), vessel("b")];
    const line: Array<() => Promise<void>> = [], down = new Set<string>();
    const call = (name: string): [PieceLink, PieceLink] => {
      const ends: [PieceLink, PieceLink] = [
        { peer: "b", send: (m) => { if (!down.has(name)) line.push(() => b.trade.hear(ends[1], m)); } },
        { peer: "a", send: (m) => { if (!down.has(name)) line.push(() => a.trade.hear(ends[0], m)); } },
      ];
      return ends;
    };
    const settle = async (): Promise<void> => { do { while (line.length > 0) await line.shift()!(); await new Promise((r) => setImmediate(r)); } while (line.length > 0); };
    await a.trade.add(STORE, utf8Bytes("a1")); await b.trade.add(STORE, utf8Bytes("b1"));
    const [mine, theirs] = [call("a calls"), call("b calls")];
    // Each end takes up its own call first, so the two speak over different links.
    await a.trade.open(mine[0]); await b.trade.open(theirs[1]); await a.trade.open(theirs[0]); await b.trade.open(mine[1]);
    await settle();
    expect(same(a, b)).toBe(true);
    await a.trade.add(STORE, utf8Bytes("a2")); await b.trade.add(STORE, utf8Bytes("b2")); await settle();
    expect([same(a, b), a.held.size]).toEqual([true, 4]);
    // One of the two calls ends, at each end in its own time.
    down.add("b calls"); a.trade.shut(theirs[0]); await a.trade.add(STORE, utf8Bytes("a3")); b.trade.shut(theirs[1]); await b.trade.add(STORE, utf8Bytes("b3")); await settle();
    expect([same(a, b), a.held.size]).toEqual([true, 6]);
    expect([...a.faults, ...b.faults]).toEqual([]);
  });

  it("a piece larger than one message crosses in parts, whole after a cut at any of them", async () => {
    const large = new Uint8Array(2 * PART_BYTES + 7).map((_, i) => i * 31 % 251), name = pieceName(large);
    for (let cutAt = 0; cutAt < 9; cutAt += 1) {
      const [a, b] = [vessel("a"), vessel("b")];
      await a.trade.add(STORE, large); await a.trade.add(STORE, utf8Bytes("small")); await b.trade.hold(STORE);
      const first = await join(a, b, cutAt);
      await first.settle(); first.cut();
      await (await join(a, b)).settle();
      expect([same(a, b), b.held.get(name)?.length, b.heard.filter((n) => n === name).length], `cut at ${cutAt}`).toEqual([true, large.length, 1]);
      expect([...a.faults, ...b.faults]).toEqual([]);
    }
    // Live: a new large piece reaches a standing link the same way.
    const [a, b] = [vessel("a"), vessel("b")], link = await join(a, b);
    await b.trade.hold(STORE); await a.trade.add(STORE, large); await link.settle();
    expect(b.held.has(name)).toBe(true);
  });

  it("vessels that already match each say one sum and one answer, then stop", async () => {
    const [a, b] = [vessel("a"), vessel("b")];
    for (const n of [1, 2, 3]) await a.trade.add(STORE, utf8Bytes(`p${n}`));
    for (const n of [3, 1, 2]) await b.trade.add(STORE, utf8Bytes(`p${n}`));
    await (await join(a, b)).settle();
    expect([a.sent, b.sent]).toEqual([2, 2]);
  });

  it("a store taken up, or opened to a peer, after the link stands still arrives, whichever side comes late", async () => {
    for (const [early, late] of [["a", "b"], ["b", "a"]] as const) {
      const a = vessel(early), b = vessel(late);
      await a.trade.add(STORE, utf8Bytes("here first"));
      const link = await join(a, b); await link.settle();
      await b.trade.hold(STORE); await link.settle();
      expect(same(a, b), `${late} comes late`).toBe(true);

      let leave = false;
      const c = vessel(early, () => leave), d = vessel(late);
      await c.trade.add(STORE, utf8Bytes("kept back")); await d.trade.hold(STORE);
      const shut = await join(c, d); await shut.settle();
      expect(d.held.size).toBe(0);
      leave = true;
      await d.trade.again(); await shut.settle();
      expect(same(c, d), `${early} grants leave late`).toBe(true);
    }
  });

  it("two vessels that never meet share through a relay, in both directions", async () => {
    const [a, relay, b] = [vessel("a"), vessel("m"), vessel("z")];
    await relay.trade.hold(STORE); await b.trade.hold(STORE);
    await a.trade.add(STORE, utf8Bytes("from a"));
    const left = await join(a, relay); await left.settle(); left.cut();
    const right = await join(relay, b); await right.settle();
    await b.trade.add(STORE, utf8Bytes("from b")); await right.settle();
    await (await join(a, relay)).settle();
    expect(same(a, b) && a.held.size === 2).toBe(true);
  });

  it("a peer without leave gets nothing and plants nothing, and hears one same word for a store that stands and one that does not", async () => {
    const a = vessel("a", (peer) => peer !== "x"), stranger = vessel("x");
    await a.trade.add(STORE, utf8Bytes("private")); await stranger.trade.add(STORE, utf8Bytes("planted"));
    const link = await join(a, stranger); await link.settle();
    await a.trade.add(STORE, utf8Bytes("later")); await link.settle();
    expect([a.held.size, stranger.held.size]).toEqual([2, 1]);
    const said: string[] = [], ask: PieceLink = { peer: "x", send: (message) => { said.push(new TextDecoder().decode(message)); } };
    await a.trade.open(ask);
    for (const store of [STORE, "nowhere"]) { const talk = utf8Bytes(JSON.stringify({ t: "sum", store, count: 0, sum: "0".repeat(64) })); await a.trade.hear(ask, hiveFramed("talk", Uint8Array.of(0, 0, 0, talk.length, ...talk))); }
    expect(said[0]!.replace(STORE, "nowhere").slice(8)).toBe(said[1]!.slice(8));
  });

  it("what a peer says while a link still opens gets heard", async () => {
    const a = vessel("a"), theirs = vessel("b"), said: Uint8Array[] = [];
    await theirs.trade.hold(STORE); await theirs.trade.open({ peer: "a", send: (message) => { said.push(message); } });
    await theirs.trade.add(STORE, utf8Bytes("early")); await a.trade.hold(STORE);
    const link: PieceLink = { peer: "b", send: () => {} }, opening = a.trade.open(link);
    await Promise.all([opening, ...said.map((message) => a.trade.hear(link, message))]);
    expect(a.held.size).toBe(1);
  });

  it("a garbled or unknown message changes nothing and leaves the link standing", async () => {
    const [a, b] = [vessel("a"), vessel("b")];
    await a.trade.hold(STORE); await b.trade.hold(STORE);
    const link = await join(a, b), raw: PieceLink = { peer: "c", send: () => {} };
    await a.trade.open(raw);
    for (const bad of [new Uint8Array(0), Uint8Array.of(9, 1), hiveFramed("talk", Uint8Array.of(255, 255, 255, 255)), hiveFramed("talk", Uint8Array.of(0, 0, 0, 2, 123, 125))]) await a.trade.hear(raw, bad);
    expect(a.faults).toHaveLength(4);
    await b.trade.add(STORE, utf8Bytes("still here")); await link.settle();
    expect([...a.held.keys()]).toEqual([pieceName(utf8Bytes("still here"))]);
  });
});
