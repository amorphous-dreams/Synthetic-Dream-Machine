/** document-id: one hand reads the document an `automerge:` url names. */
import { describe, expect, test } from "vitest";
import { emptyLarDoc } from "../src/base-doc.js";
import { storedLarRecord } from "../src/stored-record.js";
import { DAEMON_CANON_TITLE_ROOT } from "../src/device-daemon-docs.js";
import { makeVesselOnlyDocs } from "../src/vessel-only-book.js";
import { documentIdOfUrl } from "../src/document-id.js";

describe("the document a url names", () => {
  test("D1 — the id alone, with its heads left behind; a bare id, an empty name or no text names none", () => {
    expect(documentIdOfUrl("automerge:abc")).toBe("abc");
    expect(documentIdOfUrl("automerge:abc#h1|h2")).toBe("abc");
    for (const none of ["abc", "automerge:", "automerge:#h1", "", null, undefined, 7]) expect(documentIdOfUrl(none)).toBeNull();
  });

  test("D2 RED — a vessel-only document named at its heads still stays on this vessel", () => {
    const title = `${DAEMON_CANON_TITLE_ROOT}garden`;
    const state = emptyLarDoc();
    state.tiddlers[title] = storedLarRecord(title, { text: "automerge:abc#h1" }, "test");
    const book = makeVesselOnlyDocs();
    book.refresh(state, "automerge:own#h2");
    expect([book.has("abc"), book.has("own")]).toEqual([true, true]);
  });
});
