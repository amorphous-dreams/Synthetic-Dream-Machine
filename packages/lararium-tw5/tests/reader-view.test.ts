/**
 * One view stands per wiki and reach: readers of one reach share it, readers of two never do, and a page that moves leaves it at once.
 */
import { describe, expect, test } from "vitest";
import { floorBagOfTiddlers } from "@lararium/mesh/floor-bag";
import { floorEnvelopeBytes } from "@lararium/mesh/floor-envelope";
import { FLEETING, viewOfReach, weighReach } from "../src/reader-view.js";
import { makeCarrierActReactor, readerViewOf } from "../src/tiddler-verbs.js";
import { DAEMON, PERSONAL, ctx, everywhere, only, rig, type By } from "./door-rig.js";

describe("a reader's view", () => {
  test("stands for every reader of one reach, and never for a reader of another", async () => {
    const r = await rig({ personal: true });
    await r.seat(PERSONAL, { title: "Diary", text: "the hidden words" });
    const view = async (by: By) => (await readerViewOf(r.opts, { recipe: "default" }, ctx(by), "msg")).view;
    const words = async (by: By) => JSON.stringify(await r.render({ text: "said: {{Diary}}" }, by));
    // The wider reader warms its view first, so a view shared across reaches would hand its words on.
    expect(await words(everywhere)).toContain("the hidden words");
    expect(await words(only)).not.toContain("the hidden words");
    expect(await words(everywhere)).toContain("the hidden words");
    expect(await view(everywhere)).toBe(await view(everywhere));
    expect(await view(only)).not.toBe(await view(everywhere));
    // One hand that loses a bag reads by its new reach at its very next call.
    let may = true;
    const turning: By = async (_access, bag) => (bag === DAEMON || may ? { ok: true } : { ok: false, reason: "no-grant" });
    expect(await words(turning)).toContain("the hidden words");
    may = false;
    expect(await words(turning)).not.toContain("the hidden words");
  });

  test("lets go of what moved: a text, a tag, a macro and a deleted page read as they stand now", async () => {
    const r = await rig();
    const say = async () => JSON.stringify(await r.render({ text: "<<greet>> {{Other}} <$list filter='[tag[warm]]'/>" }, everywhere));
    r.wiki.addTiddler({ title: "Greeting", tags: "$:/tags/Macro", text: "\\define greet() hello", "$origin-bag": DAEMON });
    expect(await say()).toMatch(/hello.*untagged/);
    r.wiki.addTiddler({ title: "Greeting", tags: "$:/tags/Macro", text: "\\define greet() aloha", "$origin-bag": DAEMON });
    r.wiki.addTiddler({ title: "Other", text: "moved words", tags: "warm", "$origin-bag": DAEMON });
    expect(await say()).toMatch(/aloha.*moved words.*Other/);
    r.wiki.deleteTiddler("Other");
    expect(await say()).not.toMatch(/moved words|Other/);
  });

  test("keeps nothing an act only rehearsed, and an act reads its own write", async () => {
    const r = await rig();
    const act = (text: string, dry?: string) => {
      r.wiki.addTiddler({ title: "$:/acts/try", text, "$origin-bag": DAEMON });
      return makeCarrierActReactor(r.opts)({ recipe: "default", act: "$:/acts/try", ...(dry ? { dry } : {}) }, ctx(everywhere));
    };
    const tagged = async () => (await r.filter({ filter: "[tag[tried]]" }, everywhere))["titles"];
    const write = '<$action-setfield $tiddler="Tried" tags="tried" text="pretend"/>';
    const reads = '<$action-setfield $tiddler="Seen" text={{{ [tag[tried]join[ ]] }}}/>';
    expect(await tagged()).toEqual([]);
    // This act draws the page it just rewrote, so its rehearsal parses words that never land.
    await act('<$action-createtiddler $basetitle="Other" $overwrite="yes" text="pretend"><$let page=<<createTiddler-title>>><$transclude $tiddler=<<page>>/></$let></$action-createtiddler>', "summary");
    expect(JSON.stringify(await r.render({ text: "said: {{Other}}" }, everywhere))).toContain("untagged");
    await act(write);
    await act(reads);
    expect(r.text("Seen")).toBe("Tried");
    expect(await tagged()).toEqual(["Tried"]);
  });

  test("a wiki made for one call keeps no view and hangs no listener on the wiki beneath it", async () => {
    const { wiki } = await rig();
    const hearing = () => (Reflect.get(wiki, Symbol.for("lararium.wiki-changes")) as Set<unknown> | undefined)?.size ?? 0;
    const visit = async () => {
      const passing = Object.assign(Object.create(wiki), { [FLEETING]: true }) as typeof wiki;
      return viewOfReach(passing, await weighReach(passing, DAEMON, async () => true, false), null);
    };
    const before = hearing();
    expect(await visit()).not.toBe(await visit());
    expect(hearing()).toBe(before);
  });

  test("a draw carries every word it reads, though the wiki holds a header alone", async () => {
    const names = ["Law", "Deep", "Lost"];
    const records = Object.fromEntries(names.map((n) => [n, { tiddler: { title: n, text: n === "Law" ? "Deep" : `the words of ${n}` } }])) as unknown as Parameters<typeof floorBagOfTiddlers>[1];
    const cidOf = floorBagOfTiddlers("lararium", records).cidOf;
    const opened: string[] = [];
    const r = await rig();
    Object.assign(r.opts, { resolveByCid: async (cid: string) => {
      const name = names.find((n) => cidOf(n) === cid)!;
      opened.push(name);
      return name === "Lost" ? null : floorEnvelopeBytes(records[name]!);
    } });
    for (const n of names) r.wiki.addTiddler({ title: n, "$floor-cid": cidOf(n)!, _is_skinny: "", "$origin-bag": DAEMON });
    const say = async (text: string) => String((await r.render({ text }, everywhere) as { text: string }).text);
    // The second name reads only once the first one's words arrive.
    const both = "<$text text={{{ [[Law]get[text]get[text]] }}}/>";
    expect(await say(both)).toBe("the words of Deep");
    expect(await say(both)).toBe("the words of Deep");
    expect(opened).toEqual(["Law", "Deep"]);
    expect(await say("({{Deep}}) [<$text text={{{ [[Lost]get[text]] }}}/>]")).toBe("(the words of Deep) []");
    // A header that moves takes its old words with it.
    r.wiki.addTiddler({ title: "Law", text: "Lost", "$origin-bag": DAEMON });
    expect(await say("{{Law}}")).toBe("Lost");
  });
});
