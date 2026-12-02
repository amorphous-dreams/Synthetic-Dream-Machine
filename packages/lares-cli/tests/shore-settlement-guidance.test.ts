import { describe, expect, test } from "vitest";
import { shorePendingLines, shoreArgs } from "../src/commands/shore.js";
import { settlementPreview } from "../src/commands/shore-settlement.js";
import { helpLines } from "../src/command-help.js";
import type { ParsedArgs } from "../src/parse-args.js";
const rows = [
  { island: "wiki", bagId: "work", uri: "lar:///ha.ka.ba/probe/a", path: "/a", settlement: { reason: "deletion-unobserved" } },
  { island: "daemon", bagId: "work", uri: "lar:///ha.ka.ba/probe/b", path: "/b", beneath: ["canon"], settlement: { reason: "lower-holder" } },
];
describe("the cast leads the keeper's guidance with measured rows", () => {
  test("list leads with settlement, gives real bag counts, and names each deferred reason", () => {
    const text = shorePendingLines(rows, new Map()).join("\n");
    expect(text.indexOf("lares shore settle")).toBeLessThan(text.indexOf("lares shore restore"));
    expect(text).toContain("work · 2 pending");
    expect(text).toContain("lower-holder");
    expect(text).toContain("deletion-unobserved");
    expect(text).not.toContain("count=<n>");
  });
  test("the preview names every row's disposition beside grouped counts", () => {
    const text = settlementPreview(rows, true).join("\n");
    expect(text).toContain(rows[0]!.uri);
    expect(text).toContain(rows[1]!.uri);
    expect(text).toContain("remove");
    expect(text).toContain("lower-holder");
  });
  test("the carried help describes the new cast, testimony, and compatible old resume", () => {
    const text = helpLines("shore settle").join("\n");
    expect(text).toContain("settle=unobserved");
    expect(text).toContain("journal");
    expect(text).toContain("pending=true");
    expect(shoreArgs("settle", { positional: ["settle"], options: { bag: "work" }, flags: { pending: true } } as unknown as ParsedArgs)).toEqual({ args: { op: "settle", bag: "work", pending: true } });
  });
});
