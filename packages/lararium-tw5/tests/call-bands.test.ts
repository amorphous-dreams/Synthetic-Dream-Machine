/**
 * call-bands — every answer's has line names its band, and every refusal answers on the void band with its cure as a call
 * (Iris-Sprite #/bands, #/refusal; `@lararium/mesh` door-band). Pure: the stamp and the refusal shape, no wiki.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/iris
 */

import { describe, expect, test } from "vitest";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { CallRefusal, bandOf, hostAnswer, refusalHas, stampAnswer, voicedRefusal, type CallPlan, type CallReader } from "../src/modules/call.js";

const RECEIPT = { carrier: "lar:///engine.record.reads", bag: "canon", base: "sha256-ab" };
const reader = { textOf: () => undefined } as unknown as CallReader;

describe("bands ride the has line", () => {
  test("an inline answer rides band/answered, after the carrier stamps and before the tagline", () => {
    const out = stampAnswer({ has: "<<~ has name=`Note` params=`bytes/4 ~ a note`>>" }, "lar:///engine.record.reads", RECEIPT);
    expect(out["has"]).toBe("<<~ has name=`Note` params=`bytes/4 carrier/lar:///engine.record.reads carrier-bag/canon base/sha256-ab band/answered ~ a note`>>");
    expect(out).not.toHaveProperty("voice");
  });

  test("a door that names its band keeps it; an answer with no has line gains one carrying the band", () => {
    expect(bandOf({ band: "asks" })).toBe("asks");
    expect(bandOf({ band: "timed-out" })).toBe("answered");
    const owed = stampAnswer({ band: "owed" }, "lar:///engine.record.puts", RECEIPT, "host");
    expect(owed["has"]).toBe("<<~ has name=`lar:///engine.record.puts` params=`carrier/lar:///engine.record.reads carrier-bag/canon base/sha256-ab band/owed seat/host`>>");
    expect(owed).not.toHaveProperty("voice");
  });

  test("a has line already naming a band takes none twice; a cast naming its own carrier still takes the band", () => {
    const named = stampAnswer({ has: "<<~ has name=`x` params=`band/asks hand/operator`>>", band: "asks" }, "a", RECEIPT);
    expect(String(named["has"]).match(/band\//g)).toHaveLength(1);
    const cast = stampAnswer({ has: "<<~ has name=`c` params=`n/1`>>", carrier: { carrier: "slot#/record", bag: "b", base: "h" } }, "a", RECEIPT);
    expect(cast["has"]).toBe("<<~ has name=`c` params=`n/1 band/answered`>>");
    expect(cast["carrier"]).toEqual({ carrier: "slot#/record", bag: "b", base: "h" });
  });

  test("RED: a call handed back for a terminal or a seat to run rides band/asks, on the answer and its has line alike", () => {
    const plan = { address: "lar:///fleet.device.names", params: { name: "old laptop" }, host: true } as unknown as CallPlan;
    for (const [given, seat] of [[plan, "host"], [{ ...plan, seat: true }, "seat"]] as const) {
      const out = hostAnswer(given as CallPlan, RECEIPT);
      expect(out).toMatchObject({ band: "asks", handler: seat });
      expect(String(out["has"])).toContain(`band/asks seat/${seat}`);
    }
  });

  test("a seat run past the registry rides the has line once, before the tagline; a has line naming its seat keeps it", () => {
    const seated = stampAnswer({ has: "<<~ has name=`s` params=`n/1 ~ a seat's answer`>>" }, "a", RECEIPT, "seat");
    expect(seated["has"]).toBe("<<~ has name=`s` params=`n/1 carrier/lar:///engine.record.reads carrier-bag/canon base/sha256-ab band/answered seat/seat ~ a seat's answer`>>");
    const kept = stampAnswer({ has: "<<~ has name=`s` params=`seat/relay band/asks`>>" }, "a", RECEIPT, "host");
    expect(String(kept["has"]).match(/seat\//g)).toHaveLength(1);
    expect(String(kept["has"])).toContain("seat/relay");
  });
});

describe("a refusal answers on the void band, cured as a call", () => {
  test("a call refusal names the address asked, its code, what stands in the way", async () => {
    const out = await voicedRefusal(new CallRefusal("param-unknown", "no param `titel`", "<<~ lares get=`Note`>>"), reader, undefined, "lar:///engine.record.reads") as CallRefusal & { has: string };
    expect(out.band).toBe("void");
    expect(out.has).toBe("<<~ has name=`lar:///engine.record.reads` params=```band/void refused/param-unknown ~ no param `titel````>>");
    expect(out.cure).toBe("<<~ lares get=`Note`>>");
  });

  test("a door's own refusal with no cure takes a cure that reads the carrier that refused, its reason and extra facts kept", async () => {
    const door = Object.assign(new VerbRefusal("wiki-unreached", "wiki-unreached: the forge wiki answers no mount"), { recipe: "forge" });
    const out = await voicedRefusal(door, reader, undefined, "lar:///engine.record.reads", "lar:///engine.record.reads") as CallRefusal & { has: string; recipe: string };
    expect(out).toBeInstanceOf(CallRefusal);
    expect(out.reason).toBe("wiki-unreached");
    expect(out.detail).toBe("the forge wiki answers no mount");
    expect(out.has).toBe(refusalHas("lar:///engine.record.reads", "wiki-unreached", "the forge wiki answers no mount"));
    expect(out.cure).toContain("lar:///engine.record.reads");
    expect(out.cure).toContain("cup");
    expect(out.recipe).toBe("forge");
  });

  test("any other fault passes untouched", async () => {
    const plain = new Error("boom");
    expect(await voicedRefusal(plain, reader, undefined, "x")).toBe(plain);
  });
});
