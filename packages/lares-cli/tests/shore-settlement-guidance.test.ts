import { describe, expect, test } from "vitest";
import { settlementPreview } from "../src/commands/shore-settlement.js";
const entries = [
  { island: "wiki", bagId: "work", uri: "lar:///ha.ka.ba/probe/a", path: "/a", settlement: { reason: "deletion-unobserved" } },
  { island: "daemon", bagId: "work", uri: "lar:///ha.ka.ba/probe/b", path: "/b", beneath: ["canon"], settlement: { reason: "lower-holder" } },
];
describe("the settle preview names what it would do", () => {
  test("the preview names every entry's disposition beside grouped counts", () => {
    const text = settlementPreview(entries, true).join("\n");
    expect(text).toContain(entries[0]!.uri);
    expect(text).toContain(entries[1]!.uri);
    expect(text).toContain("remove");
    expect(text).toContain("lower-holder");
  });
});
