/**
 * A SLOT PATH CARRIES NO EMPTY SEGMENT. A nested open is READ verbatim — it already carries its
 * WHOLE path from the carrier root by canon — never composed against its enclosing slot's prefix.
 * Only a genuinely nested authored form (`#/parent/child` inside `#/parent`) joins with one `/`;
 * a RELATIVE form (`#/child` alone) reads as ITS OWN root-level address, not a suffix a reader
 * appends (the overcollapse this law retired — `carrier-check.ts`'s `nested-slot-outside-parent`
 * names it a fault).
 */
import { describe, test, expect } from "vitest";
import { deserializeCarrier, memeticWikitextDeserializer } from "../src/deserializer.js";

const URI = "lar:///t/x";

/** A framed meme with one parent slot holding one child slot, the two opened as given. */
const nested = (parent: string, child: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/x"\n\`\`\`\n\n` +
  `<<~ ahu slot=\`${parent}\`>>\n\nouter\n\n<<~ ahu slot=\`${child}\`>>\n\ninner\n\n<<~/ahu>>\n\n<<~/ahu>>\n\n` +
  `<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

const fragments = (text: string): string[] =>
  memeticWikitextDeserializer(text, { title: URI }).map((r) => String(r.title).split("#")[1] ?? "").filter(Boolean);

describe("★ the deserializer mints no // title ★", () => {
  test("★ a genuinely nested child (its own full path) joins with ONE slash ★", () => {
    expect(fragments(nested("#/parent", "#/parent/child"))).toContain("/parent/child");
  });
  // ONE SLOT, ONE ADDRESS — the scanner admits the rooted spelling only. An unrooted `#parent` opens no
  // slot at all, so its closer closes nothing: the family split leaves an ERROR, and the quoteblock
  // floor (`ahu.mem#/quoteblock-floor`) fences the whole chunk. No title is minted at any depth.
  test("an unrooted parent opens no slot — its closer closes nothing, so the whole chunk fences", () => {
    const records = memeticWikitextDeserializer(nested("#parent", "#/child"), { title: URI });
    expect(records.map((r) => r.title)).toEqual([URI]);
    expect(String(records[0]!.text)).toMatch(/^```text\n<<~ ahu slot=`#parent`>>/);
    expect(deserializeCarrier(nested("#parent", "#/child"), { title: URI }).floor?.message).toContain("ahu-orphan-close");
  });
  test("CONTROL: two unrooted opens mint no slot at either depth", () => {
    expect(fragments(nested("#parent", "#child"))).toEqual([]);
  });
  test("a RELATIVE authored child under a rooted parent reads verbatim — never silently appended", () => {
    const found = fragments(nested("#/parent", "#/child"));
    expect(found).toContain("/child");
    expect(found).not.toContain("/parent/child");
  });
  test("an operator-authored path that is NOT a descendant reads verbatim, segments whole", () => {
    expect(fragments(nested("#/a", "#/b/c"))).toContain("/b/c");
    expect(fragments(nested("#/a", "#/b/c"))).not.toContain("/a/b/c");
  });
  test("a genuinely nested multi-segment path still joins with one slash", () => {
    expect(fragments(nested("#/a", "#/a/b/c"))).toContain("/a/b/c");
  });
  test("no fragment anywhere carries an empty segment", () => {
    for (const f of [fragments(nested("#/parent", "#/parent/child")), fragments(nested("#/a", "#/a/b/c"))].flat()) {
      expect(f.includes("//")).toBe(false);
    }
  });
});
