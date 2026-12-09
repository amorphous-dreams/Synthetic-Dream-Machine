/**
 * spirit-hum.test.ts: the landing hum answers from the lane's own Aftermath review (owed unless it leaves nothing owed).
 * The door rides a small fake; the review hand is a seam, so no test spawns the host tool.
 */
import { describe, expect, test } from "vitest";
import { landingHum } from "../src/commands/spirit-seat.js";
import type { SeatCard } from "../src/seat-card.js";

const card = { pet: "ferry", bearing: "ferry.seated.carries", stream: "ferry" } as SeatCard;
const root = "lar:///ha.ka.ba/memory/";

function house(opts: { invitation?: boolean; request?: boolean; plans: unknown[] }) {
  const plans = [...opts.plans];
  const door = async (_label: string, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    if (verb === "tiddler-get") {
      const title = String(args["title"]);
      const stands = title === `${root}aftermath-invitation/ferry` ? opts.invitation !== false : title === `${root}aftermath/ferry` ? opts.request !== false : false;
      return { tiddler: stands ? { fields: { "aftermath-status": "landed" }, hash: "sha256-x" } : null };
    }
    if (verb === "wiki-filter") return { titles: [JSON.stringify(plans.length > 1 ? plans.shift() : plans[0])] };
    return {};
  };
  return door;
}
const settled = { rows: [{ decision: "retain" }], stops: [], offers: [] };

describe("landing hum", () => {
  test("a landed lane whose review leaves nothing owed folds", async () => {
    expect(await landingHum({ door: house({ plans: [settled] }) }, card)).toBe("folded");
  });
  test("no invitation or no request answers owed", async () => {
    expect(await landingHum({ door: house({ invitation: false, plans: [settled] }) }, card)).toBe("owed");
    expect(await landingHum({ door: house({ request: false, plans: [settled] }) }, card)).toBe("owed");
  });
  test("a row awaiting a yes, an open stop or a pending offer stays owed", async () => {
    for (const plan of [{ rows: [{ decision: "review" }] }, { rows: [], stops: [{}] }, { rows: [], offers: [{}] }]) {
      expect(await landingHum({ door: house({ plans: [plan] }) }, card)).toBe("owed");
    }
  });
  test("an offer calls the review hand once, and the re-read decides", async () => {
    const calls: string[] = [];
    const review = async (lane: string, request: string, stream: string) => { calls.push(`${lane} ${request} ${stream}`); };
    const pending = { rows: [{ decision: "retain" }], offers: [{}] };
    expect(await landingHum({ door: house({ plans: [pending, settled] }) }, card, review)).toBe("folded");
    // The review hears the Spirit's one stream, its pet (never `#<n>`).
    expect(calls).toEqual([`ferry ${root}aftermath/ferry ferry`]);
    expect(await landingHum({ door: house({ plans: [pending, pending] }) }, card, review)).toBe("owed");
  });
  test("a failing door or review answers owed, never folded", async () => {
    expect(await landingHum({ door: async () => { throw new Error("door down"); } }, card)).toBe("owed");
    const review = async () => { throw new Error("tool refused"); };
    expect(await landingHum({ door: house({ plans: [{ rows: [], offers: [{}] }] }) }, card, review)).toBe("owed");
  });
});
