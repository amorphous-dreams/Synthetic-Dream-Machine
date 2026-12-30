/**
 * ONE WIKI SAVES INTO ANOTHER BY THE PUT AND DELETE CARDS (`@lararium/mesh/crossing/call`, lar:///ha.ka.ba/course/one-channel-between-wikis).
 * The far wiki lands the save at the reading the hand began from, so its own store keeps both hands' words.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { landed, leaveCall, renameCall, saveCall, type CrossingCall } from "@lararium/mesh/crossing/call";
import { seatShore } from "../src/island-recipe.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { CANON, MEME, callRig, doorOver, everywhere, idOf, memeText, rig, speaks, type CallRig } from "./door-rig.js";
import { placeMeme, wikiMemeSink } from "../src/place-meme.js";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { canonBag as CANON_THERE, personalBag, shore, stopShores, workingBag } from "./wiki-shore-rig.js";

const SOUP = "lar://camp/#Soup";

describe.skipIf(wikiSkip)(`a save that crosses${skipNote}`, () => {
  let here: CallRig, camp: Awaited<ReturnType<typeof shore>>;
  const say = (call: CrossingCall) => here.call(call.word, call.params, { cap: everywhere });
  /** The copy a page shows, and the heads its layer stood at. */
  const fields = (title: string) => camp.fields(title) as Record<string, string>;
  const read = () => { const { title: _name, ...held } = fields("Soup"); return { fields: held, heads: camp.composite.storeForBag(workingBag)!.headsNow!()! }; };
  beforeEach(async () => {
    camp = await shore({ canon: [{ title: "Shared", text: "everybody's" }], working: [{ title: "Soup", text: "one\ntwo\nthree", caption: "ours", serves: "4" }] });
    seatShore(camp.engine, camp.adaptor);
    camp.composite.addLayer({ bagId: CANON, store: new MemoryTiddlerStore(CANON), writable: true, defaultWritable: false }, 0);
    here = await callRig({ wikis: { camp: { engine: camp.engine, wiki: camp.wiki, composite: camp.composite, landed: camp.rest } as never } });
  });
  afterEach(stopShores);

  test("two hands on two lines and two fields: both stand in the far wiki, and none of it rests here", async () => {
    const began = read();
    camp.type("Soup", { text: "one, theirs\ntwo\nthree", caption: "theirs" }); await camp.rest();
    const { serves: _gone, ...kept } = began.fields;
    expect(await say(saveCall({ address: SOUP, fields: { ...kept, text: "one\ntwo\nthree, mine", taste: "salt" }, began }))).toMatchObject({ decision: "put" });
    expect([camp.says("Soup"), fields("Soup")]).toEqual(["one, theirs\ntwo\nthree, mine", expect.objectContaining({ caption: "theirs", taste: "salt" })]);
    expect(fields("Soup")).not.toHaveProperty("serves");
    expect([here.stands(SOUP), here.stands("Soup")]).toEqual([false, false]);
  });

  test("two hands that add a line after one line from one reading: the page keeps the later, and the other's words rest as a draft there", async () => {
    const began = read(), added = (line: string) => saveCall({ address: SOUP, fields: { ...began.fields, text: `one\n${line}\ntwo\nthree` }, began });
    expect(await say(added("mine"))).toMatchObject({ decision: "put" });
    const second = await say(added("yours")); await camp.rest();
    expect(second["covered"], "the answer names what it covered").toBeDefined();
    const kept = camp.wiki.allTitles().filter((title) => title.startsWith("Draft")).map((title) => camp.says(title));
    expect([camp.says("Soup"), ...kept]).toEqual(["one\nyours\ntwo\nthree", "one\nmine\ntwo\nthree"]);
  });

  test("a page typed before anybody read the far wiki lands where none stands, and moves nothing where one does", async () => {
    expect(await say(saveCall({ address: "lar://camp/#Bread", fields: { text: "rye" } }))).toMatchObject({ decision: "put" });
    expect(await say(saveCall({ address: SOUP, fields: { text: "typed blind" } }))).toMatchObject({ decision: "exists" });
    expect([camp.says("Bread"), camp.says("Soup")]).toEqual(["rye", "one\ntwo\nthree"]);
  });

  test("a page that holds this wiki's id sends it to no other: the far wiki signs a new page, its sections and an edit by the id it knows", async () => {
    const home = idOf("writer"), there = idOf("writer", /wikis\/([^/]+)\//.exec(workingBag)![1]), stamps = { modifier: home, creator: home };
    const signed = (call: CrossingCall) => here.call(call.word, call.params, { cap: everywhere, ...speaks("writer") });
    const hands = (title: string) => { const { creator, modifier } = fields(title); return { creator, modifier }; };
    await signed(saveCall({ address: "lar://camp/#Bread", fields: { text: "rye", ...stamps } })); await camp.rest();
    expect(hands("Bread")).toEqual({ creator: there, modifier: there });
    const root = MEME.replace("lar:///", "lar://camp/");
    await signed(saveCall({ address: root, fields: { text: memeText(["a"]), type: "text/memetic-wikitext+tiddlywiki", ...stamps } })); await camp.rest();
    expect([hands(MEME), hands(`${MEME}#/a`)]).toEqual([{ creator: there, modifier: there }, { creator: undefined, modifier: undefined }]);
    const file = memeText(["a"], undefined, `${MEME}-from-a-file`).replace("uri-path", `modifier = "${home}"\ncreator = "${home}"\nuri-path`);
    expect(file, "the file names this wiki's id").toContain(home);
    await signed(saveCall({ address: `${root}-from-a-file`, fields: { text: file } })); await camp.rest();
    expect(hands(`${MEME}-from-a-file`)).toEqual({ creator: there, modifier: there });
    await signed(saveCall({ address: SOUP, fields: { ...read().fields, text: "mine", ...stamps }, began: read() })); await camp.rest();
    expect(hands("Soup")).toEqual({ creator: undefined, modifier: there });
    for (const title of camp.wiki.allTitles()) expect(JSON.stringify(camp.fields(title) ?? {})).not.toContain(home);
  });

  test("a save sent again under its own word lands once, whatever another hand did to those lines since", async () => {
    const began = read(), sent = saveCall({ address: SOUP, once: "a1", fields: { ...began.fields, text: "one\ntwo\nthree, mine\nfour" }, began });
    expect(await say(sent)).toMatchObject({ decision: "put", bag: workingBag });
    camp.type("Soup", { text: "one, theirs\ntwo" }); await camp.rest();
    expect(await say(sent)).toMatchObject({ decision: "noop", already: "once:a1" });
    expect([camp.says("Soup"), camp.wiki.allTitles().filter((title) => title.startsWith("Draft"))]).toEqual(["one, theirs\ntwo", []]);
    expect(await say(saveCall({ address: SOUP, once: "a2", fields: { ...began.fields, serves: "6" }, began }))).toMatchObject({ decision: "put" });
    expect([camp.says("Soup"), camp.fields("Soup")]).toEqual(["one, theirs\ntwo", expect.objectContaining({ serves: "6" })]);
  });

  describe("a card older than the page's code, which names none of a crossing's own words", () => {
    const CARDS = ["lar:///engine.record.puts", "lar:///engine.record.removes", "lar:///engine.record.renames"];
    beforeEach(() => {
      let aged = 0;
      for (const { wiki } of [here, camp]) for (const title of wiki.allTitles()) {
        if (!CARDS.some((card) => title === card || title.startsWith(`${card}#`))) continue;
        const held = wiki.getTiddler(title)!.fields, text = String(held["text"] ?? "");
        const older = text.split("\n").filter((line) => !/entity=`arg` name=`(once|whole|base|family)`/.test(line)).join("\n");
        if (older !== text) { aged++; wiki.addTiddler({ ...held, text: older }); }
      }
      expect(aged, "CONTROL: the cards got older").toBeGreaterThan(0);
    });

    test("the save lands, sent again it lands once, and a later hand's line stays", async () => {
      const began = read(), sent = saveCall({ address: SOUP, once: "o1", fields: { ...began.fields, text: "one\ntwo\nthree, mine" }, began });
      camp.type("Soup", { text: "one, theirs\ntwo\nthree" }); await camp.rest();
      expect(await say(sent)).toMatchObject({ decision: "put", bag: workingBag });
      expect(await say(sent)).toMatchObject({ decision: "noop", already: "once:o1" });
      expect(camp.says("Soup")).toBe("one, theirs\ntwo\nthree, mine");
    });

    test("a field the hand let go leaves, and a delete goes from the reading it began at", async () => {
      const { fields: { caption: _gone, ...kept }, heads } = read();
      await say(saveCall({ address: SOUP, once: "o2", fields: kept, began: { heads } }));
      expect(camp.fields("Soup")).not.toHaveProperty("caption");
      expect(await say(leaveCall(SOUP, { after: "o2" }, undefined, "o3"))).toMatchObject({ decision: "removed" });
    });

    test("a word no crossing speaks refuses by name still, and so does another act's own", async () => {
      await expect(here.call("put", { title: SOUP, text: "x", onse: "o4" }, { cap: everywhere })).rejects.toMatchObject({ reason: "param-unknown" });
      await expect(here.call("delete", { title: SOUP, whole: "true" }, { cap: everywhere })).rejects.toMatchObject({ reason: "param-unknown" });
      expect(camp.says("Soup")).toBe("one\ntwo\nthree");
    });
  });

  test("a delete stands on the hand's save before it: a later hand's edit waits as a draft the answer names", async () => {
    const began = read(), first = { ...began.fields, text: "one\ntwo\nthree, mine" };
    await say(saveCall({ address: SOUP, once: "d1", fields: first, began }));
    camp.type("Soup", { text: "one, theirs\ntwo\nthree, mine" }); await camp.rest();
    const gone = await say(leaveCall(SOUP, { after: "d1" }, undefined, "d2"));
    expect(gone).toMatchObject({ decision: "removed" });
    await camp.rest();
    const { draftTitle } = gone["covered"] as { draftTitle: string };
    expect([camp.held("working", "Soup"), camp.says("Soup"), camp.says(draftTitle)]).toEqual([null, null, "one, theirs\ntwo\nthree, mine"]);
    await expect(say(leaveCall(SOUP, { after: "never" }))).rejects.toMatchObject({ reason: "base-unlanded" });
  });

  test("a second save stands on the first by its word, over another hand's edit the writer never heard", async () => {
    const began = read(), first = { ...began.fields, text: "one\ntwo\nthree, mine" }, second = { ...first, text: "one\ntwo\nthree, mine\nfour, mine" };
    const next = saveCall({ address: SOUP, once: "c2", fields: second, began: { after: "c1" } });
    await expect(say(next), "the first never came").rejects.toMatchObject({ reason: "base-unlanded" });
    await say(saveCall({ address: SOUP, once: "c1", fields: first, began }));
    camp.type("Soup", { text: "one, theirs\ntwo\nthree, mine" }); await camp.rest();
    expect(await say(next)).toMatchObject({ decision: "put" });
    expect([camp.says("Soup"), camp.wiki.allTitles().filter((title) => title.startsWith("Draft"))]).toEqual(["one, theirs\ntwo\nthree, mine\nfour, mine", []]);
  });

  test("a writer lets its copy go only where the far wiki says the words stand and rest", () => {
    const said = (answer: Record<string, unknown>) => landed({ status: "answered", answer });
    expect([said({ decision: "put", rested: true }), said({ decision: "noop" }), said({ decision: "removed" }), said({ decision: "renamed" })]).toEqual([true, true, true, true]);
    expect([said({ decision: "put", rested: false }), said({ decision: "exists" }), said({ decision: "conflict" }), landed({ status: "refused", reason: "cap-denied" })]).toEqual([false, false, false, false]);
  });

  test("a delete sent again takes nothing a later hand made", async () => {
    const leave = leaveCall(SOUP, read(), undefined, "b1");
    expect(await say(leave)).toMatchObject({ decision: "removed" });
    camp.type("Soup", { text: "cooked anew" }); await camp.rest();
    expect(await say(leave)).toMatchObject({ already: "once:b1" });
    expect(camp.says("Soup")).toBe("cooked anew");
  });

  /** A copy of Soup above the shared one, and the heads its own layer stands at. */
  const onTop = async () => { await camp.seat("personal", [{ title: "Soup", text: "on top\ntwo" }]); await camp.rest(); return top(); };
  const top = () => ({ fields: {}, heads: camp.composite.storeForBag(personalBag)!.headsNow!()! });

  test("two hands delete the one copy both show: the second takes nothing from the layer beneath, and says which page stays", async () => {
    const began = await onTop();
    expect(await say(leaveCall(SOUP, began, undefined, "t1"))).toMatchObject({ decision: "removed", shows: workingBag }); await camp.rest();
    const second = await say(leaveCall(SOUP, began, undefined, "t2")); await camp.rest();
    expect(second).toMatchObject({ decision: "absent", left: personalBag, shows: workingBag });
    expect(second, "the page stands, so nothing says it misses").not.toHaveProperty("miss");
    expect([camp.held("personal", "Soup"), camp.held("working", "Soup")]).toEqual([null, "one\ntwo\nthree"]);
    expect(await say(leaveCall(SOUP, read(), undefined, "t3")), "a delete that read the page beneath takes it").toMatchObject({ decision: "removed" }); await camp.rest();
    expect(camp.held("working", "Soup")).toBeNull();
  });

  test("a page hides by the base its own read gave, and after somebody else's delete took the copy above it", async () => {
    const hide = (title: string, base: string) => here.call("delete", { title, base, way: "kapae" }, { cap: everywhere });
    const base = /heads:[0-9a-f,]+/.exec(JSON.stringify(await here.call("get", { title: "lar://camp/#Shared" }, { cap: everywhere })))![0];
    expect(await hide("lar://camp/#Shared", base)).toMatchObject({ decision: "removed" }); await camp.rest();
    expect([camp.says("Shared"), camp.held("canon", "Shared")]).toEqual([null, "everybody's"]);
    const began = await onTop();
    await say(leaveCall(SOUP, began, undefined, "h1")); await camp.rest();
    expect(await hide(SOUP, `heads:${began.heads.join(",")}`)).toMatchObject({ decision: "removed" }); await camp.rest();
    expect(camp.says("Soup")).toBeNull();
  });

  test("a delete that read the page beneath takes that one, and leaves the copy above that its hand never read", async () => {
    const own = await callRig({ wikis: { "shore-road": { engine: camp.engine, wiki: camp.wiki, composite: camp.composite, landed: camp.rest } as never } });
    const began = read(); await onTop();
    const { word, params } = leaveCall("lar://shore-road/#Soup", began, undefined, "u1");
    expect(await own.call(word, params, { cap: everywhere })).toMatchObject({ decision: "removed", shows: personalBag }); await camp.rest();
    expect([camp.held("personal", "Soup"), camp.held("working", "Soup"), camp.says("Soup")]).toEqual(["on top\ntwo", null, "on top\ntwo"]);
  });

  test("a delete of a copy above, sent again after its answer went astray, takes nothing from the layer beneath", async () => {
    await onTop();
    const leave = leaveCall(SOUP, undefined, undefined, "r1");
    expect(await say(leave)).toMatchObject({ decision: "removed" }); await camp.rest();
    expect(await say(leave)).toMatchObject({ already: "once:r1" }); await camp.rest();
    expect(camp.held("working", "Soup")).toBe("one\ntwo\nthree");
  });

  test("a delete of a copy above names the edit its hand never read there, and stands on that hand's own save there", async () => {
    const began = await onTop();
    camp.type("Soup", { text: "on top, newer\ntwo" }); await camp.rest();
    expect(camp.held("personal", "Soup"), "the edit rests where its page lives").toBe("on top, newer\ntwo");
    const gone = await say(leaveCall(SOUP, began, undefined, "n1")); await camp.rest();
    const kept = camp.wiki.filterTiddlers("[all[tiddlers]field:draft.of[Soup]]").map((title) => camp.says(title));
    expect((gone["covered"] as { draftTitle: string }).draftTitle, "the answer names the draft").toBe(camp.wiki.filterTiddlers("[all[tiddlers]field:draft.of[Soup]]")[0]);
    expect([camp.held("personal", "Soup"), camp.says("Soup"), kept], "the page beneath shows, and the unread words wait beside it").toEqual([null, "one\ntwo\nthree", ["on top, newer\ntwo"]]);
  });

  test("a delete follows its hand's own save into the layer that took it", async () => {
    const began = await onTop();
    expect(await say(saveCall({ address: SOUP, once: "s1", fields: { text: "on top\ntwo, mine" }, began }))).toMatchObject({ decision: "put", bag: personalBag }); await camp.rest();
    expect(await say(leaveCall(SOUP, { after: "s1" }, undefined, "s2"))).toMatchObject({ decision: "removed" }); await camp.rest();
    expect([camp.held("personal", "Soup"), camp.held("working", "Soup")]).toEqual([null, "one\ntwo\nthree"]);
  });

  test("a whole tiddler that says what stands moves nothing, whatever stamps it bears; a delete takes the far page", async () => {
    const began = read();
    expect(await say(saveCall({ address: SOUP, fields: { ...began.fields, modified: "20200101000000000", modifier: "somebody" }, began }))).toMatchObject({ decision: "noop" });
    expect(await say(leaveCall(SOUP, began))).toMatchObject({ decision: "removed" });
    expect(camp.wiki.getTiddler("Soup") !== undefined).toBe(false);
  });

  test("the far wiki renames its own page over the hand's words, and answers a second ask as landed", async () => {
    const base = await rig(); const { faceLane: _lane, ...opts } = base.opts, far = doorOver({ ...opts, tw5: camp.engine, composite: camp.composite }), by = { cap: everywhere };
    const began = read(), at = `heads:${began.heads.join(",")}`;
    camp.type("Soup", { text: "one, theirs\ntwo\nthree" }); await camp.rest();
    expect(await far.put({ title: "Soup", text: "one\ntwo\nthree, mine", base: at, once: "r1" }, by)).toMatchObject({ decision: "put" }); await camp.rest();
    const { title: _title, ...said } = renameCall(SOUP, "lar://camp/#Stew", "r2").params;
    expect(await far.rename({ ...said, title: "Soup", to: "Stew" }, by)).toMatchObject({ decision: "renamed" }); await camp.rest();
    expect([camp.says("Stew"), fields("Soup")["forward-to"]]).toEqual(["one, theirs\ntwo\nthree, mine", "Stew"]);
    const again = await far.rename({ ...said, title: "Soup", to: "Stew" }, by);
    expect(again).toMatchObject({ decision: "renamed", already: "once:r2" });
    expect(await far.put({ title: "Stew", text: "one, theirs\ntwo\nthree, mine\nfour", base: "once:r2" }, by), "the next save stands on the rename").toMatchObject({ decision: "put" });
  });

  test("a hand that deletes a meme takes it with its sections, and a section left alone leaves by its own delete", async () => {
    await placeMeme({ uri: MEME, text: memeText(["a", "b"]) }, wikiMemeSink(camp.wiki as never)); await camp.rest();
    const at = MEME.replace("lar:///", "lar://camp/"), slots = () => camp.wiki.allTitles().filter((title) => title.startsWith(MEME)).sort();
    expect(slots()).toEqual(expect.arrayContaining([MEME, `${MEME}#/a`, `${MEME}#/b`]));
    expect(await say(leaveCall(`${at}#/a`, read(), undefined, "f1"))).toMatchObject({ decision: "removed" }); await camp.rest();
    expect(slots()).toEqual(expect.arrayContaining([MEME, `${MEME}#/b`]));
    expect(slots()).not.toContain(`${MEME}#/a`);
    expect(await say(leaveCall(at, read(), undefined, "f2"))).toMatchObject({ decision: "removed" }); await camp.rest();
    expect(slots()).toEqual([]);
  });

  test("a page this hand holds no copy of stays, and the answer says so in its own word", async () => {
    const answer = await say(leaveCall("lar://camp/#Shared", undefined, undefined, "s1"));
    expect(answer).toMatchObject({ decision: "refused", refusal: "delete-mode-needed", "hides-in": workingBag });
    expect(landed({ status: "answered", answer })).toBe(false);
    expect(camp.says("Shared")).toBe("everybody's");
    expect(await say(leaveCall("lar://camp/#Shared", undefined, "kapae", "s2")), "hidden on asking").toMatchObject({ decision: "removed" }); await camp.rest();
    expect(camp.wiki.getTiddler("Shared")).toBeUndefined();
    expect((await camp.composite.storeForBag(CANON_THERE)!.get("Shared"))?.tiddler["text"], "the shared page keeps its words").toBe("everybody's");
  });
});
