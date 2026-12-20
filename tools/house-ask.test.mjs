// node --test tools/house-ask.test.mjs — the forge's reads of the house end, and its writes run whole.
import { test } from "node:test";
import { equal, rejects } from "node:assert/strict";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { houseExec } from "./house-ask.mjs";
import { waitExpired } from "./forge-launch.mjs";

const lares = (script) => {
  const file = join(mkdtempSync(join(tmpdir(), "house-ask-")), "lares");
  writeFileSync(file, `#!/usr/bin/env node\n${script}\n`); chmodSync(file, 0o755);
  return file;
};

test("a read frozen as it started lets its act go, and reads as a busy door", async () => {
  // clockless: H — an idle child that never answers; the test ends it through the bound.
  const frozen = lares("setInterval(() => {}, 1 << 30);");
  for (const first of ["get", "get=lar:///ha.ka.ba/lares/api/noosphere-boot"]) {
    await rejects(houseExec(frozen, [first], { bound: 300 }), (e) => { equal(e.unanswered, true); equal(waitExpired(e), true); return true; });
  }
});

test("a refused read keeps the house's own answer for its reader", async () => {
  const refuses = lares(`process.stdout.write('{"ok":false,"error":{"code":"not-found"}}'); process.exitCode = 1;`);
  await rejects(houseExec(refuses, ["get", "title=x"]), (e) => { equal(JSON.parse(e.stdout).error.code, "not-found"); equal(e.code, 1); return true; });
});

test("a write runs past the read's bound", async () => {
  // clockless: H — the write outlasts the bound the read above ends on.
  const slow = lares("setTimeout(() => console.log('put'), 600);");
  equal((await houseExec(slow, ["put", "title=x"], { bound: 100 })).stdout.trim(), "put");
});
