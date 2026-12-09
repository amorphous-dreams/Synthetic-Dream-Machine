/**
 * change-events-holds — an open wait holds its process: `vessel stand` waits on `watchChanges` beside an unref'd child,
 * so a watch that held no handle let the loop drain and the stand ended 0 with nothing printed.
 */
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, expect, test } from "vitest";

const dist = fileURLToPath(new URL("../dist/src/change-events.js", import.meta.url));
let dir = "";
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); });

test("RED: a wait with no event yet keeps its process alive, wakes on the next file event, and ends once closed", async () => {
  dir = mkdtempSync(join(tmpdir(), "change-events-holds-"));
  const script = `const { watchChanges } = await import(${JSON.stringify(dist)});
const e = watchChanges([${JSON.stringify(join(dir, "log"))}]);
console.log("waiting");
await e.changed();
console.log("woke");
e.close();`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { stdio: ["ignore", "pipe", "pipe"] });
  let out = "";
  const exited = new Promise<number | null>((resolve) => child.once("exit", (code) => resolve(code)));
  await new Promise<void>((resolve) => child.stdout.on("data", (b: Buffer) => { out += String(b); if (out.includes("waiting")) resolve(); }));
  // The child stands on its wait alone: a drained loop would end it here, before any event lands.
  await new Promise<void>((resolve) => setImmediate(resolve));
  writeFileSync(join(dir, "log"), "phase → vessel-ready\n");
  expect(await exited).toBe(0);
  expect(out).toContain("woke");
});
