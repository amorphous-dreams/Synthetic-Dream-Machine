// bench-hand — the herm's bench hand answers one votum by one door run over a wave ref; every spawn rides a fake here.
import { test } from "node:test";
import assert from "node:assert/strict";

import { answer, doorLine, generatedOnly, parseVotum } from "./bench-hand.mjs";

/** A fake spawn door: records each call, answers by the first rule whose test matches. */
function fakeRun(rules = []) {
  const calls = [];
  const run = (cmd, args, opts) => {
    calls.push([cmd, ...args].join(" "));
    for (const [match, r] of rules) if (match(cmd, args, opts)) return { status: 0, stdout: "", stderr: "", ...r };
    return { status: 0, stdout: "", stderr: "" };
  };
  return { run, calls };
}
const isDoor = (cmd, args) => cmd === "node" && args[0] === "/t/door.mjs";
const isMerge = (sha) => (cmd, args) => cmd === "git" && args.includes("merge") && args.at(-1) === sha;
const opts = (run, extra = {}) => ({ run, cwd: "/repo", node: "node", door: "/t/door.mjs", say: () => {}, scratch: () => "/tmp/wave", remove: () => {}, landing: () => () => {}, ...extra });
const head = (branch, sha) => ({ branch, sha, owner: `${branch}#1`, entry: `e-${branch}` });

test("small: one landing at a time owns the wave; the lock rides around the whole landing and releases when it closes or throws", () => {
  const events = [];
  const landing = (holder) => { events.push(`take ${holder}`); return () => events.push("release"); };
  const f = fakeRun([[isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }]]);
  const real = f.run;
  const run = (cmd, args, o) => { events.push([cmd, ...args].slice(0, 3).join(" ")); return real(cmd, args, o); };
  answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaaaaaaaaaaaa")] }, opts(run, { landing }));
  assert.equal(events[0], "take wave/aaaaaaaaaaaa-1");
  assert.equal(events.at(-1), "release");
  assert.equal(events.filter((e) => e === "release").length, 1);
  // a refused wait answers a green-less note naming the holder, blames no head, and runs nothing
  const calls = [];
  const busy = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa")] }, opts((c, a) => { calls.push(c); return { status: 0, stdout: "", stderr: "" }; }, { landing: () => { throw new Error("a landing runs already: wave/zzz-1 (pid 9); cure"); } }));
  assert.deepEqual(busy, { green: false, red: [], note: "a landing runs already: wave/zzz-1 (pid 9); cure" });
  assert.deepEqual(calls, []);
  // a whole-tier sweep takes no landing lock
  const whole = [];
  answer({ branch: "develop", tier: "whole", heads: [] }, opts(f.run, { landing: () => { whole.push("take"); return () => {}; } }));
  assert.deepEqual(whole, []);
});

test("parseVotum: names the field at fault; a small tier needs a head", () => {
  assert.throws(() => parseVotum("{}"), /no target branch/);
  assert.throws(() => parseVotum({ branch: "develop", tier: "big" }), /tier/);
  assert.throws(() => parseVotum({ branch: "develop", tier: "small", heads: [] }), /names no head/);
  assert.throws(() => parseVotum({ branch: "develop", tier: "small", heads: [{ branch: "b" }] }), /no branch or sha/);
  assert.deepEqual(parseVotum({ repo: "r", branch: "develop", tier: "whole" }).heads, []);
});

test("doorLine: the last FLOOR GATE line, and a LANDED line's sha", () => {
  assert.deepEqual(doorLine("x\nFLOOR GATE HOLDS: no\nFLOOR GATE LANDED abc123 on develop (was 0)\n"), { line: "FLOOR GATE LANDED abc123 on develop (was 0)", sha: "abc123" });
  assert.deepEqual(doorLine("nothing"), { line: "" });
});

test("small: the heads merge onto one wave ref, the door runs once over it with land, and green names develop's new sha", () => {
  const f = fakeRun([[isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }]]);
  const a = answer({ repo: "r", branch: "develop", tier: "small", heads: [head("spirit/a", "aaaaaaaaaaaaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.deepEqual(a, { green: true, sha: "d00d", note: "FLOOR GATE LANDED d00d on develop (was beef)" });
  const doors = f.calls.filter((c) => c.startsWith("node /t/door.mjs"));
  assert.deepEqual(doors, ["node /t/door.mjs wave/aaaaaaaaaaaa-2 tier=small land=true holder=wave/aaaaaaaaaaaa-2"]);
  assert.ok(f.calls[0].startsWith("git fetch -q origin develop spirit/a spirit/b"));
  assert.ok(f.calls.includes("git worktree add --detach /tmp/wave origin/develop"));
  const merges = f.calls.filter((c) => / merge /.test(c) && !c.includes("--abort"));
  assert.equal(merges.length, 2);
  for (const m of merges) assert.match(m, /^git -c user\.name=bench-hand -c user\.email=bench-hand@lares\.invalid -c merge\.renames=false merge /, "content-addressed blobs never rename");
  assert.ok(f.calls.includes("git update-ref refs/heads/wave/aaaaaaaaaaaa-2 HEAD"));
  assert.ok(f.calls.includes("git worktree remove --force /tmp/wave"));
  assert.equal(f.calls.at(-1), "git update-ref -d refs/heads/wave/aaaaaaaaaaaa-2");
});

test("small: a conflicting head reads red by name and rides out; the rest land", () => {
  const f = fakeRun([[isMerge("bbbb"), { status: 1 }], [isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }]]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.equal(a.green, false);
  assert.deepEqual(a.red, ["spirit/b"]);
  assert.equal(a.sha, "d00d");
  assert.match(a.note, /spirit\/b@bbbb: conflicts with develop \+ spirit\/a/);
  assert.ok(f.calls.includes("git merge --abort"));
});

test("small: a red door answers every merged head red, and runs no second door", () => {
  const f = fakeRun([[isDoor, { status: 1, stdout: "FLOOR GATE HOLDS: not landed, the gate refused (touched-lararium-mesh)\n" }]]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.deepEqual(a, { green: false, red: ["spirit/a", "spirit/b"], note: "FLOOR GATE HOLDS: not landed, the gate refused (touched-lararium-mesh)" });
  assert.equal(f.calls.filter((c) => c.startsWith("node /t/door.mjs")).length, 1);
});

test("small: a sha the fetch never brought reads red with its cure; with no head merged, no door runs", () => {
  const f = fakeRun([[(cmd, args) => cmd === "git" && args[0] === "cat-file", { status: 1 }]]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa")] }, opts(f.run));
  assert.deepEqual(a.red, ["spirit/a"]);
  assert.match(a.note, /no such commit after the fetch \(cure: push the branch\)/);
  assert.equal(f.calls.filter((c) => c.startsWith("node ")).length, 0);
  assert.ok(f.calls.includes("git worktree remove --force /tmp/wave"));
});

test("whole: the crest's sweep runs the door once over origin/<target>, tier whole, no land", () => {
  const f = fakeRun([[isDoor, { stdout: "FLOOR GATE HOLDS: green at abc, not landed (land=true lands)\n" }]]);
  const a = answer({ branch: "develop", tier: "whole", heads: [] }, opts(f.run));
  assert.equal(a.green, true);
  assert.deepEqual(f.calls, ["git fetch -q origin develop", "node /t/door.mjs origin/develop tier=whole holder=crest/develop"]);
});

test("a votum over another target refuses by name with its cure, and spawns nothing", () => {
  const f = fakeRun();
  const a = answer({ branch: "main", tier: "small", heads: [head("spirit/a", "aaaa")] }, opts(f.run));
  assert.equal(a.green, false);
  assert.match(a.note, /develop alone.*cure: offer the votum over develop/);
  assert.deepEqual(f.calls, []);
});

test("small: a conflict only in build-written files takes the target's side and the head stays in the wave", () => {
  const f = fakeRun([
    [isMerge("bbbb"), { status: 1 }],
    [(cmd, args) => cmd === "git" && args[0] === "diff", { stdout: "genesis/unbaked.json\n" }],
    [isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }],
  ]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.equal(a.green, true);
  assert.ok(f.calls.includes("git checkout HEAD -- genesis"));
  assert.ok(f.calls.includes("git add -A genesis"));
  assert.ok(!f.calls.includes("git merge --abort"));
});

test("small: a genesis conflict takes develop's tree whole beside a conflicted plugin pack, and the merge concludes", () => {
  const f = fakeRun([
    [isMerge("bbbb"), { status: 1 }],
    [(cmd, args) => cmd === "git" && args[0] === "diff", { stdout: "genesis/cas/abc123\ngenesis/seed.json\npackages/lararium-tw5/affordance-pack.json\nbags/lararium/ha.ka.ba/lararium/mesh/x.mem\n" }],
    [isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }],
  ]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.equal(a.green, true);
  assert.ok(f.calls.includes("git checkout HEAD -- genesis"));
  assert.ok(f.calls.includes("git add -A genesis"));
  assert.ok(!f.calls.some((c) => c.includes("genesis/cas/abc123") && c.startsWith("git checkout")), "a genesis file rode the per-file resolution");
  assert.ok(f.calls.includes("git checkout --theirs -- packages/lararium-tw5/affordance-pack.json"), "a stage-3 blob takes theirs");
  assert.ok(!f.calls.includes("git merge --abort"));
});

test("small: a generated blob with no theirs stage takes ours, and one both sides deleted leaves", () => {
  const f = fakeRun([
    [isMerge("bbbb"), { status: 1 }],
    [(cmd, args) => cmd === "git" && args[0] === "diff", { stdout: "packages/lararium-tw5/affordance-pack.json\npackages/lararium-tw5/plugins/lares-lararium.json\n" }],
    [(cmd, args) => cmd === "git" && args.join(" ") === "cat-file -e :3:packages/lararium-tw5/affordance-pack.json", { status: 1 }],
    [(cmd, args) => cmd === "git" && args[0] === "cat-file" && args[2].includes("lares-lararium.json"), { status: 1 }],
    [isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }],
  ]);
  const a = answer({ branch: "develop", tier: "small", heads: [head("spirit/a", "aaaa"), head("spirit/b", "bbbb")] }, opts(f.run));
  assert.equal(a.green, true);
  assert.ok(f.calls.includes("git checkout --ours -- packages/lararium-tw5/affordance-pack.json"));
  assert.ok(f.calls.includes("git rm -q -- packages/lararium-tw5/plugins/lares-lararium.json"));
});

test("generatedOnly: every conflicted path build-written, and at least one", () => {
  assert.equal(generatedOnly("genesis/unbaked.json\n"), true);
  assert.equal(generatedOnly("genesis/unbaked.json\nsrc/x.ts\n"), false);
  assert.equal(generatedOnly(""), false);
  assert.equal(generatedOnly("genesis/cas/abc123\npackages/lararium-tw5/affordance-pack.json\n"), true);
});

// ── GateFirstInTheForge: a fresh verdict over an unchanged head and an unchanged develop lands without a second gate ──
const HEAD_SHA = "0123456789abcdef0123456789abcdef01234567";
const BASE = "be5c176dc0000000000000000000000000000000";
const REV = "fedcba9876543210fedcba9876543210fedcba98";
const TREE = "7".repeat(40);
const proved = (over = {}) => ({ kind: "lares-bench-verdict", v: 1, rev: REV, tree: TREE, code: 0, line: `BENCH GATE GREEN at ${HEAD_SHA.slice(0, 9)} over develop ${BASE.slice(0, 9)} · 9 steps · 300 s`, steps: [], secs: 300, ...over });
const isGit = (...words) => (cmd, args) => cmd === "git" && words.every((w) => args.includes(w));
const provedRules = (over = []) => [
  ...over,
  [isGit("rev-parse", "origin/develop"), { stdout: `${BASE}\n` }],
  [isGit("rev-parse", `${REV}^{tree}`), { stdout: `${TREE}\n` }],
  [isGit("ls-remote"), { stdout: `${REV}\trefs/heads/develop\n` }],
  [isDoor, { stdout: "FLOOR GATE LANDED d00d on develop (was beef)\n" }],
];
const provedHead = (extra = {}) => ({ ...head("spirit/gate-first", HEAD_SHA), verdict: REV, ...extra });
const said = () => { const lines = []; return { lines, say: (s) => lines.push(s) }; };

test("reuse: one head whose fresh verdict names it over today's develop lands that proof, and no door runs", () => {
  const f = fakeRun(provedRules());
  const s = said();
  const a = answer({ branch: "develop", tier: "small", heads: [provedHead()] }, opts(f.run, { readVerdict: (id) => (id === REV ? proved() : null), say: s.say }));
  assert.equal(a.green, true);
  assert.equal(a.sha, REV.slice(0, 9));
  assert.match(a.note, /reused/);
  assert.equal(f.calls.filter((c) => c.startsWith("node /t/door.mjs")).length, 0);
  assert.ok(f.calls.includes(`git push origin ${REV}:refs/heads/develop`));
  assert.equal(f.calls.filter((c) => c.includes("worktree add")).length, 0);
});

for (const [why, over, rules] of [
  ["develop moved since the gate", {}, [[isGit("rev-parse", "origin/develop"), { stdout: `${"9".repeat(40)}\n` }]]],
  ["the head moved since the gate", { line: `BENCH GATE GREEN at 999999999 over develop ${BASE.slice(0, 9)} · 9 steps · 300 s` }, []],
  ["the verdict reads red", { code: 1, line: "BENCH GATE REFUSES: build (exit 1) · 30 s" }, []],
  ["the proved tree differs from the verdict's", { tree: "8".repeat(40) }, []],
  ["the push refuses (develop moved under it)", {}, [[isGit("push"), { status: 1, stderr: "rejected" }]]],
]) {
  test(`reuse: ${why}, so the door gates the head again`, () => {
    const f = fakeRun(provedRules(rules));
    const s = said();
    const a = answer({ branch: "develop", tier: "small", heads: [provedHead()] }, opts(f.run, { readVerdict: () => proved(over), say: s.say }));
    assert.equal(f.calls.filter((c) => c.startsWith("node /t/door.mjs")).length, 1);
    assert.equal(a.green, true);
    assert.match(s.lines.join(""), /gates the head again/);
  });
}

test("reuse: a votum of several heads, or a head with no verdict, gates through the door as before", () => {
  for (const heads of [[provedHead(), head("spirit/b", "bbbb")], [head("spirit/a", "aaaa")]]) {
    const f = fakeRun(provedRules());
    let read = 0;
    answer({ branch: "develop", tier: "small", heads }, opts(f.run, { readVerdict: () => { read++; return proved(); } }));
    assert.equal(f.calls.filter((c) => c.startsWith("node /t/door.mjs")).length, 1);
    assert.equal(read, 0);
  }
});
