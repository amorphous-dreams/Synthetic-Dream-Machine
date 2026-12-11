import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { type Repo as RepoType } from "@lararium/mesh/automerge";
import { IslandAdaptor } from "../src/island-adaptor.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";

const Repo = createRequire(import.meta.resolve("@lararium/mesh"))("@automerge/automerge-repo").Repo as new (options: { network: unknown[] }) => RepoType;

describe.skipIf(!!wikiSkip)(`a prepare validates its composition cut at apply (nalu F4)${skipNote}`, () => {
  test("a store move between prepare and apply re-prepares: the wiki never shows the older answer the prepare read", async () => {
    const engine = await bootTestWiki();
    const bag = "lar:///ha.ka.ba/wikis/prepare-cut/working";
    const repo = new Repo({ network: [] });
    const working = new AutomergeDocStore(repo.create<LarDoc>(emptyLarDoc()), bag);
    const composite = new CompositeStore();
    composite.addLayer({ bagId: bag, store: working, writable: true });
    const T = "prepare/cut";
    const remote = { kind: "crdt-remote", edgeIsland: "prepare-cut-peer" } as const;
    // The store moves WHILE the prepare reads: the first read of T answers the older record, and the newer one lands in the doc
    // before the prepare hands its apply back.
    let prepares = 0;
    const resolve = composite.resolveLayered.bind(composite);
    composite.resolveLayered = async (title: string) => {
      const answer = await resolve(title);
      if (title === T && ++prepares === 1) await working.put({ tiddler: { title: T, text: "newer" } }, remote);
      return answer;
    };
    const wiki = engine.$tw.wiki as unknown as { addTiddler(t: unknown): void; getTiddler(title: string): { fields: Record<string, unknown> } | undefined };
    const shown: string[] = [];
    const add = wiki.addTiddler.bind(wiki);
    wiki.addTiddler = (tiddler) => {
      const fields = (tiddler as { fields?: Record<string, unknown> }).fields;
      if (fields?.title === T) shown.push(String(fields.text));
      add(tiddler);
    };
    const adaptor = new IslandAdaptor(engine, composite, "prepare-cut");
    adaptor.installLandingQueue(async () => {});
    adaptor.start();
    await working.put({ tiddler: { title: T, text: "older" } }, remote);
    await adaptor.landingIdle();
    expect(prepares, "the moved cut prepared the landing again").toBeGreaterThanOrEqual(2);
    expect(wiki.getTiddler(T)?.fields.text).toBe("newer");
    expect(shown, "the older answer the first prepare read never reached the wiki").not.toContain("older");
    await adaptor.stop();
    await repo.shutdown();
  });
});
