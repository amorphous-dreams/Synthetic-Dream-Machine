/**
 * render-shell — the served page's shell, rendered from the house's template tiddler by a TiddlyWiki engine.
 *
 * The shell rests in the house canon as `lar:///ha.ka.ba/lararium/tw5/ui/page-shell` (the herm reads it off the `lararium`
 * floor, where a person opens and edits it), the house's counterpart of stock's `$:/core/templates/tiddlywiki5.html`. Its seams
 * read the tags stock reads (`$:/tags/RawMarkupWikified/TopHead`, `$:/tags/RawMarkup`, `$:/tags/RawMarkupWikified`,
 * `…/TopBody`, `…/BottomBody`); the splash rides the TopBody seam from its own carrier.
 *
 * This module boots the house's node-side engine (the core the genesis carries and the two house skins), lays the shell's canon carriers
 * over it as the floor cut lays them, renders the template as plain text and writes `index.html`: the document Vite takes as
 * its build input, whose built copy the Pronaos serves at `/` under the build's receipt. No hand keeps `index.html`, and git
 * tracks none.
 *
 * WHERE THIS RENDER STOPS. It reads the canon the checkout carries. An edit of the shell in a live herm changes that herm's
 * record and reaches the served page only through a render that reads the herm's own engine.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TW5Engine, TW5_CORE_SHA256, deserializeCarrier } from "@lararium/tw5";

/** The template tiddler the shell renders from. */
export const PAGE_SHELL = "lar:///ha.ka.ba/lararium/tw5/ui/page-shell";
const HERE = fileURLToPath(new URL(".", import.meta.url));
/** The canon folder the shell's carriers rest in. */
export const SHELL_CANON = resolve(HERE, "../../../bags/lararium/ha.ka.ba/lararium/tw5/ui");
/** The engine's bytes, under their own digest in the committed genesis: a checkout, a runner and the image build all carry them. */
const GENESIS_CAS = resolve(HERE, "../../../genesis/cas");
/** The document Vite builds from. */
export const INDEX_HTML = resolve(HERE, "../index.html");

const skin = (stem) => JSON.parse(readFileSync(resolve(HERE, `../../lararium-tw5/plugins/${stem}.json`), "utf8"));

/** The shell's canon records: every `page-shell*.mem` carrier, read as the floor cut reads a carrier. */
export function shellCanon() {
  return readdirSync(SHELL_CANON).filter((name) => /^page-shell.*\.mem$/.test(name)).sort()
    .flatMap((name) => deserializeCarrier(readFileSync(resolve(SHELL_CANON, name), "utf8"), {}).records);
}

/** Boot a house wiki on the node-side engine and lay `records` over its shadows. */
export async function bootShellWiki(records = shellCanon()) {
  const engine = new TW5Engine();
  await engine.boot({ bytes: new Uint8Array(readFileSync(resolve(GENESIS_CAS, TW5_CORE_SHA256))), sha256: TW5_CORE_SHA256 },
    [skin("lares-memetic-wikitext"), skin("lares-lararium")]);
  for (const record of records) engine.setTiddler(record);
  return engine;
}

/** Render the shell from a booted engine. `entry` names the page entry's served path; absent, the template's own default stands. */
export function renderShellFrom(engine, entry) {
  if (!engine.wiki.getTiddler(PAGE_SHELL)) throw new Error(`no ${PAGE_SHELL} stands in this wiki`);
  const html = engine.wiki.renderTiddler("text/plain", PAGE_SHELL, entry ? { variables: { "page-entry": entry } } : {});
  return `${html.trim()}\n`;
}

/** Render the shell from the checkout's canon. */
export async function renderShell(entry) { return renderShellFrom(await bootShellWiki(), entry); }

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = await renderShell();
  writeFileSync(INDEX_HTML, html);
  console.log(`[render-shell] index.html rendered from ${PAGE_SHELL} (${html.length} bytes)`);
}
