/**
 * NOBODY TYPES OVER WORDS THEY CANNOT SEE. A person opens a long text its page names by hash: the box holds the whole text before it takes a
 * letter, and until the words come a line stands in the box's place. A stock TiddlyWiki with TiddlyWiki's own pencil and check mark, saving
 * through its own shore into real Automerge documents.
 */
import { createHash } from "node:crypto";
import { afterEach, describe, expect, test } from "vitest";
import { skipNote, wikiSkip } from "./test-wiki.js";
import { stopShores, workingBag } from "./wiki-shore-rig.js";
import { house } from "./write-road-rig.js";

const bytesOf = (text: string): Uint8Array => new TextEncoder().encode(text);
const cidOf = (bytes: Uint8Array): string => createHash("sha256").update(bytes).digest("hex");
const TITLE = "Book", LINES = ["The first line.", "The middle line.", "The last line."], BOOK = LINES.join("\n");
const named = (bytes: Uint8Array, type = "text/vnd.tiddlywiki"): { title: string } & Record<string, string> => ({ title: TITLE, type, textCid: cidOf(bytes), size: String(bytes.length) });
const page = named(bytesOf(BOOK));
type Page = Awaited<ReturnType<typeof house>>["p"];
/** The editor's body as TiddlyWiki's own edit template picks and draws it for a draft. */
const editor = (p: Page, draft: string): string => p.wiki.renderText("text/html", "text/vnd.tiddlywiki", "<$tiddler tiddler=<<draft>>><$transclude $tiddler='$:/core/ui/EditTemplate/body' $mode='block'/></$tiddler>", { variables: { draft } });
const box = (p: Page, draft: string): string | undefined => /<textarea[^>]*>([^<]*)/.exec(editor(p, draft))?.[1];
const other = { kind: "crdt-remote", edgeIsland: "brother" } as const;

afterEach(stopShores);

describe.skipIf(!!wikiSkip)(`a draft of a text named by its hash${skipNote}`, () => {
  /** One vessel whose shelf holds what `holds` names, and the page over it. */
  async function stand(fields: { title: string } & Record<string, string>, ...holds: Uint8Array[]) {
    const shelf = new Map(holds.map((bytes) => [cidOf(bytes), bytes])), h = await house({ working: [fields] }, undefined, { shelf });
    return { h, shelf, p: h.p };
  }

  test("one line typed into a long text saves as the whole text with that line, and no word leaves", async () => {
    const { h, p } = await stand(page, bytesOf(BOOK)), draft = p.open(TITLE);
    await h.idle();
    expect(box(p, draft)).toBe(BOOK);
    p.draftType(draft, { text: `${p.field(draft, "text")}\nMara's line.` });
    await h.idle(); p.save(draft); await h.idle();
    expect([h.held(TITLE, "text"), h.held(TITLE, "textCid"), h.held(TITLE, "size"), p.text(TITLE), p.drafts(), p.alerts()]).toEqual([`${BOOK}\nMara's line.`, undefined, undefined, `${BOOK}\nMara's line.`, {}, []]);
    await h.close();
  });

  test("until the words come no box stands, the line says so by name, and a save keeps the hash", async () => {
    const { h, p } = await stand(page), draft = p.open(TITLE);
    await h.idle();
    expect(editor(p, draft)).toContain("this text waits for its bytes.");
    expect(editor(p, draft)).not.toMatch(/<textarea|<input|<iframe/);
    p.draftType(draft, { tags: ["read"] }); p.save(draft); await h.idle();
    expect([h.held(TITLE, "text"), h.held(TITLE, "textCid"), h.held(TITLE, "tags"), p.drafts()]).toEqual([undefined, cidOf(bytesOf(BOOK)), "read", {}]);
    await h.close();
  });

  test("a draft left open and unfilled takes its words on the next visit", async () => {
    const { h, shelf, p } = await stand(page), draft = p.open(TITLE);
    await h.idle();
    shelf.set(cidOf(bytesOf(BOOK)), bytesOf(BOOK));
    await h.restart();
    expect([p.field(draft, "text"), p.field(draft, "textCid"), box(p, draft)]).toEqual([BOOK, "", BOOK]);
    await h.close();
  });

  test.each([["a tag", { tags: ["read"] }], ["nothing", {}]])("a person who changes %s and no word leaves the page naming its hash", async (_name, change) => {
    const { h, p } = await stand(page, bytesOf(BOOK)), draft = p.open(TITLE);
    await h.idle();
    expect(box(p, draft)).toBe(BOOK);
    p.draftType(draft, change); p.save(draft); await h.idle();
    expect([h.held(TITLE, "text"), h.held(TITLE, "textCid"), h.held(TITLE, "size"), h.held(TITLE, "tags"), p.drafts()]).toEqual([undefined, page["textCid"], page["size"], (change as { tags?: string[] }).tags?.[0], {}]);
    await h.close();
  });

  test("a person who clears the whole box on purpose saves an empty page", async () => {
    const { h, p } = await stand(page, bytesOf(BOOK)), draft = p.open(TITLE);
    await h.idle();
    p.draftType(draft, { text: "" }); await h.idle(); p.save(draft); await h.idle();
    expect([h.held(TITLE, "text"), h.held(TITLE, "textCid")]).toEqual(["", undefined]);
    await h.close();
  });

  const theirs = `${LINES[0]}\n${LINES[1]}\nThe last line, from Ben.`;
  test.each([["typed on the page", { title: TITLE, type: page["type"]!, text: theirs }], ["laid as another file", named(bytesOf(theirs))]])(
    "a save replaces the page whole, another hand's line %s included, and no draft stands", async (_name, moved) => {
      const { h, p } = await stand(page, bytesOf(BOOK), bytesOf(theirs)), draft = p.open(TITLE);
      await h.idle();
      p.draftType(draft, { text: BOOK.replace("The first line.", "The first line, from Mara.") }); await h.idle();
      await h.s.peer("working", (store) => store.put({ tiddler: moved }, other)); await h.idle();
      p.save(draft); await h.idle();
      expect([h.held(TITLE, "text"), h.held(TITLE, "textCid"), p.drafts()]).toEqual(["The first line, from Mara.\nThe middle line.\nThe last line.", undefined, {}]);
      await h.close();
    });

  test.each([["typed on the page", { title: TITLE, type: page["type"]!, text: "Ben's words." }], ["laid as another file", named(bytesOf("Ben's words."))]])(
    "a page made over whole, then saved from a draft, says the draft's words: %s", async (_name, moved) => {
      const { h, p } = await stand(named(bytesOf("One line.")), bytesOf("One line."), bytesOf("Ben's words.")), draft = p.open(TITLE);
      await h.idle();
      p.draftType(draft, { text: "Mara's words." }); await h.idle();
      await h.s.peer("working", (store) => store.put({ tiddler: moved }, other)); await h.idle();
      p.save(draft); await h.idle();
      expect([p.text(TITLE), ...Object.values(p.drafts(TITLE))]).toEqual(["Mara's words."]);
      await h.close();
    });

  test("two devices that hold one draft fill it once each, and no clash rises as they meet", async () => {
    const shelf = new Map([[cidOf(bytesOf(BOOK)), bytesOf(BOOK)]]), one = await house({ working: [page] }, undefined, { shelf }), draft = one.p.open(TITLE);
    await one.idle();
    const two = await house({}, { docs: one.docsNow(), name: "shore-road-two" }, { shelf });
    await two.idle();
    for (let round = 0; round < 2; round++) { one.s.handles[workingBag]!.merge(two.s.handles[workingBag]!); two.s.handles[workingBag]!.merge(one.s.handles[workingBag]!); await one.idle(); await two.idle(); }
    for (const { p } of [one, two]) expect([p.text(draft), Object.keys(p.drafts(TITLE))]).toEqual([BOOK, [draft]]);
    await one.close(); await two.close();
  });

  test.each([["a sound", "audio/mpeg", new Uint8Array([0x49, 0x44, 0x33, 0xff]), "<audio"], ["a text whose bytes its letters cannot give back", "text/plain", new Uint8Array([0x61, 0xff, 0x62]), "a�b"]])(
    "%s draws where the box would stand and takes no typing", async (_name, type, bytes, drawn) => {
      const { h, p } = await stand(named(bytes, type), bytes), draft = p.open(TITLE);
      editor(p, draft); await h.idle();
      expect(editor(p, draft)).toContain(drawn);
      expect(editor(p, draft)).not.toMatch(/<textarea|<input/);
      expect(p.field(draft, "textCid")).toBe(cidOf(bytes));
      await h.close();
    });
});
