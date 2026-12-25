/** AN INBOX READS AS LETTERS: the msg card draws its own answers, so a person reads who wrote, what they said, and where to read it whole. */
import { beforeEach, describe, expect, test } from "vitest";
import { STREAM_STAGE } from "../src/msg-log.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, type Answer, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

let c: CallRig;
const msg = (params: Record<string, unknown>, surface = "cli"): Promise<Answer> => c.on(surface, "msg", params);
const send = async (stream: string, note: string, more: Record<string, unknown> = {}): Promise<string> => (await msg({ stream, note, to: "alpha", ...more }))["title"];
const page = async (params: Record<string, unknown> = {}): Promise<string> => (await msg({ stream: "alpha", mu: "?0", ...params }))["human"];

describe.skipIf(wikiSkip)(`the msg card${skipNote}`, () => {
  beforeEach(async () => {
    c = await callRig({ cards: ["lar:///engine.msg.lands"] });
    c.table.register("wiki-render", makeWikiRenderReactor(c.opts));
  });

  test("a letter names its writer and shows its words as written, with the line that reads it whole", async () => {
    const at = await send("tern", 'The "north" road $(title)$ holds.\n\n* [[bring]] rope', { from: "lar:///ha.ka.ba/shrine/spirit/tern/river.names.bank" });
    expect(await page()).toBe([
      "1 letter waits for alpha.", "", "From tern, at work on river.names.bank:", '    The "north" road $(title)$ holds.', "    ", "    * [[bring]] rope",
      `  Read it whole: lares get title=${at} aperture=arc`, "", "Answer one: lares msg stream=alpha to=<writer> caused-by=<title> note='<your words>'",
    ].join("\n"));
  });

  test("each writer's newest comes first, then the older ones; past five the page counts the rest and lists them by one line", async () => {
    for (const note of ["one", "two", "three", "four", "five"]) await send("tern", `tern ${note}`);
    await send("skein", "skein one"); await send("skein", "skein two");
    const drawn = await page();
    expect(drawn.match(/^ {4}.+$/gm)).toEqual(["skein two", "tern five", "skein one", "tern four", "tern three"].map((words) => `    ${words}`));
    expect(drawn).toContain("7 letters wait for alpha, the newest from each writer first.");
    expect(drawn).toContain("2 more wait. List every letter: lares get filter='[lares.inbox[alpha]]' fields=stream,note all=true");
  });

  test("a long letter shows its first lines and marks each cut", async () => {
    await send("tern", ["word ".repeat(100).trim(), "x".repeat(400), "", "", "same", "same"].join("\n"));
    const lines = (await page()).split("\n").filter((line) => line.startsWith("    "));
    expect(lines.map((line) => line.trim().length)).toEqual([296, 302, 0, 0, 4, 1]);
    expect(lines.at(-1)).toBe("    …");
  });

  test("an open clue reads as one line, its words and what it points at", async () => {
    const draft = "lar:///ha.ka.ba/memory/draft/one", { hash } = await c.call("put", { title: draft, text: "a draft", create: true });
    await msg({ stream: "alpha", note: "built", about: `${draft}@${hash}`, "drift-ward": "nobody ran it · ↻ L-Prime" });
    const clue = `\n\n1 open clue waits for somebody to test:\n  nobody ran it (points at ${draft})\nList every clue: lares get filter='[lares.clues[open],`;
    expect(await page()).toBe(`No letter waits for alpha.${clue}[alpha]]' fields=drift-ward,about all=true`);
    expect(await page({ stream: "tern", about: draft })).toBe(`No letter waits for tern.${clue}[],[${draft}]]' fields=drift-ward,about all=true`);
  });

  test("an empty inbox says so in one sentence, from every skin", async () => {
    for (const surface of ["cli", "mcp", "console"]) expect((await msg({ stream: "alpha", mu: "?0" }, surface))["human"]).toBe("No letter waits for alpha.");
  });

  test("a landing says what landed, where it stands and where it arrives, and that no disk holds it yet; a rerun says nothing new landed", async () => {
    const unkept = "\n  It rests on no disk yet, so a stop may drop it: no shore stands over this engine: the record stands in engine memory alone";
    const line = { stream: "tern", to: "alpha", note: "the tide $(to)$ turns\nbring rope" }, first = await msg(line);
    const said = `, a letter to alpha:\n    the tide $(to)$ turns\n    bring rope\n  It stands at ${first["title"]}\n`;
    expect(first["human"]).toBe(`Landed${said}  It reaches its reader at ${first["delivers"]}\n  It opens a new stream, ${STREAM_STAGE}tern${unkept}`);
    expect((await msg(line))["human"]).toContain(`Already landed, so nothing new landed${said.trimEnd()}`);
    const thought = await msg({ stream: "tern", note: "a thought" });
    expect(thought["human"]).toBe(`Landed, a thought on the stream of tern:\n    a thought\n  It stands at ${thought["title"]}\n  It follows ${first["title"]}${unkept}`);
  });

  test("a withdrawal names what left, and a preview keeps the fields it would land", async () => {
    const at = await send("tern", "never mind");
    expect((await msg({ stream: "tern", mu: "00" }))["human"]).toBe(`Withdrawn: ${at}`);
    expect(c.stands(at)).toBe(false);
    const dry = await msg({ stream: "tern", note: "a preview", mu: "_!" });
    expect([dry["page"], dry["dry"], c.stands(dry["title"])]).toEqual([undefined, "diff", false]);
  });
});
