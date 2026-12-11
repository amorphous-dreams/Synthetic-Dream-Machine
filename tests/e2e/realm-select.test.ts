/**
 * e2e/realm-select — MANY REALMS UNDER ONE NEXUS, and a verb that names its realm.
 *
 * One operator founds a hearth and seats a charter, so the vessel stands its charter-derived realm. It then ACTS
 * in a cabal realm R (a 64-hex name): it registers a bag there, sealed by the key its worn face presents to the
 * Nexus. The law (`cabal-realm#/many-realms`):
 *
 *   · a nexus verb names its realm (`realm=<id>`), and with none named it routes to the charter-derived realm;
 *   · a write to one realm never appears in another's plane;
 *   · an act stands the vessel in a realm, and a read never does;
 *   · a nexus verb that names a realm reads that realm alone.
 *
 * A RECORD READ NAMES NO REALM (one shore per island, 7e3bb452b: the realm argument burned off the record verbs): `get` reads
 * its container, a recipe with the bag as one layer, and the realm's grant decides reach.
 *
 * THE VECTOR: the bag registered in R lists under `realm-bags realm=R`, and `get … realm=R` refuses as a param the read takes
 * nowhere. CONTROLS: the charter-derived and R listings each hold their own record, while the
 * unscoped listing names both stood realms; a realm the vessel never entered reads empty and stays unentered.
 *
 * One vessel only: a cabal realm's documents cross between two operators once the realm's member consult
 * answers for a peer, which waits on the wire train (`cabal-realm#/many-realms`, OWED).
 */
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, foundStagedHearth, freePort, growStagedQuorum, STAGED_KAHU_FACES, type LarInstance } from "../harness/instance.js";
import { seedUserBag } from "../harness/promote.js";
import { censusOutcomeLinkage, OUTCOME_URI_PREFIX, plainValue, type LarDoc, type StoredTiddlers } from "../../packages/lararium-mesh/src/index.js";
import { STORE_DOOR_FACE_VERBS } from "../../packages/lararium-node/src/store-door-verbs.js";
import { openedStoredApart } from "../../tools/opened-store.mjs";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");

const PATH = "t.witness.realms/minutes";
const URI  = `lar:///${PATH}`;
const LARES_BAG = "lar:///ha.ka.ba/bags/ford";   // a user bag: system canon rests in the Kahu realm, never a relation's
const REALM_R = "c1ab".repeat(16);          // the book club's realm
const REALM_NEVER = "0ddba11".padEnd(64, "0");   // a realm this vessel never enters
const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;
const meme = (): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${PATH}"\n\`\`\`\n\n<<~ ahu slot=\`#/minutes\`>>\n\n! the minutes\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

function missing(): string[] {
  const out: string[] = [];
  if (!existsSync(CLI_BIN))   out.push(`built CLI at ${CLI_BIN}`);
  if (!existsSync(NODE_MAIN)) out.push(`built node vessel at ${NODE_MAIN}`);
  if (process.env["LAR_TARGET"] === "live") out.push("a STAGED target — this witness founds a vessel");
  return out;
}
const gaps = missing();
if (gaps.length > 0) console.error(`realm-select: SKIPPED — missing ${gaps.join("; ")}`);

let A: LarInstance | null = null;
let charterRealm = "";
const dataOf = (r: { json: Record<string, unknown> | null }): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
const bagsOf = (r: { json: Record<string, unknown> | null }): string[] =>
  ((dataOf(r)["bags"] ?? []) as Array<Record<string, unknown>>).map((b) => String(b["bag"]));
/** The bags a listing names, minus the live system canon the Kahu realm (the charter-derived realm) always lists. */
const userBagsOf = (r: { json: Record<string, unknown> | null }): string[] =>
  bagsOf(r).filter((bag) => bag !== "lar:///ha.ka.ba/bags/lares" && bag !== "lar:///ha.ka.ba/bags/lararium");
const entriesOf = (r: { json: Record<string, unknown> | null }): Array<Record<string, unknown>> =>
  (dataOf(r)["bags"] ?? []) as Array<Record<string, unknown>>;

describe.skipIf(gaps.length > 0)("★ many realms under one Nexus — a verb names its realm ★", () => {
  beforeAll(async () => {
    A = await openStaged({ tag: "realms", port: await freePort(), found: async (cli, root) => {
      await foundStagedHearth(cli, root, "club-keeper", STAGED_KAHU_FACES);
    } });
    await growStagedQuorum(A.cli, A.root, ["Kahu Alpha", "Kahu Beta", "Kahu Gamma"]);
    if (!(await awaitRendezvous(A))) throw new Error(`the vessel reached live but bound no rendezvous:\n${A.bootLog().slice(-800)}`);
  }, 400_000);

  afterAll(async () => { if (A) await A.stop(); });

  test("① the vessel stands its charter-derived realm alone, and holds a meme in its own user bag", async () => {
    const list = await A!.cli(["nexus", "realm-bags", "json=true"]);
    expect(list.json?.["ok"], said(list)).toBe(true);
    charterRealm = String(dataOf(list)["realm"] ?? "");
    expect(charterRealm.length).toBeGreaterThan(0);
    expect(dataOf(list)["realms"]).toEqual([charterRealm]);
    // The live system canon rests in the Kahu realm, which IS the charter-derived realm: it lists `lares` and `lararium`
    // beside any user bag. The relation here keeps a user bag.
    expect(bagsOf(list)).toEqual(expect.arrayContaining(["lar:///ha.ka.ba/bags/lares", "lar:///ha.ka.ba/bags/lararium"]));
    const mint = await A!.cli(["lar:///carriage.bag.creates", `bag=${LARES_BAG}`, "yes=true", "json=true"]);
    expect(mint.json?.["ok"], said(mint)).toBe(true);
    const file = join(A!.root, "realms-stage-minutes.mem");
    writeFileSync(file, meme());
    await seedUserBag(A!, file, LARES_BAG);
  }, 120_000);

  test("② CONTROL (before): the realm nobody entered reads empty, and the read enters nothing", async () => {
    const list = await A!.cli(["nexus", "realm-bags", `realm=${REALM_R}`, "json=true"]);
    expect(list.json?.["ok"], said(list)).toBe(true);
    expect(bagsOf(list)).toEqual([]);
    expect(dataOf(list)["realmDoc"]).toBeNull();
    expect(dataOf(list)["realms"]).toEqual([charterRealm]);
  }, 60_000);

  test("★ a bag registered in realm R lists in R and in no other realm ★", async () => {
    const reg = await A!.cli(["nexus", "realm-bag", "ford", "face=0", `realm=${REALM_R}`, "json=true"]);
    console.error(`realm-select MEASURE register in R: ${said(reg).trim().slice(0, 300)}`);
    expect(reg.json?.["ok"], said(reg)).toBe(true);
    expect(dataOf(reg)["realm"]).toBe(REALM_R);
    expect(dataOf(reg)["counts"]).toBe(true);
    const inR = await A!.cli(["nexus", "realm-bags", `realm=${REALM_R}`, "json=true"]);
    expect(bagsOf(inR)).toEqual([LARES_BAG]);
    expect(dataOf(inR)["realm"]).toBe(REALM_R);
    expect((dataOf(inR)["realms"] as string[]).sort()).toEqual([charterRealm, REALM_R].sort());
    // THE RED: the charter-derived realm's plane holds nothing of it.
    const inDefault = await A!.cli(["nexus", "realm-bags", `realm=${charterRealm}`, "json=true"]);
    expect(dataOf(inDefault)["realm"]).toBe(charterRealm);
    expect(userBagsOf(inDefault)).toEqual([]);
    const elsewhere = await A!.cli(["nexus", "realm-bags", `realm=${REALM_NEVER}`, "json=true"]);
    expect(bagsOf(elsewhere)).toEqual([]);
    expect((dataOf(elsewhere)["realms"] as string[])).not.toContain(REALM_NEVER);      // a read never enters
  }, 120_000);

  test("★ a record read names no realm: `get … realm=R` refuses as a param the read takes nowhere ★", async () => {
    const named = await A!.cli(["get", `title=${URI}`, "bag=ford", `realm=${REALM_R}`, "mu=!0", "json=true"]);
    expect(named.code, said(named)).not.toBe(0);
    expect(said(named)).toContain("param-unknown");
  }, 60_000);

  test("③ CONTROL: with no realm named, a verb routes to the charter-derived realm, and each realm keeps its own record", async () => {
    const reg = await A!.cli(["nexus", "realm-bag", "ford", "face=0", "json=true"]);
    expect(reg.json?.["ok"], said(reg)).toBe(true);
    expect(dataOf(reg)["realm"]).toBe(charterRealm);
    expect(userBagsOf(await A!.cli(["nexus", "realm-bags", `realm=${charterRealm}`, "json=true"]))).toEqual([LARES_BAG]);
    expect(bagsOf(await A!.cli(["nexus", "realm-bags", `realm=${REALM_R}`, "json=true"]))).toEqual([LARES_BAG]);
    const unscoped = await A!.cli(["nexus", "realm-bags", "json=true"]);
    const entries = entriesOf(unscoped).filter((entry) => entry["bag"] === LARES_BAG);
    expect(entries.map((entry) => entry["realm"]).sort()).toEqual([charterRealm, REALM_R].sort());
    expect(entries.every((entry) => typeof entry["realm"] === "string")).toBe(true);
    expect(entries.map((entry) => entry["bag"])).toEqual([LARES_BAG, LARES_BAG]);
    // A name that reads as no realm refuses by name.
    const bad = await A!.cli(["nexus", "realm-bag", "ford", "face=0", "realm=not-a-realm", "json=true"]);
    expect(bad.json?.["ok"], said(bad)).toBe(false);
    expect(said(bad)).toContain("realm-unreadable");
  }, 120_000);

  test("★ K20: a face entry's answer rides the socket alone — no daemon outcome pairs the face with its key at the Nexus ★", async () => {
    // The face stands in the cabal realm R and the door prints its key at R's Nexus: a per-Nexus leaf.
    const stood = await A!.cli(["cabal", "face", `realm=${REALM_R}`, "face=0", "json=true"]);
    expect(stood.json?.["ok"], said(stood)).toBe(true);
    const leaf = String(dataOf(stood)["face"] ?? "");
    expect(leaf).toMatch(/^[0-9a-f]{64}$/);
    // The feed rides a session of the face too, and its island verb writes the leaf's slot.
    const fed = await A!.cli(["cabal", "feed", `realm=${REALM_R}`, "face=0", "json=true"]);
    console.error(`realm-select MEASURE feed: ${said(fed).trim().slice(0, 300)}`);
    expect(fed.json?.["ok"], said(fed)).toBe(true);
    // The store rests once the vessel stops. The census reads EVERY document the store rests, the way the vessel opens it
    // (sealed-store; tools/opened-store.mjs, in a child process), so no outcome could hide in a sealed one.
    await A!.stopDaemonOnly();
    const opened = await openedStoredApart(A!.root);
    expect(opened.docs.length, "the store rests documents").toBeGreaterThan(0);
    let ledgerDocs = 0;
    const out: Record<string, unknown> = {};
    for (const { doc } of opened.docs) {
      const entries = Object.entries((doc as LarDoc | undefined)?.tiddlers ?? {}).filter(([t]) => t.startsWith(OUTCOME_URI_PREFIX));
      if (entries.length > 0) ledgerDocs += 1;
      for (const [t, r] of entries) out[t] = r;
    }
    const tiddlers = out as StoredTiddlers;
    console.error(`realm-select MEASURE ledger: ${ledgerDocs} document(s) of the store hold outcomes`);
    const census = censusOutcomeLinkage(tiddlers, { socketOnly: STORE_DOOR_FACE_VERBS, keys: [leaf] });
    const verbs = Object.entries(tiddlers).filter(([t]) => t.startsWith(OUTCOME_URI_PREFIX)).map(([, r]) => String(plainValue(((r as { tiddler?: Record<string, unknown> }).tiddler ?? {})["verb"])));
    console.error(`realm-select MEASURE census: ${census.outcomes} outcomes (${[...new Set(verbs)].join(",")}), linked ${JSON.stringify(census.linked)}`);
    // AN ANSWER NEVER RESTS (answer-home, a442dbaf8: a verb's outcome waits in the vessel's memory and nowhere else), so the
    // stopped store holds no outcome to pair the face with its key: the census reads none, and links none.
    expect(census.outcomes, `the store rests no outcome (verbs: ${[...new Set(verbs)].join(",")})`).toBe(0);
    expect(ledgerDocs).toBe(0);
    expect(census.linked).toEqual([]);
    // KNOWN POSITIVE: the same census over the same record set, with one outcome pairing a requester and the leaf.
    const planted = `${OUTCOME_URI_PREFIX}k20-planted`;
    // Planted as the document keeps a record: `{ tiddler, meta }`, its strings wrapped as Automerge hands them out.
    const wrap = (val: string) => ({ val, [Symbol.for("_am_immutableString")]: true });
    // A session's outcome names its `face`; one beside the leaf, and one of a face entry, each read linked.
    const plantedEntry = `${OUTCOME_URI_PREFIX}k20-planted-tiddler`;
    const withPlant = { ...tiddlers,
      [planted]: { tiddler: { title: wrap(planted), verb: wrap("load"), status: wrap("done"), face: wrap("planted-proof-subject"),
        results: wrap(JSON.stringify({ summary: { ok: true, output: { writer: leaf } } })) }, meta: {} },
      [plantedEntry]: { tiddler: { title: wrap(plantedEntry), verb: wrap("cabal-face"), status: wrap("done") }, meta: {} } } as unknown as StoredTiddlers;
    expect(censusOutcomeLinkage(withPlant, { socketOnly: STORE_DOOR_FACE_VERBS, keys: [leaf] }).linked.map((l) => [l.title, l.why]))
      .toEqual(expect.arrayContaining([[planted, "requester-beside-key"], [plantedEntry, "socket-only-verb"]]));
  }, 240_000);
});
