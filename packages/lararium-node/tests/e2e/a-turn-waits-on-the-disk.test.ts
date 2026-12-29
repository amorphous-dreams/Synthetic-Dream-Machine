/**
 * A TURN WAITS ON THE DISK. Ana's disk fills while she writes in her garden, and she takes the seat for her face. The turn would close
 * the garden's worker, which alone holds her words: so it names the wiki and its titles, closes nothing, and goes through once the store
 * takes words again.
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const WHY = "no space left on the device";
interface Answer { decision?: string; rested?: boolean }

describe("a turn that would close a worker waits on the disk", () => {
  let two: TwoFaces, full = false;
  const seal = Hive.prototype.seal;
  beforeAll(async () => {
    two = await standTwoFaces();
    await two.wear(0);
    await two.place("init-wiki", { slug: "garden" });
    vi.spyOn(Hive.prototype, "seal").mockImplementation(function (this: Hive, ...args) { return full ? Promise.reject(new Error(WHY)) : seal.apply(this, args); });
  });
  afterAll(async () => { vi.restoreAllMocks(); await two?.close(); });
  const at = (title: string): string => `lar://garden/#${title}`;
  const put = async (title: string, text: string): Promise<Answer> => (JSON.parse(await two.call({ title: at(title), text }, "put")) as { results: { summary: { output: Answer } } }).results.summary.output;

  test("Ana hears which wiki holds which titles, nothing closes, and the same turn goes through later", async () => {
    expect(await put("Page", "one")).toMatchObject({ rested: true });
    expect([two.vessel.wornOrdinal(), two.vessel.mountOrdinal()], "Ana wears her face beside Ben's seat").toEqual([0, 1]);
    full = true;
    expect(await put("Late", "late words")).toMatchObject({ rested: false });
    expect(await put("Later", "later words")).toMatchObject({ rested: false });

    const held = await two.vessel.seatWorn();
    expect(held).toMatchObject({ turned: false });
    const said = (held as { refused: string }).refused;
    for (const word of ["garden", '"Late"', '"Later"', WHY]) expect(said).toContain(word);
    expect(said).not.toContain('"Page"');
    expect([two.vessel.wornOrdinal(), two.vessel.mountOrdinal()], "nothing moved").toEqual([0, 1]);
    expect(await two.call({ title: at("Late") }), "her words still read").toContain("late words");

    full = false;
    expect(await two.vessel.seatWorn()).toEqual({ turned: true });
    expect(two.vessel.mountOrdinal()).toBe(0);
    expect(await two.call({ title: at("Late") })).toContain("late words");
    expect(await two.call({ title: at("Later") })).toContain("later words");
  });
});
