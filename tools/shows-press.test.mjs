/**
 * shows-press can read every verdict it owes — each planted against a FAKE vessel, so no daemon stands.
 *
 * The plan reads planted records through the real readers (affordance-read's `linesOf` and its kin, from tw5's built dist), the
 * way the witness reads the baked one; the press answers from a table keyed on the sigil, standing in for `lares -` and the
 * vessel's `call`. Each verdict reads planted: answers, a host door's bound answer, refuses-as-shown, a red refusal, a band
 * the carrier never tables, an `asks` no gate names, a felled vessel and its re-stand, and every held reason.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, resolve } from "node:path";
import { mock, test } from "node:test";
import { spawn } from "node:child_process";
import { logReaches } from "./log-reaches.mjs";
import { runChild, ABSENT_BAGS, SEED_RECORDS, WATCH_FILL, HELD_REASONS, postureOf, censusLines, envelopeOf, isolatedEnv, mentions, planTiddlers, pressAll, refusalOf, verdictOf } from "./shows-press.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "packages/lararium-tw5/dist");
const read = await import(join(DIST, "affordance-read.js"));
const tiddlers = await import(join(DIST, "affordance-lines.js"));
const LIB = { ...read, parseHasLines: tiddlers.parseHasLines };

const seat = (address) => `lar:///${address}`;
const has = (entity, name, params) => `<<has entity=\`${entity}\` name=\`${name}\` params=\`${params}\`>>`;
const block = (...lines) => "```memetic-wikitext\n" + lines.join("\n") + "\n```\n";

/** One planted carrier's records under its bearing. */
function carrier(address, { shows = [], takes = [], gate = [], refuses = [], answers = [] }) {
  const t = seat(address);
  return {
    [t]: `the planted carrier ${address}`,
    [`${t}#/shows`]: block(...shows),
    [`${t}#/takes`]: block(...takes),
    [`${t}#/gate`]: block(...gate),
    [`${t}#/refuses`]: block(...refuses),
    [`${t}#/answers`]: block(...answers),
    [`${t}#/skins`]: block(has("skin", "cli", `spells/[[lares ${address.split(".")[0]}]] ~ the terminal`)),
  };
}

const PACK = {
  carriers: { "lar:///test.thing.reads": {}, "lar:///test.hand.acts": {}, "lar:///test.custody.signs": {}, "lar:///test.empty.stands": {}, "lar:///test.no.record": {} },
  records: {
    ...carrier("test.thing.reads", {
      takes: [has("arg", "title", "takes/title ~ the title"), has("arg", "base", "takes/hash ~ the base"), has("arg", "expected", "takes/words ~ the value expected"),
        has("arg", "fresh", "~ throw anew"), has("arg", "yes", "~ the intent off a terminal")],
      gate: [has("gate", "read", "who/seat-or-hand ~ the read cap"), has("gate", "fresh", "who/hand ~ a fresh read rides a hand")],
      refuses: [has("refusal", "conflict", "~ a stale expected"), has("refusal", "param-unknown", "~ a param no tiddler names")],
      answers: [has("band", "answered", "exit/0 ~ the read landed"), has("band", "asks", "exit/5 ~ a seat asked a hand's act")],
      shows: [
        has("example", "plain", "title/[[Room 4]] ~ read a room"),
        has("example", "stale", "title/[[Room 5]] expected/old ~ a stale expected answers conflict"),
        has("example", "drift", "title/[[Room 6]] ~ a read whose param drifted"),
        has("example", "off-band", "title/[[Room 7]] ~ a band nobody tables"),
        has("example", "host", "title/[[Room 8]] ~ a terminal's own door runs it"),
        has("example", "asked", "title/[[Room 9]] ~ a hand act no gate names"),
        has("example", "felled", "title/[[Room 10]] ~ the press that fells the vessel"),
        has("example", "after", "title/[[Room 11]] ~ the press after the fall"),
        has("example", "a-base", "title/[[Room 12]] base/<hash> ~ teaches a shape"),
        has("example", "fresh", "title/[[Room 13]] fresh/true ~ a hand throws anew"),
      ],
    }),
    ...carrier("test.hand.acts", { gate: [has("gate", "hand", "who/hand ~ a hand alone decides")], shows: [has("example", "act", "~ the hand acts")] }),
    ...carrier("test.custody.signs", { gate: [has("gate", "root", "who/seat-or-hand key/face-root ~ the face root signs")], shows: [has("example", "sign", "~ sign once")] }),
    [seat("test.empty.stands")]: "a carrier with no examples",
    [`${seat("test.empty.stands")}#/skins`]: block(has("skin", "cli", "spells/[[lares empty]] ~ the terminal")),
  },
};

const ok = (data) => ({ code: 0, stdout: `${JSON.stringify({ ok: true, data })}\n`, stderr: "" });
const refused = (code, message, exit = 4) => ({ code: exit, stdout: `${JSON.stringify({ ok: false, error: { code: "verb-error", message: `${code}: ${message}`, hint: `refusal: ${code}` } })}\n`, stderr: "" });

/** The fake vessel's answers, by the room the sigil names. */
function fakeVessel() {
  const pressed = [];
  let standing = true, restands = 0;
  const press = async (sigil, fill) => {
    pressed.push({ sigil, fill });
    const room = /Room (\d+)/.exec(sigil)?.[1];
    switch (room) {
      case "4": return ok({ has: "<<~ has record>>" });
      case "5": return refused("conflict", "the expected value stood stale");
      case "6": return refused("param-unknown", "no tiddler names `titel`");
      case "7": return ok({ band: "sideways" });
      case "8": return ok({ handler: "host", address: "lar:///test.thing.reads", params: { title: "Room 8" } });
      case "9": return ok({ band: "asks" });
      case "10": standing = false; return ok({});
      case "11": return ok({});
      default: return { code: 1, stdout: "", stderr: "lares: the door fell over\n" };
    }
  };
  return { press, pressed, vessel: { alive: () => standing, restand: async () => { restands++; standing = true; } }, restands: () => restands };
}

test("the plan reads each tiddler's sigil through linesOf, holds by the tiddlers' own testimony, and fills yes=true where #/takes names it", () => {
  const plan = planTiddlers(PACK, LIB);
  const by = Object.fromEntries(plan.map((c) => [c.address, c]));
  const reads = Object.fromEntries(by["lar:///test.thing.reads"].tiddlers.map((r) => [r.name, r]));
  assert.equal(reads.plain.sigil, "<<~ lares act=`test.thing.reads` title=`Room 4`>>");
  assert.deepEqual(reads.plain.fill, { yes: "true" });
  assert.deepEqual(reads.stale.shown, ["conflict"]);
  assert.equal(reads["a-base"].held, "placeholder");
  assert.match(reads["a-base"].why, /base\/<hash>/);
  assert.equal(reads.fresh.held, "hand");
  assert.match(reads.fresh.why, /binds fresh/);
  assert.equal(by["lar:///test.hand.acts"].tiddlers[0].held, "hand");
  assert.equal(by["lar:///test.custody.signs"].tiddlers[0].held, "custody");
  assert.match(by["lar:///test.custody.signs"].tiddlers[0].why, /key\/face-root/);
  assert.equal(by["lar:///test.empty.stands"].tiddlers.length, 0);
  assert.match(by["lar:///test.no.record"].unread, /no carrier record/);
});

test("a hand posture (the runner carries no seat mark) presses the tiddlers a hand's gate held, and still holds the custody door", () => {
  const plan = planTiddlers(PACK, LIB, { posture: "hand" });
  const by = Object.fromEntries(plan.map((c) => [c.address, c]));
  assert.equal(by["lar:///test.hand.acts"].tiddlers[0].held, undefined);
  assert.equal(by["lar:///test.thing.reads"].tiddlers.find((r) => r.name === "fresh").held, undefined);
  assert.equal(by["lar:///test.custody.signs"].tiddlers[0].held, "custody");
});

test("every verdict reads from a planted answer, a felled vessel re-stands, and the census names each tiddler", async () => {
  const plan = planTiddlers(PACK, LIB);
  const fake = fakeVessel();
  const results = await pressAll(plan, fake.press, fake.vessel);
  const v = Object.fromEntries(results.map((r) => [`${r.address}#${r.example.name}`, r]));
  const at = (name) => v[`lar:///test.thing.reads#${name}`];
  assert.equal(at("plain").verdict, "answers");
  assert.equal(at("stale").verdict, "refuses-as-shown");
  assert.equal(at("drift").verdict, "red");
  assert.match(at("drift").why, /refused param-unknown/);
  assert.equal(at("off-band").verdict, "red");
  assert.match(at("off-band").why, /band sideways/);
  assert.equal(at("host").verdict, "answers");
  assert.equal(at("host").bound, "host");
  assert.equal(at("asked").verdict, "red");
  assert.match(at("asked").why, /asks/);
  assert.equal(at("felled").verdict, "red");
  assert.match(at("felled").why, /vessel stopped after this press/);
  assert.equal(fake.restands(), 1);
  assert.equal(at("after").verdict, "answers");
  assert.equal(at("a-base").verdict, "held");
  assert.equal(v["lar:///test.hand.acts#act"].verdict, "held");
  // Held tiddlers never reach the press.
  assert.ok(!fake.pressed.some((p) => /Room 1[23]/.test(p.sigil)));
  assert.ok(fake.pressed.every((p) => p.fill.yes === "true"));

  const lines = censusLines(plan, results);
  const line = (address) => lines.find((l) => l.trimStart().startsWith(address));
  assert.match(line("lar:///test.thing.reads"), /answers 3 \(bound 1\) · refuses-as-shown 1 · held 2 \(hand 1, placeholder 1\) · red 4  ✗/);
  assert.match(line("lar:///test.hand.acts"), /held 1 \(hand 1\) · red 0$/);
  assert.match(line("lar:///test.empty.stands"), /no #\/shows tiddlers/);
  assert.match(line("lar:///test.no.record"), /✗ no carrier record/);
  assert.ok(lines.includes("    lar:///test.custody.signs#sign  custody: gate root key/face-root"));
  assert.ok(lines.some((l) => l === "      <<~ lares act=`test.thing.reads` title=`Room 6`>>  (filled: yes=true)"));
  assert.match(lines.at(-1), /^\[shows-press\] totals: 5 carrier\(s\) · 12 example\(s\) · 1 carrier\(s\) with no #\/shows · 1 unread · answers 3 \(bound 1\) · refuses-as-shown 1 · held 4 \(hand 2, custody 1, placeholder 1\) · red 4$/);
});

test("a press that throws or writes no envelope reads red, naming why", () => {
  const tiddler = { shown: [], fill: {} };
  assert.match(verdictOf(tiddler, {}, { threw: "spawn ENOENT" }).why, /threw: spawn ENOENT/);
  const none = verdictOf(tiddler, {}, { code: 1, stdout: "", stderr: "boom\n" });
  assert.equal(none.verdict, "red");
  assert.match(none.why, /exit 1 and no envelope: boom/);
  assert.equal(verdictOf(tiddler, { bands: ["owed"] }, refused("owed", "the write waits unsealed", 6)).verdict, "answers");
});

test("the readers: refusal codes, the last envelope, whole-word mentions, the isolated env", () => {
  assert.equal(refusalOf({ code: "verb-error", message: "x", hint: "refusal: affordance-unhandled" }), "affordance-unhandled");
  assert.equal(refusalOf({ code: "verb-error", message: "param-unknown: titel" }), "param-unknown");
  assert.equal(refusalOf({ code: "cap-denied", message: "the cap falls short" }), "cap-denied");
  assert.deepEqual(envelopeOf("noise\n{\"ok\":true}\n"), { ok: true });
  assert.equal(envelopeOf("no json here"), null);
  assert.ok(mentions("a stale expected answers conflict", "conflict"));
  assert.ok(!mentions("an unconflicted read", "conflict"));
  assert.ok(!mentions("a param-unknown-ish word", "param-unknown"));
  const env = isolatedEnv({ LAR_BAGS: "/checkout/bags", LAR_GENESIS: "/g", CODEX_SANDBOX: "1", PATH: "/bin" }, "/tmp/r", 4100);
  assert.deepEqual(env, { PATH: "/bin", LAR_ROOT: "/tmp/r", LAR_PORT: "4100", LAR_SAME_ORIGIN: "true", CODEX_SANDBOX: "1" });
  assert.equal(isolatedEnv({ CLAUDECODE: "1" }, "/tmp/r", 1).CLAUDECODE, "1");
  assert.equal(postureOf({ CLAUDECODE: "1" }), "seat");
  assert.equal(postureOf({ PATH: "/bin" }), "hand");
});

test("write tiddlers into canon hold as canon-reach, an absent bag holds as no-bag, and the watch tiddlers fill a face or hold", () => {
  const pack = {
    carriers: { "lar:///test.record.puts": {}, "lar:///test.record.removes": {}, "lar:///test.filter.watches": {}, "lar:///test.record.reads": {} },
    records: {
      ...carrier("test.record.puts", { takes: [has("arg", "title", "takes/title"), has("arg", "recipe", "takes/words"), has("arg", "file", "takes/host-path")],
        shows: [has("example", "a-new", "title/[[New Note]] recipe/default ~ lands in the default layer"), has("example", "a-whole", "title/lar:///ha.ka.ba/lares/docs/x recipe/lararium file/x.mem ~ lands a whole carrier")] }),
      ...carrier("test.record.removes", { takes: [has("arg", "title", "takes/title"), has("arg", "bag", "takes/words")],
        shows: [has("example", "one-bag", "title/[[Old Note]] bag/notes ~ that bag's record leaves"), has("example", "plain", "title/[[Old Note]] ~ leaves")] }),
      ...carrier("test.filter.watches", { takes: [has("arg", "filter", "takes/filter"), has("arg", "until", "takes/filter"), has("arg", "face", "takes/words"), has("arg", "hold", "takes/words"), has("arg", "id", "takes/words")],
        shows: [has("example", "hold-a-line", "filter/[tag[memory]] recipe/default ~ one line per change"), has("example", "list", "filter/[prefix[$:/state/lares/watch/]] ~ every live watch")] }),
    },
  };
  const by = (plan) => Object.fromEntries(plan.flatMap((c) => c.tiddlers.map((r) => [`${c.address.split("/").pop()}#${r.name}`, r])));
  const fill = by(planTiddlers(pack, LIB));
  assert.equal(fill["test.record.puts#a-new"].held, undefined);
  assert.equal(fill["test.record.puts#a-whole"].held, "canon-reach");
  assert.match(fill["test.record.puts#a-whole"].why, /recipe\/lararium/);
  assert.equal(fill["test.record.removes#one-bag"].held, "no-bag");
  assert.match(fill["test.record.removes#one-bag"].why, /bag\/notes/);
  assert.equal(fill["test.record.removes#plain"].held, undefined);
  assert.deepEqual(fill["test.filter.watches#hold-a-line"].fill, WATCH_FILL);
  assert.equal(fill["test.filter.watches#list"].held, undefined);
  // A face-taking carrier fills face=0 (two faces stand open once the sibling lights); the list press keeps no watch hold.
  assert.equal(fill["test.filter.watches#list"].fill.face, "0");
  assert.equal(fill["test.filter.watches#list"].fill.hold, undefined);
  const held = by(planTiddlers(pack, LIB, { watch: "hold" }));
  assert.equal(held["test.filter.watches#hold-a-line"].held, "watch");
  assert.equal(held["test.filter.watches#list"].held, undefined);
  assert.ok(["canon-reach", "no-bag", "watch"].every((h) => HELD_REASONS.includes(h)));
  assert.ok(ABSENT_BAGS.has("notes"));
});

test("the seed records name each example's title exactly and never reach canon", () => {
  const byTitle = Object.fromEntries(SEED_RECORDS.map((r) => [r.title, r]));
  for (const t of ["Room 4", "Room 5", "Ledger", "Old Note", "lar:///ha.ka.ba/lares/docs/pono/example", "lar:///ha.ka.ba/memory/x"]) assert.ok(byTitle[t], t);
  assert.equal(byTitle["Room 4"].text, "by the window");
  assert.equal(byTitle["Room 4"].tag, "memory");
  assert.equal(byTitle["Room 5"].text, "[[Room 4]]");
  assert.match(byTitle["lar:///ha.ka.ba/memory/x"].text, /slot=`#\/why`/);
  assert.equal(byTitle["lar:///ha.ka.ba/lares/docs/pono/example"].text, "an example the carriers' tiddlers name");
});

test("bag-wide canon tiddlers, no-content carriers, canon reads and sibling visits hold; a face-taking carrier fills face=0; a write tiddler reseeds the titles it names", async () => {
  const pack = {
    carriers: { "lar:///carriage.bag.drops": {}, "lar:///carriage.bag.copies": {}, "lar:///engine.record.reads": {}, "lar:///lares.lararium.status": {}, "lar:///engine.record.renames": {} },
    records: {
      ...carrier("carriage.bag.drops", { takes: [has("arg", "bag", "takes/uri")], shows: [has("example", "drop", "bag/lar:///ha.ka.ba/bags/lararium ~ retire it"), has("example", "scratch", "bag/lar:///ha.ka.ba/bags/mine ~ retire mine")] }),
      ...carrier("carriage.bag.copies", { takes: [has("arg", "title", "takes/title")], shows: [has("example", "copy", "title/[[Room 4]] ~ copy")] }),
      ...carrier("engine.record.reads", { takes: [has("arg", "title", "takes/title"), has("arg", "recipe", "takes/words"), has("arg", "target", "takes/handle")],
        shows: [has("example", "canon", "title/lar:///ha.ka.ba/lares/api/pono/affordance recipe/lararium ~ canon"), has("example", "visit", "title/sibling:lar:///#Room%204 ~ a visit"), has("example", "own", "title/[[Room 4]] ~ own")] }),
      ...carrier("lares.lararium.status", { takes: [has("arg", "face", "takes/handle")], shows: [has("example", "plain", "~ status"), has("example", "named", "face/1 ~ status of h1")] }),
      ...carrier("engine.record.renames", { takes: [has("arg", "title", "takes/title"), has("arg", "to", "takes/title")], shows: [has("example", "mv", "title/[[Room 4]] to/[[Room Four]] ~ rename")] }),
    },
  };
  const plan = planTiddlers(pack, LIB);
  const tiddler = (c, n) => plan.find((p) => p.address.endsWith(c)).tiddlers.find((r) => r.name === n);
  assert.equal(tiddler("bag.drops", "drop").held, "canon-reach");
  assert.equal(tiddler("bag.drops", "scratch").held, undefined);
  assert.equal(tiddler("bag.copies", "copy").held, "no-content");
  assert.equal(tiddler("record.reads", "canon").held, "no-bag");
  assert.equal(tiddler("record.reads", "visit").held, "face-unmounted");
  assert.equal(tiddler("record.reads", "own").held, undefined);
  assert.equal(tiddler("lararium.status", "plain").fill.face, "0");
  assert.equal(tiddler("lararium.status", "named").fill.face, undefined);
  assert.ok(["no-content", "face-unmounted"].every((h) => HELD_REASONS.includes(h)));
  const reseeded = [];
  const results = await pressAll(plan, async () => ok({}), { alive: () => true, restand: async () => {}, reseed: async (s) => { reseeded.push(s); } });
  assert.equal(results.filter((r) => r.verdict === "answers").length, 5);
  assert.equal(reseeded.length, 1);
  assert.match(reseeded[0], /Room 4/);
});

test("RED a silent child stays pending with no timer armed, and its own close settles the run", async () => {
  const timers = mock.method(globalThis, "setTimeout");
  const intervals = mock.method(globalThis, "setInterval");
  try {
    // The child answers only once its stdin closes, so the run's own `input` decides when it ends; nothing else may.
    let settled = null;
    const held = spawn(process.execPath, ["-e", "process.stdin.resume(); process.stdin.on('end', () => { console.log('answered'); })"], { stdio: ["pipe", "pipe", "pipe"] });
    const closed = new Promise((ok) => held.once("close", ok));
    const reached = logReaches(held, () => "", "never-written").then((v) => { settled = v; });
    for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r));
    assert.equal(settled, null, "a silent, live child settles nothing");
    held.stdin.end();
    await reached; await closed;
    assert.equal(settled, false, "the child's exit ends the wait, naming that the mark never came");
    const done = await runChild(process.execPath, ["-e", "let s=''; process.stdin.on('data', (d) => { s += d; }); process.stdin.on('end', () => { console.log(s.trim()); process.exit(3); })"], { input: "a sigil\n" });
    assert.deepEqual(done, { status: 3, stdout: "a sigil\n", stderr: "" });
    assert.match((await runChild("/nonexistent/lares-shows-press", [])).threw, /ENOENT/);
    assert.equal(timers.mock.callCount(), 0);
    assert.equal(intervals.mock.callCount(), 0);
  } finally { timers.mock.restore(); intervals.mock.restore(); }
});

test("the daemon's own line settles the wait as it arrives", async () => {
  let log = "";
  const c = spawn(process.execPath, ["-e", "console.log('boot'); console.log('phase → live'); setInterval(() => {}, 1e6)"], { stdio: ["ignore", "pipe", "pipe"] });
  c.stdout.on("data", (d) => { log += String(d); });
  assert.equal(await logReaches(c, () => log, "phase → live"), true);
  const exited = new Promise((r) => c.once("exit", r));
  c.kill("SIGKILL"); await exited;
});
