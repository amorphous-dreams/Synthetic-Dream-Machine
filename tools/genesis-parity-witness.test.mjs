/**
 * genesis-parity-witness.test.mjs — proves the INSTRUMENT over a fixture tree, never over the live one.
 *
 * The live tree may lawfully read red (a plugin change waiting for its bake) or declared, so no vector
 * here leans on it. Each fixture stands the three things the witness reads: the sources a bake packs
 * (an engine blob and the top-level plugin files), a seed naming one blob per source, and a CAS holding
 * each blob under its own sha256.
 *
 * Proven:
 *   · CONTROL: a genesis that carries the tree's bytes reads green and lists every artifact it compared;
 *     a `.json` nested under `plugins/standalone/` never counts as a packed file;
 *   · RED (the known positive): a planted drift in the grammar bundle, the boot shadows or the engine
 *     reads red, names the artifact with both addresses, and prints the one command that closes it;
 *   · DECLARED: a declaration naming the drifted source at its exact sha256 reads green and prints the
 *     gap and its reason in full;
 *   · RED: a declaration that names an earlier sha, one standing over a clean tree, and one with no
 *     reason each read red;
 *   · RED: a torn genesis (a missing CAS member, a member that fails its name, a stray member, a seed
 *     blob no source builds, a packed file the seed lacks) reads red, and no declaration covers it;
 *   · RED: an absent engine blob reads red, never skipped;
 *   · RED: a genesis file git does not track reads red inside a git tree.
 *   · FLOOR: a coherent release reads green; a mismatched index, an absent envelope or a mismatched release witness reads red;
 *     a seed with no floor release remains green;
 *   · FLOOR: the manifest carries exactly format, engine, plugins and records (one naming grammar, snapshots
 *     or census reads red), and `plugins` names the sha256 of the `floor-plugin-offering` seed entry's bytes, an entry of kind
 *     floor and the plugin-offering mime; a manifest naming another offering, or a seed lacking the entry,
 *     reads red.
 *   · FLOOR RIDES RELEASES: a canon carrier beside a coherent floor reads green (the witness reads no canon);
 *     a plugin edit beside the same floor still reads DRIFT.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT = join(ROOT, "tools", "genesis-parity-witness.sh");

const sha = (text) => createHash("sha256").update(text).digest("hex");

const CORE_NAME = "tiddlywikicore-9.9.9.js";
const GRAMMAR_ID = "lar:///t/plugins/grammar";
const GRAMMAR_PATH = "packages/lararium-tw5/plugins/grammar.json";
const SHADOWS_PATH = "packages/lararium-tw5/plugins/boot-shadows.json";
const CORE_PATH = `packages/lararium-tw5/tw5-core/${CORE_NAME}`;

const ENGINE = "/* the engine */\n";
const GRAMMAR = JSON.stringify({ title: GRAMMAR_ID, version: "0.0.1", text: "{\"tiddlers\":{}}" });
const SHADOWS = JSON.stringify([{ title: "a shadow" }]);
const WITNESS_PREFIX = "lar:///ha.ka.ba/bags/floor/genesis-cid-";
const REGION_CIDS = { engine: "engine-cid", grammar: "grammar-cid", plugins: "plugins-cid" };
const OFFERING = JSON.stringify({ format: "lararium-plugin-offering", blobs: [] });
const OFFERING_ID = "floor-plugin-offering";
const OFFERING_MIME = "application/vnd.lararium.plugin-offering+json";
const INDEX_MIME = "application/vnd.lararium.floor-index+json";
const envelopeOf = (slug) => `{"tiddler":{"text":"${slug}","title":"lar:///t/${slug}"}}`;
/** One bag's record index, naming its one envelope by CID: the floor's one inventory for that bag. */
/** `lararium` opens a door, so its envelope ships in a short floor too. */
const indexOf = (slug) => JSON.stringify({ format: "lararium-floor-index", records: { [`lar:///t/${slug}`]: { cid: sha(envelopeOf(slug)), fields: { ...(slug === "lararium" ? { tags: ["lar:///ha.ka.ba/lares/api"] } : {}), title: `lar:///t/${slug}` } } } });
const FLOOR_LEDGER = indexOf("ledger");
const FLOOR_LARARIUM = indexOf("lararium");

function seedFixture(floor = null) {
  const blobs = {
    tiddlywikicore: { id: "tiddlywikicore", sha256: sha(ENGINE) },
    "boot-shadows": { id: "boot-shadows", sha256: sha(SHADOWS) },
    [GRAMMAR_ID]: { id: GRAMMAR_ID, sha256: sha(GRAMMAR) },
  };
  const tiddlers = {};
  if (floor) {
    for (const [field, cid] of Object.entries(REGION_CIDS)) {
      tiddlers[WITNESS_PREFIX + field] = { tiddler: { cid } };
    }
    tiddlers[WITNESS_PREFIX + "floor"] = { tiddler: { cid: floor.witnessCid ?? floor.manifestCid } };
    for (const [id, cid] of Object.entries(floor.entries)) {
      blobs[id] = { id, sha256: cid, kind: "floor", ...(id === OFFERING_ID ? { mimeType: floor.offeringMime ?? OFFERING_MIME } : id.endsWith(".index") ? { mimeType: INDEX_MIME } : {}) };
    }
  }
  return JSON.stringify({ format: "lararium-genesis-seed", blobs, tiddlers });
}

const FLOOR_SDM = indexOf("sdm");

const FLOOR_FORMAT = "lararium-floor-manifest";
/** The floor family's one canonical encoding: keys sorted at every depth. */
const canonJson = (v) => Array.isArray(v) ? `[${v.map(canonJson).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonJson(v[k])}`).join(",")}}` : JSON.stringify(v);
function floorPlant({ ledger = sha(FLOOR_LEDGER), witnessCid, omitEntry, omitEnvelope, format = FLOOR_FORMAT, pairKeyed = false, grammar = false, inventories = null, plugins = sha(OFFERING), offeringMime } = {}) {
  // The floor keys format, engine, plugins and records, one record index per house-canon slug, sorted; `plugins` names the
  // sha256 of the offering record's bytes. A pair-keyed plant keys lararium and a ledger bag alone, a grammar plant carries the
  // retired grammar field, and an inventories plant carries a retired second inventory (snapshots, census): shapes the
  // witness refuses by their fields.
  const head = { format, engine: REGION_CIDS.engine, ...(grammar ? { grammar: REGION_CIDS.grammar } : {}), plugins };
  const records = { lararium: sha(FLOOR_LARARIUM), ledger, sdm: sha(FLOOR_SDM) };
  const manifest = pairKeyed
    ? canonJson({ ...head, ledger, lararium: sha(FLOOR_LARARIUM) })
    : canonJson({ ...head, records, ...(inventories ?? {}) });
  const manifestCid = sha(manifest);
  const entries = {
    "floor-manifest": manifestCid,
    [OFFERING_ID]: sha(OFFERING),
    "floor-ledger.index": sha(FLOOR_LEDGER),
    "floor-lararium.index": sha(FLOOR_LARARIUM),
    ...(pairKeyed ? {} : { "floor-sdm.index": sha(FLOOR_SDM) }),
  };
  if (omitEntry) delete entries[omitEntry];
  const envelopes = Object.fromEntries(["ledger", "lararium", "sdm"].filter((slug) => ![omitEnvelope].flat().includes(slug))
    .map((slug) => [`genesis/cas/${sha(envelopeOf(slug))}`, envelopeOf(slug)]));
  return {
    "genesis/seed.json": seedFixture({ manifestCid, witnessCid, entries, offeringMime }),
    [`genesis/cas/${manifestCid}`]: manifest,
    [`genesis/cas/${sha(OFFERING)}`]: OFFERING,
    [`genesis/cas/${sha(FLOOR_LEDGER)}`]: FLOOR_LEDGER,
    [`genesis/cas/${sha(FLOOR_LARARIUM)}`]: FLOOR_LARARIUM,
    [`genesis/cas/${sha(FLOOR_SDM)}`]: FLOOR_SDM,
    ...envelopes,
  };
}

/** A git environment that reads no inherited repository (a hook's `GIT_DIR` would win discovery). */
function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  for (const k of Object.keys(env)) if (k.startsWith("GIT_")) delete env[k];
  return env;
}

/**
 * Stand a tree whose genesis carries its sources, apply `plant` (a map of path to bytes, `null` removes
 * nothing and simply never writes), run the witness over it, and hand the run to `check`.
 */
async function withTree(plant, check, { git = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), "genesis-parity-witness-"));
  const files = {
    "packages/lararium-tw5/src/generated-tw5-version.ts": `export const TW5_CORE_SCRIPT_FILENAME = "${CORE_NAME}";\n`,
    [CORE_PATH]: ENGINE,
    [GRAMMAR_PATH]: GRAMMAR,
    [SHADOWS_PATH]: SHADOWS,
    "packages/lararium-tw5/plugins/standalone/nested.json": JSON.stringify({ title: "lar:///t/never-packed" }),
    "genesis/seed.json": seedFixture(),
    [`genesis/cas/${sha(ENGINE)}`]: ENGINE,
    [`genesis/cas/${sha(SHADOWS)}`]: SHADOWS,
    [`genesis/cas/${sha(GRAMMAR)}`]: GRAMMAR,
    ...plant,
  };
  try {
    for (const [path, body] of Object.entries(files)) {
      if (body === null) continue;
      await mkdir(dirname(join(dir, path)), { recursive: true });
      await writeFile(join(dir, path), body);
    }
    if (git) {
      execFileSync("git", ["init", "-q", dir], { env: cleanEnv() });
      execFileSync("git", ["-C", dir, "add", "--", ...git], { env: cleanEnv() });
    }
    const run = spawnSync("bash", [SCRIPT], { cwd: ROOT, encoding: "utf8", env: { ...process.env, GENESIS_PARITY_ROOT: dir } });
    await check(run, run.stdout + run.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const declaration = (entries) => JSON.stringify({ format: "lararium-genesis-unbaked", unbaked: entries });
const MOVED_GRAMMAR = JSON.stringify({ title: GRAMMAR_ID, version: "0.0.1", text: "{\"tiddlers\":{\"a cure\":{}}}" });

await test("CONTROL: a genesis that carries the tree's bytes reads green and lists what it compared", async () => {
  await withTree({}, (run, out) => {
    assert.equal(run.status, 0, out);
    assert.match(out, /3 source artifact\(s\) compared against 3 genesis blob\(s\)/);
    assert.match(out, new RegExp(`ok\\s+${GRAMMAR_ID}`));
    assert.match(out, /ok\s+boot-shadows/);
    assert.match(out, /ok\s+tiddlywikicore/);
    assert.match(out, /tracked-ness unread/);
    assert.doesNotMatch(out, /never-packed/);
  });
});

await test("FLOOR: a coherent manifest, index entries, envelopes and release witness read green", async () => {
  await withTree(floorPlant(), (run, out) => {
    assert.equal(run.status, 0, out);
    assert.match(out, /3 source artifact\(s\) compared against 8 genesis blob\(s\)/);
    assert.doesNotMatch(out, /NO SOURCE|FLOOR\s+|RED:/);
  });
});

await test("FLOOR RIDES RELEASES: a canon carrier the floor never cut reads green; a plugin edit beside the same floor still reads DRIFT", async () => {
  const carrier = { "bags/lararium/ha.ka.ba/lares/ref/edited-on-develop.mem": "a canon edit the last release never cut\n" };
  await withTree({ ...floorPlant(), ...carrier }, (run, out) => {
    assert.equal(run.status, 0, out);
    assert.doesNotMatch(out, /DRIFT|FLOOR\s+|RED:/);
  });
  await withTree({ ...floorPlant(), ...carrier, [GRAMMAR_PATH]: MOVED_GRAMMAR }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`DRIFT\\s+${GRAMMAR_ID}`));
    assert.doesNotMatch(out, /FLOOR\s+/);
  });
});

await test("FLOOR RED: the manifest's ledger CID differs from its index entry", async () => {
  await withTree(floorPlant({ ledger: sha("another ledger cut") }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-manifest ledger .* differs from floor-ledger\.index entry/);
  });
});

await test("a short floor with its doors' pages reads green; one that lost a door, or kept a page beside them, reads red", async () => {
  await withTree(floorPlant({ omitEnvelope: ["ledger", "sdm"] }), (run, out) => assert.equal(run.status, 0, out));
  await withTree(floorPlant({ omitEnvelope: ["ledger", "lararium", "sdm"] }), (run, out) => { assert.equal(run.status, 1, out); assert.match(out, /holds no envelope .* lar:\/\/\/t\/lararium/); });
  await withTree(floorPlant({ omitEnvelope: ["ledger"] }), (run, out) => { assert.equal(run.status, 1, out); assert.match(out, /holds no envelope .* lar:\/\/\/t\/ledger/); });
});

await test("FLOOR RED: an envelope an index names stands absent from genesis/cas", async () => {
  await withTree(floorPlant({ omitEnvelope: "sdm" }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+genesis\/cas holds no envelope [0-9a-f]{64} that floor-sdm\.index names for lar:\/\/\/t\/sdm/);
  });
});

await test("FLOOR RED: a manifest carrying a second inventory (snapshots or census) refuses by its fields", async () => {
  for (const inventories of [{ snapshots: { ledger: "a".repeat(64), lararium: "b".repeat(64) } }, { census: { ledger: { bodies: "c".repeat(64), entries: 1 } } }]) {
    await withTree(floorPlant({ inventories }), (run, out) => {
      assert.equal(run.status, 1, out);
      assert.match(out, /FLOOR\s+floor-manifest does not read as canonical lararium-floor-manifest: fields differ from the four fixed keys/);
    });
  }
});

await test("FLOOR RED: the seed's release witness names another manifest", async () => {
  await withTree(floorPlant({ witnessCid: sha("another manifest") }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+genesis-cid-floor .* differs from floor-manifest entry/);
  });
});

await test("FLOOR RED: a manifest that keys its slugs beside the head refuses by the fields it lacks; one naming another format refuses too", async () => {
  await withTree(floorPlant({ pairKeyed: true }), (run, out) => {
    assert.notEqual(run.status, 0, out);
    assert.match(out, /FLOOR\s+floor-manifest does not read as canonical lararium-floor-manifest: fields differ/);
  });
  await withTree(floorPlant({ format: `${FLOOR_FORMAT}-keyed` }), (run, out) => {
    assert.notEqual(run.status, 0, out);
    assert.match(out, /FLOOR\s+floor-manifest does not read as canonical lararium-floor-manifest: format differs/);
  });
  await withTree(floorPlant({ omitEntry: "floor-sdm.index" }), (run, out) => {
    assert.notEqual(run.status, 0, out);
    assert.match(out, /FLOOR\s+floor-manifest names floor-sdm\.index but the seed holds no floor index entry/);
  });
});

await test("FLOOR RED: a manifest naming grammar refuses by its fields; plugins naming another offering, a missing offering entry, or one of another mime reads red", async () => {
  await withTree(floorPlant({ grammar: true }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-manifest does not read as canonical lararium-floor-manifest: fields differ from the four fixed keys/);
  });
  await withTree(floorPlant({ plugins: sha("another offering") }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-manifest plugins [0-9a-f]{64} differs from floor-plugin-offering entry/);
  });
  await withTree(floorPlant({ omitEntry: OFFERING_ID }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-plugin-offering entry stands absent/);
  });
  await withTree(floorPlant({ offeringMime: "application/json" }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-plugin-offering entry carries mime application\/json/);
  });
});

await test("FLOOR CONTROL: a pre-floor seed with no floor witness reads green", async () => {
  await withTree({ "genesis/seed.json": seedFixture() }, (run, out) => {
    assert.equal(run.status, 0, out);
    assert.doesNotMatch(out, /FLOOR\s+|RED:/);
  });
});

await test("FLOOR RED: missing manifest or index entries, and an orphan release witness, read red by name", async () => {
  await withTree(floorPlant({ omitEntry: "floor-manifest" }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-manifest entry stands absent/);
  });
  await withTree(floorPlant({ omitEntry: "floor-ledger.index" }), (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+floor-manifest names floor-ledger\.index but the seed holds no floor index entry/);
  });
  const orphan = JSON.parse(seedFixture());
  orphan.tiddlers[WITNESS_PREFIX + "floor"] = { tiddler: { cid: sha("orphan") } };
  await withTree({ "genesis/seed.json": JSON.stringify(orphan) }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /FLOOR\s+genesis-cid-floor names a release but the seed holds no floor entries/);
  });
});

await test("RED: a planted drift in the grammar bundle names the artifact, both addresses and the closing command", async () => {
  await withTree({ [GRAMMAR_PATH]: MOVED_GRAMMAR }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`DRIFT\\s+${GRAMMAR_ID}`));
    assert.ok(out.includes(sha(MOVED_GRAMMAR)), "the tree's address");
    assert.ok(out.includes(sha(GRAMMAR)), "the address genesis carries");
    assert.match(out, /pnpm --filter @lararium\/node build:genesis/);
    assert.match(out, /ok\s+tiddlywikicore/, "the artifacts that stand equal still read ok");
  });
});

await test("RED: a planted drift in the engine blob reads red by its own name", async () => {
  await withTree({ [CORE_PATH]: "/* another engine */\n" }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /DRIFT\s+tiddlywikicore/);
    assert.doesNotMatch(out, new RegExp(`DRIFT\\s+${GRAMMAR_ID}`));
  });
});

await test("RED: a planted drift in the boot shadows reads red by its own name", async () => {
  await withTree({ [SHADOWS_PATH]: JSON.stringify([{ title: "another shadow" }]) }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /DRIFT\s+boot-shadows/);
  });
});

await test("RED: the retired declaration excuses nothing: an entry naming the drifted source at its exact sha still reads DRIFT, and the file itself reads RETIRED", async () => {
  await withTree({
    [GRAMMAR_PATH]: MOVED_GRAMMAR,
    "genesis/unbaked.json": declaration([{ source: GRAMMAR_PATH, sha256: sha(MOVED_GRAMMAR), why: "the next labelled bake carries it" }]),
  }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`DRIFT\\s+${GRAMMAR_ID}`));
    assert.match(out, /RETIRED\s+genesis\/unbaked\.json stands/);
    assert.match(out, /node tools\/floor-gate\.mjs <ref>/);
    assert.doesNotMatch(out, /DECLARED/);
  });
});

await test("RED: a declaration standing over a genesis that carries every source reads RETIRED alone", async () => {
  await withTree({
    "genesis/unbaked.json": declaration([{ source: GRAMMAR_PATH, sha256: sha(GRAMMAR), why: "a note a bake forgot to delete" }]),
  }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /RETIRED\s+genesis\/unbaked\.json/);
    assert.doesNotMatch(out, /DRIFT/);
  });
});

await test("RED: a CAS that lacks a blob the seed names reads red", async () => {
  await withTree({ [`genesis/cas/${sha(GRAMMAR)}`]: null }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`CAS\\s+genesis/cas holds no member ${sha(GRAMMAR)}`));
  });
});

await test("RED: a CAS member that fails its own name reads red", async () => {
  await withTree({ [`genesis/cas/${sha(GRAMMAR)}`]: "other bytes" }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /does not hash to its own name/);
  });
});

await test("RED: a superseded blob left in the CAS reads red", async () => {
  await withTree({
    [`genesis/cas/${sha("superseded")}`]: "superseded",
  }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`CAS\\s+genesis/cas/${sha("superseded")} stands and the seed names no such blob`));
  });
});

await test("RED: a packed file the seed lacks, and a seed blob no source builds, each read red", async () => {
  await withTree({ "packages/lararium-tw5/plugins/extra.json": JSON.stringify({ title: "lar:///t/plugins/extra" }) }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /DRIFT\s+lar:\/\/\/t\/plugins\/extra/);
    assert.match(out, /genesis names no such blob/);
  });
  await withTree({ [SHADOWS_PATH]: null }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /NO SOURCE\s+genesis names blob "boot-shadows"/);
  });
});

await test("RED: an absent engine blob reads red, never skipped", async () => {
  await withTree({ [CORE_PATH]: null }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /UNREAD\s+the engine blob/);
    assert.match(out, /build:tw5-vendor/);
  });
});

await test("RED: a genesis file git does not track reads red inside a git tree; CONTROL: all tracked reads green", async () => {
  const cas = [sha(ENGINE), sha(SHADOWS), sha(GRAMMAR)].map((s) => `genesis/cas/${s}`);
  await withTree({}, (run, out) => {
    assert.equal(run.status, 0, out);
    assert.match(out, /git tracks all 4 genesis file\(s\)/);
  }, { git: ["genesis/seed.json", ...cas] });
  await withTree({}, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, new RegExp(`UNTRACKED\\s+genesis/cas/${sha(GRAMMAR)}`));
  }, { git: ["genesis/seed.json", cas[0], cas[1]] });
});

// ── ONE SERVED SEED: the web dist carries no genesis copy; the hearth's Pronaos serves its own ──────────────────────
const ACTOR = sha("the fixture actor");
const seedWithActor = () => JSON.stringify({ ...JSON.parse(seedFixture()), actorSeed: ACTOR });

await test("WEB COPY CONTROL: a web dist that carries no genesis reads green and says so", async () => {
  await withTree({
    "genesis/seed.json": seedWithActor(),
    "packages/lararium-web/dist/index.html": "<!doctype html>",
    "packages/lararium-web/dist/assets/index-1.js": "export const page = 1;\n",
  }, (run, out) => {
    assert.equal(run.status, 0, out);
    assert.match(out, /web dist carries no genesis copy/);
    assert.doesNotMatch(out, /WEB COPY/);
  });
});

await test("WEB COPY RED: a genesis directory inside the web dist reads red", async () => {
  await withTree({ "packages/lararium-web/dist/genesis/seed.json": seedFixture() }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /WEB COPY\s+packages\/lararium-web\/dist\/genesis stands/);
  });
});

await test("WEB COPY RED: a dist asset that bundles the seed (its actorSeed) reads red", async () => {
  await withTree({
    "genesis/seed.json": seedWithActor(),
    "packages/lararium-web/dist/assets/index-1.js": `const seed = {"actorSeed":"${ACTOR}"};\n`,
  }, (run, out) => {
    assert.equal(run.status, 1, out);
    assert.match(out, /WEB COPY\s+packages\/lararium-web\/dist\/assets\/index-1\.js carries the genesis seed/);
  });
});
