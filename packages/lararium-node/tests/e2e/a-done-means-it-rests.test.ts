/**
 * A DONE MEANS IT RESTS. Ana writes in her garden while the house's store refuses every word. Each act that would say done (a put, the
 * same put again, a delete, a rename) says that nothing rests, and why.
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { Hive } from "@lararium/keyhive/hive";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const WHY = "the test's store takes no word";
interface Answer { decision?: string; rested?: boolean; restCode?: string; restWhy?: string }

describe("a done means it rests", () => {
  let two: TwoFaces, refuses = false, seals = 0;
  const seal = Hive.prototype.seal;
  beforeAll(async () => {
    two = await standTwoFaces();
    await two.wear(0);
    for (const slug of ["herm", "crossroads", "daemon", "default"]) expect(JSON.stringify(await two.place("init-wiki", { slug })), `${slug} stands already, so no second one begins`).toContain("wiki-word-kept");
    await two.place("init-wiki", { slug: "garden" });
    vi.spyOn(Hive.prototype, "seal").mockImplementation(function (this: Hive, ...args) { seals++; return refuses ? Promise.reject(new Error(WHY)) : seal.apply(this, args); });
  });
  afterAll(async () => { vi.restoreAllMocks(); await two?.close(); });
  const ask = async (verb: string, params: Record<string, unknown>): Promise<Answer> => {
    const line = JSON.parse(await two.call(params, verb)) as { status: string; results: { summary: { output: Answer } } };
    expect(line.status).toBe("done");
    return line.results.summary.output;
  };

  test("every act over a store that refuses says so", async () => {
    const at = (title: string) => `lar://garden/#${title}`;
    for (const title of ["Page", "Leaf", "Seed"]) expect(await ask("put", { title: at(title), text: "one" })).toMatchObject({ decision: "put", rested: true });
    // What one save costs: one word sealed, and an act that finds its words standing seals none.
    seals = 0;
    expect((await ask("put", { title: at("Seed"), text: "two" })).rested).toBe(true);
    expect(seals).toBe(1);
    expect(await ask("put", { title: at("Seed"), text: "two" })).toMatchObject({ decision: "noop" });
    expect(seals).toBe(1);

    refuses = true;
    try {
      const unrested = { rested: false, restCode: "refused", restWhy: expect.stringContaining(WHY) };
      expect(await ask("put", { title: at("Page"), text: "words Ana trusts" })).toMatchObject({ decision: "put", ...unrested });
      expect(await ask("put", { title: at("Page"), text: "words Ana trusts" })).toMatchObject({ decision: "noop", ...unrested });
      expect(await ask("delete", { title: at("Leaf") })).toMatchObject({ decision: "removed", ...unrested });
      // A rename lands as one change or not at all, so the store's refusal ends the call by name.
      const renamed = await two.call({ title: at("Seed"), to: at("Tree") }, "rename");
      expect(renamed).toContain(WHY);
      expect(renamed).not.toContain('"status":"done"');
    } finally { refuses = false; }
  });

  test("once the store takes words again, the next save rests, and so do the ones it refused, for either face", async () => {
    const at = (title: string) => `lar://garden/#${title}`;
    // The store above healed with words still owed. One new save, and nobody sends the old ones again.
    expect(await ask("put", { title: at("Next"), text: "after the disk had room" })).toMatchObject({ decision: "put", rested: true });
    seals = 0;
    expect(await ask("put", { title: at("Page"), text: "words Ana trusts" })).toMatchObject({ decision: "noop" });
    expect(seals, "the refused save rested with the next one").toBe(0);
    // Her garden closes whole and opens from its store: every save reads back.
    await two.wear(1);
    await two.wear(0);
    const read = async (title: string): Promise<string> => await two.call({ title: at(title) }, "get");
    expect(await read("Page")).toContain("words Ana trusts");
    expect(await read("Next")).toContain("after the disk had room");
    expect(await read("Leaf")).not.toContain('"text":"one"');
  });
});
