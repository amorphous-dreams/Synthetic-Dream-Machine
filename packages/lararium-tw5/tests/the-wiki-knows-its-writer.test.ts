/** The house tells TiddlyWiki who writes, in TiddlyWiki's own tiddler, by the id its face signs as there: the core stamps each author and names each draft, and no document takes the tiddler itself. */
import { expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { bridgeWikiToAdaptor } from "../src/outbound-bridge.js";
import { seedDrained } from "../src/island-recipe.js";
import { standIslandOverSeed } from "./island-over-seed.js";
import { wikiSkip } from "./test-wiki.js";

const SLUG = "writer", WORKING = wikiSlotUri(SLUG, "working"), PERSONAL = wikiSlotUri(SLUG, "personal"), ANA = "bf7c7adfb525";

test.skipIf(wikiSkip)("a save names its writer by id, a draft carries it, and the username stays in memory", async () => {
  const repo = openRepo({ backend: new MemoryBackend() });
  const working = await repo.create<LarDoc>(emptyLarDoc()), personal = await repo.create<LarDoc>(emptyLarDoc());
  const { tw5, adaptor } = await standIslandOverSeed({
    composite: new CompositeStore(), recipe: { wikiSlug: SLUG, bags: [] } as never, userId: ANA,
    ready: [{ slot: WORKING, handle: working }, { slot: PERSONAL, handle: personal }] as never,
  });
  const stop = bridgeWikiToAdaptor(tw5, adaptor);
  await seedDrained(tw5);
  const { wiki, Tiddler } = tw5.$tw as unknown as { wiki: any; Tiddler: new (...fields: unknown[]) => unknown };
  const say = (title: string): void => wiki.addTiddler(new Tiddler({ title, text: "stew" }, wiki.getCreationFields(), wiki.getModificationFields()));
  say("Soup");
  expect(wiki.generateDraftTitle("Soup")).toBe(`Draft of 'Soup' by ${ANA}`);
  wiki.addTiddler(new Tiddler(wiki.getTiddler("$:/status/UserName"), { text: ANA }));
  await new Promise((resolve) => setTimeout(resolve, 30));
  await adaptor.boundary();
  expect((await new AutomergeDocStore(working, WORKING).get("Soup"))!.tiddler).toMatchObject({ creator: ANA, modifier: ANA });
  for (const [doc, bag] of [[working, WORKING], [personal, PERSONAL]] as const) expect(await new AutomergeDocStore(doc, bag).listVisible()).not.toContain("$:/status/UserName");
  stop();
});
