import { expect, test } from "vitest";
import { cmdMemory } from "../src/commands/memory.js";
import { parseArgs } from "../src/parse-args.js";

test("the memory cast previews without yes and carries one explicit confirmation to the existing host hand", async () => {
  const runs: string[][] = [];
  const run = (line: string[]) => { runs.push(line); return 0; };
  expect(await cmdMemory(parseArgs(["memory", "aftermath", "work=ferry", "mu=_?", "json=true"]), { run })).toBe(0);
  expect(runs[0]).toContain("yes=false");
  expect(runs[0]).toContain("json=true");
  expect(runs[0]).toContain("request=lar:///ha.ka.ba/kahua/memory/aftermath/ferry");
  expect(await cmdMemory(parseArgs(["memory", "aftermath", "work=ferry", "yes=true", "pool=/fixture"]), { run })).toBe(0);
  expect(runs[1]).toContain("yes=true");
  expect(runs[1]).toContain("pool=/fixture");
});
