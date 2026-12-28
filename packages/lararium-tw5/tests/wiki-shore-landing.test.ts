/** WHAT A STORE HOLDS LANDS ON THE PAGE: whole families at once, from the topmost layer that holds them, never over a hand; a landing that fails stays owed. */
import { createHash } from "node:crypto";
import { afterEach, describe, expect, test, vi } from "vitest";
import { volatileVmUri } from "@lararium/mesh/lar-uris";
import { niUriSha256FromHex } from "@lararium/mesh/crypto";
import { installLazyResolver } from "../src/lazy-resolver.js";
import { wikiSkip, skipNote } from "./test-wiki.js";
import { canonBag, landWhole, personalBag, remote, shore, stopShores, turns, workingBag, type Shore } from "./wiki-shore-rig.js";

const X = "lar:///t/land/x", Y = "lar:///t/land/y";
const many = (n: number, text = "body"): Array<{ title: string; text: string; tags: string }> => Array.from({ length: n }, (_, i) => ({ title: `${X}/${i}`, text: `${text} ${i}`, tags: "Landed" }));
/** Each composition read takes a host turn, as a worker's store does; `during` runs inside a title's read. */
function slow(s: Shore, during: (title: string) => void | Promise<void> = () => {}): void {
  const resolve = s.composite.resolveLayered.bind(s.composite);
  vi.spyOn(s.composite, "resolveLayered").mockImplementation(async (title) => { const answer = await resolve(title); await during(title); await turns(1); return answer; });
}
const dispatches = (s: Shore, titles: readonly string[]): (() => number) => {
  let n = 0;
  s.wiki.addEventListener("change", (changes) => { if (titles.some((title) => title in (changes as object))) n++; });
  return () => n;
};
afterEach(stopShores);

describe.skipIf(wikiSkip)(`a store's change lands${skipNote}`, () => {
  test("a family of 150 in one dispatch, each page stamped with its layer, no older document built to read it", async () => {
    for (const layer of ["working", "canon"] as const) {
      const s = await shore();
      const views = vi.spyOn(s.handles[layer === "canon" ? canonBag : workingBag]!, "view");
      slow(s);
      const family = many(150), seen = dispatches(s, family.map((r) => r.title));
      const slices: number[] = [];
      s.adaptor.onSliceLanded((n) => { slices.push(n); });
      await s.seat(layer, family); await s.rest();
      expect(family.filter((r) => s.says(r.title) !== r.text || s.restsIn(r.title) !== (layer === "canon" ? canonBag : workingBag))).toEqual([]);
      expect(s.wiki.filterTiddlers("[tag[Landed]]")).toHaveLength(150);
      expect([layer, seen(), views.mock.calls.length, slices.every((n) => n === 150), s.sent()]).toEqual([layer, 1, 0, true, []]);
      await s.stop();
    }
  });

  test("another device's change of many pages at once, each one stamped", async () => {
    const s = await shore({ working: many(14, "old") });
    await s.peer("working", async (store) => { await store.writeFamily(many(14, "new").map((tiddler) => ({ tiddler })), [], remote); });
    expect(many(14, "new").filter((r) => s.says(r.title) !== r.text || s.restsIn(r.title) !== workingBag)).toEqual([]);
  });

  test("the layer answers for the words that show: while a move still travels, old words keep their old layer, and both turn in one step", async () => {
    const s = await shore();
    await s.seat("personal", [{ title: X, text: "secret" }]); await s.rest();
    // The secret leaves and public words take the title: the stores say so at once, and the page still shows the secret.
    await s.seat("canon", [{ title: X, text: "public" }]);
    const pairs = new Set<string>(), look = (): void => { pairs.add(`${s.says(X)} in ${s.restsIn(X)}`); };
    s.wiki.addEventListener("change", look);
    look();
    await s.personal.remove(X, remote); look();
    expect((s.composite.standsNow(X) as { bagId: string }).bagId, "the stores moved first").toBe(canonBag);
    await s.rest(); look();
    expect([...pairs]).toEqual([`secret in ${personalBag}`, `public in ${canonBag}`]);
  });

  test("a page that changes layers with its words unmoved tells the wiki, so every reader weighs it again", async () => {
    const s = await shore();
    await s.seat("canon", [{ title: X, text: "same" }]); await s.rest();
    const heard = dispatches(s, [X]);
    await s.seat("working", [{ title: X, text: "same" }]); await s.rest();
    expect([s.says(X), s.restsIn(X), heard()]).toEqual(["same", workingBag, 1]);
  });

  test("words a hand wrote name the layer they go to, while no store holds them", async () => {
    const s = await shore();
    s.failures.family = new Error("the store refuses");
    s.lay({ title: X, text: "just typed" }); await s.rest();
    expect([s.composite.standsNow(X), s.restsIn(X)]).toEqual([null, workingBag]);
  });

  test("from the topmost layer that holds the page, whichever layer spoke", async () => {
    const s = await shore();
    const steps: Array<[string, () => Promise<void>, string | null, string | null]> = [
      ["canon writes", () => s.seat("canon", [{ title: X, text: "c1" }]), "c1", canonBag],
      ["working writes", () => s.seat("working", [{ title: X, text: "w1" }]), "w1", workingBag],
      ["canon moves beneath", () => s.seat("canon", [{ title: X, text: "c2" }]), "w1", workingBag],
      ["personal writes", () => s.seat("personal", [{ title: X, text: "p1" }]), "p1", personalBag],
      ["canon deletes beneath", () => s.canon.tombstone(X, remote), "p1", personalBag],
      ["personal lets go", () => s.personal.remove(X, remote), "w1", workingBag],
      ["working deletes", () => s.working.tombstone(X, remote), null, null],
      ["working lets go", () => s.working.remove(X, remote), null, null],
      ["canon writes again", () => s.seat("canon", [{ title: X, text: "c3" }]), "c3", canonBag],
    ];
    for (const [step, act, says, bag] of steps) {
      await act(); await s.rest();
      expect([step, s.says(X), s.restsIn(X)]).toEqual([step, says, bag]);
    }
    expect(s.sent()).toEqual([]);
  });

  test("a page's own save comes back stamped with its layer, though the page was laid again while the write flew", async () => {
    const s = await shore();
    const before = s.changes(workingBag);
    let again = false;
    s.working.subscribe((change) => { if (!again && change.title === X && !change.redelivery) { again = true; s.lay({ title: X, text: "typed" }); } });
    s.lay({ title: X, text: "typed" }); await s.rest();
    await vi.waitFor(() => expect([again, s.restsIn(X), s.changes(workingBag) - before]).toEqual([true, workingBag, 1]));
  });

  test("a system page and a plain title land; what never persists stays out, though a peer's document carries it", async () => {
    const s = await shore();
    const never = ["$:/temp/t/scratch", volatileVmUri("verbs/scratch")];
    await s.peer("working", async (store) => { for (const title of [...never, "HelloThere", "$:/SiteTitle"]) await store.put({ tiddler: { title, text: "theirs" } }, remote); });
    expect([s.says("HelloThere"), s.says("$:/SiteTitle"), ...never.map(s.says)]).toEqual(["theirs", "theirs", null, null]);
  });

  test("a page whose body the store left out fills in when asked, and owes the store nothing", async () => {
    const body = "the whole body", cid = createHash("sha256").update(body).digest("hex");
    const s = await shore({ working: [{ title: X, _is_skinny: "yes", textCid: cid }] });
    const off = installLazyResolver(s.engine, async (asked) => asked === cid ? new TextEncoder().encode(body) : null);
    (s.wiki as unknown as { dispatchEvent(name: string, title: string): void }).dispatchEvent("lazyLoad", X);
    await vi.waitFor(() => expect(s.says(X)).toBe(body));
    await s.rest();
    expect(s.sent()).toEqual([]);
    off();
  });

  test("a person who pastes the lost text back over a pointer no shelf here ever read keeps the paste as words", async () => {
    const body = "the only copy", cid = createHash("sha256").update(body).digest("hex");
    const s = await shore({ working: [{ title: X, type: "text/plain", _is_skinny: "yes", textCid: cid }] });
    const off = installLazyResolver(s.engine, async () => null);
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(X)!.fields, { text: body })); await s.rest();
    const stored = (await s.working.get(X))!.tiddler as Record<string, unknown>;
    expect(stored["text"]).toBe(body);
    expect([stored["textCid"], stored["_is_skinny"]]).toEqual([undefined, undefined]);
    off();
  });

  test("a tag on a page whose file opens with a byte-order mark leaves the pointer standing", async () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x68, 0x69]), cid = createHash("sha256").update(bytes).digest("hex");
    const s = await shore({ working: [{ title: X, type: "text/plain", _is_skinny: "yes", textCid: cid }] });
    const off = installLazyResolver(s.engine, async () => bytes);
    (s.wiki as unknown as { dispatchEvent(name: string, title: string): void }).dispatchEvent("lazyLoad", X);
    await vi.waitFor(() => expect(s.says(X)).toBe("hi"));
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(X)!.fields, { tags: ["seen"] })); await s.rest();
    const stored = (await s.working.get(X))!.tiddler as Record<string, unknown>;
    expect([stored["textCid"], stored["text"]]).toEqual([cid, undefined]);
    off();
  });

  test.each([["text/plain", "the whole body", "my own words"], ["image/png", "cGljdHVyZQ==", "bmV3IHBpY3R1cmU="]])("a hand on a %s page whose bytes arrived: a tag leaves the pointer standing, new words take its place", async (type, body, typed) => {
    const bytes = Buffer.from(body, type === "image/png" ? "base64" : "utf8"), cid = createHash("sha256").update(bytes).digest("hex");
    const s = await shore({ working: [{ title: X, type, _is_skinny: "yes", textCid: cid, _integrity: niUriSha256FromHex(cid), size: String(bytes.length) }] });
    const off = installLazyResolver(s.engine, async () => new Uint8Array(bytes), { objectUrl: () => "blob:this-tab" });
    (s.wiki as unknown as { dispatchEvent(name: string, title: string): void }).dispatchEvent("lazyLoad", X);
    await vi.waitFor(() => expect(s.says(X)).toBe(body));
    const stored = async (): Promise<Record<string, unknown>> => (await s.working.get(X))!.tiddler as Record<string, unknown>;
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(X)!.fields, { tags: ["seen"] })); await s.rest();
    expect(await stored()).toMatchObject({ textCid: cid, _is_skinny: "yes", size: String(bytes.length) });
    expect((await stored())["tags"]).toBeDefined();
    expect([(await stored())["text"], (await stored())["_canonical_uri"]], "the store holds no copy of the bytes, nor this tab's address").toEqual([undefined, undefined]);
    s.wiki.addTiddler(new s.Tiddler(s.wiki.getTiddler(X)!.fields, { text: typed })); await s.rest();
    expect(await stored()).toMatchObject({ text: typed, type });
    for (const name of ["_is_skinny", "textCid", "_canonical_uri", "_integrity", "size"]) expect((await stored())[name], name).toBeUndefined();
    off();
  });
});

describe.skipIf(wikiSkip)(`a hand outlives the wave it meets${skipNote}`, () => {
  test("a page typed while its slice prepares keeps the words, sends them, and never shows the wave over them", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    const shown: unknown[] = [];
    let typed = false;
    s.wiki.addEventListener("change", (changes) => { if (typed && X in (changes as object)) shown.push(s.says(X)); });
    const rest = many(40);
    slow(s, (title) => { if (title === rest.at(-1)!.title && !typed) { typed = true; s.type(X, "typed"); } });
    await s.seat("working", [{ title: X, text: "wave" }, ...rest]); await s.rest();
    expect([typed, s.says(X), s.held("working", X), shown.filter((text) => text !== "typed")]).toEqual([true, "typed", "typed", []]);
    expect(rest.filter((r) => s.says(r.title) !== r.text)).toEqual([]);
  });

  test("a hand the page has not dispatched yet stands too", async () => {
    const s = await shore({ working: [{ title: X, text: "old" }] });
    s.hold(); await s.seat("working", [{ title: X, text: "wave" }]);
    s.type(X, "typed");
    await s.release();
    expect([s.says(X), s.held("working", X)]).toEqual(["typed", "typed"]);
  });
});

describe.skipIf(wikiSkip)(`a landing that fails${skipNote}`, () => {
  /** The composition refuses X `times` times over. */
  const refuse = (s: Shore, times: number): (() => number) => {
    let asked = 0;
    slow(s, (title) => { if (title === X && asked++ < times) throw new Error("the layer would not read"); });
    return () => asked;
  };
  test("once is tried again and lands, and nothing speaks of it", async () => {
    const s = await shore();
    refuse(s, 1);
    await s.seat("working", [{ title: X, text: "theirs" }]); await s.rest();
    expect([s.says(X), s.alerts()]).toEqual(["theirs", []]);
  });

  test("again and again says so on the page, and lands with the next wave, whatever page that wave carries", async () => {
    const s = await shore();
    let standing = true;
    slow(s, (title) => { if (title === X && standing) throw new Error("the layer would not read"); });
    await s.seat("working", [{ title: X, text: "theirs" }]); await s.rest();
    expect([s.says(X), s.alerts()]).toEqual([null, [`landing-failed/${X}`]]);
    standing = false;
    await s.seat("working", [{ title: Y, text: "next" }]); await s.rest();
    expect([s.says(X), s.says(Y), s.alerts()]).toEqual(["theirs", "next", []]);
  });
});

describe.skipIf(wikiSkip)(`the first landing and the last${skipNote}`, () => {
  test("a wiki opens only once its last page landed, and names the page and the cause where one cannot", async () => {
    for (const fails of [false, true]) {
      const s = await shore();
      s.unbridge(); await s.adaptor.stop();
      s.adaptor.installLandingQueue(); s.adaptor.start();
      let answer!: () => void;
      const read = new Promise<void>((done) => { answer = done; });
      slow(s, async (title) => { if (title === X) { await read; if (fails) throw new Error("the layer would not read"); } });
      await s.seat("working", [{ title: X, text: "last" }]);
      let opened = "waiting";
      const opening = s.adaptor.armSeedCheckpoint().then(() => { opened = "open"; }, (error: unknown) => { opened = String(error); });
      await turns(12);
      expect(opened).toBe("waiting");
      answer(); await opening;
      if (fails) { expect(opened).toContain(X); expect(opened).toContain("the layer would not read"); }
      else expect([opened, s.says(X)]).toEqual(["open", "last"]);
      await s.stop();
    }
  });

  test("a wiki that closed takes no landing, though the read was already asked; opened again it takes the page as it stands", async () => {
    const s = await shore({ working: [{ title: Y, text: "stood" }] });
    let answer!: () => void, asked = (): void => {};
    const read = new Promise<void>((done) => { answer = done; }), reading = new Promise<void>((done) => { asked = done; });
    slow(s, async (title) => { if (title === X) { asked(); await read; } });
    void s.seat("working", [{ title: X, text: "late" }]); await reading;
    s.unbridge(); const closing = s.adaptor.stop(); answer(); await closing;
    expect([s.says(X), s.adaptor.ledger.landedOf(Y)]).toEqual([null, undefined]);
    s.adaptor.installLandingQueue(); s.adaptor.start(); landWhole(s.adaptor, s.working);
    await s.adaptor.armSeedCheckpoint();
    expect([s.says(X), s.says(Y), s.adaptor.ledger.landedOf(Y)?.bag, s.sent()]).toEqual(["late", "stood", workingBag, []]);
  });
});
