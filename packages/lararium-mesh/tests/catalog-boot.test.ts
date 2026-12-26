/** catalog-boot: a vessel's one road to its catalog: a first boot keeps its pointer, and a dead pointer never re-founds twice. */
import { describe, expect, test } from "vitest";
import { generateAutomergeUrl, Repo, type AutomergeUrl } from "@automerge/automerge-repo";
import { bootCatalog, type CatalogBootPorts } from "../src/catalog-boot.js";
import type { LarDoc } from "../src/base-doc.js";

function vessel(url: string | null, refoundLost?: (message: string) => void) {
  const repo = new Repo();
  const pointer = { url };
  const boot = () => bootCatalog({ repo, authority: "test", url: pointer.url, find: (u: AutomergeUrl) => repo.find<LarDoc>(u),
    keep: (u) => { pointer.url = u; }, ...(refoundLost ? { refoundLost } : {}) } satisfies CatalogBootPorts);
  return { pointer, boot };
}

describe("bootCatalog", () => {
  test("a first boot keeps the catalog it founds, and the next boot opens the same one", async () => {
    const { pointer, boot } = vessel(null);
    const first = await boot();
    expect(pointer.url).toBe(first.url);
    expect((await boot()).url).toBe(first.url);
  });

  test("a blank catalog founded over a dead pointer gets kept, so the next boot opens the same one", async () => {
    const said: string[] = [];
    const dead = generateAutomergeUrl();
    const { pointer, boot } = vessel(dead, (m) => said.push(m));
    const first = await boot();
    expect(pointer.url).toBe(first.url);
    expect((await boot()).url).toBe(first.url);
    expect(said).toHaveLength(1);
    expect(said[0]).toContain("DATA-AMNESIA");
    expect(said[0]).toContain(dead);
  });

  test("a vessel that never re-founds lets a dead pointer's failure stand", async () => {
    const { pointer, boot } = vessel(generateAutomergeUrl());
    const before = pointer.url;
    await expect(boot()).rejects.toThrow();
    expect(pointer.url).toBe(before);
  });
});
