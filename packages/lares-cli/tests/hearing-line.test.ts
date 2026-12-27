/** The wake card's hearing line (lar:///a-wake.outlives-its.side-note): a build that carries no hook file still draws the card. */
import { expect, test, vi } from "vitest";

const files = vi.hoisted(() => ({ gone: false }));
vi.mock("node:fs", async (real) => {
  const fs = await real<typeof import("node:fs")>();
  return { ...fs, existsSync: (path: string) => !files.gone && fs.existsSync(path) };
});

const { hearingLine } = await import("../src/mcp-ewer.js");
const at = "lar:///ha.ka.ba/shrine/spirit/ferry/ferry.crosses.east";

test("a build with no plugin says nothing and never sinks the wake", async () => {
  files.gone = true;
  expect(await hearingLine(at, false, { LARES_SUMMONED: at })).toBeNull();
  files.gone = false;
});

test("a wake that serves no summoned stream says nothing", async () => {
  expect(await hearingLine(at, false, {})).toBeNull();
});
