/**
 * skins — the three plugin skins the one build packs, and the membership table that routes every module to one of them.
 *
 * THE GRAMMAR (`lares-memetic-wikitext`) holds what every reader of a meme needs: the parser, the wikirules, the deserializer,
 * meme-ast and meme-laws, the grammar cache, the frame and TOML libraries, the addressing filters, the sigil procedures and the
 * cascade templates. Its ratchet turns rarely: a parse change alters every meme's meaning.
 *
 * THE HOUSE (`lares-lararium`) holds what a face-daemon or domain wiki runs: the placement, the face, the
 * root services, the story, the nalu and reaction engines, the in-VM worldline read, wiki-sense,
 * the test floor's queue and ticket rule, the calendar, the meme fold and the spirit unfold, the widgets and the house config. It requires the grammar; the grammar requires nothing of it, and
 * the build refuses a grammar module whose bundle requires a house title.
 *
 * THE FORGE (`lares-lararium-forge`) holds what a forge realm's wiki alone runs: the wrapper that seats the Talos and Vulcan
 * passes at kilo, and the bench board. It loads over the house, which requires nothing of it; only the forge wiki's selection takes it
 * (`unnamedFloorPlugins`, mesh wiki-recipe), so every other wiki stands without the passes.
 *
 * A module the table does not class refuses the build by name: a new module never drifts into a skin unsorted. Static `.tid`
 * tiddlers class by the island they rest in (`tiddlers/`, `tiddlers-lararium/` or `tiddlers-forge/`). Every module TITLE stays where it stood, so
 * the heleuma anchors that name a module by title never move with the cut.
 *
 * THE CONTESTED LINES, RULED (the operator, 2026-11-24, the contested-lines ruling in memory/rulings; the test: grammar holds what a stranger's
 * wiki needs to read and render a meme, the house what a Lararium needs to run itself). The grammar keeps the render pair
 * (`modules/meme-project`, `modules/weave`, `filters/project`) and `filters/bag-path` (a pure function of the lar: URI, addressing
 * beside lar-path). The house takes `filters/meme-pin` (what a pin's target answers). `modules/import-floor-upgrader` takes the
 * ruling's glance and stays grammar: it reports the fence and torn-frame faults of any carrier a stranger's wiki imports,
 * reading no vessel state.
 *
 */

import { LARES_LARARIUM_FORGE_PLUGIN_URI, LARES_LARARIUM_PLUGIN_URI, LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";

export type SkinName = "grammar" | "lararium" | "forge";

export interface PluginSkin {
  readonly name: SkinName;
  /** The canonical `lar:` title the VM loads. */
  readonly title: string;
  /** The `$:/` drag-and-drop title stock TiddlyWiki loads. */
  readonly tw5Title: string;
  /** The file stem every artifact of this skin carries (`plugins/<stem>.json`, `standalone/<stem>.tid`, …). */
  readonly stem: string;
  /** The skin's source island (plugin.info + hand-authored `.tid`), relative to the package root. */
  readonly tiddlersDir: string;
  /** Where Vite writes this skin's CJS module tiddlers. */
  readonly tiddlerSrcDir: string;
  readonly moduleManifest: string;
  readonly sourceManifest: string;
  readonly packTranscript: string;
  /** The skins this one loads over: the pack boots them beside it (its startups require them) and exports this one alone. */
  readonly dependsOn: readonly PluginSkin[];
}

const TW5 = "lar:///ha.ka.ba/lararium/tw5/";

export const GRAMMAR_SKIN: PluginSkin = Object.freeze({
  name: "grammar",
  title: LARES_MEMETIC_WIKITEXT_PLUGIN_URI,
  tw5Title: "$:/plugins/lares/memetic-wikitext",
  stem: "lares-memetic-wikitext",
  tiddlersDir: "tiddlers",
  tiddlerSrcDir: "tiddlers/src",
  moduleManifest: "dist-plugin/module-manifest.json",
  sourceManifest: "dist-plugin/plugin-source-manifest.json",
  packTranscript: "dist-plugin/pack-transcript.json",
  dependsOn: [],
});

export const LARARIUM_SKIN: PluginSkin = Object.freeze({
  name: "lararium",
  title: LARES_LARARIUM_PLUGIN_URI,
  tw5Title: "$:/plugins/lares/lararium",
  stem: "lares-lararium",
  tiddlersDir: "tiddlers-lararium",
  tiddlerSrcDir: "tiddlers-lararium/src",
  moduleManifest: "dist-plugin/lararium/module-manifest.json",
  sourceManifest: "dist-plugin/lararium/plugin-source-manifest.json",
  packTranscript: "dist-plugin/lararium/pack-transcript.json",
  dependsOn: [GRAMMAR_SKIN],
});

export const FORGE_SKIN: PluginSkin = Object.freeze({
  name: "forge", title: LARES_LARARIUM_FORGE_PLUGIN_URI,
  tw5Title: "$:/plugins/lares/lararium-forge", stem: "lares-lararium-forge",
  tiddlersDir: "tiddlers-forge", tiddlerSrcDir: "tiddlers-forge/src",
  moduleManifest: "dist-plugin/forge/module-manifest.json",
  sourceManifest: "dist-plugin/forge/plugin-source-manifest.json",
  packTranscript: "dist-plugin/forge/pack-transcript.json",
  dependsOn: [GRAMMAR_SKIN, LARARIUM_SKIN],
});

/** The skins in pack order: the grammar first, since the house depends on it. */
export const PLUGIN_SKINS: readonly PluginSkin[] = Object.freeze([GRAMMAR_SKIN, LARARIUM_SKIN, FORGE_SKIN]);

/** The grammar's modules: what every meme reader needs. */
export const GRAMMAR_MODULES: readonly string[] = Object.freeze([
  "parsers/memetic-parser",
  "wikirules/lar-declaration", "wikirules/lar-address", "wikirules/lar-sigil", "wikirules/lar-sigil-pragma",
  "modules/deserializer", "modules/meme-ast", "modules/meme-laws", "modules/grammar-cache", "modules/carrier-filetype",
  "lib/memetic-frame", "lib/smol-toml",
  // a plain server's sandbox holds no TextEncoder, and every file a page writes hashes through one
  "modules/host-globals",
  "filters/toml-field", "filters/lar-uri", "filters/lar-path", "filters/lar-kind", "filters/lar-refs", "filters/stack", "filters/all-memes",
  // glyphs: the drawing every wiki shares, and the one filter that finds them
  "filters/glyph",
  // the body a page names by hash, for a filter and a stylesheet
  "filters/body",
  // the render pair, URI addressing and the import fence (the operator's 2026-11-24 contested-lines ruling)
  "modules/meme-project", "modules/weave", "filters/project", "filters/bag-path", "modules/import-floor-upgrader",
  // a meme draft's text box: its own section calls read `#/slot`
  "widgets/edit-lar-text",
  // a typed page cuts its sections at the check mark, as a carrier does when it arrives
  "modules/save-cuts-sections",
  "modules/save-keeps-its-body",
  // a page of another wiki stands in neither half of is[system]
  "modules/is-system",
  // one name everywhere: the name a page goes by as one string, and the link that draws it where an author gave no words
  "filters/lar-name", "widgets/name-link",
  // three link states: the link asks one hook where its target rests (the house answers it, modules/link-rests)
  "widgets/rests-link",
  // the aperture dial: the slots one grain names for a page, read off the page's own has-stack
  "filters/lar-has",
  "filters/lar-lens",
  // whose draft: read off a draft's title and the core's own user name, so a wiki with no house answers too
  "filters/lar-draft", "filters/lar-draft-owner",
].map((rest) => `${TW5}${rest}`));

/** The house's modules: what a face-daemon or domain wiki runs. */
export const LARARIUM_MODULES: readonly string[] = Object.freeze([
  "filters/breath",
  "filters/meme-pin",
  "modules/place-meme", "modules/meme-face", "modules/lar-root-services",
  "filters/lar-book", "filters/lar-place", "modules/pen-names",
  "modules/seat-wake", "modules/said-words", "modules/hand-deletes", "modules/draft-labels", "modules/save-takes-sections", "modules/sections-follow", "modules/relink-asks-its-index", "modules/lararium-writable",
  "modules/nalu-core", "modules/nalu-engine", "modules/reaction-router", "modules/worldline-read-vm",
  "modules/wiki-sense-indexer", "lib/wiki-sense-fold", "filters/wikisense", "filters/meme-fold", "filters/floor-owes", "filters/security-class",
  // margin notes: where a note stands, the words it points at, and the badges level with them. A note saves through a house door, so the whole family rides with the house.
  "filters/notes", "modules/note-crossing", "modules/note-landing", "widgets/lar-note-rail",
  "filters/afford", "filters/all-wikis", "filters/face", "filters/lar-invitation", "modules/open-lent-wiki", "filters/lar-beside", "filters/lar-who", "modules/draft-accept", "filters/lar-ddate", "filters/act-line", "modules/afford-face", "modules/call", "modules/palette-acts", "filters/stream", "filters/memory-stage", "modules/watch", "modules/face-story-bridge", "modules/lar-navigate", "modules/kilo", "modules/meme-grade-hand", "modules/course-leaving", "modules/title-indexer", "modules/wiki-perf", "modules/perf-switch", "filters/prefix",
  "macros/spirit-unfold",
  "widgets/action-oracle-cast", "widgets/action-meme-place", "widgets/action-call", "widgets/lar-wiki", "widgets/far-transclude", "widgets/rename-forwards", "widgets/lar-draft-home", "widgets/image-by-cid", "modules/link-rests",
  // The house handlers load with the Relink offering.
  "relink/relink-sigil", "relink/relink-address", "relink/relink-memetic",
  // what a house surface adds, in every wiki on every vessel: links that name their wiki, the face form, waits, the boot's
  // info readings, and the pack a standing surface lays. A module that touches a window names `platforms` or asks for one.
  "modules/wiki-links", "modules/found-face", "modules/boot-info", "modules/end-waits", "modules/house-surface",
].map((rest) => `${TW5}${rest}`));

/** The forge's modules: its kilo passes, then the laws its hands read, one to a tiddler (`src/raise/`, `src/breath/`). */
export const FORGE_MODULES: readonly string[] = Object.freeze([
  "modules/forge-passes",
  "modules/raise-revision", "modules/raise-proposal", "modules/raise-gate", "modules/raise-halves", "modules/raise-answer", "modules/raise-step",
  "modules/breath-asks", "modules/breath-answers",
].map((rest) => `${TW5}${rest}`));

const FORGE_SET = new Set(FORGE_MODULES);
const GRAMMAR_SET = new Set(GRAMMAR_MODULES);
const LARARIUM_SET = new Set(LARARIUM_MODULES);

/** The skin a module title rides; refuses a title the table does not class, or classes twice. */
export function skinOfModule(title: string, sourcePath = title): PluginSkin {
  const g = GRAMMAR_SET.has(title), l = LARARIUM_SET.has(title);
  if (g && l) throw new Error(`[plugin-build] ${title} (${sourcePath}) stands in both skins' membership tables; class it once in plugin-build/skins.ts`);
  if (FORGE_SET.has(title)) return FORGE_SKIN;
  if (g) return GRAMMAR_SKIN;
  if (l) return LARARIUM_SKIN;
  throw new Error(
    `[plugin-build] module ${title} (${sourcePath}) rides no skin: class it in plugin-build/skins.ts ` +
    `(GRAMMAR_MODULES for what every meme reader needs, LARARIUM_MODULES for what a house runs), then rerun: pnpm --filter @lararium/tw5 build:plugin`,
  );
}

/** The `lar:` titles a module bundle requires (`require("lar:///…")`). */
export function requiredTitlesOf(bundle: string): string[] {
  return [...new Set([...bundle.matchAll(/require\(\s*["'](lar:\/\/\/[^"']+)["']\s*\)/g)].map((m) => m[1]!))].sort();
}

/**
 * THE ONE-WAY CUT: a grammar module requires no house module. Returns one line per breach (empty when the cut holds); the build
 * throws on any, and the skins suite reads the packed grammar the same way.
 */
export function grammarRequiresHouse(bundles: ReadonlyArray<{ readonly title: string; readonly text: string }>): string[] {
  const breaches: string[] = [];
  for (const { title, text } of bundles) {
    if (!GRAMMAR_SET.has(title)) continue;
    for (const req of requiredTitlesOf(text)) {
      if (LARARIUM_SET.has(req)) breaches.push(`${title} requires the house module ${req}`);
    }
  }
  return breaches;
}
