/**
 * e2e/docs-library-reads — a library of plain pages seats no carrier of its own, and every read on it still answers: the call routes
 * through the caller's own carriers and reads in the wiki it names. THE WAKE'S ADVICE RUNS AS PRINTED: each call the session hook's
 * library line shows goes to the built CLI word for word, so the line never teaches a call the house refuses.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openStaged, type CliResult, type LarInstance } from "../harness/instance.js";
// @ts-expect-error: the hook ships as a plain module and carries no types.
import { docsArgv, docsLines } from "../../packages/lares-cli/.claude-plugin/hooks/lares-wake-core.mjs";

const dataOf = (r: CliResult): Record<string, unknown> => ((r.json?.["data"] ?? {}) as Record<string, unknown>);
/** Each `get(name="value", …)` a line prints, as the words a terminal hands the CLI. */
const printedGets = (line: string): string[][] => [...line.matchAll(/get\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)]
  .map((m) => [...m[1]!.matchAll(/(\w+)="([^"]*)"/g)].map((a) => `${a[1]}=${a[2]}`));

describe.skipIf(process.env["LAR_TARGET"] === "live")("a library of plain pages answers through the caller's own carriers", () => {
  let lar: LarInstance;
  beforeAll(async () => { lar = await openStaged({ tag: "docs-library" }); }, 240_000);
  afterAll(async () => { await lar?.stop(); });

  test("the wake line's own calls, run on the built CLI: a page opens by its title, and a filter lists the operators", async () => {
    const status = await lar.cli([...docsArgv()]);
    const line = docsLines({ stdout: status.stdout, stderr: status.stderr, code: status.code, status: status.code });
    const [page, operators, ...more] = printedGets(line);
    expect(more, line).toEqual([]);
    const read = await lar.cli(["get", ...page!, "json=true"]);
    expect(read.code, read.stderr).toBe(0);
    expect((dataOf(read)["tiddler"] as { fields: Record<string, string> }).fields["tags"]).toContain("Filter Operators");
    const listed = await lar.cli(["get", ...operators!, "json=true"]);
    expect(listed.code, listed.stderr).toBe(0);
    expect((dataOf(listed)["titles"] as string[]).length).toBeGreaterThan(10);
    // The dev edition lies on the same floor; neither edition stands as a wiki, so its old address gets the plain miss, which lists the herm.
    const dev = await lar.cli(["get", "title=herm:lar:///", "filter=[prefix[How to Create a Custom Cascade]]", "json=true"]);
    expect(dev.code, dev.stderr).toBe(0);
    expect((dataOf(dev)["titles"] as string[]).length).toBeGreaterThan(0);
    const old = await lar.cli(["get", "title=lar://tw5-docs/", "filter=[all[tiddlers]limit[3]]", "json=true"]);
    expect(old.code).not.toBe(0);
    expect(old.stdout + old.stderr).toMatch(/herm/);
    const memes = await lar.cli(["get", "title=lar://lares/", "meme=true", "json=true"]);
    expect(memes.code, memes.stderr).toBe(0);
    expect(dataOf(memes)).toMatchObject({ recipe: "lares" });
    expect((dataOf(memes)["roots"] as unknown[]).length).toBeGreaterThan(0);
  }, 180_000);
});
