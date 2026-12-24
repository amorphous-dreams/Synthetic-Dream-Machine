/**
 * meme-offer-plan.test — `lares meme offer` routes each act to its declared daemon verb (offering#/the-canon-offer):
 * an offer to `offer-make` (its bag and titles riding along), `show` to `offer-list` or `offer-show` (canon moves by the
 * steward's checkout, and a carried offer reads off canon's bytes: no retire act). A malformed act refuses before any socket.
 */
import { describe, expect, test } from "vitest";
import { offerPlan } from "../src/commands/meme.js";
import { parseArgs } from "../src/parse-args.js";

const plan = (...argv: string[]) => offerPlan(parseArgs(["meme", "offer", ...argv]));
const CID = "a".repeat(64);

describe("lares meme offer", () => {
  test("each act names its daemon verb", () => {
    expect(plan("lar:///ha.ka.ba/x", "lar:///ha.ka.ba/y", "bag=lararium")).toEqual({ verb: "offer-make", args: { bag: "lararium", titles: ["lar:///ha.ka.ba/x", "lar:///ha.ka.ba/y"] } });
    expect(plan("show", "bag=lararium", "all=true")).toEqual({ verb: "offer-list", args: { bag: "lararium", all: true } });
    expect(plan("show")).toEqual({ verb: "offer-list", args: {} });
    expect(plan("show", CID)).toEqual({ verb: "offer-show", args: { cid: CID } });
  });

  test("offer show folds list and item while item refuses list filters", () => {
    expect(plan("show")).toEqual({ verb: "offer-list", args: {} });
    expect(plan("show", CID)).toEqual({ verb: "offer-show", args: { cid: CID } });
    expect(() => plan("show", CID, "all=true")).toThrow(/all=true/);
    expect(() => plan("show", CID, "bag=lararium")).toThrow(/bag=/);
  });

  test("a malformed act refuses by name before any socket", () => {
    expect(() => plan("lar:///ha.ka.ba/x")).toThrow(/bag=<slug>/);
    expect(() => plan("show", "nope")).toThrow(/64 hex/);
    // `retire` burned: a carried offer reads off canon's own bytes.
    expect(() => plan("retire", CID)).toThrow(/lar: uris/);
    // `promote` burned: canon moves by the steward's checkout alone.
    expect(() => plan("promote", CID)).toThrow(/lar: uris/);
    expect(() => plan("not-a-uri", "bag=lararium")).toThrow(/lar: uris/);
  });
});
