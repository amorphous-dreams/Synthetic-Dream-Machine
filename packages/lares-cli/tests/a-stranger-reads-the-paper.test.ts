/**
 * a-stranger-reads-the-paper — ANA HOLDS HER PAPER AND A CLEAN DEVICE, and types what a person types. Each case runs the real
 * `found` and `persona new` commands over a scratch house; a stand-in types the card and answers the one yes-or-no question.
 *
 *   S1a  she names her second face first: the clean house grows her first face under that name. Does anything say so?
 *   S1b  CONTROL: the road back from there. She gives the first face its own name again, and the second comes back.
 *   S2   she types the name she gave later: other words than her paper holds, a no lands nothing, the first name lands the face
 *   S3   a second device that never held the face makes one by the same name: the same keys grow. Does anything name the other device?
 *   S3b  the laptop then offers its own garden: the join refuses, both devices' words stay, and no request rests
 *   S3c  the same offer while the garden made here rests locked: does the join still refuse?
 *   S4   she renamed a face, and gives its first name to a new one: the paper then holds one name twice, with two sets of words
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
import { listPersonaRosterLines, runFleetJoinRequest, seatedCustody, seatFaceCard } from "@lararium/node";
import { coldKeyCode } from "@lararium/mesh/cold-key-card";
import { faceForFounding, faceInception, faceWords } from "@lararium/mesh/face-card";
import { composeFleetJoinOffer } from "@lararium/mesh/fleet-join";

const CARD = new Uint8Array(32).fill(23);
/** What Ana's paper holds: each face by the name she first gave it, its three words and its root. */
const onPaper = async (index: number, name: string) => {
  const face = await faceForFounding(CARD, { index, name }, []);
  return { words: faceWords(face), root: face.root.verifyingKey };
};

describe("a person with the paper and a clean device", () => {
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

  test("S1a a second face named first grows the first face's keys, and the person hears so", async () => {
    const ana = await onPaper(0, "ana"), garden = await onPaper(1, "garden");
    expect(await first("garden"), all()).toBe(0);
    const grew = await roots();
    expect(grew, "CONTROL: the first face takes place 0 under any name").toEqual([ana.root]);
    expect(grew).not.toContain(garden.root);
    // Any one of these would tell her: the first face's own words, or a plain word that this one came first.
    expect(all().includes(ana.words) || /first face/i.test(all()), `she typed "garden", got the face her paper calls "ana", and read:\n${all()}`).toBe(true);
  });

  test("S1b CONTROL the road back: the first face takes its own name again, then the second comes back by its own", async () => {
    const ana = await onPaper(0, "ana"), garden = await onPaper(1, "garden");
    expect(await first("garden"), all()).toBe(0);
    heard.length = 0;
    expect(await face(1, "garden"), "a second face by the name the first one wears").not.toBe(0);
    const refused = all();
    expect(await roots()).toEqual([ana.root]);
    expect(await face(0, "ana"), all()).toBe(0);
    expect(await face(1, "garden"), all()).toBe(0);
    expect(await roots()).toEqual([ana.root, garden.root]);
    expect(refused).toMatch(/garden/);
  });

  test("S2 the later name shows other words than the paper; a no lands nothing, and the first name brings the face back", async () => {
    const garden = await onPaper(1, "garden"), orchard = await onPaper(1, "orchard");
    expect(await first("ana"), all()).toBe(0);
    heard.length = 0; says = false;
    expect(await face(1, "orchard")).not.toBe(0);
    const read = all();
    expect(read).toContain(`orchard: ${orchard.words}`);
    expect(read).not.toContain(garden.words);
    expect(read).toMatch(/Other words mean you typed the name another way/);
    expect(read).toMatch(/name on your paper/);
    expect(await roots()).toHaveLength(1);
    says = true; heard.length = 0;
    expect(await face(1, "garden"), all()).toBe(0);
    expect(all()).toContain(`garden: ${garden.words}`);
    expect((await roots())[1]).toBe(garden.root);
  });

  test("S3 a device that never held the face grows its very keys by the same name, and the person hears to join from the device that holds it", async () => {
    const garden = await onPaper(1, "garden");
    expect(await first("ana"), all()).toBe(0);
    heard.length = 0;
    expect(await face(1, "garden"), all()).toBe(0);
    expect((await roots())[1], "CONTROL: the laptop's own garden, key for key").toBe(garden.root);
    // The browser says this at the same step ("If another device of yours still holds a face by this name, decline and join from there").
    expect(all(), "she reads her paper's own words, says yes, and founds the laptop's face apart from it").toMatch(/another device|other device|join/i);
  });

  /** What the laptop offers a joining device for its own garden: the same root off the same card, a group of its own. */
  const laptopsGarden = async (name = "garden") => composeFleetJoinOffer({ personaGroup: "0xb7f1c2a9d4e60383", rootKey: (await onPaper(1, name)).root, scopes: [] });
  const joining = async (name?: string): Promise<string> => runFleetJoinRequest({ offer: await laptopsGarden(name) }).then(() => "a request stands", (err: Error) => err.message);

  test("S3b the laptop's garden meets the one made here: the join refuses, and says the words on each device stay", async () => {
    expect(await first("ana"), all()).toBe(0);
    expect(await face(1, "garden"), all()).toBe(0);
    expect(await joining()).toMatch(/face-founded-here.*stay safe.*Copy the pages/);
    expect(await joining("work"), "CONTROL: a face this device never made joins").toBe("a request stands");
  });

  test("S3c the garden made here rests locked: the join refuses, or says it could not compare", async () => {
    expect(await first("ana"), all()).toBe(0);
    expect(await face(1, "garden"), all()).toBe(0);
    await seatedCustody()!.lockFace((await seatedCustody()!.faceStanding({ ordinal: 1 }))!.custodyId);
    expect((await listPersonaRosterLines()).length, "CONTROL: the garden stands here, locked").toBe(1);
    heard.length = 0;
    const answer = await joining();
    expect(`${answer}\n${all()}`).toMatch(/face-founded-here|locked/);
  });

  test("S4 a new face takes the first name of one she renamed: she hears that her paper holds that name already", async () => {
    const garden = await onPaper(1, "garden"), old = await faceForFounding(CARD, { index: 1, name: "garden" }, []);
    const second = faceWords(await faceForFounding(CARD, { index: 2, name: "garden" }, [{ personaKelPrefix: faceInception(old).prefix }]));
    expect(await first("ana"), all()).toBe(0);
    expect(await face(1, "garden"), all()).toBe(0);
    expect(await face(1, "orchard"), all()).toBe(0);
    heard.length = 0;
    expect(await face(2, "garden"), all()).toBe(0);
    expect(all(), "CONTROL: two faces, one name, two sets of words").toContain(`garden: ${second}`);
    expect(second).not.toBe(garden.words);
    // With the card alone, "garden" reads the first garden's words. The second one answers only while the first already stands here.
    expect(all(), "the paper now holds garden twice, and the second comes back only after the first").toMatch(/already|twice|another face|orchard/i);
  });
});
