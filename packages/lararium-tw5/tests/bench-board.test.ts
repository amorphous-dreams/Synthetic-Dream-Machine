import FORGE from "../plugins/lares-lararium-forge.json" with { type: "json" };
/**
 * bench-board — the glass board over the bench slots (mantle.holds.intent, the bench rests on its bearing), as the house engine renders it: every slot under
 * the shrine children lists by seat and branch; a scripted click on a ready record's kapae sets it aside in place, naming the words typed
 * beside it and the operator's hand, and the lift sets it back to ready. Two repos sharing a bench name keep two records of their own.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/talos#/kulana
 */
import { describe, test, expect, beforeAll } from "vitest";
import { benchTitleOf, seatWordOf } from "@lararium/mesh/config-defaults";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";

const BOARD = "lar:///ha.ka.ba/forge/benches";
const BRANCH = "bench/ahi/ahi.crosses.east";
const HOUSE = { forge: "node", repo: "amorphous-dreams-Synthetic-Dream-Machine" };
const TW5 = { forge: "node", repo: "amorphous-dreams-TiddlyWiki5" };
const record = (at: { forge: string; repo: string }, head: string): Record<string, string> => ({
  title: benchTitleOf(at, BRANCH)!, seat: seatWordOf(at), ...at, branch: BRANCH, head, state: "ready", why: "", by: "", tree: "t", staged: "t", build: "landing", tests: "", tier: "small",
});

describe.skipIf(wikiSkip)(`RED the glass bench board sets a head aside and lifts it, in place${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki({ extraPlugins: [FORGE], tiddlers: [record(HOUSE, "abcdef0123456789"), record(TW5, "0123456789abcdef")] }); }, 60_000);

  /** Render the board into the fake document and hand back each button's click, keyed by `<attribute> <record title>`. */
  const clicks = (): Map<string, () => void> => {
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(t: string): any } }).fakeDocument;
    const proto = Object.getPrototypeOf(fake.createElement("div")) as { addEventListener: (type: string, fn: (ev: unknown) => void) => void };
    const realAdd = proto.addEventListener;
    const out = new Map<string, () => void>();
    proto.addEventListener = function (this: { attributes?: Record<string, string> }, type: string, fn: (ev: unknown) => void) {
      const attrs = this.attributes ?? {};
      for (const name of ["data-lar-bench-kapae", "data-lar-bench-lift"]) {
        if (type === "click" && attrs[name]) out.set(`${name} ${attrs[name]}`, () => { fn({ type: "click", isTrusted: false, preventDefault() {}, stopPropagation() {} }); });
      }
    };
    try {
      const widget = e.wiki.makeTranscludeWidget(BOARD, { document: fake, parentWidget: e.$tw.rootWidget });
      (widget as unknown as { render(parent: unknown, next: unknown): void }).render(fake.createElement("div"), null);
    } finally { proto.addEventListener = realAdd; }
    return out;
  };

  test("lists every bench record by its seat, branch and head, two repos' same-named benches apart", () => {
    const html = e.wiki.renderTiddler("text/html", BOARD);
    expect(html).toContain(seatWordOf(HOUSE));
    expect(html).toContain(seatWordOf(TW5));
    expect(html).toContain("abcdef0123");
    expect(html).toContain("0123456789");
    expect(html).toContain(BRANCH);
  });

  test("the kapae sets one seat's record aside in place, naming the words typed; the lift sets it ready; the other seat's record never moves", () => {
    const house = benchTitleOf(HOUSE, BRANCH)!, tw5 = benchTitleOf(TW5, BRANCH)!;
    e.wiki.addTiddler({ title: `$:/temp/lares/bench/why/${house}`, text: "a measurement retired the patch" });
    const kapae = clicks().get(`data-lar-bench-kapae ${house}`);
    expect(kapae, "a ready record renders its kapae").toBeTypeOf("function");
    kapae!();
    expect(e.wiki.getTiddler(house)?.fields).toMatchObject({ state: "kapae", why: "a measurement retired the patch", by: "the operator's hand in the glass", head: "abcdef0123456789", tree: "t" });
    expect(e.wiki.getTiddler(`$:/temp/lares/bench/why/${house}`), "the typed words leave once they land").toBeUndefined();
    expect(e.wiki.getTiddler(tw5)?.fields).toMatchObject({ state: "ready", why: "" });
    const after = clicks();
    expect(after.has(`data-lar-bench-kapae ${house}`), "a set-aside record renders no kapae").toBe(false);
    const { build: _build, staged: _staged, ...incomplete } = e.wiki.getTiddler(house)!.fields;
    e.wiki.deleteTiddler(house);
    e.wiki.addTiddler(incomplete);
    clicks().get(`data-lar-bench-lift ${house}`)!();
    expect(e.wiki.getTiddler(house)?.fields).toMatchObject({ state: "ready", why: "", by: "", head: "abcdef0123456789", build: "landing", staged: "t" });
  });
});
