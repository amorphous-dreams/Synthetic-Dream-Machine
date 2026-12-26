#!/usr/bin/env node
/**
 * pack-glyphs — PACK A SHELF OF BORROWED ICONS INTO GLYPH PLUGINS (lar:///ha.ka.ba/course/glyphs-within-easy-reach).
 *
 *   node tools/pack-glyphs.mjs --icons <folder> --out <folder>
 *
 * `--icons` holds `icons/<artist>/<name>.svg`, `manifest.json` (artist, licence, `ni` anchor, origin) and `meaning/`
 * (`pr-1164-tags.json`; `site-meaning.json` where the fetch of each icon's own page has landed). `--out` takes the plugins; it
 * rests outside the tree, and nothing it holds gets committed.
 *
 * SEVERAL PLUGINS, SO EACH VESSEL TAKES THE LOAD IT CAN CARRY:
 *
 *   index          every glyph at `lar:///game-icons.<artist>.<name>` with its fields and meaning tags, and the meaning tags
 *                  themselves. Each glyph stands as the house's own pointer (`_is_skinny`, `textCid`) and carries no drawing.
 *   bodies-<part>  the drawings, each a tiddler named by its content address (`cidUri`) holding the shelf's file byte for byte. The
 *                  parts follow the artist: the two who drew four in five take one each, and `others` holds the rest. So a new icon
 *                  moves one part, and a small vessel may take one artist whole.
 *
 * `loads.json` names each file with its digest and size, and which files each load takes. A vessel holding the index alone draws a
 * glyph's name until its body arrives by content address (`installLazyResolver`).
 *
 * A TAG'S `list` KEEPS A STABLE ORDER: the icon named as the tag first, then the artists in `FIRST_ARTISTS` order, then the rest by
 * name. So `[tag[fire]first[]]` answers one glyph on every vessel, and a wiki that prefers another writes its own `list`.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { cidUri } from "../packages/lararium-mesh/dist/lar-uris.js";

const CUSTODY = "game-icons", PLUGIN = `lar:///ha.ka.ba/lararium/plugins/glyphs/${CUSTODY}`;
/** The artists whose drawings lead a tag's list, and who each take a bodies part of their own. */
export const FIRST_ARTISTS = ["lorc", "delapouite"];
const TERM = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const byText = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const rankOf = (artist) => { const at = FIRST_ARTISTS.indexOf(artist); return at < 0 ? FIRST_ARTISTS.length : at; };
const stringifyList = (words) => words.map((word) => (/[\s[\]]/.test(word) ? `[[${word}]]` : word)).join(" ");
const said = (name) => { const words = name.replaceAll("-", " "); return words[0].toUpperCase() + words.slice(1); };
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/** Read the folder: one entry per icon, its file's bytes checked against the manifest's anchor. */
export function readIcons(root) {
  const manifest = new Map(readJson(join(root, "manifest.json")).map((entry) => [entry.origin.split("/").slice(-2).join("/"), entry]));
  const at = (file) => { const path = join(root, "meaning", file); return existsSync(path) ? readJson(path) : null; };
  const proposal = at("pr-1164-tags.json") ?? { tags: {}, icons: {} };
  const site = new Map((at("site-meaning.json")?.icons ?? []).map((entry) => [`${entry.artist}/${entry.name}`, entry]));
  const icons = [];
  for (const artist of readdirSync(join(root, "icons"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort(byText)) {
    for (const file of readdirSync(join(root, "icons", artist)).filter((f) => f.endsWith(".svg")).sort(byText)) {
      const name = file.slice(0, -4), key = `${artist}/${name}`, entry = manifest.get(`${artist}/${file}`);
      if (!TERM.test(artist) || !TERM.test(name)) throw new Error(`pack-glyphs: ${key} spells no address term (lower case, digits, hyphens)`);
      if (!entry) throw new Error(`pack-glyphs: the manifest names no ${key}`);
      const bytes = readFileSync(join(root, "icons", artist, file)), digest = createHash("sha256").update(bytes);
      const cid = digest.copy().digest("hex"), anchor = `ni:///sha-256;${digest.digest("base64url")}`;
      if (entry.ni !== anchor) throw new Error(`pack-glyphs: ${key} reads ${anchor}, and the manifest anchors ${entry.ni}`);
      const page = site.get(key), siteTags = page?.tags ?? null, proposed = proposal.icons[key] ?? [];
      icons.push({
        title: `lar:///${CUSTODY}.${artist}.${name}`, artist, name, cid, size: bytes.length, svg: bytes.toString("utf8"),
        licence: entry.licence, source: entry.origin, said: page?.title ? page.title.replace(/ icon$/i, "") : said(name),
        siteTags: siteTags ?? proposed, description: page?.description ?? "",
        tags: [...new Set([...(siteTags ?? []), ...proposed])].sort(byText),
      });
    }
  }
  return { icons, labels: proposal.tags };
}

const pluginOf = (part, name, description, tiddlers, priority) => ({
  title: `${PLUGIN}/${part}`, name, description, author: "game-icons.net", "plugin-type": "plugin", "plugin-priority": String(priority),
  type: "application/json", version: "0.0.1", "core-version": ">=5.4.0", dependents: "",
  text: JSON.stringify({ tiddlers: Object.fromEntries([...tiddlers].sort((a, b) => byText(a.title, b.title)).map(({ title, ...fields }) => [title, fields])) }),
});

const credits = (icons) => {
  const count = new Map();
  for (const { artist, licence } of icons) { const key = `${artist}, ${licence}`; count.set(key, (count.get(key) ?? 0) + 1); }
  return ["Icons from [[game-icons.net|https://game-icons.net]], each by the artist its own fields name, under the licence they name (CC BY 3.0 or CC0 1.0).",
    "The house changes one thing as it draws them: the black ground leaves, and the white drawing takes the colour of the text around it.",
    [...count].sort(([a], [b]) => byText(a, b)).map(([key, n]) => `* ${key}: ${n}`).join("\n")].join("\n\n");
};

/** The index and the bodies parts, as plugin tiddlers. */
export function packGlyphs({ icons, labels }) {
  const glyphs = icons.map((icon) => ({
    title: icon.title, type: "image/svg+xml", _is_skinny: "yes", textCid: icon.cid, size: String(icon.size),
    "glyph-name": icon.said, artist: icon.artist, licence: icon.licence, source: icon.source,
    ...(icon.siteTags.length ? { "site-tags": stringifyList(icon.siteTags) } : {}),
    ...(icon.description ? { "site-description": icon.description } : {}),
    ...(icon.tags.length ? { tags: stringifyList(icon.tags) } : {}),
  }));
  const tagged = new Map(Object.keys(labels).map((tag) => [tag, []]));
  for (const icon of icons) for (const tag of icon.tags) { if (!tagged.has(tag)) tagged.set(tag, []); tagged.get(tag).push(icon); }
  const tags = [...tagged].map(([tag, held]) => ({
    title: tag, label: labels[tag]?.label ?? said(tag), ...(labels[tag]?.parent ? { parent: labels[tag].parent } : {}),
    list: stringifyList(held.sort((a, b) => (b.name === tag) - (a.name === tag) || rankOf(a.artist) - rankOf(b.artist) || byText(a.name, b.name) || byText(a.artist, b.artist)).map(({ title }) => title)),
  }));
  const readme = (part, held) => ({ title: `${PLUGIN}/${part}/readme`, type: "text/vnd.tiddlywiki", text: credits(held) });
  const parts = [...FIRST_ARTISTS, "others"].map((part) => ({ part, held: icons.filter(({ artist }) => (FIRST_ARTISTS.includes(artist) ? artist : "others") === part) })).filter(({ held }) => held.length);
  const plugins = [
    { file: "index", plugin: pluginOf("index", "game-icons index", "Every glyph's name, credit and meaning, its drawing a fetch away", [...glyphs, ...tags, readme("index", icons)], 0) },
    ...parts.map(({ part, held }) => ({ file: `bodies-${part}`, plugin: pluginOf(`bodies-${part}`, `game-icons drawings: ${part}`, "Drawings named by their content address",
      [...new Map(held.map(({ cid, svg }) => [cid, { title: cidUri(cid), type: "image/svg+xml", text: svg }])).values(), readme(`bodies-${part}`, held)], 0) })),
  ];
  for (const { plugin } of plugins) plugin.list = `${plugin.title}/readme`;
  return { plugins, counts: { glyphs: glyphs.length, tags: tags.length } };
}

function main(argv) {
  const value = (flag) => { const at = argv.indexOf(flag); return at < 0 ? undefined : argv[at + 1]; };
  const icons = value("--icons"), out = value("--out");
  if (!icons || !out) { console.error("pack-glyphs: name both folders: --icons <folder> --out <folder>"); return 2; }
  const { plugins, counts } = packGlyphs(readIcons(resolve(icons)));
  mkdirSync(resolve(out), { recursive: true });
  const files = plugins.map(({ file, plugin }) => {
    const bytes = Buffer.from(JSON.stringify(plugin));
    writeFileSync(join(resolve(out), `${file}.json`), bytes);
    return { file: `${file}.json`, title: plugin.title, sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length, gzip: gzipSync(bytes, { level: 9 }).length, tiddlers: Object.keys(JSON.parse(plugin.text).tiddlers).length };
  });
  writeFileSync(join(resolve(out), "loads.json"), `${JSON.stringify({ ...counts, loads: { light: ["index.json"], full: files.map(({ file }) => file) }, files }, null, 1)}\n`);
  console.log(`${counts.glyphs} glyphs, ${counts.tags} meaning tags`);
  for (const { file, bytes, gzip, tiddlers } of files) console.log(`${file.padEnd(26)} ${String(tiddlers).padStart(5)} tiddlers  ${String(bytes).padStart(9)} bytes  ${String(gzip).padStart(9)} gzipped`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
