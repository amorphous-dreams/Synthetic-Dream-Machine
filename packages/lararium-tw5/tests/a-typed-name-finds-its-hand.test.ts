/** A name typed at a door becomes its key before the call picks a wiki, by the speaking face's own book; no other wiki ever meets the name. */
import { describe, expect, test } from "vitest";
import { callRig, everywhere, refusalOf, rig, speaks } from "./door-rig.js";
import { namesTurned } from "../src/typed-names.js";

const TITA = "bf7c7adfb525", SAM = "81b0e2c8ae58", SAM2 = "140ae733af31", me = { cap: everywhere, ...speaks("ana") };
const BOOK: Record<string, string[]> = { Tita: [TITA], "Aunt Tita": [TITA], Sam: [SAM2, SAM] }, keysOf = (name: string): string[] => BOOK[name] ?? [];

describe("where a name reads as a hand", () => {
  test.each([
    [{ filter: "[modifier[Tita]] [!creator[Aunt Tita]tag[Tita]]" }, { filter: `[modifier[${TITA}]] [!creator[${TITA}]tag[Tita]]` }],
    [{ filter: "[field:modifier[Tita]has[modifier]]" }, { filter: `[field:modifier[${TITA}]has[modifier]]` }],
    [{ filter: "[last-modifier[Tita]] [modifier<who>] [modifier[steward]]" }, null],
    [{ title: "Draft of 'it's by the door' by Tita #0a1b2c3d" }, { title: `Draft of 'it's by the door' by ${TITA} #0a1b2c3d` }],
    [{ title: "Tita", text: "by Tita, modifier[Tita]" }, null],
    [{ title: "Soup", fields: { modifier: "Tita", caption: "Tita" } }, { title: "Soup", fields: { modifier: TITA, caption: "Tita" } }],
    [{ title: "Soup", fields: '{"creator":"Tita"}' }, { title: "Soup", fields: `{"creator":"${TITA}"}` }],
    [{ filter: "[modifier[Tita]]", fields: "title,modifier" }, { filter: `[modifier[${TITA}]]`, fields: "title,modifier" }],
  ])("%j", (typed, meant) => {
    const read = namesTurned(typed, keysOf);
    if (meant === null) expect(read).toBe(typed); else expect(read).toEqual(meant);
  });
});

describe("at the doors", () => {
  const named = async (wears?: boolean) => {
    const forge = await rig({ as: "forge" }), r = await callRig({ wikis: { forge }, ...(wears === undefined ? {} : { source: { wearsBook: () => wears } }) } as never);
    for (const [key, name] of [[TITA, "Tita"], [SAM, "Sam"], [SAM2, "Sam"]]) r.wiki.addTiddler({ title: `$:/lares/names/${key}`, text: name });
    for (const wiki of [r.wiki, forge.wiki]) { wiki.addTiddler({ title: "lar:///t/soup", modifier: TITA, text: "stew" }); wiki.addTiddler({ title: "lar:///t/bread", modifier: SAM, text: "rye" }); }
    return { r, forge };
  };

  test("a filter asks by name here and in another wiki, whose own store holds no book", async () => {
    const { r, forge } = await named();
    for (const title of [undefined, "lar://forge/"]) expect((await r.call("get", { filter: "[all[tiddlers]modifier[Tita]]", ...(title ? { title } : {}) }, me) as { titles?: unknown }).titles, title ?? "here").toEqual(["lar:///t/soup"]);
    expect(forge.wiki.filterTiddlers("[all[tiddlers]prefix[$:/lares/names/]]")).toEqual([]);
  });

  test("a name two hands share refuses and says both keys", async () => {
    const { r } = await named(), refused = await refusalOf(r.call("get", { filter: "[modifier[Sam]]" }, me));
    expect([refused.reason, refused.detail]).toEqual(["name-shared", `your book gives the name Sam to 2 hands: ${SAM2}, ${SAM}; say the key you mean`]);
  });

  test("another face's call never reads this face's book, whatever id this wiki wears", async () => {
    const ask = async (wears: boolean | undefined) => { const { r } = await named(wears); return (await r.call("get", { filter: "[all[tiddlers]modifier[Tita]]" }, me) as { titles?: unknown }).titles; };
    expect([await ask(undefined), await ask(true), await ask(false)]).toEqual([["lar:///t/soup"], ["lar:///t/soup"], []]);
  });
});
