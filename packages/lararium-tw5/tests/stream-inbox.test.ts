/**
 * stream-inbox — the glass inbox and compose (comms-ux-enacts landing 19), as the house engine renders them: the inbox lists
 * [lares.inbox[<reader>]]; a scripted click on an entry's send fires `msg` through the call face with `caused-by` naming the entry, and
 * once the reply's entry lands the entry leaves the inbox. A stub face stands in for the door (its own suites prove `msg`);
 * here the view's half reads alone: what it sends, and what the inbox reads after.
 *
 * Meme: lar:///engine.msg.lands
 */
import { describe, test, expect, beforeAll } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { STREAM_STAGE } from "../src/msg-log.js";

const INBOX = "lar:///ha.ka.ba/lararium/tw5/stream/inbox";
const ASK = `${STREAM_STAGE}braid-0d0d0d0d-which-road`;
const FIXTURE: Array<Record<string, string>> = [
  { title: "$:/config/lares/stream/reader", text: "skein" },
  { title: `${STREAM_STAGE}skein`, stream: "skein" },
  { title: ASK, stream: "braid", note: "which road holds?", to: "skein" },
  { title: `${STREAM_STAGE}braid-0e0e0e0e-elsewhere`, stream: "braid", note: "a note to no one" },
];

type Face = (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;

describe.skipIf(wikiSkip)(`the glass inbox fires msg and reads the reply as seen${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: FIXTURE }); }, 60_000);
  const inbox = (): string[] => e.wiki.filterTiddlers("[lares.inbox[skein]]");

  /** Render the inbox into the fake document and hand back each send button's click, keyed by its draft. */
  const sends = (): Map<string, () => void> => {
    const fake = (e.$tw as unknown as { fakeDocument: { createElement(t: string): any } }).fakeDocument;
    const proto = Object.getPrototypeOf(fake.createElement("div")) as { addEventListener: (type: string, fn: (ev: unknown) => void) => void };
    const realAdd = proto.addEventListener;
    const out = new Map<string, () => void>();
    proto.addEventListener = function (this: { attributes?: Record<string, string> }, type: string, fn: (ev: unknown) => void) {
      const draft = (this.attributes ?? {})["data-send"];
      if (type === "click" && draft) out.set(String(draft), () => { fn({ type: "click", isTrusted: false, preventDefault() {}, stopPropagation() {} }); });
    };
    try {
      const widget = e.wiki.makeTranscludeWidget(INBOX, { document: fake, parentWidget: e.$tw.rootWidget });
      (widget as unknown as { render(parent: unknown, next: unknown): void }).render(fake.createElement("div"), null);
    } finally { proto.addEventListener = realAdd; }
    return out;
  };

  test("RED: the inbox lists the entry addressed to the reader, and no other", () => {
    expect(inbox()).toEqual([ASK]);
    const html = e.wiki.renderTiddler("text/html", INBOX);
    expect(html).toContain("which road holds?");
    expect(html).not.toContain("a note to no one");
  });

  test("RED: a reply's send fires msg with caused-by naming the entry; when its entry lands, the entry leaves the inbox", async () => {
    const draft = `$:/state/lares/compose/reply/${ASK}`;
    e.wiki.addTiddler({ title: draft, note: "the north road holds" });
    const asked: Array<{ word: string; params: Record<string, unknown> }> = [];
    const lares = (e.$tw as unknown as { lares: { call: Face | undefined } }).lares;
    const real = lares.call;
    lares.call = async (word, params = {}) => {
      asked.push({ word, params });
      e.wiki.addTiddler({ title: `${STREAM_STAGE}skein-0f0f0f0f-the-north-road`, stream: String(params["stream"]), note: String(params["note"]), "caused-by": `[[${String(params["caused-by"])}]]` });
      return { band: "answered", human: "landed" };
    };
    try {
      const click = sends().get(draft);
      expect(click, "the entry's send renders").toBeTypeOf("function");
      click!();
      await new Promise((resolve) => setTimeout(resolve, 0));
    } finally { lares.call = real; }
    expect(asked).toEqual([{ word: "msg", params: { stream: "skein", note: "the north road holds", "caused-by": ASK } }]);
    expect(e.wiki.getTiddler(draft)).toBeUndefined();   // the draft rides state and leaves on send
    expect(inbox()).toEqual([]);
  });

  test("CONTROL: a send with no note renders disabled and fires nothing", () => {
    expect(sends().has("$:/state/lares/compose/new")).toBe(false);
  });
});
