// wave — the thin host loop: preferences from config tiddlers, heads and controls from the repository inbox, verdicts as entries.
// The git nalu itself rides its own suite (packages/lararium-mesh/tests/git-nalu.test.ts); a recording fake stands in for it here.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crestAftermath, HERM_WAVE, lockHolder, tryLock, DoorRefusal, HERM_RAISE, HERM_WAVE_VERDICT, PREF, larCli, addressOf, controlOf, doorsFor, inWindow, inbox, interruptibleAnswer, makeLoop, makeRaiser, reexecAfterIdle, readState, followLanding, buildCheckout, CHECKOUT_BUILD, dryReport, ensureFreshDist, distStatus, parseArgs, parseStat, inviteAftermath, readNap, readPrefs, repoPath, splitAddress, takeLock, alive } from "./wave.mjs";

const ADDR = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";
const AS = "lares-alpha#00001";
const P = "lar:///ha.ka.ba/memory/stream/";

/** A fake house door: stream entries and config records in memory, answering msg, put and the inbox / prefix / title reads. */
function fakeHouse({ noInbox = false, refuse = false, prefs = {} } = {}) {
  const entries = [];
  const recordFields = new Map();
  const records = new Map(Object.entries(prefs).map(([k, v]) => [`${PREF}${k}`, v]));
  let seq = 0;
  const door = {
    msg(p) {
      if (refuse) throw new DoorRefusal("write-cap-missing");
      const title = `${P}${p.stream.replace("#", "-")}-${String(++seq).padStart(8, "0")}`;
      entries.push({ title, stream: p.stream, to: p.to ?? "", re: p.re ?? "", about: p.about ?? "", note: p.note, ...(p.verdict ? { verdict: p.verdict } : {}) });
      return { title };
    },
    put(p) { if (p.create && records.has(p.title)) return { decision: "exists" }; if (p.fields) recordFields.set(p.title, { ...recordFields.get(p.title), ...JSON.parse(p.fields) }); records.set(p.title, p.append === undefined ? (p.text ?? records.get(p.title)) : `${records.get(p.title) ?? ""}${p.append}`); return { title: p.title, decision: "put" }; },
    delete(p) { records.delete(p.title); recordFields.delete(p.title); return { title: p.title, decision: "deleted" }; },
    get(p) {
      if (refuse) throw new DoorRefusal("read-refused");
      if (p.title?.startsWith(PREF)) {
        if (!records.has(p.title)) throw new DoorRefusal("absent");
        return { tiddler: { fields: { title: p.title, text: records.get(p.title), ...recordFields.get(p.title) } } };
      }
      if (p.title) return { tiddler: { fields: recordFields.get(p.title) ?? entries.find((e) => e.title === p.title), hash: "h" } };
      const f = p.filter;
      let m;
      // TW5: `[[t]]` names t whether a tiddler stands there or not; `is[tiddler]` reads existence.
      if ((m = /^\[\[(.+)\]is\[tiddler\]\]$/.exec(f))) return { titles: records.has(m[1]) ? [m[1]] : [] };
      if ((m = /^\[\[(.+)\]\]$/.exec(f))) return { titles: [m[1]] };
      if ((m = /^\[lares\.inbox\[(.+)\]\]$/.exec(f))) {
        if (noInbox) throw new DoorRefusal("unknown-operator lares.inbox");
        const answered = new Set(entries.flatMap((e) => e.re.split(/\s+/)));
        return { titles: entries.filter((e) => e.to === m[1] && !answered.has(e.title)).map((e) => e.title) };
      }
      if (f.includes("search:note,text:literal[FLOOR GATE LANDED]")) return { titles: entries.filter((e) => e.note.includes("FLOOR GATE LANDED")).map((e) => e.title) };
      if ((m = /^\[prefix\[(.+)\]\]$/.exec(f))) return { titles: [...entries.map((e) => e.title), ...records.keys()].filter((t) => t.startsWith(m[1])) };
      throw new Error(`fake door: ${f}`);
    },
  };
  return { door, entries, records };
}

/** The herm's house-wide verdict records, oldest first: [kind, text]. */
const hermVerdicts = (house) => [...house.records.keys()].filter((t) => t.startsWith(HERM_WAVE_VERDICT)).sort().map((t) => [t.slice(HERM_WAVE_VERDICT.length).split("/")[0], house.records.get(t)]);

/** A recording stand-in for the mesh's GitNalu: the loop's calls, in order. */
function fakeNaluClass(log) {
  return class {
    constructor(opts) { this.opts = opts; this.raisesHeld = false; log.push(["new", opts.repo, opts.branch, Object.keys(opts).filter((k) => /crest|gate/i.test(k))]); this.opts = opts; }
    async idle() { log.push(["idle"]); }
    holds() { return { waves: false, raises: this.raisesHeld, raiseOwed: false }; }
    ingest(entries) { log.push(["ingest", entries.map((e) => e.about)]); }
    async control(word, o = {}) {
      log.push(["control", word, o.branch ?? ""]);
      if (word === "hold-raise") this.raisesHeld = true;
      if (word === "release-raise") this.raisesHeld = false;
      if (word === "bounce" && o.branch === "spirit/none") throw new Error("bounce: no live head on spirit/none; name a branch the wave holds (cure: branch=<branch>)");
      return `${word} done`;
    }
    async tick(...args) { log.push(["tick", ...args]); return 0; }
    stats() { return { queued: 0, held: 0, bounced: 0, live: 0 }; }
  };
}

const enqueue = (house, pet, branch, sha, to = ADDR) => house.door.msg({ stream: pet, to, about: `${branch}@${sha}`, note: `wave: ${branch}` });
const steer = (house, pet, word, branch = "") => house.door.msg({ stream: pet, to: ADDR, note: branch ? `control ${word} ${branch}` : `control ${word}`, ...(branch ? { about: branch } : {}) });
const loopOf = (house, log, over = {}) => makeLoop({ door: house.door, as: AS, root: "/r", GitNalu: fakeNaluClass(log), raiserFor: () => async () => {}, say: () => {}, now: () => 7, ...over });

test("parse: as defaults to lares-alpha#00001; keys validate", () => {
  assert.deepEqual(parseArgs([]), { as: AS, root: "", recipe: "default", once: false, restart: false, dry: false });
  assert.equal(parseArgs(["once=true", "as=skein#1"]).as, "skein#1");
  assert.throws(() => parseArgs(["onto=main"]), /unknown key onto=/);
});

test("preferences: each config record read, each defaulted where none stands", () => {
  assert.deepEqual(readPrefs(fakeHouse().door, ADDR), { tended: [ADDR], cadence: 60, raiseWindow: "", lastGood: "" });
  const other = "git.example.org/studio/game@main";
  const p = readPrefs(fakeHouse({ prefs: { tended: `${ADDR} [[${other}]]`, cadence: "5", "crest-k": "2", "raise-window": "02:00-05:00", hold: "yes" } }).door, ADDR);
  // a crest-k or hold record left in a house decides nothing: the engine's quiet crests, and only a step-in sets the wave aside
  assert.deepEqual(p, { tended: [ADDR, other], cadence: 5, raiseWindow: "02:00-05:00", lastGood: "" });
  assert.equal(readPrefs(fakeHouse({ prefs: { cadence: "zero" } }).door, ADDR).cadence, 60);
});

test("a tick builds one nalu per tended address, hands it the heads, and ticks it", async () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/a", "1".repeat(40));
  const log = [];
  const t = await loopOf(house, log).tick(ADDR);
  assert.equal(t.ran, true);
  assert.deepEqual(log, [
    ["new", "github.com/amorphous-dreams/Synthetic-Dream-Machine", "develop", []], // no crest count, no gate knobs: the nalu derives its own
    ["ingest", [`spirit/a@${"1".repeat(40)}`]],
    ["tick"], // no clock rides the tick: the nalu measures its own spans
    ["idle"], // the lock frees only once the loop reads idle: no crest or raise flies outside it
  ]);
});

test("the loop hands the nalu its clock, which measures gate spans and arrivals", async () => {
  const house = fakeHouse();
  const now = () => 7;
  const loop = makeLoop({ door: house.door, as: AS, root: "/r", GitNalu: fakeNaluClass([]), raiserFor: () => async () => {}, say: () => {}, now });
  await loop.tick(ADDR);
  assert.equal([...loop.nalus.values()][0].opts.now, now);
});

test("a control entry reaches the nalu and a verdict answers it (re=); the burned hold and resume answer refused, naming the lock a hand takes", async () => {
  const house = fakeHouse();
  const take = steer(house, "ka#2", "take").title;
  const hold = steer(house, "ka#2", "hold").title;
  const bounce = steer(house, "ka#2", "bounce", "spirit/none").title;
  const log = [];
  await loopOf(house, log).tick(ADDR);
  assert.equal(house.records.has(`${PREF}hold`), false, "no hold preference lands");
  assert.deepEqual(log.filter((l) => l[0] === "control").map((l) => l[1]), ["take", "bounce"]);
  const answers = house.entries.filter((e) => e.stream === "ka#2" && e.re);
  assert.deepEqual(answers.map((e) => [e.re, e.to]), [[take, "ka#2"], [hold, "ka#2"], [bounce, "ka#2"]]);
  assert.match(answers[1].note, /^hold: refused: hold names no wave control/);
  assert.match(house.records.get(answers[1].title) ?? answers[1].note, /takes the wave's own lock around its act/);
  assert.match(answers[2].note, /^bounce: refused: bounce: no live head on spirit\/none/);
  assert.deepEqual(house.door.get({ filter: `[lares.inbox[${ADDR}]]` }).titles, []); // answered controls leave the inbox
});

test("a control applies once: an answer the door refused gets retried on the next tick, and the control never runs again", async () => {
  const house = fakeHouse();
  const take = steer(house, "ka#2", "take").title;
  const msg = house.door.msg;
  let refuse = true;
  house.door.msg = (p) => { if (refuse && p.re === take) { refuse = false; throw new DoorRefusal("vessel restarting"); } return msg(p); };
  const log = [];
  const loop = loopOf(house, log);
  const first = await loop.tick(ADDR);
  assert.equal(first.ran, false);
  await loop.tick(ADDR);
  await loop.tick(ADDR);
  assert.deepEqual(log.filter((l) => l[0] === "control").map((l) => l[1]), ["take"]);
  assert.deepEqual(house.entries.filter((e) => e.re === take).map((e) => e.note), ["take: take done"]);
});

test("the verdict door names every entry the head's branch carried, to its owner; a crest lands as a thought", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  doors.verdict({ kind: "landed", repo: "r", branch: "develop", head: { branch: "spirit/a", sha: "abc", owner: "lu#1", entry: "e2", entries: ["e1", "e2"] }, note: "landed" });
  doors.verdict({ kind: "crest-green", repo: "r", branch: "develop", note: "green" });
  doors.verdict({ kind: "crest-red", repo: "r", branch: "develop", note: "red alone: tests/a.test.ts: AssertionError: expected 1" });
  // a lane's verdict rides the lane's stream (to= and re= kept); a crest verdict lands one herm record and no stream entry
  assert.deepEqual(house.entries.filter(e => !e.note.startsWith("aftermath owed:")).map((e) => [e.stream, e.note, e.to, e.re, e.about]), [["lu#1", "landed spirit/a: landed", "lu#1", "e1 e2", "spirit/a@abc"]]);
  assert.deepEqual(hermVerdicts(house), [["crest-green", "crest-green develop: green"], ["crest-red", "crest-red develop: red alone: tests/a.test.ts: AssertionError: expected 1"]]);
  assert.match(house.records.get("lar:///ha.ka.ba/memory/state/course"), /Crest reds[\s\S]*tests\/a\.test\.ts: AssertionError: expected 1/);
  doors.verdict({ kind: "crest-red", repo: "r", branch: "develop", note: "FLOOR GATE HOLDS: not landed, the gate refused (test-a, test-b) · red alone: test-a: AssertionError: first; test-b: Error: second" });
  assert.match(house.records.get("lar:///ha.ka.ba/memory/state/course"), /\* test-a: AssertionError: first\n\* test-b: Error: second/);
});

test("raise verdicts carry their reason whole to the herm record and the log", () => {
  const house = fakeHouse(), log = [];
  const doors = doorsFor({ door: house.door, root: "/r", say: (s) => log.push(s) });
  const reason = "ALERT the spirit did not nap: " + "reason ".repeat(50);
  for (const kind of ["raise", "raise-failed"]) {
    doors.verdict({ kind, branch: "develop", note: reason });
    assert.equal(log.at(-1), `${kind} develop: ${reason}`);
    assert.equal(hermVerdicts(house).find(([k]) => k === kind)[1], `${kind} develop: ${reason}`);
  }
});

test("a failed merge remains visible when its conflict leaves the tree moved", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  doors.verdict({ kind: "red", branch: "develop", head: { branch: "spirit/a", sha: "abc", owner: "lu#1", entries: ["e1"] }, note: "FLOOR GATE HOLDS: not landed, the gate refused (merge-develop (exit 1))" });
  assert.equal(house.entries.at(-1).stream, "lu#1");
  assert.match(house.records.get(house.entries.at(-1).title), /merge-develop/);
});

test("the raise window: outside it the loop holds the raise, inside it releases the owed one", async () => {
  const house = fakeHouse({ prefs: { "raise-window": "02:00-05:00" } });
  const log = [];
  let at = new Date(2026, 10, 29, 12, 0);
  const loop = loopOf(house, log, { clock: () => at });
  await loop.tick(ADDR);
  assert.ok(log.some((l) => l[1] === "hold-raise"));
  at = new Date(2026, 10, 29, 3, 0);
  await loop.tick(ADDR);
  assert.deepEqual(log.filter((l) => /raise/.test(l[1] ?? "")).map((l) => l[1]), ["hold-raise", "release-raise"]);
});

test("inWindow: a plain window, one wrapping midnight, the empty window, and a malformed one", () => {
  const h = (hh, mm = 0) => new Date(2026, 10, 29, hh, mm);
  assert.equal(inWindow("02:00-05:00", h(3)), true);
  assert.equal(inWindow("02:00-05:00", h(5)), false);
  assert.equal(inWindow("22:00-02:00", h(23, 30)), true);
  assert.equal(inWindow("22:00-02:00", h(1)), true);
  assert.equal(inWindow("22:00-02:00", h(12)), false);
  assert.equal(inWindow("", h(12)), true);
  assert.throws(() => inWindow("night"), /HH:MM-HH:MM/);
});

test("the nap reads the raised vessel's readiness; CPU and memory only annotate", async () => {
  assert.deepEqual(parseStat("0.42% 512MiB / 7.6GiB"), { cpu: 0.42, mem: 512 * 1024 ** 2 });
  const rev = "e".repeat(40);
  let walkStatus = 0, walk = { verdict: "ok", red: [], revision: rev };
  let status = "ready", boot = "boot-1", image = rev, stat = "99% 1GiB / 8GiB", healthStatus = 0, inspections = 0, change = false;
  const sh = (cmd, args) => {
    if (cmd === "lares") return { status: walkStatus, stdout: JSON.stringify({ ok: walkStatus === 0, data: walk }), stderr: "" };
    if (args[0] === "ps") return { status: 0, stdout: "abc123\n", stderr: "" };
    if (args[0] === "inspect") return { status: 0, stdout: `true|${change && inspections++ ? "boot-2" : boot}|${image}\n`, stderr: "" };
    if (args[0] === "exec") return { status: healthStatus, stdout: JSON.stringify({ ok: status === "ready", status }), stderr: "" };
    return { status: 0, stdout: stat, stderr: "" };
  };
  const read = () => readNap({ sh, env: { LARES_BIN: "lares" }, revision: rev });
  assert.match((await read()).why, /vessel ready.*99%/);
  status = "starting";
  assert.match((await read()).why, /readiness reads starting/);
  status = "ready"; image = "old";
  assert.match((await read()).why, /revision does not match/);
  image = rev; change = true; inspections = 0;
  assert.match((await read()).why, /boot changed/);
  change = false; healthStatus = 1;
  assert.equal((await read()).ok, false);
  healthStatus = 0; stat = "--";
  assert.match((await read()).why, /resource reading unavailable/);
  assert.match((await readNap({ sh: () => ({ status: 1, stdout: "", stderr: "dark" }), env: { LARES_BIN: "lares" }, revision: rev })).why, /contact walk reads red at the walk exits 1: dark/);
  // A RED WALK NAMES THE DOOR AND ITS CODE; a walk over another image revision reads red too.
  walkStatus = 1; walk = { verdict: "red", red: ["put:write-refused", "hum:exit3"], revision: rev };
  assert.match((await read()).why, /contact walk reads red at put:write-refused, hum:exit3/);
  walkStatus = 0; walk = { verdict: "ok", red: [], revision: "old" };
  assert.match((await read()).why, /reads the vessel image at old; expected e+/);
});

test("the raise door: a kūkulu that naps writes last-good; a missed nap throws the alert and rolls nothing back", async () => {
  const house = fakeHouse({ prefs: { "last-good": "f".repeat(40) } });
  const calls = [];
  const sh = (cmd, args, o = {}) => {
    calls.push([cmd, ...args].join(" "));
    if (cmd === "git") return { status: 0, stdout: `${"e".repeat(40)}\n`, stderr: "" };
    assert.equal(o.env.LAR_ROOT, undefined, "the rite runs with LAR_ROOT unset");
    return { status: 0, stdout: "", stderr: "" };
  };
  const env = { LARES_BIN: "lares", LAR_ROOT: "/lar" };
  await makeRaiser({ door: house.door, root: "/r", sh, env, nap: async () => ({ ok: true, why: "calm" }), say: () => {} })();
  assert.equal(house.records.get(`${PREF}last-good`), "e".repeat(40));
  // The napped crest lays canon before its final hums.
  assert.deepEqual(calls.slice(0, 2), ["git rev-parse HEAD", "lares rite kukulu"]);
  assert.deepEqual(calls.slice(2), ["lares vessel lay canon=true apply=true yes=true"]);
  calls.length = 0;
  await assert.rejects(makeRaiser({ door: house.door, root: "/r", sh, env, nap: async () => ({ ok: false, why: "CPU reads 60%" }), say: () => {} })(), /ALERT the spirit did not nap \(CPU reads 60%\); the raised image stands, last-good stays eeeeeeeeeeee/);
  assert.deepEqual(calls, ["git rev-parse HEAD", "lares rite kukulu"], "a missed nap rolls nothing back");
  const none = fakeHouse();
  calls.length = 0;
  await assert.rejects(makeRaiser({ door: none.door, root: "/r", sh, env, nap: async () => ({ ok: false, why: "x" }), say: () => {} })(), /last-good stays unset/);
  assert.deepEqual(calls, ["git rev-parse HEAD", "lares rite kukulu"]);
  const failing = (cmd, args, o) => (cmd === "lares" ? { status: 1, stdout: "", stderr: "kukulu-checkout-stops" } : sh(cmd, args, o));
  await assert.rejects(makeRaiser({ door: none.door, root: "/r", sh: failing, env, nap: async () => ({ ok: false, why: "walk red" }), say: () => {} })(), /the kūkulu exits 1: kukulu-checkout-stops; the spirit did not nap \(walk red\)/);
  // THE VERDICT READS THE VESSEL'S IMAGE REVISION, NEVER THE RITE'S EXIT PATH: a rite that exits 1 over a vessel that naps at the pinned revision reads raised.
  const said = [];
  await makeRaiser({ door: none.door, root: "/r", sh: failing, env, nap: async () => ({ ok: true, why: "calm" }), say: (line) => said.push(line) })();
  assert.ok(said.some((line) => /the kūkulu exited 1 \(kukulu-checkout-stops\); the vessel serves eeeeeeeeeeee/.test(line)), said.join("\n"));
  assert.ok(said.some((line) => /the spirit napped: calm/.test(line)));
});

test("RED the dry-lei notice: a kūkulu that names the lei near its last return streams the notice through the wave's own voice", async () => {
  const house = fakeHouse({ prefs: { "last-good": "f".repeat(40) } });
  const notice = "kūkulu: dry-lei notice: the kukulu lei on develop holds 1 return left; this raise spends it, and the next raise runs dry: string more on a terminal before it: lares lei kui rite=kukulu branch=develop returns=6 all=true";
  const sh = (cmd) => (cmd === "git" ? { status: 0, stdout: `${"e".repeat(40)}\n`, stderr: "" } : { status: 0, stdout: "", stderr: cmd === "lares" ? `kūkulu: begun\n${notice}\n` : "" });
  const said = [];
  await makeRaiser({ door: house.door, root: "/r", sh, env: { LARES_BIN: "lares" }, nap: async () => ({ ok: true, why: "calm" }), say: (l) => said.push(l) })();
  assert.ok(said.includes(notice), said.join("\n"));
});

test("a house that serves no lares.inbox refuses the tick by name: no field:to read stands in", () => {
  const house = fakeHouse({ noInbox: true });
  enqueue(house, "lu#1", "spirit/a", "1".repeat(40));
  assert.throws(() => inbox(house.door, ADDR), /unknown-operator lares\.inbox/);
});

test("a door refusal stops the tick and names the refusal", async () => {
  const said = [];
  const t = await loopOf(fakeHouse({ refuse: true }), [], { say: (l) => said.push(l) }).tick(ADDR);
  assert.equal(t.ran, false);
  assert.match(said[0], /house door refused; this tick stops/);
});

test("controlOf reads the word and the head; a head entry reads none", () => {
  assert.deepEqual(controlOf({ note: "control finish spirit/x", about: "spirit/x" }), { word: "finish", branch: "spirit/x" });
  assert.deepEqual(controlOf({ note: "control take", about: "" }), { word: "take", branch: "" });
  assert.equal(controlOf({ note: "wave: spirit/x", about: "spirit/x@1" }), null);
});

test("repo address: ssh, https, .git, ssh://, port, and self-hosted hosts normalize to host/owner/repo@branch", () => {
  const want = "github.com/amorphous-dreams/Synthetic-Dream-Machine";
  for (const u of ["git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git", "https://github.com/amorphous-dreams/Synthetic-Dream-Machine", "https://user@github.com/amorphous-dreams/Synthetic-Dream-Machine.git/", "ssh://git@github.com:22/amorphous-dreams/Synthetic-Dream-Machine.git"]) assert.equal(repoPath(u), want, u);
  assert.equal(addressOf("git@github.com:a/b.git", "main"), "github.com/a/b@main");
  assert.deepEqual(splitAddress(ADDR), { repo: want, branch: "develop" });
  assert.throws(() => repoPath("nonsense"), /no host\/owner\/repo/);
});

test("the lock excludes contenders, records its holder, and frees on release", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  const release = await takeLock(file, { as: "first#1" });
  const held = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(held.pid, process.pid);
  assert.equal(held.as, "first#1");
  assert.ok(held.boot);
  await assert.rejects(takeLock(file, { as: "second#1" }), /first#1.*restart=true/);
  await release();
  const next = await takeLock(file, { as: "second#1" });
  await next();
});

test("restart signals a live holder and waits for its lock to leave", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  const source = `import { takeLock } from ${JSON.stringify(new URL("./wave.mjs", import.meta.url).href)};
    const release = await takeLock(process.argv[1], { as: "old#1" });
    process.on("SIGTERM", async () => { await release(); process.exit(0); });
    console.log("ready");`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", source, file], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise((resolve, reject) => { child.stdout.once("data", resolve); child.once("error", reject); });
    const exit = new Promise((resolve) => child.once("exit", resolve));
    const release = await takeLock(file, { as: "new#1", restart: true });
    await exit;
    assert.equal(JSON.parse(readFileSync(file, "utf8")).as, "new#1");
    await release();
  } finally { child.kill("SIGKILL"); }
});

test("stale metadata from another boot never blocks a free kernel lock", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  writeFileSync(file, JSON.stringify({ pid: process.pid, boot: "old-boot", as: "stale#1" }));
  const release = await takeLock(file, { as: "fresh#1" });
  assert.equal(JSON.parse(readFileSync(file, "utf8")).as, "fresh#1");
  await release();
});

test("shutdown forwards SIGTERM to the running bench process group", async () => {
  const dir = mkdtempSync(join(tmpdir(), "wv-child-"));
  const hand = join(dir, "hand.mjs");
  const ready = join(dir, "ready");
  const stopped = join(dir, "stopped");
  writeFileSync(hand, `import { writeFileSync } from "node:fs";
process.on("SIGTERM", () => { writeFileSync(${JSON.stringify(stopped)}, "yes"); process.exit(0); });
writeFileSync(${JSON.stringify(ready)}, "yes");
setInterval(() => {}, 1000);`);
  const controller = new AbortController();
  const answer = interruptibleAnswer({}, { cwd: dir, signal: controller.signal, hand });
  const { existsSync } = await import("node:fs");
  while (!existsSync(ready)) await new Promise((resolve) => setTimeout(resolve, 10));
  controller.abort();
  await assert.rejects(answer, /wave stopped/);
  assert.equal(readFileSync(stopped, "utf8"), "yes");
});


test("landings fast-forward clean checkout and request reload when wave dependencies changed", () => {
  const calls = [];
  const sh = (cmd, args) => {
    calls.push(args.join(" "));
    if (args[0] === "symbolic-ref") return { status: 0, stdout: "develop\n", stderr: "" };
    if (args[0] === "status") return { status: 0, stdout: "", stderr: "" };
    if (args[0] === "rev-parse") return { status: 0, stdout: "old\n", stderr: "" };
    if (args[0] === "diff") return { status: 0, stdout: "tools/bench-hand.mjs\n", stderr: "" };
    return { status: 0, stdout: "", stderr: "" };
  };
  const result = followLanding({ root: "/r", sh });
  assert.equal(result.reload, true);
  assert.ok(calls.includes("merge --ff-only origin/develop"));
  const dirty = followLanding({ root: "/r", sh: (cmd, args) => ({ status: 0, stdout: args[0] === "symbolic-ref" ? "develop\n" : " M file\n", stderr: "" }) });
  assert.match(dirty.why, /dirty/);
  const failed = followLanding({ root: "/r", sh: (cmd, args) => args[0] === "symbolic-ref" ? { status: 0, stdout: "develop\n", stderr: "" } : args[0] === "status" ? { status: 0, stdout: "", stderr: "" } : args[0] === "merge" ? { status: 1, stdout: "", stderr: "not possible to fast-forward" } : { status: 0, stdout: "old\n", stderr: "" } });
  assert.match(failed.why, /fast-forward/);
});

test("a house-wide verdict carries its complete line in one herm record", () => {
  const house = fakeHouse();
  const reason = "refused: " + "long reason ".repeat(50) + "cure: renew";
  doorsFor({ door: house.door, root: "/r", say: () => {} }).verdict({ kind: "raise-failed", branch: "develop", note: reason });
  assert.deepEqual(hermVerdicts(house), [["raise-failed", `raise-failed develop: ${reason}`]]);
  assert.equal(house.entries.length, 0, "the wave writes nothing under its own stream");
});

test("a lane's lean verdict that fits the note carries the note alone; one too long keeps its full text; a crest verdict lands in the herm", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  const head = { branch: "spirit/a", sha: "abc", owner: "lu#1", entry: "e1", entries: ["e1"] };
  doors.verdict({ kind: "landed", branch: "develop", head, note: "already in develop@abc: nothing to merge" });
  const lean = house.entries.filter((e) => !e.note.startsWith("aftermath owed:"));
  assert.equal(lean.length, 1);
  assert.equal(house.records.has(lean[0].title), false, lean[0].note);
  doors.verdict({ kind: "landed", branch: "develop", head, note: "long landed note ".repeat(10) });
  assert.match(house.records.get(house.entries.filter((e) => !e.note.startsWith("aftermath owed:")).at(-1).title), /^landed spirit\/a: long landed note/);
  doors.verdict({ kind: "crest-green", branch: "develop", note: "green" });
  assert.deepEqual(hermVerdicts(house), [["crest-green", "crest-green develop: green"]]);
});

test("a lane's red, bounced and refused verdicts keep their full text on the lane's stream; a house raise-failed lands in the herm", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  const head = { branch: "spirit/a", sha: "abc", owner: "lu#1", entries: ["e1"] };
  for (const kind of ["red", "bounced", "refused"]) {
    doors.verdict({ kind, branch: "develop", head, note: "short" });
    assert.equal(house.records.get(house.entries.at(-1).title), `${kind} spirit/a: short`);
    assert.equal(house.entries.at(-1).stream, "lu#1");
  }
  doors.verdict({ kind: "raise-failed", branch: "develop", note: "short" });
  assert.deepEqual(hermVerdicts(house), [["raise-failed", "raise-failed develop: short"]]);
});

test("crest hums queue streams, reports lay and retries a refused hum without another raise", async () => {
  const old = "f".repeat(40), rev = "e".repeat(40), house = fakeHouse({ prefs: { "last-good": old } });
  const queue = house.door.msg({ stream: "churn-gauge#5", note: "crest", about: `spirit/churn-gauge-5@${rev}` });
  house.door.msg({ stream: "wave#1", re: queue.title, note: `landed spirit/churn-gauge-5: FLOOR GATE LANDED ${rev} on develop (was ${old})` });
  const calls = [], said = []; let refuse = true;
  const sh = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    if (args.includes("hum") && refuse) return { status: 1, stdout: JSON.stringify({ ok: false, error: { code: "spirit-unknown" } }), stderr: "" };
    return { status: 0, stdout: cmd === "git" ? rev : args.includes("lay") ? "canon laid" : "", stderr: "" };
  };
  const raise = makeRaiser({ door: house.door, root: "/r", sh, env: { LARES_BIN: "lares" }, nap: async () => ({ ok: true }), say: (s) => said.push(s) });
  const report = await raise();
  assert.match(report, /hum owed: churn-gauge \(spirit-unknown\)/);
  assert.ok(said.some((s) => s.includes("canon laid")));
  assert.ok(calls.includes("lares spirit hum churn-gauge aperture=arc json=true"));
  assert.equal(house.records.get(`${PREF}last-good`), old);
  refuse = false; await raise.retry();
  assert.equal(calls.filter((c) => c === "lares rite kukulu").length, 1);
  assert.equal(house.records.get(`${PREF}last-good`), rev);
});

test("the raise pins the sha it builds: develop moving between the build and the nap still raises, and the next raise stays owed", async () => {
  const built = "a".repeat(40), moved = "b".repeat(40);
  const house = fakeHouse({ prefs: { "last-good": "f".repeat(40) } });
  let head = "c".repeat(40); // origin already runs ahead of the lagging checkout at the raise start
  const sh = (cmd, args) => {
    // the checkout's HEAD stays at the built sha while origin runs ahead (a lagging checkout, a push landing mid-raise)
    if (cmd === "git") return { status: 0, stdout: `${args.includes("HEAD") ? built : head}\n`, stderr: "" };
    if (args.includes("kukulu")) head = moved; // a canon push lands while the rite builds
    return { status: 0, stdout: "", stderr: "" };
  };
  const napped = [];
  const nap = async ({ revision }) => { napped.push(revision); return revision === built ? { ok: true, why: "calm" } : { ok: false, why: `does not match (${built}; expected ${revision})` }; };
  await makeRaiser({ door: house.door, root: "/r", sh, env: { LARES_BIN: "lares" }, nap, say: () => {} })();
  assert.deepEqual(napped, [built], "the nap reads the sha the raise pinned at its start");
  assert.equal(house.records.get(`${PREF}last-good`), built, "last-good names the built sha");
  assert.notEqual(head, built, "origin ran ahead of the build, so the vessel revision differs and the next tick owes a raise");
});

test("raise failure keeps the first refusal line and its cure", async () => {
  const reason = "kūkulu: refused (cure: renew the lei)";
  const sh = () => ({ status: 1, stdout: "", stderr: `${reason}\ntrailing summary\n` });
  await assert.rejects(makeRaiser({ door: fakeHouse().door, root: "/r", sh, env: { LARES_BIN: "lares" } })(), /kūkulu: refused \(cure: renew the lei\)/);
});


// A fake rite: the kūkulu that ends `awaits: hand` exits 0, prints its answer JSON and says its struck-fire line on stderr.
const STRUCK = "kūkulu: the pūlama's code closure moved and the keeper's handed run owes the struck fire; the house stands as it stood, the image waits built, and nothing spent; your hand: lares rite kukulu on a terminal";
const handRite = (calls, vessel = { id: "v1", started: "t1", pulama: "p1" }) => (cmd, args) => {
  calls.push([cmd, ...args]);
  if (cmd === "git") return { status: 0, stdout: `${"e".repeat(40)}\n`, stderr: "" };
  if (args[0] === "rite") return { status: 0, stdout: JSON.stringify({ ok: true, data: { begun: false, awaits: "hand", hand: "lares rite kukulu" } }) + "\n", stderr: `${STRUCK}\n` };
  if (cmd === "docker" && args[0] === "ps" && args.includes("pulama")) return { status: 0, stdout: `${vessel.pulama}\n`, stderr: "" };
  if (cmd === "docker" && args[0] === "ps") return { status: 0, stdout: `${vessel.id}\n`, stderr: "" };
  if (cmd === "docker" && args[0] === "inspect") return { status: 0, stdout: `true|${vessel.started}|rev\n`, stderr: "" };
  return { status: 0, stdout: "", stderr: "" };
};

test("a kūkulu that awaits the hand throws an awaits-hand fault carrying the rite's last line, never the nap's", async () => {
  const calls = [];
  let napped = false;
  const raise = makeRaiser({ door: fakeHouse().door, root: "/r", sh: handRite(calls), env: { LARES_BIN: "lares" }, nap: async () => { napped = true; return { ok: true, why: "calm" }; }, say: () => {} });
  const err = await raise().then(() => null, (e) => e);
  assert.ok(err, "the raise reads as a fault, not a raise");
  assert.equal(err.awaitsHand, true);
  assert.equal(err.hand, "lares rite kukulu");
  assert.match(err.message, /owes the struck fire/);
  assert.match(err.message, /awaits hand/);
  assert.equal(napped, false, "no nap read follows a rite that stopped at the hand");
});

test("a raise that awaits the hand never retries until the vessel or the pūlama moves", async () => {
  const calls = [];
  const vessel = { id: "v1", started: "t1", pulama: "p1" };
  const raise = makeRaiser({ door: fakeHouse().door, root: "/r", sh: handRite(calls, vessel), env: { LARES_BIN: "lares" }, nap: async () => ({ ok: true, why: "calm" }), say: () => {} });
  const rites = () => calls.filter((c) => c[1] === "rite" || c[0] === "lares").filter((c) => c.includes("rite")).length;
  await assert.rejects(raise(), (e) => e.awaitsHand === true);
  assert.equal(rites(), 1);
  const again = await raise().then(() => null, (e) => e);
  assert.equal(again.awaitsHand, true, "the second ask still reads awaits-hand");
  assert.match(again.message, /struck fire/, "and it keeps the rite's words");
  assert.equal(rites(), 1, "the rite never ran a second time");
  vessel.pulama = "p2";
  await assert.rejects(raise(), (e) => e.awaitsHand === true);
  assert.equal(rites(), 2, "a moved pūlama frees the retry");
  vessel.started = "t2";
  await assert.rejects(raise(), (e) => e.awaitsHand === true);
  assert.equal(rites(), 3, "a moved vessel frees the retry");
});

test("an awaits-hand verdict lands as raise-awaits-hand with the rite's last line and its hand, and keeps its full text", () => {
  const house = fakeHouse();
  const note = `the raise awaits the hand (${STRUCK}) · hand: lares rite kukulu`;
  doorsFor({ door: house.door, root: "/r", say: () => {} }).verdict({ kind: "raise-awaits-hand", branch: "develop", note });
  assert.deepEqual(hermVerdicts(house), [["raise-awaits-hand", `raise-awaits-hand develop: ${note}`]]);
});


test("proved landing invites a scoped review once per lane head; a retry emits no second invitation", () => {
  const house = fakeHouse();
  const head = { branch: "spirit/ferry", sha: "a".repeat(40), owner: "ferry#1" };
  inviteAftermath(house.door, head, { title: "landing-1" });
  inviteAftermath(house.door, head, { title: "landing-2" });
  const notices = house.entries.filter(e => e.note === "aftermath owed: ferry");
  assert.equal(notices.length, 1);
  assert.equal(notices[0].re, "landing-1");
  assert.match(house.records.get(notices[0].about), /shared touches grant no burn scope/);
  inviteAftermath(house.door, { ...head, sha: "b".repeat(40) }, { title: "landing-3" });
  assert.equal(house.entries.filter(e => e.note === "aftermath owed: ferry").length, 2);
});

test("a multi-head collapse invites one review for each landed lane, not each queued entry", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  for (const [lane, sha] of [["ferry", "a".repeat(40)], ["harbor", "b".repeat(40)]]) {
    const head = { branch: `spirit/${lane}`, sha, owner: `${lane}#1`, entry: `${lane}-2`, entries: [`${lane}-1`, `${lane}-2`] };
    doors.verdict({ kind: "landed", branch: "develop", head, note: "collapse landed" });
    doors.verdict({ kind: "landed", branch: "develop", head, note: "collapse landed" });
  }
  const invites = house.entries.filter(e => e.note.startsWith("aftermath owed:"));
  assert.deepEqual(invites.map(e => e.note), ["aftermath owed: ferry", "aftermath owed: harbor"]);
  assert.deepEqual(invites.map(e => e.to), ["ferry#1", "harbor#1"]);
  for (const invite of invites) assert.match(house.entries.find(e => e.title === invite.re).note, /^landed spirit\//);
});

test("doorsFor.contained: the target's sha where origin/<target> already holds the head, else undefined (an unfetched sha reads not contained)", () => {
  const calls = [];
  const sh = (cmd, args) => { calls.push(args.join(" ")); if (args[0] === "merge-base") return { status: args[2] === "old" ? 0 : 1, stdout: "", stderr: "" }; return { status: 0, stdout: "t9\n", stderr: "" }; };
  const doors = doorsFor({ door: fakeHouse().door, root: "/r", say: () => {}, sh });
  assert.equal(doors.contained("old"), "t9");
  assert.equal(doors.contained("new"), undefined);
  assert.deepEqual(calls, ["merge-base --is-ancestor old origin/develop", "rev-parse origin/develop", "merge-base --is-ancestor new origin/develop"]);
});

test("doorsFor.touches: a head's work record names its touches (globs too) and they win; a record naming none reads the git diff", () => {
  const calls = [];
  const sh = (cmd, args) => { calls.push(args.join(" ")); return { status: 0, stdout: "tools/wave.mjs\n", stderr: "" }; };
  const house = fakeHouse();
  house.door.put({ title: "lar:///ha.ka.ba/memory/forge/claims", fields: JSON.stringify({ touches: "./packages/lares-cli/src/**, tools/wave.mjs" }) });
  house.door.put({ title: "lar:///ha.ka.ba/memory/forge/bare", fields: JSON.stringify({ title: "bare" }) });
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {}, sh });
  assert.deepEqual(doors.touches("abc", "spirit/claims"), ["packages/lares-cli/src/**", "tools/wave.mjs"]);
  assert.deepEqual(calls, []);
  assert.deepEqual(doors.touches("abc", "spirit/bare"), ["tools/wave.mjs"]);
  assert.deepEqual(doors.touches("abc", "spirit/none"), ["tools/wave.mjs"]);
  assert.deepEqual(calls, ["diff --name-only origin/develop...abc", "diff --name-only origin/develop...abc"]);
});

test("doorsFor.touches: the files a head changes against origin/<target>, build-written files left out; a refused diff reads unknown", () => {
  const calls = [];
  const sh = (cmd, args) => {
    calls.push(args.join(" "));
    if (args.at(-1) === "origin/develop...bad") return { status: 128, stdout: "", stderr: "bad object" };
    return { status: 0, stdout: "tools/wave.mjs\ngenesis/seed.json\npackages/lararium-tw5/plugins/lares-lararium.json\npackages/lararium-mesh/src/git-nalu.ts\n", stderr: "" };
  };
  const doors = doorsFor({ door: fakeHouse().door, root: "/r", say: () => {}, sh });
  assert.deepEqual(doors.touches("abc"), ["tools/wave.mjs", "packages/lararium-mesh/src/git-nalu.ts"]);
  assert.equal(doors.touches("bad"), undefined);
  assert.deepEqual(calls, ["diff --name-only origin/develop...abc", "diff --name-only origin/develop...bad"]);
});

test("makeLoop: each tick fetches the target before the inbox is read", async () => {
  const house = fakeHouse(), log = [], seen = [];
  const loop = loopOf(house, log, { sh: (cmd, args) => { seen.push(args.join(" ")); return { status: 0, stdout: "", stderr: "" }; } });
  await loop.tick(ADDR);
  assert.ok(seen.includes("fetch -q origin develop"));
});

test("a first invitation for a lane reads no missing record: the live door refuses a get on an absent title", () => {
  const house = fakeHouse();
  const get = house.door.get;
  house.door.get = (p) => {
    if (p.title && !house.records.has(p.title) && !house.entries.some((e) => e.title === p.title)) throw new DoorRefusal(`not-found no tiddler at ${p.title}`);
    return get(p);
  };
  assert.doesNotThrow(() => inviteAftermath(house.door, { branch: "spirit/fresh.2", sha: "c".repeat(40), owner: "fresh#1" }, { title: "landing-9" }));
  assert.equal(house.entries.filter((e) => e.note === "aftermath owed: fresh").length, 1);
});

/** A mesh package on disk: dist/git-nalu.js and src/a.ts, each stamped at the named second (null leaves the file out). */
function meshAt({ dist, src }) {
  const root = mkdtempSync(join(tmpdir(), "wave-mesh-"));
  const put = (rel, at) => { if (at === null) return; const f = join(root, "packages/lararium-mesh", rel); mkdirSync(join(f, ".."), { recursive: true }); writeFileSync(f, "x"); utimesSync(f, at, at); };
  put("dist/git-nalu.js", dist); put("src/a.ts", src); put("src/deep/b.ts", src === null ? null : 1);
  return root;
}

test("parse: dry=true names the read-only tick", () => {
  assert.equal(parseArgs(["dry=true"]).dry, true);
  assert.equal(parseArgs([]).dry, false);
});

test("distStatus: stale where a source file stands newer than the dist, absent where no dist stands, fresh otherwise", () => {
  assert.equal(distStatus({ root: meshAt({ dist: 2000, src: 1000 }) }).state, "fresh");
  const stale = distStatus({ root: meshAt({ dist: 1000, src: 2000 }) });
  assert.equal(stale.state, "stale");
  assert.equal(stale.srcMtimeMs, 2000000);
  assert.equal(stale.distMtimeMs, 1000000);
  assert.equal(distStatus({ root: meshAt({ dist: null, src: 1000 }) }).state, "absent");
});

test("ensureFreshDist: a stale or absent dist builds once with the mesh filter; a fresh one builds nothing", () => {
  const calls = [];
  const sh = (cmd, args, o) => { calls.push([cmd, ...args].join(" ")); return { status: 0, stdout: "", stderr: "" }; };
  ensureFreshDist({ root: meshAt({ dist: 2000, src: 1000 }), sh });
  assert.deepEqual(calls, []);
  const stale = meshAt({ dist: 1000, src: 2000 });
  ensureFreshDist({ root: stale, sh });
  ensureFreshDist({ root: meshAt({ dist: null, src: 1000 }), sh });
  assert.deepEqual(calls, ["pnpm --filter @lararium/mesh build", "pnpm --filter @lararium/mesh build"]);
});

test("ensureFreshDist: a failed build refuses and names the command", () => {
  const sh = () => ({ status: 1, stdout: "", stderr: "tsc exploded" });
  assert.throws(() => ensureFreshDist({ root: meshAt({ dist: 1000, src: 2000 }), sh }), /pnpm --filter @lararium\/mesh build/);
});

test("dry=true reads what a tick would do and writes nothing: tended, inbox, contained heads, the crest, preferences, the dist", () => {
  const house = fakeHouse({ prefs: { "crest-k": "2" } });
  enqueue(house, "ferry#1", "spirit/ferry", "a".repeat(40));
  enqueue(house, "harbor#1", "spirit/harbor", "b".repeat(40));
  enqueue(house, "old#1", "spirit/old", "c".repeat(40));
  steer(house, "peer#1", "take");
  const before = JSON.stringify([house.entries, [...house.records]]);
  const sh = (cmd, args) => {
    assert.notEqual(args[0], "fetch", "dry reads no network");
    if (args[0] === "merge-base") return { status: args[2] === "c".repeat(40) ? 0 : 1, stdout: "", stderr: "" };
    return { status: 0, stdout: "t9\n", stderr: "" };
  };
  const r = dryReport({ door: house.door, as: AS, root: meshAt({ dist: 1000, src: 2000 }), fallback: ADDR, sh });
  assert.deepEqual(r.tended, [ADDR]);
  const a = r.addresses[0];
  assert.equal(a.inbox, 4);
  assert.deepEqual(a.contained.map((h) => h.branch), ["spirit/old"]);
  assert.deepEqual(a.crest.map((h) => h.branch), ["spirit/ferry", "spirit/harbor"]);
  assert.deepEqual(a.controls, ["take"]);
  assert.doesNotMatch(r.text, /hold (yes|no)/);
  assert.equal("crestK" in r.prefs, false);
  assert.doesNotMatch(r.text, /crest-k/);
  assert.equal(r.dist.state, "stale");
  assert.match(r.text, /spirit\/ferry/);
  assert.match(r.text, /stale/);
  assert.equal(JSON.stringify([house.entries, [...house.records]]), before, "no entry, no record written");
});

test("the nalu state rides house preferences: a fresh loop reads it back, a change writes it", async () => {
  const house = fakeHouse({ prefs: { "crest-owed": "yes", "raise-owed": "no" } });
  assert.deepEqual(readState(house.door), { crestOwed: true, raiseOwed: false });
  assert.deepEqual(readState(fakeHouse().door), { crestOwed: false, raiseOwed: false });
  const log = [];
  const loop = loopOf(house, log);
  await loop.tick(ADDR);
  const n = [...loop.nalus.values()][0];
  assert.deepEqual(n.opts.state, { crestOwed: true, raiseOwed: false });
  n.opts.onState({ crestOwed: false, raiseOwed: true });
  assert.equal(house.records.get(`${PREF}crest-owed`), "no");
  assert.equal(house.records.has(`${PREF}landed-since-crest`), false, "no landed count rides the house");
  assert.equal(house.records.get(`${PREF}raise-owed`), "yes");
});

test("the loop's idle() waits on every nalu's idle", async () => {
  const house = fakeHouse();
  const log = [];
  const loop = loopOf(house, log);
  await loop.tick(ADDR);
  log.length = 0;
  await loop.idle();
  assert.deepEqual(log, [["idle"]]);
});

test("a reload re-execs only after the loop reads idle, and releases the lock before the image turns", async () => {
  const order = [];
  let finish;
  const loop = { idle: () => new Promise((r) => { finish = () => { order.push("idle"); r(); }; }) };
  const p = reexecAfterIdle({ loop, release: async () => { order.push("release"); }, exec: () => { order.push("exec"); }, signal: new AbortController().signal });
  await new Promise((r) => setTimeout(r, 5));
  assert.deepEqual(order, []); // a crest flies: nothing moves
  finish();
  assert.equal(await p, true);
  assert.deepEqual(order, ["idle", "release", "exec"]);
});

test("a stop signal while the crest flies leaves the image standing", async () => {
  const ctl = new AbortController();
  const order = [];
  const p = reexecAfterIdle({ loop: { idle: () => new Promise(() => {}) }, release: async () => order.push("release"), exec: () => order.push("exec"), signal: ctl.signal });
  ctl.abort();
  assert.equal(await p, false);
  assert.deepEqual(order, []);
});

test("a sub-branch spirit/<pet>.<k> invites its Spirit's aftermath under the pet name (a stage segment holds no dot)", () => {
  const house = fakeHouse();
  inviteAftermath(house.door, { branch: "spirit/ferry.2", sha: "d".repeat(40), owner: "ferry#1" }, { title: "landing-7" });
  const notices = house.entries.filter((e) => e.note === "aftermath owed: ferry");
  assert.equal(notices.length, 1);
  assert.equal(notices[0].about, "lar:///ha.ka.ba/memory/aftermath-invitation/ferry");
});

test("ingest: a queue entry's verdict id rides to the nalu beside its about (GateFirstInTheForge)", async () => {
  const house = fakeHouse();
  const rev = "e".repeat(40);
  house.door.msg({ stream: "a#1", to: ADDR, about: `spirit/a@${"1".repeat(40)}`, note: "wave: spirit/a", verdict: rev });
  enqueue(house, "b#1", "spirit/b", "2".repeat(40));
  const seen = [];
  const Nalu = class extends fakeNaluClass([]) { ingest(entries) { seen.push(...entries); } };
  await loopOf(house, [], { GitNalu: Nalu }).tick(ADDR);
  assert.deepEqual(seen.map((e) => [e.about.split("@")[0], e.verdict ?? null]), [["spirit/a", rev], ["spirit/b", null]]);
});

/** A fake sh for a checkout on develop whose fast-forward moves HEAD from `old` to `new`; `build` answers the build command. */
function ffSh(calls, { build = { status: 0, stdout: "", stderr: "" }, heads = ["old\n", "new\n"] } = {}) {
  let revs = 0;
  return (cmd, args, o = {}) => {
    calls.push([cmd, ...args].join(" "));
    if (args[0] === "symbolic-ref") return { status: 0, stdout: "develop\n", stderr: "" };
    if (args[0] === "status") return { status: 0, stdout: "", stderr: "" };
    if (args[0] === "rev-parse") return { status: 0, stdout: heads[Math.min(revs++, heads.length - 1)], stderr: "" };
    if (args[0] === "diff") return { status: 0, stdout: "packages/lararium-tw5/x.ts\n", stderr: "" };
    if (cmd === "pnpm") return build;
    return { status: 0, stdout: "", stderr: "" };
  };
}

test("followLanding builds the whole checkout after the fast-forward moved HEAD, before it answers", () => {
  const calls = [];
  const r = followLanding({ root: "/r", sh: ffSh(calls) });
  const merge = calls.findIndex((c) => c === "git merge --ff-only origin/develop");
  const build = calls.findIndex((c) => c === `pnpm ${CHECKOUT_BUILD.slice(1).join(" ")}`);
  assert.deepEqual(CHECKOUT_BUILD, ["pnpm", "-r", "--filter", "!@lararium/web", "build"]);
  assert.ok(merge >= 0 && build > merge, "the build follows the merge");
  assert.equal(r.refused, undefined);
});

test("followLanding builds nothing where the fast-forward left HEAD standing", () => {
  const calls = [];
  followLanding({ root: "/r", sh: ffSh(calls, { heads: ["same\n"] }) });
  assert.equal(calls.some((c) => c.startsWith("pnpm")), false);
});

test("a red build refuses by name: checkout-build-red, no reload, the failing line in why", () => {
  const r = followLanding({ root: "/r", sh: ffSh([], { build: { status: 1, stdout: "", stderr: "src/spirit.ts: no maskCardOf\n" } }) });
  assert.equal(r.refused, "checkout-build-red");
  assert.equal(r.reload, false);
  assert.match(r.why, /checkout-build-red/);
  assert.match(r.why, /maskCardOf/);
});

test("buildCheckout answers null on green and the refusal words on red", () => {
  assert.equal(buildCheckout({ root: "/r", sh: () => ({ status: 0, stdout: "", stderr: "" }) }), null);
  assert.match(buildCheckout({ root: "/r", sh: () => ({ status: 2, stdout: "", stderr: "boom\n" }) }), /checkout-build-red.*boom/);
});

test("the tick refuses by name while the checkout build stands red, and calls no nalu", async () => {
  const house = fakeHouse();
  const log = [], said = [];
  const loop = loopOf(house, log, { say: (l) => said.push(l), ready: () => "checkout-build-red: pnpm build exit 1" });
  const r = await loop.tick(ADDR);
  assert.equal(r.ran, false);
  assert.match(r.refused, /^checkout-build-red/);
  assert.deepEqual(log, []);
  assert.ok(said.some((l) => /checkout-build-red/.test(l)));
});

test("an onState door fault ends the tick with its words and never hangs", async () => {
  const house = fakeHouse();
  const log = [], said = [];
  const Nalu = class extends fakeNaluClass(log) {
    async tick() { this.opts.onState({ crestOwed: true, raiseOwed: false }); return 0; }
  };
  const door = { ...house.door, put: (p) => { if (p.title.startsWith(PREF) && /owed$/.test(p.title)) throw new DoorRefusal("lares put: no JSON answer (exit 1)"); return house.door.put(p); } };
  const loop = makeLoop({ door, as: AS, root: "/r", GitNalu: Nalu, raiserFor: () => async () => {}, say: (l) => said.push(l), now: () => 7 });
  const r = await Promise.race([loop.tick(ADDR), new Promise((res) => setTimeout(() => res("hung"), 2000))]);
  assert.notEqual(r, "hung");
  assert.equal(r.ran, false);
  assert.match(r.refused, /onState.*no JSON answer/);
  assert.ok(said.some((l) => /onState/.test(l)));
});

test("herm-logs: a lane's verdict leaves no herm row (it rides the lane's stream), a house verdict leaves one herm record; a refused herm put never stops the tick", () => {
  const house = fakeHouse(), puts = [], log = [];
  const put = house.door.put;
  house.door.put = (p) => { puts.push(p); return put(p); };
  const doors = doorsFor({ door: house.door, root: "/r", say: (s) => log.push(s) });
  doors.verdict({ kind: "landed", repo: "r", branch: "develop", head: { branch: "spirit/a", sha: "abc", owner: "lu#1", entries: ["e1"] }, note: "landed" });
  doors.verdict({ kind: "crest-green", repo: "r", branch: "develop", note: "green" });
  const herm = puts.filter((p) => p.recipe === "herm");
  assert.equal(herm.length, 1);
  assert.match(herm[0].title, new RegExp(`^${HERM_WAVE_VERDICT}crest-green/(?:[0-9a-f]{12}|unread)$`));
  assert.equal(herm[0].text, "crest-green develop: green");
  assert.equal(house.entries[0].stream, "lu#1");
  assert.equal([...house.records.keys()].some((t) => t.includes("herm/floor/verdict")), false, "the per-branch duplicate burned");
  house.door.put = (p) => { if (p.recipe === "herm") throw new DoorRefusal("bag not registered"); return put(p); };
  doors.verdict({ kind: "crest-red", repo: "r", branch: "develop", note: "red alone: x" });
  assert.ok(log.some((s) => /herm: the verdict row could not land \(bag not registered\)/.test(s)), log.join(" | "));
});

test("the raise aftermath burns every house verdict record standing when it begins, and no clock decides the cut", async () => {
  const rev = "e".repeat(40), house = fakeHouse({ prefs: { "last-good": "f".repeat(40) } });
  house.door.put({ title: `${HERM_WAVE_VERDICT}crest-red/aaaaaaaaaaaa`, text: "crest-red develop: old" });
  house.door.put({ title: `${HERM_WAVE_VERDICT}raised/bbbbbbbbbbbb`, text: "raised develop: also standing" });
  const sh = (cmd) => ({ status: 0, stdout: cmd === "git" ? rev : "", stderr: "" });
  await makeRaiser({ door: house.door, root: "/r", sh, env: { LARES_BIN: "lares" }, nap: async () => ({ ok: true }), say: () => {} })();
  assert.deepEqual(hermVerdicts(house), []);
});

test("herm-logs: the raise door keeps the kūkulu's words in the herm, napped or failed", async () => {
  const house = fakeHouse(), puts = [];
  const put = house.door.put;
  house.door.put = (p) => { puts.push(p); return put(p); };
  const sh = (cmd) => (cmd === "git" ? { status: 0, stdout: `${"e".repeat(40)}\n`, stderr: "" } : { status: 0, stdout: "kūkulu: the house stands\nkūkulu: canon follows", stderr: "" });
  await makeRaiser({ door: house.door, root: "/r", sh, env: { LARES_BIN: "lares" }, nap: async () => ({ ok: true, why: "calm" }), say: () => {} })();
  const raised = puts.filter((p) => p.recipe === "herm");
  assert.deepEqual(raised.map((p) => p.title), [`${HERM_RAISE}develop`]);
  assert.match(raised[0].text, /kūkulu: the house stands\nkūkulu: canon follows/);
  assert.deepEqual(JSON.parse(raised[0].fields), { branch: "develop", code: "0", rev: "e".repeat(40), nap: "calm" });
  puts.length = 0;
  const failing = (cmd, args, o) => (cmd === "lares" ? { status: 1, stdout: "", stderr: "kukulu-checkout-stops" } : sh(cmd, args, o));
  await assert.rejects(makeRaiser({ door: house.door, root: "/r", sh: failing, env: { LARES_BIN: "lares" }, nap: async () => ({ ok: false, why: "walk red" }), say: () => {} })(), /the kūkulu exits 1/);
  const failed = puts.filter((p) => p.recipe === "herm");
  assert.equal(failed.length, 1);
  assert.match(failed[0].text, /kukulu-checkout-stops/);
  assert.equal(JSON.parse(failed[0].fields).code, "1");
});

test("herm-logs: a call's own recipe rides over the door's default", () => {
  const seen = [];
  const sh = (_bin, argv) => { seen.push(argv); return { status: 0, stdout: JSON.stringify({ ok: true, data: {} }), stderr: "" }; };
  const door = larCli({ env: { LARES_BIN: "lares" }, sh, recipe: "default" });
  door.put({ title: "t", recipe: "herm" });
  door.put({ title: "u" });
  assert.ok(seen[0].includes("recipe=herm") && !seen[0].includes("recipe=default"), seen[0].join(" "));
  assert.ok(seen[1].includes("recipe=default"), seen[1].join(" "));
});

test("a door answer with no JSON names the argv it ran, the bin, and the stream it heard", () => {
  const sh = () => ({ status: 1, stdout: "", stderr: "" });
  const door = larCli({ env: { LARES_BIN: "lares" }, sh, recipe: "default" });
  assert.throws(() => door.get({ title: "t1", fields: "text" }), (e) => e instanceof DoorRefusal
    && /no JSON answer \(exit 1\)/.test(e.message)
    && /ran: lares get recipe=default title=t1 fields=text/.test(e.message)
    && /stdout and stderr stood empty/.test(e.message));
});

test("a zombie pid reads dead: the process ended and awaits its parent's reap", async () => {
  const program = "$|=1; my $pid = fork(); defined($pid) or die $!; if (!$pid) { exit 0; } print qq($pid\n); sleep 8;";
  const parent = spawn("perl", ["-e", program], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    const pid = Number(await new Promise((resolve, reject) => { parent.stdout.once("data", (d) => resolve(String(d).trim())); parent.once("error", reject); }));
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(alive(pid), false);
    assert.equal(alive(parent.pid), true);
  } finally { parent.kill("SIGKILL"); }
});

test("a SIGTERM that ends the holder clears its record", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  const source = `import { takeLock } from ${JSON.stringify(new URL("./wave.mjs", import.meta.url).href)};
    const release = await takeLock(process.argv[1], { as: "old#1" });
    process.on("SIGTERM", async () => { await release(); process.exit(0); });
    console.log("ready");`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", source, file], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise((resolve, reject) => { child.stdout.once("data", resolve); child.once("error", reject); });
    assert.equal(JSON.parse(readFileSync(file, "utf8")).as, "old#1");
    const exit = new Promise((resolve) => child.once("exit", resolve));
    child.kill("SIGTERM");
    await exit;
    assert.equal(readFileSync(file, "utf8").trim(), "");
  } finally { child.kill("SIGKILL"); }
});


test("a landed develop verdict states the lane head through the door", () => {
  const house = fakeHouse();
  const sha = "a".repeat(40);
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {} });
  doors.verdict({ kind: "landed", branch: "develop", head: { branch: "spirit/ferry", sha, owner: "ferry#1", entries: [] }, note: "landed" });
  assert.deepEqual(house.door.get({ title: "lar:///ha.ka.ba/memory/lane-head/ferry" }).tiddler.fields, { about: `spirit/ferry@${sha}`, ancestry: "in-develop" });
});

// THE STEP-IN IS THE LOCK (lar:///ha.ka.ba/memory/forge/step-in, step-in.2): a hand that needs the wave aside takes the
// same kernel flock the wave's tick takes; the kernel frees it the instant the holder ends or dies.
test("tryLock: one try at the kernel lock; a held lock answers null, a freed one answers its release", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  const hand = await takeLock(file, { as: "hand#1" });
  assert.equal(await tryLock(file, { as: "wave#1" }), null);
  await hand();
  const wave = await tryLock(file, { as: "wave#1" });
  assert.equal(typeof wave, "function");
  await wave();
});

test("lockHolder reads the kernel's own lock table: the holding process's pid and its cmdline, never a record", async () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  assert.equal(lockHolder(file), null);
  const release = await takeLock(file, { as: "hand#1" });
  try {
    writeFileSync(file, JSON.stringify({ pid: 1234567, as: "a lie the kernel never told" }));
    const held = lockHolder(file);
    assert.equal(held?.pid, process.pid);
    assert.match(held?.cmdline ?? "", /node/);
  } finally { await release(); }
  assert.equal(lockHolder(file), null);
});

test("state line: a held lock yields the whole tick (no ingest, control or tick) and names the holder; the herm row mirrors it", async () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/a", "1".repeat(40));
  steer(house, "ka#2", "take");
  const log = [], said = [];
  const held = await loopOf(house, log, { gate: async () => ({ held: { pid: 77, cmdline: "node lares rite kukulu" } }), say: (l) => said.push(l) }).tick(ADDR);
  assert.equal(held.state, "wave: yielding: the lock stands held by pid 77 (node lares rite kukulu)");
  assert.deepEqual(log.filter((l) => l[0] !== "new"), []);
  assert.ok(said.includes(held.state));
  assert.equal(house.records.get(HERM_WAVE), held.state);
});

test("state line: a free lock runs the tick, frees the lock only once the loop reads idle, and says free", async () => {
  const house = fakeHouse();
  const log = [];
  const gate = async () => ({ release: async () => { log.push(["release"]); } });
  const free = await loopOf(house, log, { gate }).tick(ADDR);
  assert.equal(free.state, "wave: free, 0 heads");
  assert.deepEqual(log.slice(-3), [["tick"], ["idle"], ["release"]]);
  assert.equal(house.records.get(HERM_WAVE), "wave: free, 0 heads");
});

test("each idle tick compares the vessel revision to the fetched target and marks a stale house for raise", async () => {
  const house = fakeHouse({ prefs: { "raise-owed": "no" } });
  const log = []; let vessel = "old"; let reads = 0;
  const loop = loopOf(house, log, { readHouseRevision: () => { reads++; return vessel; }, sh: (_cmd, args) => ({ status: 0, stdout: args[0] === "rev-parse" ? "new\n" : "", stderr: "" }) });
  await loop.tick(ADDR);
  assert.equal(reads, 1);
  assert.ok(log.some((x) => x[0] === "control" && x[1] === "raise"));
  log.length = 0; vessel = "new";
  await loop.tick(ADDR);
  assert.equal(reads, 2);
  assert.equal(log.some((x) => x[0] === "control" && x[1] === "raise"), false);
});

test("a tick releases its gate after idle even when a door refuses after nalu work starts", async () => {
  const house = fakeHouse(); const log = [];
  const Nalu = class extends fakeNaluClass(log) { async tick() { throw new DoorRefusal("door down"); } };
  await loopOf(house, log, { GitNalu: Nalu, gate: async () => ({ release: async () => log.push(["release"]) }) }).tick(ADDR);
  assert.deepEqual(log.slice(-2), [["idle"], ["release"]]);
});

test("raised verdict carries the owed hum rather than reporting a failed raise", async () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, root: "/r", say: () => {}, raise: async () => "hum owed: ferry (spirit-unknown)" });
  await doors.raise();
  doors.verdict({ kind: "raised", branch: "develop", note: "raised from the crest" });
  assert.match(hermVerdicts(house)[0][1], /^raised develop:.*hum owed: ferry \(spirit-unknown\)/);
});

test("each tick retries persisted aftermath without initiating a raise", async () => {
  const house = fakeHouse(), log = []; let retries = 0;
  const raise = async () => { throw new Error("unexpected raise"); };
  raise.retry = async () => { retries++; return "hum owed: ferry (refused)"; };
  const loop = loopOf(house, log, { raiserFor: () => raise, readHouseRevision: () => "" });
  await loop.tick(ADDR); await loop.tick(ADDR);
  assert.equal(retries, 2);
});

function crestHouse(rev, old) {
  const house = fakeHouse({ prefs: { "last-good": old } });
  const queue = house.door.msg({ stream: "churn-gauge#5", note: "crest", about: `spirit/churn-gauge-5@${rev}` });
  house.door.msg({ stream: "wave#1", re: queue.title, note: `landed spirit/churn-gauge-5: FLOOR GATE LANDED ${rev} on develop (was ${old})` });
  return house;
}

test("RED the crest aftermath burns exactly the crest's lanes after the hums and says the face wiki's bytes and the herm verdict", () => {
  const old = "f".repeat(40), rev = "e".repeat(40), house = crestHouse(rev, old);
  let burned = false;
  const base = house.door.get;
  const door = { ...house.door, get(p) {
    if (p.filter === "[all[tiddlers]count[]]") return { titles: [burned ? "2" : "3"] };
    if (p.filter === "[all[tiddlers]get[text]length[]sum[]]") return { titles: [burned ? "200" : "1200"] };
    return base(p);
  } };
  const calls = [], said = [];
  const sh = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    if (args.includes("otakiage")) { burned = true; return { status: 0, stdout: JSON.stringify({ ok: true, data: { burned: ["a", "b"], held: [] } }), stderr: "" }; }
    return { status: 0, stdout: "", stderr: "" };
  };
  const failures = crestAftermath({ door, sh, env: { LARES_BIN: "lares" }, root: "/r", rev, since: old, say: (l) => said.push(l) });
  assert.deepEqual(failures, []);
  assert.deepEqual(calls.slice(-3), ["lares spirit hum churn-gauge aperture=arc json=true", `lares spirit otakiage scope=crest:${rev} since=${old} json=true`, "git rev-parse --short=12 origin/develop"]);
  assert.ok(said.some((l) => l.includes("burned 2") && l.includes("1200 text-chars / 3 records -> 200 text-chars / 2 records")), said.join("\n"));
  assert.equal(hermVerdicts(house).filter(([k]) => k === "otakiage").length, 1);
});

test("RED a refused crest burn rides the failures list and an empty scope burns quietly", () => {
  const old = "f".repeat(40), rev = "e".repeat(40);
  const run = (code) => crestAftermath({ door: crestHouse(rev, old).door, sh: (cmd, args) => (args.includes("otakiage") ? { status: 1, stdout: JSON.stringify({ ok: false, error: { code, message: `resume: lares spirit otakiage scope=crest:${rev}` } }), stderr: "" } : { status: 0, stdout: "", stderr: "" }), env: { LARES_BIN: "lares" }, root: "/r", rev, say: () => {} });
  assert.deepEqual(run("otakiage-ledger-unwritten"), [`o-takiage owed: crest:${rev} (otakiage-ledger-unwritten): resume: lares spirit otakiage scope=crest:${rev}`]);
  assert.deepEqual(run("otakiage-scope-empty"), []);
});
