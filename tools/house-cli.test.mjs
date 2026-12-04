// house-cli — a bench's house CLI builds from the house's served revision (lar:///ha.ka.ba/kahua/memory/work/raise-follows,
// act 2). A FAKE image label and a fake provision answer every read: no docker, no build, no vessel.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HOUSE_CLI_FILE, ensureHouseCli, houseCliBin, houseCliDir, houseCliPlan, seatHouseCli, servedRevision } from "./house-cli.mjs";
import { houseCliRoute } from "../packages/lares-cli/bin/house-cli-route.mjs";

const REV = "a".repeat(40);
const NEWER = "b".repeat(40);

/** A fake docker: one running vessel whose image label names `label`. */
const docker = ({ label = REV, ids = ["c1"], inspectFails = false } = {}) => (cmd, args) => {
  assert.equal(cmd, "docker");
  if (args[0] === "ps") return { status: 0, stdout: ids.join("\n"), stderr: "" };
  if (args[0] === "inspect") return inspectFails ? { status: 1, stdout: "", stderr: "no such container" } : { status: 0, stdout: `${label}\n`, stderr: "" };
  throw new Error(`unexpected docker ${args.join(" ")}`);
};

test("the served revision reads off the running vessel's image label, and refuses by name where none reads", () => {
  assert.equal(servedRevision({ sh: docker() }), REV);
  assert.throws(() => servedRevision({ sh: docker({ ids: [] }) }), /house-cli-unserved: no running vessel.*lares up/);
  assert.throws(() => servedRevision({ sh: docker({ ids: ["c1", "c2"] }) }), /house-cli-unserved: 2 running vessels/);
  assert.throws(() => servedRevision({ sh: docker({ label: "" }) }), /house-cli-unserved: the vessel's image names no revision/);
  assert.throws(() => servedRevision({ sh: docker({ label: "not-a-sha" }) }), /names no revision/);
  assert.throws(() => servedRevision({ sh: docker({ inspectFails: true }) }), /house-cli-unserved/);
});

test("one house CLI per served revision: a stamped tree at the revision reuses, any other builds", () => {
  assert.equal(houseCliDir("/s", REV), `/s/house-cli/${REV}`);
  assert.equal(houseCliBin("/d"), "/d/packages/lares-cli/bin/lares.mjs");
  assert.deepEqual(houseCliPlan({ rev: REV, stamp: REV }), { act: "reuse" });
  assert.deepEqual(houseCliPlan({ rev: REV, stamp: null }), { act: "build" });
  assert.deepEqual(houseCliPlan({ rev: NEWER, stamp: REV }), { act: "build" });
});

test("ensure builds at the served revision once, stamps it, then reuses; a bench seats the bin it names", () => {
  const scratch = mkdtempSync(join(tmpdir(), "house-cli-"));
  const built = [];
  const provision = ({ destination, base }) => { built.push(base); mkdirSync(join(destination, "packages/lares-cli/bin"), { recursive: true }); return { destination, head: base }; };
  const first = ensureHouseCli({ scratch, sh: docker(), provision, log: () => {} });
  assert.deepEqual(first, { rev: REV, act: "build", dir: houseCliDir(scratch, REV), bin: houseCliBin(houseCliDir(scratch, REV)) });
  assert.deepEqual(built, [REV], "the build names the served revision, never the bench's head");
  const again = ensureHouseCli({ scratch, sh: docker(), provision, log: () => {} });
  assert.equal(again.act, "reuse");
  assert.deepEqual(built, [REV], "a stamped tree builds nothing");
  // a house raised onto another image: the next ensure builds that revision beside the standing one
  assert.equal(ensureHouseCli({ scratch, sh: docker({ label: NEWER }), provision, log: () => {} }).act, "build");
  assert.deepEqual(built, [REV, NEWER]);
  // a failed build leaves no stamp, so the next ensure builds again
  const failing = () => { throw new Error("tsc broke"); };
  const other = "c".repeat(40);
  assert.throws(() => ensureHouseCli({ scratch, sh: docker({ label: other }), provision: failing, log: () => {} }), /tsc broke/);
  assert.equal(houseCliPlan({ rev: other, stamp: null }).act, "build");

  const bench = mkdtempSync(join(tmpdir(), "bench-"));
  seatHouseCli(bench, first);
  assert.equal(readFileSync(join(bench, HOUSE_CLI_FILE), "utf8"), `${first.bin}\nrevision: ${REV}\n`);
});

test("the bench's lares follows its seated house CLI; no seat, the same bin, or a loop runs here", () => {
  const bench = mkdtempSync(join(tmpdir(), "bench-"));
  const sub = join(bench, "packages/x");
  mkdirSync(sub, { recursive: true });
  mkdirSync(join(bench, ".lares"));
  const houseBin = join(bench, "house/lares.mjs");
  mkdirSync(join(bench, "house"));
  writeFileSync(houseBin, "// house");
  const self = "/checkout/packages/lares-cli/bin/lares.mjs";
  assert.equal(houseCliRoute({ cwd: sub, self, env: {} }), null, "no seat file: the CLI runs here");
  writeFileSync(join(bench, HOUSE_CLI_FILE), `${houseBin}\nrevision: ${REV}\n`);
  assert.equal(houseCliRoute({ cwd: sub, self, env: {} }), houseBin, "the walk-up finds the bench's house CLI");
  assert.equal(houseCliRoute({ cwd: sub, self: houseBin, env: {} }), null, "the house CLI itself runs here");
  assert.equal(houseCliRoute({ cwd: sub, self, env: { LARES_HOUSE_CLI: houseBin } }), null, "a routed call never routes again");
  writeFileSync(join(bench, HOUSE_CLI_FILE), `${join(bench, "gone.mjs")}\n`);
  assert.equal(houseCliRoute({ cwd: sub, self, env: {} }), null, "a seat naming no built bin runs here");
});
