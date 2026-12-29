/** line-waits: an ask that waits for the seat on an open line ends as a composition begins, so no close waits on an ask that waits on it. */
import { describe, expect, test } from "vitest";
import { lineWaits } from "../src/line-waits.js";

describe("an ask on an open line", () => {
  test("ends as a composition begins, and a close that waits on every open line then goes through", async () => {
    const lines = lineWaits();
    let closed!: () => void;
    // The chain the seat's turns share: the composition holds it until it closed, and it closes once the line has its answer.
    const chain = new Promise<void>((resolve) => { closed = resolve; });
    const ask = lines.hold(() => chain);
    lines.falls();
    await expect(ask).rejects.toThrow(/^vessel-composing/);
    closed();
    await chain;
  });
  test("refuses while a composition runs, runs nothing, and waits again once the vessel stands", async () => {
    const lines = lineWaits();
    let ran = 0;
    lines.falls();
    await expect(lines.hold(async () => { ran += 1; })).rejects.toThrow(/^vessel-composing/);
    expect(ran).toBe(0);
    lines.stands();
    expect(await lines.hold(async () => "seated")).toBe("seated");
  });
  test("an ask's own refusal reaches its caller", async () => {
    await expect(lineWaits().hold(async () => { throw new Error("face-not-seated: torn"); })).rejects.toThrow(/^face-not-seated/);
  });
});
