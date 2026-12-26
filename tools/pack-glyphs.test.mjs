/** pack-glyphs over a small folder in the shape of the shelf: what each plugin holds, and what the packer refuses. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { packGlyphs, readIcons } from "./pack-glyphs.mjs";

const GROUND = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path d="M0 0h512v512H0z"/><path fill="#fff" d="';
const NAMES = ["lorc/flame", "delapouite/fire", "delapouite/camp-fire", "skoll/ember"];

function shelf(t, change = {}) {
  const root = mkdtempSync(join(tmpdir(), "glyphs-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const manifest = NAMES.map((key) => {
    const [artist, name] = key.split("/"), svg = `${GROUND}M1 1h${name.length}z"/></svg>`;
    mkdirSync(join(root, "icons", artist), { recursive: true });
    writeFileSync(join(root, "icons", `${key}.svg`), svg);
    return { name: `${artist}-${name}.svg`, artist, licence: "CC-BY-3.0", ni: `ni:///sha-256;${createHash("sha256").update(svg).digest("base64url")}`, origin: `https://example.test/blob/1/${key}.svg` };
  });
  mkdirSync(join(root, "meaning"));
  writeFileSync(join(root, "manifest.json"), JSON.stringify(change.manifest?.(manifest) ?? manifest));
  writeFileSync(join(root, "meaning", "pr-1164-tags.json"), JSON.stringify({ tags: { fire: { label: "Fire", parent: "element" }, element: { label: "Element", parent: null } }, icons: Object.fromEntries(NAMES.map((key) => [key, ["fire"]])) }));
  if (change.site) writeFileSync(join(root, "meaning", "site-meaning.json"), JSON.stringify({ icons: change.site }));
  return root;
}
const inside = ({ plugins }, file) => JSON.parse(plugins.find((p) => p.file === file).plugin.text).tiddlers;

test("the index holds each glyph's fields and no drawing; each drawing rests in its artist's part under its content address", (t) => {
  const packed = packGlyphs(readIcons(shelf(t))), index = inside(packed, "index");
  const flame = index["lar:///game-icons.lorc.flame"];
  assert.equal(flame.artist, "lorc"); assert.equal(flame.licence, "CC-BY-3.0"); assert.equal(flame.tags, "fire"); assert.equal(flame["site-tags"], "fire");
  assert.equal(flame.source, "https://example.test/blob/1/lorc/flame.svg"); assert.equal(flame["glyph-name"], "Flame");
  assert.equal(flame.text, undefined);
  const bodies = inside(packed, "bodies-lorc"), [at] = Object.keys(bodies).filter((title) => title.endsWith(flame.textCid));
  assert.equal(createHash("sha256").update(bodies[at].text).digest("hex"), flame.textCid);
  assert.deepEqual(packed.plugins.map(({ file }) => file), ["index", "bodies-lorc", "bodies-delapouite", "bodies-others"]);
  assert.match(index["lar:///ha.ka.ba/lararium/plugins/glyphs/game-icons/index/readme"].text, /skoll, CC-BY-3\.0: 1/);
});

test("a meaning tag keeps its label, its parent and a stable list: the icon named as the tag first, then lorc", (t) => {
  const { fire, element } = inside(packGlyphs(readIcons(shelf(t))), "index");
  assert.deepEqual([fire.label, fire.parent, element.parent], ["Fire", "element", undefined]);
  assert.equal(fire.list, "lar:///game-icons.delapouite.fire lar:///game-icons.lorc.flame lar:///game-icons.delapouite.camp-fire lar:///game-icons.skoll.ember");
});

test("the site's own pages, once fetched, give the name, the description and the site's tags; a page that answered nothing leaves the rest", (t) => {
  const root = shelf(t, { site: [{ artist: "lorc", name: "flame", title: "Flame icon", tags: ["fire", "light"], description: "It burns." }, { artist: "skoll", name: "ember", status: 404 }] });
  const index = inside(packGlyphs(readIcons(root)), "index"), flame = index["lar:///game-icons.lorc.flame"];
  assert.deepEqual([flame["glyph-name"], flame["site-description"], flame["site-tags"], flame.tags], ["Flame", "It burns.", "fire light", "fire light"]);
  assert.equal(index.light.label, "Light");
  assert.equal(index["lar:///game-icons.skoll.ember"].tags, "fire");
});

test("a file whose bytes left its anchor, or that the manifest never names, refuses by name", (t) => {
  assert.throws(() => readIcons(shelf(t, { manifest: (m) => m.map((entry) => ({ ...entry, ni: "ni:///sha-256;other" })) })), /delapouite\/camp-fire reads ni:/);
  assert.throws(() => readIcons(shelf(t, { manifest: (m) => m.slice(1) })), /names no lorc\/flame/);
});
