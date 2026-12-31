import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const wrapper = new URL("./forge-ssh.sh", import.meta.url).pathname;
const refusal = "forge: no login key yet; keep your commits, the forge pushes them once a key stands\n";

function run({ sshExit, sshAddExit, args = [], input = "" }) {
  const dir = mkdtempSync(join(tmpdir(), "forge-ssh-test-"));
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const argsFile = join(dir, "args");
  const stdinFile = join(dir, "stdin");
  writeFileSync(join(bin, "ssh"), '#!/bin/sh\nprintf \'%s\\0\' "$@" > "$SSH_ARGS_FILE"\ncat > "$SSH_STDIN_FILE"\nexit "$SSH_EXIT"\n', { mode: 0o755 });
  writeFileSync(join(bin, "ssh-add"), '#!/bin/sh\nexit "$SSH_ADD_EXIT"\n', { mode: 0o755 });
  try {
    const result = spawnSync(wrapper, args, {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH ?? ""}`,
        SSH_ARGS_FILE: argsFile,
        SSH_STDIN_FILE: stdinFile,
        SSH_EXIT: String(sshExit),
        SSH_ADD_EXIT: String(sshAddExit),
      },
      input,
    });
    return {
      result,
      args: readFileSync(argsFile),
      stdin: readFileSync(stdinFile, "utf8"),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function assertPassThrough({ result, args: actualArgs, stdin }, args, input) {
  assert.equal(result.error, undefined);
  assert.deepEqual(actualArgs, Buffer.from(args.length ? `${args.join("\0")}\0` : ""));
  assert.equal(stdin, input);
}

test("a refused push with no key explains itself and preserves ssh's status", () => {
  const args = ["origin with spaces", "branch with spaces"];
  const input = "standard input crosses unchanged\n";
  const { result, ...rest } = run({ sshExit: 255, sshAddExit: 2, args, input });
  assertPassThrough({ result, ...rest }, args, input);
  assert.equal(result.status, 255);
  assert.equal(result.stderr, refusal);
});

test("a refused push with an available key prints no explanation", () => {
  const { result } = run({ sshExit: 255, sshAddExit: 0 });
  assert.equal(result.status, 255);
  assert.equal(result.stderr, "");
});

test("a successful ssh call prints no explanation", () => {
  const { result } = run({ sshExit: 0, sshAddExit: 2 });
  assert.equal(result.status, 0);
  assert.equal(result.stderr, "");
});

test("a non-authentication ssh failure prints no explanation", () => {
  const { result } = run({ sshExit: 1, sshAddExit: 2 });
  assert.equal(result.status, 1);
  assert.equal(result.stderr, "");
});
