/**
 * persona-new-at-the-keeper — UNDER A PŪLAMA THE VESSEL NEVER SEES A ROUTE: `persona new N` for a face no custody stands for refuses
 * on the vessel's side before any route gets gathered, and names the keeper's road (`tools/lares-container.sh persona new N`, which
 * founds the face at the keeper first). Outside a pūlama the same verb gathers the face's route as before (not driven here).
 */
import { afterEach, beforeEach, expect, test } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { routeForPersonaNew } from "../src/commands/persona.js";

const saved: Record<string, string | undefined> = {};
const setEnv = (k: string, v: string | undefined): void => { if (!(k in saved)) saved[k] = process.env[k]; if (v === undefined) delete process.env[k]; else process.env[k] = v; };
let root = "";
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-pn-keeper-"));
  writeFileSync(join(root, ".lar-test-scratch"), "");
  setEnv("LAR_ROOT", root);
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  for (const k of Object.keys(saved)) delete saved[k];
  rmSync(root, { recursive: true, force: true });
});

test("a face no custody stands for refuses on a pūlama's vessel and names the keeper's road, before any route", async () => {
  setEnv("LAR_PULAMA_SOCKET", "/pulama/socket/pulama.sock");
  await expect(routeForPersonaNew(2, { reading: "vessel", unlocked: true, composing: false })).rejects.toThrow(/founds at the pūlama.*persona new 2 name=<pet>/);
});
