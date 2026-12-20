/**
 * rite-keep — the keep rite's vessel half: the house reads the cut across its owner trees (each `faces/<pet>/` and
 * `realms/<pet>/` its own git history) and spends a return of the keep lei the operator strung for that workspace.
 *
 *   K1  with no keep lei standing the rite refuses by the lei's own refusal and reads no tree;
 *   K2  with one standing it reads the trees, names the cut over the backed ones, begins the rite at that cut (the return, the
 *       tessera's guest half), and names each tree that holds no `origin` as unbacked;
 *   K3  a begin the vessel refuses refuses the keep by the vessel's code;
 *   K4  with every backed tree's tracking ref holding its commit, the keep names the standing cut and spends nothing; a new
 *       commit in a backed tree spends again, and a new commit in an unbacked one does not;
 *   K6  a name no workspace spells refuses before the line reads;
 *   K7  the command line names its workspace and reads `face=` beside it; `into=` and `accept-omissions=` read nowhere now;
 *   K8  keep-reads-the-keep-face-whoever-wears: a keep that names no face acts as the keep's face, one per house (the face whose
 *       keep lei already stands, else h0); a named `face=N` rides as named;
 *   K9  keep-names-a-lei-it-cannot-see, and a chore-gate refusal names whose act the keep carries;
 *   K10 keep-acts-as-the-keep-face-with-none-worn;
 *   K11 keep-names-its-code-once;
 *   K12 a return already spent at this cut rides again: a keep whose push refused left its tessera red at this workspace and
 *       cut, so the next keep names that tessera and spends nothing new; a red at another cut or another workspace spends.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { keepCutOf, keepTreesOf } from "@lararium/node";
import { KeepRefused, riteKeep, type KeepPorts } from "../src/rite-keep.js";
import type { RiteVerbAnswer } from "../src/rite-kukulu.js";
import { RiteUsage, keepPlan } from "../src/commands/rite.js";
import { parseArgs } from "../src/parse-args.js";
import { commitFile, git, ownerTree } from "../../lararium-node/tests/support/keep-trees-rig.js";

let root: string;
const TESSERA = "e".repeat(64), LEI = "d".repeat(64);

/** The vessel's entries, recorded; `lei` names what the keep line reads, `begin` what the begin entry answers. */
function rig(over: { lei?: Record<string, unknown>; leiOn?: Record<number, Record<string, unknown>>; begin?: RiteVerbAnswer; mount?: number | null; red?: readonly Record<string, unknown>[] } = {}) {
  const calls: string[] = [];
  let treesRead = 0;
  const lei = over.lei ?? { standing: true, reach: "wide", returnsLeft: 2, after: LEI };
  const ports: KeepPorts = {
    entry: async (verb, args) => {
      calls.push(`${verb} ${JSON.stringify(args)}`);
      // THE DOOR'S CHORE GATE: an entry asked as a face other than the daemon mount refuses, naming both. A vessel that wears
      // no face (`mount: null`) stands no gate, as a pūlama's lit set with none worn leaves it.
      const mount = over.mount === undefined ? 0 : over.mount;
      if (mount !== null && typeof args["face"] === "number" && args["face"] !== mount) return { ok: false, code: "chore-face-not-mounted", message: `chore-face-not-mounted: asked as h${String(args["face"])}, the daemon mount runs h${mount}` };
      if (verb === "lei-show") return { ok: true, output: { lei: over.leiOn !== undefined ? (over.leiOn[Number(args["face"])] ?? { standing: false, refusal: "absent", after: null }) : lei } };
      if (verb === "rite-receipts") return { ok: true, output: { receipts: [], conferre: { par: [], red: over.red ?? [] } } };
      return over.begin ?? { ok: true, output: { tessera: TESSERA, rite: "keep", lei: LEI, n: 1, begun: "b".repeat(64) } };
    },
    trees: () => { treesRead++; return keepTreesOf(root); },
  };
  return { calls, ports, treesRead: () => treesRead };
}

/** The thrown refusal itself, or an Error naming that the keep went through. */
const thrown = async <E extends Error>(run: Promise<unknown>): Promise<E> =>
  run.then(() => new Error("the keep went through") as E, (e: unknown) => e as E);
const refusal = async (run: Promise<unknown>): Promise<string> => run.then(() => "no refusal", (e: unknown) => (e instanceof KeepRefused ? e.code : `threw ${String(e)}`));

let steward: ReturnType<typeof ownerTree>, herm: ReturnType<typeof ownerTree>, wanderer: ReturnType<typeof ownerTree>;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "rite-keep-"));
  steward = ownerTree(root, "faces/steward", { origin: true });
  wanderer = ownerTree(root, "faces/wanderer");
  herm = ownerTree(root, "realms/herm", { origin: true });
});
afterEach(() => { rmSync(root, { recursive: true, force: true }); });

describe("the keep rite, vessel half", () => {
  test("K1 RED: with no keep lei standing the rite refuses by the lei's own refusal and reads no tree; CONTROL: a spent lei names its own refill", async () => {
    const r = rig({ lei: { standing: false, refusal: "absent", after: null } });
    expect(await refusal(riteKeep(r.ports, { workspace: "backup" }))).toBe("lei-absent");
    expect(r.calls).toEqual([`lei-show ${JSON.stringify({ rite: "keep", branch: "backup", face: 0 })}`]);
    expect(r.treesRead()).toBe(0);
    const spent = rig({ lei: { standing: false, refusal: "returns-spent", after: LEI, returns: 6 } });
    const said = await riteKeep(spent.ports, { workspace: "backup" }).then(() => "", (e: Error) => e.message);
    expect(said).toContain("`lares lei kui rite=keep branch=backup returns=6 face=0`");
    expect(said).not.toMatch(/[0-9a-f]{64}/);
  });

  test("K2 RED: with a lei standing the keep begins at the cut over the backed trees and names the unbacked one; CONTROL: the begin names no staged path", async () => {
    const r = rig();
    const out = await riteKeep(r.ports, { workspace: "backup" });
    const cut = keepCutOf(keepTreesOf(root));
    expect(out).toEqual({ kept: true, workspace: "backup", cut, trees: ["faces/steward", "realms/herm"], unbacked: ["faces/wanderer"], tessera: TESSERA, lei: LEI, n: 1, face: 0, faceBy: "keep" });
    expect(r.calls).toEqual([
      `lei-show ${JSON.stringify({ rite: "keep", branch: "backup", face: 0 })}`,
      `rite-receipts ${JSON.stringify({ rite: "keep", branch: "backup", face: 0 })}`,
      `rite-begin ${JSON.stringify({ rite: "keep", branch: "backup", head: cut, face: 0 })}`,
    ]);
  });

  test("K12 RED: a tessera red at this workspace and cut rides again and spends nothing; CONTROL: a red at another cut or workspace spends", async () => {
    const cut = keepCutOf(keepTreesOf(root));
    const owed = { tessera: "a".repeat(64), rite: "keep", red: "landed-absent", branch: "backup", head: cut };
    const r = rig({ red: [owed] });
    const out = await riteKeep(r.ports, { workspace: "backup" });
    expect(out).toEqual({ kept: false, standing: false, owed: owed.tessera, workspace: "backup", cut, trees: ["faces/steward", "realms/herm"], unbacked: ["faces/wanderer"], face: 0, faceBy: "keep" });
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["lei-show", "rite-receipts"]);
    for (const other of [{ ...owed, head: "f".repeat(64) }, { ...owed, branch: "elsewhere" }, { ...owed, rite: "push" }]) {
      const spends = rig({ red: [other] });
      expect((await riteKeep(spends.ports, { workspace: "backup" })).kept, JSON.stringify(other)).toBe(true);
      expect(spends.calls.map((c) => c.split(" ")[0])).toContain("rite-begin");
    }
  });

  test("K3 RED: a begin the vessel refuses refuses the keep by its code", async () => {
    const r = rig({ begin: { ok: false, code: "lei-returns-spent", message: "lei-returns-spent: this lei's returns ran out" } });
    expect(await refusal(riteKeep(r.ports, { workspace: "backup" }))).toBe("lei-returns-spent");
  });

  test("K4 RED: every backed tree pushed, the keep names the standing cut and spends nothing; CONTROL: a backed commit spends again, an unbacked one does not", async () => {
    for (const t of [steward, herm]) git(t.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    const r = rig();
    const out = await riteKeep(r.ports, { workspace: "backup" });
    expect(out).toEqual({ kept: false, standing: true, workspace: "backup", cut: keepCutOf(keepTreesOf(root)), trees: ["faces/steward", "realms/herm"], unbacked: ["faces/wanderer"], face: 0, faceBy: "keep" });
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["lei-show"]);
    commitFile(wanderer.dir, "wikis/x/x.tid", "title: x\n\nx\n");
    expect((await riteKeep(rig().ports, { workspace: "backup" })).kept).toBe(false);
    commitFile(herm.dir, "wikis/hall/hall.tid", "title: hall\n\nthe hall\n");
    expect((await riteKeep(rig().ports, { workspace: "backup" })).kept).toBe(true);
  });

  test("K13 RED: under a standing lei a keep that moves begins nothing and reads no receipt; CONTROL: trees all pushed read standing", async () => {
    const lei = { standing: true, reach: "standing", returnsLeft: null, after: LEI };
    const r = rig({ lei });
    const out = await riteKeep(r.ports, { workspace: "backup" });
    expect(out).toMatchObject({ kept: false, standing: false, granted: true, trees: ["faces/steward", "realms/herm"], face: 0 });
    expect(r.calls.map((c) => c.split(" ")[0])).toEqual(["lei-show"]);
    for (const t of [steward, herm]) git(t.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
    expect(await riteKeep(rig({ lei }).ports, { workspace: "backup" })).toMatchObject({ kept: false, standing: true, granted: true });
  });

  test("K6 RED: a malformed workspace name refuses before the line reads", async () => {
    const r = rig();
    expect(await refusal(riteKeep(r.ports, { workspace: "../backup" }))).toBe("keep-workspace-malformed");
    expect(await refusal(riteKeep(r.ports, { workspace: "Backup" }))).toBe("keep-workspace-malformed");
    expect(r.calls).toEqual([]);
  });

  test("K7 RED: a keep line that names no workspace refuses with usage; CONTROL: the workspace and the face read, and into= or accept-omissions= ride nowhere", () => {
    const plan = (...argv: string[]) => keepPlan(parseArgs(["rite", "keep", ...argv]));
    expect(() => plan()).toThrow(RiteUsage);
    expect(() => plan("workspace=backup", "face=x")).toThrow(RiteUsage);
    expect(plan("workspace=backup")).toEqual({ workspace: "backup" });
    expect(plan("workspace=backup", "face=1")).toEqual({ workspace: "backup", face: 1 });
  });

  test("K8 keep-reads-the-keep-face: the face whose keep line stands acts on every entry, else h0; a named face rides as named", async () => {
    const STANDING = { standing: true, reach: "wide", returnsLeft: 3, tip: LEI };
    const r = rig({ leiOn: { 1: STANDING }, mount: 1 });
    const out = await riteKeep({ ...r.ports, houseFaces: async () => ({ open: [0, 1], shut: [] }) }, { workspace: "backup" });
    expect(out).toMatchObject({ kept: true, face: 1, faceBy: "keep" });
    expect(r.calls[0]).toBe(`lei-show ${JSON.stringify({ rite: "keep", branch: "backup", face: 0 })}`);
    expect(r.calls.slice(1).map((c) => c.split(" ")[0])).toEqual(["lei-show", "rite-receipts", "rite-begin"]);
    expect(r.calls.slice(1).every((c) => c.includes('"face":1'))).toBe(true);
    const zero = rig({ leiOn: { 0: STANDING } });
    expect(await riteKeep({ ...zero.ports, houseFaces: async () => ({ open: [1, 0], shut: [] }) }, { workspace: "backup" })).toMatchObject({ face: 0, faceBy: "keep" });
    expect(zero.calls.filter((c) => c.startsWith("lei-show"))).toHaveLength(1);
    const named = rig({ mount: 2 });
    expect(await riteKeep({ ...named.ports, houseFaces: async () => ({ open: [0, 1, 2], shut: [] }) }, { workspace: "backup", face: 2 })).toMatchObject({ face: 2, faceBy: "named" });
    expect(named.calls[0]).toBe(`lei-show ${JSON.stringify({ rite: "keep", branch: "backup", face: 2 })}`);
  });

  test("K9 keep-names-a-lei-it-cannot-see, and the chore gate names whose act the keep is", async () => {
    const shut = rig({ leiOn: {} });
    const a = await thrown<Error>(riteKeep({ ...shut.ports, houseFaces: async () => ({ open: [0], shut: [2] }) }, { workspace: "backup" }));
    expect(a.message).toMatch(/a keep lei may stand on a face not open \(h2\)/);
    expect(a.message).toMatch(/lares rite keep face=N/);
    const gated = rig({ leiOn: {} });
    const b = await thrown<Error>(riteKeep({ ...gated.ports, houseFaces: async () => ({ open: [0, 1], shut: [] }) }, { workspace: "backup" }));
    expect(b.message).toMatch(/a keep lei may stand on a face not read \(h1\)/);
    const seat = rig({ mount: 0 });
    const c = await thrown<KeepRefused>(riteKeep({ ...seat.ports, houseFaces: async () => ({ open: [0, 1], shut: [] }) }, { workspace: "backup", face: 1 }));
    expect(c).toMatchObject({ code: "chore-face-not-mounted" });
    expect(c.message).toMatch(/the keep belongs to the operator's hand/);
    const none = rig({ leiOn: {} });
    await expect(riteKeep({ ...none.ports, houseFaces: async () => ({ open: [0], shut: [] }) }, { workspace: "backup" })).rejects.toThrow(/lares lei kui rite=keep branch=backup returns=<n> face=0/);
  });

  test("K10 keep-acts-as-the-keep-face-with-none-worn: the face whose lei stands acts on every entry, else h0", async () => {
    const STANDING = { standing: true, reach: "wide", returnsLeft: 3, tip: LEI };
    const lit = async () => ({ open: [0, 1, 2], shut: [] });
    const r = rig({ leiOn: { 2: STANDING }, mount: null });
    expect(await riteKeep({ ...r.ports, houseFaces: lit }, { workspace: "backup" })).toMatchObject({ kept: true, face: 2, faceBy: "keep" });
    expect(r.calls.slice(0, 3)).toEqual([0, 1, 2].map((f) => `lei-show ${JSON.stringify({ rite: "keep", branch: "backup", face: f })}`));
    expect(r.calls.slice(3).map((c) => c.split(" ")[0])).toEqual(["rite-receipts", "rite-begin"]);
    const none = rig({ leiOn: {}, mount: null });
    await expect(riteKeep({ ...none.ports, houseFaces: lit }, { workspace: "backup" })).rejects.toThrow(/lares lei kui rite=keep branch=backup returns=<n> face=0/);
  });

  test("K11 keep-names-its-code-once", async () => {
    const seat = rig({ mount: 0 });
    const c = await thrown<KeepRefused>(riteKeep({ ...seat.ports, houseFaces: async () => ({ open: [0, 1], shut: [] }) }, { workspace: "backup", face: 1 }));
    expect(c.message).toMatch(/^chore-face-not-mounted: asked as h1/);
    expect(c.message).not.toMatch(/chore-face-not-mounted: chore-face-not-mounted/);
    expect(new KeepRefused("keep-workspace-malformed", "a name").message).toBe("keep-workspace-malformed: a name");
    expect(new KeepRefused("vessel-locked", "vessel-locked: run `lares wear`").message).toBe("vessel-locked: run `lares wear`");
  });
});
