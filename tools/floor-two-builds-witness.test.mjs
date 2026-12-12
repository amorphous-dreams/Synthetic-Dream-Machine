// floor-two-builds-witness — two concurrent `lares floor run` asks read as admitted in order, both admitted beside each
// other, or both dark (no judge on that house); anything else reads broken. RED-FIRST: written by floor-in-the-wiki#3.
import { mock, test } from "node:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";
import { bandOf, markAppears, readingOf, runTwo } from "./floor-two-builds-witness.mjs";

const run = (start, end, log, code = 0) => ({ start, end, log, code });
const GREEN = (key, band = "") => `floor: GREEN run=${key}${band} wrote=0.00G c-drop=0.00G · exit 0 · sh -c x`;

test("bandOf reads the verdict line's band and key; no verdict line reads none", () => {
  assert.deepEqual(bandOf(GREEN("1-2")), { key: "1-2", band: "admitted", waited: false });
  assert.deepEqual(bandOf(`floor: run 3-4 waits: the load reads 9.00 against 8 cores\n${GREEN("3-4")}`), { key: "3-4", band: "admitted", waited: true });
  assert.deepEqual(bandOf(GREEN("5-6", " [dark]")), { key: "5-6", band: "dark", waited: false });
  assert.equal(bandOf("no line").band, "none");
});

test("readingOf: the second waits and runs after the first: ordered", () => {
  const r = readingOf(run(0, 10, GREEN("a")), run(11, 20, `floor: run b waits: x\n${GREEN("b")}`));
  assert.equal(r.reading, "ordered");
  assert.equal(r.ok, true);
});

test("readingOf: both lit and overlapping with no wait: both-admitted; both dark and overlapping: both-dark", () => {
  assert.equal(readingOf(run(0, 10, GREEN("a")), run(2, 12, GREEN("b"))).reading, "both-admitted");
  const dark = readingOf(run(0, 10, GREEN("a", " [dark]")), run(2, 12, GREEN("b", " [dark]")));
  assert.equal(dark.reading, "both-dark");
  assert.equal(dark.ok, true);
});

test("readingOf: an overlap where one said it waits, a red code, or a missing verdict reads broken", () => {
  assert.equal(readingOf(run(0, 10, GREEN("a")), run(2, 12, `floor: run b waits: x\n${GREEN("b")}`)).ok, false);
  assert.equal(readingOf(run(0, 10, GREEN("a"), 1), run(11, 20, GREEN("b"))).ok, false);
  assert.equal(readingOf(run(0, 10, "nothing"), run(11, 20, GREEN("b"))).ok, false);
});

/** A stand-in `lares`: `floor run holder=<h> -- <command…>` runs the command and says a verdict line. `ordered` makes run b wait on run a's end mark first. */
const fakeLares = (dir, { ordered = false } = {}) => {
  const bin = join(dir, "fake-lares.mjs");
  writeFileSync(bin, `import { spawn } from "node:child_process";
import { existsSync, watch } from "node:fs";
const argv = process.argv.slice(2);
const holder = argv.find((a) => a.startsWith("holder=")).slice(7);
const command = argv.slice(argv.indexOf("--") + 1);
const go = () => spawn(command[0], command.slice(1), { stdio: "inherit" }).on("close", (code) => { console.error("floor: GREEN run=" + holder + " wrote=0.00G"); process.exit(code ?? 1); });
const first = ${JSON.stringify(join(dir, "two-builds-a.end"))};
if (${ordered} && holder === "two-builds-b") {
  console.error("floor: run " + holder + " waits: the first holds the floor");
  const w = watch(${JSON.stringify(dir)}, () => { if (existsSync(first)) { w.close(); go(); } });
  if (existsSync(first)) { w.close(); go(); }
} else go();
`);
  chmodSync(bin, 0o755);
  return bin;
};

test("RED no sleep stands between or inside the runs: a floor that admits both shows an overlap by the release barrier", async () => {
  const dir = mkdtempSync(join(tmpdir(), "two-builds-test-"));
  const timers = mock.method(globalThis, "setTimeout");
  try {
    const r = await runTwo({ bin: fakeLares(dir), dir });
    assert.equal(r.reading, "both-admitted");
    assert.ok(r.overlapNs > 0, "the first held until the second had started");
    assert.equal(timers.mock.callCount(), 0);
  } finally { timers.mock.restore(); rmSync(dir, { recursive: true, force: true }); }
});

test("a floor that makes the second wait reads ordered: the wait line releases the first", async () => {
  const dir = mkdtempSync(join(tmpdir(), "two-builds-test-"));
  try {
    const r = await runTwo({ bin: fakeLares(dir, { ordered: true }), dir });
    assert.equal(r.reading, "ordered");
    assert.equal(r.b.waited, true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("markAppears: pending while nothing stands, true as the mark lands, false once the run closes without one", async () => {
  const dir = mkdtempSync(join(tmpdir(), "two-builds-test-"));
  try {
    let close = () => {};
    const closed = new Promise((res) => { close = res; });
    let seen = null;
    const wait = markAppears(dir, "x.start", closed).then((v) => { seen = v; });
    for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r));
    assert.equal(seen, null);
    writeFileSync(join(dir, "x.start"), "1");
    await wait;
    assert.equal(seen, true);
    const never = markAppears(dir, "y.start", closed);
    close();
    assert.equal(await never, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
