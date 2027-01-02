/**
 * FACES LIGHT WITH NOBODY SEATED. Ana and Ben stand unlocked in a house whose door opens on the herm: no face got worn, none sits. Each
 * one reads and writes their own pages by naming the face that calls, and the herm answers for the place alone.
 */
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { clearDaemonMount } from "../../dist/src/node-vessel-identity.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const HERS = "lar:///ha.ka.ba/memory/ana-plants-corn", HIS = "lar:///ha.ka.ba/memory/ben-plants-beans";
let two: TwoFaces;
beforeAll(async () => { two = await standTwoFaces(); });
afterAll(async () => { await two?.close(); });

test("two unlocked faces light in a house nobody sits in, and each reads and writes their own pages", async () => {
  await two.wear(0);
  expect(await two.call({ title: HERS, text: "corn by the gate" }, "put")).toContain('"status":"done"');
  await two.wear(1);
  expect(await two.call({ title: HIS, text: "beans by the east wall" }, "put")).toContain('"status":"done"');
  await two.vessel.poolSettled();

  await two.restand(() => clearDaemonMount());
  expect(two.vessel.mountOrdinal(), "nobody sits").toBeNull();
  await vi.waitFor(() => { expect([...two.vessel.composedOrdinals()].sort()).toEqual([0, 1]); }, { timeout: 60_000 });
  expect(await two.call({ title: HERS }, "get", 0), "ana reads her own").toContain("corn by the gate");
  expect(await two.call({ title: HIS }, "get", 1), "ben reads his own").toContain("beans by the east wall");
  expect(await two.call({ title: HERS, text: "corn by the well" }, "put", 0), "ana writes her own").toContain('"status":"done"');
  expect(await two.call({ title: HERS }, "get", 0)).toContain("corn by the well");
});
