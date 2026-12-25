/**
 * test-wiki — one door to a booted TiddlyWiki, for every suite that asks the wiki rather than a module.
 *
 * ── WHY ONE DOOR ────────────────────────────────────────────────────────────────────────────────
 * The suites that ask a real wiki each re-derived the same three things: where the vendored core blob
 * sits, what to do when it is absent, and which plugins the grammar needs. Three facts in six
 * spellings drift the way every such set drifts — a plugin added to five of them reads correct in each
 * file while the sixth quietly tests an older grammar.
 *
 * WHAT A SUITE CALLS DECIDES, never what it constructs. Six ask a wiki to answer — three through
 * `exportCarrierFile`, one through `$tw.wiki.deserializeTiddlers`, one across two describes of its own,
 * and `wiki-sense-vm` through a boot it keeps, since the PACKED ARTIFACT is what that suite witnesses
 * and a door loading the source JSON would test away the drift it watches for.
 *
 * Constructing a `TW5Engine` does NOT make a suite one of them. `vm-grammar-boundary` builds an engine
 * and never boots it, driving a fake wiki to prove the host delegates decomposition to the VM rather
 * than deciding it — the engine there is a stand-in, and routing it through this door would replace the
 * fake it exists to hold. A suite belongs here when it needs a wiki to ANSWER, not to exist.
 *
 * The SKIP is the half worth naming. The core blob is a gitignored build artifact, so a fresh clone —
 * and CI's `test` job, which runs `pnpm -r test` with no build step — sees it absent. An anonymous
 * `skipIf` there drops a suite at exit 0, indistinguishable from a green run. Every skip this helper
 * hands back names itself and its cure in the reporter line.
 *
 * ── DRIVEN FROM OUTSIDE THE LIVE VESSEL ─────────────────────────────────────────────────────────
 * This stands its own engine and never reaches for a running daemon. A suite that asked the live
 * vessel would measure whatever that vessel happens to hold — its bags, its edits, its uptime — and
 * report the operator's state as the grammar's behaviour. The wiki here boots from the same core and
 * plugins a vessel does and holds nothing else, so what a test reads, the grammar put there.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/memetic-wikitext
 */

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { TW5Engine } from "../src/tw5-vm.js";
import LARES_MEMETIC_WIKITEXT_PLUGIN from "../plugins/lares-memetic-wikitext.json" with { type: "json" };
import LARES_LARARIUM_PLUGIN from "../plugins/lares-lararium.json" with { type: "json" };
import { TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME, TW5_CORE_SHA256 } from "../src/generated-tw5-version.js";
import type { TW5CoreBootBlob } from "../src/tw5-host-bridge.js";
import { readCarrierFiles } from "../src/carrier-files.js";
import { rootMetaFields } from "../src/root-meta.js";
import { deserializeCarrier } from "../src/deserializer.js";

/** Where the vendored core blob stands. */
export const CORE_PATH = path.join(TW5_CORE_DIR, TW5_CORE_SCRIPT_FILENAME);

/** The vendored core blob with the pin its bake carries (`TW5_CORE_SHA256`): a stale or tampered blob refuses to boot. */
export function vendoredCore(): TW5CoreBootBlob {
  return { bytes: new Uint8Array(readFileSync(CORE_PATH)), sha256: TW5_CORE_SHA256 };
}

/**
 * The skins a face-daemon or domain wiki loads, in load order: the grammar, then the house that depends on it. A rig booting a
 * house wiki hands these to `boot`.
 */
export function houseSkins(): Array<Record<string, unknown>> {
  return [
    LARES_MEMETIC_WIKITEXT_PLUGIN as unknown as Record<string, unknown>,
    LARES_LARARIUM_PLUGIN as unknown as Record<string, unknown>,
  ];
}

/** The repository root, for a suite reading real carriers off disk. */
export const REPO = new URL("../../..", import.meta.url).pathname;

/** Each house-canon carrier's text by the title its frame declares, walked once per process. */
let HOUSE_CANON: Map<string, string> | null = null;

/**
 * THE CARRIER THE HOUSE'S CANON HOLDS UNDER `title`: the corpus walk (`readCarrierFiles`, the walk the checkout floor cut reads),
 * narrowed to `bags/`, finds every tracked carrier there, and the one whose frame declares `title` answers with its whole text. A suite names
 * canon by its house address, never by a file path, so the record it seeds stands where the house finds it. Throws by title
 * where no carrier declares it.
 */
export function houseCarrier(title: string): string {
  if (!HOUSE_CANON) {
    HOUSE_CANON = new Map();
    for (const c of readCarrierFiles(REPO, "bags")) {
      const text = readFileSync(path.join(REPO, c.path), "utf8");
      const declared = rootMetaFields(text)["title"];
      if (typeof declared === "string" && declared) HOUSE_CANON.set(declared, text);
    }
  }
  const text = HOUSE_CANON.get(title);
  if (text === undefined) throw new Error(`houseCarrier: no carrier under bags/ declares ${title}`);
  return text;
}

/** The records the house's canon carries under `title`, deserialized as the floor cut reads a carrier (`deserializeCarrier`). */
export function houseCanon(title: string): Array<Record<string, string>> {
  return deserializeCarrier(houseCarrier(title), { title }).records as Array<Record<string, string>>;
}

/**
 * False when a wiki can boot; otherwise the reason AND its cure, ready to read in the reporter line.
 * Pass to `describe.skipIf` and interpolate into the describe title.
 */
export const wikiSkip: false | string = existsSync(CORE_PATH)
  ? false
  : `TW5 core blob absent at ${CORE_PATH} — run: pnpm --filter @lararium/tw5 build:tw5-vendor`;

/** Suffix for a describe title, so a skipped suite says why in the reporter rather than vanishing. */
export const skipNote = wikiSkip ? ` [SKIPPED: ${wikiSkip}]` : "";

/**
 * Boot a wiki holding the skins a house wiki loads (the grammar and the house) and nothing else; `skins: "grammar"` boots the
 * grammar alone, as a published wiki loads it.
 *
 * `extraPlugins` rides for a suite needing more than the skins; `tiddlers` seeds records the suite
 * authors itself. Both stay empty by default, so the plain call yields the same wiki every time.
 */
export async function bootTestWiki(opts: {
  extraPlugins?: Array<Record<string, unknown>>;
  tiddlers?: ReadonlyArray<Readonly<Record<string, string | string[]>>>;
  /** The skins to load: both (a face-daemon or domain wiki, the default) or the grammar alone (a published wiki). */
  skins?: "house" | "grammar";
  /** Wave zero: a wiki's own records in the nalu form, laid into the boot store after the boot set (`readIslandSeed`). */
  seed?: readonly Record<string, unknown>[];
} = {}): Promise<TW5Engine> {
  const engine = new TW5Engine();
  const grammarOnly = opts.skins === "grammar";
  await engine.boot(vendoredCore(), [
    ...(grammarOnly ? [LARES_MEMETIC_WIKITEXT_PLUGIN as unknown as Record<string, unknown>] : houseSkins()),
    ...(opts.extraPlugins ?? []),
  ], undefined, opts.seed ? { seedTiddlers: opts.seed } : undefined);
  for (const t of opts.tiddlers ?? []) engine.setTiddler(t);
  return engine;
}

/**
 * THE GLOBAL IMPORT PRAGMA — without it a rendered tiddler sees no grammar at all.
 *
 * TiddlyWiki carries global definitions through a FILTER, not through the wiki store: the core's
 * `$:/core/config/GlobalImportFilter` names `[all[shadows+tiddlers]tag[$:/tags/Global]]`, and the
 * ViewTemplate applies it with an `\import` pragma. A raw `renderTiddler` applies no template, so
 * every `\procedure` and `\widget` the plugin ships stays invisible and every sigil renders EMPTY.
 *
 * Measured: that silence cost three probes in one session, each reading as "the grammar is broken"
 * when the grammar had simply never been imported.
 */
export const GLOBAL_IMPORT = "\\import [all[shadows+tiddlers]tag[$:/tags/Global]!is[draft]]\n";

/**
 * Render wikitext AS A WIKI WOULD — grammar imported, one tiddler, HTML out.
 *
 * Whitespace collapses so a vector reads its own claim; a caller wanting exact bytes renders itself.
 */
export function renderWikitext(engine: TW5Engine, text: string, title = "lar:///test/render"): string {
  engine.setTiddler({ title, type: "text/vnd.tiddlywiki", text: GLOBAL_IMPORT + text });
  return engine.wiki.renderTiddler("text/html", title).replace(/\s+/g, " ").trim();
}

/** The parse tree a standing tiddler yields. `TW5Wiki`'s declared face carries no `parseTiddler`, so the reach sits here once. */
export function parseTree<Node>(engine: TW5Engine, title: string): Node[] {
  const wiki = engine.wiki as unknown as { parseTiddler(title: string): { tree: Node[] } };
  return wiki.parseTiddler(title).tree;
}
