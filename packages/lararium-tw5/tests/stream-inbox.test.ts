/**
 * stream-inbox — the glass inbox and compose (comms-ux-enacts landing 19), as the house engine renders them: the inbox lists
 * [lares.inbox[<reader>]], the msgs the reader's shrine holds in the one msg shape; a scripted click on a msg's send fires `msg` back
 * to its sender through the call face with `caused-by` naming the msg, and once the reply's entry lands the msg leaves the inbox. A stub face stands in for the door (its own suites prove `msg`);
 * here the view's half reads alone: what it sends, and what the inbox reads after.
 *
 * Meme: lar:///engine.msg.lands
 */
import { describe, test, expect, beforeAll } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import type { TW5Engine } from "../src/tw5-vm.js";
import { STREAM_STAGE } from "../src/msg-log.js";

const INBOX = "lar:///ha.ka.ba/lararium/tw5/stream/inbox";
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";
const ASK = `${SHRINE}skein/msg/hear/0d0d0d0d`;
const BRAID = `${SHRINE}braid/road.forks.north`;
const ARM = `${SHRINE}skein/glass.reads.letters`;
const TO_ARM = `${SHRINE}skein/msg/hear/0c0c0c0c`;
const FIXTURE: Array<Record<string, string>> = [
  { title: "$:/config/lares/stream/reader", text: "skein" },
  { title: `${STREAM_STAGE}skein`, stream: "skein" },
  { title: ASK, "msg-to": `${SHRINE}skein`, "msg-from": BRAID, "caused-by": `${STREAM_STAGE}braid-0d0d0d0d-which-road`, listenable: "msg", subscribable: "hear", note: "which road holds?" },
  { title: TO_ARM, "msg-to": ARM, "msg-from": BRAID, "caused-by": `${STREAM_STAGE}braid-0c0c0c0c-for-one-arm`, listenable: "msg", subscribable: "hear", note: "for one arm alone" },
  { title: `${SHRINE}tern/msg/hear/0e0e0e0e`, "msg-to": `${SHRINE}tern`, "msg-from": BRAID, "caused-by": `${STREAM_STAGE}braid-0e0e0e0e-elsewhere`, listenable: "msg", subscribable: "hear", note: "a note to another" },
  // The older stage's shape: an entry addressed by a bare `to`, which no shrine holds. The inbox reads the shrine alone.
  { title: `${STREAM_STAGE}braid-0b0b0b0b-old-shape`, stream: "braid", note: "an old-shape entry", to: "skein" },
];

type Face = (word: string, params?: Record<string, unknown>) => Promise<Record<string, unknown>>;

describe.skipIf(wikiSkip)(`the glass inbox fires msg and reads the reply as seen${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: FIXTURE }); });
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

  test("RED: the inbox lists the msgs the reader's shrine holds, and no other shrine's or older shape's", () => {
    // A bare pet reads its shrine's msgs; a msg sent to one arm waits for the reader that names that arm (shrine-hearing).
    expect(inbox()).toEqual([ASK]);
    const html = e.wiki.renderTiddler("text/html", INBOX);
    expect(html).toContain("which road holds?");
    expect(html).toContain(BRAID);
    expect(html).not.toContain("for one arm alone");
    expect(html).not.toContain("a note to another");
    expect(html).not.toContain("an old-shape entry");
  });

  test("RED: a reader that names one stream reads that stream's letters alone; the pet's stay the pet's", () => {
    expect(e.wiki.filterTiddlers(`[lares.inbox[${ARM}]]`)).toEqual([TO_ARM]);
    expect(e.wiki.filterTiddlers(`[lares.inbox[${SHRINE}skein/other.arm.reads]]`)).toEqual([]);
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
    expect(asked).toEqual([{ word: "msg", params: { stream: "skein", note: "the north road holds", to: BRAID, "caused-by": ASK } }]);
    expect(e.wiki.getTiddler(draft)).toBeUndefined();   // the draft rides state and leaves on send
    expect(inbox()).toEqual([]);
  });

  test("CONTROL: a send with no note renders disabled and fires nothing", () => {
    expect(sends().has("$:/state/lares/compose/new")).toBe(false);
  });
});
