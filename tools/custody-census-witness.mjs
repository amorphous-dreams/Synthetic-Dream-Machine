// custody-census-witness — the body of `tools/custody-census-witness.sh`: found a vessel on a marked scratch root
// with the BUILT tree, stand it, unlock it, and hold `lares vault status` to the carrier table.
//
// THE LAW IT HOLDS (lar:///ha.ka.ba/lararium/mesh/custody#/the-table). Every private file a vessel keeps at rest
// answers to one record of the carrier table. `vault status` derives its whole reading from that table, so this
// witness reads the command's own answer and refuses a vessel that holds:
//   · a hot or cold record that reads anything but sealed (a fault);
//   · a record outside the vessel key that names no law for resting bare;
//   · a private file no record names: an owner-only file, a file under the vessel key's seal, a writer's sidecar.
//
// EVERY ZERO HERE CARRIES A KNOWN POSITIVE. The clean reading runs first as the CONTROL; then the witness plants
// each kind of stray, reads it named, removes it, and reads clean again. A reading that names nothing only counts
// beside a reading, from the same instrument, that named something.
//
// THE ROTATION RIDES THE SAME TABLE. With a sealed file no record names standing in the storage home, an unbind that
// rotates refuses by name and leaves both slots bound; with the stray gone the same act completes, the removed
// route opens nothing, and the vessel stands again and unlocks under the route that stayed.
//
// Usage: node tools/custody-census-witness.mjs      (exit 0 = every step held; 1 = a step failed, named on stdout)
import { spawn, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { custodyBreaches, custodyReading } from "./custody-census.mjs";
import { bindTestCustody, routesOfTestCustody, unbindTestCustody } from "./unbind-test-custody.mjs";
import { unlockTestCustody } from "./unlock-test-custody.mjs";
import { daemonStood } from "./daemon-stood.mjs";
import "./test-ward-env.mjs";   // the CLI processes this witness spawns take the harness's explicit routes

const repo = fileURLToPath(new URL("../", import.meta.url));
const cli = join(repo, "packages/lares-cli/dist/src/bin/lares.js");
const nodeMain = join(repo, "packages/lararium-node/dist/src/main.js");

let failed = 0;
const step = (name, ok, detail = "") => {
  console.log(`  ${ok ? "ok  " : "FAIL"} ${name}${ok || !detail ? "" : `\n         ${detail}`}`);
  if (!ok) failed++;
};

const freePort = () => new Promise((resolve) => {
  const s = createServer();
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

function lares(root, args) {
  return spawnSync(process.execPath, [cli, ...args], { cwd: repo, encoding: "utf8", env: { ...process.env, LAR_ROOT: root } });
}

/**
 * Resolve once the daemon's log reads stood; reject once the daemon leaves (or never starts) before it does. Each chunk the
 * daemon writes and its exit are the only events read: no clock looks.
 */
export function daemonReads(child, read, stood) {
  return new Promise((resolve, reject) => {
    const off = () => { child.stdout?.off("data", look); child.stderr?.off("data", look); child.off("exit", left); child.off("error", threw); };
    const look = () => { if (stood(read())) { off(); resolve(); } };
    const left = (code) => { off(); if (stood(read())) resolve(); else reject(new Error(`daemon exited ${code} before live:\n${read().slice(-3000)}`)); };
    const threw = (err) => { off(); reject(new Error(`daemon never started: ${err.message}`)); };
    child.stdout?.on("data", look); child.stderr?.on("data", look);
    child.once("exit", left); child.once("error", threw);
    if (child.exitCode !== null) left(child.exitCode); else look();
  });
}

/** Stand the built daemon on `root`; resolves once it reads live. */
async function stand(root) {
  const port = await freePort();
  const env = { ...process.env, LAR_ROOT: root, LAR_PORT: String(port), LAR_SAME_ORIGIN: "true" };
  const child = spawn(process.execPath, [nodeMain, "--root", root, "--port", String(port)], { cwd: join(repo, "packages/lararium-node"), env });
  let log = "";
  child.stdout.on("data", (d) => { log += String(d); });
  child.stderr.on("data", (d) => { log += String(d); });
  await daemonReads(child, () => log, (text) => daemonStood(text));
  const stop = () => new Promise((resolve) => {
    if (child.exitCode !== null) return resolve();
    child.once("exit", () => resolve());
    child.kill("SIGTERM");
  });
  return { stop, env: { LAR_PORT: String(port), LAR_SAME_ORIGIN: "true" } };
}

const census = custodyReading;
const breaches = custodyBreaches;

async function main() {
  const root = mkdtempSync(join(tmpdir(), "lares-custody-census-"));
  let vessel = null;
  try {
    // The marker alone: the founding seals its own custody at birth through the harness route (a host founding over a sealed
    // tree refuses FoundingResumeRefused, by ruling).
    for (const script of ["test-scratch-marker.mjs"]) {
      const r = spawnSync(process.execPath, [join(repo, "tools", script), root], { encoding: "utf8", env: { ...process.env, LAR_ROOT: root } });
      if (r.status !== 0) throw new Error(`${script}: ${r.stderr}`);
    }
    cpSync(join(repo, "genesis"), join(root, "genesis"), { recursive: true });
    for (const args of [["found", "hearth=true", "name=the census keeper", `root=${root}`, "skip-build=true"]]) {
      const r = lares(root, args);
      if (r.status !== 0) throw new Error(`lares ${args.join(" ")}: ${r.stdout}${r.stderr}`);
    }
    const identity = join(root, "hearth/identity");
    const storage = join(root, "hearth/vessel");

    // ── the vessel stands, a person unlocks it: every record the unlock seeds rests on disk ──────────────────────
    vessel = await stand(root);
    const unlocked = await unlockTestCustody(root);
    step("the founded vessel stands and unlocks", unlocked?.reading === "opens" && unlocked?.held === true, JSON.stringify(unlocked));
    const standing = census(root, vessel.env);
    step("CONTROL: the standing, unlocked vessel reads no fault and no private file outside the table", breaches(standing).length === 0, breaches(standing).join("; "));
    await vessel.stop();
    vessel = null;

    // ── CONTROL: the clean reading, and proof that it reads records of both kinds ────────────────────────────────
    const clean = census(root);
    step("CONTROL: the stopped vessel reads no fault and no private file outside the table", breaches(clean).length === 0, breaches(clean).join("; "));
    // Three kinds and no fourth: sealed under the vessel key, bare by a named law, or a hive's own file under that hive's key.
    const hive = clean.entries.filter((r) => r.custody === "hive");
    const sealed = clean.entries.filter((r) => r.custody !== "hive" && r.reading === "sealed");
    const byLaw = clean.entries.filter((r) => r.bare !== null);
    step("the reading holds records under the vessel key, records outside it by law, and each hive's own files", sealed.length >= 8 && byLaw.length >= 4 && hive.length >= 2 && sealed.length + byLaw.length + hive.length === clean.entries.length,
      `${sealed.length} sealed, ${byLaw.length} by law, ${hive.length} of a hive, ${clean.entries.length} records`);
    step("each bare record names its law: the vessel key, its log, the slot tree, the serving tree",
      ["vessel-key", "vessel-kel", "s-slots", "sk-slots"].every((record) => byLaw.some((r) => r.record === record && r.reading === "bare")),
      byLaw.map((r) => r.record).join(", "));

    // ── RED: an owner-only file no record names ──────────────────────────────────────────────────────────────────
    const sideKey = join(identity, "side-key.json");
    writeFileSync(sideKey, "{}", { mode: 0o600 });
    let got = breaches(census(root));
    step("RED: an owner-only file no record names reads outside the table", got.length === 1 && got[0] === "outside: identity/side-key.json (owner-only)", got.join("; "));
    rmSync(sideKey);

    // ── RED: an orphan sidecar ────────────────────────────────────────────────────────────────────────────────
    const sidecar = join(identity, "gate-root.bin.s-sealing");
    copyFileSync(join(identity, "gate-root.bin"), sidecar);
    got = breaches(census(root));
    step("RED: an orphan sidecar reads outside the table", got.length === 1 && got[0] === "outside: identity/gate-root.bin.s-sealing (sidecar)", got.join("; "));
    rmSync(sidecar);

    // ── RED: a file spelled like a plain record answers to that record's law ────────────────────────────────────────
    // The relay gate seed rests bare by law as sixty-four hex characters; other bytes under its name break that law.
    const restStray = join(identity, "relay-gate-seed.hex");
    if (existsSync(restStray)) throw new Error("the scratch vessel already holds a relay gate seed: plant under another record");
    writeFileSync(restStray, "a private key a hand dropped under a record's spelling", { mode: 0o600 });
    got = breaches(census(root));
    step("RED: a file under a plain record's spelling that fails its own check reads as a fault", got.length === 1 && got[0].startsWith("fault: identity/relay-gate-seed.hex (floor)"), got.join("; "));
    rmSync(restStray);
    // ── RED: a hive's folder holds the five files the table names, and each answers its own check ─────────────────
    const hiveDir = join(storage, "hives", readdirSync(join(storage, "hives")).sort()[0]);
    const hiveStray = join(hiveDir, "a-key-a-hand-dropped");
    writeFileSync(hiveStray, "a private key a hand dropped into a hive's folder", { mode: 0o600 });
    got = breaches(census(root));
    step("RED: a file in a hive's folder that the table names no shape for reads outside the table", got.length === 1 && got[0].startsWith("outside: storage/hives/") && got[0].endsWith("/a-key-a-hand-dropped (owner-only)"), got.join("; "));
    rmSync(hiveStray);
    const badPiece = join(hiveDir, "pieces", "aa", "bb");
    mkdirSync(join(hiveDir, "pieces", "aa"), { recursive: true, mode: 0o700 });
    writeFileSync(badPiece, "bytes that hash to another name", { mode: 0o600 });
    got = breaches(census(root));
    step("RED: a piece whose bytes fail its name reads as a fault", got.length === 1 && got[0].startsWith("fault: storage/hives/") && got[0].includes("/pieces/aa/bb (hive)"), got.join("; "));
    rmSync(join(hiveDir, "pieces", "aa"), { recursive: true });
    const sealedPlain = join(root, "hearth/nexus/nexus/carriage-consent/planted.json");
    mkdirSync(join(root, "hearth/nexus/nexus/carriage-consent"), { recursive: true });
    copyFileSync(join(identity, "gate-root.bin"), sealedPlain);
    got = breaches(census(root));
    step("RED: a sealed file at a plain record's path reads as a fault", got.length === 1 && got[0] === "fault: seal/nexus/carriage-consent/planted.json (floor-plain) reads sealed and breaks its record's law", got.join("; "));
    rmSync(sealedPlain);

    // ── RED: a file under the vessel key's seal that no record names, and the rotation it refuses ────────────────
    const stray = join(storage, "stray.bin");
    copyFileSync(join(identity, "gate-root.bin"), stray);
    chmodSync(stray, 0o644);
    got = breaches(census(root));
    step("RED: a sealed file no record names reads outside the table", got.length === 1 && got[0] === "outside: storage/stray.bin (s-seal)", got.join("; "));
    const bound = await bindTestCustody(root);
    step("a second route binds", bound.ok === true && bound.slots === 2, JSON.stringify(bound));
    const refusedRotation = await unbindTestCustody(root, { slotId: bound.slotId, rotate: true });
    step("RED: the unlisted sealed file refuses the rotation by name", refusedRotation.ok === false && refusedRotation.reason === "CensusRefusal", JSON.stringify(refusedRotation));
    let routes = await routesOfTestCustody(root);
    step("the refused rotation left both slots bound, and both routes open", routes.slots.length === 2 && routes.first === "opens" && routes.second === "opens", JSON.stringify(routes));
    rmSync(stray);

    // ── CONTROL: with the stray gone the same act completes, on the founded vessel ────────────────────────────
    step("CONTROL: the planted files left, and the reading stands clean again", breaches(census(root)).length === 0, breaches(census(root)).join("; "));
    const rotated = await unbindTestCustody(root, { slotId: bound.slotId, rotate: true });
    step("an unbind that rotates completes as one act", rotated.ok === true && rotated.rotated === true && rotated.slots.length === 1, JSON.stringify(rotated));
    routes = await routesOfTestCustody(root);
    step("the removed route opens nothing and the staying route opens", routes.first === "opens" && routes.second === "no-slot-opens" && routes.slots.length === 1, JSON.stringify(routes));
    const after = census(root);
    step("every record rests sealed under the new vessel key, and nothing stands outside the table", breaches(after).length === 0 && after.entries.length === clean.entries.length, breaches(after).join("; "));
    vessel = await stand(root);
    const again = await unlockTestCustody(root);
    step("the rotated vessel stands again and unlocks under the route that stayed", again?.reading === "opens" && again?.held === true && again?.standing === unlocked?.standing, JSON.stringify(again));
    await vessel.stop();
    vessel = null;
  } catch (err) {
    step("the witness ran to its end", false, String(err?.stack ?? err));
  } finally {
    await vessel?.stop();
    rmSync(root, { recursive: true, force: true });
  }
  console.log(failed === 0 ? "custody-census-witness: every step held" : `custody-census-witness: ${failed} step(s) FAILED`);
  return failed === 0 ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main());
