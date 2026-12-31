/** What a breath command writes rests by the front door: the real call reactor takes each plan and turns a private name (`commands/spirit/door.ts`). */
import { describe, expect, test } from "vitest";
import { islandLabelTitle } from "@lararium/mesh/island";
import { callRig, everywhere, rig, speaks } from "../../lararium-tw5/tests/door-rig.js";
import { homePlan } from "../src/commands/spirit/door.js";
import type { ParsedArgs } from "../src/parse-args.js";

const args = (options: Record<string, string> = {}): ParsedArgs => ({ command: "spirit", positional: [], options, flags: {} }) as unknown as ParsedArgs;
const me = { cap: everywhere, ...speaks("ana") };
const PAGE = "lar:///ha.ka.ba/shrine/spirit/pueo/owl.reads.night", WORDS = "[[beds|lar://shed/#Beds]] by lar://shed/", RESTS = "[[beds|lar://garden/#Beds]] by lar://shed/";
/** A house whose `garden` wiki its speaker calls "shed". */
const house = async () => {
  const forge = await rig({ as: "forge" }), garden = await rig({ as: "garden" }), r = await callRig({ wikis: { forge, garden } } as never);
  r.wiki.addTiddler({ title: islandLabelTitle("worn", "garden"), owner: "worn", slug: "garden", petname: "shed", space: "garden" });
  const run = (value: Record<string, unknown>, options?: Record<string, string>) => {
    const plan = homePlan(args(options), "tiddler-put", value);
    expect(plan.verb).toBe("call");
    return r.on("cli", String(plan.args["verb"]), plan.args["params"] as Record<string, unknown>, me);
  };
  return { r, forge, run };
};

describe("a breath command's words", () => {
  test("rest with the word others can open, in the home wiki and in another", async () => {
    const { r, forge, run } = await house();
    await run({ recipe: "default", title: PAGE, text: WORDS, create: true, fields: { breath: "om" } });
    expect(r.wiki.getTiddlerText(PAGE)).toBe(RESTS);
    expect(r.wiki.getTiddler(PAGE)!.fields["breath"]).toBe("om");
    await run({ recipe: "forge", title: PAGE, text: `${WORDS} there`, create: true });
    expect(forge.text(PAGE)).toBe(`${RESTS} there`);
    expect(r.wiki.getTiddlerText(PAGE), "the home page of that title stays").toBe(RESTS);
  });
  test("a tag rides beside the words, in the word the put card reads", async () => {
    const { r, run } = await house();
    await run({ recipe: "default", title: PAGE, text: "beans", tagsAdd: ["ash ready"] });
    expect(r.wiki.getTiddler(PAGE)!.fields.tags).toEqual(["ash ready"]);
  });
  test("a mark for another face's stream speaks the card's words; a mark at home rides alone", () => {
    const mark = { recipe: "default", title: PAGE, fields: { folded: "x" }, tagsAdd: ["ash-ready"] };
    expect(homePlan(args({ home: "ben" }), "tiddler-put", mark)).toMatchObject({ verb: "call", args: { params: { title: `ben:${PAGE}`, "tag-add": ["ash-ready"] } } });
    expect(homePlan(args(), "tiddler-put", mark)).toEqual({ verb: "tiddler-put", args: mark });
  });
});
