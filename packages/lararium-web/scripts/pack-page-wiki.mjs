/**
 * pack-page-wiki — the page's own TiddlyWiki plugin, packed from its sources at build time.
 *
 * The served page boots one DreamDOM Engine (the vendored TW5 core) over records its vessel hands it. What the PAGE itself adds to that wiki (as against
 * what the house's plugins add to every wiki) rides one ordinary plugin tiddler, `$:/plugins/lares/page`, preloaded with the boot
 * set: its JavaScript modules rest beside the page's script in `src/page/wiki/*.js`, each in TiddlyWiki's own module-file
 * form, and its wikitext rests in the house canon (`bags/lararium/ha.ka.ba/lararium/tw5/ui/page-*.mem`), where a person
 * reads and edits it. The vessel console rests beside the modules (`src/page/wiki/vessel-console.mem`): this page alone draws it. As plugin shadows they cross no port, show under the control panel's Plugins tab, and stand aside in
 * safe mode with every other plugin.
 *
 * `packPageWiki()` answers `{ plugin }`, the plugin as preload tiddler fields. The build serves it to the page's script as
 * the module `virtual:lares-page-wiki` (`vite.config.ts`), so no packed file rests on disk.
 */
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deserializeCarrier } from "@lararium/tw5";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const MODULES = resolve(HERE, "../src/page/wiki");
const CANON = resolve(HERE, "../../../bags/lararium/ha.ka.ba/lararium/tw5/ui");
export const PAGE_PLUGIN = "$:/plugins/lares/page";
/** The carriers the page's plugin carries as shadows, each by its file. The vessel console reads the tab's own `$:/temp/lares/vessel/` tiddlers, which this page alone writes. */
export const PAGE_CARRIERS = ["page-house-info.mem", "page-waits.mem", "page-orphans.mem", "page-face.mem"].map((name) => resolve(CANON, name)).concat(resolve(MODULES, "vessel-console.mem"));

/** One module source as tiddler fields: the header comment's `name: value` lines, then the whole source as its text. */
export function moduleFields(source, file) {
  const header = /^\/\*\\\n([\s\S]*?)\n\\\*\//.exec(source);
  if (!header) throw new Error(`[pack-page-wiki] ${file} carries no TiddlyWiki module header`);
  const fields = {};
  for (const line of header[1].split("\n")) {
    if (line.trim() === "") break;
    const at = line.indexOf(":");
    if (at > 0) fields[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  if (!fields.title || !fields["module-type"]) throw new Error(`[pack-page-wiki] ${file} names no title or module-type`);
  return { ...fields, type: "application/javascript", text: source };
}

/** Pack the page's wiki: its one plugin tiddler. */
export function packPageWiki() {
  const modules = readdirSync(MODULES).filter((name) => name.endsWith(".js")).sort().map((name) => moduleFields(readFileSync(resolve(MODULES, name), "utf8"), name));
  const carriers = PAGE_CARRIERS.flatMap((name) => deserializeCarrier(readFileSync(name, "utf8"), {}).records);
  const tiddlers = {};
  for (const fields of [...modules, ...carriers]) tiddlers[fields.title] = fields;
  const plugin = {
    title: PAGE_PLUGIN, type: "application/json", "plugin-type": "plugin", name: "Lararium page",
    description: "What the served page adds to its wiki: links that name their wiki, the House tab, the face form, waits, lost slots",
    version: "0.0.0", text: JSON.stringify({ tiddlers }),
  };
  return { plugin };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const packed = packPageWiki();
  console.log(`[pack-page-wiki] ${PAGE_PLUGIN}: ${Object.keys(JSON.parse(packed.plugin.text).tiddlers).join(", ")}`);
}
