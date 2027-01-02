/**
 * A WEAR CLOSES NOTHING, so a full disk holds no wear back. Ana's disk fills while she writes in her garden, and Ben's face gets worn:
 * her garden keeps running, her words still read as hers, and they rest once the store takes words again.
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const WHY = "no space left on the device";
interface Answer { decision?: string; rested?: boolean }

describe("a wear on a full disk closes nothing", () => {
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

  test("Ana's unrested words outlast a wear of Ben's face and back, and rest with room", async () => {
    expect(await put("Page", "one")).toMatchObject({ rested: true });
    full = true;
    expect(await put("Late", "late words")).toMatchObject({ rested: false });
    expect(await put("Later", "later words")).toMatchObject({ rested: false });

    await two.wear(1);
    expect(two.vessel.wornOrdinal()).toBe(1);
    const asAna = (title: string): Promise<string> => two.call({ title: at(title) }, "get", 0);
    for (const [title, words] of [["Late", "late words"], ["Later", "later words"]] as const) expect(await asAna(title), "her words still read").toContain(words);

    full = false;
    await two.wear(0);
    expect(await put("Last", "last words"), "with room, a save rests again").toMatchObject({ rested: true });
    expect(await two.call({ title: at("Late") })).toContain("late words");
    expect(await two.call({ title: at("Later") })).toContain("later words");
  });
});
