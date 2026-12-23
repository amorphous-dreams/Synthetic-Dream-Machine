/** residency-handlers — the `residency` answer names each live grain's idleness in the stowage clock's own unit, never an instant. */
import { expect, test } from "vitest";
import { BagStowage } from "@lararium/mesh/bag-residency";
import { makeResidencyStatsReactor } from "../src/residency-handlers.js";

test("the answer counts what stands warm, held and cold", async () => {
  let rolls = 10;
  const residency = new BagStowage({ hotCap: 8, clock: () => rolls });
  await residency.touch("a"); await residency.pin("b"); residency.registerCold("c");
  residency.setSyncActive("a", true);
  rolls = 14;
  expect(await makeResidencyStatsReactor({ residency })({}, {} as never)).toEqual({ clockKind: "realm", pinned: ["b"], wela: [{ url: "a", idleFor: 4, syncActive: true }], anuCount: 1, hotCap: 8 });
  expect(new BagStowage().stats().clockKind).toBe("touches");
});
