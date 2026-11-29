/**
 * affordance-pack-bake — the renderer in the wiki VM, measured: a vessel-less engine ingests an affordance carrier, the skin
 * templates render it on every surface at every depth, and the bake writes one content-addressed pack whose routes derive from
 * the carrier's own skins. The fixture carrier (`fixtures/affordance-oracle.ts`) stands in until the canon carrier lands.
 * RED-FIRST: written by smith#1, run by the familiar after `build:plugin` packs the templates and the `afford` operator.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { bakeAffordancePack, briefOf, canonTexts, canonicalJson } from "../scripts/build-affordance-pack.js";
import { affordFaceOf } from "../src/modules/afford-face.js";
import { bootTestWiki, skipNote, wikiSkip } from "./test-wiki.js";
import { FIXTURE_ADDRESS, FIXTURE_BODY, FIXTURE_LIMIT, FIXTURE_TITLE, oracleFixtureCarrier } from "./fixtures/affordance-oracle.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

describe.skipIf(wikiSkip)(`the affordance bake over the fixture carrier${skipNote}`, () => {
  test("RED 1: the carrier bakes; the cli whole leads with the derived usage spine and carries the head, examples, flags and cures", async () => {
    const pack = await bakeAffordancePack([oracleFixtureCarrier()]);
    const carrier = pack.carriers[FIXTURE_ADDRESS];
    expect(carrier).toBeDefined();
    const whole = carrier!.renders["cli"]!["whole"]!.join("\n");
    expect(carrier!.renders["cli"]!["whole"]![0]).toBe("usage: lares oracle cast (recipe=<slug> | bag=<slug>) [asking=<words>] [fresh=<true>] [seed=<words>] [coins=<values>] [caster=<name>]");
    expect(whole).toContain("lares oracle cast — Cast the I Ching by three coins; the cast lands as a tiddler.");
    expect(whole).toContain(FIXTURE_LIMIT);
    expect(whole).toContain("guess");
    expect(whole).toContain("  lares oracle cast recipe=default asking='which road first?'    # a seat's cast at its own open fork");
    expect(whole).toContain("    cure: lares oracle cast recipe=default asking=<words>");
    expect(whole).toContain("  replayed (exit 0)  the cast already standing answers");
    expect(whole).toContain("Gate (the carrier's testimony; the door checks):");
    expect(whole).toContain("  lar:///ha.ka.ba/lares/api/pono/oracle-loop");
    expect(whole).toContain("  lares oracle cast recipe=default asking='which road first?' fresh=true    # a person asks the same words anew");
    expect(whole).toContain("    cure: tiddler.get.reads title=<cast>");
    expect(whole).not.toContain("--at");   // `at` skins mcp, tw5 and console alone: the cli reads the time once
    expect(whole).toContain(`lares get title=${FIXTURE_TITLE} recipe=lares aperture=measure`);
    expect(carrier!.title).toBe(FIXTURE_TITLE);
    expect(carrier!.calls["cli"]).not.toContain("tiddler.get.reads --title <cast>");   // a foreign cure is no call this door parses
  });

  test("RED 2: the routes derive from the carrier's skins, and the oracle door reads the carrier's whole", async () => {
    const pack = await bakeAffordancePack([oracleFixtureCarrier()]);
    expect(pack.routes["cli"]).toEqual({ "oracle cast": FIXTURE_ADDRESS });
    expect(pack.routes["mcp"]).toEqual({ oracle_cast: FIXTURE_ADDRESS });
    expect(pack.routes["tw5"]).toEqual({ "action-oracle-cast": FIXTURE_ADDRESS });
    expect(pack.routes["console"]).toEqual({ "library.oracle.speaks": FIXTURE_ADDRESS });
    expect(pack.doors["oracle"]!.addresses).toEqual([FIXTURE_ADDRESS]);
    expect(pack.doors["oracle"]!.help).toEqual(pack.carriers[FIXTURE_ADDRESS]!.renders["cli"]!["whole"]);
    expect(pack.doors["oracle"]!.brief).toBe("Cast the I Ching by three coins; the cast lands as a tiddler.");
    expect(pack.index["cli"]).toEqual(["  lares oracle cast  Cast the I Ching by three coins; the cast lands as a tiddler."]);
  });

  test("RED 3 (W7): every surface's line carries the carrier's one line; skins add framing, never words", async () => {
    const pack = await bakeAffordancePack([oracleFixtureCarrier()]);
    const c = pack.carriers[FIXTURE_ADDRESS]!;
    for (const surface of ["cli", "mcp", "tw5", "console"]) expect(c.renders[surface]!["line"]!.join("\n").toLowerCase()).toContain(c.role.toLowerCase());
    expect(c.renders["mcp"]!["whole"]![0]).toBe(c.role);
    // The mcp whole names the role once: its line leads, and the head's tagline (the role restated) rides no second line.
    const said = c.renders["mcp"]!["whole"]!.join("\n").toLowerCase().split(c.role.toLowerCase()).length - 1;
    expect(said).toBe(1);
    expect(c.renders["mcp"]!["whole"]!.join("\n")).toContain("A line sums three coins");   // the head's body still rides
    expect(c.renders["mcp"]!["whole"]!.join("\n")).toContain("Refuses: query-unnamed · record-torn.");   // the skin names every refusal row, the foreign cure's too
    expect(c.params["asking"]).toBe("the question, named before the throw");
    expect(Object.keys(c.params).sort()).toEqual(["asking", "at", "bag", "caster", "coins", "recipe"]);   // the mcp skin omits fresh, seed
    expect(c.takes["cli"]).toEqual(["recipe", "bag", "asking", "fresh", "seed", "coins", "caster"]);
    // The kind rides the pack as each row states it: fresh a switch, every other arg its takes/ shape.
    expect(c.kinds["cli"]).toEqual({ recipe: "slug", bag: "slug", asking: "words", fresh: "switch", seed: "words", coins: "values", caster: "name" });
    expect(c.params["coins"]).toBe("six line values, bottom first (a person's hand alone; a seat reads asks)");
    expect(c.renders["tw5"]!["#/shows"]!.join("\n")).toContain(`<$action-oracle-cast recipe="default" coins="7,8,9,6,7,7"/>`);
  });

  test("RED 4 (W3 seam): one input bakes one byte string, and the hash moves with any carrier byte", async () => {
    const a = canonicalJson(await bakeAffordancePack([oracleFixtureCarrier()]));
    const b = canonicalJson(await bakeAffordancePack([oracleFixtureCarrier()]));
    expect(a).toBe(b);
    const moved = await bakeAffordancePack([oracleFixtureCarrier().replace("who cast", "who threw")]);
    expect(JSON.parse(a).hash).not.toBe(moved.hash);
    expect(moved.carriers[FIXTURE_ADDRESS]!.bcc).not.toBe(JSON.parse(a).carriers[FIXTURE_ADDRESS].bcc);
  });

  test("ONE KEYSPACE: an arg named for a key the one act sigil spends refuses the bake by name and names the cure; filter stays free", async () => {
    for (const key of ["act", "emote", "get", "put", "delete", "rename"]) {
      const body = FIXTURE_BODY.replace("name=`caster`", `name=\`${key}\``);
      expect(body, key).not.toBe(FIXTURE_BODY);
      await expect(bakeAffordancePack([oracleFixtureCarrier(body)]), key).rejects.toThrow(new RegExp(`^affordance-arg-reserved: ${FIXTURE_TITLE} takes an arg named ${key},.*rename the arg by its meaning`));
    }
    const filtered = await bakeAffordancePack([oracleFixtureCarrier(FIXTURE_BODY.replace("name=`caster`", "name=`filter`"))]);
    expect(filtered.carriers[FIXTURE_ADDRESS]!.takes["cli"]).toContain("filter");
  });

  test("RED 5: no carrier, an empty pack (a door falls to its legacy help, never a throw)", async () => {
    const pack = await bakeAffordancePack([]);
    expect(pack.carriers).toEqual({});
    expect(pack.doors).toEqual({});
  });

  test("RED 6: the console face renders the bytes the bake baked, from the same templates", async () => {
    const engine = await bootTestWiki();
    engine.ingestCarrier(FIXTURE_TITLE, oracleFixtureCarrier());
    const face = affordFaceOf(engine.wiki as never, { print: false });
    const pack = await bakeAffordancePack([oracleFixtureCarrier()]);
    expect(face.whole("library.oracle.speaks")).toEqual(pack.carriers[FIXTURE_ADDRESS]!.renders["console"]!["whole"]);
    expect(face.slot("library.oracle.speaks", "refuses")).toEqual(pack.carriers[FIXTURE_ADDRESS]!.renders["console"]!["#/refuses"]);
    expect(face.list("library.*")).toEqual(["library.oracle.speaks"]);
    expect(() => face.list("*.oracle.speaks")).toThrow(/afford-wildcard-heading/);
    // The face reads the live stack's routes (landing 4 burned `run`: a call rides `$tw.lares.call`).
    expect(face.routes().routes["console"]["library.oracle.speaks"]).toBe(FIXTURE_ADDRESS);
    expect(face.routes().routes["tw5"]["action-oracle-cast"]).toBe(FIXTURE_ADDRESS);
    expect("run" in face).toBe(false);
  });

  test("RED 7: the tw5 view folds each slot and names the gate as testimony", async () => {
    const engine = await bootTestWiki();
    engine.ingestCarrier(FIXTURE_TITLE, oracleFixtureCarrier());
    const html = engine.wiki.renderTiddler("text/html", "lar:///ha.ka.ba/lararium/tw5/afford/view", { variables: { currentTiddler: FIXTURE_TITLE } });
    expect(html).toContain("<code>library.oracle.speaks</code>");
    expect(html).toContain("the door checks the ocap");
    for (const label of ["head", "shows", "takes", "gate", "refuses", "answers", "skins", "edges"]) expect(html).toContain(`▸ ${label}`);
  });

  test("RED 7b: a press's result card offers the next press: a refusal's cure, and a preview's land at the base it read (comms-ux 12)", async () => {
    const engine = await bootTestWiki();
    engine.ingestCarrier(FIXTURE_TITLE, oracleFixtureCarrier());
    const rows = engine.wiki.filterTiddlers(`[[${FIXTURE_TITLE}]afford[rows],[#/shows],[tw5]]`);
    expect(rows.length).toBeGreaterThan(1);
    const resultOf = (row: string): string => `$:/state/lares/call/${FIXTURE_TITLE}/${String((JSON.parse(row) as { name: string }).name)}`;
    engine.wiki.addTiddler({ title: resultOf(rows[0]!), band: "void", refused: "param-needed", text: "needs asking", cure: "<<~ lares act=`library.oracle.speaks` asking=`<asking>`>>" });
    engine.wiki.addTiddler({ title: resultOf(rows[1]!), band: "answered", text: "would land", answer: JSON.stringify({ dry: "diff", needs: { base: "sha256-abc123" } }) });
    const html = engine.wiki.renderTiddler("text/html", "lar:///ha.ka.ba/lararium/tw5/afford/view", { variables: { currentTiddler: FIXTURE_TITLE } });
    expect(html).toContain("▶ cure");
    expect(html).toContain("asking=`&lt;asking&gt;`");
    expect(html).toContain("▶ land at this base");
    expect(html).toContain("sha256-abc123");
  });

  test("RED 9: a `door/part` skin routes its spelling and gathers no door entry; its own whole still bakes", async () => {
    const text = oracleFixtureCarrier().replace("spells/[[lares oracle cast]]", "spells/[[lares oracle cast]] door/part");
    const pack = await bakeAffordancePack([text]);
    expect(pack.routes["cli"]).toEqual({ "oracle cast": FIXTURE_ADDRESS });
    expect(pack.doors).toEqual({});
    expect(pack.carriers[FIXTURE_ADDRESS]!.renders["cli"]!["whole"]![0]).toMatch(/^usage: lares oracle cast /);
  });

  test("RED 8: a skin row's `also` spellings route to the one address, and a door of several addresses lists them by name", async () => {
    const text = oracleFixtureCarrier().replace("spells/[[lares oracle cast]]", "spells/[[lares oracle cast]] also/[[lares oracle throw]]");
    const pack = await bakeAffordancePack([text]);
    expect(pack.routes["cli"]).toEqual({ "oracle cast": FIXTURE_ADDRESS, "oracle throw": FIXTURE_ADDRESS });
    expect(pack.doors["oracle"]!.addresses).toEqual([FIXTURE_ADDRESS]);   // two spellings, one address, one door entry
    expect(briefOf("oracle", ["cast a throw", "read a cast"], ["oracle cast", "oracle read"])).toBe("cast a throw · read a cast");
    const roles = ["x".repeat(40), "y".repeat(40)];
    expect(briefOf("shore", roles, ["shore flush", "shore list", "shore log"])).toBe("flush · list · log");   // the joined roles overrun the list's line: the door names its verbs
    // Progressive display retires the screen budget: the joined roles hold the carrier's width law (a role, 72 or fewer), and
    // past it the door's one line names every verb whole, never cut to a terminal's columns; `lares help shore` unfolds the rest.
    expect(briefOf("oracle", ["x".repeat(35), "y".repeat(34)], ["oracle cast", "oracle read"])).toBe(`${"x".repeat(35)} · ${"y".repeat(34)}`);
    expect(briefOf("oracle", ["x".repeat(35), "y".repeat(35)], ["oracle cast", "oracle read"])).toBe("cast · read");
    const many = Array.from({ length: 30 }, (_, i) => `shore verb-${i}`);
    const brief = briefOf("shore", roles, many);
    expect(brief).not.toContain("…");
    expect(brief.split(" · ")).toHaveLength(30);
  });
});

/**
 * The core verbs' carriers (comms-ux-enacts landing 1; the call shape since landing 8) and the spellings each skin routes to them:
 * the verb word both skins spell (the cli word and the seat's tool, landing 11) and whether a `by/` choice selects it (`get` claims no
 * route on either surface; the call's param chooses).
 */
const CORE_ROUTES: ReadonlyArray<readonly [string, string, boolean]> = [
  ["lar:///engine.record.reads", "get", true],
  ["lar:///engine.record.puts", "put", false],
  ["lar:///engine.record.removes", "delete", false],
  ["lar:///engine.record.renames", "rename", false],
  ["lar:///engine.filter.pages", "get", true],
];
const CORE_FILES = ["engine.record.reads", "engine.record.puts", "engine.record.removes", "engine.record.renames", "engine.filter.pages"];

describe.skipIf(wikiSkip)(`the core verbs bake from canon${skipNote}`, () => {
  test("RED 10: the five canon carriers bake in the call shape: put, delete and rename route their own word, get chooses by its param and claims none, its door gathering both; no door/part row remains, and no tiddler or wiki door gathers them", async () => {
    const pack = await bakeAffordancePack(canonTexts(path.join(REPO, "bags")));
    for (const [address, cli, chosen] of CORE_ROUTES) {
      expect(pack.carriers[address], address).toBeDefined();
      for (const surface of ["cli", "mcp"]) {
        if (chosen) expect(pack.routes[surface]![cli], `${surface} ${address}`).toBeUndefined();
        else expect(pack.routes[surface]![cli], `${surface} ${address}`).toBe(address);
      }
      expect(pack.carriers[address]!.renders["cli"]!["whole"]![0]).toMatch(new RegExp(`^usage: lares ${cli} `));
    }
    for (const old of ["tiddler_get", "tiddler_put", "tiddler_delete", "tiddler_rename", "wiki_filter"]) expect(pack.routes["mcp"]![old], old).toBeUndefined();
    for (const old of ["tiddler get", "tiddler put", "tiddler delete", "tiddler rename", "wiki filter"]) expect(pack.routes["cli"]![old], old).toBeUndefined();
    for (const [address, cli, chosen] of CORE_ROUTES) if (!chosen) expect(pack.doors[cli]!.addresses, cli).toEqual([address]);
    expect(pack.doors["tiddler"]).toBeUndefined();
    // The wiki door gathers its own carriers, never a core verb's.
    for (const [address] of CORE_ROUTES) expect(pack.doors["wiki"]?.addresses ?? [], address).not.toContain(address);
    // THE MACHINA'S VOICE (landing 21): her shrine's templates bake as the floor a sleeping vessel renders through.
    expect(pack.voice?.["answer"]).toBe("<$text text=<<has>>/>");
    expect(pack.voice?.["refusal"]).toContain("<$text text=<<reason>>/>: <$text text=<<detail>>/>");
    // `get` claims no route, yet its door gathers both choices: the default (by title) first, its help the spine each choice reads,
    // then each carrier's whole.
    expect(pack.doors["get"]!.addresses).toEqual(["lar:///engine.record.reads", "lar:///engine.filter.pages"]);
    expect(pack.doors["get"]!.help[0]).toMatch(/^usage: lares get title=<title> .*lares get filter=<filter> /);
    expect(pack.doors["get"]!.help).toEqual(expect.arrayContaining([...pack.carriers["lar:///engine.record.reads"]!.renders["cli"]!["whole"]!, ...pack.carriers["lar:///engine.filter.pages"]!.renders["cli"]!["whole"]!]));
    for (const file of CORE_FILES) expect(readFileSync(path.join(REPO, "bags/lares/ha.ka.ba/lares/afford", `${file}.mem`), "utf8"), file).not.toContain("door/part");
    // The persona hearing rides the filter's examples: a literal search beside the line lens, each param a shell word.
    expect(pack.carriers["lar:///engine.filter.pages"]!.calls["cli"]).toContain("lares get filter='[all[tiddlers]search:text:literal[Lares (Stranger)]]' match='Lares (Stranger)' recipe=default");
    // The seat spells every param by the one rule (snake case), with no map beside it: the seat hands each back to its neutral name.
    expect(Object.keys(pack.carriers["lar:///engine.record.puts"]!.params).sort()).toEqual(
      ["append", "bag", "base", "create", "cut_slot", "fields", "recipe", "replace", "slot", "tag_add", "tag_remove", "text", "title", "unset", "with"]);
  }, 60_000);   // a whole-canon bake boots a wiki and renders every carrier: a loaded floor slot runs it past the 5 s default
});
