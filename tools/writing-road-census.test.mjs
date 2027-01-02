/**
 * EVERY ROAD THAT WRITES A RECORD STANDS ON THIS TABLE, so nobody's words get lost on one nobody listed.
 *
 * A file that writes to a store either carries words a person may have written, and names the story that shows both hands' words stand
 * (`told`), or writes the house's own records alone, and says whose (`own`). `keeps` names the stores themselves: every road ends there.
 * A file the table misses, a site it does not count and a story that left its suite each turn this red. The cure for a new road:
 * write its story (another hand saves while this one stands open), cut the line that keeps the words and see that story go red, then name both here.
 *
 * What it cannot see: a write behind a name `SITES` does not know, and whether a story still shows what its title says.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const packages = fileURLToPath(new URL("../packages/", import.meta.url));
const SITES = /\.(?:writeFamily|tombstoneInBag|removeInBag|landWhole)\(|\w*(?:[sS]tore|[lL]ayer|composite|home|bag)\??\.(?:put|tombstone|remove)\(|(?<![\w.#])(?:naluOut|landRecords|wikiLandsWhole|wikiLandsWaves|carryOver(?=\((?:access,|\{)))\(/g;

const told = (sites, ...stories) => ({ sites, stories }), own = (sites, whose) => ({ sites, whose }), keeps = (sites) => ({ sites, whose: "a store" });
const TABLE = {
  "browser/browser-seed-follow.ts": own(1, "the canon this vessel took"),
  "browser/browser-ward-tree.ts": own(1, "ward bytes, by path"),
  "keyhive/anon-lift.ts": told(7, ["lararium-keyhive/tests/veil-floor-lift.test.ts", "RED V4b"]),
  "keyhive/face-book.ts": told(3, ["lararium-keyhive/tests/people-verbs.test.ts", "nobody's circle or word gets lost"]),
  "keyhive/face-join-operation.ts": own(1, "a face's join"),
  "keyhive/face-operation-record.ts": own(1, "a face's operation"),
  "keyhive/resolve-binding.ts": own(2, "a document's mint"),
  "keyhive/share-apply.ts": told(1, ["lararium-keyhive/tests/share-apply.test.ts", "both fields stand after the merge"]),
  "keyhive/guest-wiki.ts": own(5, "a shared wiki or bag leaving, or staying ended on, its guest's own catalog"),
  "keyhive/wiki-shell-ports.ts": own(2, "a retired wiki, cleared by the act that retired it"),
  "mesh/answer-home.ts": own(1, "answers, in memory"),
  "mesh/automerge-doc-store.ts": keeps(2),
  "mesh/canon-under-edit.ts": told(1, ["lararium-mesh/tests/canon-under-edit.test.ts", "the copy stands as written, nothing gets written and no draft stands"]),
  "mesh/composite-store.ts": keeps(10),
  "mesh/effect-record.ts": own(1, "what an act did"),
  "mesh/floor-overlay.ts": told(4, ["lararium-mesh/tests/floor-overlay.test.ts", "one that says other words covers the floor"]),
  "mesh/floor-registry.ts": own(1, "a floor's binding"),
  "mesh/realm-members.ts": own(1, "a realm's member"),
  "mesh/secret-home.ts": keeps(1),
  "mesh/wiki-stores.ts": own(1, "a wiki's name in the catalog"),
  "node/island-behaviors.ts": own(1, "the temp layer's read-back"),
  "node/lease-rekey.ts": own(1, "a signed lease"),
  "node/open-node-vessel.ts": own(3, "the share settings, and the hand a realm goes by"),
  "mesh/realm-plane.ts": own(4, "a realm's register"),
  "tw5/action-handler.ts": told(15, ["lararium-tw5/tests/move-promotes-the-layer.test.ts", "puts the tiddler there whole, over words saved since"]),
  "tw5/cabal-realm-verbs.ts": own(1, "a realm's feed"),
  "tw5/canon-home.ts": own(2, "a wiki's catalog entry"),
  "tw5/engine-watch.ts": own(1, "a notice"),
  "tw5/island-adaptor.ts": { gated: true, ...told(10, ["lararium-tw5/tests/wiki-shore-both-words.test.ts", "keep both texts, whatever act carried this one"],
    ["lararium-tw5/tests/lost-words-come-back-once.test.ts", "stands as one draft, though it arrives in pieces"],
    ["lararium-tw5/tests/wiki-shore-both-words.test.ts", "keep each hearth's words when their drafts meet"],
    ["lararium-tw5/tests/wiki-shore-both-words.test.ts", "an act over a page whose typed words stand unsaved"],
    ["lararium-tw5/tests/a-copy-hears-its-shipped-page-move.test.ts", "keep my copy: the note rests"]) },
  "tw5/island-recipe.ts": told(4, ["lararium-tw5/tests/island-floor-mount.test.ts", "covers its page whole when the floor rewrites it"]),
  "tw5/join-twin.ts": told(3, ["lararium-tw5/tests/join-twin.test.ts", "which holds every page and every bag of both"],
    ["lararium-tw5/tests/join-twin.test.ts", "a wiki that stacks either one reads every page of both"],
    ["lararium-tw5/tests/join-twin.test.ts", "one heard of late goes back to its own document"]),
  "tw5/layer-landing.ts": told(5, ["lararium-tw5/tests/a-wave-lands-as-one.test.ts", "a hand that types while the wave decides keeps its words"]),
  "tw5/meme-sinks.ts": told(6, ["lararium-tw5/tests/door-put.test.ts", "moves only what its hand wrote"]),
  "tw5/nalu-out.ts": own(1, "the gate a wiki's own changes leave by; each caller stands listed under its own name"),
  "tw5/own-copy.ts": own(2, "a notice"),
  "tw5/persona-selves-plane.ts": own(1, "a persona's own card"),
  "tw5/plugin-watch.ts": own(2, "a notice"),
  "tw5/recipe-watch.ts": own(1, "a notice"),
  "tw5/rendered-tiddler.ts": told(1, ["lararium-tw5/tests/rendered-tiddler.test.ts", "a render never takes the place of a page somebody wrote"],
    ["lararium-tw5/tests/renders-and-drafts-enter-the-wiki.test.ts", "a render that leaves uncovers the page canon holds beneath it"]),
  "tw5/rotate-recipe.ts": own(1, "a wiki's recipe"),
  "tw5/shore-log-island.ts": own(1, "the shore's log"),
  "tw5/tiddler-verbs.ts": told(4, ["lararium-tw5/tests/door-put.test.ts", "newer words stand, and a field sent back unchanged writes nothing"]),
  "tw5/wiki-behavior.ts": own(2, "a notice"),
  "tw5/wiki-compose-handlers.ts": own(2, "a wiki's recipe"),
  "tw5/wiki-draft-handlers.ts": told(2, ["lararium-tw5/tests/renders-and-drafts-enter-the-wiki.test.ts", "copied into a layer beneath the one shown lands there whole"]),
  "tw5/wiki-mint-handlers.ts": own(3, "a wiki's recipe"),
  "tw5/wiki-sense-supervision.ts": own(3, "a proof"),
  "tw5/wiki-store-adapter.ts": own(1, "a fixture's seed"),
};

/** The writing sites of one source: comments and the lines that define a writer left out. */
export const sitesIn = (source) => source.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/[^\n]*/g, "").split("\n")
  .filter((line) => !/export (?:async )?function|^\s*(?:async )?(?:writeFamily|landWhole)\(/.test(line)).reduce((count, line) => count + (line.match(SITES) ?? []).length, 0);

const written = () => {
  const found = {};
  for (const pkg of readdirSync(packages)) {
    const src = `${packages}${pkg}/src`;
    if (!pkg.startsWith("lararium-") || !existsSync(src)) continue;
    for (const file of readdirSync(src, { recursive: true }).map((name) => String(name).replaceAll("\\", "/")).filter((name) => /\.ts$/.test(name) && !name.endsWith(".d.ts"))) {
      const sites = sitesIn(readFileSync(`${src}/${file}`, "utf8"));
      if (sites > 0) found[`${pkg.slice("lararium-".length)}/${file}`] = sites;
    }
  }
  return found;
};

test("every file that writes a record stands on the table, with each site counted", () => {
  const listed = Object.fromEntries(Object.entries(TABLE).map(([file, { sites }]) => [file, sites]));
  const found = written(), files = [...new Set([...Object.keys(found), ...Object.keys(listed)])].sort();
  assert.deepEqual(files.filter((file) => found[file] !== listed[file]).map((file) => `${file}: ${found[file] ?? 0} in the source, ${listed[file] ?? 0} on the table`), []);
});

test("each road a person's words may meet names a story its suite still tells", () => {
  const tells = ([suite, story]) => existsSync(packages + suite) && readFileSync(packages + suite, "utf8").includes(story);
  assert.deepEqual(Object.entries(TABLE).flatMap(([file, { stories = [] }]) => stories.filter((s) => !tells(s)).map(([suite, story]) => `${file}: ${suite} tells no "${story}"`)), []);
});

test("a file marked `gated` writes to a layer through the nalu's out gate alone", () => {
  const around = Object.entries(TABLE).filter(([, { gated }]) => gated).map(([file]) => [file, sitesIn(readFileSync(`${packages}lararium-${file.replace("/", "/src/")}`, "utf8").replace(/\bnaluOut\(/g, ""))]);
  assert.deepEqual(around, [["tw5/island-adaptor.ts", 0]]);
});

/**
 * THE TERMINAL'S BARE PUTS. `call` turns a private name in a person's words into the one others can open; a bare `tiddler-put` rests it as
 * typed. The rule stands where somebody speaks, since a page arriving from another house holds its sender's names, so each command
 * that asks for the bare put says whose words it carries. A person's words take `call`, as `lares put` and `spirit/door.ts` do.
 */
const BARE = /["'`]tiddler-put["'`]/g, SPIRIT = "handed to spirit/door.ts, which sends every text through call";
const TERMINAL = {
  "commands/floor.ts": [1, "a drift card the house writes"], "commands/library.ts": [1, "a shelf's own index"],
  "commands/shore-settlement.ts": [1, "the house's settlement record"], "commands/spirit/door.ts": [1, "a breath's marks, with no words"],
  "commands/spirit.ts": [1, SPIRIT], "commands/spirit-otakiage.ts": [2, SPIRIT], "commands/spirit-summon.ts": [3, SPIRIT],
  "commands/spirit/ah.ts": [1, SPIRIT], "commands/spirit/hum.ts": [2, SPIRIT], "commands/spirit/om.ts": [1, SPIRIT],
  "commands/spirit/slots.ts": [5, SPIRIT], "commands/spirit/summon.ts": [1, SPIRIT],
};
const bareIn = (source) => (source.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`])\/\/[^\n]*/g, "").match(BARE) ?? []).length;
test("each terminal command that asks for the bare put says whose words it carries", () => {
  const src = `${packages}lares-cli/src`, found = {};
  for (const file of readdirSync(src, { recursive: true }).map((name) => String(name).replaceAll("\\", "/")).filter((name) => name.endsWith(".ts"))) {
    const count = bareIn(readFileSync(`${src}/${file}`, "utf8"));
    if (count > 0) found[file] = count;
  }
  assert.deepEqual(found, Object.fromEntries(Object.entries(TERMINAL).map(([file, [count]]) => [file, count])));
  assert.equal(bareIn('door(args, "tiddler-put", x); // "tiddler-put"\n/** `tiddler-put` */'), 1);
});

test("CONTROL: a planted write counts, and one a comment names does not", () => {
  assert.equal(sitesIn("await store.put(record);\n// store.put(old)\n/* home.remove(title) */\nconst x = 1;"), 1);
  assert.equal(sitesIn("await landRecords(home, puts); await layer.writeFamily([], []);"), 2);
});
