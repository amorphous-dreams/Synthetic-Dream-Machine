import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GENERATED } from "./lane-pick.mjs";
import { DoorRefusal, dueHeads, headOf, inbox, isGenerated, landedSinceCrest, nextWave, parseArgs, readHeld, takeLock, tick } from "./wave.mjs";

const BASE = "b".repeat(40), WAVE = "a".repeat(40);
const GEN = GENERATED[0];
const P = "lar:///ha.ka.ba/kahua/memory/stream/";

/** A fake house door: an in-memory stream store answering msg landings and the inbox / prefix / title reads. */
function fakeHouse({ noInbox = false, refuse = false } = {}) {
  const entries = [];
  let seq = 0;
  const door = {
    msg(p) {
      if (refuse) throw new DoorRefusal("write-cap-missing");
      const title = `${P}${p.stream.replace("#", "-")}-${String(++seq).padStart(8, "0")}`;
      entries.push({ title, stream: p.stream, to: p.to ?? "", re: p.re ?? "", about: p.about ?? "", note: p.note });
      return { title };
    },
    get(p) {
      if (refuse) throw new DoorRefusal("read-refused");
      if (p.title) return { tiddler: { fields: entries.find((e) => e.title === p.title) } };
      const f = p.filter;
      let m;
      if ((m = /^\[lares\.inbox\[(.+)\]\]$/.exec(f))) {
        if (noInbox) throw new DoorRefusal("unknown-operator lares.inbox");
        const answered = new Set(entries.filter((e) => e.stream === `${m[1]}#1`).flatMap((e) => e.re.split(/\s+/)));
        return { titles: entries.filter((e) => e.to === m[1] && !answered.has(e.title)).map((e) => e.title) };
      }
      if ((m = /^\[prefix\[(.+)\]field:to\[(.+)\]\]$/.exec(f))) return { titles: entries.filter((e) => e.title.startsWith(m[1]) && e.to === m[2]).map((e) => e.title) };
      if ((m = /^\[prefix\[(.+)\]\]$/.exec(f))) return { titles: entries.filter((e) => e.title.startsWith(m[1])).map((e) => e.title) };
      throw new Error(`fake door: ${f}`);
    },
  };
  return { door, entries };
}

/** Fake spawn: `conflicts` maps a ref to its conflicted paths; `gate` answers the floor-gate call, `sweep` the whole sweep. */
function fakeSh({ conflicts = {}, gate = { status: 0, stdout: `FLOOR GATE LANDED ${WAVE.slice(0, 9)} on develop\n`, stderr: "" }, sweep } = {}) {
  const calls = [];
  let cur = "";
  const sh = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    const ok = (stdout = "") => ({ status: 0, stdout, stderr: "" });
    if (cmd !== "git") return args.some((a) => a.startsWith("whole=")) && sweep ? sweep : gate;
    const [verb, ...rest] = args;
    if (verb === "rev-parse") return ok(/^origin\//.test(rest[0]) ? `${BASE}\n` : `${WAVE}\n`);
    if (verb === "merge" && args[1] !== "--abort") { cur = args[args.length - 1]; return conflicts[cur] ? { status: 1, stdout: "", stderr: "CONFLICT" } : ok(); }
    if (verb === "diff") return ok((conflicts[cur] ?? []).join("\n"));
    return ok();
  };
  return { sh, calls };
}

const lock = () => join(mkdtempSync(join(tmpdir(), "wv-")), "wave.lock");
const enqueue = (house, pet, branch, sha, to = "develop") => house.door.msg({ stream: pet, to, about: `${branch}@${sha}`, note: `wave: ${branch}` });
const ctxOf = (house, f, over = {}) => ({ root: "/r", door: house.door, sh: f.sh, say: () => {}, lock: lock(), ...over });
const sha = (c) => c.repeat(40);

test("parse: onto defaults to develop and names the stream; keys validate", () => {
  assert.deepEqual(parseArgs([]), { onto: "develop", cadence: 0, crest: 5, root: "", stream: "develop#1", recipe: "default" });
  assert.equal(parseArgs(["onto=main", "cadence=30", "crest=3"]).stream, "main#1");
  assert.throws(() => parseArgs(["--x"]), /unknown argument/);
  assert.throws(() => parseArgs(["crest=0"]), /crest/);
  assert.throws(() => parseArgs(["wave=/q"]), /unknown key/);
});

test("enqueue -> fold -> land entry: the head's entry is answered and the owner's stream is addressed", () => {
  const house = fakeHouse();
  const hA = enqueue(house, "lu#1", "spirit/a", sha("1")).title;
  enqueue(house, "ka#2", "spirit/b", sha("2"));
  const f = fakeSh();
  const t = tick(ctxOf(house, f, { crest: 99 }));
  assert.match(t.wave.line, /^wave 1: folded 2 · bounced none · LANDED aaaaaaaaa$/);
  assert.ok(f.calls.includes(`git checkout -q -B wave/1 ${BASE}`));
  assert.ok(f.calls.some((c) => /floor-gate\.mjs a{40} land=true$/.test(c)));
  const land = house.entries.filter((e) => e.stream === "develop#1" && e.note.startsWith("LANDED"));
  assert.deepEqual(land.map((e) => e.to), ["lu#1", "ka#2"]);
  assert.equal(land[0].re, hA);
  assert.match(land[0].note, /^LANDED aaaaaaaaa wave 1: spirit\/a$/);
  assert.deepEqual(house.door.get({ filter: "[lares.inbox[develop]]" }).titles, []);
  assert.equal(tick(ctxOf(house, f)).ran, false);
});

test("a generated-only conflict takes develop's side; any other conflict bounces to the owner and the wave goes on", () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/gen", sha("1"));
  const bad = enqueue(house, "ka#2", "spirit/bad", sha("2")).title;
  enqueue(house, "mo#3", "spirit/ok", sha("3"));
  const f = fakeSh({ conflicts: { [sha("1")]: [GEN], [sha("2")]: [GEN, "packages/x.ts"] } });
  const said = [];
  const t = tick(ctxOf(house, f, { say: (l) => said.push(l), crest: 99 }));
  assert.deepEqual(t.wave.folded, ["spirit/gen", "spirit/ok"]);
  assert.ok(f.calls.includes(`git checkout --ours -- ${GEN}`));
  assert.ok(f.calls.includes("git merge --abort"));
  const b = house.entries.find((e) => e.note.startsWith("bounced"));
  assert.equal(b.to, "ka#2");
  assert.equal(b.re, bad);
  assert.match(b.note, /packages\/x\.ts/);
  assert.ok(said.some((l) => l.startsWith("bounced: spirit/bad")));
  assert.ok(isGenerated(GEN) && !isGenerated("packages/x.ts"));
});

test("a held wave answers no head, addresses each folded owner, and spins no more until the head's sha moves", () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/a", sha("1"));
  enqueue(house, "ka#2", "spirit/b", sha("2"));
  const gate = { status: 1, stdout: "  AssertionError: x != y\nBENCH GATE REFUSES: x\nFLOOR GATE HOLDS: not landed, the gate refused (touched-lares-cli, witnesses-fast)\n", stderr: "" };
  const f = fakeSh({ gate });
  const t = tick(ctxOf(house, f));
  assert.match(t.wave.line, /HELD touched-lares-cli, witnesses-fast: AssertionError: x != y$/);
  const held = house.entries.filter((e) => e.note.startsWith("held"));
  assert.deepEqual(held.map((e) => e.to), ["lu#1", "ka#2"]);
  assert.ok(held.every((e) => e.re === ""));
  assert.equal(house.door.get({ filter: "[lares.inbox[develop]]" }).titles.length, 2);
  assert.equal(tick(ctxOf(house, f)).ran, false);
  enqueue(house, "lu#1", "spirit/a", sha("9"));
  const t2 = tick(ctxOf(house, f));
  assert.ok(t2.ran);
  assert.deepEqual(t2.wave.folded, ["spirit/a"]);
});

test("the crest lands as one entry when a landing empties the inbox; a red is an entry, never a revert", () => {
  const house = fakeHouse();
  const f = fakeSh({ sweep: { status: 1, stdout: "not ok 3 - boom\nFLOOR GATE HOLDS: x (whole-lararium-node)\n", stderr: "" } });
  enqueue(house, "lu#1", "spirit/a", sha("1"));
  const t = tick(ctxOf(house, f, { crest: 5 }));
  assert.ok(t.sweep);
  const last = house.entries.at(-1);
  assert.match(last.note, /^crest after wave 1 RED whole-lararium-node: not ok 3/);
  assert.equal(last.to, "");
  assert.ok(f.calls.some((c) => c.includes("origin/develop whole=lararium-node,lararium-mesh,lararium-tw5")));
  assert.ok(f.calls.every((c) => !/reset|revert/.test(c)));
});

test("the crest waits for k landed waves while a held head keeps the inbox non-empty", () => {
  const house = fakeHouse();
  const green = { status: 0, stdout: "", stderr: "" };
  enqueue(house, "ka#2", "spirit/held", sha("5"));
  tick(ctxOf(house, fakeSh({ gate: { status: 1, stdout: "FLOOR GATE HOLDS: x (build)\n", stderr: "" } })));
  const ctx = ctxOf(house, fakeSh({ sweep: green }), { crest: 2 });
  enqueue(house, "lu#1", "spirit/a", sha("1"));
  assert.equal(tick(ctx).sweep, null);
  enqueue(house, "lu#1", "spirit/b", sha("2"));
  assert.ok(tick(ctx).sweep);
  assert.match(house.entries.at(-1).note, /^crest after wave 3 GREEN/);
});

test("the fallback reads field:to and drops answered entries where lares.inbox is not served", () => {
  const house = fakeHouse({ noInbox: true });
  const a = enqueue(house, "lu#1", "spirit/a", sha("1")).title;
  enqueue(house, "ka#2", "spirit/b", sha("2"));
  const got = inbox(house.door, [{ stream: "develop#1", re: [a] }], "develop");
  assert.deepEqual(got.map((e) => e.about), [`spirit/b@${sha("2")}`]);
});

test("a door refusal stops the tick and names the refusal", () => {
  const house = fakeHouse({ refuse: true });
  const said = [];
  const t = tick(ctxOf(house, fakeSh(), { say: (l) => said.push(l) }));
  assert.equal(t.ran, false);
  assert.match(said[0], /house door refused; this tick stops: read-refused/);
});

test("onto=main addresses main and answers from main#1", () => {
  const house = fakeHouse();
  enqueue(house, "lu#1", "spirit/a", sha("1"), "main");
  const t = tick(ctxOf(house, fakeSh(), { onto: "main" }));
  assert.ok(t.ran);
  assert.ok(house.entries.some((e) => e.stream === "main#1"));
});

test("helpers: headOf, nextWave, landedSinceCrest, dueHeads, readHeld, and the one-PID lock", () => {
  assert.deepEqual(headOf({ title: "t", stream: "s#1", about: "spirit/a@abc" }), { title: "t", stream: "s#1", about: "spirit/a@abc", branch: "spirit/a", sha: "abc", ref: "abc", name: "spirit/a" });
  const floor = [{ note: "LANDED x wave 1: a" }, { note: "crest after wave 1 GREEN" }, { note: "LANDED x wave 2: b" }, { note: "bounced wave 3 c: p" }];
  assert.equal(nextWave(floor), 4);
  assert.equal(landedSinceCrest(floor), 1);
  assert.deepEqual(dueHeads([{ title: "t", stream: "s", about: "a@1" }], [{ note: "held wave 1 build: x", about: "a@1" }]), []);
  assert.equal(readHeld("not ok 1 - foo\nFLOOR GATE HOLDS: not landed, the gate refused (build)\n").step, "build");
  const file = lock();
  const rel = takeLock(file, process.pid);
  assert.equal(takeLock(file, process.pid + 1), null);
  rel();
  writeFileSync(file, "2147483646\n");
  assert.ok(takeLock(file, process.pid));
});
