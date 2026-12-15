import { describe, expect, test } from "vitest";
import { shorePendingLines } from "../src/commands/shore.js";
import { settlementPreview } from "../src/commands/shore-settlement.js";
const entries = [
  { island: "wiki", bagId: "work", uri: "lar:///ha.ka.ba/probe/a", path: "/a", settlement: { reason: "deletion-unobserved" } },
  { island: "daemon", bagId: "work", uri: "lar:///ha.ka.ba/probe/b", path: "/b", beneath: ["canon"], settlement: { reason: "lower-holder" } },
];
describe("the cast leads the keeper's guidance with measured entries", () => {
  test("list leads with settlement, gives real bag counts, and names each deferred reason", () => {
    const text = shorePendingLines(entries, new Map()).join("\n");
    expect(text.indexOf("lares shore settle")).toBeLessThan(text.indexOf("lares shore restore"));
    expect(text).toContain("work · 2 pending");
    expect(text).toContain("lower-holder");
    expect(text).toContain("deletion-unobserved");
    expect(text).toContain("  bag steps: `lares shore restore all=true count=2 bag=work` · `lares shore remove all=true count=2 bag=work`");
  });
  test("the preview names every entry's disposition beside grouped counts", () => {
    const text = settlementPreview(entries, true).join("\n");
    expect(text).toContain(entries[0]!.uri);
    expect(text).toContain(entries[1]!.uri);
    expect(text).toContain("remove");
    expect(text).toContain("lower-holder");
  });
});
