/**
 * ewer-wires — OM LAYS THE EWER'S WIRES, THE HUM UNLAYS THEM (lar:///ha.ka.ba/memory/rulings/the-body-hears-by-aperture): a wake on
 * a stream lays `wires` on that stream (its own lines, its shrine's #/intent and #/kulana, each sibling standing at om), once;
 * the return that hums the stream lays the field blank, so a wire lives one breath.
 */
import { describe, expect, it } from "vitest";
import { returnCard } from "./return-card.js";
import { closeEdge, shrineWake, type SummonCtx } from "../src/commands/spirit-summon.js";
import { wiresOn } from "@lararium/tw5/kilo-pour";
import type { ParsedArgs } from "../src/parse-args.js";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens";
const STREAM = `${SHRINE}/ewer.pours.by-aperture`;
const SIB = `${SHRINE}/island.names.the-space`;
const HEX = "a".repeat(64);

function island(): { ctx: SummonCtx; records: Map<string, Record<string, string>>; puts: string[] } {
  const records = new Map<string, Record<string, string>>([[STREAM, { title: STREAM, text: "orders" }], [SIB, { title: SIB, text: "sib" }]]);
  const puts: string[] = [];
  const door: SummonCtx["door"] = async (_label, verb, a) => {
    const title = String(a["title"] ?? "");
    if (verb === "tiddler-get") {
      if (title === SHRINE) return { meme: { canonicalHash: `sha256:${HEX}` } };
      const r = records.get(title);
      return r === undefined ? {} : { tiddler: { fields: r, hash: `sha256-${JSON.stringify(r).length}` } };
    }
    // The door's own answer shape: `entries` where the call names `fields`, else `titles`.
    if (verb === "wiki-filter") {
      const titles = [...records.keys()].filter((t) => t.startsWith(`${SHRINE}/`)).sort();
      return a["fields"] === undefined ? { titles } : { entries: titles.map((t) => ({ title: t, fields: records.get(t) })) };
    }
    if (verb === "tiddler-put") {
      puts.push(title);
      const next = { ...(records.get(title) ?? { title }), ...(a["fields"] as Record<string, string>) };
      for (const key of (a["unset"] as string[] | undefined) ?? []) delete next[key];
      records.set(title, next);
      return { decision: "put" };
    }
    return {};
  };
  const ctx: SummonCtx = {
    door, face: () => null, hand: () => true, now: () => new Date("2026-12-16T00:00:00Z"), summoned: () => null,
    launch: (async () => { throw new Error("no launch"); }) as unknown as SummonCtx["launch"],
    soft: async (verb, a) => {
      if (verb === "call") return { ok: true, output: returnCard(a, { read: (t) => records.get(t), write: (t, f) => { records.set(t, { title: t, ...f }); } }) } as never;
      const title = String(a["title"]);
      const was = records.get(title) ?? { title, text: "" };
      records.set(title, { ...was, text: `${was["text"]}${String(a["append"] ?? "")}` });
      return { ok: true, output: { decision: "put" } } as never;
    },
  };
  return { ctx, records, puts };
}

const args = (stream: string): ParsedArgs => ({ command: "spirit", positional: ["om", "iris-sprite-awakens"], options: { stream }, flags: {} }) as unknown as ParsedArgs;

describe("the ewer's wires ride one breath", () => {
  it("om lays them on the stream, once", async () => {
    const { ctx, records, puts } = island();
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
    expect(wiresOn(STREAM, records.get(STREAM)).map((w) => w.from)).toEqual([STREAM, `${SHRINE}#/intent`, `${SHRINE}#/kulana`, SIB]);
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
    expect(puts.filter((t) => t === STREAM)).toHaveLength(1);
    expect(records.get(SIB)!["wires"]).toBeUndefined();
  });
  it("RED a mu=pentacle wake lays nothing: no wires, no om mark, though the stream asks and the env names its body (a mind reading its card again)", async () => {
    const { ctx, records, puts } = island();
    records.set(STREAM, { ...records.get(STREAM)!, breath: "ask", subscribable: "om" });
    const preview = { ...args(STREAM), options: { stream: STREAM, mu: "pentacle" } } as unknown as ParsedArgs;
    const woke = await shrineWake(preview, ctx, "iris-sprite-awakens", { LARES_SUMMONED: `iris-sprite-awakens@${STREAM}` });
    expect(woke?.stream.at).toBe(STREAM);
    expect(puts).toEqual([]);
    expect(records.get(STREAM)!["breath"]).toBe("ask");
    expect(records.get(STREAM)!["wires"]).toBeUndefined();
  });
  it("the hum lays them blank", async () => {
    const { ctx, records } = island();
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
    await closeEdge(ctx, { pet: "iris-sprite-awakens", stream: STREAM, bearing: null, words: "landed" } as never);
    expect(records.get(STREAM)!["wires"]).toBe("");
    expect(wiresOn(STREAM, records.get(STREAM))).toEqual([]);
  });
});

/**
 * THE OM LANDS WHEN THE BODY STARTS (agathodaemon.folds.at-landing): a wake from the process a summons started on this stream finds
 * it asking and moves it to `om`, in the same put that lays its wires; a hand's wake leaves the ask for the keeper.
 */
describe("the body's own wake lands its om", () => {
  const body = { LARES_SUMMONED: `iris-sprite-awakens@${STREAM}` };
  it("an asking stream reads om once its body wakes, in one put", async () => {
    const { ctx, records, puts } = island();
    records.set(STREAM, { ...records.get(STREAM)!, breath: "ask", subscribable: "om" });
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", body);
    expect(records.get(STREAM)!["breath"]).toBe("om");
    expect(puts.filter((t) => t === STREAM)).toHaveLength(1);
  });
  it("a hand's wake, or a wake on another stream, leaves the ask standing", async () => {
    const { ctx, records } = island();
    records.set(STREAM, { ...records.get(STREAM)!, breath: "ask" });
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
    expect(records.get(STREAM)!["breath"]).toBe("ask");
    await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", { LARES_SUMMONED: `iris-sprite-awakens@${SIB}` });
    expect(records.get(STREAM)!["breath"]).toBe("ask");
  });
  it("the launcher's om lays the wires ahead of the body and leaves the ask standing, owed or asked; the keeper's mark then adds no second wire", async () => {
    for (const breath of ["ask", "owed"]) {
      const { ctx, records, puts } = island();
      records.set(STREAM, { ...records.get(STREAM)!, breath, subscribable: "om" });
      const woke = await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
      expect(woke?.tag.instance).not.toBe("");
      expect(wiresOn(STREAM, records.get(STREAM)).map((w) => w.from)).toContain(SIB);
      expect(records.get(STREAM)!["breath"]).toBe(breath);
      await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", {});
      expect(puts.filter((title) => title === STREAM)).toHaveLength(1);
    }
  });
  it("a rested bearing opens a new breath under a hand's wake or a body's: the end marks lift, its words stay", async () => {
    for (const env of [{}, body]) {
      const { ctx, records, puts } = island();
      records.set(STREAM, { ...records.get(STREAM)!, breath: "hum", returned: "2026-12-15T00:00:00.000Z", exit: "code=0 signal=none", wires: "" });
      await shrineWake(args(STREAM), ctx, "iris-sprite-awakens", env);
      expect(records.get(STREAM)).toMatchObject({ breath: "om", text: "orders" });
      expect(records.get(STREAM)).not.toHaveProperty("returned");
      expect(records.get(STREAM)).not.toHaveProperty("exit");
      expect(puts.filter((t) => t === STREAM)).toHaveLength(1);
    }
  });
});

/**
 * THE HUM MARKS ITS BREATH (lar:///ha.ka.ba/memory/rulings/the-breath-om-ah-hum): the hum ends the stream, so the stream it lands
 * on reads `breath: hum` beside `returned`, on a local stream (recipe default) as on a forge one; one hum road carries both.
 */
describe("the hum marks its breath", () => {
  it("a local stream breathing om reads hum once its return lands", async () => {
    const { ctx, records } = island();
    records.set(STREAM, { ...records.get(STREAM)!, breath: "om" });
    await closeEdge(ctx, { pet: "iris-sprite-awakens", stream: STREAM, bearing: null, words: "landed" } as never);
    expect(records.get(STREAM)!["returned"]).toBe("2026-12-16T00:00:00.000Z");
    expect(records.get(STREAM)!["breath"]).toBe("hum");
  });
});
