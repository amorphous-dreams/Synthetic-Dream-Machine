/**
 * direct-repo-witness.test.mjs — proves the INSTRUMENT, over a fixture tree the real repo's own churn never
 * touches (never the live source, so this witness's self-test reads a fixed fixture).
 *
 * Proven:
 *   · CONTROL: a fixture with exactly the two lawful sites (named like the real files, comments stripped of
 *     a docblock that NAMES `openRepo(` to explain why a third one would be wrong) reads green;
 *   · RED: a THIRD site (a planted `openRepo(` in a new command file) reads red, naming the drift and never
 *     mistaking it for one of the two lawful ones;
 *   · RED: a lawful file carrying a SECOND site of its own (two Repos where one is owed) reads red;
 *   · RED: a lawful file missing its site entirely reads red, naming which one.
 */
import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");
const SCRIPT = join(ROOT, "tools", "direct-repo-witness.sh");

const VESSEL_BODY = `
/** The standing vessel's own Repo — opened once at boot, held for the vessel's whole life. */
export function openVessel() {
  const repo = openRepo({ storage: new NodeFSStorageAdapter("x") });
  return repo;
}
`;

const OWNED_STORE_BODY = `
/** The direct holder's Repo (\`ownedStore\`) — one act, no vessel standing. A docblock may NAME the shape
 *  \`openRepo(\` elsewhere to explain why a THIRD site would be wrong; stripped comments never count it here. */
export async function ownedStore(storageDir, act) {
  const { repo } = await standRepoHomes({ place });
  return act(repo);
}
`;

async function withFixture(extraFiles, check) {
  const dir = await mkdtemp(join(tmpdir(), "direct-repo-witness-"));
  const src = join(dir, "packages", "lararium-node", "src");
  await mkdir(src, { recursive: true });
  try {
    await writeFile(join(src, "open-node-vessel.ts"), VESSEL_BODY);
    await writeFile(join(src, "owned-store.ts"), OWNED_STORE_BODY);
    for (const [name, body] of Object.entries(extraFiles)) {
      const dest = join(src, name);
      await mkdir(resolve(dest, ".."), { recursive: true });
      await writeFile(dest, body);
    }
    const run = spawnSync("bash", [SCRIPT], {
      cwd: ROOT, encoding: "utf8",
      env: { ...process.env, DIRECT_REPO_ROOT: dir },
    });
    await check(run);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

await test("CONTROL: exactly the two lawful sites reads green", async () => {
  await withFixture({}, (run) => {
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /ok\s+lararium-node\/src\/open-node-vessel\.ts/);
    assert.match(run.stdout, /ok\s+lararium-node\/src\/owned-store\.ts/);
    assert.match(run.stdout, /^\[direct-repo\] 2 Repo-opening site\(s\)/m);
  });
});

await test("RED: a third site (a new command opening its own Repo) reads red, naming the drift", async () => {
  await withFixture({
    "commands/some-new-door.ts": `
export async function runSomeNewDoor() {
  const repo = openRepo({ storage: new NodeFSStorageAdapter("y") });
  return repo;
}
`,
  }, (run) => {
    assert.notEqual(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /DRIFT\s+lararium-node\/src\/commands\/some-new-door\.ts/);
    assert.match(run.stdout, /ok\s+lararium-node\/src\/open-node-vessel\.ts/);   // the two lawful sites still read clean
    assert.match(run.stdout, /ok\s+lararium-node\/src\/owned-store\.ts/);
  });
});

await test("RED: a lawful file carrying a SECOND Repo of its own reads red", async () => {
  const dir = await mkdtemp(join(tmpdir(), "direct-repo-witness-"));
  const src = join(dir, "packages", "lararium-node", "src");
  await mkdir(src, { recursive: true });
  try {
    await writeFile(join(src, "open-node-vessel.ts"), VESSEL_BODY + "\nconst again = openRepo({ storage: s });\n");
    await writeFile(join(src, "owned-store.ts"), OWNED_STORE_BODY);
    const run = spawnSync("bash", [SCRIPT], { cwd: ROOT, encoding: "utf8", env: { ...process.env, DIRECT_REPO_ROOT: dir } });
    assert.notEqual(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /DRIFT\s+lararium-node\/src\/open-node-vessel\.ts carries 2 sites/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

await test("RED: a lawful site missing entirely is named, not silently averaged away", async () => {
  const dir = await mkdtemp(join(tmpdir(), "direct-repo-witness-"));
  const src = join(dir, "packages", "lararium-node", "src");
  await mkdir(src, { recursive: true });
  try {
    await writeFile(join(src, "owned-store.ts"), OWNED_STORE_BODY);   // open-node-vessel.ts absent entirely
    const run = spawnSync("bash", [SCRIPT], { cwd: ROOT, encoding: "utf8", env: { ...process.env, DIRECT_REPO_ROOT: dir } });
    assert.notEqual(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /MISSING\s+lararium-node\/src\/open-node-vessel\.ts/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

await test("a commented-out `openRepo(` (a docblock explaining the law) never counts as a site", async () => {
  await withFixture({
    "commands/docs-only.ts": `
/**
 * This door takes the held Repo as a dependency and never writes
 * \`const repo = openRepo({ storage })\` itself, per the one-holder law.
 */
export function runDocsOnly() { return null; }
`,
  }, (run) => {
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.doesNotMatch(run.stdout, /docs-only/);
  });
});

await test("RED (L3): an aliased `openRepo` import still counts as a site", async () => {
  await withFixture({
    "commands/aliased-door.ts": `
import { openRepo as o } from "@lararium/mesh/automerge-repo";
export async function runAliasedDoor() {
  const repo = o({ storage: new NodeFSStorageAdapter("z") });
  return repo;
}
`,
  }, (run) => {
    assert.notEqual(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /DRIFT\s+lararium-node\/src\/commands\/aliased-door\.ts/);
  });
});

await test("RED (L3): a `openRepo(` planted in packages/lares-cli/src is seen", async () => {
  const dir = await mkdtemp(join(tmpdir(), "direct-repo-witness-"));
  const nodeSrc = join(dir, "packages", "lararium-node", "src");
  const cliSrc = join(dir, "packages", "lares-cli", "src");
  await mkdir(nodeSrc, { recursive: true });
  await mkdir(join(cliSrc, "commands"), { recursive: true });
  try {
    await writeFile(join(nodeSrc, "open-node-vessel.ts"), VESSEL_BODY);
    await writeFile(join(nodeSrc, "owned-store.ts"), OWNED_STORE_BODY);
    await writeFile(join(cliSrc, "commands", "some-cli-door.ts"), `
export async function runSomeCliDoor() {
  const repo = openRepo({ storage: new NodeFSStorageAdapter("w") });
  return repo;
}
`);
    const run = spawnSync("bash", [SCRIPT], { cwd: ROOT, encoding: "utf8", env: { ...process.env, DIRECT_REPO_ROOT: dir } });
    assert.notEqual(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /DRIFT\s+lares-cli\/src\/commands\/some-cli-door\.ts/);
    assert.match(run.stdout, /ok\s+lararium-node\/src\/open-node-vessel\.ts/);
    assert.match(run.stdout, /ok\s+lararium-node\/src\/owned-store\.ts/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

await test("RED: a file that takes the engine by value around mesh is named; a type-only import and mesh's own door read green", async () => {
  await withFixture({
    "clean.ts": `import type { Doc } from "@automerge/automerge";\nimport { type Repo } from "@automerge/automerge-repo";\nimport { getHeads } from "@lararium/mesh/automerge";\nexport const h = (d: Doc<unknown>, _r?: Repo) => getHeads(d);\n`,
  }, (result) => {
    assert.equal(result.status, 0, `CONTROL:\n${result.stdout}\n${result.stderr}`);
  });
  for (const line of [`import * as A from "@automerge/automerge";`, `import {\n  type Repo,\n  decodeHeads,\n} from "@automerge/automerge-repo";`, `const A = await import("@automerge/automerge");`]) {
    await withFixture({ "commands/around.ts": `${line}\nexport {};\n` }, (result) => {
      assert.equal(result.status, 1, `${line} must read red:\n${result.stdout}`);
      assert.match(result.stdout, /AROUND\s+lararium-node\/src\/commands\/around\.ts/);
    });
  }
});

await test("RED: a raw `new Repo(` in any package but mesh is named, under an alias too and in a file lawful for the engine", async () => {
  for (const name of ["../../lararium-web/src/page.ts", "durable-storage-adapter.ts"]) {
    await withFixture({ [name]: `import { Repo as R } from "@automerge/automerge-repo";\nexport const r = new R({});\n` }, (result) => {
      assert.equal(result.status, 1, result.stdout);
      assert.match(result.stdout, /RAW\s+lararium-(web\/src\/page|node\/src\/durable-storage-adapter)\.ts/);
    });
  }
});
