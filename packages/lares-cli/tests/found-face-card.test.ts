import { seatSuiteWard } from "./support/scratch-custody-setup.js";
// This suite stands as the person at the terminal: its ward acts ask the suite's person (seat-harness#/the-ward).
seatSuiteWard();
import { afterEach, beforeEach, describe, test, expect, vi } from "vitest";
vi.mock("../src/sealed-act-door.js", () => import("./support/node-holder-door.js"));
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cmdFound } from "../src/commands/found.js";
import { cmdPersona, setFaceCardPrompt } from "../src/commands/persona.js";
import type { ParsedArgs } from "../src/parse-args.js";
import { listPersonaRosterLines, recoveryContactOffer, seatFaceCard } from "@lararium/node";
import { coldKeySeedFromCode } from "@lararium/mesh/cold-key-card";
import { faceFromCard, faceInception } from "@lararium/mesh/face-card";


const saved: Record<string, string | undefined> = {};
const env = (key: string, value: string | undefined): void => {
  saved[key] = process.env[key];
  if (value === undefined) delete process.env[key]; else process.env[key] = value;
};

const found = (flags: Record<string, boolean>, options: Record<string, string> = { name: "veil-one" }): ParsedArgs =>
  ({ command: "found", positional: [], options, flags: { json: true, ...flags } });

describe("one card grows every face a founding names", () => {
  let root: string;
  const outputs: string[] = [];
  const wire: string[] = [];
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "lares-face-card-"));
    env("LAR_ROOT", root);
    outputs.length = 0; wire.length = 0;
    vi.spyOn(console, "log").mockImplementation((line) => { outputs.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation((line) => { outputs.push(String(line)); });
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { wire.push(String(chunk)); return true; });
    cpSync(join(import.meta.dirname, "..", "..", "..", "genesis"), join(root, "genesis"), { recursive: true });
    // A STAGED root (the card's read-back stands in).
    writeFileSync(join(root, ".lar-test-scratch"), "");
    // The command seats its own ceremony here, in place of the suites' house card.
    seatFaceCard(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    rmSync(root, { recursive: true, force: true });
  });

  test("persona zero's founding prints one card, and every face it names grows from that card", async () => {
    expect(await cmdFound(found({ hearth: true }, { name: "veil-one", faces: "veil-two" }))).toBe(0);
    const cards = (JSON.parse(wire.join("").trim().split("\n").at(-1)!) as { data: { cards: Array<{ chair: string; code: string }> } }).data.cards.filter((c) => c.chair === "your face card");
    expect(cards).toHaveLength(1);
    const seed = coldKeySeedFromCode(cards[0]!.code);
    const roster = await listPersonaRosterLines();
    expect(roster.map((l) => l.verifyingKey)).toEqual([(await faceFromCard(seed, 0)).root.verifyingKey, (await faceFromCard(seed, 1)).root.verifyingKey]);

    // THE CARD SIGNS THE FIRST RECOVERY CONTACTS. Another person's card refuses by name; the face's own card enrols.
    const { prefix } = faceInception(await faceFromCard(seed, 1));
    const offers = (await Promise.all([1, 2, 3].map(() => recoveryContactOffer(prefix)))).map((o) => o.offer);
    const enrol = (): Promise<number> => cmdPersona({ command: "persona", positional: ["recovery-contact", "enrol", "1", ...offers], options: {}, flags: { json: true } });
    setFaceCardPrompt(async () => new Uint8Array(32).fill(9));
    outputs.length = 0; wire.length = 0;
    expect(await enrol()).not.toBe(0);
    expect([...outputs, ...wire].join("\n")).toContain("card-another-face");
    setFaceCardPrompt(async () => new Uint8Array(seed));
    wire.length = 0;
    expect(await enrol(), wire.join("")).toBe(0);
    expect(JSON.parse(wire.join("").trim().split("\n").at(-1)!)).toMatchObject({ data: { handleIndex: 1, prefix, recoveryContacts: 3, seq: 1 } });
  });
});
