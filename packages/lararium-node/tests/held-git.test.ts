/**
 * held-git — every body a live record names and no head re-derives rests under a git ref in the holding realm, at its write
 * (lar:///iris.founding.rests-in-git). The replica cache drops whole, the shipped genesis moves on, and each named cid still
 * resolves from git; a peer that fetches `refs/held/*` reads the same bodies.
 *
 *   · the founding record's members hold under `refs/held/founding/<set>`, and survive a moved seed and a dropped cache
 *   · a staged floor holds its whole closure under `refs/held/staging/<manifest>`; the stand lays it back into the cache
 *   · the census ingests a named body it finds in the cache alone, carrying it into git
 *   · a cid no home holds refuses by class and cid; bytes altered at rest never count
 *   · a promoted body holds under `refs/held/promoted/<cid>` at its put
 *   · a peer fetches the held refs and reads every body
 *   · a genesis body a later bake pruned reads from the checkout's own history (lar:///iris.genesis.rests-in-git)
 *   · a founding member or a canon floor body develop's genesis carries (at its tip, the pinned commit, or the commit a floor hold
 *     names) rests in the checkout's git, never copied; a floor copies only the bodies no checkout commit carries
 *   · release follows the pin: a superseded floor's ref leaves by set difference, its shared bodies still read through the
 *     floor that supersedes it; a floor another process staged and has yet to pin survives the collect under its staging
 *     ref, which carries to its floor ref once the pin lands; an older founding set leaves
 *   · a staging hold names each stager by the kernel's witness (pid + start tick, boot, pid namespace): the collect releases an
 *     unpinned hold once the kernel witnesses every stager it names gone (exited, its pid recycled, another boot, or another pid
 *     namespace: a vessel container a raise replaced), and keeps it while one stands; the vessel's boot collect sweeps them
 */
import { afterEach, describe, expect, test } from "vitest";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cutFloor, floorCutMembers, floorIndexEnvelopeCids, type FloorCut } from "@lararium/mesh/floor-manifest";
import { signFloorOffering } from "@lararium/mesh/floor-offering";
import { sha256HexBytesSync, utf8Bytes } from "@lararium/mesh/crypto";
import { casDirForStorage, readVerifiedCasBlobFromFs, shelfOrHeld, writeCasEntriesFs } from "../src/node-cas.js";
import { GENESIS_CAS_PATH, HELD_REFS, foundingKey, genesisGitBodies, genesisGitOf, heldBlobReader, heldCensusRefusal, heldEntries, heldRederives, heldRef, heldRestsIn, heldStagers, holdBodies, holdInGit, holdNamed, holdStagedFloors, holdingRealm, releaseHeld, settleFloorHolds, stagerOf, stagerStands, type HeldHomes } from "../src/held-git.js";
import { nodePromoteCas } from "../src/promoted-store.js";
import { personaGroupDigest } from "../src/persona-group-file.js";

const roots: string[] = [];
afterEach(() => { for (const d of roots.splice(0)) rmSync(d, { recursive: true, force: true }); });
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } }).trim();

/** A scratch vessel: its replica cache, its holding realm (no git yet: the first hold founds it), and a shipped genesis `cas/`. */
function scratchVessel(): { readonly root: string; readonly storage: string; readonly homes: HeldHomes & { readonly genesisCasDir: string } } {
  const root = mkdtempSync(join(tmpdir(), "held-git-")); roots.push(root);
  const storage = join(root, "hearth", "vessel");
  const genesisCasDir = join(root, "genesis", "cas");
  mkdirSync(genesisCasDir, { recursive: true });
  return { root, storage, homes: { realmRoot: holdingRealm(join(root, "realms")), cacheDir: casDirForStorage(storage), genesisCasDir } };
}
const dropReplica = (storage: string): void => { rmSync(join(storage, "replica"), { recursive: true, force: true }); };
const ship = (dir: string, bodies: readonly { cid: string; bytes: Uint8Array }[]): void => { for (const b of bodies) writeFileSync(join(dir, b.cid), b.bytes); };
const listRefs = (realmRoot: string, cls: string): string[] => git(realmRoot, "for-each-ref", "--format=%(refname)", `${HELD_REFS}/${cls}`).split("\n").filter(Boolean);
const body = (s: string) => { const bytes = utf8Bytes(s); return { cid: sha256HexBytesSync(bytes), bytes }; };

const ENGINE = "e".repeat(64);
async function floorParts(texts: readonly string[]) {
  const blobs = texts.map((t, i) => { const bytes = utf8Bytes(t); return { id: `$:/plugins/t/${i}`, sha256: sha256HexBytesSync(bytes), bytes }; });
  const o = await signFloorOffering({ blobs: blobs.map(({ id, sha256 }) => ({ id, sha256 })), seed: new Uint8Array(32).fill(7) });
  return { offering: { cid: o.cid, bytes: o.bytes }, blobs: blobs.map((b) => ({ cid: b.sha256, bytes: b.bytes })) };
}
const cutOne = (plugins: string, text: string): FloorCut => cutFloor({ engine: ENGINE, plugins, bags: {
  ledger: { "lar:///t/ledger": { tiddler: { title: "lar:///t/ledger", text } } },
  lararium: { "lar:///t/lararium": { tiddler: { title: "lar:///t/lararium", text: "unmoved" } } },
} });
const membersOf = (cut: FloorCut) => { const m = floorCutMembers(cut); return [...m.mount, ...m.envelopes]; };

/** A stager in another process: it stages `bodies`, says ready, and stands until `leave` closes its stdin and it exits. */
async function standStager(root: string, homes: HeldHomes, bodies: readonly { cid: string; bytes: Uint8Array }[]): Promise<{ readonly pid: number; leave(): Promise<void> }> {
  const tag = sha256HexBytesSync(utf8Bytes(bodies.map((b) => b.cid).join())).slice(0, 12);
  const stage = join(root, `stage-${tag}.json`), script = join(root, `stage-${tag}.mts`);
  writeFileSync(stage, JSON.stringify(bodies.map((m) => ({ cid: m.cid, bytes: Buffer.from(m.bytes).toString("base64") }))));
  writeFileSync(script, `import { readFileSync } from "node:fs";\nimport { holdStagedFloors } from ${JSON.stringify(join(process.cwd(), "src", "held-git.ts"))};\n` +
    `const bodies = JSON.parse(readFileSync(${JSON.stringify(stage)}, "utf8")).map((b) => ({ cid: b.cid, bytes: new Uint8Array(Buffer.from(b.bytes, "base64")) }));\n` +
    `holdStagedFloors(bodies, ${JSON.stringify(homes)});\nprocess.stdout.write("ready\\n");\nprocess.stdin.resume();\nprocess.stdin.on("end", () => process.exit(0));\n`);
  const child = spawn(process.execPath, ["--import", "tsx", script], { cwd: process.cwd(), stdio: ["pipe", "pipe", "pipe"] });
  let err = "";
  child.stderr.on("data", (d: Buffer) => { err += d.toString("utf8"); });
  const exited = new Promise<number | null>((done) => child.once("exit", (code) => done(code)));
  await new Promise<void>((ready, fail) => {
    child.stdout.on("data", (d: Buffer) => { if (d.toString("utf8").includes("ready")) ready(); });
    void exited.then((code) => fail(new Error(`the stager exited ${code} before it staged: ${err}`)));
  });
  return { pid: child.pid!, leave: async () => { child.stdin.end(); expect(await exited, err).toBe(0); } };
}

describe("the founding record's members rest in git", () => {
  test("the engine and plugins hold under refs/held/founding/<set> and resolve after the seed moves and the cache drops", () => {
    const { storage, homes } = scratchVessel();
    const engine = body("/* the TW5 core the founding record names */"), plugin = body("/* a founding plugin */");
    ship(homes.genesisCasDir, [engine, plugin]);
    const named = [engine.cid, plugin.cid];
    const first = holdNamed("founding", foundingKey(named), named, homes);
    expect(first.missing).toEqual([]);
    expect([...first.ingested].sort()).toEqual([...named].sort());
    expect([...heldEntries(homes.realmRoot, heldRef("founding", foundingKey(named))).keys()].sort()).toEqual([...named].sort());
    // The image ships a newer seed (the old members leave genesis) and the replica drops whole.
    rmSync(homes.genesisCasDir, { recursive: true, force: true });
    dropReplica(storage);
    expect(heldBlobReader(homes.realmRoot)(engine.cid)).toEqual(engine.bytes);
    // A start asks before any census runs: the body comes out of git and rests on the shelf, where an island opens it by cid.
    const laid: string[] = [], read = shelfOrHeld(homes.cacheDir, heldBlobReader(homes.realmRoot), (cid) => laid.push(cid));
    expect([read(plugin.cid), read(plugin.cid)]).toEqual([plugin.bytes, plugin.bytes]);
    expect(readVerifiedCasBlobFromFs(plugin.cid, homes.cacheDir)).toEqual(plugin.bytes);
    expect(laid, "a shelved body reads off the shelf").toEqual([plugin.cid]);
    const again = holdNamed("founding", foundingKey(named), named, homes);
    expect(again.missing).toEqual([]);
    expect(again.ingested).toEqual([]);
    expect(readVerifiedCasBlobFromFs(engine.cid, homes.cacheDir)).toEqual(engine.bytes);
  });

  test("the founding record's index carries its envelopes into the hold", () => {
    const { storage, homes } = scratchVessel();
    const cut = cutOne("f".repeat(64), "the founding floor's ledger bag");
    const index = cut.manifest.records["ledger"]!;
    ship(homes.genesisCasDir, membersOf(cut));
    expect(holdNamed("founding", foundingKey([index]), [index], homes).missing).toEqual([]);
    rmSync(homes.genesisCasDir, { recursive: true, force: true });
    dropReplica(storage);
    expect(holdNamed("founding", foundingKey([index]), [index], homes).missing).toEqual([]);
    const envelopes = floorIndexEnvelopeCids(membersOf(cut).find((m) => m.cid === index)!.bytes, index);
    expect(envelopes.length).toBeGreaterThan(0);
    for (const cid of envelopes) expect(existsSync(join(homes.cacheDir, cid))).toBe(true);
  });
});

describe("a staged floor holds its whole closure under refs/held/staging/<manifest>", () => {
  test("a staged floor survives a dropped cache, and the stand's census lays every member back", async () => {
    const { storage, homes } = scratchVessel();
    const parts = await floorParts(["plugin one", "plugin two"]);
    const cut = cutOne(parts.offering.cid, "accepted floor");
    const readings = holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(cut)], homes);
    expect(readings.map((r) => r.ref)).toEqual([heldRef("staging", cut.manifestCid)]);
    expect(readings[0]!.missing).toEqual([]);
    dropReplica(storage);
    expect(readVerifiedCasBlobFromFs(cut.manifestCid, homes.cacheDir)).toBeNull();
    const census = holdNamed("floor", cut.manifestCid, [cut.manifestCid], homes);
    expect(census.missing).toEqual([]);
    expect(census.ingested).toEqual([]);
    for (const m of [parts.offering, ...parts.blobs, ...membersOf(cut)]) expect(readVerifiedCasBlobFromFs(m.cid, homes.cacheDir)).toEqual(m.bytes);
  });

  test("a second floor over the same plugins links the bodies git already holds, writing none twice", async () => {
    const { homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const prior = cutOne(parts.offering.cid, "the prior the accept keeps for a red revert");
    const current = cutOne(parts.offering.cid, "the floor that mounts now");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(prior)], homes);
    const [reading] = holdStagedFloors(membersOf(current), homes);
    expect(reading!.missing).toEqual([]);
    expect(reading!.ingested).not.toContain(parts.blobs[0]!.cid);
    expect(heldEntries(homes.realmRoot, heldRef("staging", current.manifestCid)).has(parts.blobs[0]!.cid)).toBe(true);
  });
});

describe("the census ingests what the cache alone holds, and refuses what nothing holds", () => {
  test("a named body in the replica cache under no ref writes into git once, then survives the cache's drop", () => {
    const { storage, homes } = scratchVessel();
    const engine = body("/* a core only the live cache still carries */");
    writeCasEntriesFs([engine], homes.cacheDir);
    const first = holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes);
    expect(first.ingested).toEqual([engine.cid]);
    expect(holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes).ingested).toEqual([]);
    dropReplica(storage);
    expect(heldBlobReader(homes.realmRoot)(engine.cid)).toEqual(engine.bytes);
  });

  test("a named cid no home holds refuses by class and cid; bytes altered at rest never count", async () => {
    const { homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const cut = cutOne(parts.offering.cid, "a floor whose plugin body went missing");
    const lost = body("a founding engine nobody kept").cid;
    mkdirSync(homes.cacheDir, { recursive: true });
    writeFileSync(join(homes.cacheDir, lost), utf8Bytes("bytes altered at rest"));
    writeCasEntriesFs([parts.offering, ...membersOf(cut)], homes.cacheDir);
    const readings = [holdNamed("founding", foundingKey([lost]), [lost], homes), holdNamed("floor", cut.manifestCid, [cut.manifestCid], homes)];
    expect(readings.flatMap((r) => r.missing)).toEqual([{ class: "founding", cid: lost }, { class: "floor", cid: parts.blobs[0]!.cid }]);
    const refusal = heldCensusRefusal(readings, homes);
    expect(refusal).toContain(`founding ${lost}`);
    expect(refusal).toContain(`floor ${parts.blobs[0]!.cid}`);
    expect(heldCensusRefusal([holdNamed("floor", "0".repeat(64), [], homes)], homes)).toBeNull();
  });
});

describe("every class rests in git at its write", () => {
  test("a promoted body holds under refs/held/promoted/<group>/<cid> at its put", () => {
    const { storage, homes } = scratchVessel();
    const promoted = body("/* promoted plugin code */");
    nodePromoteCas(homes, "vessel-key", "group-a").put(promoted.cid, promoted.bytes);
    dropReplica(storage);
    expect(heldEntries(homes.realmRoot, heldRef("promoted", `${personaGroupDigest("group-a")}/${promoted.cid}`)).has(promoted.cid)).toBe(true);
    expect(heldBlobReader(homes.realmRoot)(promoted.cid)).toEqual(promoted.bytes);
  });

  test("RED: a promotion its ledger no longer names releases at the ledger's turn; CONTROL: the live one and another face's stand", () => {
    const { homes } = scratchVessel();
    const kept = body("/* kept */"), superseded = body("/* superseded */"), theirs = body("/* another face's */");
    const a = nodePromoteCas(homes, "vessel-key", "group-a"), b = nodePromoteCas(homes, "vessel-key", "group-b");
    a.put(kept.cid, kept.bytes); a.put(superseded.cid, superseded.bytes); b.put(theirs.cid, theirs.bytes);
    // An older era's flat ref names no ledger at all: the first turn lets it go, and the next boot re-holds from the ledger's own bytes.
    holdBodies("promoted", theirs.cid, [theirs], homes);
    a.release([kept.cid]);
    const ga = personaGroupDigest("group-a"), gb = personaGroupDigest("group-b");
    expect(listRefs(homes.realmRoot, "promoted").sort()).toEqual([heldRef("promoted", `${ga}/${kept.cid}`), heldRef("promoted", `${gb}/${theirs.cid}`)].sort());
    b.release([]);
    expect(listRefs(homes.realmRoot, "promoted")).toEqual([heldRef("promoted", `${ga}/${kept.cid}`)]);
  });

  test("a peer that fetches refs/held/* reads every held body: git carries the bytes across the mesh", () => {
    const { root, homes } = scratchVessel();
    const engine = body("/* a body the mesh replicates */");
    ship(homes.genesisCasDir, [engine]);
    holdNamed("founding", foundingKey([engine.cid]), [engine.cid], homes);
    const peer = join(root, "peer", "realms", "library");
    mkdirSync(peer, { recursive: true });
    git(peer, "init", "-q");
    git(peer, "fetch", "-q", homes.realmRoot, `+${HELD_REFS}/*:${HELD_REFS}/*`);
    expect(heldBlobReader(peer)(engine.cid)).toEqual(engine.bytes);
  });
});

/** A scratch checkout whose git tracks `genesis/cas`: one commit carries `bodies`, the next bake prunes them. */
function prunedCheckout(bodies: readonly { cid: string; bytes: Uint8Array }[]): string {
  const checkout = mkdtempSync(join(tmpdir(), "genesis-git-")); roots.push(checkout);
  git(checkout, "init", "-q");
  const cas = join(checkout, GENESIS_CAS_PATH);
  mkdirSync(cas, { recursive: true });
  ship(cas, bodies);
  git(checkout, "add", "-A");
  git(checkout, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "bake one");
  for (const b of bodies) rmSync(join(cas, b.cid));
  writeFileSync(join(cas, ".keep"), "");
  git(checkout, "add", "-A");
  git(checkout, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "bake two prunes");
  return checkout;
}

describe("a pruned genesis body reads from the checkout's own history", () => {
  test("the census resolves a founding engine the tree no longer ships, and refuses it without the checkout", () => {
    const engine = body("/* a superseded TW5 core the founding record still names */");
    const checkout = prunedCheckout([engine]);
    expect(genesisGitOf(join(checkout, "genesis"))).toBe(checkout);
    expect(genesisGitOf(join(checkout, "elsewhere"))).toBeNull();
    expect(genesisGitBodies(checkout).has(engine.cid)).toBe(true);
    const named = [engine.cid];
    const without = scratchVessel();
    expect(holdNamed("founding", foundingKey(named), named, without.homes).missing).toEqual([{ class: "founding", cid: engine.cid }]);
    const { storage, homes } = scratchVessel();
    const reading = holdNamed("founding", foundingKey(named), named, { ...homes, genesisGit: checkout });
    expect(reading.missing).toEqual([]);
    expect(reading.ingested).toEqual([engine.cid]);
    dropReplica(storage);
    expect(heldBlobReader(homes.realmRoot)(engine.cid)).toEqual(engine.bytes);
  });

  test("a body only a merge brought in, and a later bake pruned, still reads", () => {
    const checkout = prunedCheckout([body("the first bake's member")]);
    const merged = body("/* a plugin only the merge's own bake carried */");
    const c = (...args: string[]) => git(checkout, "-c", "user.name=t", "-c", "user.email=t@t", ...args);
    const trunk = git(checkout, "rev-parse", "--abbrev-ref", "HEAD");
    c("checkout", "-qb", "side");
    writeFileSync(join(checkout, "side.txt"), "side");
    c("add", "-A"); c("commit", "-qm", "side");
    c("checkout", "-q", trunk);
    c("merge", "-q", "--no-commit", "side");
    ship(join(checkout, GENESIS_CAS_PATH), [merged]);
    c("add", "-A"); c("commit", "-qm", "merge re-bakes");
    rmSync(join(checkout, GENESIS_CAS_PATH, merged.cid));
    c("add", "-A"); c("commit", "-qm", "the next bake prunes it");
    expect(genesisGitBodies(checkout).has(merged.cid)).toBe(true);
    const { homes } = scratchVessel();
    expect(holdNamed("founding", foundingKey([merged.cid]), [merged.cid], { ...homes, genesisGit: checkout }).missing).toEqual([]);
  });

  test("a history blob that fails its cid never counts", () => {
    const honest = body("an honest body");
    const checkout = prunedCheckout([honest]);
    const forged = "f".repeat(64);
    // A path that claims a cid its bytes never hash to.
    writeFileSync(join(checkout, GENESIS_CAS_PATH, forged), "not the bytes that name");
    git(checkout, "add", "-A");
    git(checkout, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "a forged member");
    const { homes } = scratchVessel();
    expect(holdNamed("founding", foundingKey([forged]), [forged], { ...homes, genesisGit: checkout }).missing).toEqual([{ class: "founding", cid: forged }]);
  });
});

describe("the CAS shed reads the census's own homes as what re-derives", () => {
  test("a body only the checkout's genesis history carries re-derives; one no home carries never does", () => {
    const pruned = body("/* a core a later bake pruned from the tree */");
    const checkout = prunedCheckout([pruned]);
    const { homes } = scratchVessel();
    const shipped = body("/* a member the shipped genesis dir holds */"), held = body("a body a held ref carries"), stray = body("a body no home carries");
    ship(homes.genesisCasDir, [shipped]);
    holdBodies("promoted", held.cid, [held], homes);
    const rederives = heldRederives({ ...homes, genesisGit: checkout });
    expect(rederives(pruned.cid)).toBe(true);
    expect(rederives(shipped.cid)).toBe(true);
    expect(rederives(held.cid)).toBe(true);
    expect(rederives(stray.cid)).toBe(false);
    // Without the checkout, the history body rests nowhere the census reads.
    expect(heldRederives(homes)(pruned.cid)).toBe(false);
  });
});

describe("what develop's genesis carries rests in the checkout's git: a founding member and a canon floor body alike", () => {
  const c = (cwd: string, ...args: string[]) => git(cwd, "-c", "user.name=t", "-c", "user.email=t@t", ...args);
  /** A checkout whose `develop` commits `bodies` under genesis/cas; the founding pin names that commit. */
  function developCheckout(bodies: readonly { cid: string; bytes: Uint8Array }[]): { readonly checkout: string; readonly pin: string } {
    const checkout = mkdtempSync(join(tmpdir(), "genesis-durable-")); roots.push(checkout);
    c(checkout, "init", "-q", "-b", "develop");
    const cas = join(checkout, GENESIS_CAS_PATH);
    mkdirSync(cas, { recursive: true });
    ship(cas, bodies);
    c(checkout, "add", "-A"); c(checkout, "commit", "-qm", "bake");
    return { checkout, pin: git(checkout, "rev-parse", "HEAD") };
  }

  test("the founding census lays every member into the cache and writes no held copy", () => {
    const engine = body("/* the founding core develop carries */"), plugin = body("/* a founding skin */");
    const { checkout, pin } = developCheckout([engine, plugin]);
    // The bake moves on: develop's tip no longer ships the founding pair, the pinned commit still does.
    for (const b of [engine, plugin]) rmSync(join(checkout, GENESIS_CAS_PATH, b.cid));
    writeFileSync(join(checkout, GENESIS_CAS_PATH, ".keep"), "");
    c(checkout, "add", "-A"); c(checkout, "commit", "-qm", "the next bake prunes");
    const { storage, homes } = scratchVessel();
    const named = [engine.cid, plugin.cid];
    const reading = holdNamed("founding", foundingKey(named), named, { ...homes, genesisGit: checkout, genesisPin: pin });
    expect(reading.missing).toEqual([]);
    expect(reading.ingested).toEqual([]);
    expect([...reading.rested].sort()).toEqual([...named].sort());
    expect(heldEntries(homes.realmRoot, heldRef("founding", foundingKey(named))).size).toBe(0);
    expect(readVerifiedCasBlobFromFs(engine.cid, homes.cacheDir)).toEqual(engine.bytes);
    // The cache drops whole; the next census lays it back from the checkout, still holding no copy.
    dropReplica(storage);
    const again = holdNamed("founding", foundingKey(named), named, { ...homes, genesisGit: checkout, genesisPin: pin });
    expect(again.ingested).toEqual([]);
    expect([...again.laid].sort()).toEqual([...named].sort());
  });

  test("a pin no durable ref reaches copies as before: a bench commit a burn may delete never stands for develop", () => {
    const engine = body("/* a core only a bench carries */");
    const { checkout } = developCheckout([body("develop's own member")]);
    c(checkout, "checkout", "-qb", "bench/x");
    ship(join(checkout, GENESIS_CAS_PATH), [engine]);
    c(checkout, "add", "-A"); c(checkout, "commit", "-qm", "a bench bake");
    const bench = git(checkout, "rev-parse", "HEAD");
    const { homes } = scratchVessel();
    const reading = holdNamed("founding", foundingKey([engine.cid]), [engine.cid], { ...homes, genesisGit: checkout, genesisPin: bench });
    expect(reading.rested).toEqual([]);
    expect(reading.ingested).toEqual([engine.cid]);
  });

  /** Each blob oid the checkout's `genesis/cas` carries at `rev`. */
  const checkoutOids = (checkout: string, rev = "HEAD"): string[] =>
    git(checkout, "ls-tree", rev, `${GENESIS_CAS_PATH}/`).split("\n").filter(Boolean).map((l) => l.split(/\s+/)[2]!);
  /** Whether the realm's git holds an object under `oid` (loose or packed). */
  const realmHolds = (realmRoot: string, oid: string): boolean => {
    try { execFileSync("git", ["cat-file", "-e", oid], { cwd: realmRoot, stdio: "ignore" }); return true; } catch { return false; }
  };

  test("a canon floor rests in the checkout's git: the realm gains no blob the checkout holds, and every body reads back hash-checked", async () => {
    const parts = await floorParts(["plugin one"]);
    const genesisCut = cutOne(parts.offering.cid, "the genesis floor's ledger record");
    const all = [parts.offering, ...parts.blobs, ...membersOf(genesisCut)];
    const { checkout } = developCheckout(all);
    const commit = git(checkout, "rev-parse", "HEAD");
    const { storage, homes } = scratchVessel();
    const withCheckout = { ...homes, genesisGit: checkout };
    const readings = holdStagedFloors(membersOf(genesisCut), withCheckout);
    expect(readings.flatMap((r) => r.missing)).toEqual([]);
    expect(readings.flatMap((r) => r.ingested)).toEqual([]);
    expect(new Set(readings.flatMap((r) => r.rested))).toEqual(new Set(all.map((b) => b.cid)));
    // THE HOLD NAMES THE CHECKOUT COMMIT its bodies rest at, and copies none of them.
    const staging = heldRef("staging", genesisCut.manifestCid);
    expect(heldEntries(homes.realmRoot, staging).size).toBe(0);
    expect(heldRestsIn(homes.realmRoot, staging)).toEqual([commit]);
    for (const oid of checkoutOids(checkout)) expect(realmHolds(homes.realmRoot, oid)).toBe(false);
    // The collect carries it to its floor ref; the cache drops whole; every body reads back from the checkout, byte-exact.
    expect(settleFloorHolds(homes.realmRoot, [genesisCut.manifestCid]).carried).toEqual([genesisCut.manifestCid]);
    expect(heldRestsIn(homes.realmRoot, heldRef("floor", genesisCut.manifestCid))).toEqual([commit]);
    dropReplica(storage);
    const read = heldBlobReader(homes.realmRoot, checkout);
    for (const b of all) expect(read(b.cid)).toEqual(b.bytes);
    // Without the checkout the realm alone holds none of them: the bytes have ONE home.
    for (const b of all) expect(heldBlobReader(homes.realmRoot)(b.cid)).toBeNull();
    const census = holdNamed("floor", genesisCut.manifestCid, [genesisCut.manifestCid], withCheckout);
    expect(census.missing).toEqual([]);
    expect(census.ingested).toEqual([]);
    expect(heldCensusRefusal([census], withCheckout)).toBeNull();
    for (const oid of checkoutOids(checkout)) expect(realmHolds(homes.realmRoot, oid)).toBe(false);
  });

  test("the named commit keeps a floor whole after develop's next bake prunes its bodies", async () => {
    const parts = await floorParts(["plugin one"]);
    const cut = cutOne(parts.offering.cid, "a floor a later bake prunes");
    const all = [parts.offering, ...parts.blobs, ...membersOf(cut)];
    const { checkout } = developCheckout(all);
    const { storage, homes } = scratchVessel();
    holdStagedFloors(membersOf(cut), { ...homes, genesisGit: checkout });
    settleFloorHolds(homes.realmRoot, [cut.manifestCid]);
    for (const b of all) rmSync(join(checkout, GENESIS_CAS_PATH, b.cid));
    writeFileSync(join(checkout, GENESIS_CAS_PATH, ".keep"), "");
    c(checkout, "add", "-A"); c(checkout, "commit", "-qm", "the next bake prunes");
    dropReplica(storage);
    const census = holdNamed("floor", cut.manifestCid, [cut.manifestCid], { ...homes, genesisGit: checkout });
    expect(census.missing).toEqual([]);
    expect(census.ingested).toEqual([]);
    expect(heldEntries(homes.realmRoot, heldRef("floor", cut.manifestCid)).size).toBe(0);
    dropReplica(storage);
    for (const b of all) expect(heldBlobReader(homes.realmRoot, checkout)(b.cid)).toEqual(b.bytes);
  });

  test("a floor copies into the realm only the bodies no checkout commit carries", async () => {
    const parts = await floorParts(["plugin one"]);
    const baked = cutOne(parts.offering.cid, "the record develop baked");
    const { checkout } = developCheckout([parts.offering, ...parts.blobs, ...membersOf(baked)]);
    // The canon moves past the bake: this cut's ledger index and envelope, and its manifest, rest in no checkout commit.
    const moved = cutOne(parts.offering.cid, "the record the bake has yet to carry");
    const known = new Set(git(checkout, "ls-tree", "--name-only", "HEAD", `${GENESIS_CAS_PATH}/`).split("\n").map((p) => p.slice(GENESIS_CAS_PATH.length + 1)));
    const fresh = membersOf(moved).filter((m) => !known.has(m.cid)).map((m) => m.cid).sort();
    expect(fresh.length).toBeGreaterThan(0);
    const { storage, homes } = scratchVessel();
    const [reading] = holdStagedFloors(membersOf(moved), { ...homes, genesisGit: checkout });
    expect(reading!.missing).toEqual([]);
    expect([...reading!.ingested].sort()).toEqual(fresh);
    expect([...heldEntries(homes.realmRoot, heldRef("staging", moved.manifestCid)).keys()].sort()).toEqual(fresh);
    for (const oid of checkoutOids(checkout)) expect(realmHolds(homes.realmRoot, oid)).toBe(false);
    dropReplica(storage);
    for (const m of [parts.offering, ...parts.blobs, ...membersOf(moved)]) expect(heldBlobReader(homes.realmRoot, checkout)(m.cid)).toEqual(m.bytes);
  });

  test("an image founding (no checkout git) holds a floor's whole closure, as before", async () => {
    const parts = await floorParts(["plugin one"]);
    const cut = cutOne(parts.offering.cid, "an image's floor");
    const { homes } = scratchVessel();
    ship(homes.genesisCasDir, [parts.offering, ...parts.blobs]);
    const [reading] = holdStagedFloors(membersOf(cut), homes);
    expect(reading!.missing).toEqual([]);
    expect(reading!.rested).toEqual([]);
    const held = heldEntries(homes.realmRoot, heldRef("staging", cut.manifestCid));
    for (const cid of [parts.offering.cid, ...parts.blobs.map((b) => b.cid), ...membersOf(cut).map((m) => m.cid)]) expect(held.has(cid)).toBe(true);
    expect(heldRestsIn(homes.realmRoot, heldRef("staging", cut.manifestCid))).toEqual([]);
  });
});

describe("release follows the pin: a ref leaves once no live record names it, read as a set difference", () => {
  test("two floors cut: the first's ref leaves, its shared bodies read through the second, and the census reads clean", async () => {
    const { storage, homes } = scratchVessel();
    const parts = await floorParts(["plugin one", "plugin two"]);
    const first = cutOne(parts.offering.cid, "the first floor's ledger record");
    const second = cutOne(parts.offering.cid, "the second floor's ledger record");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(first)], homes);
    holdStagedFloors(membersOf(second), homes);
    // Both pins landed in turn: each collect carries the floor its live set names out of staging, then releases the rest.
    expect(settleFloorHolds(homes.realmRoot, [first.manifestCid])).toEqual({ carried: [first.manifestCid], released: [], abandoned: [] });
    expect(settleFloorHolds(homes.realmRoot, [second.manifestCid])).toEqual({ carried: [second.manifestCid], released: [first.manifestCid], abandoned: [] });
    expect(listRefs(homes.realmRoot, "floor")).toEqual([heldRef("floor", second.manifestCid)]);
    expect(listRefs(homes.realmRoot, "staging")).toEqual([]);
    dropReplica(storage);
    const held = heldBlobReader(homes.realmRoot);
    const secondCids = new Set(membersOf(second).map((m) => m.cid));
    for (const m of [parts.offering, ...parts.blobs, ...membersOf(second)]) expect(held(m.cid)).toEqual(m.bytes);
    for (const m of membersOf(first).filter((m) => !secondCids.has(m.cid))) expect(held(m.cid)).toBeNull();
    const census = holdNamed("floor", second.manifestCid, [second.manifestCid], homes);
    expect(census.missing).toEqual([]);
    expect(census.ingested).toEqual([]);
    expect(releaseHeld(homes.realmRoot, "floor", [second.manifestCid])).toEqual([]);
  });

  test("a staged floor rests under its staging ref through every collect that omits it; the collect that names it carries it", async () => {
    const { homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const a = cutOne(parts.offering.cid, "floor a"), b = cutOne(parts.offering.cid, "floor b");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(a)], homes);
    expect(settleFloorHolds(homes.realmRoot, [])).toEqual({ carried: [], released: [], abandoned: [] });
    expect(settleFloorHolds(homes.realmRoot, [a.manifestCid])).toEqual({ carried: [a.manifestCid], released: [], abandoned: [] });
    holdStagedFloors(membersOf(b), homes);
    expect(settleFloorHolds(homes.realmRoot, [a.manifestCid])).toEqual({ carried: [], released: [], abandoned: [] });
    expect(listRefs(homes.realmRoot, "staging")).toEqual([heldRef("staging", b.manifestCid)]);
    expect(settleFloorHolds(homes.realmRoot, [b.manifestCid])).toEqual({ carried: [b.manifestCid], released: [a.manifestCid], abandoned: [] });
    expect(listRefs(homes.realmRoot, "floor")).toEqual([heldRef("floor", b.manifestCid)]);
  });

  test("an older founding set's ref leaves once the founding record names a new one; other classes stand untouched", () => {
    const { homes } = scratchVessel();
    const older = body("/* the older founding's engine */"), newer = body("/* the newer founding's engine */"), promoted = body("/* promoted */");
    writeCasEntriesFs([older, newer], homes.cacheDir);
    holdNamed("founding", foundingKey([older.cid]), [older.cid], homes);
    holdNamed("founding", foundingKey([newer.cid]), [newer.cid], homes);
    holdBodies("promoted", promoted.cid, [promoted], homes);
    expect(releaseHeld(homes.realmRoot, "founding", [foundingKey([newer.cid])])).toEqual([foundingKey([older.cid])]);
    expect(listRefs(homes.realmRoot, "founding")).toEqual([heldRef("founding", foundingKey([newer.cid]))]);
    expect(heldEntries(homes.realmRoot, heldRef("promoted", promoted.cid)).has(promoted.cid)).toBe(true);
  });

  test("two processes: a floor a standing stager staged survives the collect, carries once its pin lands, and names its stager", async () => {
    const { root, homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const live = cutOne(parts.offering.cid, "the floor the mounts name"), staged = cutOne(parts.offering.cid, "the floor another process stages");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(live)], homes);
    // THE OTHER PROCESS: a stager (`lares floor`, `nexus release`) holds its floor's closure and has written no pin yet.
    const stager = await standStager(root, homes, membersOf(staged));
    expect(heldStagers(homes.realmRoot, heldRef("staging", staged.manifestCid))).toEqual([stagerOf(stager.pid)]);
    // THIS PROCESS collects over the live set it reads: the staged floor's pin has yet to land, so the live set omits it.
    holdNamed("floor", live.manifestCid, [live.manifestCid], homes);
    expect(settleFloorHolds(homes.realmRoot, [live.manifestCid]).abandoned).toEqual([]);
    const held = heldBlobReader(homes.realmRoot);
    for (const m of membersOf(staged)) expect(held(m.cid)).toEqual(m.bytes);
    // The pin lands, then the stager leaves; the next collect carries the staged floor under `refs/held/floor/<manifest>`.
    await stager.leave();
    holdNamed("floor", staged.manifestCid, [staged.manifestCid], homes);
    expect(settleFloorHolds(homes.realmRoot, [staged.manifestCid])).toEqual({ carried: [staged.manifestCid], released: [live.manifestCid], abandoned: [] });
    expect(listRefs(homes.realmRoot, "floor")).toEqual([heldRef("floor", staged.manifestCid)]);
    expect(listRefs(homes.realmRoot, "staging")).toEqual([]);
    for (const m of membersOf(staged)) expect(held(m.cid)).toEqual(m.bytes);
  });

  test("a stager that dies before its pin lands leaves a hold the next collect releases; the live floor stands", async () => {
    const { root, homes } = scratchVessel();
    const parts = await floorParts(["plugin one"]);
    const live = cutOne(parts.offering.cid, "the floor the mounts name"), orphan = cutOne(parts.offering.cid, "the floor whose stager dies");
    holdStagedFloors([parts.offering, ...parts.blobs, ...membersOf(live)], homes);
    const stager = await standStager(root, homes, membersOf(orphan));
    await stager.leave();
    const named = heldStagers(homes.realmRoot, heldRef("staging", orphan.manifestCid));
    expect(named).toHaveLength(1);
    expect(stagerStands(named[0]!)).toBe(false);
    expect(settleFloorHolds(homes.realmRoot, [live.manifestCid])).toEqual({ carried: [live.manifestCid], released: [], abandoned: [orphan.manifestCid] });
    expect(listRefs(homes.realmRoot, "staging")).toEqual([]);
    const held = heldBlobReader(homes.realmRoot);
    const liveCids = new Set([parts.offering, ...parts.blobs, ...membersOf(live)].map((m) => m.cid));
    for (const m of [parts.offering, ...parts.blobs, ...membersOf(live)]) expect(held(m.cid)).toEqual(m.bytes);
    for (const m of membersOf(orphan).filter((m) => !liveCids.has(m.cid))) expect(held(m.cid)).toBeNull();
  });

  test("the kernel decides who stands: a recycled pid, a past boot or a foreign pid namespace reads gone; an unread record stands", () => {
    const { homes } = scratchVessel();
    const self = stagerOf()!;
    expect(self).toMatch(/^pid \d+ start \d+ boot \S+ ns \S+$/);
    expect(stagerStands(self)).toBe(true);
    const field = (k: string) => new RegExp(`${k} (\\S+)`).exec(self)![1]!;
    const recycled = self.replace(/ start \d+/, ` start ${Number(field("start")) + 1}`);
    const pastBoot = self.replace(/ boot \S+/, " boot an-earlier-boot");
    const foreignNs = self.replace(/ start \d+/, ` start ${Number(field("start")) + 1}`).replace(/ ns \S+/, " ns 1");
    expect(stagerStands(recycled)).toBe(false);
    expect(stagerStands(pastBoot)).toBe(false);
    expect(stagerStands(foreignNs)).toBe(false);
    expect(stagerStands("words no kernel wrote")).toBe(true);
    // A hold naming a recycled pid releases; a hold that also names this process stands; a pinned one carries.
    const gone = body("staged by a pid the kernel recycled"), shared = body("staged twice"), pinned = body("staged then pinned");
    holdInGit(homes.realmRoot, heldRef("staging", gone.cid), [gone], new Map(), [recycled]);
    holdInGit(homes.realmRoot, heldRef("staging", shared.cid), [shared], new Map(), [recycled]);
    holdInGit(homes.realmRoot, heldRef("staging", shared.cid), [shared], new Map(), [self]);
    holdInGit(homes.realmRoot, heldRef("staging", pinned.cid), [pinned], new Map(), [pastBoot]);
    expect(heldStagers(homes.realmRoot, heldRef("staging", shared.cid))).toEqual([recycled, self].sort());
    expect(settleFloorHolds(homes.realmRoot, () => [pinned.cid])).toEqual({ carried: [pinned.cid], released: [], abandoned: [gone.cid] });
    expect(listRefs(homes.realmRoot, "staging")).toEqual([heldRef("staging", shared.cid)]);
  });

  test("a raise leaves a vessel container's holds behind: the next vessel's boot collect sweeps every one no pin names", () => {
    // The live house: each raise stages two floors as pid 7 of its own container (the boot cut over the genesis code, then the
    // re-cut that carries the local floor's code). Two raises on, the first container's pid namespace stands nowhere this vessel
    // reads; under one boot the same pid 7 names another process there, so only its namespace tells the two apart.
    const { homes } = scratchVessel();
    const self = stagerOf()!;
    const field = (k: string) => new RegExp(`${k} (\\S+)`).exec(self)![1]!;
    const deadContainer = `pid 7 start 42498107 boot ${field("boot")} ns 4026532302`;
    expect(field("ns")).not.toBe("4026532302");
    expect(stagerStands(deadContainer)).toBe(false);
    const bootCut = body("the dead raise's boot cut"), carried = body("the dead raise's carried cut"), pinned = body("the dead raise's floor a pin names");
    const liveBoot = body("this raise's boot cut"), liveCarried = body("this raise's carried cut");
    for (const b of [bootCut, carried, pinned]) holdInGit(homes.realmRoot, heldRef("staging", b.cid), [b], new Map(), [deadContainer]);
    for (const b of [liveBoot, liveCarried]) holdInGit(homes.realmRoot, heldRef("staging", b.cid), [b], new Map(), [self]);
    expect(settleFloorHolds(homes.realmRoot, [pinned.cid, liveCarried.cid])).toEqual({ carried: [pinned.cid, liveCarried.cid].sort(), released: [], abandoned: [bootCut.cid, carried.cid].sort() });
    expect(listRefs(homes.realmRoot, "staging")).toEqual([heldRef("staging", liveBoot.cid)]);
  });

  test("a staging hold no stager names (no kernel witness read) stands through every collect", () => {
    const { homes } = scratchVessel();
    const unnamed = body("staged where no /proc answers");
    holdInGit(homes.realmRoot, heldRef("staging", unnamed.cid), [unnamed]);
    expect(heldStagers(homes.realmRoot, heldRef("staging", unnamed.cid))).toEqual([]);
    expect(settleFloorHolds(homes.realmRoot, []).abandoned).toEqual([]);
    expect(listRefs(homes.realmRoot, "staging")).toEqual([heldRef("staging", unnamed.cid)]);
  });

  test("a realm with no git releases nothing", () => {
    const { homes } = scratchVessel();
    expect(releaseHeld(homes.realmRoot, "floor", [])).toEqual([]);
  });
});
