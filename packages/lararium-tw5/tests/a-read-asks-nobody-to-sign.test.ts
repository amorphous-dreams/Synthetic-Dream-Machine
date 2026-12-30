/** Whom an asker signs as crosses with a verb that signs or names them (`signerFor`); a plain read waits on no seat for it. */
import { expect, test } from "vitest";
import { signerFor } from "../src/verb-dispatcher.js";

test("a write, a letter and a card ask whom they sign as; a plain read never does, by its own verb or by a call's word", async () => {
  const asked: string[] = [], signs = async (slug: string): Promise<string> => { asked.push(slug); return `id in ${slug}`; };
  const call = (verb: string) => ["call", { verb, params: { title: "x" } }] as const;
  for (const [verb, args] of [["tiddler-get", {}], ["wiki-filter", {}], ["wiki-render", { title: "x" }], call("get"), call("lar:///engine.filter.pages")] as const) {
    expect([verb, await signerFor(verb, args, signs)("camp")]).toEqual([verb, null]);
  }
  expect(asked).toEqual([]);
  for (const [verb, args] of [["tiddler-put", {}], ["wiki-render", { variables: {} }], call("put"), call("msg"), call("face.spirit.breathes")] as const) {
    expect([verb, await signerFor(verb, args, signs)("camp")]).toEqual([verb, "id in camp"]);
  }
});

test("an answer that fails ends a write by its own words, and leaves a drawn page nameless", async () => {
  const fails = async (): Promise<never> => { throw new Error("no seat reads"); };
  await expect(signerFor("tiddler-put", {}, fails)("camp")).rejects.toThrow("no seat reads");
  expect(await signerFor("wiki-render", { variables: {} }, fails)("camp")).toBeNull();
});
