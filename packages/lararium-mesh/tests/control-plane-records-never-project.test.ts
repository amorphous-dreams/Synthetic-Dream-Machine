import { describe, expect, test } from "vitest";
import { PROJECTION_FILTER_TEXT, projectionWithheld } from "../src/projection-filter.js";
import { OUTCOME_URI_PREFIX, concludeVerb, verdictEntryOf } from "../src/verb-tiddler.js";

describe("record titles do not decide residency", () => {
  test("verdict entry titles remain ordinary content under the default filter", () => {
    const fact = verdictEntryOf(concludeVerb({ requestId: "r1", verb: "load", status: "done", cause: "c", batchMode: "best-effort" }));
    expect(String(fact.tiddler.title).startsWith(OUTCOME_URI_PREFIX)).toBe(true);
    for (const title of [String(fact.tiddler.title)]) {
      expect(projectionWithheld(title), title).toBe(false);
    }
    expect(PROJECTION_FILTER_TEXT.base).not.toContain("daemon");
  });
});
