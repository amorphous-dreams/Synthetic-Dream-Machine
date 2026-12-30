// The founding eve's reader, over made-up folders and a stand-in CLI: it goes red on a lost file, a lost page and changed words, and green beside them.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), at = mkdtempSync(join(tmpdir(), "read-back-"));
after(() => rmSync(at, { recursive: true, force: true }));
const lay = (root, files) => { for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(root, path)), { recursive: true }); writeFileSync(join(root, path), text); } };
/** A CLI that answers every filter with the store's pages it names. */
const CLI = join(at, "cli.mjs");
writeFileSync(CLI, `import { readFileSync } from "node:fs"; const f = process.argv.find((a) => a.startsWith("filter="));
const all = JSON.parse(readFileSync(process.env.STORE, "utf8"));
console.log(JSON.stringify({ data: { entries: all.filter((p) => f.includes("[title[" + p.title + "]") || [...f.matchAll(/prefix\\[([^\\]]+)\\]/g)].some((m) => p.title.startsWith(m[1]))).map((p) => ({ title: p.title, fields: p })) } }));`);

const FED = {
  "faces/ann/wikis/daemon/Room.tid": "title: Room\ntags: a\nmodified: 2026\n\nwords", "faces/ann/wikis/daemon/draft/One.tid": "title: One\n\nold draft",
  "faces/ann/wikis/daemon/draft/Two.tid": "title: Two\n\nold draft", "realms/camp/wikis/camp/Meme.mem": '```toml meta\ntitle = "lar:///a.b.c/m"\n```\n<<~ ahu slot=`#/x`>>\nmeme words\n<<~/ahu>>\n',
};
const POURED = { ...FED, "faces/ann/wikis/daemon/personal/One.tid": "title: One\n\nold draft" };
delete POURED["faces/ann/wikis/daemon/draft/One.tid"];
const STORE = [{ title: "Room", tags: "a", text: "words" }, { title: "lar:///a.b.c/m", text: "" }, { title: "lar:///a.b.c/m#/x", text: "meme words\n" }];
let n = 0;
function read(poured, store) {
  const root = join(at, String(++n)); lay(join(root, "copy"), FED); lay(join(root, "house"), poured); lay(root, { "store.json": JSON.stringify(store) });
  const ran = spawnSync("python3", ["-I", join(HERE, "pages-read-back.py"), join(root, "copy"), join(root, "house")], { encoding: "utf8", env: { ...process.env, LARES: `${process.execPath} ${CLI}`, STORE: join(root, "store.json") } });
  return { status: ran.status, said: ran.stdout + ran.stderr };
}

test("every page stands: green, and each old draft counts where it went", () => {
  const { status, said } = read(POURED, STORE);
  assert.equal(status, 0, said);
  assert.match(said, /'old draft in personal': 1/); assert.match(said, /'old draft waiting': 1/); assert.match(said, /every page came through/);
});
test("a file gone from the disk, a page gone from the store, and changed words each go red by name", () => {
  const { "faces/ann/wikis/daemon/Room.tid": _, "faces/ann/wikis/daemon/draft/Two.tid": __, ...less } = POURED;
  const lost = read(less, STORE); assert.equal(lost.status, 1); assert.match(lost.said, /GONE .*Room\.tid/); assert.match(lost.said, /GONE .*Two\.tid/);
  const unread = read(POURED, STORE.slice(1)); assert.equal(unread.status, 1); assert.match(unread.said, /READS BACK AS NOTHING Room/);
  const other = read(POURED, [{ ...STORE[0], text: "other" }, ...STORE.slice(1)]); assert.equal(other.status, 1); assert.match(other.said, /OTHER WORDS Room/);
});
test("a changed stamp says nothing, a changed field gets counted", () => {
  const { status, said } = read(POURED, [{ ...STORE[0], modified: "2027", tags: "b" }, ...STORE.slice(1)]);
  assert.equal(status, 0); assert.match(said, /'field differs: tags': 1/); assert.doesNotMatch(said, /modified/);
});
test("what the house draws for itself never reads as loss, and a page's call to its own section reads alike in either spelling", () => {
  const page = "faces/ann/wikis/daemon/Call.tid", list = "realms/camp/wikis/camp/ha.ka.ba/forge/repo/shard/a.tid", drawn = "faces/ann/wikis/daemon/out.html";
  const more = { [page]: "title: lar:///a.b.c/call\n\nslot=`#/x`", [list]: "title: lar:///ha.ka.ba/forge/repo/shard/a\n\nold", [drawn]: "old", [`${drawn}.meta`]: "title: out.html\nrendered-from: Room" };
  Object.assign(FED, more);
  const { [list]: _, ...stands } = more;
  const { status, said } = read({ ...POURED, ...stands }, [...STORE, { title: "lar:///a.b.c/call", text: "slot=`lar:///a.b.c/call#/x`" }]);
  for (const path of Object.keys(more)) delete FED[path];
  assert.equal(status, 0, said); assert.match(said, /'drawn by the house': 1/); assert.match(said, /the house's own list, moved on.: 1/);
});
test("a page a mark took away stays away, and a bag's own page reads through its wiki", () => {
  const more = { "faces/ann/wikis/daemon/Old.kapae": '{"title":"Old","kapae":"raised"}', "realms/camp/bags/camp/Map.tid": "title: Map\n\nhills" }, map = { title: "Map", text: "hills" };
  Object.assign(FED, more);
  const [kept, back, bare] = [[...STORE, map], [...STORE, map, { title: "Old", text: "x" }], STORE].map((store) => read({ ...POURED, ...more }, store));
  for (const path of Object.keys(more)) delete FED[path];
  assert.equal(kept.status, 0, kept.said); assert.match(kept.said, /'a mark': 1/);
  assert.equal(back.status, 1); assert.match(back.said, /CAME BACK OVER ITS MARK Old/);
  assert.equal(bare.status, 1); assert.match(bare.said, /READS BACK AS NOTHING Map/);
});
test("one page in a .json file reads as a page: lost words go red, and data that holds no page stays a file", () => {
  const more = { "faces/ann/wikis/daemon/Moon.json": '[{"title":"Moon","text":"full"}]', "faces/ann/wikis/daemon/data.json": '{"list":[1]}' };
  Object.assign(FED, more);
  const [kept, lost] = [[...STORE, { title: "Moon", text: "full" }], STORE].map((store) => read({ ...POURED, ...more }, store));
  for (const path of Object.keys(more)) delete FED[path];
  assert.equal(kept.status, 0, kept.said); assert.match(kept.said, /'a file that names no page': 1/);
  assert.equal(lost.status, 1); assert.match(lost.said, /READS BACK AS NOTHING Moon/);
});
