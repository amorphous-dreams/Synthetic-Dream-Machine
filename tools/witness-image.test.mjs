/**
 * THE WITNESS BUILDS UNDER ITS OWN TAG (kīnā raise-rerun-splits-the-digest). `household-https-witness` and
 * `harbor-walk-witness` stand a vessel from an image of THIS tree. The live house's shim stands its vessel from
 * `lares-surface:local` and keeps its outgoing images as `lares-surface:rev-*`; a witness that tags either moves the house's
 * image under a running rite. Each witness here runs against a fake `docker` that records argv and refuses the first act past
 * the build, so the run ends early and its teardown speaks: the build writes the witness's own tag, no argv names the live
 * tag or a rev tag, and the teardown removes the own tag after the compose project comes down. A named image variable reads
 * a product image as given and never builds.
 */
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, chmodSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";

const ROOT = resolve(import.meta.dirname, "..");

const WITNESSES = [
  { file: "tools/household-https-witness.sh", variable: "HOUSEHOLD_IMAGE", project: "lares-household-https" },
  { file: "tools/harbor-walk-witness.sh", variable: "HARBOR_IMAGE", project: "lares-harbor-walk" },
];

// The fake engine: no project stands, a build answers, `image inspect` answers (an id where a format asks) only for INSPECT_OK, and the first act past the
// build (the household's pull, the harbor's seed run) refuses, so the witness exits through its trap.
// Each call made while a house root stands exported also logs the HOME it ran under, that root, and the env file that HOME holds.
const DOCKER = `#!/bin/sh
printf '%s\\n' "$*" >> "$CALL_LOG"
if [ -n "\${LARES_HOUSE:-}" ]; then
  printf '%s|%s|%s|%s\\n' "$HOME" "$LARES_HOUSE" "$(sed -n 's/^LARES_HOUSE=//p' "$HOME/.lares/lares-surface.env" 2>/dev/null | tail -n 1)" "$(sed -n 's/^COMPOSE_PROJECT_NAME=//p' "$HOME/.lares/lares-surface.env" 2>/dev/null | tail -n 1)" >> "$CALL_LOG.env"
fi
case "$*" in
  "image inspect --format"*) [ "$INSPECT_OK" = yes ] || exit 1; echo "sha256:$(printf 'f%.0s' $(seq 64))" ;;
  "image inspect"*) [ "$INSPECT_OK" = yes ] || exit 1 ;;
  *" pull "*) echo "pull refused (fake engine)" >&2; exit 1 ;;
  "run "*) echo "run refused (fake engine)" >&2; exit 1 ;;
esac
exit 0
`;

function walk(file, env = {}) {
  const dir = mkdtempSync(join(tmpdir(), "witness-image-"));
  try {
    const log = join(dir, "calls.log");
    writeFileSync(log, "");
    writeFileSync(`${log}.env`, "");
    for (const [name, body] of [["docker", DOCKER], ["curl", "#!/bin/sh\nexit 0\n"], ["openssl", "#!/bin/sh\nexit 0\n"]]) {
      writeFileSync(join(dir, name), body);
      chmodSync(join(dir, name), 0o755);
    }
    const r = spawnSync("sh", [join(ROOT, file)], {
      env: { PATH: `${dir}:${process.env.PATH}`, HOME: dir, TMPDIR: dir, CALL_LOG: log, ...env },
      encoding: "utf8",
    });
    const envs = readFileSync(`${log}.env`, "utf8").split("\n").filter(Boolean).map((l) => { const [home, house, envHouse, envProject] = l.split("|"); return { home, house, envHouse, envProject }; });
    return { status: r.status, stderr: r.stderr, calls: readFileSync(log, "utf8").split("\n").filter(Boolean), envs, account: dir };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

for (const { file, variable, project } of WITNESSES) {
  test(`${file}: unset ${variable} builds the witness's own tag, never the live one, and removes it at its end`, () => {
    const r = walk(file);
    assert.notEqual(r.status, 0, "the fake engine refuses past the build, so the run ends early");
    const builds = r.calls.filter((c) => /^build /.test(c));
    assert.equal(builds.length, 1, `one build from the tree:\n${r.calls.join("\n")}\n${r.stderr}`);
    const own = /-t (\S+)/.exec(builds[0])?.[1] ?? "";
    assert.match(own, new RegExp(`^lares-surface-witness:${project}-[0-9a-f]{12}$`), "the tag derives from the project and the tree's source digest");
    for (const c of r.calls) {
      assert.doesNotMatch(c, /lares-surface:local/, `no argv names the live tag: ${c}`);
      assert.doesNotMatch(c, /:rev-/, `no argv names a rev tag: ${c}`);
    }
    const removed = r.calls.findIndex((c) => c === `rmi ${own}`);
    assert.ok(removed >= 0, `the teardown removes ${own}:\n${r.calls.join("\n")}`);
    const down = r.calls.findIndex((c) => /compose .*down/.test(c));
    assert.ok(down >= 0 && down < removed, "the project comes down before its image tag goes");
  });

  test(`${file}: a named ${variable} reads as given and never builds nor removes it`, () => {
    const standing = walk(file, { [variable]: "product-image:named", INSPECT_OK: "yes" });
    assert.ok(standing.calls.includes("image inspect product-image:named"), standing.calls.join("\n"));
    assert.equal(standing.calls.filter((c) => /^build /.test(c)).length, 0, "a named image never builds");
    assert.equal(standing.calls.filter((c) => /^rmi /.test(c)).length, 0, "a named image never gets removed");

    const absent = walk(file, { [variable]: "product-image:named" });
    assert.equal(absent.status, 2, absent.stderr);
    assert.match(absent.stderr, /product-image:named stands absent/);
    assert.equal(absent.calls.filter((c) => /^build /.test(c)).length, 0, "an absent named image refuses rather than builds");
  });
}

for (const { file, project } of WITNESSES) {
  test(`${file}: every engine call under a house root runs in a scratch HOME whose env file names that root, never the account's ~/.lares`, () => {
    const r = walk(file);
    assert.ok(r.envs.length > 0, `some engine call ran under a house root:\n${r.calls.join("\n")}\n${r.stderr}`);
    for (const e of r.envs) {
      assert.notEqual(e.home, r.account, "the engine never runs under the account's HOME once a house stands");
      assert.equal(e.envHouse, e.house, "the scratch HOME's env file names the house the call runs under");
      assert.equal(e.envProject, project, "the scratch HOME's env file names the witness's own project");
      assert.ok(e.house.startsWith(r.account), "the house root rests in the run's scratch");
    }
  });
}

test("CONTROL: the fake engine's build line carries the tag the law reads", () => {
  assert.equal(/-t (\S+)/.exec("build -f /x/Dockerfile --target serve -t lares-surface-witness:p-0123456789ab /x")?.[1], "lares-surface-witness:p-0123456789ab");
});
