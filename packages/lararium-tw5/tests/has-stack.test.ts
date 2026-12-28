/**
 * has-stack.test.ts — the single-entity has-stack resolution core.
 *
 * The has-stack law: a carrier's `tags` field carries its component stack as full
 * lar:/// tags; system and free-form tags stay outside the stack (uri null).
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/has-stack
 */

import { describe, test, expect, vi } from "vitest";
import { stackOf } from "../src/has-stack.js";
import { stack } from "../src/filters/stack.js";
import type { TW5FilterSource } from "../src/types/tiddlywiki.js";
import { bootTestWiki, wikiSkip, skipNote } from "./test-wiki.js";

describe("has-stack — full lar:/// tags", () => {
  test("stackOf maps a tags field to entries: lar tags stand as their own uri, other tags ride outside with a null uri", () => {
    const entries = stackOf(["components/hook/attack", "lar:///ha.ka.ba/lares/api/pono/lar-uri", "$:/tags/Alert"]);
    expect(entries).toEqual([
      { tag: "components/hook/attack", uri: null },
      { tag: "lar:///ha.ka.ba/lares/api/pono/lar-uri", uri: "lar:///ha.ka.ba/lares/api/pono/lar-uri" },
      { tag: "$:/tags/Alert", uri: null },
    ]);
  });
});

describe.skipIf(wikiSkip)(`stack[] over a raw tags string${skipNote}`, () => {
  test("a [[two words]] tag stays one tag", async () => {
    vi.stubGlobal("$tw", (await bootTestWiki()).$tw);
    try {
      const source: TW5FilterSource = (iter) => iter({ fields: { tags: "[[lar:///ha.ka.ba/two words]] plain" } } as never, "Carrier");
      expect(stack(source, { operator: "stack", operand: "" } as never)).toEqual(["lar:///ha.ka.ba/two words"]);
    } finally { vi.unstubAllGlobals(); }
  });
});
