/**
 * lar-root-services — the root `tm-*` messages an island with no browser answers itself: rename, relink, home, the modal, notice and
 * hint records the root layer paints, and the host doors it asks through `$tw.lares.serviceDoor`. A door that refuses, and an
 * island where no host seated one, raise `$:/temp/lares/alert/refused/<kind>`; `tm-http-request` always refuses.
 */
import { afterEach, describe, expect, test } from "vitest";
import { recordSurface, type RecordedSurface } from "./recorded-surface.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const T = (n: string): string => `lar:///t/services/${n}`;
const alert = (s: RecordedSurface, kind: string): Record<string, unknown> | undefined => s.wiki.getTiddler(`$:/temp/lares/alert/refused/${kind}`)?.fields;
type Ask = { kind: string; args: Record<string, unknown>; settle: (status: string) => void };
/** Seat a host door that records each ask. */
function door(s: RecordedSurface): Ask[] {
  const asks: Ask[] = [], tw = s.engine.$tw as unknown as { lares: Record<string, unknown> };
  tw.lares["serviceDoor"] = { ask: (kind: string, args: Record<string, unknown>, settle: Ask["settle"]) => { asks.push({ kind, args, settle }); } };
  return asks;
}

/** A button whose actions send one message, with `$param` and the named parameters a stock caller passes. */
const send = (cls: string, message: string, params: Record<string, string> = {}): string =>
  `<$button class="${cls}" actions="""<$action-sendmessage $message="${message}" ${Object.entries(params).map(([k, v]) => `${k}="${v}"`).join(" ")}/>""">${cls}</$button>`;

const BUTTONS = [
  `<$button class="copy" message="tm-copy-to-clipboard" param="copy me">copy</$button>`,
  `<$button class="dl" message="tm-download-file" param="${T("text")}">download</$button>`,
  `<$button class="print" message="tm-print">print</$button>`,
  `<$button class="full" message="tm-full-screen" param="enter">full</$button>`,
  `<$button class="win" message="tm-open-window" param="${T("text")}">window</$button>`,
  `<$button class="ext" message="tm-open-external-window" param="https://example.org/">external</$button>`,
  send("http", "tm-http-request", { url: "https://example.org/" }),
].join("");
const WORLD = [{ title: T("text"), text: "copy me" }];

describe.skipIf(wikiSkip)(`the island's root services${skipNote}`, () => {
  let s: RecordedSurface | undefined;
  afterEach(() => { s?.stop(); s = undefined; });
  const stand = (root: string, tiddlers?: Parameters<typeof recordSurface>[1]) => recordSurface(`<div>${root}</div>{{lar:///ha.ka.ba/lararium/templates/root-layer}}`, tiddlers);

  test("each host message asks its own door with its arguments", async () => {
    s = await stand(BUTTONS, WORLD);
    const asks = door(s);
    for (const cls of ["copy", "dl", "print", "full", "win", "ext"]) s.click(cls);
    expect(asks.map((a) => [a.kind, a.args])).toMatchObject([
      ["clipboard", { text: "copy me" }], ["download", { filename: T("text"), text: "copy me", type: "text/plain" }], ["print", {}],
      ["fullscreen", { mode: "enter" }], ["open-surface", { title: T("text") }], ["open-external", { url: "https://example.org/" }],
    ]);
  });

  test("a copy that landed paints its notice; a refused one raises the kind's alert", async () => {
    s = await stand(BUTTONS, WORLD);
    const asks = door(s);
    s.click("copy"); asks[0]!.settle("ok");
    await s.flush();
    expect(s.html()).toContain("Copied to clipboard!");
    expect(alert(s, "clipboard")).toBeUndefined();
    s.click("copy"); asks[1]!.settle("page-action-unavailable");
    await s.flush();
    expect(alert(s, "clipboard")).toMatchObject({ tags: ["$:/tags/Alert"] });
    expect(s.html()).toContain("Failed to copy to clipboard!");
  });

  test("where no host seated a door, the ask raises its alert", async () => {
    s = await stand(BUTTONS, WORLD);
    s.click("print");
    expect(alert(s, "print")).toMatchObject({ tags: ["$:/tags/Alert"] });
  });

  test("a notice stands until dismissed or superseded", async () => {
    s = await stand([
      `<$button class="note-one" message="tm-notify" param="${T("one")}">one</$button>`,
      `<$button class="note-two" message="tm-notify" param="${T("two")}">two</$button>`,
    ].join(""), [{ title: T("one"), text: "First notice" }, { title: T("two"), text: "Second notice" }]);
    s.click("note-one");
    await s.flush();
    expect(s.html()).toContain("First notice");
    s.click("note-two");
    await s.flush();
    expect(s.html()).not.toContain("First notice");
    expect(s.html()).toContain("Second notice");
    s.click("lar-notify-dismiss");
    await s.flush();
    expect(s.html()).not.toContain("Second notice");
  });

  test("tm-http-request refuses by name and asks no door", async () => {
    s = await stand(BUTTONS, WORLD);
    const asks = door(s);
    expect(alert(s, "http-request")).toBeUndefined();
    s.click("http");
    expect(String(alert(s, "http-request")!["text"])).toMatch(/tm-http-request/);
    expect(asks).toEqual([]);
  });

  test("rename, relink and home run as wiki logic on the island", async () => {
    s = await stand([
      send("ren", "tm-rename-tiddler", { from: T("a"), to: T("b") }),
      send("rel", "tm-relink-tiddler", { from: T("c"), to: T("d") }),
      `<$button class="home" message="tm-home">home</$button>`,
    ].join(""), [{ title: T("a"), text: "A" }, { title: T("c"), text: "C" }, { title: T("tagged"), text: "", tags: `[[${T("c")}]]` }, { title: T("keep"), text: "K" },
      { title: "$:/DefaultTiddlers", text: `[[${T("keep")}]]` }, { title: "$:/StoryList", list: [T("a")] }]);
    s.click("ren"); s.click("rel"); s.click("home");
    await s.flush();
    expect(s.wiki.getTiddler(T("a"))).toBeUndefined();
    expect(s.wiki.getTiddler(T("b"))?.fields["text"]).toBe("A");
    expect(s.wiki.getTiddler(T("tagged"))?.fields["tags"]).toEqual([T("d")]);
    expect(s.wiki.getTiddler("$:/StoryList")?.fields["list"]).toEqual([T("keep")]);
    expect(s.wiki.getTiddler(T("keep"))?.fields["text"]).toBe("K");
  });

  test("tm-modal paints an aria-modal dialog with its variables, and its close button closes it", async () => {
    s = await stand(send("modal", "tm-modal", { $param: T("dialog"), who: "Ana" }), [{ title: T("dialog"), subtitle: "Ask", text: "Hello <<who>>" }]);
    expect(s.html()).not.toContain('aria-modal="true"');
    s.click("modal");
    await s.flush();
    for (const part of ['aria-modal="true"', "Hello Ana", "Ask"]) expect(s.html()).toContain(part);
    s.click("lar-modal-close");
    await s.flush();
    expect(s.html()).not.toContain('aria-modal="true"');
  });

  test("tm-scroll and tm-focus-selector leave hints, each under its own rising number", async () => {
    s = await stand(send("scroll", "tm-scroll", { selector: ".target" }) + send("focus", "tm-focus-selector", { $param: ".field" }));
    s.click("scroll"); s.click("focus");
    await s.flush();
    expect(s.html()).toContain('data-lar-scroll-to=".target"');
    expect(s.html()).toContain('data-lar-focus=".field"');
    const hints = [...s.html().matchAll(/data-lar-hint="(\d+)"/g)].map((m) => m[1]);
    expect(new Set(hints).size).toBe(2);
  });
});
