/**
 * share-cmd — `lares bag share` / `lares wiki share`: one entry per slug over face keys, written through to
 * config/share.tid, set in the control document and landed by the operator's hand; `--list` reads the one resolver.
 *
 *   SH1 — an entry writes to the file (hN and a pet-name turn into the face's key), then share-set and share-apply ride in that order
 *   SH2 — no vessel standing: the file alone takes the entry, and the line says the next boot reconciles it
 *   SH3 — `--list` prints each entry's resolved readers and writers, and names a word no face carries
 *   SH3b — `--list json=true` prints each entry as written (`*`, an unheld pet-name, workspace, owner, note kept) beside the resolver
 *   SH4 — a filter operator refuses by name and writes nothing
 *   SH6 — an entry of the other kind standing for the slug refuses `share-kind-standing`, writes nothing and rides no verb;
 *         `--remove` unshares the entry (file and control document), and the other kind then shares
 *   SH14 — a share that founds the working layer writes the realm id back to its realm label; `realm list` reads it (weld)
 *   SH15 — a realm label write that fails names itself on stderr and never aborts the share or its owner write-back
 */
import { afterAll, describe, expect, test } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseShareFile, resolveShare, serializeShareFile, type ShareFace } from "@lararium/mesh/share-config";
import { cmdShare, faceKeysOf, seatsElsewhereLines, shareListJson, shareListLines } from "../src/commands/share-cmd.js";
import { demotedLine, landShares, matchlessLine, readBackOnExpiry, unhandedLine, type ShareDoors, renameInShares } from "../src/share-doors.js";
import { OutcomeUnknown, type ReceiptAnswer } from "../src/local-connector.js";
import { nameRealm, placeInRealm, writeFaceLabel } from "@lararium/node";
import { bagUri } from "@lararium/mesh/lar-uris";

/** Three faces and the key each one's log pins; a file and an entry hold the keys, a line types the words. */
const [HUMAN, ENGINEER, REFEREE] = ["0a0a0a0a-0000-4000-8000-000000000000", "1b1b1b1b-0000-4000-8000-000000000001", "2c2c2c2c-0000-4000-8000-000000000002"] as const;
const FACES: ShareFace[] = [{ handleIndex: 0, petname: "joshua-fontany", key: HUMAN }, { handleIndex: 1, petname: "joshua-fontany-engineer", key: ENGINEER }, { handleIndex: 2, petname: "the referee", key: REFEREE }];

const SCRATCH: string[] = [];
afterAll(() => { for (const d of SCRATCH) rmSync(d, { recursive: true, force: true }); });

function fake(opts: { vessel?: boolean; file?: string | null; applied?: Record<string, unknown>; seat?: boolean; unread?: boolean; refuseSet?: boolean } = {}) {
  let file: string | null = opts.file ?? null;
  const projections = mkdtempSync(join(tmpdir(), "lar-share-cmd-"));
  SCRATCH.push(projections);
  const verbs: Array<{ name: string; args: Record<string, unknown> }> = [];
  const out: string[] = [], err: string[] = [];
  const doors: ShareDoors = {
    faces: async () => FACES,
    file: { read: () => file, write: (t) => { file = t; } },
    verb: async (name, args) => { verbs.push({ name, args }); if (opts.refuseSet === true && name === "share-set") throw new Error("share-needs-hand: refused"); return opts.vessel === false ? null : (name === "share-apply" ? opts.applied ?? { granted: 1, pending: 1, waiting: [] } : { ok: true }); },
    out: (l) => out.push(l), err: (l) => err.push(l),
    hand: () => (opts.seat === true ? { refusal: "hand-act-only" } : opts.unread === true ? { refusal: "hand-unattested" } : { admit: "hand" }),
    projections: () => projections,
  };
  return { doors, verbs, out, err, file: () => file, projections };
}
const args = (positional: string[], options: Record<string, string> = {}, flags: Record<string, boolean> = {}) => ({ command: "bag", positional, options, flags });

describe("the share door keeps the file with the door", () => {
  test("W1 — a refusing share-set leaves the file bytes as they were", async () => {
    const seeded = fake();
    await cmdShare("bag", seeded.doors)(args(["notes"], { read: "h1" }));
    const before = seeded.file();
    const f = fake({ file: before, refuseSet: true });
    await expect(cmdShare("bag", f.doors)(args(["notes"], { read: "h2", write: "h2" }))).rejects.toThrow(/share-needs-hand/);
    expect(f.file(), "the refusal wrote nothing").toBe(before);
  });

  test("W1 — a seat-marked run writes nothing, asks the vessel nothing, and names the terminal cure", async () => {
    const f = fake({ seat: true });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1" }))).toBe(1);
    expect(f.file()).toBeNull();
    expect(f.verbs).toEqual([]);
    expect(f.err.join("\n")).toMatch(/share-needs-hand: hand-act-only: .*`lares bag share notes …` on their own terminal/);
    const g = fake({ seat: true, file: null });
    expect(await cmdShare("bag", g.doors)(args(["notes"], {}, { remove: true }))).toBe(1);
    expect(g.verbs).toEqual([]);
    expect(await cmdShare("bag", g.doors)(args([], {}, { list: true })), "a read stays open to a seat").toBe(0);
  });

  test("RED: W1 — a run whose chain reads nothing writes nothing either: the gate reads the chain, never the mark alone", async () => {
    const f = fake({ unread: true });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1" }))).toBe(1);
    expect(f.file()).toBeNull();
    expect(f.verbs).toEqual([]);
    expect(f.err.join("\n")).toMatch(/share-needs-hand: hand-unattested: /);
  });
});

describe("the share door", () => {
  test("SH1 — an entry writes through, then share-set and share-apply ride", async () => {
    const f = fake();
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1 h2", write: "joshua-fontany", note: "for the walk" }))).toBe(0);
    const [entry] = parseShareFile(f.file()!);
    expect(entry).toEqual({ slug: "notes", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: HUMAN, note: "for the walk" });
    expect(f.verbs.map((v) => v.name)).toEqual(["share-set", "share-apply"]);
    expect(f.verbs[1]!.args["faces"]).toEqual(FACES);
    expect(f.out.join("\n")).toMatch(/landed: 1 grant\(s\); 1 wait for a shut face/);
  });

  test("RED: household scope by default: the landing names every realm wiki the house's labels hold (`household`)", async () => {
    const f = fake();
    nameRealm(f.projections, "kahu"); placeInRealm(f.projections, "kahu", { slug: "kahu" });
    nameRealm(f.projections, "forge"); placeInRealm(f.projections, "forge", { slug: "benches" });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1" }))).toBe(0);
    expect(f.verbs[1]!.args["household"]).toEqual(["benches", "kahu"]);
  });

  test("SH2 — no vessel: the file alone takes the entry", async () => {
    const f = fake({ vessel: false });
    expect(await cmdShare("wiki", f.doors)(args(["garden"], { read: "*" }))).toBe(0);
    expect(parseShareFile(f.file()!)[0]).toMatchObject({ slug: "garden", kind: "wiki", read: "*" });
    expect(f.out.join("\n")).toMatch(/the next boot reconciles the file/);
  });

  test("SH3 — --list reads the one resolver and names a word no face carries", async () => {
    const f = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: `nobody-here ${REFEREE}`, write: "" }]) });
    const lines = shareListLines(parseShareFile(f.file()!), FACES);
    expect(lines[0]).toMatch(/^bag notes: read the referee@daemon/);
    expect(lines.join("\n")).toMatch(/"nobody-here" names no face here/);
    const g = fake({ file: f.file() });
    expect(await cmdShare("bag", g.doors)(args([], {}, { list: true }))).toBe(0);
    expect(g.verbs).toEqual([]);
  });

  test("SH3b — --list json=true keeps each entry's own policy beside the resolver's answer", async () => {
    const entries = [
      { slug: "garden", kind: "wiki" as const, read: "*", write: `${REFEREE} nobody-here`, workspace: "garden-bench", owner: HUMAN, note: "for the walk" },
      { slug: "notes", kind: "bag" as const, read: ENGINEER, write: "" },
    ];
    const f = fake({ file: serializeShareFile(entries) });
    expect(await cmdShare("bag", f.doors)(args([], {}, { list: true, json: true }))).toBe(0);
    expect(f.out).toHaveLength(1);
    const printed = JSON.parse(f.out[0]!) as ReturnType<typeof shareListJson>;
    const garden = printed.entries.find((r) => r.slug === "garden")!;
    expect(garden).toMatchObject({ kind: "wiki", read: "*", write: `${REFEREE} nobody-here`, workspace: "garden-bench", owner: HUMAN, note: "for the walk" });
    expect(garden.resolved.waiting).toContain("nobody-here");
    expect(garden.resolved.write).toEqual([2]);
    expect(printed.entries.find((r) => r.slug === "notes")).toMatchObject({ read: ENGINEER, resolved: { read: [1] } });
    expect(f.verbs).toEqual([]);
  });

  test("SH4 — a filter operator refuses and writes nothing", async () => {
    const f = fake();
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "[tag[x]]" }))).toBe(2);
    expect(f.file()).toBeNull();
    expect(() => faceKeysOf("h9", FACES)).toThrow(/h9 names no face/);
  });

  test("RED: SH5 — the door reads a name as an address does: capitals and accents find the person", () => {
    const here: ShareFace[] = [{ handleIndex: 0, petname: "Ana", key: HUMAN }, { handleIndex: 1, petname: "Jos\u00e9", key: ENGINEER }];
    expect(faceKeysOf("ana Jose\u0301", here)).toBe(faceKeysOf("h0 h1", here));
    const twins: ShareFace[] = [...here, { handleIndex: 2, petname: "ana", key: REFEREE }];
    expect(() => faceKeysOf("ANA", twins)).toThrow(/several faces here \(h0 Ana, h2 ana\); say which by its hN/);
    expect(() => faceKeysOf("ana", [{ handleIndex: 0, petname: "Ana", key: null }])).toThrow(/wear it once/);
  });

  test("RED: SH5b — a name nobody here wears refuses at the door, says who stands here, and writes nothing", async () => {
    for (const option of ["read", "write", "read-remove"]) {
      const file = serializeShareFile([{ slug: "notes", kind: "bag", read: ENGINEER, write: "" }]);
      const f = fake({ file });
      expect(await cmdShare("bag", f.doors)(args(["notes"], { [option]: "Kia" })), option).toBe(2);
      expect(f.err.join("\n")).toMatch(/"Kia" names no face here; here stand joshua-fontany, joshua-fontany-engineer, .*The share stands as it stood/);
      expect(f.file()).toBe(file);
      expect(f.verbs).toEqual([]);
    }
  });

  test("RED: SH5d — a door that cannot read who stands here says so, never that the name names nobody", async () => {
    const f = fake();
    const shut: ShareDoors = { ...f.doors, faces: async () => { throw new Error("CustodyLocked: stand the vessel and unlock it"); } };
    expect(await cmdShare("bag", shut)(args(["notes"], { read: "Ana" }))).toBe(2);
    expect(f.err.join("\n")).toMatch(/could not read who stands here, so "Ana" names nobody yet: CustodyLocked: stand the vessel/);
    expect(f.err.join("\n")).not.toMatch(/no face here/);
    expect(f.file()).toBeNull();
    expect(await cmdShare("bag", shut)(args(["notes"], { read: "*" })), "everybody needs no list").toBe(0);
  });

  test("SH5c — a word the file already holds stays, passes again, and leaves by its own name", async () => {
    const file = serializeShareFile([{ slug: "notes", kind: "bag", read: `${ENGINEER} not-here-yet`, write: "" }]);
    const again = fake({ file });
    expect(await cmdShare("bag", again.doors)(args(["notes"], { read: "not-here-yet h2" }))).toBe(0);
    expect(again.file()).toContain("not-here-yet");
    const gone = fake({ file });
    expect(await cmdShare("bag", gone.doors)(args(["notes"], { "read-remove": "not-here-yet" }))).toBe(0);
    expect(gone.file()).not.toContain("not-here-yet");
  });

  test("SH6 — an entry of the other kind refuses and writes nothing; --remove unshares it, then the other kind shares", async () => {
    const standing = serializeShareFile([{ slug: "cold-shelf", kind: "wiki", read: REFEREE, write: "", owner: HUMAN }]);
    const f = fake({ file: standing });
    expect(await cmdShare("bag", f.doors)(args(["cold-shelf"], { read: "h1 h2" }))).toBe(2);
    expect(f.err.join("\n")).toMatch(/share-kind-standing: "cold-shelf" stands shared as a wiki entry.*unshare it first \(`lares wiki share cold-shelf remove=true`\)/);
    expect(f.file(), "the wiki tiddler stands whole").toBe(standing);
    expect(f.verbs).toEqual([]);
    expect(await cmdShare("wiki", f.doors)(args(["cold-shelf"], {}, { remove: true }))).toBe(0);
    expect(parseShareFile(f.file()!)).toEqual([]);
    expect(f.verbs.map((v) => v.name), "the landed grants revoke first, with the entry still standing; then the entry leaves").toEqual(["share-apply", "share-set"]);
    expect(f.verbs[0]!.args["unshare"]).toEqual([`${HUMAN}/cold-shelf`]);
    expect(f.verbs[1]).toEqual({ name: "share-set", args: { slug: "cold-shelf", owner: HUMAN, remove: true } });
    f.verbs.length = 0;
    expect(await cmdShare("bag", f.doors)(args(["cold-shelf"], { read: "h1 h2" }))).toBe(0);
    expect(parseShareFile(f.file()!)).toEqual([{ slug: "cold-shelf", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: "" }]);
    // --remove names the kind the entry carries: the other kind's door refuses, and a slug no entry holds reads as such.
    const g = fake({ file: standing });
    expect(await cmdShare("bag", g.doors)(args(["cold-shelf"], {}, { remove: true }))).toBe(2);
    expect(g.file()).toBe(standing);
    expect(await cmdShare("bag", g.doors)(args(["nothing-here"], {}, { remove: true }))).toBe(2);
    expect(g.verbs.map((v) => [v.name, v.args["unshare"]]), "the vessel says whether it seated anybody under that word").toEqual([["share-apply", ["nothing-here"]]]);
    expect(g.file()).toBe(standing);
  });

  test("a share the file lost ends by its own line, and a name the file lost rides the line that takes it out", async () => {
    const lost = fake({ file: serializeShareFile([]), applied: { revoked: 1 } });
    expect(await cmdShare("wiki", lost.doors)(args(["garden"], { owner: "h0" }, { remove: true }))).toBe(0);
    expect(lost.verbs[0]!.args["unshare"]).toEqual([`${HUMAN}/garden`]); expect(lost.out.join("\n")).toContain("the seats it had given end");
    const named = fake({ file: serializeShareFile([{ slug: "garden", kind: "wiki", read: ENGINEER, write: "", owner: HUMAN }]) });
    expect(await cmdShare("wiki", named.doors)(args(["garden"], { owner: "h0", "read-remove": "h2" }))).toBe(0);
    expect(named.verbs.find((v) => v.name === "share-apply")!.args["retract"]).toEqual([{ slug: `${HUMAN}/garden`, grantee: 2 }]);
  });

  test("RED: a first line narrows what the house opened by default: each face it leaves out gives its seat back, and a face that stands shut is named", async () => {
    const mine = args(["diary"], { owner: "h0", write: "" }), at = `${HUMAN}/diary`;
    const f = fake({ applied: { granted: 0, pending: 0, retracted: 2, stillGranted: [] } });
    expect(await cmdShare("wiki", f.doors)(mine)).toBe(0);
    expect(f.verbs.find((v) => v.name === "share-apply")!.args["retract"]).toEqual([{ slug: at, grantee: 1 }, { slug: at, grantee: 2 }]);
    expect(f.out.join("\n")).toContain("closed to joshua-fontany-engineer@daemon, the referee@daemon"); expect(f.out.join("\n")).not.toContain("revoked:");
    const shut = fake({ applied: { granted: 0, retracted: 1, stillGranted: [{ slug: at, grantee: 2 }] } });
    expect(await cmdShare("wiki", shut.doors)(mine), "the line lands, and one face waits").toBe(0);
    expect(parseShareFile(shut.file()!)).toMatchObject([{ slug: "diary", write: "", owner: HUMAN }]);
    expect(shut.err.join("\n")).toMatch(/the referee@daemon stands shut here and may still read diary.*lares wiki share diary read-remove=h2/s);
    const some = fake({ applied: { granted: 1, retracted: 1, stillGranted: [] } });
    expect(await cmdShare("wiki", some.doors)(args(["garden"], { owner: "h0", read: "h1" }))).toBe(0);
    expect(some.verbs.find((v) => v.name === "share-apply")!.args["retract"], "a writer by default turns reader, and the one unnamed leaves").toEqual([{ slug: `${HUMAN}/garden`, grantee: 1 }, { slug: `${HUMAN}/garden`, grantee: 2 }]);
    const bag = fake(); await cmdShare("bag", bag.doors)(args(["notes"], { owner: "h0", read: "h1" }));
    expect(bag.verbs.find((v) => v.name === "share-apply")!.args["retract"], "CONTROL: a bag opens to nobody by default").toBeUndefined();
  });

  test("RED: a wiki whose line leaves opens to the whole house again, and the answer says so; a bag's line says nothing of it", async () => {
    const at = (kind: "wiki" | "bag") => fake({ file: serializeShareFile([{ slug: "diary", kind, read: "", write: "", owner: HUMAN }]), applied: { revoked: 0 } });
    const wiki = at("wiki"), bag = at("bag");
    expect(await cmdShare("wiki", wiki.doors)(args(["diary"], { owner: "h0" }, { remove: true }))).toBe(0);
    expect(wiki.out.join("\n")).toContain("every face of this house can open diary again; to keep it yours: lares wiki share diary read=");
    expect(await cmdShare("bag", bag.doors)(args(["diary"], { owner: "h0" }, { remove: true }))).toBe(0);
    expect(bag.out.join("\n")).not.toContain("every face");
  });

  test("a lost share's answer names its maker: the card's seats still match, two makers ask whose, and a vessel that says nothing leaves the line to run", async () => {
    const at = `${HUMAN}/garden`, line = args(["garden"], {}, { remove: true });
    const run = async (applied: object | null) => { const f = fake({ file: serializeShareFile([]) }); const code = await cmdShare("wiki", { ...f.doors, verb: async (name) => name === "share-apply" ? applied as never : {} })(line); return [code, f.err.join("\n")] as const; };
    const held = await run({ unshares: [at], cardEnds: [{ slug: at, kind: "wiki", owner: 0, grantee: 1, circle: "c", locks: ["l"] }] });
    expect(held[0]).toBe(1); expect(held[1]).toContain("takes their seat back by itself once it meets this one");
    const whose = await run({ unshares: [], unsharesAmong: [at, `${ENGINEER}/garden`] }); expect(whose[0]).toBe(2); expect(whose[1]).toMatch(/owner=h0 .*owner=h1 /);
    expect((await run(null))[1]).toContain("no vessel answered"); expect((await run({ unshares: [at], standing: [at] }))[1]).toContain("still reads it");
    expect(seatsElsewhereLines({ unlisted: [at] }, FACES)[0]).toContain("garden left config/");
  });

  test("each seat another device ended, and each one the file no longer names, prints the line that answers it", () => {
    expect(seatsElsewhereLines(null, FACES)).toEqual([]);
    const said = seatsElsewhereLines({ endedElsewhere: [{ slug: `${HUMAN}/garden`, kind: "wiki", grantee: 1 }], endingsOwed: [{ slug: "sdm", kind: "bag", grantee: 1 }, { slug: `${HUMAN}/notes`, kind: "wiki", grantee: 2, whole: true }] }, FACES);
    expect(said.map((line) => /run `(.*)`$/.exec(line)?.[1])).toEqual(["lares wiki share garden read=joshua-fontany-engineer", "lares bag share sdm read-remove=joshua-fontany-engineer", "lares wiki share notes remove=true"]);
  });

  test("a sending-away the other devices never heard names the guest and the line to run there, and the share ends unfinished", async () => {
    const f = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: "" }]), applied: { granted: 1, pending: 0, retracted: 1, stillGranted: [], unsaid: [{ slug: "notes", kind: "bag", grantee: 1 }] } });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "h1" }))).toBe(1);
    expect(f.out.join("\n")).toMatch(/your other devices did not hear that .* left notes.*`lares bag share notes read-remove=joshua-fontany-engineer`/);
    const whole = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: ENGINEER, write: "" }]), applied: { ok: true, revoked: 1, unsaid: [{ slug: "notes", kind: "bag", grantee: 1 }] } });
    expect(await cmdShare("bag", whole.doors)(args(["notes"], {}, { remove: true }))).toBe(1);
    expect(whole.out.join("\n")).toMatch(/your other devices did not hear/);
  });

  test("SH9 — a remove that cannot revoke a landed grant refuses to say unshared: the entry stays in the file and the control document, and the line names what still reads", async () => {
    const standing = serializeShareFile([{ slug: "notes", kind: "bag", read: REFEREE, write: "" }]);
    const f = fake({ file: standing, applied: { ok: true, revoked: 0, standing: ["notes"] } });
    expect(await cmdShare("bag", f.doors)(args(["notes"], {}, { remove: true }))).toBe(1);
    expect(f.file(), "the entry stands whole").toBe(standing);
    expect(f.verbs.map((v) => v.name), "no share-set remove rides").toEqual(["share-apply"]);
    expect(f.err.join("\n")).toMatch(/notes stays shared\. A grant its entry landed still reads/);
    expect(f.out.join("\n")).not.toMatch(/unshared/);
  });

  test("SH10 — a remove that revoked says how many grants it took back", async () => {
    const f = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: REFEREE, write: "" }]), applied: { ok: true, revoked: 1, standing: [] } });
    expect(await cmdShare("bag", f.doors)(args(["notes"], {}, { remove: true }))).toBe(0);
    expect(f.out.join("\n")).toMatch(/revoked: 1 grant\(s\) the entry had landed/);
    expect(parseShareFile(f.file()!)).toEqual([]);
  });

  test("a non-owner landing names the owner whose wear can hand on the share", async () => {
    const file = serializeShareFile([{ slug: "elyncia-referee", kind: "wiki", read: REFEREE, write: "", owner: HUMAN }]);
    const f = fake({ file, applied: { granted: 0, pending: 0, unowned: [`${HUMAN}/elyncia-referee`] } });
    expect(await cmdShare("wiki", f.doors)(args(["elyncia-referee"], { read: "h1" }))).toBe(0);
    expect(f.out.join("\n")).toMatch(/joshua-fontany@daemon owns elyncia-referee; run `lares wear 0`, then this share/);
  });

  test("RED: a wiki that stacks another bag says which bag stays home, for whom, and the line that shares it", async () => {
    const f = fake({ file: "", applied: { granted: 1, pending: 0, stayHome: [{ slug: "notes", bag: "cooking", grantee: 2 }, { slug: "notes", bag: "tools-0123456789", grantee: 2, lent: true }] } });
    expect(await cmdShare("wiki", f.doors)(args(["notes"], { read: "h2" }))).toBe(0);
    expect(f.out.join("\n")).toMatch(/stays home: "notes" also reads from the bag "cooking", which .*referee.* cannot read; to share it too: lares bag share cooking read='h2'/);
    expect(f.out.join("\n")).toMatch(/another face shared with its owner \(tools-0123456789\)/);
  });

  test("RED: a share whose id its reader already holds for something else says so by the person, and the line ends red", async () => {
    const f = fake({ file: "", applied: { granted: 0, pending: 0, claimed: [{ slug: "notes", grantee: 2 }] } });
    expect(await cmdShare("wiki", f.doors)(args(["notes"], { read: "h2" }))).toBe(1);
    expect(f.err.join("\n")).toMatch(/nothing landed for .*referee.*: they already hold another wiki under the id "notes" carries/);
  });

  test("RED: a bag publishes a name as a wiki does, and a bag of the house publishes none", async () => {
    const f = fake();
    expect(await cmdShare("bag", f.doors)(args(["tools"], { read: "h2", handle: "Ana's Tools" }))).toBe(0);
    expect(f.verbs[0]).toMatchObject({ name: "share-set", args: { slug: "tools", handle: "Ana's Tools" } });
    expect(f.out.join("\n")).toContain('they will see it as "Ana\'s Tools"');
  });

  test("RED: SH17 — a line that seats somebody new says they read the past too; a line that seats nobody says nothing", async () => {
    const past = /can read everything this bag ever held, deleted pages and older wordings too/;
    const f = fake();
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1" }))).toBe(0);
    expect(f.out.filter((line) => past.test(line))).toHaveLength(1);
    f.out.length = 0;
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h1" }))).toBe(0);
    expect(await cmdShare("bag", f.doors)(args(["notes"], { write: "h1" })), "a reader who gains the pen read it all along").toBe(0);
    expect(f.out.join("\n")).not.toMatch(past);
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h2" }))).toBe(0);
    const [line] = f.out.filter((one) => past.test(one));
    expect(line).toMatch(/^ {2}the referee@daemon can read/);
  });

  test("SH5 — the entry keeps its owner in the control document as in the file", async () => {
    const prior = fake({ file: serializeShareFile([{ slug: "notes", kind: "wiki", read: "", write: "", owner: HUMAN }]) });
    const seeded = parseShareFile(prior.file()!);
    expect(seeded[0]?.owner, "the fixture's file names the owner").toBe(HUMAN);
    expect(await cmdShare("wiki", prior.doors)(args(["notes"], { read: "h2" }))).toBe(0);
    expect(prior.verbs[0]).toMatchObject({ name: "share-set", args: { slug: "notes", owner: HUMAN } });
    expect(parseShareFile(prior.file()!)[0]?.owner).toBe(HUMAN);
    const landed = fake({ applied: { granted: 1, pending: 0, waiting: [], workingLayers: [{ slug: "garden", members: 1, owner: 0 }] } });
    expect(await cmdShare("wiki", landed.doors)(args(["garden"], { read: "h1" }))).toBe(0);
    expect(parseShareFile(landed.file()!)[0]?.owner, "the landing's owner reaches the file").toBe(HUMAN);
    expect(landed.verbs.map((v) => v.name), "the landing's owner reaches the control document").toEqual(["share-set", "share-apply", "share-set"]);
    expect(landed.verbs[0]!.args["owner"], "no owner stood before the landing").toBeUndefined();
    expect(landed.verbs[2]).toMatchObject({ name: "share-set", args: { slug: "garden", kind: "wiki", read: ENGINEER, owner: HUMAN } });
    const plain = fake();
    await cmdShare("bag", plain.doors)(args(["notes"], { read: "h1" }));
    expect(plain.verbs.map((v) => v.name), "CONTROL: a landing that names no owner sets nothing again").toEqual(["share-set", "share-apply"]);
  });

  test("SH15 — a realm label that cannot be written never aborts the share: the line names it on stderr, the share exits as it would, and the owner still reaches the file and the control document", async () => {
    const f = fake({ applied: { granted: 1, pending: 0, waiting: [], workingLayers: [{ slug: "garden", members: 2, owner: 0}] } });
    const doors: ShareDoors = { ...f.doors, projections: () => { throw new Error("EACCES: permission denied, open 'realm-labels/garden.json'"); } };
    expect(await cmdShare("wiki", doors)(args(["garden"], { write: "h1" }))).toBe(0);
    expect(f.err.join("\n")).toMatch(/garden took no realm label: EACCES/);
    expect(parseShareFile(f.file()!)[0]?.owner, "the owner write-back still runs").toBe(HUMAN);
    expect(f.verbs.map((v) => v.name)).toEqual(["share-set", "share-apply", "share-set"]);
  });

  test("SH12 — a seated face whose hand-over refused reads by name with its cure, and the line exits 1, never a bare landing", async () => {
    const cause = "seat-needs-keyholder: the owner's holder handed the new seat no lockbox (fresh-base-unavailable); wear the realm's owner face";
    const f = fake({ applied: { granted: 1, pending: 0, waiting: [], workingLayers: [{ slug: "garden", members: 1, owner: 0, unhanded: [{ handleIndex: 1, cause }] }] } });
    expect(await cmdShare("wiki", f.doors)(args(["garden"], { write: "h1" }))).toBe(1);
    expect(f.err).toContain(`lares wiki share: joshua-fontany-engineer@daemon holds a seat in the working layer of garden and took no lockbox: ${cause}`);
    const clean = fake({ applied: { granted: 1, pending: 0, waiting: [], workingLayers: [{ slug: "garden", members: 1, owner: 0 }] } });
    expect(await cmdShare("wiki", clean.doors)(args(["garden"], { write: "h1" })), "CONTROL: every seat handed exits 0").toBe(0);
  });

  test("SH14 — every door that lands the shares names the faces that lost their pen, and a replay that moves none says nothing", async () => {
    const bench = { slug: "garden", members: 1, owner: 0 };
    expect(demotedLine({ workingLayers: [{ ...bench, demoted: [1] }, { slug: "forge", demoted: [] }] }, FACES)).toBe("shares: garden now reads alone for joshua-fontany-engineer@daemon");
    expect(demotedLine({ workingLayers: [bench] }, FACES)).toBe(null);
    expect(demotedLine(null)).toBe(null);
    const f = fake({ applied: { granted: 1, pending: 0, waiting: [], workingLayers: [{ ...bench, demoted: [1] }] } });
    expect(await cmdShare("wiki", f.doors)(args(["garden"], { read: "h1" })), "a lost pen names no fault").toBe(0);
    expect(f.out.some((l) => l.includes("garden now reads alone for joshua-fontany-engineer@daemon"))).toBe(true);
  });

  test("SH13 — every door that lands the shares (wear, unlock, lay, restore) echoes the seats left without a lockbox in ONE line", () => {
    const applied = { workingLayers: [
      { slug: "lararium", unhanded: [{ handleIndex: 1, cause: "seat-needs-keyholder: (fresh-base-unavailable); open the wiki" }] },
      { slug: "garden", unhanded: [{ handleIndex: null, cause: "wrap-failed" }] },
      { slug: "quiet" },
    ] };
    expect(unhandedLine(applied, FACES)).toBe("shares: 2 seated face(s) took no working layer lockbox: joshua-fontany-engineer@daemon in lararium: seat-needs-keyholder: (fresh-base-unavailable); open the wiki; a seated face in garden: wrap-failed");
    expect(unhandedLine({ workingLayers: [{ slug: "quiet" }] }), "CONTROL: every seat handed says nothing").toBe(null);
    expect(unhandedLine(null)).toBe(null);
  });

  // THE REFEREE WALK (road/referee-walk-frictions #2, #3): a re-share changes only the parts it names, and the echo reads the entry.
  test("SH11 (red) — a re-share naming --write alone leaves the readers, the note and the workspace standing; the same line again changes nothing", async () => {
    const standing = serializeShareFile([{ slug: "elyncia-referee", kind: "wiki", read: HUMAN, write: "", workspace: "referee-bench", owner: HUMAN, note: "for the walk" }]);
    const f = fake({ file: standing });
    expect(await cmdShare("wiki", f.doors)(args(["elyncia-referee"], { write: "h2" }))).toBe(0);
    expect(parseShareFile(f.file()!)).toEqual([{ slug: "elyncia-referee", kind: "wiki", read: HUMAN, write: REFEREE, workspace: "referee-bench", owner: HUMAN, note: "for the walk" }]);
    expect(f.out[0]).not.toMatch(/\(none named\)/);
    const once = f.file();
    expect(await cmdShare("wiki", f.doors)(args(["elyncia-referee"], { write: "h2" }))).toBe(0);
    expect(f.file(), "the same line twice writes the same entry").toBe(once);
    expect(f.out.join("\n")).toMatch(/unchanged/);
  });

  test("SH12 (red) — --read adds a reader beside the standing ones; --read-remove and --write-remove take one name out and leave the rest", async () => {
    const f = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: HUMAN, write: HUMAN }]) });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { read: "h2" }))).toBe(0);
    expect(parseShareFile(f.file()!)[0]).toMatchObject({ read: `${HUMAN} ${REFEREE}`, write: HUMAN });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "joshua-fontany", "write-remove": "h0" }))).toBe(0);
    expect(parseShareFile(f.file()!)[0]).toMatchObject({ read: REFEREE, write: "" });
    expect(f.out.join("\n")).toMatch(/reads for the referee@daemon, writes for \(none named\)/);
    // A removal over no standing entry refuses: there is nothing to take a name out of.
    const g = fake();
    expect(await cmdShare("bag", g.doors)(args(["notes"], { "read-remove": "h2" }))).toBe(2);
    expect(g.file()).toBeNull();
  });

  test("SH14 (red, #428 F2) — a name taken out rides the landing as a retraction: the owner revokes its grant, and the line says so", async () => {
    const f = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: ENGINEER }]), applied: { granted: 1, pending: 0, retracted: 1, stillGranted: [] } });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "h1", "write-remove": "h1" }))).toBe(0);
    expect(parseShareFile(f.file()!)[0]).toMatchObject({ read: REFEREE, write: "" });
    expect(f.verbs.map((v) => v.name)).toEqual(["share-set", "share-apply"]);
    expect(f.verbs[1]!.args["retract"]).toEqual([{ slug: "notes", grantee: 1 }]);
    expect(f.out.join("\n")).toMatch(/revoked: 1 grant\(s\) the names this line took out had landed/);
    // A writer demoted to a reader rides the retraction too (its edit grant leaves, a read grant lands in its place).
    const g = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: ENGINEER, write: ENGINEER }]), applied: { granted: 1, retracted: 1, stillGranted: [] } });
    expect(await cmdShare("bag", g.doors)(args(["notes"], { "write-remove": "h1" }))).toBe(0);
    expect(g.verbs[1]!.args["retract"]).toEqual([{ slug: "notes", grantee: 1 }]);
    // CONTROL: a line that takes no one out names no retraction.
    const h = fake({ file: serializeShareFile([{ slug: "notes", kind: "bag", read: ENGINEER, write: "" }]) });
    expect(await cmdShare("bag", h.doors)(args(["notes"], { read: "h2" }))).toBe(0);
    expect(h.verbs[1]!.args["retract"]).toBeUndefined();
  });

  test("SH15 (red, #428 F2) — a grant the landing cannot take back keeps the entry as it stood: the door refuses, names who still reads, and the same line retries", async () => {
    const standing = serializeShareFile([{ slug: "notes", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: "" }]);
    const f = fake({ file: standing, applied: { granted: 0, retracted: 0, stillGranted: [{ slug: "notes", grantee: 1 }] } });
    expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "h1" }))).toBe(1);
    expect(parseShareFile(f.file()!), "the entry stands as it stood").toEqual(parseShareFile(standing));
    expect(f.verbs.map((v) => v.name)).toEqual(["share-set", "share-apply", "share-set", "share-apply"]);
    expect(f.verbs[2]!.args).toMatchObject({ slug: "notes", read: `${ENGINEER} ${REFEREE}` });
    expect(f.err.join("\n")).toMatch(/joshua-fontany-engineer@daemon still reads notes/);
    expect(f.err.join("\n")).toMatch(/lares pulama light N/);
    expect(f.out.join("\n")).not.toMatch(/reads for the referee@daemon, writes/);
  });

  describe("a guest another device let in", () => {
    const standing = serializeShareFile([{ slug: "notes", kind: "bag", read: `${ENGINEER} ${REFEREE}`, write: "" }]);
    const held = [{ slug: "notes", kind: "bag", owner: 0, grantee: 1, circle: "ab".repeat(32), locks: ["cd".repeat(32)] }];
    const rig = (card: ShareDoors["endByCard"]) => {
      const f = fake({ file: standing }), asked: string[] = []; let ended = false;
      const doors: ShareDoors = { ...f.doors, endByCard: async (one, line) => { asked.push(line); const did = await card!(one, line); ended = true; return did; },
        verb: async (name, a) => { f.verbs.push({ name, args: a }); return name !== "share-apply" ? {} : ended ? { granted: 1, retracted: 1, revoked: 1 } : { granted: 0, stillGranted: [{ slug: "notes", grantee: 1 }], standing: ["notes"], cardEnds: held }; } };
      return { ...f, doors, asked };
    };
    test("the card ends the seat, the line lands again, and the answer promises nothing for a device that has not heard", async () => {
      const f = rig(async () => [{ did: "ended", went: 0, others: true }]);
      expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "h1" }, { card: true }))).toBe(0);
      expect(f.asked).toEqual(["lares bag share notes read-remove=h1 card=true"]);
      expect(parseShareFile(f.file()!)[0]).toMatchObject({ read: REFEREE });
      expect(f.out.join("\n")).toContain("Your other devices stop once each one meets this device");
      expect([...f.out, ...f.err].join("\n")).not.toContain("ab".repeat(32));
      const g = rig(async () => [{ did: "ended", went: 0, others: false }]);
      expect(await cmdShare("bag", g.doors)(args(["notes"], {}, { remove: true, card: true }))).toBe(0); expect(parseShareFile(g.file()!)).toEqual([]);
    });
    test("a line that names no card asks for none: this device's own word ends, no seat gets given back, and the line names the other device first", async () => {
      const f = rig(async () => { throw new Error("no card belongs here"); });
      expect(await cmdShare("bag", f.doors)(args(["notes"], { "read-remove": "h1" }))).toBe(1);
      expect(f.asked).toEqual([]);
      expect(parseShareFile(f.file()!)[0], "the file says what this device said").toMatchObject({ read: REFEREE });
      expect(f.verbs.filter((v) => v.name === "share-apply")).toHaveLength(1); expect(f.verbs.some((v) => v.args["afresh"])).toBe(false);
      const said = f.err.join("\n");
      expect(said).toContain("takes their seat back by itself once it meets this one"); expect(said.indexOf("by itself")).toBeLessThan(said.indexOf("recovery card")); expect(said).not.toContain("pulama light");
    });
    test("two devices that said two things get both lines: the one that lets the guest in, and the one that keeps them out", () => {
      const [said] = seatsElsewhereLines({ saidApart: [{ slug: "notes", kind: "bag", grantee: 1 }] }, FACES);
      expect(said).toContain("They stay away until you choose"); expect(said).toMatch(/lares bag share notes read=\S+/); expect(said).toMatch(/lares bag share notes read-remove=\S+/);
    });
    test("a writer an earlier line took out answers to the card, and the same line without it moves nobody", async () => {
      for (const card of [true, false]) {
        const f = rig(async () => [{ did: "ended", went: 0, others: false }]);
        await cmdShare("bag", f.doors)(args(["notes"], { "write-remove": "h1" }, card ? { card } : {}));
        expect(f.verbs.find((v) => v.name === "share-apply")!.args["retract"]).toEqual(card ? [{ slug: "notes", grantee: 1 }] : undefined);
      }
    });
    test("a vessel that went quiet after the card keeps the entry, and the line stands ready", async () => {
      const f = fake({ file: standing }); let lands = 0;
      const doors: ShareDoors = { ...f.doors, endByCard: async () => [{ did: "ended", went: 0, others: false }], verb: async (name) => name !== "share-apply" ? {} : lands++ === 0 ? { cardEnds: held, standing: ["notes"] } : null };
      expect(await cmdShare("bag", doors)(args(["notes"], {}, { remove: true, card: true }))).toBe(1);
      expect(parseShareFile(f.file()!)).toEqual(parseShareFile(standing)); expect(f.out.join("\n")).not.toContain("unshared");
    });
    test("a share the file lost gets called unshared only once a landing finds nobody left, and whoever left already gets named", async () => {
      for (const [second, code] of [[null, 1], [{ cardEnds: held }, 1], [{ standing: ["notes"] }, 1], [{}, 0]] as const) {
        const f = fake({ file: "" }); let lands = 0;
        const doors: ShareDoors = { ...f.doors, endByCard: async () => [{ did: "ended", went: 0, others: false }], verb: async (name, a) => { f.verbs.push({ name, args: a }); return name !== "share-apply" ? {} : lands++ === 0 ? { cardEnds: held, left: [{ slug: "notes", kind: "bag", grantee: 2 }] } : second; } };
        expect(await cmdShare("bag", doors)(args(["notes"], {}, { remove: true, card: true })), JSON.stringify(second)).toBe(code);
        expect(f.out.join("\n").includes("unshared")).toBe(code === 0); expect(f.err.join("\n").includes("the referee@daemon left already")).toBe(code === 1);
        expect(f.verbs.filter((v) => v.name === "share-apply").map((v) => v.args["kind"])).toEqual(["bag", "bag"]);
      }
    });
    test("a card nobody types ends nothing by card, and the same line stands ready", async () => {
      const f = rig(async () => { throw new Error("card-unread"); });
      expect(await cmdShare("bag", f.doors)(args(["notes"], {}, { remove: true, card: true }))).toBe(1);
      expect(parseShareFile(f.file()!)).toEqual(parseShareFile(standing));
      expect(f.err.join("\n")).toContain("card-unread"); expect(f.err.join("\n")).not.toContain("pulama light");
    });
  });

  test("SH13 (red) — the echo prints the resolved entry: a name given twice (by pet-name and by hN) reads once", async () => {
    const f = fake();
    expect(await cmdShare("wiki", f.doors)(args(["elyncia-referee"], { read: "joshua-fontany h0" }))).toBe(0);
    expect(parseShareFile(f.file()!)[0]).toMatchObject({ read: HUMAN });
    const echo = f.out.find((line) => line.startsWith("share: "));
    expect(echo).toMatch(/reads for joshua-fontany@daemon, writes for \(none named\)/);
    expect(echo).not.toMatch(/joshua-fontany.*joshua-fontany/);
  });
});

describe("a share names a face by its key, never by the word it wears today", () => {
  /** A house whose faces may take another word between two lines. */
  const house = (opts: Parameters<typeof fake>[0] = {}) => {
    const f = fake(opts);
    let faces: ShareFace[] = FACES;
    return { ...f, doors: { ...f.doors, faces: async () => faces }, faces: () => faces, name: (at: number, petname: string) => { faces = faces.map((x) => (x.handleIndex === at ? { ...x, petname } : x)); } };
  };

  test("RED SH16 — a face named again keeps its share, and the face that takes the old word gains none", async () => {
    const h = house();
    expect(await cmdShare("bag", h.doors)(args(["notes"], { read: "joshua-fontany-engineer" }))).toBe(0);
    const reads = () => resolveShare({ bag: bagUri("notes"), entries: parseShareFile(h.file()!), faces: h.faces() });
    expect(reads()).toMatchObject({ read: [1], waiting: [] });
    h.name(1, "heron");
    expect(reads(), "the renamed face still reads").toMatchObject({ read: [1], waiting: [] });
    h.name(2, "joshua-fontany-engineer");
    await landShares(h.doors, h.faces());
    expect(reads(), "the old word on another face opens nothing").toMatchObject({ read: [1], waiting: [] });
  });

  test("RED SH17 — two faces each share a `notes` of their own: both entries stand, a line means the worn face's own, and a line that could mean either asks", async () => {
    const h = house();
    let maker: string | null = ENGINEER;
    const doors: ShareDoors = { ...h.doors, maker: async () => maker };
    
    expect(await cmdShare("wiki", doors)(args(["notes"], { read: "h2" }))).toBe(0);
    maker = HUMAN;
    expect(await cmdShare("wiki", doors)(args(["notes"], { write: "h2" }))).toBe(0);
    const held = () => parseShareFile(h.file()!).map((r) => [r.owner, r.read, r.write]);
    const both = [[HUMAN, "", REFEREE], [ENGINEER, REFEREE, ""]];
    expect(held()).toEqual(expect.arrayContaining(both));
    expect(held()).toHaveLength(2);

    maker = null;
    h.verbs.length = 0;
    expect(await cmdShare("wiki", doors)(args(["notes"], {}, { remove: true }))).toBe(2);
    expect(h.err.join("\n")).toMatch(/2 faces each share a "notes" of their own .*owner=<face>/);
    expect(h.verbs, "nothing moved").toEqual([]);
    expect(await cmdShare("wiki", doors)(args(["notes"], { owner: "h1" }, { remove: true }))).toBe(0);
    expect(h.verbs.find((v) => v.name === "share-apply")!.args["unshare"]).toEqual([`${ENGINEER}/notes`]);
    expect(held(), "the other face's share stands").toEqual([both[0]]);
  });

  test("an entry no owner claimed turns into its maker's at the maker's next line, and never into a second one", async () => {
    const h = house({ file: serializeShareFile([{ slug: "notes", kind: "wiki", read: REFEREE, write: "" }]) });
    expect(await cmdShare("wiki", { ...h.doors, maker: async () => ENGINEER })(args(["notes"], { note: "why" }))).toBe(0);
    expect(parseShareFile(h.file()!)).toEqual([{ slug: "notes", kind: "wiki", read: REFEREE, write: "", owner: ENGINEER, note: "why" }]);
  });

  test("a word waits for a face; the landing after one begins to wear it writes that face's key, once and for good", async () => {
    const h = house({ file: serializeShareFile([{ slug: "notes", kind: "wiki", read: "moth", write: "", owner: "the referee" }]) });
    await landShares(h.doors, h.faces());
    expect(parseShareFile(h.file()!)[0], "a hand's word for a face that stands turns; the other waits").toMatchObject({ read: "moth", owner: REFEREE });
    h.name(1, "moth");
    h.verbs.length = 0;
    await landShares(h.doors, h.faces());
    expect(parseShareFile(h.file()!)[0]).toMatchObject({ read: ENGINEER, owner: REFEREE });
    expect(h.verbs.map((v) => v.name), "the vessel takes the keyed entry before the landing reads it").toEqual(["share-set", "share-apply"]);
    expect(h.verbs[0]!.args).toMatchObject({ slug: "notes", read: ENGINEER });
    h.verbs.length = 0;
    await landShares(h.doors, h.faces());
    expect(h.verbs.map((v) => v.name), "CONTROL: a keyed file writes nothing again").toEqual(["share-apply"]);
  });

  test("RED: a key no face here carries waits, whatever name its label left, and the line speaks that name", async () => {
    const h = house({ file: null }), OLD = "3d3d3d3d-0000-4000-8000-000000000003";
    h.doors.file.write(serializeShareFile([{ slug: "notes", kind: "bag", read: OLD, write: "" }]));
    writeFaceLabel({ relation: OLD, petname: "the referee", handleIndex: 2 }, h.projections);
    await landShares(h.doors, h.faces());
    expect(parseShareFile(h.file()!)[0]!.read, "the same word at the same handle proves nobody").toBe(OLD);
    expect(await cmdShare("bag", h.doors)(args([], {}, { list: true }))).toBe(0);
    expect(h.out.join("\n")).toMatch(/waits: "the referee" names no face here/);
  });

  test("RED: a founding clears the labels, and faces on new cards gain nothing by wearing the old words", async () => {
    const old = house();
    expect(await cmdShare("wiki", { ...old.doors, maker: async () => HUMAN })(args(["notes"], { read: "h1 h2" }))).toBe(0);
    const kept = old.file()!;
    expect(kept).toContain(`[[${ENGINEER} h1 joshua-fontany-engineer]]`);
    expect(kept, "a word with a space reads whole").toContain(`[[${REFEREE} h2 the referee]]`);
    expect(JSON.stringify(old.verbs.filter((v) => v.name === "share-set")), "the vessel's record holds keys alone").not.toMatch(/referee|engineer/);

    const born = ["5a5a5a5a", "6b6b6b6b", "7c7c7c7c"].map((head) => `${head}-0000-4000-8000-000000000000`);
    const fresh = fake({ file: kept }), faces = FACES.map((f, i) => ({ ...f, key: born[i]! }));
    await landShares(fresh.doors, faces);
    expect(parseShareFile(fresh.file()!)).toEqual(parseShareFile(kept));
    expect(fresh.verbs.map((v) => v.name)).toEqual(["share-apply"]);
    const line = matchlessLine(fresh.doors, faces)!;
    expect(line).toContain("notes: ");
    expect(line, "a face that came back under a later name hears the way home").toContain("first wore another name");
    expect(matchlessLine(fresh.doors, FACES), "CONTROL: the same faces back from their cards find every share").toBeNull();
  });

  test("RED: a wiki whose old owner nobody matches gets named until its maker shares it again or keeps it private by the line itself", async () => {
    const [gone, reader] = ["3d3d3d3d-0000-4000-8000-000000000003", "4e4e4e4e-0000-4000-8000-000000000004"];
    const f = fake({ file: serializeShareFile([{ slug: "diary", kind: "wiki", read: "", write: "", owner: gone }, { slug: "garden", kind: "wiki", read: "", write: reader, owner: gone }]) });
    const doors: ShareDoors = { ...f.doors, maker: async () => HUMAN };
    expect(matchlessLine(doors, FACES)).toContain("diary, garden: ");
    expect(await cmdShare("wiki", doors)(args(["garden"], { write: "h1" })), f.err.join("\n")).toBe(0);
    expect(matchlessLine(doors, FACES)).toContain("diary: ");
    expect(matchlessLine(doors, FACES), "the garden stands shared; its old entry speaks for nobody").not.toContain("garden");
    expect(await cmdShare("wiki", doors)(args(["diary"])), f.err.join("\n")).toBe(0);
    expect(matchlessLine(doors, FACES)).toBeNull();
    const diary = parseShareFile(f.file()!).find((r) => r.slug === "diary" && r.owner === HUMAN)!;
    expect(resolveShare({ bag: bagUri("diary"), entries: [diary], faces: FACES, owner: 0 })).toMatchObject({ read: [0], write: [0] });
  });
  describe("a share laid again after a founding takes the place of the one nobody matched", () => {
    const [oldAna, oldBen] = ["3d3d3d3d-0000-4000-8000-000000000003", "4e4e4e4e-0000-4000-8000-000000000004"];
    const keys = ["5a5a5a5a-0000-4000-8000-000000000005", "6b6b6b6b-0000-4000-8000-000000000006", "7c7c7c7c-0000-4000-8000-000000000007"] as const;
    const first: ShareFace[] = [{ handleIndex: 0, petname: "ana", key: oldAna }, { handleIndex: 1, petname: "ben", key: oldBen }, { handleIndex: 2, petname: "cy", key: keys[2] }];
    const swapped: ShareFace[] = [{ handleIndex: 0, petname: "ben", key: keys[0] }, { handleIndex: 1, petname: "ana", key: keys[1] }, { handleIndex: 2, petname: "cy", key: keys[2] }];
    const house = (slugs: readonly string[] = ["garden"]) => {
      const named = (key: string) => { const f = first.find((one) => one.key === key); return f ? { petname: f.petname!, handleIndex: f.handleIndex } : null; };
      const f = fake({ file: serializeShareFile([...slugs.map((slug) => ({ slug, kind: "wiki" as const, read: "", write: oldBen, owner: oldAna })), { slug: "garden", kind: "wiki", read: "", write: keys[2], owner: oldBen }], named) });
      return { ...f, doors: { ...f.doors, faces: async () => swapped, maker: async () => keys[1] } as ShareDoors };
    };
    const owners = (text: string) => parseShareFile(text).map((r) => `${r.owner}/${r.slug}`).sort();

    test("RED: her new share leaves no old entry of hers for a later founding to wake, and another maker's stays", async () => {
      const f = house(["garden", "diary"]);
      expect(await cmdShare("wiki", f.doors)(args(["garden"], { write: "cy" })), f.err.join("\n")).toBe(0);
      expect(owners(f.file()!)).toEqual([`${keys[1]}/garden`, `${oldAna}/diary`, `${oldBen}/garden`].sort());
      expect(f.verbs).toContainEqual({ name: "share-set", args: { slug: "garden", owner: oldAna, remove: true } });
      expect(f.out.join("\n")).toContain("an earlier founding");
    });

    test("RED: unsharing takes the entry nobody matches with it", async () => {
      const f = house();
      expect(await cmdShare("wiki", f.doors)(args(["garden"], {}, { remove: true })), f.err.join("\n")).toBe(0);
      expect(owners(f.file()!)).toEqual([`${oldBen}/garden`]);
    });
  });

  test("RED: a card's first face founded under another's name hears whose key it wears, at each landing, until it gets founded right", async () => {
    const kept = serializeShareFile([{ slug: "diary", kind: "wiki", read: "", write: "", owner: HUMAN }], (key) => (key === HUMAN ? { petname: "ana", handleIndex: 0 } : null));
    const line = async (names: readonly string[], file = kept) => {
      const f = fake({ file }), faces = FACES.map((one, i) => ({ ...one, petname: names[i]! }));
      await landShares(f.doors, faces); await landShares(f.doors, faces);
      return { said: matchlessLine(f.doors, faces), file: f.file()! };
    };
    const turned = await line(["ben", "ana", "cy"]);
    expect(turned.said).toMatch(/ben wears the key this file knows as ana, while another face here goes by ana.*found again with ana first/);
    expect((await line(["ana", "ben", "cy"], turned.file)).said, "founded right, the line rests").toBeNull();
    expect((await line(["anuenue", "ben", "cy"])).said, "CONTROL: a face only named again says nothing").toBeNull();
  });

  test("RED: a face named again keeps its share and the file speaks its new word; the face that took the old word gains nothing", async () => {
    const h = house();
    expect(await cmdShare("bag", h.doors)(args(["notes"], { read: "joshua-fontany-engineer" }))).toBe(0);
    h.name(1, "heron"); h.name(2, "joshua-fontany-engineer");
    // The naming door writes the new word at once; the entry itself stands as it stood.
    const before = parseShareFile(h.file()!);
    renameInShares(h.doors, h.faces());
    expect(parseShareFile(h.file()!)).toEqual(before);
    expect(h.file(), "the word beside the key follows").toContain(`[[${ENGINEER} h1 heron]]`);
    await landShares(h.doors, h.faces());
    expect(parseShareFile(h.file()!)[0]!.read, "the one who took the old word gains nothing").toBe(ENGINEER);
  });

  test("a face whose key reads nowhere takes no share by its word, so no entry holds a word a face already wears", async () => {
    const h = fake();
    const doors: ShareDoors = { ...h.doors, faces: async () => [...FACES, { handleIndex: 3, petname: "moth", key: null }] };
    expect(await cmdShare("bag", doors)(args(["notes"], { read: "moth" }))).toBe(2);
    expect(h.err.join("\n")).toMatch(/moth names a face whose key does not read here; wear it once/);
    expect(h.file()).toBeNull();
  });
});

describe("a share verb whose socket went", () => {
  const expires = async () => { throw new OutcomeUnknown("share-apply", "req-1"); };

  test("the landing's own receipt reads ONCE: a landed outcome reads off the request id, never as unknown", async () => {
    const asked: string[] = [];
    let runs = 0;
    const result = await readBackOnExpiry("share-apply", async () => { runs += 1; return expires(); }, {
      receipt: async (id: string): Promise<ReceiptAnswer> => { asked.push(id); return { requestId: "req-1", state: "done", results: { summary: { ok: true } } }; },
    });
    expect(result).toMatchObject({ status: "done", requestId: "req-1", results: { summary: { ok: true } } });
    expect(asked).toEqual(["req-1"]);
    expect(runs).toBe(1);   // a read-back never dispatches the verb a second time
    // CONTROL: a verb that answers reads no receipt at all.
    const quick: string[] = [];
    expect(await readBackOnExpiry("share-set", async () => ({ status: "done" as const, requestId: "req-2" }), { receipt: async (id) => { quick.push(id); return { requestId: id, state: "done" }; } })).toMatchObject({ requestId: "req-2" });
    expect(quick).toEqual([]);
  });

  test("a wiki's maker publishes the name readers see, hears it before the share lands, and a later line leaves it standing", async () => {
    const f = fake();
    const told: number[] = [], asked: string[] = [];
    const doors: ShareDoors = { ...f.doors, out: (line) => { if (line.includes("they will see it as")) told.push(f.verbs.length); f.doors.out(line); } };
    expect(await cmdShare("wiki", doors)(args(["garden"], { read: "h2", handle: "Ana's Garden" }))).toBe(0);
    expect(told, "told with no verb run yet").toEqual([0]);
    expect(f.out.join("\n")).toContain('they will see it as "Ana\'s Garden"\n  lar://anas-garden/ opens it for them, unless a wiki of their own already goes by anas-garden; then its id opens it, until they give it a name of their own');
    expect(f.out.join("\n"), "her own word stays home").not.toMatch(/"garden"/);
    expect(f.verbs[0]).toMatchObject({ name: "share-set", args: { slug: "garden", handle: "Ana's Garden" } });
    expect(await cmdShare("wiki", { ...doors, askName: async (word) => { asked.push(word); return ""; } })(args(["garden"], { note: "why" }))).toBe(0);
    expect(asked, "a standing share asks nothing").toEqual([]);
    expect(parseShareFile(f.file()!)[0]!.handle).toBe("Ana's Garden");

    const g = fake();
    expect(await cmdShare("wiki", { ...g.doors, askName: async (word) => `the ${word} gate` })(args(["garden"], { read: "h2" }))).toBe(0);
    expect(parseShareFile(g.file()!)[0]!.handle, "a person at a terminal gets asked").toBe("the garden gate");

    const e = fake(), offered: string[] = [];
    expect(await cmdShare("wiki", { ...e.doors, askName: async (word) => { offered.push(word); expect(e.verbs, "asked before anything lands").toEqual([]); return ""; } })(args(["garden"], { read: "h2" }))).toBe(0);
    expect([offered, parseShareFile(e.file()!)[0]!.handle], "Enter publishes the word the terminal showed").toEqual([["garden"], "garden"]);

    const n = fake();
    expect(await cmdShare("wiki", n.doors)(args(["garden"], { read: "h2" }))).toBe(0);
    expect(parseShareFile(n.file()!)[0]!.handle, "where nobody can answer, no word travels").toBeUndefined();
    expect(n.out.join("\n")).toContain("they will see no name for it, only its id");
    expect(await cmdShare("wiki", { ...n.doors, askName: async () => "Our garden" })(args(["garden"], { note: "why" }))).toBe(0);
    expect(parseShareFile(n.file()!)[0]!.handle, "a share that names nothing yet asks at the next line").toBe("Our garden");

    const h = fake();
    expect(await cmdShare("wiki", h.doors)(args(["garden"], { read: "h2", handle: "庭" }))).toBe(2);
    expect([h.file(), h.verbs], "a name an address cannot spell shares nothing").toEqual([null, []]);
    expect(await cmdShare("bag", h.doors)(args(["lararium"], { read: "h2", handle: "Notes" })), "a bag of the house goes by one word for everybody").toBe(2);
    expect(h.file()).toBeNull();
  });
});

