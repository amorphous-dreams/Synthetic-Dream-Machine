/**
 * a-locked-face-keeps-its-place — ANA'S RENAMED FACE RESTS LOCKED as she makes a new one by the name it first had. One name takes one
 * place on her card, and a locked face shows its keys to nobody: do two faces of one house then grow from one set of keys?
 */
import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its ward acts ask the suite's person (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdFound } from "../src/commands/found.js";
import { cmdPersona } from "../src/commands/persona.js";
import { setFaceCardPrompt } from "../src/face-card-prompt.js";
import { listPersonaRosterLines, seatedCustody, seatFaceCard } from "@lararium/node";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { faceForFounding, faceWords } from "@lararium/mesh/face-card";

const CARD = new Uint8Array(32).fill(23);
/** What Ana's paper holds: each face by the name she first gave it, its three words and its root. */
const onPaper = async (index: number, name: string) => {
  const face = await faceForFounding(CARD, { index, name }, []);
  return { words: faceWords(face), root: face.root.verifyingKey };
};

describe("a face that rests locked keeps its place on the card", () => {
  let root: string, before: string | undefined, says: boolean;
  const heard: string[] = [], asked: string[] = [];
  const all = (): string => heard.join("");
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "lares-paper-"));
    before = process.env["LAR_ROOT"];
    process.env["LAR_ROOT"] = root;
    heard.length = 0; asked.length = 0; says = true;
    for (const out of [process.stdout, process.stderr]) vi.spyOn(out, "write").mockImplementation((chunk: unknown) => { heard.push(String(chunk)); return true; });
    for (const say of ["log", "error", "warn"] as const) vi.spyOn(console, say).mockImplementation((...line) => { heard.push(`${line.join(" ")}\n`); });
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
    writeFileSync(join(root, ".lar-test-scratch"), "");
    seatFaceCard(null);
    setFaceCardPrompt(async () => coldKeyCode(CARD), async (question) => { asked.push(question); return says; });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    if (before === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = before;
    rmSync(root, { recursive: true, force: true });
  });

  /** The first face of a clean device, off the kept card. */
  const first = (name: string): Promise<number> => cmdFound({ command: "found", positional: [], options: { name }, flags: { hearth: true, card: true } });
  const face = (index: number, name: string): Promise<number> => cmdPersona({ command: "persona", positional: ["new", String(index)], options: { name }, flags: {} });
  const roots = async (): Promise<string[]> => (await listPersonaRosterLines()).map((line) => line.verifyingKey);

  test("a renamed face rests locked, and a new face takes its first name: the new one grows keys of its own, or nothing lands", async () => {
    const garden = await onPaper(1, "garden");
    expect(await first("ana"), all()).toBe(0);
    expect(await face(1, "garden"), all()).toBe(0);
    expect(await face(1, "orchard"), all()).toBe(0);
    expect((await roots())[1], "CONTROL: the renamed face keeps its keys").toBe(garden.root);
    await seatedCustody()!.lockFace((await seatedCustody()!.faceStanding({ ordinal: 1 }))!.custodyId);
    heard.length = 0;
    const code = await face(2, "garden"), read = all();
    const grew = (await listPersonaRosterLines()).filter((line) => line.verifyingKey === garden.root);
    expect(grew, `answered ${code}: a second face stands on the locked one's keys. She read:\n${read}`).toEqual([]);
  });
});
