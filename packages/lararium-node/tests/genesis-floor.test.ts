import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

let fixtureFiles: string[] = [];
vi.mock("@lararium/tw5", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@lararium/tw5")>();
  return { ...actual, carrierFiles: () => [...fixtureFiles] };
});
import { forgetCarrierFiles } from "@lararium/tw5";
// The one placement function every INGEST door lays through (the tw5 barrel keeps it host-internal).
import { carryGenesisFloor, checkoutCanonCids, cutGenesisFloor, treeDoors } from "../src/genesis-floor.js";
import { readFloorIndex, type FloorBagCut, type FloorIndex } from "@lararium/mesh/floor-manifest";

/** The titles one bag's record index names, off its verified bytes. */
function titlesOf(bag: FloorBagCut): string[] {
  const read = readFloorIndex(bag.index.bytes, bag.index.cid);
  if ("refusal" in read) throw new Error(read.reason);
  return Object.keys(read.index);
}

const REPO = new URL("../../..", import.meta.url).pathname;
const opts = (repoRoot: string) => ({ repoRoot, engine: "engine", plugins: "b".repeat(64) });
let root = "";
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ""; fixtureFiles = []; forgetCarrierFiles(); });

function fixture(canon: string[], others: Record<string, string[]> = {}) {
  root = mkdtempSync(join(tmpdir(), "genesis-floor-"));
  const files: string[] = [];
  for (const [bag, sources] of [["lararium", canon], ...Object.entries(others)] as const) {
    sources.forEach((source) => {
      const titleMatch = /^```toml meta\n[\s\S]*?^title\s*=\s*"([^"]+)"/m.exec(source);
      if (!titleMatch) throw new Error("fixture carrier lacks a root title");
      const rel = `bags/${bag}/${titleMatch[1]!.slice("lar:///".length)}.mem`;
      const destination = join(root, rel);
      mkdirSync(join(destination, ".."), { recursive: true });
      writeFileSync(destination, source);
      files.push(rel);
    });
  }
  fixtureFiles = files;
  forgetCarrierFiles(root);
  return files;
}

/** Declare a fixture bag's tier in its own `meta.mem`, the way a checkout's bag declares it (the referee bag's manifest, re-named). */
const refereeMeta = readFileSync(join(new URL("../../..", import.meta.url).pathname, "bags/elyncia-referee/meta.mem"), "utf8");
function declare(bag: string, tier: string): void {
  mkdirSync(join(root, "bags", bag), { recursive: true });
  writeFileSync(join(root, "bags", bag, "meta.mem"), refereeMeta.replaceAll("elyncia-referee", bag).replace('cap-tier   = "contract"', `cap-tier   = "${tier}"`));
}

const realA = readFileSync(join(REPO, "bags/lararium/ha.ka.ba/lares/ref/RFC-2119.mem"), "utf8");
const realB = readFileSync(join(REPO, "bags/lararium/ha.ka.ba/lares/ref/RFC-3986.mem"), "utf8");
const realC = readFileSync(join(REPO, "bags/lararium/ha.ka.ba/lararium/keyhive/event-store.mem"), "utf8");

describe("genesis floor carrier cut", () => {
  test("repeats bytes and keeps each carrier's declared title", () => {
    fixture([realA, realB, realC]);
    const first = cutGenesisFloor(opts(root));
    forgetCarrierFiles(root);
    const second = cutGenesisFloor(opts(root));
    const s1 = first.bags, s2 = second.bags;
    expect([...s1["lararium"]!.index.bytes]).toEqual([...s2["lararium"]!.index.bytes]);
    expect(titlesOf(s1["lararium"]!)).toContain("lar:///ha.ka.ba/lares/ref/RFC-2119");
    expect(titlesOf(s1["lararium"]!)).toContain("lar:///ha.ka.ba/lares/ref/RFC-3986");
    expect(titlesOf(s1["lararium"]!)).toContain("lar:///ha.ka.ba/lararium/keyhive/event-store");
    expect(first.entries["lararium"]).toBeGreaterThan(0);
  });

  test("V2 — one record index per house-canon bag: sdm keys its own, the public board (crossroads) keys none", () => {
    // A carrier moved under bags/sdm (its title follows its path) and one under bags/crossroads.
    const sdmCarrier = realB.replaceAll("lar:///ha.ka.ba/lares/ref/RFC-3986", "lar:///ha.ka.ba/sdm/ref/RFC-3986").replaceAll("ha.ka.ba/lares/ref/RFC-3986", "ha.ka.ba/sdm/ref/RFC-3986");
    const boardCarrier = realB.replaceAll("lar:///ha.ka.ba/lares/ref/RFC-3986", "lar:///ha.ka.ba/crossroads/ref/RFC-3986").replaceAll("ha.ka.ba/lares/ref/RFC-3986", "ha.ka.ba/crossroads/ref/RFC-3986");
    fixture([realA, realC], { sdm: [sdmCarrier], crossroads: [boardCarrier] });
    declare("sdm", "public"); declare("crossroads", "public");
    const cut = cutGenesisFloor(opts(root));
    expect(Object.keys(cut.manifest.records)).toEqual(["lararium", "sdm"]);
    expect(cut.manifest.format).toBe("lararium-floor-manifest");
    expect(titlesOf(cut.bags["sdm"]!)).toContain("lar:///ha.ka.ba/sdm/ref/RFC-3986");
    expect(cut.manifest.records["sdm"]).toBe(cut.bags["sdm"]!.index.cid);
    expect(cut.bags).not.toHaveProperty("crossroads");
  });

  /**
   * THE FLOOR CARRIES PUBLIC BAGS ALONE. Every recipe composes the floor read-only by public CID, a faceless browser at the veil
   * among its readers, so a bag whose own `meta.mem` declares a tier under `public` never rides it: its tiddlers reach a reader by
   * its realm document and the cap that tier names, or not at all. The bake reads the declaration; no slug list decides.
   */
  test("the floor manifest keys no index for a contract-tier bag, nor for a bag that declares no tier (CONTROL: a public-tier bag beside them keys one)", () => {
    const move = (to: string) => realB.replaceAll("lar:///ha.ka.ba/lares/ref/RFC-3986", `lar:///ha.ka.ba/${to}/ref/RFC-3986`).replaceAll("ha.ka.ba/lares/ref/RFC-3986", `ha.ka.ba/${to}/ref/RFC-3986`);
    fixture([realA, realC], { elyncia: [move("elyncia")], "elyncia-referee": [move("elyncia-referee")], undeclared: [move("undeclared")] });
    declare("elyncia", "public"); declare("elyncia-referee", "contract");
    const cut = cutGenesisFloor(opts(root));
    expect(Object.keys(cut.manifest.records)).toEqual(["elyncia", "lararium"]);
    expect(cut.bags).not.toHaveProperty("elyncia-referee");
    expect(cut.bags).not.toHaveProperty("undeclared");
    expect(titlesOf(cut.bags["elyncia"]!)).toContain("lar:///ha.ka.ba/elyncia/ref/RFC-3986");
  });

  test("the checkout's own bake keys no referee index (CONTROL: elyncia and sdm, public by their own manifests, key theirs)", async () => {
    const { genesisFloorSlugs } = await import("../src/genesis-floor.js");
    const slugs = genesisFloorSlugs(REPO);
    expect(slugs).not.toContain("elyncia-referee");
    expect(slugs).toEqual(expect.arrayContaining(["elyncia", "lararium", "sdm"]));
  });

  test("RED: every oracle shelf rests in the library realm, read through the library wiki: no checkout bag carries an oracle shelf or a shelf's index carrier", async () => {
    const { readdirSync, existsSync } = await import("node:fs");
    const carried: string[] = [];
    for (const slug of readdirSync(join(REPO, "bags"))) {
      const library = join(REPO, "bags", slug, "ha.ka.ba/lares/library");
      if (!existsSync(library)) continue;
      // The shelves' carriers: the oracle shelves (`oracles/<kind>/…`) and each kind's index (`<kind>.mem` at the library's top);
      // a docs folder beneath the same prefix carries no shelf and stays.
      for (const entry of readdirSync(library, { withFileTypes: true })) {
        if (entry.isDirectory() ? entry.name === "oracles" : entry.name.endsWith(".mem")) carried.push(`${slug}:${entry.name}`);
      }
    }
    expect(carried).toEqual([]);
  });

  test("refuses a title carried by two bags while the two-bag control cuts", () => {
    fixture([realA], { sdm: [realC] });
    declare("sdm", "public");
    expect(() => cutGenesisFloor(opts(root))).not.toThrow();

    rmSync(root, { recursive: true, force: true });
    root = "";
    fixture([realA], { sdm: [realA] });
    declare("sdm", "public");
    expect(() => cutGenesisFloor(opts(root))).toThrow(
      "[genesis-floor] title lar:///ha.ka.ba/lares/ref/RFC-2119 rides both bags/lararium and bags/sdm",
    );
  });

  test("refuses a torn carrier by path", () => {
    // No end-of-text mark: the frame tears (`verdict` reads it torn).
    const torn = realA.replace(/<<\^ code=`&#x0003;`[\s\S]*$/, "");
    const [path] = fixture([torn]);
    expect(() => cutGenesisFloor(opts(root))).toThrow(`carrier frame torn ${path}`);
  });

  test("refuses a path whose carrier declares another title", () => {
    // The carrier keeps its path and declares another title in its meta.
    fixture([realA]);
    const path = "bags/lararium/ha.ka.ba/lares/ref/RFC-2119.mem";
    writeFileSync(join(root, path), realA.replace(/^(title\s*=\s*)"lar:\/\/\/ha\.ka\.ba\/lares\/ref\/RFC-2119"/m, '$1"lar:///ha.ka.ba/lares/ref/other-title"'));
    expect(readFileSync(join(root, path), "utf8")).toContain("other-title");
    forgetCarrierFiles(root);
    expect(() => cutGenesisFloor(opts(root))).toThrow(`carrier title/path disagreement ${path}`);
  });

  test("an empty lararium index remains valid", () => {
    fixture([]);
    const result = cutGenesisFloor(opts(root));
    expect(result.entries["lararium"]).toBe(0);
    expect(titlesOf(result.bags["lararium"]!)).toEqual([]);
    expect(result.manifest.records["lararium"]).toBe(result.bags["lararium"]!.index.cid);
  });
});

/**
 * THE FLOOR RIDES RELEASES (lar:///ha.ka.ba/lararium/node/genesis-island#/the-floor-rides-releases). A develop bake carries the
 * standing seed's indexes and envelopes forward byte for byte and re-stamps the manifest's code fields; only a release bake re-cuts from canon.
 * The fixture stands a genesis dir the way a bake leaves one: seed.json naming the floor tiddlers, each tiddler's bytes at cas/<sha256>.
 */
describe("genesis floor carry", () => {
  let genesisDir = "";
  afterEach(() => { if (genesisDir) rmSync(genesisDir, { recursive: true, force: true }); genesisDir = ""; });

  function standGenesis(cut: ReturnType<typeof cutGenesisFloor>): string {
    genesisDir = mkdtempSync(join(tmpdir(), "genesis-floor-carry-"));
    mkdirSync(join(genesisDir, "cas"));
    const blobs: Record<string, unknown> = {
      "floor-manifest": { id: "floor-manifest", version: "1", sha256: cut.manifestCid, mimeType: "application/vnd.lararium.floor-manifest+json", kind: "floor" },
    };
    writeFileSync(join(genesisDir, "cas", cut.manifestCid), cut.manifestBytes);
    for (const [slug, bag] of Object.entries(cut.bags)) {
      blobs[`floor-${slug}.index`] = { id: `floor-${slug}.index`, version: "1", sha256: bag.index.cid, mimeType: "application/vnd.lararium.floor-index+json", kind: "floor" };
      writeFileSync(join(genesisDir, "cas", bag.index.cid), bag.index.bytes);
      for (const envelope of bag.envelopes) writeFileSync(join(genesisDir, "cas", envelope.cid), envelope.bytes);
    }
    writeFileSync(join(genesisDir, "seed.json"), JSON.stringify({ format: "lararium-genesis-seed", actorSeed: "a".repeat(64), blobs, tiddlers: {} }));
    return genesisDir;
  }

  test("a canon edit after the release moves no carried index (CONTROL: a fresh cut of the edited tree moves lares)", () => {
    const [laresPath] = fixture([realA, realC]);
    const released = cutGenesisFloor(opts(root));
    const dir = standGenesis(released);
    writeFileSync(join(root, laresPath!), realA.replace("! RFC 2119 — Key Words", "! RFC 2119 (edited on develop) — Key Words"));
    forgetCarrierFiles(root);

    const carried = carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) });
    expect(carried.manifest.records).toEqual(released.manifest.records);
    for (const slug of Object.keys(released.bags)) {
      expect([...carried.bags[slug]!.index.bytes]).toEqual([...released.bags[slug]!.index.bytes]);
      // Every envelope rides beside its index, byte for byte, so a re-bake writes each CAS member again.
      expect(carried.bags[slug]!.envelopes).toEqual(released.bags[slug]!.envelopes);
    }
    expect(carried.entries).toEqual(released.entries);
    expect(carried.manifestCid).toBe(released.manifestCid);

    const recut = cutGenesisFloor(opts(root));
    expect(recut.manifest.records["lararium"]).not.toBe(released.manifest.records["lararium"]);
  });

  test("a code move re-stamps the manifest's engine and plugins over the carried indexes", () => {
    fixture([realA, realC]);
    const released = cutGenesisFloor(opts(root));
    const dir = standGenesis(released);
    const carried = carryGenesisFloor({ genesisDir: dir, engine: "engine-two", plugins: "c".repeat(64) });
    // Each record index rides unmoved: a code move re-stamps engine and plugins alone.
    expect(carried.manifest).toEqual({ format: "lararium-floor-manifest", engine: "engine-two", plugins: "c".repeat(64), records: released.manifest.records });
    for (const slug of Object.keys(released.bags)) expect(carried.bags[slug]!.index.bytes).toEqual(released.bags[slug]!.index.bytes);
    expect(carried.entries).toEqual(released.entries);
    expect(carried.manifestCid).not.toBe(released.manifestCid);
  });

  test("refuses by name an index or an envelope whose bytes fail their CID, and a genesis that stands no floor", () => {
    fixture([realA, realC]);
    const released = cutGenesisFloor(opts(root));
    const dir = standGenesis(released);
    writeFileSync(join(dir, "cas", released.bags["lararium"]!.index.cid), "torn");
    expect(() => carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) })).toThrow(/genesis-floor-uncarried.*floor-lararium\.index/);
    writeFileSync(join(dir, "cas", released.bags["lararium"]!.index.cid), released.bags["lararium"]!.index.bytes);
    writeFileSync(join(dir, "cas", released.bags["lararium"]!.envelopes[0]!.cid), "torn");
    expect(() => carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) })).toThrow(/genesis-floor-uncarried.*floor-lararium\.index lar:/);
    rmSync(join(dir, "seed.json"));
    expect(() => carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) })).toThrow(/genesis-floor-uncarried.*build:genesis-release/);
  });

  test("a floor shipped with its doors alone carries on short, index for index; a door that rests nowhere refuses", () => {
    fixture([realA, realC, readFileSync(join(REPO, "bags/lararium/carriage.bag.clears.mem"), "utf8")]);
    const whole = cutGenesisFloor(opts(root)), short = cutGenesisFloor({ ...opts(root), doorsAlone: true });
    expect([short.manifestCid, short.entries]).toEqual([whole.manifestCid, whole.entries]);
    const kept = new Set(short.bags["lararium"]!.envelopes.map((e) => e.cid));
    const index = readFloorIndex(whole.bags["lararium"]!.index.bytes, whole.bags["lararium"]!.index.cid) as { index: FloorIndex };
    expect(kept.size).toBeGreaterThan(0);
    for (const [title, { cid }] of Object.entries(index.index)) expect(kept.has(cid), title).toBe(title.startsWith("lar:///carriage.bag.clears"));
    const dir = standGenesis(short);
    expect(carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) })).toEqual(short);
    rmSync(join(dir, "cas", short.bags["lararium"]!.envelopes[0]!.cid));
    expect(() => carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64) })).toThrow(/genesis-floor-uncarried.*holds no such member/);
  });

  test("a door's card moves with this tree while lore stands as the release cut it; a new door arrives, a closed one leaves its body to canon", () => {
    const door = (name: string) => readFileSync(join(REPO, `bags/lararium/${name}.mem`), "utf8"), say = (text: string) => text.replace(/^! .*$/m, "! Said anew on develop");
    const cards = ["carriage.bag.clears", "carriage.bag.drops", "carriage.bag.moves"].map(door);
    const [lore, stays, renamed, closed] = fixture([realA, cards[0]!, cards[1]!, cards[2]!]);
    const released = cutGenesisFloor({ ...opts(root), doorsAlone: true }), dir = standGenesis(released);
    const indexOf = (cut: ReturnType<typeof cutGenesisFloor>) => (readFloorIndex(cut.bags["lararium"]!.index.bytes, cut.bags["lararium"]!.index.cid) as { index: FloorIndex }).index;
    const carry = () => { forgetCarrierFiles(root); return carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64), doors: treeDoors(opts(root)) }); };
    expect(carry(), "an unmoved tree carries the release byte for byte").toEqual(released);

    writeFileSync(join(root, lore!), say(realA));
    expect(carry().manifestCid, "lore waits for the release").toBe(released.manifestCid);

    writeFileSync(join(root, renamed!), say(cards[1]!));
    writeFileSync(join(root, closed!), cards[2]!.replaceAll("lar:///ha.ka.ba/lares/api\"", "lar:///ha.ka.ba/lares/closed\""));
    const added = "bags/lararium/carriage.bag.creates.mem";
    writeFileSync(join(root, added), door("carriage.bag.creates"));
    fixtureFiles = [lore!, stays!, renamed!, closed!, added];
    const now = carry(), was = indexOf(released), index = indexOf(now), tree = indexOf(cutGenesisFloor(opts(root)));
    const family = (at: FloorIndex, name: string) => Object.fromEntries(Object.entries(at).filter(([title]) => title.split("#", 1)[0] === `lar:///${name}`));
    expect(family(index, "carriage.bag.drops")).toEqual(family(tree, "carriage.bag.drops"));
    expect(family(index, "carriage.bag.drops")).not.toEqual(family(was, "carriage.bag.drops"));
    expect(Object.keys(family(index, "carriage.bag.creates")).length).toBeGreaterThan(0);
    for (const title of Object.keys(was).filter((t) => t.includes("RFC-2119"))) expect(index[title], title).toEqual(was[title]);
    expect(Object.keys(family(tree, "carriage.bag.moves")).length, "CONTROL: the closed card still stands in canon").toBeGreaterThan(0);
    expect(family(index, "carriage.bag.moves")).toEqual(family(tree, "carriage.bag.moves"));
    const ships = new Set(now.bags["lararium"]!.envelopes.map((e) => e.cid));
    for (const [title, { cid }] of Object.entries(index)) expect(ships.has(cid), title).toBe(/carriage\.bag\.(clears|drops|creates)/.test(title));
    expect(now.manifest.records["lararium"]).toBe(now.bags["lararium"]!.index.cid);
  });

  test("a meme a door calls into itself moves with it, through a second call too; a page it only links waits", () => {
    const meme = (name: string, body: string, tags = "") => realA.slice(0, realA.indexOf("```toml meta")).replaceAll("ha.ka.ba/lares/ref/RFC-2119", name)
      + `\`\`\`toml meta\ntitle = "lar:///${name}"\ntype = "text/memetic-wikitext+tiddlywiki"\nuri-path = "${name}"\n${tags}\`\`\`\n\n${body}\n` + realA.slice(realA.lastIndexOf("<<^ code=`&#x0003;`"));
    const door = (says: string) => meme("a.door.opens", `! Door ${says}\n\n<<~ kahea uri=\`lar:///ha.ka.ba/shared/take\`>>\n\n<<~ loulou uri=\`lar:///ha.ka.ba/linked/page\`>>`, 'tags = ["lar:///ha.ka.ba/lares/api"]\n');
    const take = (says: string) => meme("ha.ka.ba/shared/take", `! Take ${says}\n\n<<~ kahea uri=\`lar:///ha.ka.ba/shared/deeper\`>>`);
    const deeper = (says: string) => meme("ha.ka.ba/shared/deeper", `! Deeper ${says}`), linked = (says: string) => meme("ha.ka.ba/linked/page", `! Linked ${says}`);
    const files = fixture([door("one"), take("one"), deeper("one"), linked("one")]);
    const released = cutGenesisFloor({ ...opts(root), doorsAlone: true }), dir = standGenesis(released);
    const names = ["a.door.opens", "ha.ka.ba/shared/take", "ha.ka.ba/shared/deeper", "ha.ka.ba/linked/page"];
    const ships = (cut: ReturnType<typeof cutGenesisFloor>) => names.map((name) => cut.bags["lararium"]!.envelopes.some(({ cid }) => cid === indexOf(cut)[`lar:///${name}`]!.cid));
    [door, take, deeper, linked].forEach((of, i) => { writeFileSync(join(root, files[i]!), of("two")); });
    forgetCarrierFiles(root);
    const indexOf = (cut: ReturnType<typeof cutGenesisFloor>) => (readFloorIndex(cut.bags["lararium"]!.index.bytes, cut.bags["lararium"]!.index.cid) as { index: FloorIndex }).index;
    const carried = carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64), doors: treeDoors(opts(root)) });
    const tree = indexOf(cutGenesisFloor(opts(root))), index = indexOf(carried);
    expect([ships(released), ships(carried)], "each called body rests beside its door").toEqual([[true, true, true, false], [true, true, true, false]]);
    const fresh = (name: string) => index[`lar:///${name}`]!.cid === tree[`lar:///${name}`]!.cid;
    expect(names.map(fresh)).toEqual([true, true, true, false]);
  });

  test("a page that canon moved past comes back into the short seed, and leaves again once canon cuts it; where nobody holds it, the bake refuses", () => {
    const files = fixture([realA, realC, readFileSync(join(REPO, "bags/lararium/carriage.bag.clears.mem"), "utf8")]);
    const whole = cutGenesisFloor(opts(root)), short = cutGenesisFloor({ ...opts(root), doorsAlone: true }), dir = standGenesis(short);
    const history = new Map(whole.bags["lararium"]!.envelopes.map((e) => [e.cid, e.bytes]));
    const carry = (bodyOf: (cid: string) => Uint8Array | null) => { forgetCarrierFiles(root); return carryGenesisFloor({ genesisDir: dir, engine: "engine", plugins: "b".repeat(64), canon: { cuts: checkoutCanonCids(root), bodyOf } }); };
    const none = () => null, git = (cid: string) => history.get(cid) ?? null;
    expect(carry(none)).toEqual(short);

    fixtureFiles = files.slice(1); forgetCarrierFiles(root);
    const cuts = checkoutCanonCids(root), healed = carry(git).bags["lararium"]!.envelopes.map((e) => e.cid);
    expect(healed.length).toBeGreaterThan(short.bags["lararium"]!.envelopes.length);
    expect([...history.keys()].filter((cid) => !cuts.has(cid) && !healed.includes(cid)), "seed and canon together hold every page").toEqual([]);
    expect(() => carry(none)).toThrow(/genesis-floor-uncarried.*whole history/);

    fixtureFiles = files;
    expect(carry(none)).toEqual(short);
  });

  test("the checkout's tracked genesis carries the floor its seed names", () => {
    const carried = carryGenesisFloor({ genesisDir: join(REPO, "genesis"), engine: "engine", plugins: "b".repeat(64) });
    const seed = JSON.parse(readFileSync(join(REPO, "genesis", "seed.json"), "utf8")) as { blobs: Record<string, { sha256: string }> };
    for (const [slug, index] of Object.entries(carried.manifest.records)) expect(seed.blobs[`floor-${slug}.index`]!.sha256).toBe(index);
  });
});
