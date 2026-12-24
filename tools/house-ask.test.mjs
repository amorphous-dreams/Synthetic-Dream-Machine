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

test("a frozen read stalls only its own arm: another read answers, and the asker's signal ends the frozen one", async () => {
  const frozen = lares("setInterval(() => {}, 1 << 30);");
  const live = lares("process.stdout.write('answered');");
  const own = new AbortController();
  const stalled = houseExec(frozen, ["get"], { signal: own.signal });
  equal((await houseExec(live, ["get"])).stdout, "answered");
  own.abort();
  await rejects(stalled, (e) => { equal(e.unanswered, true); equal(waitExpired(e), false); return true; });
});

test("a refused read keeps the house's own answer for its reader", async () => {
  const refuses = lares(`process.stdout.write('{"ok":false,"error":{"code":"not-found"}}'); process.exitCode = 1;`);
  await rejects(houseExec(refuses, ["get", "title=x"]), (e) => { equal(JSON.parse(e.stdout).error.code, "not-found"); equal(e.code, 1); return true; });
});

test("a write the CLI queued carries the house's words, so a reader knows the house still raises", async () => {
  const { standsDown } = await import("./forge-config.mjs");
  const queues = lares("console.error('lares put: queued: the door answered nothing (no vessel key); the write rests'); process.exitCode = 6;");
  await rejects(houseExec(queues, ["put", "title=x"]), (e) => { equal(e.code, 6); equal(standsDown(e), true, e.message); return true; });
});

test('a marked write may keep running through repeated startup looks', async () => {
  const { markedExec } = await import('./house-birth.mjs');
  // clockless: H — the child remains live across a watchdog pass and records completion itself.
  const slow = lares("setTimeout(() => console.log('completed'), 1200);");
  let looks = 0;
  const result = await markedExec(slow, ['put'], {}, () => { looks++; return true; });
  equal(result.stdout.trim(), 'completed');
  equal(looks, 0, 'the birth mark makes the guard stop looking');
});

test('an unmarked stopped child gets reaped before a new attempt', async () => {
  const { markedExec } = await import('./house-birth.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'house-birth-'));
  const file = join(dir, 'lares'), count = join(dir, 'attempt');
  // The first fixture stays before Node; the injected observation selects it, while the mark and stop use real OS operations.
  writeFileSync(file, `#!/bin/sh\nif [ ! -e '${count}' ]; then : > '${count}'; while :; do :; done; fi\nexec '${process.execPath}' -e 'console.log("once")'\n`);
  chmodSync(file, 0o755);
  let looks = 0;
  const result = await markedExec(file, ['put'], {}, () => { looks++; return true; });
  equal(result.stdout.trim(), 'once');
  equal(looks, 1);
});

test('preload restores NODE_OPTIONS before the program starts other children', async () => {
  const { markedExec } = await import('./house-birth.mjs');
  const child = lares("const { execFileSync } = require('node:child_process'); console.log(execFileSync(process.execPath, ['-e', 'process.stdout.write(\\\"nested\\\")'], {encoding:'utf8'}));");
  equal((await markedExec(child, ['put'], { env: { ...process.env, NODE_OPTIONS: '--no-warnings' } })).stdout.trim(), 'nested');
});

test('other direct Node children use the startup witness', async () => {
  const result = await houseExec(process.execPath, ['-e', 'console.log("node child")']);
  equal(result.stdout.trim(), 'node child');
});

test("a write's words reach the child's stdin whole (the hum door reads them there)", async () => {
  const echo = lares("let s = ''; process.stdin.on('data', (c) => { s += c; }); process.stdin.on('end', () => { if (!s) { console.error('the words on stdin hold nothing'); process.exit(2); } process.stdout.write(s); });");
  const { stdout } = await houseExec(echo, ["spirit", "hum", "iris"], { input: "bench head and verdict" });
  equal(stdout, "bench head and verdict");
  await rejects(houseExec(echo, ["spirit", "hum", "iris"]), /exited 2/);
});
