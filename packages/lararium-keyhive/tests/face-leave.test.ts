/**
 * face-leave — A PUT LEFT FOR A LOCKED FACE SURVIVES THE ISLAND THAT TOOK IT, AND LANDS ONCE WHEN BOTH FACES STAND LIT
 * (lar:///ha.ka.ba/memory/rulings/a-face-leaves-things-for-another-at-once).
 *
 * The daemon's own pieces, wired as `operator-daemon-behavior` wires them (the seats map, each face's door over its own plane, the
 * `face-leave` effect, the roster the drain reads), over two persisted planes. A restart keeps only what the planes carry: the
 * islands below open from copies of the plane bytes, with fresh doors, seats and memory.
 *
 *   FL1 owed: a put for a locked face rests signed on the sender's plane; the island closes, a fresh one opens with only the sender
 *       lit and nothing lands; the receiver lights, the put crosses, the page stands once naming the sender; a replay and one more
 *       restart land nothing twice
 *   FL2 a sender that locks before the receiver drains still lands: the vow waits for it (no refusal) and pays when it lights
 *   FL3 a face from elsewhere still refuses, a forged proof refuses, a personal layer refuses
 */
import { describe, expect, test, vi } from "vitest";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryRecordsOfGroup } from "@lararium/mesh/intent-entry";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { mintPersonaInception } from "@lararium/mesh/persona-kel";
import { signPersonaAct } from "@lararium/mesh/persona-act-board";
import { actCid } from "@lararium/mesh/signed-act";
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { admitShoreVotum, faceShoreVow, makeFaceIntentDoor, VotumWaits, type FaceVowSeat } from "../src/face-intent-door.js";
import { faceLeaveEffect, restLeave } from "../src/face-leave.js";
import { taggedAdmission } from "../../lararium-mesh/tests/vessel-tag-fixture.js";

const BAG = "lar:///ha.ka.ba/wikis/daemon/working";
const signer = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const plane = (from?: LarDoc) => {
  const doc = (from === undefined ? { tiddlers: {} } : JSON.parse(JSON.stringify(from))) as LarDoc;
  const listeners = new Set<() => void>();
  return { doc, handle: { doc: () => doc, change: (edit: (draft: LarDoc) => void) => { edit(doc); for (const f of listeners) f(); },
    on: (_event: string, listener: () => void) => { listeners.add(listener); }, off: (_event: string, listener: () => void) => { listeners.delete(listener); } } as unknown as DocHandle<LarDoc> };
};
/** One face: its persona log, its inception and its device atom. */
const faceOf = async (group: string, n: number) => {
  const root = await signer(n + 50), atom = await signer(n);
  const inception = mintPersonaInception(`0x${root.key}`, "recovery");
  const log = [] as Awaited<ReturnType<typeof signPersonaAct>>[];
  for (const [act, fields] of [["founding", { personaKelPrefix: inception.prefix, rootCommitment: "root" }], ["admission", { ...(await taggedAdmission(n + 80, group, atom.key)) }]] as const) {
    const head = log.at(-1);
    log.push(await signPersonaAct(head ? { seq: head.body.seq, cid: actCid(head.body) } : null, { group, act, epoch: 0, fields }, root));
  }
  return { group, atom, inception, log };
};
type Face = Awaited<ReturnType<typeof faceOf>>;

/** One island: the seats of the faces lit now, each door over its plane, the effect and the roster the daemon wires. */
function island(faces: { readonly s: Face; readonly r: Face }, planes: { s: ReturnType<typeof plane>; r: ReturnType<typeof plane> }, landed: Map<string, Record<string, unknown>>, seen: Set<string>) {
  const verbs = faceIntentVerbs();
  const seats = new Map<string, FaceVowSeat>();
  const doors = new Map<string, ReturnType<typeof makeFaceIntentDoor>>();
  const pets: Record<string, string> = { "face-s": "steward", "face-r": "engineer" };
  const refusals: string[] = [];
  const vow = faceShoreVow({ seatOf: (holder) => seats.get(holder) ?? null, vowerOf: (vower) => (vower === null ? null : seats.get(vower)?.atom ?? null), verbs });
  const roster = { siblingOf: (key: string, face: string | null) => {
    if (face === null) return false;
    const seat = seats.get(face);
    if (seat !== undefined) return seat.atom.key.toLowerCase() === key.toLowerCase();
    return seen.has(face) ? ("waits" as const) : false;
  } };
  const light = (face: Face, own: ReturnType<typeof plane>): void => {
    seats.set(face.group, { group: face.group, plane: own.handle, atom: face.atom });
    seen.add(face.group);
    const effects = new Map<string, (args: unknown, at: { intentId: string }) => Promise<unknown>>();
    effects.set("face-leave", faceLeaveEffect({ vowerGroup: face.group,
      holderOf: (pet) => { const g = Object.entries(pets).find(([, p]) => p === pet)?.[0] ?? null; return g !== null && seats.has(g) && doors.has(g) ? g : null; },
      vow, outcomeOf: (holder, id) => doors.get(holder)!.outcomeOf(id) }));
    doors.set(face.group, makeFaceIntentDoor({ group: face.group, plane: own.handle, personaRecords: () => face.log, kelChain: () => [face.inception], verbs, atom: face.atom,
      standing: () => "stands", effects, log: (line) => refusals.push(line),
      runDeclaredEffect: async (verb, args, at) => {
        const paid = await admitShoreVotum(face.group, verb, args as Record<string, unknown>, at.agent, async () => ({ ok: false, reason: "no-grant" }), (bag) => bag === BAG || bag.endsWith("/personal"), roster);
        const title = String(paid["title"]);
        if (!landed.has(title)) landed.set(title, { ...(paid["fields"] as Record<string, unknown>), ...(typeof paid["leftBy"] === "string" ? { modifier: paid["leftBy"] } : {}) });
        return { decision: "put" };
      } }));
  };
  const lock = (face: Face): void => { seats.delete(face.group); doors.delete(face.group); };
  return { light, lock, doors, seats, refusals, vow, roster, planes, faces,
    heedAll: async (): Promise<void> => { for (const d of doors.values()) await d.heed(); for (const d of doors.values()) await d.heed(); } };
}

const PUT = { title: "Left note", fields: { title: "Left note", text: "left by the steward" }, create: true, leftBy: "steward" };

describe("a put left for a locked face rests on the sender's plane and lands once", () => {
  test("FL1 RED: owed, the island closes and a fresh one opens, the receiver lights: the page stands once naming the sender; CONTROL: a replay and one more restart land nothing twice", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>();
    let planes = { s: plane(), r: plane() };
    // ISLAND ONE: the sender lit, the receiver locked. The put rests on the sender's plane; nothing crosses.
    let one = island({ s, r }, planes, landed, new Set());
    one.light(s, planes.s);
    const id = await restLeave(one.seats.get("face-s")!, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer" }, faceIntentVerbs());
    await one.heedAll();
    expect(landed.size, "a locked face receives nothing").toBe(0);
    expect((await one.doors.get("face-s")!.describe()).view.intents.find((i) => i.id === id)?.status, "the vow waits open").toBe("open");
    expect(one.refusals, "waiting is silent").toEqual([]);
    expect(intentEntryRecordsOfGroup(planes.r.doc, "face-r"), "the receiver's plane holds nothing yet").toHaveLength(0);
    // THE ISLAND CLOSES: only the planes' bytes survive.
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    // ISLAND TWO: the sender alone lit again, then the receiver lights.
    let two = island({ s, r }, planes, landed, new Set());
    two.light(s, planes.s);
    await two.heedAll();
    expect(landed.size).toBe(0);
    two.light(r, planes.r);
    await two.heedAll();
    expect([...landed.keys()], "the page stands once").toEqual(["Left note"]);
    expect(landed.get("Left note"), "the page names who left it").toMatchObject({ text: "left by the steward", modifier: "steward" });
    expect((await two.doors.get("face-s")!.describe()).view.intents.find((i) => i.id === id)?.status, "the outcome settles the votum").toBe("answered");
    // A REPLAY keeps one id; ONE MORE RESTART with both lit lands nothing twice.
    expect(await restLeave(two.seats.get("face-s")!, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer" }, faceIntentVerbs())).toBe(id);
    await two.heedAll();
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const three = island({ s, r }, planes, landed, new Set());
    three.light(s, planes.s); three.light(r, planes.r);
    await three.heedAll();
    expect(landed.size).toBe(1);
    expect(intentEntryRecordsOfGroup(planes.r.doc, "face-r").filter((e) => (e as { body: { verb: string } }).body.verb === "tiddler-put"), "one votum on the receiver's plane").toHaveLength(1);
    void one; void two;
  });

  test("FL2 RED: a sender that locks before the receiver drains still lands: the vow waits for it with no refusal and pays when it lights", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>();
    const planes = { s: plane(), r: plane() };
    const seen = new Set<string>();
    const isl = island({ s, r }, planes, landed, seen);
    isl.light(s, planes.s);
    // The vow lands on the receiver's plane while the receiver stands locked (its door stands only when it lights); the sender then locks.
    isl.light(r, planes.r);
    const rdoor = isl.doors.get("face-r")!;
    isl.lock(r);
    const id = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, bag: BAG }, act: "leave#engineer" }).catch(() => "");
    expect(id, "the vow needs the receiver's seat").toBe("");
    isl.light(r, planes.r);
    const vowed = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, bag: BAG }, act: "leave#engineer" });
    isl.lock(s);
    await isl.doors.get("face-r")!.heed();
    expect(landed.size, "the sender stands locked: the vow waits").toBe(0);
    expect(isl.refusals.filter((l) => /votum-vower-ungranted|forged/.test(l)), "waiting never refuses").toEqual([]);
    isl.light(s, planes.s);
    await isl.doors.get("face-r")!.heed();
    expect([...landed.keys()]).toEqual(["Left note"]);
    expect((await isl.doors.get("face-r")!.describe()).view.intents.find((i) => i.id === vowed)?.status).toBe("answered");
    void rdoor;
  });

  test("FL3 RED: a face from elsewhere refuses, a forged proof refuses, a personal layer refuses, and a sender never seen waits for nothing", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2), x = await faceOf("face-x", 3);
    const landed = new Map<string, Record<string, unknown>>();
    const planes = { s: plane(), r: plane() };
    const isl = island({ s, r }, planes, landed, new Set());
    isl.light(s, planes.s); isl.light(r, planes.r);
    const carried = async (vower: { group: string; atom: Awaited<ReturnType<typeof signer>> }, bag = BAG) => {
      const holder = plane();
      await faceShoreVow({ seatOf: () => ({ group: "face-r", plane: holder.handle, atom: vower.atom }), vowerOf: () => vower.atom, verbs: faceIntentVerbs() })({ holder: "face-r", vower: vower.group, verb: "tiddler-put", args: { ...PUT, bag }, act: "leave#engineer" });
      return (intentEntryRecordsOfGroup(holder.doc, "face-r")[0] as { body: { args: Record<string, unknown> } }).body.args;
    };
    const grant = async () => ({ ok: false, reason: "no-grant" });
    const held = () => true;
    // THE SENDER ON THE ROSTER pays; a face from elsewhere (never seated here) refuses; its claim to a seated face's name with its own key refuses.
    expect(await admitShoreVotum("face-r", "tiddler-put", await carried({ group: "face-s", atom: s.atom }), null, grant, held, isl.roster)).toMatchObject({ title: "Left note" });
    await expect(admitShoreVotum("face-r", "tiddler-put", await carried({ group: "face-x", atom: x.atom }), null, grant, held, isl.roster)).rejects.toMatchObject({ reason: "votum-vower-ungranted" });
    await expect(admitShoreVotum("face-r", "tiddler-put", await carried({ group: "face-s", atom: x.atom }), null, grant, held, isl.roster)).rejects.toMatchObject({ reason: "votum-vower-ungranted" });
    // A proof moved after signing reads forged; a personal layer refuses by name.
    const good = await carried({ group: "face-s", atom: s.atom });
    await expect(admitShoreVotum("face-r", "tiddler-put", { ...good, title: "Moved" }, null, grant, held, isl.roster)).rejects.toMatchObject({ reason: "votum-vower-forged" });
    await expect(admitShoreVotum("face-r", "tiddler-put", await carried({ group: "face-s", atom: s.atom }, "lar:///ha.ka.ba/wikis/daemon/personal"), null, grant, held, isl.roster)).rejects.toMatchObject({ reason: "votum-layer-private" });
    // A roster that cannot read the sender waits: the refusal-free error the door leaves open.
    await expect(admitShoreVotum("face-r", "tiddler-put", good, null, grant, held, { siblingOf: () => "waits" })).rejects.toBeInstanceOf(VotumWaits);
    void vi;
  });
});
