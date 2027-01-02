import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); await vi.waitFor(() => expect(two.vessel.composedOrdinals()).toContain(0), { timeout: 60_000 }); });
afterAll(async () => { await two?.close(); });

test("a named locked face refuses reads, writes and acts while another face stays lit", async () => {
  await two.wear(0);
  await two.dropKey(1);
  await vi.waitFor(() => {
    expect(two.vessel.backupDoor.lit(1)).toBe(false);
    expect(two.vessel.faceLife.state(1).kind).not.toBe("closing");
  }, { timeout: 60_000 });
  for (const [verb, params] of [["get", { title: "lar:///locked-test" }], ["put", { title: "lar:///locked-test", text: "must not land" }], ["circle-add", { name: "must-not-land" }]] as const) {
    const answer = await two.call(params, verb, 1);
    expect(answer, verb).toMatch(/face-(?:not-open|dark|closing)/);
    expect(answer, verb).toMatch(/h1/);
  }
  expect(await two.call({ title: "lar:///locked-test" }, "get", 0)).not.toContain("must not land");
});

test("a locked h0 refuses by name when h1 remains lit", async () => {
  await two.openKeys();
  await vi.waitFor(() => expect(two.vessel.composedOrdinals()).toContain(1), { timeout: 60_000 });
  await two.wear(1);
  await two.dropKey(0);
  await vi.waitFor(() => {
    expect(two.vessel.backupDoor.lit(0)).toBe(false);
    expect(two.vessel.faceLife.state(0).kind).not.toBe("closing");
  }, { timeout: 60_000 });
  for (const [verb, params] of [["get", { title: "lar:///locked-test-0" }], ["put", { title: "lar:///locked-test-0", text: "must not land in h1" }], ["circle-add", { name: "must-not-land-in-h1" }]] as const) {
    const answer = await two.call(params, verb, 0);
    expect(answer, verb).toMatch(/face-(?:not-open|dark|closing)/);
    expect(answer, verb).toMatch(/h0/);
  }
  expect(await two.call({ title: "lar:///locked-test-0" }, "get", 1)).not.toContain("must not land in h1");
});
