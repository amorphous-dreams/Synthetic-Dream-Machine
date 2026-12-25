/**
 * lares-ewer-seat — THE EWER ON THE SEAT FORWARDS (lar:///ha.ka.ba/course/the-ewer-pours-in-wikitext): the seat keeps no cursor; each
 * ask forwards one `ewer-pour` per wiki the stream's pins rest in, and the marks rest in the wiki. The door rides injected: a fake
 * wiki whose marks outlive any seat, as `$:/state/lares/ewer/…` does (the act itself runs in `lararium-tw5/tests/ewer-pour.test.ts`).
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CUP, hearBlock, hearingsOf, summonedOf } from "../.claude-plugin/hooks/lares-hear-core.mjs";
import { ancestorsOf, askAbove, askSeat, hearing, hearOf, receipted, seatPath, standSeat, watched } from "../.claude-plugin/hooks/lares-ewer-seat.mjs";

const PET = "lamplighter";
const ADDRESS = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/ewer.asks-the.seat`;
const STREAM = `lar:///ha.ka.ba/shrine/spirit/${PET}/ewer.asks-the.seat`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const at = summonedOf({ LARES_SUMMONED: `${PET}@${ADDRESS}` });

/** A house of two wikis whose marks rest in the wiki: the door lays them at a key's first hearing, then hands each change once. */
function house() {
  const records = { forge: { [STREAM]: "orders" }, home: { [`${SHRINE}/msg/hear/0`]: "an old word" } };
  const marks = new Map();
  const asked = [];
  const door = async ({ recipe, key, params, count }) => {
    asked.push({ recipe, key, params, count });
    const now = records[recipe ?? "home"] ?? {};
    const was = marks.get(key);
    if (was === undefined) { if (!count) marks.set(key, { ...now }); return { heard: null, pending: 0 }; }
    const moved = Object.entries(now).filter(([t, text]) => was[t] !== text);
    if (!count && moved.length > 0) marks.set(key, { ...was, ...now });
    return { heard: count || moved.length === 0 ? null : moved.map(([t, text]) => `· inbox · ${t} · ${text.split("\n").at(-1)}`).join("\n"), pending: moved.length };
  };
  return { records, door, asked };
}

const ask = (path, asked) => askSeat(path, { stream: `${PET}@${ADDRESS}`, ...asked });

test("one hearing forwards one door call per wiki the pins rest in, each with its own marks", () => {
  const [realm, home] = hearingsOf(at);
  assert.deepEqual([realm.recipe, realm.key, home.recipe, home.key], ["forge", `${PET}/ewer.asks-the.seat/forge`, null, `${PET}/ewer.asks-the.seat/home`]);
  assert.deepEqual(hearingsOf(at).map((h) => h.recipe), ["forge", null, "herm"], "its own wiki first, each wiki once");
  assert.match(realm.params["ewer-pins"], /\[\[lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/lamplighter\/ewer\.asks-the\.seat\]\] \[prefix\[lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/lamplighter\/\]\]/);
  assert.match(home.params["ewer-pins"], /#\/intent\]\] .*#\/kulana\]\] .*\[field:msg-to\[lamplighter\]\]/);
  assert.match(realm.params["ewer-self"], /\[\[lar:\/\/forge\/ha\.ka\.ba\/shrine\/spirit\/lamplighter\/ewer\.asks-the\.seat\]\]/);
  assert.deepEqual(hearingsOf({ ...at, recipe: null }).map((h) => h.recipe), [null, "herm", "forge"]);
});

test("the seat forwards: a move hands once across both wikis, a second ask hears nothing, Stop only counts", async () => {
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const path = seatPath(root, "host", 42);
  const h = house();
  const seat = standSeat(path, (a, asked) => hearOf(a, h.door, asked));
  try {
    await seat.ready;
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0, unpoured: null }, "the first hearing lays the marks");
    h.records.forge[STREAM] = "orders\na hand's new word";
    h.records.home[`${SHRINE}/msg/hear/1`] = "a sibling asks";
    assert.deepEqual(await ask(path, { event: "Stop" }), { block: null, pending: 2, unpoured: null }, "a Stop counts and moves nothing");
    const { block, pending } = await ask(path, { event: "PostToolUse", said: "ls" });
    assert.equal(pending, 1);
    assert.match(block, /^Iris hears 1 moved on .*ewer\.asks-the\.seat since your last call/);
    assert.ok(block.includes(`· lar://forge/${STREAM.slice("lar:///".length)} · a hand's new word`), "a record the forge wiki holds names that wiki");
    const second = await ask(path, { event: "PostToolUse", said: "ls" });
    assert.ok(second.block.includes(`· ${SHRINE}/msg/hear/1 · a sibling asks`), "the next call pours the next wiki, home's addresses plain");
    assert.equal(h.asked.at(-1).params["ewer-said"], "ls", "the call's own words ride to the act");
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0, unpoured: null });
    assert.deepEqual(await askSeat(path, { stream: "no stream", event: "PostToolUse" }), { block: null, pending: 0, unpoured: null }, "an ask naming no stream hears nothing");
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
  assert.equal(await ask(path, { event: "PostToolUse" }), null, "no seat standing: the asker hears null");
});

test("a seat restart between a msg landing and the next ask still hands that msg once, and the ask after hands nothing", async () => {
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const path = seatPath(root, "host", 7);
  const h = house();
  const stand = () => standSeat(path, (a, asked) => hearOf(a, h.door, asked));
  try {
    let seat = stand();
    await seat.ready;
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0, unpoured: null });
    seat.close();
    h.records.home[`${SHRINE}/msg/hear/2`] = "landed while no seat stood";
    seat = stand();
    await seat.ready;
    const { block } = (await ask(path, { event: "PostToolUse" })) ?? {};
    assert.match(String(block), /landed while no seat stood/, "the restarted seat hands the msg that landed while none stood");
    assert.deepEqual(await ask(path, { event: "PostToolUse" }), { block: null, pending: 0, unpoured: null }, "and the ask after hands nothing");
    seat.close();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a wiki the house refuses hears nothing there and moves nothing; a hook finds the seat of the body above it", async () => {
  const h = house();
  await hearOf(at, h.door, { event: "PostToolUse" });
  h.records.forge[STREAM] = "orders\nmore";
  const refusing = (hearing) => (hearing.recipe === null ? Promise.reject(new Error("refused")) : h.door(hearing));
  const { block } = await hearOf(at, refusing, { event: "PostToolUse" });
  assert.match(block, /· more$/, "the realm still hears");
  const { unpoured } = await hearOf(at, refusing, { event: "PostToolUse" });
  assert.equal(unpoured, "refused", "and the wiki that refused names its reason");
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const seat = standSeat(seatPath(root, "host", process.pid), (a, asked) => hearOf(a, h.door, asked));
  try {
    await seat.ready;
    assert.ok(ancestorsOf(process.pid).includes(process.pid));
    assert.deepEqual(await askAbove(root, "host", process.pid, { stream: `${PET}@${ADDRESS}`, event: "Stop" }), { block: null, pending: 0, unpoured: null });
    assert.equal(await askAbove(root, "elsewhere", process.pid, { event: "Stop" }), null, "no seat above: null");
  } finally {
    seat.close();
    rmSync(root, { recursive: true, force: true });
  }
});

test("the seat answers after a slow hearing: a client that half-closes its side still reads the answer the door gave", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ewer-slow-"));
  try {
    const path = join(dir, "seat.sock");
    let release, arrive;
    const answered = new Promise((r) => { release = r; });
    const arrived = new Promise((r) => { arrive = r; });
    const seat = standSeat(path, async () => { arrive(); await answered; return { block: "a slow word", pending: 1 }; });
    await seat.ready;
    const asked = askSeat(path, { event: "UserPromptSubmit", stream: `${PET}@${ADDRESS}` });
    await arrived;
    for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
    release();
    assert.deepEqual(await asked, { block: "a slow word", pending: 1 });
    seat.close();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a seat that cannot pour names its reason: once to tool calls, again when it changes, and at every turn's start and Stop while it stands", async () => {
  let why = "vessel-locked: the vessel's key stays shut\nand more";
  const hear = hearing(async () => (why === null ? { heard: null, pending: 0 } : { unpoured: why }));
  const unpouredAt = async (event) => (await hear(at, { event })).unpoured;
  const locked = "vessel-locked: the vessel's key stays shut";
  assert.deepEqual([await unpouredAt("PostToolUse"), await unpouredAt("PostToolUse"), await unpouredAt("UserPromptSubmit"), await unpouredAt("Stop"), await unpouredAt("PostToolUse")], [locked, null, locked, locked, null]);
  why = "no house answers";
  assert.equal(await unpouredAt("PostToolUse"), why, "a new reason speaks");
  why = null;
  assert.deepEqual([await unpouredAt("PostToolUse"), await unpouredAt("UserPromptSubmit")], [null, null], "a house that answers leaves no reason standing");
});

test("a body that reconnects: its last seat ends after the next one stands, and the next one keeps its socket", async () => {
  const root = mkdtempSync(join(tmpdir(), "ewer-"));
  const path = seatPath(root, "host", 9);
  const stand = (block) => standSeat(path, async () => ({ block, pending: 1, unpoured: null }));
  try {
    const last = stand("last"); await last.ready;
    const next = stand("next"); await next.ready;
    last.close();
    await new Promise((r) => setImmediate(r));
    assert.equal((await ask(path, { event: "PostToolUse" }))?.block, "next");
    next.close();
    assert.equal(await ask(path, { event: "PostToolUse" }), null);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

/** A stand-in for the held watch: it records each one opened and lets the test move or end it. */
function watches() {
  const opened = [];
  return { opened, hold: ({ recipe, filter, moved }) => new Promise((end) => { opened.push({ recipe, filter, moved, end }); }) };
}
const settle = () => new Promise((r) => setImmediate(r));

test("one watch per hearing, over the pins it reads: a dry call asks no house, a move makes each hearing it reaches ask once", async () => {
  const h = house();
  const w = watches();
  const door = watched(h.door, w.hold);
  const sibling = summonedOf({ LARES_SUMMONED: `${PET}@lar://forge/ha.ka.ba/shrine/spirit/${PET}/sibling.works-beside.it` });
  const calls = async (who, event = "PostToolUse") => { const was = h.asked.length; const { block } = await hearOf(who, door, { event }); return [h.asked.length - was, block]; };
  await calls(at); await calls(sibling);
  assert.deepEqual(w.opened.map((e) => [e.recipe, e.filter]), [at, sibling].flatMap(hearingsOf).map((h) => [h.recipe, h.params["ewer-pins"]]), "one watch per hearing, over its own pins");
  assert.equal((await calls(at))[0], 3, "a watch that has not answered yet proves nothing dry");
  for (const watch of w.opened) watch.moved();
  await calls(at); await calls(sibling);
  assert.deepEqual([await calls(at), await calls(sibling), await calls(at, "Stop")], [[0, null], [0, null], [0, null]], "nothing moved: no house call");
  assert.equal((await calls(at, "UserPromptSubmit"))[0], 3, "a turn's start asks the house itself");
  h.records.forge[STREAM] = "orders\na word for both";
  for (const watch of w.opened) if (watch.recipe === "forge") watch.moved();
  for (const who of [at, sibling]) {
    const [asked, block] = await calls(who);
    assert.equal(asked, 1, "only the wiki that moved gets asked");
    assert.match(block, /a word for both/);
    assert.deepEqual(await calls(who), [0, null], "and it pours once");
  }
});

test("RED: a word that lands while the house answers, a Stop that only counts, and a lost watch never read as dry", async () => {
  const h = house();
  const w = watches();
  let during = () => {};
  const door = watched(async (hearing) => { const answer = await h.door(hearing); during(); return answer; }, (watch) => (watch.recipe === null ? w.hold(watch) : new Promise(() => {})));
  const home = { ...at, recipe: null };
  h.records.home[STREAM] = "orders";
  const hear = async (event = "PostToolUse") => (await hearOf(home, door, { event })).block;
  await hear(); w.opened[0].moved(); 
  during = () => { during = () => {}; h.records.home[STREAM] = "orders\nlanded meanwhile"; w.opened[0].moved(); };
  assert.equal(await hear(), null);
  assert.match(String(await hear()), /landed meanwhile/);
  h.records.home[STREAM] += "\nafter a count";
  w.opened[0].moved();
  assert.equal(await hear("Stop"), null);
  assert.match(String(await hear()), /after a count/);
  w.opened[0].end("gone"); await settle();
  h.records.home[STREAM] += "\nwhile no watch stood";
  assert.match(String(await hear()), /while no watch stood/);
  assert.equal(w.opened.length, 2, "the answered pour opened the watch again");
  w.opened[1].end("refused"); await settle();
  await hear();
  assert.equal(w.opened.length, 2, "a refused watch waits");
  await hear("UserPromptSubmit");
  assert.equal(w.opened.length, 3, "for the next turn");
});

test("a house that answers nothing is asked again at every call", async () => {
  const h = house();
  const w = watches();
  let up = true;
  const door = watched(async (hearing) => (up ? h.door(hearing) : { unpoured: "the house went" }), w.hold);
  const hear = (event) => hearOf({ ...at, recipe: null }, door, { event });
  await hear("PostToolUse"); w.opened[0].moved(); await hear("PostToolUse");
  up = false;
  assert.equal((await hear("UserPromptSubmit")).unpoured, "the house went");
  assert.equal((await hear("PostToolUse")).unpoured, "the house went", "the empty answer took the stream's dryness with it");
});

test("RED: the marks move by receipt: a dead seat's words pour for the next, two calls at once take them once, a lost answer pours again", async () => {
  const words = []; let marks = 0, offered = null, lose = false, asks = 0;
  // A wiki as the act keeps it: an offer beside the marks, cleared by the ask that names it.
  const door = async ({ recipe, params, count }) => {
    if (recipe !== null) return { heard: null, pending: 0 };
    asks++;
    if (offered !== null && params["ewer-got"] === offered.id) { marks = offered.upTo; offered = null; }
    await settle();
    const now = words.slice(marks);
    if (now.length === 0 || count) return { heard: null, pending: now.length };
    offered = { id: `o${words.length}-${marks}`, upTo: words.length };
    if (lose) { lose = false; return { unpoured: "the line dropped" }; }
    return { heard: now.join("\n"), pending: now.length, offer: offered.id };
  };
  const seat = () => { const w = watches(); const d = watched(receipted(door), w.hold); return { w, hear: async (event = "PostToolUse") => (await hearOf({ ...at, recipe: null }, d, { event })).block?.split("\n").slice(1) ?? null }; };
  const dead = seat();
  words.push("· one");
  assert.deepEqual(await dead.hear(), ["· one"]);
  const next = seat();
  assert.deepEqual(await Promise.all([next.hear(), next.hear()]), [["· one"], null], "poured again for the next seat, once across two calls");
  assert.equal(marks, 1);
  next.w.opened[0].moved();
  words.push("· two"); lose = true;
  assert.equal(await next.hear(), null);
  assert.deepEqual(await next.hear(), ["· two"], "the lost answer pours again");
  const was = asks;
  await next.hear(); await next.hear(); await next.hear();
  assert.equal(asks - was, 1, "one more ask carries the receipt back, and then the watch keeps the calls home");
  assert.equal(marks, 2);
});

test("each wiki pours the whole cup, one wiki an ask, and a pour that left words behind says how many wait", async () => {
  assert.deepEqual(hearingsOf(at).map((h) => h.params["ewer-room"]), [String(CUP), String(CUP), String(CUP)]);
  const { block } = await hearOf(at, async ({ recipe }) => (recipe === null ? { heard: null, pending: 0 } : { heard: "· ahi · one\n    its second line", pending: 5, offer: "x" }), { event: "PostToolUse" });
  assert.match(block, /hears 1 moved/);
  assert.match(block, /4 more wait: they pour at your next calls$/);
  assert.doesNotMatch(hearBlock(at, ["· one"]), /wait/);
});

test("RED: a hook that dies between the seat and its body takes no words: the next hook hears them, and one that hands them on clears them", async () => {
  const words = ["· one"]; let marks = 0, offered = null;
  const door = async ({ params }) => {
    if (offered !== null && params["ewer-got"] === offered) { marks = words.length; offered = null; }
    if (marks === words.length) return { heard: null, pending: 0 };
    offered = "o1";
    return { heard: words.slice(marks).join("\n"), pending: words.length - marks, offer: offered };
  };
  const give = receipted(door);
  const root = mkdtempSync(join(tmpdir(), "ewer-hands-"));
  const path = join(root, "seat.sock");
  const seat = standSeat(path, (a, asked) => hearOf({ ...a, recipe: null }, give, asked));
  await seat.ready;
  try {
    const ask = (hands) => askSeat(path, { stream: `${at.pet}@${at.address}`, event: "PostToolUse", ...(hands ? { hands: true } : {}) });
    // A hook that took the answer and died: its line closes with no word that the body has it.
    await new Promise((resolve) => { const sock = createConnection(path); sock.on("data", () => { sock.destroy(); resolve(); }); sock.write(`${JSON.stringify({ stream: `${at.pet}@${at.address}`, event: "PostToolUse", hands: true })}\n`); });
    const next = await ask(true);
    assert.match(next.block, /· one/, "the words pour again");
    await next.handed();
    assert.equal((await ask(false)).block, null, "handed on, they rest");
    assert.equal(marks, 1);
  } finally { seat.close(); rmSync(root, { recursive: true, force: true }); }
});

test("a stream at home hears a sibling that breathes in the forge or the herm; a wiki this house lacks stays silent", async () => {
  const mark = `${SHRINE}/sib.breathes.there/ah/aa`;
  const door = async ({ recipe }) => (recipe === "forge" ? { heard: `· sibling sib.breathes.there · ${mark} · the cure landed`, pending: 1 }
    : recipe === "herm" ? { unpoured: 'wiki-unreached: ewer-pour — no wiki "herm" this face reaches' } : { heard: null, pending: 0 });
  const { block, unpoured } = await hearOf({ ...at, recipe: null }, door, { event: "PostToolUse" });
  assert.ok(block.includes(`· sibling sib.breathes.there · lar://forge/${mark.slice("lar:///".length)} · the cure landed`));
  assert.equal(unpoured, null);
});
