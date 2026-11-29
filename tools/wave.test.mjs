// wave — the thin host loop: preferences from config tiddlers, heads and controls from the repository inbox, verdicts as entries.
// The git nalu itself rides its own suite (packages/lararium-mesh/tests/git-nalu.test.ts); a recording fake stands in for it here.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DoorRefusal, PREF, addressOf, controlOf, doorsFor, inbox, makeLoop, parseArgs, readPrefs, repoPath, splitAddress, takeLock } from "./wave.mjs";

const ADDR = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";
const AS = "lares-alpha#00001";
const P = "lar:///ha.ka.ba/kahua/memory/stream/";

/** A fake house door: stream entries and config records in memory, answering msg, put and the inbox / prefix / title reads. */
function fakeHouse({ noInbox = false, refuse = false, prefs = {} } = {}) {
  const entries = [];
  const records = new Map(Object.entries(prefs).map(([k, v]) => [`${PREF}${k}`, v]));
  let seq = 0;
  const door = {
    msg(p) {
      if (refuse) throw new DoorRefusal("write-cap-missing");
      const title = `${P}${p.stream.replace("#", "-")}-${String(++seq).padStart(8, "0")}`;
      entries.push({ title, stream: p.stream, to: p.to ?? "", re: p.re ?? "", about: p.about ?? "", note: p.note });
      return { title };
    },
    put(p) { records.set(p.title, p.text); return { title: p.title }; },
    get(p) {
      if (refuse) throw new DoorRefusal("read-refused");
      if (p.title?.startsWith(PREF)) {
        if (!records.has(p.title)) throw new DoorRefusal("absent");
        return { tiddler: { fields: { title: p.title, text: records.get(p.title) } } };
      }
      if (p.title) return { tiddler: { fields: entries.find((e) => e.title === p.title) } };
      const f = p.filter;
      let m;
      if ((m = /^\[lares\.inbox\[(.+)\]\]$/.exec(f))) {
        if (noInbox) throw new DoorRefusal("unknown-operator lares.inbox");
        const answered = new Set(entries.flatMap((e) => e.re.split(/\s+/)));
        return { titles: entries.filter((e) => e.to === m[1] && !answered.has(e.title)).map((e) => e.title) };
      }
      if ((m = /^\[prefix\[(.+)\]field:to\[(.+)\]\]$/.exec(f))) return { titles: entries.filter((e) => e.title.startsWith(m[1]) && e.to === m[2]).map((e) => e.title) };
      if ((m = /^\[prefix\[(.+)\]\]$/.exec(f))) return { titles: entries.filter((e) => e.title.startsWith(m[1])).map((e) => e.title) };
      throw new Error(`fake door: ${f}`);
    },
  };
  return { door, entries, records };
}

/** A recording stand-in for the mesh's GitNalu: the loop's calls, in order. */
function fakeNaluClass(log) {
  return class {
    constructor(opts) { this.opts = opts; log.push(["new", opts.repo, opts.branch, opts.crestK, opts.gate.maxWaitMs]); }
    ingest(entries) { log.push(["ingest", entries.map((e) => e.about)]); }
    async control(word, o = {}) {
      log.push(["control", word, o.branch ?? ""]);
      if (word === "bounce" && o.branch === "spirit/none") throw new Error("bounce: no live head on spirit/none; name a branch the wave holds (cure: branch=<branch>)");
      return `${word} done`;
    }
    async tick() { log.push(["tick"]); return 0; }
    stats() { return { queued: 0, held: 0, bounced: 0, live: 0, landedWaves: 0 }; }
  };
}

const enqueue = (house, pet, branch, sha, to = ADDR) => house.door.msg({ stream: pet, to, about: `${branch}@${sha}`, note: `wave: ${branch}` });
const steer = (house, pet, word, branch = "") => house.door.msg({ stream: pet, to: ADDR, note: branch ? `control ${word} ${branch}` : `control ${word}`, ...(branch ? { about: branch } : {}) });
const loopOf = (house, log, over = {}) => makeLoop({ door: house.door, as: AS, root: "/r", GitNalu: fakeNaluClass(log), say: () => {}, now: () => 7, ...over });

test("parse: as defaults to lares-alpha#00001; keys validate", () => {
  assert.deepEqual(parseArgs([]), { as: AS, root: "", recipe: "default", once: false });
  assert.equal(parseArgs(["once=true", "as=skein#1"]).as, "skein#1");
  assert.throws(() => parseArgs(["onto=main"]), /unknown key onto=/);
});

test("preferences: each config record read, each defaulted where none stands", () => {
  assert.deepEqual(readPrefs(fakeHouse().door, ADDR), { tended: [ADDR], cadence: 60, crestK: 3, raiseWindow: "", hold: false });
  const other = "git.example.org/studio/game@main";
  const p = readPrefs(fakeHouse({ prefs: { tended: `${ADDR} [[${other}]]`, cadence: "5", "crest-k": "2", "raise-window": "02:00-05:00", hold: "yes" } }).door, ADDR);
  assert.deepEqual(p, { tended: [ADDR, other], cadence: 5, crestK: 2, raiseWindow: "02:00-05:00", hold: true });
  assert.equal(readPrefs(fakeHouse({ prefs: { cadence: "zero" } }).door, ADDR).cadence, 60);
});

test("a tick builds one nalu per tended address, holds its raise, hands it the heads, and ticks it", async () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/a", "1".repeat(40));
  const log = [];
  const t = await loopOf(house, log).tick(ADDR);
  assert.equal(t.ran, true);
  assert.deepEqual(log, [
    ["new", "github.com/amorphous-dreams/Synthetic-Dream-Machine", "develop", 3, 60000],
    ["control", "hold-raise", ""],
    ["ingest", [`spirit/a@${"1".repeat(40)}`]],
    ["control", "resume", ""],
    ["tick"],
  ]);
});

test("a control entry reaches the nalu and a verdict answers it (re=); hold also writes the hold preference", async () => {
  const house = fakeHouse();
  const hold = steer(house, "ka#2", "hold").title;
  const bounce = steer(house, "ka#2", "bounce", "spirit/none").title;
  const log = [];
  await loopOf(house, log).tick(ADDR);
  assert.equal(house.records.get(`${PREF}hold`), "yes");
  assert.deepEqual(log.at(-2), ["control", "hold", ""]); // the hold the tick ends on
  const answers = house.entries.filter((e) => e.stream === AS);
  assert.deepEqual(answers.map((e) => [e.re, e.to]), [[hold, "ka#2"], [bounce, "ka#2"]]);
  assert.match(answers[1].note, /^bounce: refused: bounce: no live head on spirit\/none/);
  assert.deepEqual(house.door.get({ filter: `[lares.inbox[${ADDR}]]` }).titles, []); // answered controls leave the inbox
});

test("the verdict door names every entry the head's branch carried, to its owner; a crest lands as a thought", () => {
  const house = fakeHouse();
  const doors = doorsFor({ door: house.door, as: AS, root: "/r", say: () => {} });
  doors.verdict({ kind: "landed", repo: "r", branch: "develop", head: { branch: "spirit/a", sha: "abc", owner: "lu#1", entry: "e2", entries: ["e1", "e2"] }, note: "landed" });
  doors.verdict({ kind: "crest-green", repo: "r", branch: "develop", note: "green" });
  assert.deepEqual(house.entries.map((e) => [e.note, e.to, e.re, e.about]), [["landed spirit/a: landed", "lu#1", "e1 e2", "spirit/a@abc"], ["crest-green develop: green", "", "", ""]]);
});

test("the raise door refuses until L5 wires the pūlama, so a green crest's raise stays held", async () => {
  await assert.rejects(doorsFor({ door: fakeHouse().door, as: AS, root: "/r" }).raise("r"), /rides L5/);
});

test("the fallback reads field:to and drops entries the runner's stream answered, where lares.inbox is not served", () => {
  const house = fakeHouse({ noInbox: true });
  const a = enqueue(house, "lu#1", "spirit/a", "1".repeat(40)).title;
  enqueue(house, "ka#2", "spirit/b", "2".repeat(40));
  house.door.msg({ stream: AS, re: a, note: "landed spirit/a" });
  assert.deepEqual(inbox(house.door, AS, ADDR).map((e) => e.about), [`spirit/b@${"2".repeat(40)}`]);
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

test("the one-PID lock: a live holder refuses a second taker; release frees it", () => {
  const file = join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
  const release = takeLock(file);
  assert.ok(release);
  assert.equal(takeLock(file, 1), null); // pid 1 stands alive
  release();
  assert.ok(takeLock(file, process.pid));
});
