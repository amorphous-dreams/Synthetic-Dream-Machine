/** A PAGE A PERSON DELETES GOES, WHOLE, FROM WHERE IT LIVES: nothing beneath comes up in its place, and it returns when someone writes it again. */
import { afterEach, describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { afterDispatch, canonBag, familyOf, framed, remote, shore, slotMark, stopShores, type Shore, workingBag } from "./wiki-shore-rig.js";

const X = "lar:///t/delete/x", Y = "lar:///t/delete/y";
const at = (text: string, title = X) => [{ title, text }];
const everywhere = (s: Shore, title = X) => [s.held("canon", title), s.held("working", title), s.held("personal", title)];
afterEach(stopShores);

describe.skipIf(wikiSkip)(`a delete${skipNote}`, () => {
  const LIVES = [
    ["canon alone", { canon: at("c") }, ["c", "(kapae)", null], `working: -${X}`],
    ["the working layer alone", { working: at("w") }, [null, null, null], `working: x${X}`],
    ["working over canon", { canon: at("c"), working: at("w") }, ["c", "(kapae)", null], `working: -${X}`],
    ["the personal layer alone", { personal: at("p") }, [null, null, null], `personal: x${X}`],
    ["personal over canon", { canon: at("c"), personal: at("p") }, ["c", null, "(kapae)"], `personal: -${X}`],
    ["personal over working", { working: at("w"), personal: at("p") }, [null, "w", "(kapae)"], `personal: -${X}`],
  ] as const;

  test("a temporary tiddler never counts as unsaved, while a page typed beside it does until it rests", async () => {
    const s = await shore({});
    s.wiki.addTiddler({ title: "$:/temp/lares/daemon-seed/probe", text: "laid at boot" } as never); s.type(X, "typed");
    await afterDispatch();
    expect(s.adaptor.owedTitles()).toEqual([X]);
    await s.rest();
    expect(s.adaptor.owedTitles()).toEqual([]);
  });

  test.each(LIVES)("of a page in %s takes it off the page by one write, and it stays gone on the next stand", async (_name, layers, stands, sent) => {
    const s = await shore(layers);
    s.wiki.deleteTiddler(X); await s.rest();
    expect(s.sent()).toEqual([sent]);
    expect(everywhere(s)).toEqual(stands);
    const docs = Object.fromEntries((["canon", "working", "personal"] as const).map((layer) => [layer, s.export(layer)]));
    await s.stop();
    const again = await shore({}, { docs });
    expect([again.says(X), again.alerts()]).toEqual([null, []]);
  });

  test.each(LIVES)("of a page in %s, written again by hand, by its open draft, or by a rename there and back, shows the words once more", async (_name, layers) => {
    for (const road of ["hand", "draft", "rename", "same words"] as const) {
      const s = await shore(layers);
      const stood = s.says(X)!;
      const words = road === "same words" ? stood : "back";
      if (road === "draft") {
        const draft = await s.draftOf(X, words);
        s.wiki.deleteTiddler(X); await s.rest();
        s.save(draft);
      } else if (road === "rename") {
        s.save(await s.draftOf(X, "away", Y)); await s.rest();
        s.save(await s.draftOf(Y, words, X));
      } else {
        s.wiki.deleteTiddler(X); await s.rest();
        s.type(X, words);
      }
      await s.rest();
      // A copy written back over a page others share says that it covers it.
      expect([road, s.says(X), s.kept(X), s.alerts().filter((alert) => !alert.startsWith("own-copy/"))]).toEqual([road, words, [], []]);
      expect((await s.composite.getLive(X))?.tiddler.text, `${road}: the store holds what the page shows`).toBe(words);
      await s.stop();
    }
  });

  test("while its last edit still flies wins over that edit", async () => {
    const s = await shore({ canon: at("c") });
    s.type(X, "typed"); await afterDispatch(); s.boundary.fire();
    s.wiki.deleteTiddler(X); await s.rest();
    expect([s.says(X), everywhere(s), s.kept(X)]).toEqual([null, ["c", "(kapae)", null], []]);
  });

  test("the store will not take stays owed, says so, and leaves once the store answers", async () => {
    const s = await shore({ working: at("w") });
    s.failures.tombstone = new Error("disk full");
    s.wiki.deleteTiddler(X); await s.rest();
    expect([s.says(X), s.held("working", X), s.alerts()]).toEqual([null, "w", [`unsaved/${X}`]]);
    s.failures.tombstone = null;
    s.adaptor.requestDrain(); await s.rest();
    expect([s.says(X), s.held("working", X), s.alerts()]).toEqual([null, null, []]);
  });

  test("with no layer to write into refuses by name, touches nothing and stays owed", async () => {
    const s = await shore({ canon: at("c") }, { noWorking: true });
    s.wiki.deleteTiddler(X); await s.rest();
    expect([s.says(X), s.held("canon", X), s.sent(), s.adaptor.holdsHand(X)]).toEqual([null, "c", [], true]);
    expect(String(s.fields(`$:/temp/lares/alert/${s.alerts().join()}`)["text"])).toMatch(/mounts no working layer/);
  });

  test("never lands in canon, though canon takes writes and the pointer names it", async () => {
    const s = await shore({ canon: at("c") }, { canonWritable: true, pointers: { bag: canonBag } });
    s.wiki.deleteTiddler(X); await s.rest();
    expect([s.says(X), everywhere(s)]).toEqual([null, ["c", "(kapae)", null]]);
  });

  test.each([
    ["a layer no one could reach", (s: Shore, realm: string) => s.composite.markUnreached([workingBag, workingBag, realm, canonBag], [realm])],
    ["a layer that stands in for an unread document", (s: Shore) => { Object.assign(s.canon, { unknown: () => true }); }],
  ] as const)("over %s raises a kāpae, so a face that reads that layer never sees its page come up", async (_name, unread) => {
    const realm = "lar:///ha.ka.ba/bags/realm-r";
    const s = await shore({ working: at("w") });
    unread(s, realm);
    s.wiki.deleteTiddler(X); await s.rest();
    expect(s.held("working", X)).toBe("(kapae)");
    const theirs = new MemoryTiddlerStore();
    await theirs.put({ tiddler: { title: X, text: "realm" } }, remote);
    const face = new CompositeStore();
    face.addLayer({ bagId: realm, store: theirs, writable: false });
    face.addLayer({ bagId: workingBag, store: s.working, writable: true });
    expect(await face.getLive(X)).toBeNull();
  });

  test("holds against a later wave from beneath", async () => {
    const s = await shore({ canon: [...at("c"), ...at("c", Y)] });
    s.wiki.deleteTiddler(X); await s.rest();
    await s.peer("canon", async (store) => { await store.put({ tiddler: { title: X, text: "moved" } }, remote); await store.put({ tiddler: { title: Y, text: "moved" } }, remote); });
    expect([s.says(X), s.says(Y)]).toEqual([null, "moved"]);
  });
});

describe.skipIf(wikiSkip)(`a meme leaves with its slots${skipNote}`, () => {
  const slots = familyOf(X).map((r) => r.title);
  test.each([["working", workingBag, null], ["canon", workingBag, "(kapae)"]] as const)("a root %s holds goes with every slot as one change; a page under its path stays", async (layer, bag, left) => {
    const s = await shore({ [layer]: [...familyOf(X), { title: `${X}/path`, text: "its own" }] });
    const before = [s.changes(bag), s.changes(canonBag)];
    s.wiki.deleteTiddler(X); await s.rest();
    expect(slots.map((title) => [s.says(title), s.held("working", title)])).toEqual(slots.map(() => [null, left]));
    expect([s.changes(bag) - before[0]!, s.changes(canonBag) - before[1]!]).toEqual([1, 0]);
    expect(s.says(`${X}/path`)).toBe("its own");
  });

  test.each([
    ["drops a slot", `intro\n\n${slotMark("b")}`, [`${X}#/a`, `${X}#/a/deep`]],
    ["drops its last slots", "intro alone\n", [`${X}#/a`, `${X}#/a/deep`, `${X}#/b`]],
    ["keeps every slot", `edited\n\n${slotMark("a", "b")}`, []],
    ["is typed whole without a slot", framed(X, "a"), [`${X}#/a/deep`, `${X}#/b`]],
  ] as const)("a root whose edit %s sheds those slots and no other, in canon's stead", async (_name, text, gone) => {
    for (const layer of ["working", "canon"] as const) {
      const s = await shore({ [layer]: familyOf(X) });
      const canon = s.changes(canonBag);
      s.type(X, text); await s.rest();
      const kept = slots.filter((title) => title !== X && !(gone as readonly string[]).includes(title));
      expect([layer, slots.filter((title) => s.says(title) === null)]).toEqual([layer, gone]);
      for (const title of gone) expect(await s.composite.getLive(title), title).toBeNull();
      for (const title of kept) expect(await s.composite.getLive(title), title).not.toBeNull();
      expect(s.changes(canonBag)).toBe(canon);
      await s.stop();
    }
  });

  test("a slot named only inside quoted code sheds nothing when the quote goes", async () => {
    const quote = `intro\n\n\`\`\`\n${slotMark("q")}\`\`\`\n`;
    const s = await shore({ working: [{ title: X, type: "text/memetic-wikitext+tiddlywiki", text: quote }, { title: `${X}#/q`, text: "another's" }] });
    s.type(X, "intro\n"); await s.rest();
    expect([s.held("working", X), s.held("working", `${X}#/q`)]).toEqual(["intro\n", "another's"]);
  });
});
