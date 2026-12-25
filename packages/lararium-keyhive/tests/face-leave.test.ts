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
 *   FL10 a delete takes the road a put takes: lit, it lands; locked, it rests as a delete and lands once when both stand lit; a base that moved refuses
 *       by name and removes nothing; a face from elsewhere, a forged proof and a personal layer refuse for a delete too
 *   FL11 a rename takes the same road: lit, it lands; locked, it rests as a rename and lands once; a refused rename and an absent record both read refused
 */
import { describe, expect, test, vi } from "vitest";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentEntryRecordsOfGroup } from "@lararium/mesh/intent-entry";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { mintPersonaInception } from "@lararium/mesh/persona-kel";
import { signPersonaAct } from "@lararium/mesh/persona-act-board";
import { actCid } from "@lararium/mesh/signed-act";
import type { DocHandle } from "@lararium/mesh/automerge";
import type { LarDoc } from "@lararium/mesh/base-doc";
import { admitShoreVotum, faceShoreVow, makeFaceIntentDoor, VotumWaits, type FaceVowSeat } from "../src/face-intent-door.js";
import { crossLeave, doorArgsOfVotum, faceLeaveEffect, leaveAct, restLeave } from "../src/face-leave.js";
import { taggedAdmission } from "../../lararium-mesh/tests/vessel-tag-fixture.js";

/** A store that takes a plane at once. */
const AT_REST = async (): Promise<void> => {};
const BAG = "lar:///ha.ka.ba/wikis/daemon/working";
/** The marks a fake store's changes carry (a change's own message), kept beside the `landed` map it stands for. */
const marksOf = new WeakMap<object, Set<string>>();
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

/** Resolve once `done` reads true, checked now and at every change of the planes named: the wait rides the planes' own events, no count and no clock, so a real hang meets vitest's own timeout. */
const settles = (planes: ReadonlyArray<ReturnType<typeof plane>>, done: () => boolean | Promise<boolean>): Promise<void> => new Promise<void>((resolve) => {
  let over = false;
  const check = (): void => { void Promise.resolve(done()).then((ok) => { if (ok && !over) { over = true; for (const p of planes) p.handle.off("change", check); resolve(); } }); };
  for (const p of planes) p.handle.on("change", check);
  check();
});
const answered = async (door: { describe: () => Promise<{ view: { intents: ReadonlyArray<{ id: string; status: string }> } }> }, id: string): Promise<boolean> =>
  (await door.describe()).view.intents.find((i) => i.id === id)?.status === "answered";

/** One island: the seats of the faces lit now, each door over its plane, the effect and the roster the daemon wires. */
function island(faces: { readonly s: Face; readonly r: Face }, planes: { s: ReturnType<typeof plane>; r: ReturnType<typeof plane> }, landed: Map<string, Record<string, unknown>>, seen: Set<string>, counts: Map<string, number> = new Map(), hooks: { afterLand?: () => void; holds?: (bag: string) => Promise<boolean> } = {}) {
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
      vow, outcomeNow: (holder, id) => doors.get(holder)!.outcomeNow(id), onSettled: (holder, id, wake) => { doors.get(holder)!.onSettled(id, wake); },
      wake: () => { void doors.get(face.group)?.heed(); } }));
    const door = makeFaceIntentDoor({ group: face.group, plane: own.handle, personaRecords: () => face.log, kelChain: () => [face.inception], verbs, atom: face.atom,
      standing: () => "stands", effects, log: (line) => refusals.push(line),
      runDeclaredEffect: async (verb, args, at) => {
        const paid = await admitShoreVotum(face.group, verb, args as Record<string, unknown>, at.agent, async () => ({ ok: false, reason: "no-grant" }), (bag) => (hooks.holds !== undefined ? hooks.holds(bag) : Promise.resolve(bag === BAG || bag.endsWith("/personal"))), roster);
        // The put law the door verb keeps, as the daemon wires it: the door names the votum (`leftId`, any caller's dropped) and the landed change
        // carries it as its own message; a run that meets its own id answers noop. Create-only answers `exists`, a base that moved answers
        // an append joins the standing text, else the record lands.
        const leave = doorArgsOfVotum(verb, paid, at.intentId);
        const title = String(leave["title"]);
        const have = landed.get(title);
        const marks = marksOf.get(landed) ?? marksOf.set(landed, new Set()).get(landed)!;
        const mark = typeof leave["leftId"] === "string" ? `votum:${leave["leftId"]}` : null;
        // The rename law the door verb keeps: its own mark answers renamed and moves nothing, an absent record answers absent, a standing
        // target refuses by name, else the record moves and a forwarder stands at the old title.
        if (verb === "tiddler-rename") {
          const to = String(leave["to"]);
          if (mark !== null && marks.has(mark)) return { decision: "renamed", already: mark };
          if (have === undefined) return { decision: "absent" };
          if (landed.has(to)) return { decision: "refused", refusal: "rename-target-stands", why: `rename-target-stands: "${to}" already stands. Nothing moved.` };
          landed.set(to, { ...have, title: to });
          landed.set(title, { title, "forward-to": to, wiki: leave["recipe"], modifier: leave["leftBy"] });
          if (mark !== null) marks.add(mark);
          counts.set(`rename ${title}`, (counts.get(`rename ${title}`) ?? 0) + 1);
          return { decision: "renamed", forwarder: title };
        }
        // The delete law the door verb keeps: an absent page answers absent, a left delete whose base moved lands at the heads it read (the kāpae rises over the newer words), else the page leaves.
        if (verb === "tiddler-delete") {
          if (have === undefined) return { decision: "absent", tombstoned: [] };
          if (mark !== null && marks.has(mark)) return { decision: "absent", tombstoned: [] };
          landed.delete(title);
          if (mark !== null) marks.add(mark);
          counts.set(`delete ${title}`, (counts.get(`delete ${title}`) ?? 0) + 1);
          // A base the page moved past covers its newer edit: the door names whose words and where they stay (`tiddler-verbs` `coveredAnswer`).
          const covered = leave["base"] === "v0" ? { covered: { named: [{ title, by: "another hand" }], at: "heads:abc", words: `set aside over another hand's newer edit; those words stay in history: lares get ${title} at=heads:abc` } } : {};
          return { decision: "removed", tombstoned: [title], ...covered };
        }
        if (mark !== null && marks.has(mark)) return { decision: "noop" };
        if (leave["create"] === true && have !== undefined) return { decision: "exists" };
        const text = typeof leave["append"] === "string" ? [have?.["text"], leave["append"]].filter((w) => typeof w === "string").join("\n") : (leave["fields"] as Record<string, unknown> | undefined)?.["text"];
        landed.set(title, { ...(have ?? {}), ...(leave["fields"] as Record<string, unknown>), ...(text !== undefined ? { text } : {}), ...(typeof leave["leftBy"] === "string" ? { modifier: leave["leftBy"] } : {}), });
        if (mark !== null) marks.add(mark);
        counts.set(title, (counts.get(title) ?? 0) + 1);
        hooks.afterLand?.();
        return { decision: "put" };
      } });
    doors.set(face.group, door);
    door.attach();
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
    const id = await restLeave(one.seats.get("face-s")!, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-1" }, faceIntentVerbs(), AT_REST);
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
    expect(await restLeave(two.seats.get("face-s")!, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-1" }, faceIntentVerbs(), AT_REST)).toBe(id);
    await two.heedAll();
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const three = island({ s, r }, planes, landed, new Set());
    three.light(s, planes.s); three.light(r, planes.r);
    await three.heedAll();
    expect(landed.size).toBe(1);
    expect(intentEntryRecordsOfGroup(planes.r.doc, "face-r").filter((e) => (e as { body: { verb: string } }).body.verb === "tiddler-put"), "one votum on the receiver's plane").toHaveLength(1);
    void one; void two;
  });

  test("FL4 RED: two faces each holding an owed leave for the other, lit at once, settle both; neither door waits on the other's pass", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>();
    let planes = { s: plane(), r: plane() };
    const sToR = { face: "engineer", bag: BAG, args: { ...PUT, title: "For the engineer" }, act: "leave#engineer#req-a" };
    const rToS = { face: "steward", bag: BAG, args: { ...PUT, title: "For the steward", leftBy: "engineer" }, act: "leave#steward#req-b" };
    const one = island({ s, r }, planes, landed, new Set());
    one.light(s, planes.s);
    const ida = await restLeave(one.seats.get("face-s")!, sToR, faceIntentVerbs(), AT_REST);
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const two = island({ s, r }, planes, landed, new Set());
    two.light(r, planes.r);
    const idb = await restLeave(two.seats.get("face-r")!, rToS, faceIntentVerbs(), AT_REST);
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const three = island({ s, r }, planes, landed, new Set());
    three.light(s, planes.s); three.light(r, planes.r);
    // BOTH LIGHT AT ONCE: the two doors drain together. A pass that waited on the other door's pass would leave both hanging, and the
    // test would meet vitest's own timeout. The settling wakes each sender, so no further heed names either door.
    await Promise.all([...three.doors.values()].map((door) => door.heed()));
    await settles([planes.s, planes.r], async () => (await answered(three.doors.get("face-s")!, ida)) && (await answered(three.doors.get("face-r")!, idb)));
    expect([...landed.keys()].sort()).toEqual(["For the engineer", "For the steward"]);
    expect((await three.doors.get("face-s")!.describe()).view.intents.find((i) => i.id === ida)?.status).toBe("answered");
    expect((await three.doors.get("face-r")!.describe()).view.intents.find((i) => i.id === idb)?.status).toBe("answered");
    void one; void two;
  });

  test("FL5 RED: one call names one leave: a replay of one call lands once, the same words left by a second call land again after the receiver changed the page", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>(), counts = new Map<string, number>();
    const planes = { s: plane(), r: plane() };
    const isl = island({ s, r }, planes, landed, new Set(), counts);
    isl.light(s, planes.s); isl.light(r, planes.r);
    const cross = (request: string) => crossLeave({ vow: isl.vow, outcomeOf: (holder, id) => isl.doors.get(holder)!.outcomeOf(id) }, "face-r",
      { vowerGroup: "face-s", bag: BAG, args: { title: "Go", fields: { title: "Go", text: "go" }, create: true, leftBy: "steward" }, act: `leave#engineer#${request}` });
    const monday = await cross("monday");
    expect(monday).toMatchObject({ status: "landed" });
    expect(counts.get("Go")).toBe(1);
    // THE RECEIVER TAKES THE PAGE AWAY. A replay of Monday's call (the same request) moves nothing; Friday's call (the same words) lands again.
    landed.delete("Go");
    const replay = await cross("monday");
    expect(replay, "a replay keeps one id").toMatchObject({ status: "landed", id: (monday as { id: string }).id });
    expect(landed.has("Go"), "a replay of one votum lands once").toBe(false);
    const friday = await cross("friday");
    expect(friday).toMatchObject({ status: "landed" });
    expect((friday as { id: string }).id, "a second call is another votum").not.toBe((monday as { id: string }).id);
    expect(landed.get("Go")).toMatchObject({ text: "go", modifier: "steward" });
    expect(counts.get("Go")).toBe(2);
    // THE OLD SHAPE, named: with no request id in the act, two calls of the same words read as one votum and the second moves nothing.
    landed.delete("Go");
    const first = await cross("same"), second = await cross("same");
    expect((second as { id: string }).id).toBe((first as { id: string }).id);
    landed.delete("Go");
    await cross("same");
    expect(landed.has("Go"), "the same act moves nothing the second time").toBe(false);
    // THE CALL'S OWN ACT: one request, one act; two requests, two acts.
    const call = (requestId: string) => ({ invocation: { requestId } });
    expect(leaveAct("engineer", call("r1"))).toBe(leaveAct("engineer", call("r1")));
    expect(leaveAct("engineer", call("r1"))).not.toBe(leaveAct("engineer", call("r2")));
    // THE OWED ROAD: the same request keeps one id, another request another.
    const seat = isl.seats.get("face-s")!;
    const word = (request: string) => ({ face: "engineer", bag: BAG, args: PUT, act: `leave#engineer#${request}` });
    const a = await restLeave(seat, word("monday"), faceIntentVerbs(), AT_REST);
    expect(await restLeave(seat, word("monday"), faceIntentVerbs(), AT_REST)).toBe(a);
    expect(await restLeave(seat, word("friday"), faceIntentVerbs(), AT_REST)).not.toBe(a);
  });

  test("FL6 RED: a leave whose base names a version the page moved past lands by the store's own merge, in the lit road and the owed road alike", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>([["Left note", { title: "Left note", text: "v1" }]]);
    let planes = { s: plane(), r: plane() };
    // THE LIT ROAD
    const lit = island({ s, r }, planes, landed, new Set());
    lit.light(s, planes.s); lit.light(r, planes.r);
    const stale = { vowerGroup: "face-s", bag: BAG, args: { title: "Left note", fields: { title: "Left note", text: "left by the steward" }, base: "v0", leftBy: "steward" }, act: "leave#engineer#stale-lit" };
    const crossed = await crossLeave({ vow: lit.vow, outcomeOf: (holder, id) => lit.doors.get(holder)!.outcomeOf(id) }, "face-r", stale);
    expect(crossed).toMatchObject({ status: "landed" });
    expect(landed.get("Left note")).toMatchObject({ text: "left by the steward" });
    // THE OWED ROAD: the receiver stands locked, the word rests, and when it lights the word lands.
    landed.set("Left note", { title: "Left note", text: "v2" });
    const owedOne = island({ s, r }, planes, landed, new Set());
    owedOne.light(s, planes.s);
    const id = await restLeave(owedOne.seats.get("face-s")!, { face: "engineer", bag: BAG, args: { ...stale.args, base: "v0" }, act: "leave#engineer#stale-owed" }, faceIntentVerbs(), AT_REST);
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const owedTwo = island({ s, r }, planes, landed, new Set());
    owedTwo.light(s, planes.s); owedTwo.light(r, planes.r);
    await settles([planes.s, planes.r], () => answered(owedTwo.doors.get("face-s")!, id));
    const state = (await owedTwo.doors.get("face-s")!.describe()).view.intents.find((i) => i.id === id)!;
    expect(state.status).toBe("answered");
    expect(landed.get("Left note")).toMatchObject({ text: "left by the steward" });
  });

  test("FL7 RED: no wake goes missing: a receiver that settled before the sender asked to hear of it wakes the sender at once, and a wake that arrives while the sender's pass runs earns another pass", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>();
    const planes = { s: plane(), r: plane() };
    const isl = island({ s, r }, planes, landed, new Set());
    isl.light(s, planes.s); isl.light(r, planes.r);
    // THE RECEIVER SETTLES FIRST: onSettled for a votum already answered wakes at once (the sender read "owed" an instant before).
    const vowed = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, bag: BAG }, act: "leave#engineer#req-7" });
    expect(await isl.doors.get("face-r")!.outcomeOf(vowed)).toMatchObject({ status: "landed" });
    await new Promise<void>((resume) => isl.doors.get("face-r")!.onSettled(vowed, resume));
    // A WAKE DURING THE PASS: the sender's effect waits on a gate; the wake arrives mid-pass; the pass that follows runs the effect again.
    const verbs = faceIntentVerbs();
    const own = plane();
    let calls = 0, enter!: () => void, open!: () => void;
    const entered = new Promise<void>((resolve) => { enter = resolve; }), gate = new Promise<void>((resolve) => { open = resolve; });
    const effects = new Map<string, (args: unknown) => Promise<unknown>>([["face-leave", async () => {
      calls++;
      if (calls === 1) { enter(); await gate; throw new VotumWaits("the receiver has not settled yet"); }
      return { left: "landed" };
    }]]);
    const door = makeFaceIntentDoor({ group: "face-s", plane: own.handle, personaRecords: () => s.log, kelChain: () => [s.inception], verbs, atom: s.atom, standing: () => "stands", effects, log: () => {} });
    const id = await restLeave({ group: "face-s", plane: own.handle, atom: s.atom }, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-8" }, verbs, AT_REST);
    const first = door.heed();
    await entered;
    const wake = door.heed();
    open();
    await Promise.all([first, wake]);
    expect(calls, "the wake that arrived mid-pass earned another pass").toBe(2);
    expect((await door.describe()).view.intents.find((i) => i.id === id)?.status).toBe("answered");
  });

  test("FL8 RED: the house stops after the page landed and before its receipt rested: a fresh island over the planes' copies lands nothing twice, for create, base and append", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const cases = [
      { name: "create", pre: undefined, args: { title: "Crash page", fields: { title: "Crash page", text: "left once" }, create: true, leftBy: "steward" }, text: "left once" },
      { name: "base", pre: { title: "Crash page", text: "v1" }, args: { title: "Crash page", fields: { title: "Crash page", text: "v2" }, base: "v1", leftBy: "steward" }, text: "v2" },
      { name: "append", pre: { title: "Crash page", text: "head" }, args: { title: "Crash page", append: "tail", leftBy: "steward" }, text: "head\ntail" },
    ] as const;
    for (const c of cases) {
      const landed = new Map<string, Record<string, unknown>>(), counts = new Map<string, number>();
      if (c.pre !== undefined) landed.set("Crash page", { ...c.pre });
      const planes = { s: plane(), r: plane() };
      // THE COPIES, taken the moment the page lands and before the door rests its receipt.
      let copies: { s: LarDoc; r: LarDoc } | null = null;
      const one = island({ s, r }, planes, landed, new Set(), counts, { afterLand: () => { copies ??= { s: JSON.parse(JSON.stringify(planes.s.doc)), r: JSON.parse(JSON.stringify(planes.r.doc)) }; } });
      one.light(s, planes.s); one.light(r, planes.r);
      const first = await crossLeave({ vow: one.vow, outcomeOf: (holder, id) => one.doors.get(holder)!.outcomeOf(id) }, "face-r", { vowerGroup: "face-s", bag: BAG, args: c.args, act: `leave#engineer#crash-${c.name}` });
      expect(first, `${c.name}: the first run lands`).toMatchObject({ status: "landed" });
      expect(copies, `${c.name}: the copies stand`).not.toBeNull();
      // THE HOUSE STOPPED THERE: a fresh island opens over the copies; the page still stands in the receiver's wiki.
      const after = { s: plane(copies!.s), r: plane(copies!.r) };
      const two = island({ s, r }, after, landed, new Set(), counts);
      two.light(s, after.s); two.light(r, after.r);
      const again = await two.doors.get("face-r")!.outcomeOf((first as { id: string }).id);
      expect(again, `${c.name}: the re-run answers landed, never refused for a page it left`).toMatchObject({ status: "landed" });
      expect(landed.get("Crash page"), `${c.name}: the page holds its words once`).toMatchObject({ text: c.text, modifier: "steward" });
      expect(counts.get("Crash page"), `${c.name}: the effect moved the page once`).toBe(1);
    }
  });

  test("FL9 RED: a refusal the resolver names (a reader's seat) reaches the sender whole and ends the leave: the seat arrives, the house starts again, and the refused words never land; CONTROL: a vow that names no leave stays open and pays then", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>();
    const planes = { s: plane(), r: plane() };
    const reads = new VerbRefusal("leave-seat-reads-only", "leave-seat-reads-only: face h1 holds a reader's seat in the wiki mine; nothing left");
    let seated = false;
    const hooks = { holds: async () => { if (!seated) throw reads; return true; } };
    const isl = island({ s, r }, planes, landed, new Set(), new Map(), hooks);
    isl.light(s, planes.s); isl.light(r, planes.r);
    const answer = await crossLeave({ vow: isl.vow, outcomeOf: (holder, id) => isl.doors.get(holder)!.outcomeOf(id) }, "face-r",
      { vowerGroup: "face-s", bag: BAG, args: PUT, act: "leave#engineer#reader" });
    expect(answer).toMatchObject({ status: "refused" });
    expect(JSON.stringify(answer), "the resolver's own words reach the sender").toContain("leave-seat-reads-only");
    expect(landed.size, "nothing lands").toBe(0);
    const open = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, title: "Shore note", bag: BAG }, act: "shore#1" });
    expect(await isl.doors.get("face-r")!.outcomeOf(open)).toMatchObject({ status: "refused" });
    seated = true;
    const again = island({ s, r }, planes, landed, new Set(), new Map(), hooks);
    again.light(s, planes.s); again.light(r, planes.r);
    await again.heedAll();
    expect([...landed.keys()], "the refused leave ended; the open vow paid once its seat stood").toEqual(["Shore note"]);
    expect(again.refusals, "a fresh start tries the ended leave no more").toEqual([]);
  });

  test("FL12 RED: the receiver drains while its house cannot run the verb yet: the sender keeps the leave open, and the page lands once the verb stands, whichever face lit first", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    for (const receiverFirst of [false, true]) {
      const landed = new Map<string, Record<string, unknown>>();
      const planes = { s: plane(), r: plane() };
      const id = await restLeave({ group: "face-s", plane: planes.s.handle, atom: s.atom }, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-12" }, faceIntentVerbs(), AT_REST);
      let verbStands = false;
      const isl = island({ s, r }, planes, landed, new Set(), new Map(), { holds: async () => { if (!verbStands) throw new Error("daemon handler or verifier absent"); return true; } });
      if (receiverFirst) { isl.light(r, planes.r); isl.light(s, planes.s); } else { isl.light(s, planes.s); isl.light(r, planes.r); }
      await isl.heedAll(); await isl.heedAll();
      expect(landed.size, "nothing lands before the verb stands").toBe(0);
      const leave = async () => (await isl.doors.get("face-s")!.describe()).view.intents.find((i) => i.id === id);
      expect((await leave())?.status, "a fault that may pass never ends the leave").toBe("open");
      verbStands = true;
      await isl.doors.get("face-r")!.heed();
      await settles([planes.s, planes.r], () => answered(isl.doors.get("face-s")!, id));
      expect([...landed.keys()], "the page stands").toEqual(["Left note"]);
      expect(JSON.stringify((await leave())), "the sender's own record says it landed").toContain('"left":"landed"');
    }
  });

  test("FL13 RED: owed answers only once the store holds the leave: a house that stops hard right after keeps the words, and a store that takes nothing refuses with nothing left", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const word = { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-13" };
    // THE STORE HOLDS ITS SAVE: the plane's memory carries the leave and the disk does not, so no answer leaves.
    const memory = plane();
    let disk = JSON.parse(JSON.stringify(memory.doc)) as LarDoc, take!: () => void, asked!: () => void;
    const held = new Promise<void>((resolve) => { take = resolve; }), asks = new Promise<void>((resolve) => { asked = resolve; });
    const seat = { group: "face-s", plane: memory.handle, atom: s.atom };
    const order: string[] = [];
    const answer = restLeave(seat, word, faceIntentVerbs(), async () => { order.push("asked"); asked(); await held; disk = JSON.parse(JSON.stringify(memory.doc)) as LarDoc; order.push("rests"); })
      .then((id) => { order.push("owed"); return id; });
    await Promise.race([asks, answer]);
    take();
    const id = await answer;
    expect(order, "the store takes the leave before the call answers").toEqual(["asked", "rests", "owed"]);
    // THE HOUSE STOPS HARD: only the disk's bytes come back, and the page lands off them.
    const landed = new Map<string, Record<string, unknown>>();
    const planes = { s: plane(disk), r: plane() };
    const isl = island({ s, r }, planes, landed, new Set());
    isl.light(s, planes.s); isl.light(r, planes.r);
    await settles([planes.s, planes.r], () => answered(isl.doors.get("face-s")!, id));
    expect([...landed.keys()]).toEqual(["Left note"]);
    // THE STORE TAKES NOTHING: the call refuses by name, and the plane holds no leave a later start could land.
    const lost = plane();
    await expect(restLeave({ ...seat, plane: lost.handle }, word, faceIntentVerbs(), async () => { throw new Error("no room"); }))
      .rejects.toMatchObject({ reason: "leave-unrested", message: expect.stringContaining("nothing got left") });
    expect(intentEntryRecordsOfGroup(lost.doc, "face-s"), "nothing got left").toHaveLength(0);
  });

  test("FL14 RED: a refusal no list names (a face that reads shut, still wakes, or a word minted tomorrow) never ends a leave: it waits, signs nothing, and lands at a later pass; CONTROL: FL9 ends on a named one", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    for (const shut of [new VerbRefusal("face-not-open", "face-not-open: this one stands shut here"),
      new VerbRefusal("wiki-unreached", 'wiki-unreached: tiddler-put: the wiki "x@daemon" does not wake here (no-read-grant: face-not-open: this one stands shut here)'),
      new VerbRefusal("face-still-waking", "face-still-waking: the island opens this face now"), new VerbRefusal("a-word-nobody-listed", "a-word-nobody-listed: a refusal minted tomorrow"),
      new VerbRefusal("votum-bag-unheld", "votum-bag-unheld: the face's own daemon wiki has no layer yet"), new VerbRefusal("votum-vower-ungranted", "votum-vower-ungranted: the sender has not lit since the start")]) {
      const landed = new Map<string, Record<string, unknown>>();
      const planes = { s: plane(), r: plane() };
      const id = await restLeave({ group: "face-s", plane: planes.s.handle, atom: s.atom }, { face: "engineer", bag: BAG, args: PUT, act: "leave#engineer#req-14" }, faceIntentVerbs(), AT_REST);
      let heard = false;
      const isl = island({ s, r }, planes, landed, new Set(), new Map(), { holds: async () => { if (!heard) throw shut; return true; } });
      isl.light(s, planes.s); isl.light(r, planes.r);
      await isl.heedAll(); await isl.heedAll();
      expect(landed.size).toBe(0);
      expect(planes.r.doc && intentEntryRecordsOfGroup(planes.r.doc, "face-r").filter((e) => (e as { body: { entry: string } }).body.entry === "outcome"), "no refusal gets signed").toHaveLength(0);
      const vow = (await isl.doors.get("face-r")!.describe()).view.intents[0]!.id;
      expect(await isl.doors.get("face-r")!.outcomeNow(vow), "a call hears why it waits").toMatchObject({ status: "owed", waits: shut.message });
      heard = true;
      await isl.heedAll();
      await settles([planes.s, planes.r], () => answered(isl.doors.get("face-s")!, id));
      expect([...landed.keys()]).toEqual(["Left note"]);
    }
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
    const id = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, bag: BAG }, act: "leave#engineer#req-1" }).catch(() => "");
    expect(id, "the vow needs the receiver's seat").toBe("");
    isl.light(r, planes.r);
    // The sender locks as the vow reaches the receiver's plane: the landing awaits, so the receiver's own wake would drain it first.
    let locked = false; planes.r.handle.on("change", () => { if (!locked) { locked = true; isl.lock(s); } });
    const vowed = await isl.vow({ holder: "face-r", vower: "face-s", verb: "tiddler-put", args: { ...PUT, bag: BAG }, act: "leave#engineer#req-1" });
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
      await faceShoreVow({ seatOf: () => ({ group: "face-r", plane: holder.handle, atom: vower.atom }), vowerOf: () => vower.atom, verbs: faceIntentVerbs() })({ holder: "face-r", vower: vower.group, verb: "tiddler-put", args: { ...PUT, bag }, act: "leave#engineer#req-1" });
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

  test("FL10 RED: a delete lands at a lit face and rests for a locked one and lands once; a moved base refuses by name; elsewhere, forged and personal refuse", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2), x = await faceOf("face-x", 3);
    const landed = new Map<string, Record<string, unknown>>([["Left note", { title: "Left note", text: "v1" }]]);
    const counts = new Map<string, number>();
    let planes = { s: plane(), r: plane() };
    const gone = { title: "Left note", leftBy: "steward" };
    // THE LIT ROAD: a base the page still carries removes it; a base it moved past lands as well, the newer words resting beneath the kāpae.
    const lit = island({ s, r }, planes, landed, new Set(), counts);
    lit.light(s, planes.s); lit.light(r, planes.r);
    const cross = (args: Record<string, unknown>, act: string) => crossLeave({ vow: lit.vow, outcomeOf: (holder, id) => lit.doors.get(holder)!.outcomeOf(id) }, "face-r",
      { vowerGroup: "face-s", bag: BAG, args, act, verb: "tiddler-delete" });
    expect(await cross({ ...gone, base: "v0" }, "leave#engineer#stale"), "the asker hears the covered words the home road gives").toMatchObject({ status: "landed", covered: { at: "heads:abc", words: expect.stringContaining("set aside over another hand's newer edit") } });
    expect(landed.has("Left note"), "a moved base lands: the kāpae rises over the newer words").toBe(false);
    landed.set("Left note", { title: "Left note", text: "v1" });
    counts.clear();
    expect(await cross({ ...gone, base: "v1" }, "leave#engineer#fresh")).toMatchObject({ status: "landed" });
    expect(landed.has("Left note")).toBe(false);
    // A REPEAT of the same votum lands nothing again, even where the page stands once more.
    landed.set("Left note", { title: "Left note", text: "v2" });
    const again = await cross({ ...gone, base: "v1" }, "leave#engineer#fresh");
    expect(again).toMatchObject({ status: "landed" });
    expect(counts.get("delete Left note"), "one removal").toBe(1);
    // THE OWED ROAD: the receiver locked, the delete rests as a delete (never as a put), and lands once when both stand lit.
    landed.set("Left note", { title: "Left note", text: "v3" });
    planes = { s: plane(), r: plane() };
    const one = island({ s, r }, planes, landed, new Set(), counts);
    one.light(s, planes.s);
    const word = { face: "engineer", bag: BAG, args: { ...gone, base: "v3" }, act: "leave#engineer#owed", verb: "tiddler-delete" as const };
    const id = await restLeave(one.seats.get("face-s")!, word, faceIntentVerbs(), AT_REST);
    expect(await restLeave(one.seats.get("face-s")!, word, faceIntentVerbs(), AT_REST), "a replay keeps one id").toBe(id);
    expect(await restLeave(one.seats.get("face-s")!, { face: "engineer", bag: BAG, args: word.args, act: word.act }, faceIntentVerbs(), AT_REST), "the same words left as a put are another votum").not.toBe(id);
    await one.heedAll();
    expect(landed.has("Left note"), "a locked face loses nothing while it sleeps").toBe(true);
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const two = island({ s, r }, planes, landed, new Set(), counts);
    two.light(s, planes.s); two.light(r, planes.r);
    await two.heedAll();
    expect(landed.has("Left note"), "it acts at its light").toBe(false);
    expect(intentEntryRecordsOfGroup(planes.r.doc, "face-r").filter((e) => (e as { body: { verb: string } }).body.verb === "tiddler-delete"), "one delete votum on the receiver's plane").toHaveLength(1);
    // THE GATE: a face from elsewhere, a forged proof and a personal layer refuse a delete as they refuse a put.
    const carried = async (vower: { group: string; atom: Awaited<ReturnType<typeof signer>> }, bag = BAG) => {
      const holder = plane();
      await faceShoreVow({ seatOf: () => ({ group: "face-r", plane: holder.handle, atom: vower.atom }), vowerOf: () => vower.atom, verbs: faceIntentVerbs() })({ holder: "face-r", vower: vower.group, verb: "tiddler-delete", args: { ...gone, bag }, act: "leave#engineer#req-1" });
      return (intentEntryRecordsOfGroup(holder.doc, "face-r")[0] as { body: { args: Record<string, unknown> } }).body.args;
    };
    const grant = async () => ({ ok: false, reason: "no-grant" });
    const held = () => true;
    expect(await admitShoreVotum("face-r", "tiddler-delete", await carried({ group: "face-s", atom: s.atom }), null, grant, held, two.roster)).toMatchObject({ title: "Left note" });
    await expect(admitShoreVotum("face-r", "tiddler-delete", await carried({ group: "face-x", atom: x.atom }), null, grant, held, two.roster)).rejects.toMatchObject({ reason: "votum-vower-ungranted" });
    const good = await carried({ group: "face-s", atom: s.atom });
    await expect(admitShoreVotum("face-r", "tiddler-delete", { ...good, title: "Moved" }, null, grant, held, two.roster)).rejects.toMatchObject({ reason: "votum-vower-forged" });
    await expect(admitShoreVotum("face-r", "tiddler-delete", await carried({ group: "face-s", atom: s.atom }, "lar:///ha.ka.ba/wikis/daemon/personal"), null, grant, held, two.roster)).rejects.toMatchObject({ reason: "votum-layer-private" });
    await expect(admitShoreVotum("face-r", "tiddler-delete", await carried({ group: "face-s", atom: s.atom }, "lar:///ha.ka.ba/wikis/daemon/draft"), null, grant, held, two.roster)).rejects.toMatchObject({ reason: "votum-layer-private" });
    // A layer that is no working layer still asks the grant for a delete.
    await expect(admitShoreVotum("face-r", "tiddler-delete", await carried({ group: "face-s", atom: s.atom }, "lar:///ha.ka.ba/wikis/daemon/canon"), null, grant, held, two.roster)).rejects.toMatchObject({ reason: "votum-vower-ungranted" });
    void one;
  });

  test("FL11 RED: a rename lands at a lit face and rests for a locked one and lands once; a standing target and an absent record read refused by name", async () => {
    const s = await faceOf("face-s", 1), r = await faceOf("face-r", 2);
    const landed = new Map<string, Record<string, unknown>>([["Old name", { title: "Old name", text: "v1" }]]);
    const counts = new Map<string, number>();
    const move = { title: "Old name", to: "New name", because: "sibling-lane", leftBy: "steward" };
    let planes = { s: plane(), r: plane() };
    const lit = island({ s, r }, planes, landed, new Set(), counts);
    lit.light(s, planes.s); lit.light(r, planes.r);
    const cross = (args: Record<string, unknown>, act: string) => crossLeave({ vow: lit.vow, outcomeOf: (holder, id) => lit.doors.get(holder)!.outcomeOf(id) }, "face-r",
      { vowerGroup: "face-s", bag: BAG, args, act, verb: "tiddler-rename" });
    expect(await cross(move, "leave#engineer#move")).toMatchObject({ status: "landed" });
    expect(landed.get("New name")).toMatchObject({ text: "v1" });
    expect(landed.get("Old name"), "it runs over the holder's own daemon wiki and names its sender").toMatchObject({ "forward-to": "New name", wiki: "default", modifier: "steward" });
    expect(await cross(move, "leave#engineer#move"), "the same votum sent again").toMatchObject({ status: "landed" });
    expect(counts.get("rename Old name"), "one move").toBe(1);
    expect(await cross(move, "leave#engineer#again")).toMatchObject({ status: "refused", detail: expect.stringContaining("rename-target-stands") });
    expect(await cross({ ...move, title: "Nowhere", to: "Elsewhere" }, "leave#engineer#absent")).toMatchObject({ status: "refused", detail: expect.stringContaining("rename-absent") });
    // THE OWED ROAD: the receiver locked, the rename rests as a rename and lands once when both stand lit, over planes a restart kept.
    planes = { s: plane(), r: plane() };
    const one = island({ s, r }, planes, landed, new Set(), counts);
    one.light(s, planes.s);
    await restLeave(one.seats.get("face-s")!, { face: "engineer", bag: BAG, args: { ...move, title: "New name", to: "Third name" }, act: "leave#engineer#owed", verb: "tiddler-rename" }, faceIntentVerbs(), AT_REST);
    await one.heedAll();
    expect(landed.has("Third name"), "a locked face receives nothing").toBe(false);
    planes = { s: plane(planes.s.doc), r: plane(planes.r.doc) };
    const two = island({ s, r }, planes, landed, new Set(), counts);
    two.light(s, planes.s); two.light(r, planes.r);
    await two.heedAll();
    await two.heedAll();
    expect(landed.get("Third name")).toMatchObject({ text: "v1" });
    expect(counts.get("rename New name"), "it lands once").toBe(1);
  });

  test("a votum runs at the holder's own door: a rename and a delete naming its mode name their wiki in the bag's place, a named wiki keeps its name, and a caller's own votum id drops", () => {
    const args = { title: "A", to: "B", because: "sibling-lane", leftBy: "steward", leftId: "forged" };
    expect(doorArgsOfVotum("tiddler-rename", { ...args, bag: BAG }, "v1")).toEqual({ title: "A", to: "B", recipe: "default", leftBy: "steward", leftId: "v1" });
    expect(doorArgsOfVotum("tiddler-rename", { ...args, bag: "lar:///ha.ka.ba/wikis/garden/working" }, "v1")).toMatchObject({ recipe: "garden" });
    expect(doorArgsOfVotum("tiddler-delete", { title: "A", mode: "reveal", bag: BAG, because: "sibling-lane", leftBy: "steward" }, "v1")).toEqual({ title: "A", mode: "reveal", recipe: "default", leftBy: "steward", leftId: "v1" });
    expect(doorArgsOfVotum("tiddler-delete", { title: "A", bag: BAG, because: "sibling-lane", leftBy: "steward" }, "v1"), "no mode: the layer's own road").toMatchObject({ bag: BAG, because: "sibling-lane", leftId: "v1" });
    expect(doorArgsOfVotum("tiddler-put", { title: "A", bag: BAG, leftId: "forged" }, "v1")).toEqual({ title: "A", bag: BAG });
  });
});
