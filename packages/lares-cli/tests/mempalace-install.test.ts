import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const mocks = vi.hoisted(() => ({ root: "", spawn: vi.fn(), exec: vi.fn() }));
vi.mock("@lararium/mesh/node", () => ({ get repoRoot() { return mocks.root; } }));
vi.mock("@lararium/mempalace", () => ({ mempalaceHolderPresent: () => true, resolveMempalacePython: () => "python-stub" }));
vi.mock("node:child_process", () => ({ spawnSync: mocks.spawn, execFileSync: mocks.exec }));

let scratch: string;
beforeEach(() => {
  scratch = mkdtempSync(join(tmpdir(), "mempalace-install-"));
  mocks.root = scratch;
  mkdirSync(join(scratch, "mempalace"));
  writeFileSync(join(scratch, "mempalace", "pyproject.toml"), '[project.scripts]\nmempalace = "a:b"\nmempalace-light-mcp = "a:c"\n');
  mocks.spawn.mockReset(); mocks.exec.mockReset();
});
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); vi.resetModules(); });

test("the installer reruns pip when dependencies import but a pinned script lacks", async () => {
  mocks.spawn.mockReturnValueOnce({ status: 0 }).mockReturnValueOnce({ status: 1 });
  const { installMempalaceIntegration } = await import("../src/integration-check.js");
  const steps = installMempalaceIntegration();
  expect(mocks.spawn.mock.calls[1]![1]).toContain("mempalace-light-mcp");
  expect(mocks.exec).toHaveBeenCalledWith("python-stub", ["-m", "pip", "install", "-e", "."], expect.objectContaining({ cwd: join(scratch, "mempalace") }));
  expect(steps.find((s) => s.step === "pip-install")).toMatchObject({ ran: true, ok: true });
});

test("the installer skips pip when dependencies and every pinned script stand", async () => {
  mocks.spawn.mockReturnValue({ status: 0 });
  const { installMempalaceIntegration } = await import("../src/integration-check.js");
  expect(installMempalaceIntegration().find((s) => s.step === "pip-install")).toMatchObject({ ran: false, ok: true });
  expect(mocks.exec).not.toHaveBeenCalled();
});
