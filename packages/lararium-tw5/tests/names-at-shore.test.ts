/** NAMES INSIDE THE ENGINE, KEYS IN THE DOCUMENTS: every word a document holds reads as a name here and rests again as the word it came from. */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import type { LarTiddlerChange, LarTiddlerRecord } from "@lararium/mesh/tiddler-store";
import { handOfDraft, titleThrough } from "@lararium/mesh/draft-title";
import { NamesBook, namedStore, recordThrough } from "../src/names-at-shore.js";

const ANA = "bf7c7adfb525", BEN = "81b0e2c8ae58", CAT = "81b0ffffffff", me = { kind: "tw5-hook", instanceId: "a", hook: "th-saving-tiddler" } as never;
const book = (...entries: Array<[string, string]>): NamesBook => { const b = new NamesBook(); b.hold(entries); return b; };
const open = async () => {
  const handle = await openRepo({ backend: new MemoryBackend() }).create<LarDoc>(emptyLarDoc());
  return new AutomergeDocStore(handle, "lar:///ha.ka.ba/wikis/t/working");
};

describe("a word turns back to the word it came from", () => {
  const books: Record<string, Array<[string, string]>> = {
    "an empty book": [],
    "one name each": [[ANA, "ana"], [BEN, "ben"]],
    "two keys, one name": [[ANA, "sam"], [BEN, "sam"]],
    "two keys, one name, one beginning": [[BEN, "sam"], [CAT, "sam"]],
    "a name that copies the other's mark": [[ANA, "sam"], [BEN, "sam"], [CAT, "sam (81b0)"]],
    "a name that reads as a key": [[ANA, BEN], [BEN, "ben"]],
    "names that end as titles do": [[ANA, "ana"], [BEN, "ana 2"], [CAT, "ana #0a1b"]],
    "names with marks a title reads": [[ANA, "o' by 'x"], [BEN, "[[ben]]"], [CAT, "ana (no key)"]],
  };
  const words = [ANA, BEN, CAT, "140ae733af31", "ana", "ben", "sam", "sam (81b0)", "sam (bf7c)", "ana (no key)", "ana (no key) (no key)", "ana 2", "steward"];
  test.each(Object.entries(books))("%s", (_, entries) => {
    const b = book(...entries);
    for (const word of words) expect(b.keyed(b.named(word)), word).toBe(word);
    expect(new Set(words.map(b.named)).size).toBe(words.length);
    for (const word of words) for (const behind of ["", " 2", " #0a1b2c3d"]) for (const page of ["Soup", "it's by 'us' by me"]) {
      const title = `Draft of '${page}' by ${word}${behind}`;
      expect(titleThrough(titleThrough(title, b.named), b.keyed), title).toBe(title);
    }
  });

  test("two keys under one name both show the start of their key; a key with no name stands as itself; a plain word never borrows a name", () => {
    const b = book([ANA, "sam"], [BEN, "sam"], [CAT, "cat"]);
    expect([ANA, BEN, CAT, "140ae733af31", "cat"].map(b.named)).toEqual(["sam (bf7c)", "sam (81b0)", "cat", "140ae733af31", "cat (no key)"]);
    expect(b.keyed("cat")).toBe(CAT);
  });

  test("a draft's title names its hand, whatever stands behind it", () => {
    expect(["Draft of 'Soup' by ana", "Draft of 'Soup' by ana 2", `Draft of 'Soup' by ${ANA} #0a1b2c3d`, "Draft of 'Soup'", "Soup' by ana"].map(handOfDraft)).toEqual(["ana", "ana", ANA, null, null]);
  });

  test("every place a draft's title stands turns with it, and a record with nothing to turn stays the same object", () => {
    const b = book([ANA, "ana"]), title = `Draft of 'Soup' by ${ANA}`;
    const kept: LarTiddlerRecord = { tiddler: { title: `Draft of '${title}' by ${BEN}`, "draft.of": title, list: `[[${title}]] Soup`, tags: [title, "food"], modifier: ANA, creator: BEN, text: `see [[${title}]]` } as never, meta: { fork: { bag: "b", title, heads: [], page: { title, modifier: ANA } } } };
    const read = recordThrough(kept, b.named), t = read.tiddler as Record<string, unknown>;
    expect(t).toMatchObject({ "draft.of": "Draft of 'Soup' by ana", list: "[[Draft of 'Soup' by ana]] Soup", tags: ["Draft of 'Soup' by ana", "food"], modifier: "ana", creator: BEN, text: `see [[${title}]]` });
    expect(read.meta?.fork).toMatchObject({ title: "Draft of 'Soup' by ana", page: { title: "Draft of 'Soup' by ana", modifier: "ana" } });
    expect(recordThrough(read, b.keyed)).toEqual(kept);
    const plain: LarTiddlerRecord = { tiddler: { title: "Soup", text: "stew" } };
    expect(recordThrough(plain, b.named)).toBe(plain);
  });
});

describe("a document meets the wiki by names", () => {
  test("a write in names rests as keys, reads back in names, and a change is heard in names", async () => {
    const doc = await open(), s = namedStore(doc, book([ANA, "ana"])), heard: LarTiddlerChange[] = [];
    s.subscribe((change) => heard.push(change));
    await s.put({ tiddler: { title: "Draft of 'Soup' by ana", "draft.of": "Soup", modifier: "ana", text: "stew" } as never }, me);
    expect(await doc.listVisible()).toEqual([`Draft of 'Soup' by ${ANA}`]);
    expect((await doc.get(`Draft of 'Soup' by ${ANA}`))!.tiddler).toMatchObject({ modifier: ANA });
    expect(await s.listVisible()).toEqual(["Draft of 'Soup' by ana"]);
    expect(s.readNow("Draft of 'Soup' by ana").record!.tiddler).toMatchObject({ modifier: "ana" });
    expect(heard.map((change) => change.title)).toContain("Draft of 'Soup' by ana");
    await s.writeFamily([], [], me, { retracts: ["Draft of 'Soup' by ana"] });
    expect(await doc.listVisible()).toEqual([]);
  });

  test("a hand renamed in the book: the document holds still, and the wiki hears the old title leave and the new one stand", async () => {
    const doc = await open(), b = book([ANA, "ana"]), s = namedStore(doc, b), heard: Array<[string, boolean]> = [];
    await s.put({ tiddler: { title: "Draft of 'Soup' by ana", text: "stew" } as never }, me);
    await s.put({ tiddler: { title: "Soup", modifier: "ana", text: "stew" } as never }, me);
    await s.put({ tiddler: { title: "Bread", text: "rye" } as never }, me);
    const heads = doc.headsNow();
    s.subscribe((change) => heard.push([change.title, change.record !== null]));
    b.hold([[ANA, "anahera"]]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(heard).toEqual(expect.arrayContaining([["Draft of 'Soup' by ana", false], ["Draft of 'Soup' by anahera", true], ["Soup", true]]));
    expect(heard.some(([title]) => title === "Bread")).toBe(false);
    expect(doc.headsNow()).toEqual(heads);
    expect((await s.get("Soup"))!.tiddler).toMatchObject({ modifier: "anahera" });
  });
});
