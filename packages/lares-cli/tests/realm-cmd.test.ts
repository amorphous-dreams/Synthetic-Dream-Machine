/**
 * realm-cmd — `lares realm`: a realm's pet name decides where its wikis rest (operator rulings 2026-11-19: "The filepath for
 * realms should include their 'pet-name' to match faces."; every realm carries a pet name, so nothing waits). The verb, then the
 * thing acted on, then `--to` its destination. Local alone: the label rests at `config/realm-labels/<pet>.json`.
 *
 *   RC1 `realm move <slug> --to <pet>` names the realm where none wears the pet name and gathers the wiki, recording the canon
 *       `realm list` reads it back; a move that empties a label drops it and says so
 *   RC2 refusals by name: a bad pet name, a face's pet name, an unknown realm to rename; a missing `--to` or a stray word
 *       refuses as usage naming the corrected form; the retired `name` refuses (no alias)
 *   RC3 THE RENAME MOVE: `realm rename <cur> --to <new>` moves `realms/<cur>/` to `realms/<new>/` in one rename (its one tree with
 *       it) at once while no vessel answers;
 *       while one does, the label moves and the folder waits for the vessel's next lock or re-stand, and the line says so
 *   RC5 the help: `realm` stands in the table with its accepts entry, and the top-level list keeps its 66-line ceiling
 *   RC6 `realm list` reads a label whose slug the catalog holds no entry for as `(no wiki stands here)`; a catalogued one draws no note
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ensureRealmLabel, nameRealm, placeInRealm, readRealmLabels, writeFaceLabel } from "@lararium/node";
import { folderMarksBytes } from "@lararium/mesh/wiki-folder";
import { cmdRealm, type RealmDoors } from "../src/commands/realm.js";
import { COMMANDS, dispatch } from "../src/bin/lares.js";
import { heldWords } from "../src/commands/realm-doors.js";
import type { ParsedArgs } from "../src/parse-args.js";

let p: string;
let said: string[];
let live: boolean;
let doors: RealmDoors;
let acts: [string, Record<string, unknown>][];
let known: { id: string; word: string }[] | null;
beforeEach(() => {
  p = mkdtempSync(join(tmpdir(), "lar-realm-cmd-"));
  said = []; live = false; acts = []; known = null;
  doors = {
    realms: async () => known,
    act: async (verb, ask) => { acts.push([verb, ask]); return live ? { ok: true, output: {}, error: null } : { ok: false, output: {}, error: "no vessel answers" }; },
    projections: () => p,
    seat: async () => ({ house: live ? "seated" : "asleep" }),
    wikis: async () => (live ? ["notes", "elyncia"] : null),
    out: (l) => { said.push(l); },
    err: (l) => { said.push(l); },
  };
});
afterEach(() => { rmSync(p, { recursive: true, force: true }); vi.restoreAllMocks(); });

const args = (positional: string[], options: Record<string, string> = {}): ParsedArgs => ({ command: "realm", positional, options, flags: { json: false } });
const run = (positional: string[], options: Record<string, string> = {}): Promise<number> => cmdRealm(args(positional, options), doors);

describe("lares realm", () => {
  test("a wiki a sibling face shares reads as standing, by the name its maker published, though it runs under an id", () => {
    expect(heldWords([{ slug: "elyncia" }, { slug: "notes-0123456789", word: "notes", maker: "x" }, null])).toEqual(["elyncia", "notes-0123456789", "notes"]);
  });

  test("RC6 list names a label whose slug the catalog holds no entry for as `(no wiki stands here)`; a catalogued slug draws no note", async () => {
    ensureRealmLabel(p, "works");     // an orphan label: no wiki in the catalog
    ensureRealmLabel(p, "elyncia");   // a real wiki the catalog names
    live = true;
    expect(await run(["list"])).toBe(0);
    const lines = said.join("\n").split("\n");
    expect(lines.find((l) => l.includes("wiki works")), "the orphan says no wiki stands").toContain("(no wiki stands here)");
    expect(lines.find((l) => l.includes("wiki elyncia")), "a catalogued wiki draws no note").not.toContain("(");
    said = []; live = false;
    expect(await run(["list"])).toBe(0);
    expect(said.join("\n"), "no vessel answers the catalog: nothing reads as absent").not.toContain("(no wiki stands here)");
  });

  test("RC1 move names the realm, gathers the wiki, drops the label it empties; list reads it back", async () => {
    ensureRealmLabel(p, "notes");   // the default every realm carries: its slug
    live = true;
    expect(await run(["move", "notes"], { to: "Garden" })).toBe(0);
    expect(readRealmLabels(p)).toEqual([{ schema: "lar-realm-label", petName: "Garden", realms: [{ slug: "notes" }], bags: ["notes"] }]);
    expect(said.join("\n")).toMatch(/the realm "notes" holds no wiki now, so its label leaves/);
    said = [];
    expect(await run(["list"])).toBe(0);
    expect(said.join("\n")).toContain("Garden");
    expect(said.join("\n")).toContain(join(p, "realms", "Garden", "wikis", "notes"));
    expect(await run(["move", "notes"], { to: "Garden" })).toBe(0);
    expect(readRealmLabels(p)).toHaveLength(1);
  });

  test("RC2 refuses by name, and usage names the corrected form", async () => {
    writeFaceLabel({ relation: "00000000-0000-4000-8000-000000000001", petname: "Heron", handleIndex: 0 }, p);
    expect(await run(["move", "notes"], { to: "a/b" })).toBe(1);
    expect(said.join("\n")).toMatch(/realm-name-separator/);
    expect(await run(["move", "notes"], { to: "heron" })).toBe(1);
    expect(said.join("\n")).toMatch(/realm-name-face/);
    expect(await run(["rename", "Nowhere"], { to: "Garden" })).toBe(1);
    expect(said.join("\n")).toMatch(/realm-unnamed/);
    const err: string[] = [];
    vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
    expect(await run(["rename", "notes"])).toBe(2);
    expect(err.join("\n")).toContain("lares realm rename <current pet> to=<new pet>");
    expect(await run(["move", "notes"])).toBe(2);
    expect(err.join("\n")).toContain("lares realm move <wiki slug> to=<realm pet>");
    expect(await run(["list", "stray"])).toBe(2);
    expect(await run(["name", "Garden"]), "no alias for the retired verb").toBe(2);
    expect(await run(["add", "Garden", "notes"]), "no alias for the retired verb").toBe(2);
  });

  test("RC2b a name another realm wore asks first at both doors, and yes=true takes it", async () => {
    placeInRealm(p, nameRealm(p, "cooking").label.petName, { slug: "soup" }); nameRealm(p, "kitchen", { from: "cooking" });
    nameRealm(p, "stew"); placeInRealm(p, "stew", { slug: "pots" });
    expect(await run(["rename", "stew"], { to: "cooking" })).toBe(1);
    expect(said.join("\n")).toMatch(/realm-name-worn-before.*"kitchen" wore the name "cooking" before/s);
    expect(await run(["move", "pots"], { to: "cooking" })).toBe(1);
    const yes = { ...args(["rename", "stew"], { to: "cooking" }), flags: { json: false, yes: true } } as ParsedArgs;
    expect(await cmdRealm(yes, doors)).toBe(0);
  });

  test("RC3 a rename moves the folder at once while no vessel answers, and at the vessel's next quiet point while one does", async () => {
    await run(["move", "notes"], { to: "Garden" });
    mkdirSync(join(p, "realms", "Garden", "wikis", "notes", ".git"), { recursive: true });
    live = true;
    expect(await run(["rename", "Garden"], { to: "Orchard" })).toBe(0);
    expect(said.join("\n")).toMatch(/moves at the vessel's next lock or re-stand/);
    expect(readRealmLabels(p).map((l) => l.petName)).toEqual(["Orchard"]);
    expect(existsSync(join(p, "realms", "Garden", "wikis", "notes")), "never half-moved: it stands whole where it stood").toBe(true);
    live = false;
    said = [];
    expect(await run(["rename", "Orchard"], { to: "Grove" })).toBe(0);
    expect(said.join("\n")).toContain(`moved ${join(p, "realms", "Garden")} -> ${join(p, "realms", "Grove")}`);
    expect(existsSync(join(p, "realms", "Grove", "wikis", "notes", ".git"))).toBe(true);
    expect(existsSync(join(p, "realms", "Garden"))).toBe(false);
  });

  test("RC4 a wiki with a page in its face's book moves and renames by that page alone; with no vessel up, nothing turns", async () => {
    const relation = "1b1b1b1b-0000-4000-8000-000000000001", id = `id-${"b".repeat(26)}`, realm = `id-${"c".repeat(26)}`;
    writeFaceLabel({ relation, petname: "Heron", handleIndex: 0 }, p); ensureRealmLabel(p, "notes");
    mkdirSync(join(p, "config", "folder-marks"), { recursive: true }); writeFileSync(join(p, "config", "folder-marks", `${relation}.json`), folderMarksBytes(relation, [{ id, word: "notes" }]));
    const labels = readRealmLabels(p);
    expect(await run(["move", "notes"], { to: "play" })).toBe(1); expect(said.join("\n")).toMatch(/nothing moved.*needs the house up/s);
    live = true; known = [{ id: realm, word: "notes" }];
    expect(await run(["move", "notes"], { to: "play" })).toBe(0); expect(await run(["rename", "notes"], { to: "atelier" })).toBe(0);
    expect(acts.slice(1)).toEqual([["init-wiki", { slug: id, word: "notes", "new-realm": "play", move: "yes" }], ["tiddler-put", { recipe: "default", bag: "personal", title: `$:/lares/names/${realm}`, fields: { caption: "atelier" } }]]);
    known = null; expect(await run(["rename", "notes"], { to: "atelier" })).toBe(1); expect(acts.length).toBe(3);
    expect(readRealmLabels(p), "the vessel turns the labels, never this line").toEqual(labels);
  });

  test("RC5 the help keeps its entry: one line for the door on the list, depth on the unfold", async () => {
    const entry = COMMANDS.find((c) => c.name === "realm");
    expect(entry).toBeDefined();
    // The realm door flipped to its carriers (comms landings 10 + 23): its words render through the wiki; the contact walk's
    // `help` door reads that every verb its table answers routes to a carrier.
    const out: string[] = [];
    vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await dispatch(["help"])).toBe(0);
    // Progressive display retires the screen budget: the list's rung names the door on one line, and `lares help realm` unfolds it.
    expect(out.join("\n").split("\n").filter((l) => /^\s+(✍ )?realm\s/.test(l))).toHaveLength(1);
  });
});
