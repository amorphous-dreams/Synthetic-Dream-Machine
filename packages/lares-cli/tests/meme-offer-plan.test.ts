/**
 * meme-offer-plan.test — `lares meme offer` routes each act to its declared daemon verb (offering#/the-canon-offer):
 * an offer to `offer-make` (its bag and titles riding along), `show` to `offer-list` or `offer-show`, `retire` to the store
 * door's `offer-retire` (canon moves by the steward's checkout; `promote` burned). A malformed act refuses before any socket.
 */
import { describe, expect, test } from "vitest";
import { offerPlan } from "../src/commands/meme.js";
import { parseArgs } from "../src/parse-args.js";

const plan = (...argv: string[]) => offerPlan(parseArgs(["meme", "offer", ...argv]));
const CID = "a".repeat(64);

describe("lares meme offer", () => {
  test("each act names its daemon verb", () => {
    expect(plan("lar:///ha.ka.ba/x", "lar:///ha.ka.ba/y", "bag=lares")).toEqual({ verb: "offer-make", args: { bag: "lares", titles: ["lar:///ha.ka.ba/x", "lar:///ha.ka.ba/y"] } });
    expect(plan("show", "bag=lares", "all=true")).toEqual({ verb: "offer-list", args: { bag: "lares", all: true } });
    expect(plan("show")).toEqual({ verb: "offer-list", args: {} });
    expect(plan("show", CID)).toEqual({ verb: "offer-show", args: { cid: CID } });
    expect(plan("retire", CID)).toEqual({ verb: "offer-retire", args: { cid: CID } });
  });

  test("offer show folds list and item while item refuses list filters", () => {
    expect(plan("show")).toEqual({ verb: "offer-list", args: {} });
    expect(plan("show", CID)).toEqual({ verb: "offer-show", args: { cid: CID } });
    expect(() => plan("show", CID, "all=true")).toThrow(/all=true/);
    expect(() => plan("show", CID, "bag=lares")).toThrow(/bag=/);
  });

  test("a malformed act refuses by name before any socket", () => {
    expect(() => plan("lar:///ha.ka.ba/x")).toThrow(/bag=<slug>/);
    expect(() => plan("retire", "nope")).toThrow(/64 hex/);
    // `promote` burned: canon moves by the steward's checkout alone.
    expect(() => plan("promote", CID)).toThrow(/lar: uris/);
    expect(() => plan("not-a-uri", "bag=lares")).toThrow(/lar: uris/);
  });
});
