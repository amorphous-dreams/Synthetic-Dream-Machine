/** The child gate's alert names the child by a log cursor, never by a wall clock. */
import { describe, expect, test } from "vitest";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";
import { memeAlertTitle, surfaceMemeAlert } from "../src/place-meme.js";

const CARRIER = "text/memetic-wikitext+tiddlywiki";
const ROOT = "lar:///t/child-gate-rail/root";

interface Wiki {
  addTiddler(fields: Record<string, unknown>): void;
  deleteTiddler(title: string): void;
  getTiddler(title: string): { fields: Record<string, unknown> } | undefined;
  getChangeCount(title: string): number;
  allTitles(): string[];
}

async function wikiWith(records: Array<Record<string, unknown>>): Promise<Wiki> {
  const engine = await bootTestWiki();
  const wiki = engine.$tw.wiki as unknown as Wiki;
  for (const record of records) wiki.addTiddler(record);
  return wiki;
}
const slot = (path: string) => ({ title: `${ROOT}#${path}`, type: CARRIER, text: `body of ${path}` });

describe.skipIf(wikiSkip)(`the child gate's rail${skipNote}`, () => {
  test("the child gate's rail names a log cursor, never a wall clock", async () => {
    const wiki = await wikiWith([{ title: ROOT, type: CARRIER, text: "root" }, slot("/a")]);
    surfaceMemeAlert(wiki as never, ROOT, { child: `${ROOT}#/a`, codes: ["torn"], why: "a test finding" });
    const alert = wiki.getTiddler(memeAlertTitle(ROOT))!.fields;
    expect(alert["seen-at"]).toBe(`${ROOT}#/a@${wiki.getChangeCount(`${ROOT}#/a`)}`);
    expect(alert["ts"]).toBeUndefined();
  });
});
