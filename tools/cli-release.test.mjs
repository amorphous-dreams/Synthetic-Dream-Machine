import { test } from "node:test";
import { equal, throws } from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync,mkdirSync, mkdtempSync, readFileSync, readlinkSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { cutRelease, houseRoot, smoke } from "./cli-release.mjs";

test("a release lands whole, current moves only after a green smoke, and the count burns the oldest", (t) => {
  const root = mkdtempSync(join(tmpdir(), "cli-release-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const checkout = join(root, "checkout"), house = join(root, "house"), dist = join(checkout, "packages/lares-cli/dist/src");
  mkdirSync(dist, { recursive: true }); mkdirSync(join(checkout, "packages/lares-cli/src")); mkdirSync(join(checkout, "node_modules/dep"), { recursive: true });
  writeFileSync(join(checkout, "node_modules/dep/index.js"), "");
  mkdirSync(join(checkout, "node_modules/.vitest-cache/v"), { recursive: true }); writeFileSync(join(checkout, "node_modules/.vitest-cache/v/r.json"), "{}");
  mkdirSync(join(checkout, "node_modules/.vite"), { recursive: true }); writeFileSync(join(checkout, "node_modules/.vite/m.json"), "{}");
  const build = (body) => writeFileSync(join(dist, "a.js"), body);
  const cut = (opts) => cutRelease(checkout, house, { check: () => {}, ...opts });
  const current = () => readlinkSync(join(house, "cli/current"));
  const read = () => readFileSync(join(house, "cli/current", relative(checkout, dist), "a.js"), "utf8"); // the release's copy of the file `build` wrote

  build("one"); const one = cut().name;
  equal(current(), one);
  equal(existsSync(join(house, "cli/current/node_modules/dep/index.js")), true);
  equal(existsSync(join(house, "cli/current/packages/lares-cli/src")), false);
  equal(existsSync(join(house, "cli/current/node_modules/.vitest-cache")), false); // a tool's cache never rides a release
  equal(existsSync(join(house, "cli/current/node_modules/.vite")), false);
  equal(existsSync(join(checkout, "node_modules/.vitest-cache/v/r.json")), true); // the checkout keeps its own

  build("half");
  equal(read(), "one");
  throws(() => cut({ check: () => { throw new Error("red"); } }), /red/);
  equal(current(), one);

  build("two"); const two = cut().name;
  equal(readlinkSync(join(house, "cli/previous")), one);
  build("three"); cut(); build("four"); const four = cut().name;
  equal(current(), four);
  equal(read(), "four");
  equal(existsSync(join(house, "cli", one)), false);
  equal(existsSync(join(house, "cli", two)), true);

  // The hand's rollback line, as the tool's header names it.
  execFileSync("sh", ["-c", 'cd "$1" && ln -sfn "$(readlink previous)" next && mv -T next current', "sh", join(house, "cli")]);
  equal(read(), "three");
});

test("a release a live process holds outlives the count, and burns once nothing holds it", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "cli-release-live-"));
  const checkout = join(root, "checkout"), house = join(root, "house");
  mkdirSync(join(checkout, "packages/lares-cli/bin"), { recursive: true });
  // The real bin, so the hold it takes is the one under test; its dist import waits on stdin and never ends.
  copyFileSync(new URL("../packages/lares-cli/bin/lares.mjs", import.meta.url), join(checkout, "packages/lares-cli/bin/lares.mjs"));
  mkdirSync(join(checkout, "packages/lares-cli/dist/src"), { recursive: true });
  writeFileSync(join(checkout, "package.json"), '{"type":"module"}');
  const cut = (body) => {
    writeFileSync(join(checkout, "packages/lares-cli/dist/src/jalan.js"), `export const main = () => new Promise(() => { process.stdout.write("up"); process.stdin.resume(); }); // ${body}`);
    return cutRelease(checkout, house, { check: () => {}, keep: 2 }).name;
  };
  const children = [];
  t.after(() => { for (const child of children) child.kill(); rmSync(root, { recursive: true, force: true }); });
  const hold = async (argv, cwd) => {
    const child = spawn(process.execPath, argv, { cwd, stdio: ["pipe", "pipe", "inherit"] });
    children.push(child);
    await once(child.stdout, "data");
    return child;
  };
  const stands = (name) => existsSync(join(house, "cli", name));

  // A daemon or herm holds its release by working directory; a `lares` run through `current` by the bin's descriptor.
  const daemon = cut("daemon");
  const served = await hold(["-e", 'process.stdout.write("up"); process.stdin.resume()'], join(house, "cli", daemon, "packages"));
  const hand = cut("hand");
  const ran = await hold([join(house, "cli/current/packages/lares-cli/bin/lares.mjs")], root);
  const idle = cut("idle");
  cut("four"); cut("five");
  equal(stands(daemon), true);
  equal(stands(hand), true);
  equal(stands(idle), false);

  for (const child of [served, ran]) { const gone = once(child, "exit"); child.kill(); await gone; }
  cut("six");
  equal(stands(daemon), false);
  equal(stands(hand), false);
});

test("the house root reads the environment, then the surface env file, and nothing else", (t) => {
  const home = mkdtempSync(join(tmpdir(), "cli-release-home-"));
  t.after(() => rm(home));
  const rm = (d) => rmSync(d, { recursive: true, force: true });
  equal(houseRoot({}, home), null);
  mkdirSync(join(home, ".lares")); writeFileSync(join(home, ".lares/lares-surface.env"), "LARES_HOUSE=/a\nLARES_HOUSE=/b\n");
  equal(houseRoot({}, home), "/b");
  equal(houseRoot({ LARES_HOUSE: "/c" }, home), "/c");
});

test("RED the smoke awaits the built CLI's own exit: no timeout rides the call, and a refusing CLI still throws", () => {
  const seen = [];
  smoke("/release", (cmd, args, opts) => { seen.push({ args, opts }); });
  equal(seen[0].args[0], "/release/packages/lares-cli/bin/lares.mjs");
  equal(seen[0].args[1], "help");
  equal("timeout" in seen[0].opts, false);
  equal(seen[0].opts.env.HOME, seen[0].opts.env.LAR_ROOT);
  equal(existsSync(seen[0].opts.env.HOME), false, "the scratch home leaves with the smoke");
  throws(() => smoke("/release", () => { throw new Error("help exited 2"); }), /help exited 2/);
  equal(houseRoot({ LARES_HOUSE: "relative/house" }, "/nonexistent-home"), null);
  equal(houseRoot({}, undefined), null);
});
