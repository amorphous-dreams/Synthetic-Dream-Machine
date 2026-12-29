import { describe, expect, test, vi } from "vitest";
import type { PortGrant } from "@lararium/mesh/record-port";
import { bagUri } from "@lararium/mesh/lar-uris";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { readPortIslandMsg } from "@lararium/mesh/record-port";
import { AtomicMemoryStore as MemoryTiddlerStore } from "./atomic-memory-store.js";
import { hasRecordPort } from "../src/record-port-handler.js";
import type { IslandContext } from "../src/island-context.js";
import { makeWikiBehavior } from "../src/wiki-behavior.js";
import { VerbTable } from "../src/verb-dispatcher.js";
import { HERM_CANON } from "../src/canon-standing.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const kahuReachOfTab = await kahuHand();

const origin = { kind: "tw-local", instanceId: "foreign" } as const;
import { rig, settle, ioSettle, sendAwait, openMsg, writeMsg, askMsg, ofType, renderButton, addBag, verdict, WORKING } from "./record-port-real-rig.js";

describe("record port handler", () => {
  test("port refuses a non-atomic family without a member write; CONTROL: atomic layer writes the family", async () => {
    const r = await rig();
    const plainBacking = new MemoryTiddlerStore();
    let puts = 0;
    const plain = new Proxy(plainBacking, { get(target, key) {
      if (key === "writeFamily") return undefined;
      if (key === "put") return async (...args: Parameters<MemoryTiddlerStore["put"]>) => { puts++; return target.put(...args); };
      const value = Reflect.get(target, key, target) as unknown;
      return typeof value === "function" ? (value as (...args: unknown[]) => unknown).bind(target) : value;
    } });
    r.composite.addLayer({ bagId: "plain", store: plain, writable: true, defaultWritable: false });
    await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "PlainA", fields: { text: "a" }, bag: "plain" },
      { title: "PlainB", fields: { text: "b" }, bag: "plain" },
    ] });
    expect(verdict(r)).toBe("non-atomic-layer");
    expect(puts).toBe(0);
    expect(await plainBacking.get("PlainA")).toBeNull();
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "AtomicA", fields: { text: "a" } }, { title: "AtomicB", fields: { text: "b" } },
    ] });
    expect(verdict(r)).toBe("applied");
    const written = await r.store.get("AtomicB");
    expect(written?.tiddler).toMatchObject({ title: "AtomicB", text: "b" });
    expect(written?.meta?.deleted).not.toBe(true);
    await r.close();
  });




  test("two bag families echo separately before written; CONTROL: one family echoes once", async () => {
    const r = await rig();
    r.composite.addLayer({ bagId: "second", store: new MemoryTiddlerStore(), writable: true, defaultWritable: false });
    await r.send(openMsg());
    const before = r.messages.length;
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "FirstBag", fields: { text: "a" }, bag: WORKING },
      { title: "SecondBag", fields: { text: "b" }, bag: "second" },
    ] });
    const output = r.messages.slice(before).filter(message => message.type === "port:changes" || message.type === "port:written");
    expect(output.map(message => message.type)).toEqual(["port:changes", "port:changes", "port:written"]);
    expect(output.slice(0, 2).map(message => message.type === "port:changes" ? message.entries.map(entry => entry.title) : [])).toEqual([["FirstBag"], ["SecondBag"]]);
    const oneBefore = r.messages.length;
    await r.send(writeMsg("Single"));
    expect(r.messages.slice(oneBefore).filter(message => message.type === "port:changes")).toHaveLength(1);
    await r.close();
  });
  test("port-memory-family-lands-in-one-stretch: a foreign write fired inside a listener cannot split the family; CONTROL: a throwing listener leaves the commit standing", async () => {
    const r = await rig();
    await r.send(openMsg());
    const seen: string[] = [];
    let fired = false;
    r.composite.subscribe(change => {
      seen.push(change.title);
      if (change.title === "FamA" && !fired) { fired = true; void r.composite.put({ tiddler: { title: "Foreign", text: "c" } }, { kind: "tw-local", instanceId: "elsewhere" }); }
    });
    const before = r.messages.length;
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "FamA", fields: { text: "a" } }, { title: "FamB", fields: { text: "b" } },
    ] });
    await settle();
    // Both members applied before any listener ran, so a listener sees the whole family in the store.
    expect(await r.store.get("FamA")).not.toBeNull();
    expect(await r.store.get("FamB")).not.toBeNull();
    const entries = ofType(r.messages.slice(before) as never, "port:changes").flatMap(message => message.entries);
    // The port keeps the order the store fired (here the listener fired the foreign write between the members).
    expect(entries.map(entry => entry.title)).toEqual(seen.filter(title => entries.some(entry => entry.title === title)));
    // CONTROL: a listener that throws faults the listener, never the write.
    r.composite.subscribe(() => { throw new Error("listener fault"); });
    await r.send({ type: "port:write", portId: "p", records: [{ title: "FamC", fields: { text: "c" } }, { title: "FamD", fields: { text: "d" } }] });
    expect(verdict(r)).toBe("applied");
    await r.close();
  });
  test.each(["rewrite", "remove"] as const)("reentrant %s keeps the port aligned with the store", async (action) => {
    const r = await rig();
    await r.send(openMsg());
    let fired = false;
    r.composite.subscribe(change => {
      if (change.title !== "First" || fired) return;
      fired = true;
      if (action === "rewrite") void r.composite.put({ tiddler: { title: "Second", text: "new" } }, origin);
      else void r.composite.remove("Second", origin);
    });
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "First", fields: { text: "a" } }, { title: "Second", fields: { text: "old" } }, { title: "Steady", fields: { text: "c" } },
    ] });
    await settle();
    const last = (title: string) => ofType(r.messages, "port:changes").flatMap(message => message.entries).filter(entry => entry.title === title).at(-1);
    if (action === "rewrite") {
      expect((await r.store.get("Second"))?.tiddler["text"]).toBe("new");
      expect(last("Second")?.fields["text"]).toBe("new");
    } else {
      expect(await r.store.get("Second")).toBeNull();
      expect(last("Second")?.deleted).toBe(true);
    }
    expect(last("Steady")?.fields["text"]).toBe("c");
    await r.close();
  });

  test("port-says-canon-beside: the herm's port says held or edited beside each record, never in its fields, and a save carries none of it; CONTROL: another wiki says nothing", async () => {
    const canon = HERM_CANON[1]!;
    const stand = async (wikiSlug: string) => {
      const r = await rig({}, undefined, undefined, { recipe: { wikiSlug } as never });
      const floor = new MemoryTiddlerStore(canon);
      for (const title of ["Held", "Edited", "Same", "Gone", "Meme", "Meme#/part", "Meme#/other", "lar:///t/meme", "lar:///t/meme#/part"]) await floor.put({ tiddler: { title, text: title === "Meme" ? "<<~ kahea ahu slot=`#/part`>>\n\n<<~ kahea ahu slot=`#/other`>>" : title === "lar:///t/meme" ? "<<~ kahea ahu slot=`#/part`>>" : "canon's words" } }, origin);
      await r.composite.addLayer({ bagId: canon, store: floor, writable: false, defaultWritable: false }, 0);
      await r.composite.put({ tiddler: { title: "Edited", text: "a person's words" } }, origin);
      await r.composite.put({ tiddler: { title: "Mine", text: "never canon's" } }, origin);
      // A copy in the working layer that says canon's own words still reads held: the two CIDs decide, never the layer.
      await r.composite.put({ tiddler: { title: "Same", text: "canon's words" } }, origin);
      await r.send(openMsg());
      await ioSettle();
      return { r, floor };
    };
    const words = (records: readonly { title: string; canon?: string; fields: Record<string, string> }[]) => Object.fromEntries(records.map(record => [record.title, record.canon]));
    const { r, floor } = await stand("herm");
    const snapshot = ofType(r.messages, "port:snapshot").flatMap(msg => msg.records);
    expect(words(snapshot)).toMatchObject({ Held: "held", Edited: "edited", Same: "held", Meme: "held", "Meme#/part": "held", "Meme#/other": "held" });
    expect(words(snapshot)["Mine"]).toBeUndefined();
    expect(snapshot.every(record => !("canon" in record.fields))).toBe(true);
    // A save of canon's page rests in the working layer: the answer says edited, and the record that rests carries no such field.
    await sendAwait(r, writeMsg("Held", { text: "a person's edit" }));
    const answer = ofType(r.messages, "port:written").flatMap(msg => msg.records).find(record => record.title === "Held");
    expect(answer?.canon).toBe("edited");
    expect(Object.keys((await r.composite.get("Held"))!.tiddler)).not.toContain("canon");
    expect((await floor.get("Held"))?.tiddler["text"]).toBe("canon's words");
    // One section's edit says edited of that section; the page keeps the word beside its own store.
    await sendAwait(r, writeMsg("Meme#/part", { text: "a section's edit" }));
    expect(ofType(r.messages, "port:written").flatMap(msg => msg.records).find(record => record.title === "Meme#/part")?.canon).toBe("edited");
    // The meme's parent answers for the whole meme; the section nobody touched still reads held.
    const loaded = async (title: string) => { await r.send(askMsg("load", { subject: title })); await ioSettle(); return (ofType(r.messages, "port:answer").at(-1)?.result as Array<{ canon?: string }>)[0]?.canon; };
    expect([await loaded("Edited"), await loaded("Meme"), await loaded("Meme#/other")]).toEqual(["edited", "edited", "held"]);
    // A page deleted in the herm over canon: the leave says edited beside it.
    await sendAwait(r, { type: "port:write", portId: "p", records: [{ title: "Gone", fields: {}, tombstone: true, mode: "kapae" }] } as never);
    const gone = ofType(r.messages, "port:written").flatMap(msg => msg.records).find(record => record.title === "Gone");
    expect(gone).toMatchObject({ deleted: true, canon: "edited" });
    expect((await floor.get("Gone"))?.tiddler["text"]).toBe("canon's words");
    // A section's move tells its page afresh: the page's own entry follows the section's in the changes, marked for the whole meme.
    await sendAwait(r, writeMsg("lar:///t/meme#/part", { text: "a section's edit" }));
    await ioSettle();
    expect(ofType(r.messages, "port:changes").flatMap(msg => msg.entries).some(entry => entry.title === "lar:///t/meme" && entry.canon === "edited")).toBe(true);
    // A port that opens over a hidden canon title hears of it as a leave marked edited, so its page can offer canon's words again.
    await sendAwait(r, { type: "port:write", portId: "p", records: [{ title: "Meme#/other", fields: {}, tombstone: true, mode: "kapae" }] } as never);
    const before = ofType(r.messages, "port:snapshot").length;
    await r.send(openMsg());
    await ioSettle();
    const again = ofType(r.messages, "port:snapshot").slice(before).flatMap(msg => msg.records);
    expect(again.filter(record => record.deleted).map(({ title, canon }) => ({ title, canon })).sort((a, b) => a.title.localeCompare(b.title))).toEqual([{ title: "Gone", canon: "edited" }, { title: "Meme#/other", canon: "edited" }]);
    await r.close();
    const other = await stand("daemon");
    expect(ofType(other.r.messages, "port:snapshot").flatMap(msg => msg.records).some(record => record.canon !== undefined)).toBe(false);
    await other.r.close();
  });

  test("port-write-explicit-system-bag-meets-kahu: an edit grant does not reach canon; CONTROL: an explicit user bag lands", async () => {
    const canon = "lar:///ha.ka.ba/bags/lararium";
    const r = await rig();
    const canonStore = addBag(r, canon);
    await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Canon", fields: { text: "x" }, bag: canon }] });
    expect(verdict(r)).toBe("kahu-reach");
    expect(await canonStore.get("Canon")).toBeNull();
    const user = addBag(r, "second");
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Mine", fields: { text: "x" }, bag: "second" }] });
    expect(verdict(r)).toBe("applied");
    expect(await user.get("Mine")).not.toBeNull();
    await r.close();
  });

  test("port-write-tab-meets-kahu-alone (seat-canon-reach control): a tab whose hand holds the Kahu cabal hears that canon rests in git, never the seat's refusal", async () => {
    const canon = "lar:///ha.ka.ba/bags/lararium";
    const r = await rig({ kahuReach: () => kahuReachOfTab });
    const canonStore = addBag(r, canon);
    await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Canon", fields: { text: "x" }, bag: canon }] });
    expect(verdict(r)).toBe("canon-rests-in-git");
    expect(await canonStore.get("Canon")).toBeNull();
    await r.close();
  });


  test("port-write-named-bag-needs-a-bag-grant: a wiki edit grant does not reach another mounted bag; CONTROL: the lent bag lands", async () => {
    const r = await rig({ bagGrant: (_portId, _actor, bag) => bag === "granted" });
    const daemon = addBag(r, "daemon");
    addBag(r, "granted");
    await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Probe", fields: { text: "x" }, bag: "daemon" }] });
    expect(verdict(r)).toBe("bag-not-granted");
    expect(await daemon.get("Probe")).toBeNull();
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Probe", fields: { text: "x" }, bag: "granted" }] });
    expect(verdict(r)).toBe("applied");
    const bare = await rig({}, hasRecordPort({ mayEdit: () => true }));
    await bare.send(openMsg());
    await bare.send({ type: "port:write", portId: "p", records: [{ title: "Probe", fields: { text: "x" }, bag: WORKING }] });
    expect(verdict(bare)).toBe("bag-not-granted");
    await r.close(); await bare.close();
  });

  test("port-open-count-is-bounded: an open past maxPorts gets a reset and holds nothing; CONTROL: a closed slot admits the next", async () => {
    const r = await rig({ maxPorts: 2 });
    await r.send(openMsg("a1", { actor: "x1" })); await r.send(openMsg("a2", { actor: "x2" }));
    await r.send(openMsg("a3", { actor: "x3" }));
    expect(ofType(r.messages, "port:reset").filter(message => message.portId === "a3")).toHaveLength(1);
    expect(ofType(r.messages, "port:snapshot").some(message => message.portId === "a3")).toBe(false);
    await r.send({ type: "port:close", portId: "a1" });
    await r.send(openMsg("a3", { actor: "x3" }));
    expect(ofType(r.messages, "port:snapshot").some(message => message.portId === "a3")).toBe(true);
    await r.close();
  });

  test("port-ask-queue-is-bounded: asks past maxAsks refuse ask-queue-full while reads are held; CONTROL: the held asks answer and a later ask is admitted", async () => {
    const r = await rig({ maxAsks: 2 });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    const read = r.composite.resolveLayered.bind(r.composite);
    r.composite.standsNow = () => undefined;   // a layer answers this title only by reading
    r.composite.resolveLayered = async (title: string) => { await gate; return read(title); };
    await r.send(openMsg());
    for (let index = 0; index < 4; index++) await r.send(askMsg("load", { askId: `l${index}`, titles: ["Ordinary"], fields: ["text"] }));
    const refused = ofType(r.messages, "port:answer").filter(message => message.status === "refused" && message.reason === "ask-queue-full");
    expect(refused.map(message => message.askId)).toEqual(["l2", "l3"]);
    release(); await ioSettle();
    expect(ofType(r.messages, "port:answer").filter(message => message.status === "answered").map(message => message.askId).sort()).toEqual(["l0", "l1"]);
    await r.send(askMsg("load", { askId: "l9", titles: ["Ordinary"], fields: ["text"] })); await ioSettle();
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ askId: "l9", status: "answered" });
    await r.close();
  });

  test("port-one-island-one-face: an open under a second face gets a reset and holds nothing; CONTROL: the first face reopens and a lent-less island serves", async () => {
    let face = { id: "first" };
    const r = await rig({ faceOf: () => face });
    await r.send(openMsg("f1", { actor: "x1" }));
    face = { id: "second" };
    await r.send(openMsg("f2", { actor: "x2" }));
    expect(ofType(r.messages, "port:reset").filter(message => message.portId === "f2")).toHaveLength(1);
    expect(ofType(r.messages, "port:snapshot").some(message => message.portId === "f2")).toBe(false);
    face = { id: "first" };
    await r.send(openMsg("f3", { actor: "x3" }));
    expect(ofType(r.messages, "port:snapshot").some(message => message.portId === "f3")).toBe(true);
    const bare = await rig();
    await bare.send(openMsg("b1")); await bare.send(openMsg("b2", { actor: "other" }));
    expect(ofType(bare.messages, "port:snapshot").some(message => message.portId === "b2")).toBe(true);
    await r.close(); await bare.close();
  });

  test("RED port-a-place-wiki-serves-every-face: a second face's page opens the herm beside the first's, and each keeps its own port; CONTROL: a wiki of a face's own turns it away", async () => {
    for (const [wikiSlug, serves] of [["herm", true], ["forge", false]] as const) {
      const r = await rig({ faceOf: (portId) => ({ id: portId.startsWith("a") ? "first" : "second" }) }, undefined, undefined, { recipe: { wikiSlug } as never });
      await r.send(openMsg("a1", { actor: "x1" })); await r.send(openMsg("b1", { actor: "x2" }));
      await vi.waitFor(() => expect(ofType(r.messages, serves ? "port:snapshot" : "port:reset").some(message => message.portId === "b1")).toBe(true));
      await r.send(askMsg("load", { portId: "a1", askId: "still", titles: ["Ordinary"], fields: ["text"] })); await ioSettle();
      expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ portId: "a1", askId: "still", status: "answered" });
      await r.close();
    }
  });

  test("port-face-key-is-the-stable-id: a renewed proof for the same face reopens; CONTROL: a lookup that throws or names no id opens nothing", async () => {
    let face: Record<string, unknown> | undefined = { id: "alice", proof: { nonce: 1 } };
    let fault = false;
    const r = await rig({ faceOf: () => { if (fault) throw new Error("lookup fault"); return face; } });
    await r.send(openMsg("q1", { actor: "x1" }));
    face = { proof: { nonce: 2 }, id: "alice" };
    await r.send(openMsg("q2", { actor: "x2" }));
    expect(ofType(r.messages, "port:snapshot").some(message => message.portId === "q2")).toBe(true);
    fault = true;
    await r.send(openMsg("q3", { actor: "x3" }));
    fault = false; face = { role: "guest" };
    await r.send(openMsg("q4", { actor: "x4" }));
    for (const portId of ["q3", "q4"]) {
      expect(ofType(r.messages, "port:reset").filter(message => message.portId === portId)).toHaveLength(1);
      expect(ofType(r.messages, "port:snapshot").some(message => message.portId === portId)).toBe(false);
    }
    await r.close();
  });

  test("port-face-must-hold-for-every-ask-and-write: a face that changes after the open is refused face-changed; CONTROL: the same id still asks and writes", async () => {
    let face: Record<string, unknown> = { id: "alice" };
    const r = await rig({ faceOf: () => face, authority: () => ({ allowed: true }) });
    await r.send(openMsg());
    face = { id: "alice", proof: 2 };
    await r.send(askMsg("load", { askId: "same", titles: ["Ordinary"], fields: ["text"] })); await ioSettle();
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ askId: "same", status: "answered" });
    await r.send(writeMsg("SameFace"));
    expect(verdict(r)).toBe("applied");
    face = { id: "bob" };
    expect(r.messages.some(message => message.type === "port:answer" && (message as { askId?: string }).askId === "swap")).toBe(false);
    await r.send(askMsg("load", { askId: "swap", titles: ["Ordinary"], fields: ["text"] })); await ioSettle();
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ askId: "swap", status: "refused", reason: "face-changed" });
    // The first refusal retired the port: nothing it sends afterwards acts or answers.
    await r.send(askMsg("invoke", { askId: "swap-inv", renderCursor: "x", affordanceId: "a1" })); await ioSettle();
    expect(ofType(r.messages, "port:answer").some(message => message.askId === "swap-inv")).toBe(false);
    await r.send(writeMsg("SwapFace"));
    expect(ofType(r.messages, "port:written")).toHaveLength(1);
    expect(await r.store.get("SwapFace")).toBeNull();
    face = { id: "alice" };
    await r.send(openMsg("again"));
    face = { id: "bob" };
    await r.send({ type: "port:presence", portId: "again", actorKey: "again", beat: 1 });   // a control message retires the port too
    face = { id: "alice" };
    await r.send(openMsg("again2"));
    face = { id: "bob" };
    await r.send({ ...writeMsg("SwapFace2"), portId: "again2" });
    expect([ofType(r.messages, "port:written").length, ofType(r.messages, "port:reset").at(-1)]).toMatchObject([1, { portId: "again2", reason: "island-restarted" }]);
    expect(await r.store.get("SwapFace2")).toBeNull();
    await r.close();
  });

  test("port-moved-face-gets-no-presence-and-no-further-verb-grants: a recipient whose face moved hears nothing and retires; CONTROL: a steady recipient hears the beat", async () => {
    let faceQ: Record<string, unknown> = { id: "alice" };
    const r = await rig({ faceOf: portId => portId === "q" ? faceQ : { id: "alice" } });
    await r.send(openMsg("p", { actor: "xp" })); await r.send(openMsg("q", { actor: "xq" })); await r.send(openMsg("s", { actor: "xs" }));
    faceQ = { id: "bob" };
    const before = r.messages.length;
    await r.send({ type: "port:presence", portId: "p", actorKey: "xp", beat: 1 });
    const heard = (portId: string) => r.messages.slice(before).some(message => message.type === "port:presence" && message.portId === portId);
    expect(heard("s")).toBe(true);
    expect(heard("q")).toBe(false);
    await r.send({ type: "port:presence", portId: "p", actorKey: "xp", beat: 2 });
    expect(r.messages.slice(before).filter(message => message.type === "port:presence" && message.portId === "q")).toHaveLength(0);
    await r.close();
  });

  test("port-verb-grant-pending-while-the-face-moves-grants-nothing: a positive proof that settles after the move is refused; CONTROL: a steady face's pending proof lands", async () => {
    let face: Record<string, unknown> = { id: "alice" };
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let grantStarted!: () => void;
    const started = new Promise<void>(resolve => { grantStarted = resolve; });
    let hold = true;
    const r = await rig({ faceOf: () => face, authority: () => ({ allowed: true }),
      verbCap: () => async () => { if (hold) { grantStarted(); await gate; } return { ok: true }; } });
    await r.send(openMsg());
    await r.store.put({ tiddler: { title: "Keep", text: "stays" } }, origin);
    const pending = askMsg("verb", { askId: "slow", subject: "CLEAR", args: { bag: WORKING } });
    await r.send(pending);
    await started;
    face = { id: "bob" };
    release(); await ioSettle();
    expect(ofType(r.messages, "port:answer").some(message => message.askId === "slow" && message.status === "answered")).toBe(false);
    expect((await r.store.get("Keep"))?.meta?.deleted).not.toBe(true);
    face = { id: "alice" };
    hold = false;
    await r.send(openMsg("again", { actor: "again" }));
    await r.send({ ...askMsg("verb", { askId: "steady", subject: "CLEAR", args: { bag: WORKING } }), portId: "again" }); await ioSettle();
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ askId: "steady", status: "answered" });
    expect((await r.store.get("Keep"))?.meta?.deleted).toBe(true);
    await r.close();
  });

  test("port-echo-survives-an-earlier-throwing-listener: a composite listener that throws never starves the port; CONTROL: both members still echo", async () => {
    const r = await rig({}, undefined, composite => { composite.subscribe(() => { throw new Error("earlier listener fault"); }); });
    await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [{ title: "EA", fields: { text: "a" } }, { title: "EB", fields: { text: "b" } }] });
    const entries = ofType(r.messages, "port:changes").flatMap(message => message.entries);
    expect(entries.map(entry => entry.title).sort()).toEqual(["EA", "EB"]);
    expect(verdict(r)).toBe("applied");
    await r.close();
  });
  test("port-verb-no-authority and port-verb-guest-refused; CONTROL: admin runs once with proven identity and targets", async () => {
    let runs = 0;
    const verbs = () => { const table = new VerbTable(); table.register("probe", async (args, context) => {
      runs++;
      expect(args).toEqual({ word: "yes" });
      expect(context.invocation.targets).toEqual(["Target"]);
      expect(context.invocation.requestedBy).toBe("admin-id");
      expect(await context.cap("edit", WORKING)).toEqual({ ok: true });
      return { ran: true };
    }); return table; };
    const face = { id: "admin-id", role: "admin" };
    const r = await rig({ verbs, faceOf: () => face });
    await r.send(openMsg());
    const ask = askMsg("verb", { subject: "probe", args: { word: "yes" }, titles: ["Target"] });
    await r.send(ask);
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "no-authority" });
    expect(runs).toBe(0);
    await r.close();
    let role = "guest";
    const gated = await rig({ verbs, faceOf: () => ({ ...face, role }), verbCap: () => async () => ({ ok: true }), authority: req =>
      (req.provenFace as { role: string }).role === "admin" ? { allowed: true } : { allowed: false, reason: "guest" } });
    await gated.send(openMsg());
    await gated.send(ask);
    expect(ofType(gated.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "guest" });
    expect(runs).toBe(0);
    role = "admin";
    await gated.send(ask);
    expect(ofType(gated.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: { ran: true } });
    expect(runs).toBe(1);
    await gated.close();
  });

  test("port-verb-system-kahu-refused: admin cannot CLEAR system canon without reach; CONTROL: CLEAR user bag succeeds", async () => {
    const r = await rig({ faceOf: () => ({ id: "admin", role: "admin" }), verbCap: () => async () => ({ ok: true }), authority: () => ({ allowed: true }) });
    await r.send(openMsg());
    await sendAwait(r, askMsg("verb", { subject: "CLEAR", args: { bag: "lar:///ha.ka.ba/bags/lararium" } }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "kahu-reach" });
    await sendAwait(r, askMsg("verb", { subject: "CLEAR", args: { bag: WORKING } }));
    expect(ofType(r.messages, "port:answer").at(-1)?.status).toBe("answered");
    await r.close();
  });

  test("port-verb-no-proven-face and unknown verb refuse; CONTROL: known verb reaches its handler", async () => {
    let runs = 0;
    const table = new VerbTable();
    table.register("known", async () => { runs++; return { ok: true }; });
    let face: object | undefined = { id: "admin" };
    const r = await rig({ faceOf: () => face, authority: () => ({ allowed: true }), verbs: () => table });
    await r.send(openMsg());
    face = undefined;   // the binding loses its proof after the open: the port reads it as a changed face
    await r.send(askMsg("verb", { subject: "known" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "face-changed" });
    expect(runs).toBe(0);
    face = { id: "admin" };
    await r.send(openMsg());   // the changed face retired the port; the proven face opens it afresh
    await r.send(askMsg("verb", { subject: "absent" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "no-such-verb" });
    await r.send(askMsg("verb", { subject: "known" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: { ok: true } });
    expect(runs).toBe(1);
    await r.close();
  });

  test("port-verb-copy-bag-grants: a gated face denied source or destination lands nothing; CONTROL: both grants copy once", async () => {
    const source = "lar:///test/port/source";
    const destination = "lar:///test/port/destination";
    const face = { id: "verified" };
    let denied: string | undefined = source;
    const checks: Array<[object, string, string]> = [];
    const r = await rig({ faceOf: () => face, authority: () => ({ allowed: true }),
      verbCap: (proven, portId) => async (access, bag) => {
        checks.push([proven, portId, `${access}:${bag}`]);
        return bag === denied ? { ok: false, reason: "withheld" } : { ok: true };
      } });
    const from = addBag(r, source);
    const to = addBag(r, destination);
    await from.put({ tiddler: { title: "CopyMe", text: "source" } }, origin);
    await r.send(openMsg());
    const copy = (askId: string) => askMsg("verb", { askId, subject: "COPY",
      args: { title: "CopyMe", "from-bag": source, "to-bag": destination, "change-id": askId } });
    await sendAwait(r, copy("source-denied"));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cap-denied" });
    expect(await to.get("CopyMe")).toBeNull();
    denied = destination;
    await sendAwait(r, copy("destination-denied"));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cap-denied" });
    expect(await to.get("CopyMe")).toBeNull();
    denied = undefined;
    await sendAwait(r, copy("allowed"));
    expect(ofType(r.messages, "port:answer").at(-1)?.status).toBe("answered");
    expect((await to.get("CopyMe"))?.tiddler.text).toBe("source");
    expect(checks).toContainEqual([face, "p", `read:${source}`]);
    expect(checks).toContainEqual([face, "p", `edit:${destination}`]);
    expect(ofType(r.messages, "port:changes").flatMap(message => message.entries).filter(entry => entry.title === "CopyMe")).toHaveLength(1);
    await r.close();
  });

  test("port-verb-repack-read-grant: a gated face without read refuses; CONTROL: a lent read returns the pack", async () => {
    const bag = "lar:///test/port/pack";
    let read = false;
    let storeReads = 0;
    const r = await rig({ faceOf: () => ({ id: "verified" }), authority: () => ({ allowed: true }),
      verbCap: () => async (access, requested) => ({ ok: read && access === "read" && requested === bag, reason: "withheld" }) });
    const store = new MemoryTiddlerStore(bag);
    const get = store.get.bind(store);
    store.get = async (...args) => { storeReads++; return get(...args); };
    r.composite.addLayer({ bagId: bag, store, writable: true, defaultWritable: false });
    await store.put({ tiddler: { title: "$:/config/OriginalTiddlerPaths", text: JSON.stringify({ Member: "bundle.json" }) } }, origin);
    await store.put({ tiddler: { title: "Member", text: "body" } }, origin);
    await r.send(openMsg());
    storeReads = 0;   // the setup puts read the layer; count only what the verb reads
    await sendAwait(r, askMsg("verb", { askId: "repack-denied", subject: "REPACK", args: { bag, "pack-path": "bundle.json" } }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "verb-unavailable" });
    expect(storeReads).toBe(0);
    read = true;
    await sendAwait(r, askMsg("verb", { askId: "repack-allowed", subject: "REPACK", args: { bag, "pack-path": "bundle.json" } }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: { verb: "REPACK", path: "bundle.json", count: 1 } });
    expect(storeReads).toBeGreaterThan(0);
    await r.close();
  });

  test("port-verb-default-cap-denies: a gated verb's bag check refuses without a lend; CONTROL: a lent cap permits it", async () => {
    const face = { id: "verified" };
    const ask = askMsg("verb", { subject: "CLEAR", args: { bag: WORKING } });
    const denied = await rig({ faceOf: () => face, authority: () => ({ allowed: true }) });
    await denied.send(openMsg()); await sendAwait(denied, ask);
    expect(ofType(denied.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cap-denied" });
    expect(ofType(denied.messages, "port:answer").at(-1)).not.toHaveProperty("result");
    await denied.close();
    const allowed = await rig({ faceOf: () => face, authority: () => ({ allowed: true }),
      verbCap: () => async () => ({ ok: true }) });
    await allowed.send(openMsg()); await sendAwait(allowed, ask);
    expect(ofType(allowed.messages, "port:answer").at(-1)?.status).toBe("answered");
    await allowed.close();
  });

  test("port-verb-refusal-keeps-verifier-diagnostic-private; CONTROL: lent grant answers CLEAR", async () => {
    const face = { id: "verified" };
    const privateReason = "grant document <private-id> not found";
    let grant = false;
    const r = await rig({ faceOf: () => face, authority: () => ({ allowed: true }),
      verbCap: () => async () => grant ? { ok: true } : { ok: false, reason: privateReason } });
    await r.send(openMsg());
    await sendAwait(r, askMsg("verb", { askId: "private-refusal", subject: "CLEAR", args: { bag: WORKING } }));
    const denied = ofType(r.messages, "port:answer").at(-1);
    expect(denied).toMatchObject({ status: "refused", reason: "cap-denied" });
    expect(denied).not.toHaveProperty("result");
    expect(JSON.stringify(denied)).not.toContain("private-id");
    grant = true;
    await sendAwait(r, askMsg("verb", { askId: "granted", subject: "CLEAR", args: { bag: WORKING } }));
    expect(ofType(r.messages, "port:answer").at(-1)?.status).toBe("answered");
    await r.close();
  });

  test("port-cas-tier-refusals read no bytes; CONTROL: public matching bytes answer", async () => {
    const bytes = new TextEncoder().encode("public body");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const cid = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    let reads = 0;
    let tier: "veil" | "personagroup" | "contract" | "public" | undefined;
    let returned: Uint8Array | null = bytes;
    const r = await rig({ casTierOf: () => tier });
    r.ctx.resolveByCid = async () => { reads++; return returned; };
    await r.send(openMsg());
    const ask = askMsg("cas", { subject: cid });
    for (const [next, reason] of [[undefined, "cas-tier-unknown"], ["veil", "cas-private"], ["personagroup", "cas-private"], ["contract", "cas-contract"]] as const) {
      tier = next;
      await sendAwait(r, ask);
      expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason });
      expect(reads).toBe(0);
    }
    tier = "public";
    returned = null;
    await sendAwait(r, ask);
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cas-missing" });
    returned = new Uint8Array([1]);
    await sendAwait(r, ask);
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cas-corrupt" });
    returned = bytes;
    await sendAwait(r, ask);
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: { cid, bytesBase64: "cHVibGljIGJvZHk=" } });
    await r.close();
  });

  test("port-cas-default-tier-unknown and bad cid refuse; CONTROL: public tier requires resolver", async () => {
    const r = await rig();
    await r.send(openMsg());
    await sendAwait(r, askMsg("cas", { subject: "bad" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "bad-cid" });
    await sendAwait(r, askMsg("cas", { subject: "a".repeat(64) }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cas-tier-unknown" });
    await r.close();
    const publicPort = await rig({ casTierOf: () => "public" });
    await publicPort.send(openMsg());
    await sendAwait(publicPort, askMsg("cas", { subject: "a".repeat(64) }));
    expect(ofType(publicPort.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "cas-unavailable" });
    await publicPort.close();
  });

  test("port-cas-parts: a heavy body answers in parts that join whole, and a part no body has refuses; CONTROL: a small body answers at once", async () => {
    const small = new TextEncoder().encode("small");
    const digest = await crypto.subtle.digest("SHA-256", small);
    const cid = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const r = await rig({ casTierOf: () => "public" });
    const heavy = new Uint8Array(786_433).fill(7);
    const heavyCid = Buffer.from(await crypto.subtle.digest("SHA-256", heavy)).toString("hex");
    r.ctx.resolveByCid = async () => heavy;
    await r.send(openMsg());
    const parts: Buffer[] = [];
    for (const after of [undefined, "786432"]) {
      await sendAwait(r, askMsg("cas", { subject: heavyCid, ...(after === undefined ? {} : { after }) }));
      const answer = ofType(r.messages, "port:answer").at(-1) as { status: string; result: { bytesBase64: string; next?: string } };
      expect([answer.status, answer.result.next]).toEqual(["answered", after === undefined ? "786432" : undefined]);
      parts.push(Buffer.from(answer.result.bytesBase64, "base64"));
    }
    expect(Buffer.concat(parts).equals(heavy)).toBe(true);
    await sendAwait(r, askMsg("cas", { subject: heavyCid, after: "-1" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "refused", reason: "bad-part" });
    r.ctx.resolveByCid = async () => small;
    await sendAwait(r, askMsg("cas", { subject: cid }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered", result: { cid, bytesBase64: "c21hbGw=" } });
    await r.close();
  });
  test("port-write-needs-server-grant: edits request without lookup refuses; CONTROL: server grant writes once", async () => {
    const denied = await rig({}, hasRecordPort());
    await denied.send(openMsg());
    await denied.send(writeMsg("Denied"));
    expect(verdict(denied)).toBe("edits-not-granted");
    expect(await denied.composite.get("Denied")).toBeNull();
    await denied.close();

    const granted = await rig({ mayEdit: (portId, actor) => portId === "p" && actor === "p" });
    await granted.send(openMsg());
    await granted.send(writeMsg("Allowed"));
    expect(verdict(granted)).toBe("applied");
    expect(await granted.composite.get("Allowed")).not.toBeNull();
    expect(ofType(granted.messages, "port:changes").flatMap(message => message.entries).filter(entry => entry.title === "Allowed")).toHaveLength(1);
    await granted.close();
  });

  test("port-write-revoked-server-grant: false lookup for port refuses; CONTROL: true lookup writes", async () => {
    let allowed = false;
    const r = await rig({ mayEdit: (portId, actor) => allowed && portId === "p" && actor === "p" });
    await r.send(openMsg());
    await r.send(writeMsg("Denied"));
    expect(verdict(r)).toBe("edits-not-granted");
    expect(await r.composite.get("Denied")).toBeNull();
    allowed = true;
    await r.send(writeMsg("Allowed"));
    expect(verdict(r)).toBe("applied");
    expect(await r.composite.get("Allowed")).not.toBeNull();
    await r.send(openMsg("p", { edits: false }));
    await r.send(writeMsg("NoRequest"));
    expect(verdict(r)).toBe("edits-not-granted");
    expect(await r.composite.get("NoRequest")).toBeNull();
    await r.close();
  });

  test("a record heavier than the port's batch crosses whole in a chunk of its own, and its neighbours cross beside it", async () => {
    const r = await rig();
    const picture = "x".repeat(9000);
    for (const [title, text] of [["Picture", picture], ["Page", "words"]]) await r.store.put({ tiddler: { title, text, type: "image/png" } } as never, { kind: "canon-hydrate", receipt: "t" });
    await r.send(openMsg());
    const parts = ofType(r.messages, "port:snapshot");
    expect(parts.map(part => part.records.map(({ title, fields }) => [title, fields.text])).sort((one, two) => String(one[0]?.[0]).localeCompare(String(two[0]?.[0])))).toEqual([[["Page", "words"]], [["Picture", picture]]]);
    expect(parts.flatMap(part => part.records).some(record => "omitted" in record)).toBe(false);
  });
  test("port-whole-or-named: a record no message can carry stays out, and its bag's arriving tiddler names it; it leaves the roll once it can cross; CONTROL: its neighbour crosses whole", async () => {
    const r = await rig();
    const wide = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`f${i}`, "x"]));
    await r.store.put({ tiddler: { title: "Book", ...wide } } as never, { kind: "canon-hydrate", receipt: "t" });
    await r.store.put({ tiddler: { title: "Page", text: "words" } } as never, { kind: "canon-hydrate", receipt: "t" });
    await r.send(openMsg());
    const records = ofType(r.messages, "port:snapshot").flatMap(part => part.records);
    expect(records.map(record => record.title).sort()).toEqual([`$:/temp/lares/arriving/${WORKING}`, "Page"]);
    expect(records.find(record => record.title.startsWith("$:/temp/"))?.fields).toMatchObject({ bag: WORKING, list: "Book", offers: "wiki" });
    expect(records.every(record => record.title === "Page" ? record.fields.text === "words" : true)).toBe(true);
    await r.composite.put({ tiddler: { title: "Book", text: "short now" } }, origin); await settle();
    const changes = ofType(r.messages, "port:changes").flatMap(part => part.entries);
    expect(changes).toEqual([{ title: "Book", fields: { title: "Book", text: "short now" }, bag: WORKING }, { title: `$:/temp/lares/arriving/${WORKING}`, fields: {}, deleted: true }]);
    await r.close();
  });
  test("port-record-has-no-size: a record of 9 MB lands from a write, answers whole, and crosses whole in the next snapshot", async () => {
    const r = await rig(), tome = "x".repeat(9 * 1024 * 1024);
    await r.send(openMsg());
    await r.send(writeMsg("Tome", { text: tome }));
    expect(verdict(r)).toBe("applied");
    expect(ofType(r.messages, "port:written").at(-1)!.records[0]!.fields.text?.length).toBe(tome.length);
    await r.send(openMsg("q"));
    const records = ofType(r.messages, "port:snapshot").filter(part => part.portId === "q").flatMap(part => part.records);
    expect(records.map(record => [record.title, record.fields.text?.length])).toEqual([["Tome", tome.length]]);
    await r.close();
  });
  test("port-rejected-opening-read-resets: failed entries resets; CONTROL: fresh read snapshots", async () => {
    const r = await rig();
    await r.composite.put({ tiddler: { title: "Before", text: "one" } }, origin); await settle();
    const original = r.composite.entries.bind(r.composite);
    let reject!: (reason: Error) => void;
    const held = new Promise<void>((_resolve, fail) => { reject = fail; });
    let first = true;
    r.composite.entries = async () => {
      if (first) { first = false; await held; }
      return original();
    };
    await r.send(openMsg());
    await r.composite.put({ tiddler: { title: "After", text: "two" } }, origin); await settle();
    reject(new Error("read-failed")); await settle();
    expect(ofType(r.messages, "port:reset").at(-1)).toMatchObject({ portId: "p", reason: "open-failed" });
    expect(ofType(r.messages, "port:snapshot")).toHaveLength(0);
    expect(ofType(r.messages, "port:changes")).toHaveLength(0);
    await r.composite.put({ tiddler: { title: "Third", text: "three" } }, origin); await settle();
    await r.send(openMsg());
    expect(ofType(r.messages, "port:snapshot").at(-1)?.records.map(record => record.title)).toEqual(["Before", "After", "Third"]);
    await r.close();
  });



  test("port-family-refusal-carries-reason: a family refused by name answers that name, whole or partial; CONTROL: a plain fault names write-failed, a landed write names none", async () => {
    const r = await rig();
    addBag(r, "second");
    await r.send(openMsg());
    const original = r.composite.writeFamily.bind(r.composite);
    let fault: "sealed-default" | "sealed-second" | "plain" | null = "sealed-default";
    r.composite.writeFamily = async (...args) => {
      const bag = args[3]?.bag;
      if (fault === "sealed-default" && bag === WORKING) throw new VerbRefusal("sealed-document-unopened", "sealed-document-unopened: the working layer stands read-only");
      if (fault === "sealed-second" && bag === "second") throw new VerbRefusal("sealed-document-unopened", "sealed-document-unopened: the second bag stands read-only");
      if (fault === "plain" && bag === WORKING) throw new Error("transient");
      return original(...args);
    };
    await r.send(writeMsg("Whole"));
    const whole = ofType(r.messages, "port:written").at(-1)!;
    expect(whole.records).toEqual([{ title: "Whole", fields: {}, deleted: true, refused: "sealed-document-unopened" }]);
    // The answer a TW5 caller reads crosses the wire: the answer naming its reason passes the port's own reader.
    expect(readPortIslandMsg(JSON.parse(JSON.stringify(whole)))).not.toBeNull();
    fault = "sealed-second";
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "First", fields: { text: "one" } }, { title: "Second", fields: { text: "two" }, bag: "second" },
    ] });
    expect(ofType(r.messages, "port:written").at(-1)!.records.map(record => [record.title, record.refused])).toEqual([["First", undefined], ["Second", "sealed-document-unopened"]]);
    fault = "plain";
    await r.send(writeMsg("Plain"));
    expect(verdict(r)).toBe("write-failed");
    fault = null;
    await r.send(writeMsg("Landed"));
    expect(verdict(r)).toBe("applied");
    await r.close();
  });




  test("port-tw5-change-stales-render: local wiki event refuses old affordance; CONTROL: quiet render invokes", async () => {
    const r = await rig({ faceOf: () => ({ id: "face" }), authority: () => ({ allowed: true }) });
    const { renderCursor, affordanceId } = await renderButton(r);
    await r.send(askMsg("invoke", { renderCursor, affordanceId }));
    expect(r.invoked).toBe(1);
    r.wikiChange();
    await r.send(askMsg("invoke", { renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("stale-cursor");
    expect(r.invoked).toBe(1);
    await r.send(askMsg("render", { subject: "Ordinary", form: "blocks" }));
    // The render's own two and the port's listener for the engine's arriving tiddlers.
    expect(r.wikiListenerCount).toBe(3);
    await r.close(); expect(r.wikiListenerCount).toBe(0);
  });

  test("port-write-refused-by-title: a save turned down names itself, the save beside it lands, and a delete beside it stands back; CONTROL: beside good saves the delete goes", async () => {
    const r = await rig();
    await r.send(openMsg());
    await r.send(writeMsg("Old"));
    const leave = { title: "Old", fields: {}, tombstone: true, mode: "reveal" } as const;
    const answered = () => ofType(r.messages, "port:written").at(-1)!.records.map(record => [record.title, record.refused, record.fields["text"], record.deleted]);
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Ordinary", fields: { text: "new" } }, { title: "$:/StoryList", fields: { text: "private" } }, leave] });
    expect(answered()).toEqual([["Ordinary", undefined, "new", undefined], ["$:/StoryList", "local-title", undefined, true], ["Old", "save-refused", "body", undefined]]);
    await r.send({ type: "port:write", portId: "p", records: [{ title: "Ordinary", fields: { text: "newer" } }, leave] });
    expect(answered()).toEqual([["Ordinary", undefined, "newer", undefined], ["Old", undefined, undefined, true]]);
    await r.close();
  });

  test("port-narrow-then-load: a narrower width carries its own fields alone, and a load answers the text", async () => {
    const r = await rig();
    await r.composite.put({ tiddler: { title: "Ordinary", text: "body", tags: "one" } }, origin);
    await r.send(openMsg("p", { width: "skinny" }));
    const record = ofType(r.messages, "port:snapshot")[0]?.records[0];
    expect(record?.fields.tags).toBe("one");
    expect(record?.fields).not.toHaveProperty("text");
    expect(record).not.toHaveProperty("omitted");
    await r.send(askMsg("load", { titles: ["Ordinary"], fields: ["text"] }));
    expect(ofType(r.messages, "port:answer").at(-1)?.result).toEqual([expect.objectContaining({
      title: "Ordinary", fields: { text: "body" },
    })]);
    await r.close();
  });

  test("port-storylist-stays-local: tier local change stays off wire; ordinary change travels", async () => {
    const r = await rig();
    await r.send(openMsg());
    await r.composite.put({ tiddler: { title: "$:/StoryList", text: "private" } }, origin);
    await r.composite.put({ tiddler: { title: "Ordinary", text: "shared" } }, origin);
    expect(ofType(r.messages, "port:changes").flatMap(message => message.entries.map(entry => entry.title))).toEqual(["Ordinary"]);
    await r.close();
  });



  test("non-admin-invoke-refused: claimed admin fails; CONTROL: proven admin fires", async () => {
    let role = "guest";
    const r = await rig({ faceOf: () => ({ id: "face", role }), authority: req => (req.provenFace as { role: string }).role === "admin" ? { allowed: true } : { allowed: false, reason: "not-admin" } });
    const { renderCursor, affordanceId } = await renderButton(r);
    await r.send({ ...askMsg("invoke", { askId: "denied", renderCursor, affordanceId }), provenFace: { role: "admin" }, requestedBy: "admin" });
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("not-admin");
    expect(r.invoked).toBe(0);
    role = "admin";
    await r.send(askMsg("invoke", { askId: "allowed", renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.result).toEqual({ invoked: true });
    expect(r.invoked).toBe(1);
    await r.close();
  });

  test("ask-invoke-stale-cursor-refused: a changed rendered title invalidates admin's cursor", async () => {
    const r = await rig({ faceOf: () => ({ id: "face" }), authority: () => ({ allowed: true }) });
    await r.send(openMsg("p", { renders: ["blocks"] }));
    await r.send(askMsg("render", { subject: "Ordinary", form: "blocks" }));
    const renderCursor = (ofType(r.messages, "port:answer").at(-1)?.result as { renderCursor: string }).renderCursor;
    await r.composite.put({ tiddler: { title: "Ordinary", text: "changed" } }, origin);
    await r.send(askMsg("invoke", { renderCursor, affordanceId: "forged" }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("stale-cursor");
    expect(r.invoked).toBe(0);
    await r.close();
  });

  test("invoke-authority-rechecked-at-run: a later denial wins; admin render control invokes once", async () => {
    let allowed = true;
    const r = await rig({ faceOf: () => ({ id: "face" }), authority: () => allowed ? { allowed: true } : { allowed: false, reason: "revoked" } });
    const { renderCursor, affordanceId } = await renderButton(r);
    allowed = false;
    await r.send(askMsg("invoke", { askId: "denied", renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("revoked");
    allowed = true;
    await r.send(askMsg("invoke", { askId: "allowed", renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.result).toEqual({ invoked: true });
    expect(r.invoked).toBe(1);
    await r.close();
  });

  test("presence beats fan out and port:close sends gone; one open peer controls fan out", async () => {
    const r = await rig();
    await r.send(openMsg("p"));
    await r.send(openMsg("q"));
    await r.send({ type: "port:presence", portId: "p", actorKey: "p", beat: 1, state: { cursor: "x" } });
    expect(ofType(r.messages, "port:presence")).toContainEqual(expect.objectContaining({ portId: "q", beat: 1 }));
    expect(ofType(r.messages, "port:presence").filter(message => message.portId === "p")).toHaveLength(0);
    await r.send(openMsg("fresh"));
    expect(ofType(r.messages, "port:presence")).toContainEqual(expect.objectContaining({ portId: "fresh", beat: 1 }));
    await r.send({ type: "port:close", portId: "p" });
    expect(ofType(r.messages, "port:presence")).toContainEqual(expect.objectContaining({ portId: "q", gone: true }));
    await r.close();
  });

  test("closed queued write refuses to land; CONTROL: a live write lands", async () => {
    const r = await rig();
    await r.send(openMsg());
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const original = r.composite.precheckFamily.bind(r.composite);
    r.composite.precheckFamily = async (...args) => { await held; return original(...args); };
    await r.send(writeMsg("Closed"));
    await r.send({ type: "port:close", portId: "p" });
    release(); await settle();
    expect(await r.composite.get("Closed")).toBeNull();
    expect(ofType(r.messages, "port:written")).toHaveLength(0);
    await r.send(openMsg());
    await r.send(writeMsg("Live"));
    expect(await r.composite.get("Live")).not.toBeNull();
    await r.close();
  });




  test("one family crosses in one batch, in its order", async () => {
    const r = await rig(); await r.send(openMsg());
    await r.send({ type: "port:write", portId: "p", records: [
      { title: "A", fields: { text: "a" } }, { title: "B", fields: { text: "b" } },
    ] });
    const own = ofType(r.messages, "port:changes").filter(message => message.entries.some(entry => entry.title === "A"));
    expect(own).toHaveLength(1);
    expect(own[0]!.entries.map(entry => entry.title)).toEqual(["A", "B"]);
    await r.close();
  });

  test("what moves while the snapshot reads follows it, each title once", async () => {
    const r = await rig();
    await r.composite.put({ tiddler: { title: "Changed", text: "old" } }, origin);
    await r.composite.put({ tiddler: { title: "Steady", text: "still" } }, origin);
    await settle();
    let release!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const original = r.composite.entries.bind(r.composite);
    r.composite.entries = async () => { const value = await original(); await held; return value; };
    await r.send(openMsg());
    await r.composite.put({ tiddler: { title: "Changed", text: "new" } }, origin);
    await settle();
    expect(ofType(r.messages, "port:changes")).toHaveLength(0);
    release(); await settle();
    const chunks = ofType(r.messages, "port:snapshot");
    expect(chunks.flatMap(chunk => chunk.records.map(record => record.title))).toEqual(["Changed", "Steady"]);
    expect(r.messages.findIndex(message => message.type === "port:changes")).toBeGreaterThan(r.messages.findIndex(message => message.type === "port:snapshot"));
    expect(ofType(r.messages, "port:changes").flatMap(message => message.entries).map(entry => [entry.title, entry.fields["text"]])).toEqual([["Changed", "new"]]);
    await r.close();
  });


  test("presence key binds to actor and transportGone fans gone; CONTROL: own key fans state", async () => {
    const cap = hasRecordPort(); const r = await rig({}, cap);
    await r.send(openMsg("p")); await r.send(openMsg("q"));
    await r.send({ type: "port:presence", portId: "p", actorKey: "q", beat: 1, state: {} });
    expect(ofType(r.messages, "port:presence")).toHaveLength(0);
    await r.send({ type: "port:presence", portId: "p", actorKey: "p", beat: 1, state: {} });
    expect(ofType(r.messages, "port:presence").at(-1)).toMatchObject({ portId: "q", actorKey: "p" });
    cap.transportGone("p");
    expect(ofType(r.messages, "port:presence").at(-1)).toMatchObject({ portId: "q", actorKey: "p", gone: true });
    await r.close();
  });

  test("port-presence-uses-bound-actor-when-lent; CONTROL: unlent port keeps claimed presence label", async () => {
    const cap = hasRecordPort({ actorOf: portId => portId === "bound-port" ? "bound-actor" : undefined });
    const r = await rig({}, cap);
    await r.send(openMsg("bound-port", { actor: "display-label" }));
    await r.send(openMsg("peer"));
    await r.send({ type: "port:presence", portId: "bound-port", actorKey: "display-label", beat: 1, state: {} });
    expect(ofType(r.messages, "port:presence")).toHaveLength(0);
    await r.send({ type: "port:presence", portId: "bound-port", actorKey: "bound-actor", beat: 1, state: {} });
    expect(ofType(r.messages, "port:presence").at(-1)).toMatchObject({ portId: "peer", actorKey: "bound-actor" });
    await r.send(openMsg("unlent", { actor: "claimed-label" }));
    await r.send({ type: "port:presence", portId: "unlent", actorKey: "claimed-label", beat: 1, state: {} });
    expect(ofType(r.messages, "port:presence").at(-1)).toMatchObject({ portId: "peer", actorKey: "claimed-label" });
    await r.close();
  });



  test("port-claimed-actor-lends-no-edit: guest claims editor; CONTROL: editor stays live", async () => {
    const edits: Array<[string, string]> = [];
    const r = await rig({ mayEdit: (portId, actor) => { edits.push([portId, actor]); return actor === "editor-port"; } });
    await r.send(openMsg("editor-port", { actor: "editor", edits: true }));
    await r.send({ ...writeMsg("First"), portId: "editor-port" });
    expect(verdict(r)).toBe("applied");
    await r.send(openMsg("guest-port", { actor: "editor", edits: true }));
    await r.send({ ...writeMsg("First"), portId: "guest-port" });
    expect(verdict(r)).toBe("edits-not-granted");
    expect(edits).toContainEqual(["guest-port", "guest-port"]);
    expect(edits).not.toContainEqual(["guest-port", "editor"]);
    await r.send({ ...writeMsg("Second"), portId: "editor-port" });
    expect(verdict(r)).toBe("applied");
    expect(await r.composite.get("Second")).not.toBeNull();
    await r.close();
  });


  test("forged affordance and transcluded change refuse; CONTROL: offered affordance fires", async () => {
    const r = await rig({ faceOf: () => ({ id: "face" }), authority: () => ({ allowed: true }) });
    await r.composite.put({ tiddler: { title: "Ordinary", text: "{{Transcluded}}" } }, origin);
    await r.composite.put({ tiddler: { title: "Transcluded", text: "before" } }, origin);
    await settle();
    const { renderCursor, affordanceId } = await renderButton(r);
    await r.send(askMsg("invoke", { renderCursor, affordanceId: "forged" }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("unknown-affordance");
    await r.send(askMsg("invoke", { renderCursor, affordanceId }));
    expect(r.invoked).toBe(1);
    await r.composite.put({ tiddler: { title: "Transcluded", text: "changed" } }, origin); await settle();
    await r.send(askMsg("invoke", { renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).toBe("stale-cursor");
    expect(r.invoked).toBe(1);
    await r.close();
  });



});

test("the wiki behavior requests its adaptor drain and ignores an unrelated signal", () => {
  const requestDrain = vi.fn();
  const ctx = { requestDrain } as unknown as IslandContext;
  const behavior = makeWikiBehavior();
  expect(behavior.onSignal("unrelated", {}, ctx)).toBe(false);
  expect(requestDrain).not.toHaveBeenCalled();
  expect(behavior.onSignal("wiki:request-drain", { type: "wiki:request-drain" }, ctx)).toBe(true);
  expect(requestDrain).toHaveBeenCalledOnce();
});

const grant = (overrides: Partial<PortGrant> = {}): PortGrant =>
  ({ faceId: "face", actor: "actor", edits: true, bags: ["b"], admin: false, ...overrides });
const lease = (value: PortGrant, portId = "p") => ({ type: "port:lease", portId, grant: value });

describe("composed record port lease", () => {
  test("no-lease-open-resets-and-holds-nothing; CONTROL: a leased write lands", async () => {
    const r = await rig({}, makeWikiBehavior());
    await r.send(openMsg());
    expect(ofType(r.messages, "port:reset").at(-1)).toMatchObject({ portId: "p", reason: "face-changed" });
    await r.send(writeMsg("NoLease"));
    expect(await r.composite.get("NoLease")).toBeNull();
    expect(ofType(r.messages, "port:written")).toHaveLength(0);
    await r.send(lease(grant()));
    await r.send(openMsg());
    await r.send(writeMsg("Leased"));
    expect(verdict(r)).toBe("applied");
    expect(await r.composite.get("Leased")).not.toBeNull();
    await r.close();
  });

  test("edits-and-explicit-bag-follow-the-grant; CONTROL: granted bag writes", async () => {
    const r = await rig({}, makeWikiBehavior());
    addBag(r, "b");
    await r.send(lease(grant({ edits: false })));
    await r.send(openMsg());
    await r.send(writeMsg("Denied"));
    expect(verdict(r)).toBe("edits-not-granted");
    await r.send(lease(grant()));
    await r.send({ ...writeMsg("Bag"), records: [{ title: "Bag", fields: { text: "body" }, bag: "b" }] });
    expect(verdict(r)).toBe("applied");
    await r.send({ ...writeMsg("Other"), records: [{ title: "Other", fields: { text: "body" }, bag: "other" }] });
    expect(verdict(r)).toBe("bag-not-granted");
    await r.close();
  });

  test("admin-grant-controls-invoke; CONTROL: admin invokes once", async () => {
    const r = await rig({}, makeWikiBehavior());
    await r.send(lease(grant()));
    const { renderCursor, affordanceId } = await renderButton(r);
    await r.send(askMsg("invoke", { askId: "denied", renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ reason: "not-admin" });
    await r.send(lease(grant({ admin: true })));
    await r.send(askMsg("invoke", { askId: "allowed", renderCursor, affordanceId }));
    expect(ofType(r.messages, "port:answer").at(-1)?.result).toEqual({ invoked: true });
    expect(r.invoked).toBe(1);
    await r.close();
  });

  test("face-change-retires-open-port; CONTROL: same face continues", async () => {
    const r = await rig({}, makeWikiBehavior());
    await r.send(lease(grant()));
    await r.send(openMsg());
    await r.send(lease(grant({ edits: false })));
    await r.send(askMsg("filter", { askId: "same", subject: "[all[]]" }));
    expect(ofType(r.messages, "port:answer").at(-1)?.reason).not.toBe("face-changed");
    await r.send(lease(grant({ faceId: "another" })));
    await r.send(askMsg("filter", { askId: "moved", subject: "[all[]]" }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ reason: "face-changed" });
    await r.close();
  });

  test("port-gone-retires-a-port-and-fans-out-presence; CONTROL: live port receives a beat", async () => {
    const r = await rig({}, makeWikiBehavior());
    await r.send(lease(grant(), "p"));
    await r.send(lease(grant({ actor: "other" }), "q"));
    await r.send(openMsg("p"));
    await r.send(openMsg("q"));
    await r.send({ type: "port:presence", portId: "p", actorKey: "actor", beat: 1 });
    expect(ofType(r.messages, "port:presence")).toContainEqual(expect.objectContaining({ portId: "q", beat: 1 }));
    await r.send({ type: "port:gone", portId: "p" });
    expect(ofType(r.messages, "port:presence")).toContainEqual(expect.objectContaining({ portId: "q", gone: true }));
    const answers = ofType(r.messages, "port:answer").length;
    await r.send(askMsg("filter", { askId: "after", subject: "[all[]]" }));
    expect(ofType(r.messages, "port:answer")).toHaveLength(answers);
    await r.close();
  });

  test("system-canon-write-requires-kahu-reach; CONTROL: proven cabal facts pass the who, and the edit points at the herm", async () => {
    const bag = bagUri("lararium");
    const r = await rig({}, makeWikiBehavior());
    addBag(r, bag);
    await r.send(lease(grant({ bags: [bag] })));
    await r.send(openMsg());
    const write = (title: string) => ({ ...writeMsg(title), records: [{ title, fields: { text: "body" }, bag }] });
    await r.send(write("Stranger"));
    expect(verdict(r)).toBe("kahu-reach");
    const source = await kahuHand();
    await r.send(lease(grant({ bags: [bag], kahu: await source() })));
    await r.send(write("Kahu"));
    expect(verdict(r)).toBe("canon-rests-in-git");
    await r.close();
  });

  test("cas-ask-reads-only-a-public-grant-tier; CONTROL: public bytes answer", async () => {
    const bytes = new TextEncoder().encode("public body");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const cid = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
    const r = await rig({}, makeWikiBehavior());
    let reads = 0;
    r.ctx.resolveByCid = async () => { reads++; return bytes; };
    await r.send(lease(grant()));
    await r.send(openMsg());
    await sendAwait(r, askMsg("cas", { askId: "unknown", subject: cid }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ reason: "cas-tier-unknown" });
    expect(reads).toBe(0);
    await r.send(lease(grant({ casTier: { [cid]: "public" } })));
    await sendAwait(r, askMsg("cas", { askId: "public", subject: cid }));
    expect(ofType(r.messages, "port:answer").at(-1)).toMatchObject({ status: "answered" });
    expect(reads).toBe(1);
    await r.close();
  });
});

