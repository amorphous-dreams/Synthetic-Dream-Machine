/**
 * e2e/the-catalog-answers — `lar://catalog/` reads the wikis and bags a house holds. A wiki made at the CLI stands in the next
 * read with no restart, no answer carries a document id, and a save at the address refuses by name.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openStaged, type CliResult, type LarInstance } from "../harness/instance.js";

const dataOf = (r: CliResult): Record<string, unknown> => ((r.json?.["data"] ?? {}) as Record<string, unknown>);

describe.skipIf(process.env["LAR_TARGET"] === "live")("the catalog answers at its own address", () => {
  let lar: LarInstance;
  beforeAll(async () => { lar = await openStaged({ tag: "catalog-answers" }); });
  afterAll(async () => { await lar?.stop(); });

  test("a wiki made at the CLI stands in the next read, its document id stays out, and a save refuses", async () => {
    const list = () => lar.cli(["get", "title=lar://catalog/", "filter=[field:kind[registry]]", "all=true", "json=true"]);
    const before = await list();
    expect(before.code, before.stdout + before.stderr).toBe(0);
    const made = await lar.cli(["put", "title=garden:lar:///", "create=true", "json=true"]);
    expect(made.code, made.stderr + made.stdout).toBe(0);
    const garden = `lar:///ha.ka.ba/bags/${String((made.json?.["data"] as { slug?: string })?.slug)}`, at = `title=${garden.replace("lar:///", "lar://catalog/")}`;
    expect(garden).toMatch(/\/id-[a-z0-9]+$/);
    expect(dataOf(before)["titles"]).not.toContain(garden);
    const after = await list();
    expect(dataOf(after)["titles"], after.stdout + after.stderr).toContain(garden);
    const one = await lar.cli(["get", at, "aperture=arc", "json=true"]);
    expect(one.code, one.stderr).toBe(0);
    expect((dataOf(one)["tiddler"] as { fields: Record<string, string> }).fields["title"]).toBe(garden);
    expect(one.stdout + after.stdout).not.toContain("automerge:");
    const save = await lar.cli(["put", at, "text=no", "json=true"]);
    expect(save.code).not.toBe(0);
    expect(save.stdout + save.stderr).toContain("catalog-read-only");
  });
});
