// vm-grammar-boundary: exempt (this suite reads the machine's own call scanner, the module under test)
/**
 * A CALL NAMES ITS SECTION: whole `lar:` address in memory, `#/slot` in a file and an edit box.
 */
import { describe, expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { carrierFiles } from "../src/carrier-files.js";
import { callsShort, callsWhole, ownCalls } from "../src/meme-ast/ahu-scan.js";
import { expandMemeRefs, memeticWikitextDeserializer } from "../src/deserializer.js";
import { retitled } from "../src/ingest-gate.js";
import { familyRefsOf, retitleSlotsInWiki } from "../src/place-meme.js";

const PAGE = "lar:///a.b.c/page";
const call = (slot: string): string => `<<~ kahea ahu slot=\`${slot}\`>>`;

describe("the pair", () => {
  test("every half-typed prefix keeps the editor's bytes", () => {
    const page = "<<~ set lares=`aim`>>\n<<~ oracle throw=`x`>>\n" + call("#/a");
    for (let i = 0; i < page.length; i++) {
      const prefix = page.slice(0, i);
      expect(callsShort(PAGE, prefix)).toBe(prefix);
      expect(callsWhole(PAGE, prefix)).toBe(prefix);
      expect(ownCalls(PAGE, prefix)).toEqual([]);
    }
    expect(ownCalls(PAGE, page)).toHaveLength(1);
  });
  test.each([
    ["a call on the page", PAGE, `x ${call("#/a")} y`, `x ${call(`${PAGE}#/a`)} y`],
    ["a call from a section reads against the page", `${PAGE}#/a`, call("#/a/b"), call(`${PAGE}#/a/b`)],
    ["a pointer beside the slot stays", PAGE, "<<~ kahea ahu slot=`#/a` to=`lar:///q`>>", `<<~ kahea ahu slot=\`${PAGE}#/a\` to=\`lar:///q\`>>`],
  ])("%s", (_what, title, short, whole) => {
    expect([callsWhole(title, short), callsShort(title, whole), callsWhole(title, whole), callsShort(title, short)]).toEqual([whole, short, whole, short]);
  });

  test.each([
    ["another page's section", PAGE, call("lar:///a.b.c/other#/a")],
    ["a page whose name opens with this one", PAGE, call(`${PAGE}-two#/a`)],
    ["a call shown in backticks", PAGE, `\`\`${call("#/a")}\`\``],
    ["a call shown in a fence", PAGE, `\`\`\`\n${call("#/a")}\n\`\`\``],
    ["a half-typed call", PAGE, "<<~ kahea ahu slot=`#/a"],
    ["a title with no address", "C# notes", call("#/a")],
  ])("%s stays as it stands", (_what, title, text) => {
    expect([callsWhole(title, text), callsShort(title, text)]).toEqual([text, text]);
  });

  test("both spellings name one section, and another page's names none", () => {
    const text = [call("#/a"), call(`${PAGE}#/b`), call("lar:///a.b.c/other#/c")].join("\n");
    expect(ownCalls(PAGE, text).map((c) => c.slot)).toEqual(["#/a", "#/b"]);
    expect(familyRefsOf(PAGE, { text }).map((r) => r.to)).toEqual([`${PAGE}#/a`, `${PAGE}#/b`]);
  });
});

test("every canon page: memory holds each own call whole, and the file it draws holds none", () => {
  const repo = new URL("../../..", import.meta.url).pathname;
  const files = carrierFiles(repo, "bags/lararium").filter((f) => f.endsWith(".mem"));
  const short: string[] = [], moved: string[] = [];
  let calls = 0;
  for (const file of files) {
    const title = `lar:///${file.slice("bags/lararium/".length, -".mem".length)}`, text = readFileSync(repo + file, "utf8");
    const records = memeticWikitextDeserializer(text, { title }) as Array<Record<string, unknown>>;
    const held = new Map(records.map((r) => [String(r["title"]), r] as const));
    for (const r of records) {
      const body = String(r["text"] ?? "");
      calls += ownCalls(String(r["title"]), body).length;
      if (callsWhole(String(r["title"]), body) !== body && !String(r["title"]).includes("#~")) short.push(String(r["title"]));
    }
    const drawn = expandMemeRefs((t) => held.get(t) as never, title);
    if (drawn !== null && callsShort(title, drawn) !== drawn) moved.push(file);
  }
  expect([calls > 1000, short, moved]).toEqual([true, [], []]);
});

describe("a rename", () => {
  test("a record's own calls follow its new title, and its calls to other pages stay", () => {
    const text = `${call(`${PAGE}#/a`)} ${call("lar:///a.b.c/other#/a")}`;
    expect(retitled({ title: PAGE, text }, "lar:///a.b.c/moved")["text"]).toBe(`${call("lar:///a.b.c/moved#/a")} ${call("lar:///a.b.c/other#/a")}`);
  });

  test("a stock rename moved the root alone: its sections and every call follow", () => {
    const to = "lar:///a.b.c/moved", held = new Map<string, Record<string, unknown>>();
    const put = (f: Record<string, unknown>): void => { held.set(String(f["title"]), f); };
    const type = "text/memetic-wikitext+tiddlywiki";
    put({ title: to, type, text: call(`${PAGE}#/a`) });
    put({ title: `${PAGE}#/a`, type, text: call(`${PAGE}#/a/b`) });
    put({ title: `${PAGE}#/a/b`, type, text: "deep" });
    retitleSlotsInWiki({ allTitles: () => [...held.keys()], getTiddler: (t) => held.has(t) ? { fields: held.get(t) } : undefined, addTiddler: put, deleteTiddler: (t) => { held.delete(t); } }, PAGE, to);
    expect(Object.fromEntries([...held].map(([t, f]) => [t, f["text"]]))).toEqual(Object.fromEntries([[to, call(`${to}#/a`)], [`${to}#/a`, call(`${to}#/a/b`)], [`${to}#/a/b`, "deep"]]));
  });

  test("the other page holds a section of that name: theirs stands, ours waits beside it as a draft that names the page it left, and equal words wait nowhere", () => {
    const to = "lar:///a.b.c/standing", held = new Map<string, Record<string, unknown>>();
    const put = (f: Record<string, unknown>): void => { held.set(String(f["title"]), f); };
    const wiki = { allTitles: () => [...held.keys()], getTiddler: (t: string) => held.has(t) ? { fields: held.get(t) } : undefined, addTiddler: put, deleteTiddler: (t: string) => { held.delete(t); } };
    put({ title: to, text: `${call(`${PAGE}#/a`)} ${call(`${PAGE}#/b`)}` });
    put({ title: `${PAGE}#/a`, text: "ours", caption: "only ours", modified: "20261201000000000" }); put({ title: `${to}#/a`, text: "theirs", icon: "only theirs", modified: "20261202000000000" });
    put({ title: `${PAGE}#/b`, text: "alike", tags: ["ours"] }); put({ title: `${to}#/b`, text: "alike", caption: "theirs" });
    const earlier = `Draft of '${to}#/a' by ${PAGE}`;
    put({ title: earlier, text: "an earlier wait" });
    expect(retitleSlotsInWiki(wiki, PAGE, to).sort()).toEqual([`${to}#/a`, `${to}#/b`]);
    expect([...held.keys()].filter((t) => t.startsWith(`${PAGE}#`))).toEqual([]);
    expect(held.get(`${to}#/a`)).toEqual({ title: `${to}#/a`, text: "theirs", icon: "only theirs", caption: "only ours", modified: "20261202000000000" });
    expect(held.get(`${to}#/b`)).toMatchObject({ text: "alike", tags: ["ours"], caption: "theirs" });
    expect(held.get(earlier)!["text"]).toBe("an earlier wait");
    const drafts = [...held.values()].filter((f) => f["draft.of"] !== undefined);
    expect(drafts).toEqual([expect.objectContaining({ title: expect.stringMatching(/ by lar:\/\/\/\S+ #[0-9a-f]{8}$/), "lar-conflict-fields": "text", "draft.of": `${to}#/a`, "draft.title": `${to}#/a`, "lar-conflict-actor": PAGE, text: "ours" })]);
  });
});
