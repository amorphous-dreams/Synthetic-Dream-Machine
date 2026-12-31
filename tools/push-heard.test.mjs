import { test } from "node:test";
import { deepStrictEqual, equal, ok } from "node:assert";
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { benchPushesOf, hearPush, houseEnv, pushedFieldsOf, pushEnds } from "./push-heard.mjs";
import { asksMoved } from "./forge-launch.mjs";
import { NODE_FORGE, pushedTitleOf, repoNameOf } from "../packages/lararium-mesh/src/config-defaults.ts";
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";

const SHA = (c) => c.repeat(40);
const ZERO = "0".repeat(40);
const AT = { forge: "node", repo: "synthetic-dream-machine" };

test("a pre-push hook's lines name the bench heads the push moves, a delete among them, and nothing past the benches", () => {
  const lines = [
    `refs/heads/bench/vulcan/a ${SHA("a")} refs/heads/bench/vulcan/a ${ZERO}`,
    `refs/heads/develop ${SHA("b")} refs/heads/develop ${SHA("c")}`,
    `(delete) ${ZERO} refs/heads/bench/talos/gone ${SHA("d")}`,
    `refs/heads/x ${SHA("e")} refs/heads/bench/hermes/y ${SHA("f")}`,
    "",
  ].join("\n");
  deepStrictEqual(benchPushesOf(lines), [
    { branch: "bench/vulcan/a", head: SHA("a") },
    { branch: "bench/talos/gone", head: null },
    { branch: "bench/hermes/y", head: SHA("e") },
  ]);
});

test("the push heard lays one record per seat, once the push ends, naming only the heads origin then holds", async () => {
  const order = [];
  let alive = 2;
  const puts = [];
  const pushes = [{ branch: "bench/vulcan/a", head: SHA("a") }, { branch: "bench/vulcan/b", head: SHA("b") }, { branch: "bench/talos/gone", head: null }];
  const heard = await hearPush({
    pushes, at: AT,
    ended: () => pushEnds(4242, { alive: () => { order.push("alive?"); return alive-- > 0; }, pace: async () => { order.push("pace"); } }),
    origin: async (branches) => { order.push("origin"); deepStrictEqual(branches, pushes.map((p) => p.branch)); return new Map([["bench/vulcan/a", SHA("a")], ["bench/vulcan/b", SHA("9")]]); },
    put: async (title, fields) => { order.push("put"); puts.push([title, fields]); },
  });
  deepStrictEqual(order, ["alive?", "pace", "alive?", "pace", "alive?", "origin", "put"]);
  equal(heard.heard, true);
  deepStrictEqual(puts, [[pushedTitleOf(AT), pushedFieldsOf(AT, [pushes[0], pushes[2]])]]);
  equal(puts[0][1].heads, `bench/vulcan/a@${SHA("a")} bench/talos/gone@deleted`);
});

test("a push origin refused lays no record: the forge hears no head that never landed", async () => {
  const puts = [];
  const heard = await hearPush({ pushes: [{ branch: "bench/vulcan/a", head: SHA("a") }], at: AT, ended: async () => {}, origin: async () => new Map([["bench/vulcan/a", SHA("0")]]), put: async (...a) => { puts.push(a); } });
  equal(heard.heard, false);
  deepStrictEqual(puts, []);
});

test("the pushed record projects where the forge's shore watch wakes its keeper, and asks nothing there", async () => {
  const title = pushedTitleOf(AT);
  ok(asksMoved(`${title.slice("lar:///".length)}.tid`), `${title} rests outside the places the forge's shore watch hears`);
  const { askOf } = await import("./forge-launch.mjs");
  equal(askOf({ title, ...pushedFieldsOf(AT, [{ branch: "bench/vulcan/a", head: SHA("a") }]) }), null);
});

test("a bench push through the pre-push hook lays the record once origin holds the head, through the door's put", async () => {
  const root = mkdtempSync(join(tmpdir(), "push-heard-"));
  try {
    const hooks = fileURLToPath(new URL("../.githooks", import.meta.url));
    const bin = join(root, "bin"), said = join(root, "said");
    execFileSync("mkdir", ["-p", bin]);
    writeFileSync(join(bin, "lares"), `#!/bin/sh\nprintf '%s\\n' "$@" > "${said}.part" && mv "${said}.part" "${said}"\n`);
    chmodSync(join(bin, "lares"), 0o755);
    const git = (cwd, ...args) => execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });
    const origin = join(root, "synthetic-dream-machine.git"), work = join(root, "work");
    git(root, "init", "-q", "--bare", origin);
    git(root, "init", "-q", work);
    git(work, "remote", "add", "origin", origin);
    git(work, "commit", "-q", "--allow-empty", "-m", "one");
    const head = git(work, "rev-parse", "HEAD").trim();
    git(work, "-c", `core.hooksPath=${hooks}`, "push", "-q", "origin", "HEAD:refs/heads/bench/vulcan/heard");
    for (let i = 0; i < 200 && !existsSync(said); i++) await new Promise((r) => setTimeout(r, 50));
    ok(existsSync(said), "the hook's hand laid no record after the push");
    const argv = readFileSync(said, "utf8").trim().split("\n");
    const seat = { forge: NODE_FORGE, repo: repoNameOf(origin) };
    equal(argv[0], "put");
    equal(argv[1], `title=${wikiTitle("forge", pushedTitleOf(seat))}`);
    deepStrictEqual(JSON.parse(argv[2].slice("fields=".length)), pushedFieldsOf(seat, [{ branch: "bench/vulcan/heard", head }]));
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test("a push from a test shell speaks to the house this machine stands, never to the scratch house the shell names", () => {
  const root = (LAR_ROOT, inForge = false) => houseEnv(LAR_ROOT === undefined ? {} : { LAR_ROOT }, { temp: "/tmp", stands: () => inForge }).LAR_ROOT;
  equal(root("/tmp/wore-test"), "", "the host's own house");
  equal(root("/tmp/wore-test", true), "/lar", "the forge's own house");
  equal(root("/home/somebody/house"), "/home/somebody/house", "a house named elsewhere hears its own push");
  equal(root("/tmpfoo/house"), "/tmpfoo/house");
  equal(root(undefined), undefined);
});
