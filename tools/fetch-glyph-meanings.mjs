#!/usr/bin/env node
/**
 * fetch-glyph-meanings — GATHER EACH BORROWED ICON'S OWN WORDS FROM ITS PAGE (lar:///ha.ka.ba/course/glyphs-within-easy-reach).
 *
 *   node tools/fetch-glyph-meanings.mjs --icons <folder>
 *
 * `--icons` names the folder `tools/pack-glyphs.mjs` reads: it holds `manifest.json` (each icon's artist and `origin`), and
 * this tool writes `meaning/site-meaning.json` beside it, the file the packer reads for tags, description and page title.
 *
 * The tool asks game-icons.net for each icon's own page, one request a second, and keeps the page's bytes under
 * `meaning/pages/`. A page already kept gets read from there, so a rerun picks up where the last one rested and a
 * finished folder asks the site for nothing. The kept pages count as a cache: the site holds them, and a rerun
 * fetches them again.
 *
 * The site publishes these words under the icons' own licences (CC BY 3.0 for most; the manifest names each), and the
 * credit travels with every entry the packer writes.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const at = process.argv.indexOf("--icons");
const root = at > 0 ? process.argv[at + 1] : undefined;
if (!root) {
  console.error("fetch-glyph-meanings: name the icons folder: --icons <folder>");
  process.exit(2);
}
const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8"));
const out = join(root, "meaning");
mkdirSync(join(out, "pages"), { recursive: true });

/** A page's fragment read as plain words: tags dropped, the five entities the site writes turned back. */
const words = (html) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;/g, "'")
  .replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const icons = [];
let fetched = 0;
let missing = 0;
for (const icon of manifest) {
  const named = /blob\/[^/]+\/([^/]+)\/([^/]+)\.svg$/.exec(icon.origin ?? "");
  if (!named) continue;
  const [, artist, name] = named;
  // The site gives the badge set no page of its own.
  if (artist === "badges") continue;
  const url = `https://game-icons.net/1x1/${artist}/${name}.html`;
  const file = join(out, "pages", `${artist}--${name}.html`);
  let html;
  if (existsSync(file)) html = readFileSync(file, "utf8");
  else {
    const res = await fetch(url, { headers: { "user-agent": "icon-metadata-fetch (one request a second)" } });
    // clockless: P — one request a second spares the site; the pause paces the walk and decides nothing.
    await new Promise((rest) => setTimeout(rest, 1000));
    if (!res.ok) { missing++; icons.push({ artist, name, url, status: res.status }); continue; }
    html = await res.text();
    writeFileSync(file, html);
    fetched++;
    if (fetched % 200 === 0) console.log("fetched", fetched);
  }
  const tags = [...html.matchAll(/<a href="\/tags\/([^"]+)\.html" rel="tag">([^<]*)/g)].map((tag) => tag[1]);
  const description = /<div itemprop="description" class="description">([\s\S]*?)<\/div>/.exec(html);
  const title = /<h1 id="icon-name"[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  icons.push({ artist, name, url, title: title ? words(title[1]) : "", tags: [...new Set(tags)], description: description ? words(description[1]) : "" });
}
writeFileSync(join(out, "site-meaning.json"), JSON.stringify({ source: "https://game-icons.net, each icon's own page", icons }, null, 1));
console.log(`done: ${icons.length} icons, ${fetched} fetched, ${missing} missing, ${icons.filter((i) => i.description).length} with a description`);
