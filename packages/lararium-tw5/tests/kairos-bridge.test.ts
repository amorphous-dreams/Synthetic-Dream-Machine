import { expect, test, vi } from "vitest";
import { startKairosBridge } from "../src/kairos-bridge.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

const settle = async () => { for (let i = 0; i < 8; i++) await new Promise((resolve) => setTimeout(resolve, 0)); };

test.skipIf(wikiSkip)("a changed result issues once and its recorded digest survives reboot", async () => {
  const engine = await bootTestWiki({ tiddlers: [
    { title: "$:/config/lares/kairos/landed", on: "[tag[work/landed]]", act: "lar:///engine.record.puts", args: "{}" },
  ] });
  const wiki = engine.wiki as unknown as Parameters<typeof startKairosBridge>[0];
  const issue = vi.fn(async (_act: unknown, digest: string) => {
    wiki.addTiddler({ title: `kairos/landed/${digest.slice(0, 12)}` });
  });
  let stop = startKairosBridge(wiki, "face", issue, () => {});
  await settle();
  issue.mockClear();
  wiki.addTiddler({ title: "Work", tags: "work/landed", text: "landed" });
  await settle();
  expect(issue).toHaveBeenCalledTimes(1);
  stop();
  stop = startKairosBridge(wiki, "face", issue, () => {});
  await settle();
  expect(issue).toHaveBeenCalledTimes(1);
  stop();
});
