/**
 * THE TIME OF THE ACT: a `takes/time needs/always` arg the caller leaves unnamed reads the call host's `now` once, on every
 * surface, as testimony; a named one stands; no seam, no stamp; an arg that needs no time never gains one.
 */
import { describe, test, expect } from "vitest";
import { bindCall } from "../src/modules/call.js";

const ADDRESS = "lar:///test.cast.throws";
const records: Record<string, string> = {
  [`${ADDRESS}#/takes`]: [
    "<<has entity=`arg` name=`asking` params=`takes/words ~ the question`>>",
    "<<has entity=`arg` name=`at` params=`takes/time needs/always skins/mcp,tw5,console ~ the time of the act`>>",
    "<<has entity=`arg` name=`as-of` params=`takes/time ~ a reading's past, never stamped`>>",
  ].join("\n"),
};
const reader = { textOf: (t: string): string | undefined => records[t] } as unknown as Parameters<typeof bindCall>[0];
const now = (): string => "2026-11-28T12:00:00.000Z";

describe("bindCall stamps the time of the act", () => {
  test("RED: an unnamed needs/always time reads the host's now on the cli, where the arg takes no value, and on tw5", () => {
    expect(bindCall(reader, ADDRESS, ADDRESS, "cast", { asking: "which lane" }, "cli", now)).toMatchObject({ asking: "which lane", at: now() });
    expect(bindCall(reader, ADDRESS, ADDRESS, "cast", { asking: "which lane" }, "tw5", now)).toMatchObject({ at: now() });
  });

  test("a named time stands, a time that needs nothing gains none, and no seam stamps nothing", () => {
    expect(bindCall(reader, ADDRESS, ADDRESS, "cast", { at: "2026-01-01T00:00:00.000Z" }, "tw5", now)["at"]).toBe("2026-01-01T00:00:00.000Z");
    expect(bindCall(reader, ADDRESS, ADDRESS, "cast", {}, "tw5", now)["as-of"]).toBeUndefined();
    expect(() => bindCall(reader, ADDRESS, ADDRESS, "cast", {}, "tw5")).toThrow(/needs at/);
  });
});
