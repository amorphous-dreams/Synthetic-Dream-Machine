/**
 * api-root-renders — the API root (lar:///ha.ka.ba/lares/api) renders two halves live in the wiki's own engine: the acts by tag,
 * grouped by the compass the title carries (`lar.ha`, `lar.ka`, `lar.ba`), and the law by path. A carrier seated wearing the tag
 * appears at once; a forwarder at an older seat lists nowhere (operator, 2026-12-04, RULED on lar:///ha.ka.ba/kahua/memory/work/affords-surface).
 *
 * Meme: lar:///ha.ka.ba/lares/api
 */
import { describe, test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { ORACLE_BAG } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { makeWikiRenderReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { HOUSE_FILTERS_TITLE } from "../src/house-filters.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { bootTestWiki, wikiSkip } from "./test-wiki.js";

const DAEMON = bagUri("daemon");
const WORKING_POINTER = "lar:///ha.ka.ba/lararium/config/current-wiki-bag";
const API = "lar:///ha.ka.ba/lares/api";
const canon = (rel: string): string => readFileSync(new URL(`../../../bags/lares/${rel}`, import.meta.url), "utf8");
const headTitleOf = (text: string): string => /^title\s*=\s*"([^"]+)"/m.exec(text)![1]!;
const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

async function rig() {
  const engine = await bootTestWiki({ tiddlers: [{ title: WORKING_POINTER, text: DAEMON }] });
  for (const rel of ["ha.ka.ba/lares/api.mem", "ha.ka.ba/lares/api/filters.mem", "engine.record.reads.mem", "engine.law.indexes.mem", "face.draft.reads.mem"]) {
    const text = canon(rel);
    engine.ingestCarrier(headTitleOf(text), text, { "$origin-bag": ORACLE_BAG });
  }
  // A forwarder at an older seat wears no tag.
  engine.wiki.addTiddler({ title: "lar:///ha.ka.ba/lares/afford/engine.record.reads", "forward-to": "lar:///engine.record.reads", text: "" });
  const composite = new CompositeStore();
  const oracle = new MemoryTiddlerStore(ORACLE_BAG);
  await oracle.put({ tiddler: { title: HOUSE_FILTERS_TITLE, text: canon("ha.ka.ba/lares/api/filters.mem"), type: "text/vnd.tiddlywiki" } }, { kind: "boot" } as never);
  composite.addLayer({ bagId: ORACLE_BAG, store: oracle, writable: false });
  composite.addLayer({ bagId: DAEMON, store: new MemoryTiddlerStore(DAEMON), writable: true });
  const opts: TiddlerVerbOptions = { composite, tw5: engine };
  const render = async (text: string): Promise<string> => String((await makeWikiRenderReactor(opts)({ recipe: "default", text }, ctx()))["text"]);
  return { engine, render };
}

describe.skipIf(wikiSkip)("the API root renders its halves live", () => {
  test("the acts group by heading by default, each act once, the forwarder nowhere", async () => {
    const { render } = await rig();
    const out = await render(`{{${API}#/acts}}`);
    expect(out).toMatch(/engine[\s\S]*engine\.law\.indexes[\s\S]*engine\.record\.reads[\s\S]*face[\s\S]*face\.draft\.reads/);
    expect(out.match(/engine\.record\.reads/g)?.length).toBe(1);
    expect(out).not.toContain("lares/afford/");
  });

  test("the compass state turns the facet to the dynamic", async () => {
    const { engine, render } = await rig();
    engine.wiki.addTiddler({ title: "$:/state/lares/api/compass", text: "lar.ba" });
    const out = await render(`{{${API}#/acts}}`);
    expect(out).toMatch(/indexes[\s\S]*engine\.law\.indexes[\s\S]*reads[\s\S]*engine\.record\.reads[\s\S]*face\.draft\.reads/);
  });

  test("the law lists by path", async () => {
    const { render } = await rig();
    expect(await render(`{{${API}#/law}}`)).toContain("filters");
  });
});
