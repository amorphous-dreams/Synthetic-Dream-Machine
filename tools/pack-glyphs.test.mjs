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
  mkdirSync(join(root, "shelf"));
  mkdirSync(join(root, "words"));
  const manifest = NAMES.map((key) => {
    const [artist, name] = key.split("/"), svg = `${GROUND}M1 1h${name.length}z"/></svg>`;
    writeFileSync(join(root, "shelf", `${artist}-${name}.svg`), svg);
    return { name: `${artist}-${name}.svg`, artist, licence: "CC-BY-3.0", ni: `ni:///sha-256;${createHash("sha256").update(svg).digest("base64url")}`, origin: `https://example.test/blob/1/${key}.svg` };
  });
  writeFileSync(join(root, "words", "manifest.json"), JSON.stringify(change.manifest?.(manifest) ?? manifest));
  writeFileSync(join(root, "words", "pr-1164-tags.json"), JSON.stringify({ tags: { fire: { label: "Fire", parent: "element" }, element: { label: "Element", parent: null } }, icons: Object.fromEntries(NAMES.map((key) => [key, ["fire"]])) }));
  if (change.site) writeFileSync(join(root, "words", "site-meaning.json"), JSON.stringify({ icons: change.site }));
  return { shelf: join(root, "shelf"), words: join(root, "words") };
}
const words = ({ manifest }, name) => manifest.find((entry) => entry.name === name);
const inside = ({ plugins }, file) => JSON.parse(plugins.find((p) => p.file === file).plugin.text).tiddlers;

test("the manifest carries each icon's words and claims, no plugin repeats an entry, and each drawing rests in its artist's part under its content address", (t) => {
  const packed = packGlyphs(readIcons(shelf(t))), flame = words(packed, "lorc-flame.svg"), svg = `${GROUND}M1 1h5z"/></svg>`, cid = createHash("sha256").update(svg).digest("hex");
  assert.deepEqual(flame, { name: "lorc-flame.svg", ni: `ni:///sha-256;${createHash("sha256").update(svg).digest("base64url")}`, size: Buffer.byteLength(svg), artist: "lorc", licence: "CC-BY-3.0", origin: "https://example.test/blob/1/lorc/flame.svg", "glyph-name": "Flame", tags: "fire" }, "a proposed tag never wears the site's name");
  assert.equal(packed.manifest.length, 4);
  for (const { file, plugin } of packed.plugins) {
    assert.equal("version" in plugin, false, `${file} carries no version`);
    assert.deepEqual(Object.keys(JSON.parse(plugin.text).tiddlers).filter((title) => title.startsWith("lar:///game-icons.")), [], file);
  }
  const bodies = inside(packed, "bodies-lorc"), [at] = Object.keys(bodies).filter((title) => title.endsWith(cid));
  assert.equal(createHash("sha256").update(bodies[at].text).digest("hex"), cid);
  assert.deepEqual(packed.plugins.map(({ file }) => file), ["meanings", "bodies-lorc", "bodies-delapouite", "bodies-others"]);
  assert.match(inside(packed, "meanings")["lar:///ha.ka.ba/lararium/plugins/glyphs/game-icons/meanings/readme"].text, /skoll, CC-BY-3\.0: 1/);
});

test("a meaning tag keeps its label, its parent and a stable list: the icon named as the tag first, then lorc", (t) => {
  const { fire, element } = inside(packGlyphs(readIcons(shelf(t))), "meanings");
  assert.deepEqual([fire.label, fire.parent, element.parent], ["Fire", "element", undefined]);
  assert.equal(fire.list, "lar:///game-icons.delapouite.fire lar:///game-icons.lorc.flame lar:///game-icons.delapouite.camp-fire lar:///game-icons.skoll.ember");
});

test("the site's own pages, once fetched, give the name, the description and the site's tags; a page that answered nothing leaves the rest", (t) => {
  const root = shelf(t, { site: [{ artist: "lorc", name: "flame", title: "Flame icon", tags: ["fire", "light"], description: "It burns." }, { artist: "skoll", name: "ember", status: 404 }] });
  const packed = packGlyphs(readIcons(root)), flame = words(packed, "lorc-flame.svg");
  assert.deepEqual([flame["glyph-name"], flame["site-description"], flame["site-tags"], flame.tags], ["Flame", "It burns.", "fire light", "fire light"]);
  assert.equal(inside(packed, "meanings").light.label, "Light");
  const ember = words(packed, "skoll-ember.svg");
  assert.deepEqual([ember.tags, "site-tags" in ember, "site-description" in ember], ["fire", false, false]);
});

test("a file whose bytes left its anchor, or that the manifest never names, refuses by name", (t) => {
  assert.throws(() => readIcons(shelf(t, { manifest: (m) => m.map((entry) => ({ ...entry, ni: "ni:///sha-256;other" })) })), /delapouite\/camp-fire reads ni:/);
  assert.throws(() => readIcons(shelf(t, { manifest: (m) => m.slice(1) })), /names no lorc-flame\.svg/);
});
