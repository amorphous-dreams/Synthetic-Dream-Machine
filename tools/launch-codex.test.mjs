import { after, test } from "node:test";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, closeSync, copyFileSync, openSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseSpendTable, tokenTail } from "./launch-codex.mjs";
import { seatIdentity, appendSeatLaw, canaryBrief, leadLaw, canaryVerdict, ceilingFor, COMPACT_LIMIT, TOOL_OUTPUT_LIMIT, distFresh, findRollout, rolloutTokens, watchSeat, mainCheckout, preflight, prepareBench, readPool, realHome, realReaders, run, seatArgs, seatLaw, seatMarks, seatName } from "./launch-codex.mjs";
import { globalStampPath, packageStampPath, sourceDigest } from "./stamp-build.mjs";

const TOOL = fileURLToPath(new URL("./launch-codex.mjs", import.meta.url));
const SPEND = fileURLToPath(new URL("../bags/lares/ha.ka.ba/lares/docs/pono/seat-harness.mem", import.meta.url));
const CANON = fileURLToPath(new URL("../bags/lares/ha.ka.ba/lares/docs/pono/mixed-model-swarm.mem", import.meta.url));

// A recorded rollout line (the newest rollout's own rate_limits record, 2026-10-30), used 60% of a 7-day window.
const rate = (used) => `{"timestamp":"2026-10-30T18:16:34.877Z","type":"event_msg","payload":{"type":"token_count","info":{"total_token_usage":{"total_tokens":622660}},"rate_limits":{"limit_id":"codex","primary":{"used_percent":${used},"window_minutes":10080,"resets_at":1793791489},"secondary":null}}}`;
const CACHE = '{"models":[{"slug": "gpt-6.1-sol"},{"slug": "gpt-6.1-terra"},{"slug": "gpt-6-luna"},{"slug": "gpt-6-sol"}]}';

/** A scratch world: a fake real home, a seat dir with a brief under it, a worktree, a main checkout. */
let CURRENT = null;
function world(over = {}) {
  const home = mkdtempSync(join(tmpdir(), "launch-codex-"));
  const repo = join(home, "repo"), wt = join(home, ".lares-scratch", "lane", "wt"), seatDir = join(home, ".lares-scratch", "lane", "seats", "s1");
  for (const d of [repo, wt, seatDir]) mkdirSync(d, { recursive: true });
  for (const root of [repo, wt]) {
    const seed = join(root, "bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem");
    mkdirSync(dirname(seed), { recursive: true });
    copyFileSync(new URL("../bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem", import.meta.url), seed);
  }
  writeFileSync(join(seatDir, "brief.md"), "# brief\nDo the thing.\n");
  const calls = { pool: 0 };
  const readers = {
    realHome: home, repo,
    modelsCache: () => CACHE,
    rolloutLines: () => { calls.pool++; return [rate(40)]; },
    distFresh: () => true,
    modulesPresent: () => true,
    sharedInodes: () => null,
    canon: () => readFileSync(CANON, "utf8"),
    spendCarrier: () => readFileSync(SPEND, "utf8"),
    ...over,
  };
  CURRENT = { seatDir };
  return { home, repo, wt, seatDir, readers, calls };
}
/** The supervisor spawn, and the codex invocation it carries after `--` with the prompt file's text last. */
const sup = (spawned) => spawned.find((x) => x.args?.includes?.("--supervise"));
const codexOf = (spawned) => { const s = sup(spawned); if (!s) return undefined; return { cmd: "codex", args: [...s.args.slice(s.args.indexOf("--") + 1), readFileSync(join(CURRENT.seatDir, "prompt.txt"), "utf8")], opts: s.opts }; };
const unwrap = (spawned) => spawned.map((x) => (x.args?.includes?.("--supervise") ? codexOf([x]) : x));
const ask = (w, o = {}) => ({ mode: "build", model: "gpt-6.1-terra", effort: "high", seatDir: w.seatDir, worktree: w.wt, ...o });
test("seat launch carries its checkout seed exactly in Codex instructions", () => {
  const w = world(), spawned = [];
  const seedPath = join(w.wt, "bags/lares/ha.ka.ba/lares/api/noosphere-boot.mem");
  mkdirSync(dirname(seedPath), { recursive: true });
  const seed = "checkout seed\n";
  writeFileSync(seedPath, seed);
  assert.equal(run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt], { readers: w.readers, spawn: (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 42 }; }, log() {} }), 0);
  const arg = codexOf(spawned).args.find((v) => v.startsWith("instructions="));
  assert.equal(createHash("sha256").update(JSON.parse(arg.slice("instructions=".length))).digest("hex"), createHash("sha256").update(seed).digest("hex"));
  const prompt = codexOf(spawned).args.at(-1);
  assert.match(prompt, /from=`lar:\/\/\/ha\.ka\.ba\/kahua\/memory\/state\/course` to=`lar:\/\/\/ha\.ka\.ba\/kahua\/memory\/work\/lane`/);
  assert.match(prompt, /lares spirit om lane\nlares get=lar:\/\/\/ha\.ka\.ba\/kahua\/memory\/state\/operator-environment/);
});

test("seat launch carries an explicit mandate and work in its pointers", () => {
  const w = world(), spawned = [], mandate = `lar:///test.mandate.holds/one@${"a".repeat(64)}`, work = "lar:///ha.ka.ba/kahua/memory/work/example";
  const door = () => ({ ok: true, data: { tiddler: { fields: { brief: "Do the work." } } } });
  assert.equal(run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt, "--seat", "example#2", "--work", work, "--mandate", mandate], { readers: w.readers, door, spawn: (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 42 }; }, log() {} }), 0);
  const prompt = codexOf(spawned).args.at(-1);
  assert.ok(prompt.includes(`from=\`${mandate}\` to=\`${work}\``));
  assert.ok(prompt.includes(`lares spirit om example mandate=${mandate}\nlares get=lar:///ha.ka.ba/kahua/memory/state/operator-environment`));
});
const refuses = (w, o, re, readers) => assert.throws(() => preflight(ask(w, o), readers ?? w.readers), re);
/** The preflight passes AND one of its WARNING lines matches `re`: a floor or used line warns, never walls. */
const warns = (w, o, re, readers) => { const got = preflight(ask(w, o), readers ?? w.readers); assert.ok(got.warnings.some((l) => re.test(l)), `no warning matches ${re}: ${JSON.stringify(got.warnings)}`); return got; };
/** A rate_limits record carrying both fields as given (each window an object, or absent). */
const rateRecord = (rate_limits) => JSON.stringify({ type: "event_msg", payload: { type: "token_count", rate_limits: { limit_id: "codex", ...rate_limits } } });
const both = (fiveHour, weekly) => rateRecord({ primary: { used_percent: fiveHour, window_minutes: 300, resets_at: 1800000300 }, secondary: { used_percent: weekly, window_minutes: 10080, resets_at: 1800604800 } });

test("every mode carries approval never; no mode carries --ephemeral", () => {
  for (const mode of ["build", "read", "research"]) {
    const a = seatArgs({ mode, model: "m", effort: "high", seatDir: "/s", worktree: "/w" });
    assert.ok(a.includes('approval_policy="never"'), `${mode} lacks approval never`);
    assert.ok(!a.includes("--ephemeral"), `${mode} carries --ephemeral`);
    assert.ok(a.includes("model_reasoning_effort=high"));
  }
});

test("NO WALL (operator ruling 2026-11-29): every mode runs danger-full-access, with no sandbox_workspace_write key, no network flag and no --add-dir", () => {
  for (const mode of ["build", "lead", "read", "research"]) {
    const a = seatArgs({ mode, model: "m", effort: "high", seatDir: "/s", worktree: "/w" });
    assert.equal(a[a.indexOf("-s") + 1], "danger-full-access", `${mode} runs walled`);
    assert.ok(!a.some((x) => x.startsWith("sandbox_workspace_write.")), `${mode} carries a sandbox key`);
    assert.ok(!a.includes("--add-dir"), `${mode} carries --add-dir`);
    assert.ok(!a.includes("read-only") && !a.includes("workspace-write"), `${mode} names a sandbox mode`);
  }
  assert.match(seatArgs({ mode: "build", model: "m", effort: "high", seatDir: "/s", worktree: "/w" }).join(" "), /-C \/w$/);
});

test("THE SEAT CARD RIDES: a seat whose worktree holds .lares/seat carries LARES_SEAT_CARD in every shell; CONTROL: a worktree with no card carries none", () => {
  const bench = mkdtempSync(join(tmpdir(), "codex-card-"));
  mkdirSync(join(bench, ".lares")); writeFileSync(join(bench, ".lares", "seat"), "pet: x\n");
  const a = seatArgs({ mode: "build", model: "m", effort: "low", seatDir: "/s", worktree: bench, seat: "x:writer" });
  const i = a.indexOf(`shell_environment_policy.set.LARES_SEAT_CARD=${JSON.stringify(join(bench, ".lares", "seat"))}`);
  assert.ok(i > 0 && a[i - 1] === "-c");
  assert.ok(!seatArgs({ mode: "build", model: "m", effort: "low", seatDir: "/s", worktree: "/w", seat: "x:writer" }).some((x) => x.includes("LARES_SEAT_CARD")));
});

test("RED: a reader seat whose worktree holds its stream card (.lares/seat.reader) names that card; a writer, or a reader with none, names the seat card", () => {
  const bench = mkdtempSync(join(tmpdir(), "codex-stream-"));
  mkdirSync(join(bench, ".lares")); writeFileSync(join(bench, ".lares", "seat"), "pet: x\n");
  assert.equal(seatMarks("x:reader", "m", "x#1", bench).LARES_SEAT_CARD, join(bench, ".lares", "seat"));
  writeFileSync(join(bench, ".lares", "seat.reader"), "pet: x\n");
  assert.equal(seatMarks("x:reader", "m", "x#1", bench).LARES_SEAT_CARD, join(bench, ".lares", "seat.reader"));
  assert.equal(seatMarks("x:writer", "m", "x#1", bench).LARES_SEAT_CARD, join(bench, ".lares", "seat"));
  assert.ok(!Object.keys(seatMarks("x:reader", "m", "x#1", bench)).includes("LARES_SEAT_GESTURE"));
});

test("THE MARK: a named seat rides shell_environment_policy.set (LARES_SEAT, LARES_SEAT_MODEL, LARES_SUMMONED) in every mode; CONTROL: an unnamed seat carries none", () => {
  for (const mode of ["build", "lead", "read", "research"]) {
    const a = seatArgs({ mode, model: "gpt-6-luna", effort: "low", seatDir: "/s", worktree: "/w", seat: "codex-unwalled:writer" });
    for (const set of ['shell_environment_policy.set.LARES_SEAT="codex-unwalled:writer"', 'shell_environment_policy.set.LARES_SEAT_MODEL="gpt-6-luna"', 'shell_environment_policy.set.LARES_SUMMONED="codex-unwalled#1"']) {
      const i = a.indexOf(set);
      assert.ok(i > 0 && a[i - 1] === "-c", `${mode} lacks ${set}`);
    }
    assert.ok(!seatArgs({ mode, model: "m", effort: "low", seatDir: "/s", worktree: "/w" }).some((x) => x.includes("LARES_SEAT")));
  }
  assert.deepEqual(seatMarks("a:writer", "m"), { LARES_SEAT: "a:writer", LARES_SEAT_MODEL: "m", LARES_SUMMONED: "a#1" });
  assert.deepEqual(seatMarks("a:writer", "m", "a#4"), { LARES_SEAT: "a:writer", LARES_SEAT_MODEL: "m", LARES_SUMMONED: "a#4" });
});

test("THE MARK: --seat names the session form or its alias:gesture; the old pet#n maps to pet:writer with n riding as the stream trace; the dotted agent trace burns", () => {
  assert.equal(seatName("codex-unwalled:reader", "x"), "codex-unwalled:reader");
  assert.deepEqual(seatIdentity("lar://ferry:surveyor@bench14/river.crossing.holds", "x"), { seat: "ferry:surveyor", stream: "ferry#1", address: "lar://ferry:surveyor@bench14/river.crossing.holds" });
  assert.equal(seatName("lar://ferry@bench14/river.crossing.holds", "x"), "ferry:writer");
  assert.deepEqual(seatIdentity("codex-unwalled#2", "x"), { seat: "codex-unwalled:writer", stream: "codex-unwalled#2", address: null });
  assert.equal(seatName(undefined, "Codex_Unwalled"), "codex-unwalled:writer");
  assert.equal(seatName(undefined, ""), "codex-seat:writer");
  for (const bad of ["Codex#1", "codex", "codex#", "-x#1", "a b#1", "ferry#1.2", "ferry:tinker", "lar://ferry@b/two.terms", "lar://ferry:tinker@b/a.b.c"]) assert.throws(() => seatName(bad, "x"), /--seat/);
});

test("lead argv exact", () => {
  assert.deepEqual(seatArgs({ mode: "lead", model: "m", effort: "high", seatDir: "/lane/s", worktree: "/w", laneRoot: "/lane" }), ["exec", "-m", "m", "-c", "model_reasoning_effort=high", "-c", 'approval_policy="never"', "--skip-git-repo-check", "-o", "/lane/s/final.txt", "-c", `model_auto_compact_token_limit=${COMPACT_LIMIT}`, "-c", `tool_output_token_limit=${TOOL_OUTPUT_LIMIT}`, "-s", "danger-full-access", "-C", "/w"]);
});

test("P0-1 a lead names no git dir: edits go through the broker by its law; CONTROL a git dir passed in is ignored", () => {
  const a = seatArgs({ mode: "lead", model: "m", effort: "high", seatDir: "/lane/s", worktree: "/w", laneRoot: "/lane", gitDir: "/the/git/dir" });
  assert.ok(!a.includes("/the/git/dir"), "no git dir rides the argv");
  const law = leadLaw();
  assert.match(law, /broker/); assert.match(law, /req-<id>\.json/);
  assert.doesNotMatch(law, /git commit -F/, "the law no longer tells a lead to commit itself");
  assert.doesNotMatch(law, /Launch seats ONLY through tools\/launch-codex/);  assert.match(law, /COMMIT TRAILERS/, "the law points the lead at the trailers its brief carries");
  assert.doesNotMatch(law, /attribution reminder/, "a Codex lead never sees a Claude attribution reminder");
});

test("lead argv needs worktree", () => {
  assert.throws(() => seatArgs({ mode: "lead", model: "m", effort: "high", seatDir: "/s" }), /needs its worktree/);
});

test("read: -C seat, no add-dir, no search", () => {
  const a = seatArgs({ mode: "read", model: "m", effort: "high", seatDir: "/s", worktree: "/w" });
  assert.match(a.join(" "), /-s danger-full-access -C \/s$/);
  assert.ok(!a.includes("--add-dir") && !a.includes("--search"));
});

test("only research searches, and --search rides ahead of exec; research works from its seat dir", () => {
  const r = seatArgs({ mode: "research", model: "m", effort: "high", seatDir: "/s" });
  assert.equal(r[0], "--search");
  assert.equal(r[1], "exec");
  assert.match(r.join(" "), /-C \/s$/);
  for (const mode of ["build", "read"]) assert.ok(!seatArgs({ mode, model: "m", effort: "high", seatDir: "/s", worktree: "/w" }).includes("--search"));
  assert.equal(seatArgs({ mode: "read", model: "m", effort: "high", seatDir: "/s" })[0], "exec");
});

test("the seat's final.txt rides -o, and an unknown mode refuses", () => {
  const a = seatArgs({ mode: "read", model: "m", effort: "high", seatDir: "/s" });
  assert.match(a.join(" "), /-o \/s\/final\.txt/);
  assert.throws(() => seatArgs({ mode: "write", model: "m", effort: "high", seatDir: "/s" }), /mode must be/);
});

test("CONTROL: a fresh build seat over a fresh stamp passes preflight, and names its pool", () => {
  const w = world();
  const got = preflight(ask(w), w.readers);
  assert.match(got.pool, /ABOVE FLOOR/);
  assert.match(got.pool, /60.0% left/);
});

test("refuses the main checkout as a build worktree; a reader and a researcher need none", () => {
  const w = world();
  refuses(w, { worktree: w.repo }, /main checkout/);
  refuses(w, { worktree: undefined }, /needs its worktree/);
  assert.ok(preflight(ask(w, { mode: "read", worktree: w.repo }), w.readers));
});

test("lead preflight main checkout", () => {
  const w = world();
  refuses(w, { mode: "lead", worktree: w.repo }, /main checkout/);
  refuses(w, { mode: "lead", worktree: undefined }, /needs its worktree/);
});

test("lead preflight scratch boundary", () => {
  const w = world();
  const outside = join(w.home, "outside"); mkdirSync(outside);
  const link = join(w.home, ".lares-scratch", "lane", "escape"); symlinkSync(outside, link);
  refuses(w, { mode: "lead", worktree: outside }, /worktree.*scratch/);
  refuses(w, { mode: "lead", worktree: link }, /worktree.*scratch/);
});

test("refuses a seat dir outside <scratch>/<lane>/, an absent brief, a model absent from the cache, gpt-6-sol", () => {
  const w = world();
  const outside = mkdtempSync(join(tmpdir(), "outside-")); writeFileSync(join(outside, "brief.md"), "x");
  refuses(w, { seatDir: outside }, /seat dir must sit under/);
  refuses(w, { seatDir: join(w.home, ".lares-scratch", "lane") }, /seat dir must sit under/);
  const empty = join(w.home, ".lares-scratch", "lane", "nobrief"); mkdirSync(empty);
  refuses(w, { seatDir: empty }, /no .*brief\.md/);
  refuses(w, { model: "gpt-6-nope" }, /not in Codex's models cache/);
  refuses(w, { model: "gpt-6-sol" }, /gpt-6\.1-sol/); // present in the cache, still refused
  refuses(w, {}, /models cache/, { ...w.readers, modelsCache: () => null });
});

test("the pool: a pure read of the recorded line; at the floor warns and still passes; CONTROL just above carries no warning", () => {
  const [p] = readPool([rate(60)]).windows;
  assert.equal(p.used, 60); assert.equal(p.span, "7d"); assert.equal(p.reset, 1793791489);
  assert.equal(p.crossed, null);
  assert.equal(readPool([rate(90)]).windows[0].crossed, "floor", "exactly 10% left reads AT the floor");
  assert.equal(readPool([rate(89.9)]).windows[0].crossed, null);
  assert.equal(readPool(["not json", "{}"]), null);
  assert.equal(readPool([]), null);
  assert.equal(readPool(null), null);
  const w = world();
  warns(w, {}, /WARNING: Codex 7d window at or below its 10% floor/, { ...w.readers, rolloutLines: () => [rate(90)] });
  warns(w, {}, /WARNING: Codex 7d window at or below its 10% floor \(3\.0% left/, { ...w.readers, rolloutLines: () => [rate(97)] });
  assert.deepEqual(preflight(ask(w, { mode: "read" }), { ...w.readers, rolloutLines: () => [rate(89.9)] }).warnings, []);
});

test("lead preflight floor warns", () => {
  const w = world();
  const at = { ...w.readers, rolloutLines: () => [rate(90)] };
  const fifteen = { ...w.readers, rolloutLines: () => [rate(95)] };
  warns(w, { mode: "lead" }, /7d window at or below its 10% floor.*lead seat launches anyway/, at);
  warns(w, { mode: "lead" }, /7d window at or below its 10% floor/, fifteen);
  assert.deepEqual(preflight(ask(w, { mode: "read" }), fifteen).warnings, []);
});

test("RED: the pool reads BOTH windows by window_minutes, each with its reset, and the warning names the window that crossed", () => {
  const p = readPool([both(2, 95)]);
  assert.deepEqual(p.windows.map(({ span, used }) => [span, used]), [["5h", 2], ["7d", 95]]);
  assert.match(p.summary, /5h 2\.0% used, resets 2027-01-15T\d\d:\d\dZ; 98\.0% left.*ABOVE FLOOR \| 7d 95\.0% used, resets 2027-01-22T\d\d:\d\dZ; 5\.0% left.*AT OR BELOW FLOOR \(WARNING\)/);
  assert.doesNotMatch(p.summary, /0-day/);
  const w = world();
  const weekly = warns(w, {}, /Codex 7d window at or below its 10% floor \(5\.0% left/, { ...w.readers, rolloutLines: () => [both(2, 95)] });
  assert.equal(weekly.warnings.length, 1, "the fresh 5h window raises no warning");
  const hourly = warns(w, {}, /Codex 5h window at or below its 10% floor/, { ...w.readers, rolloutLines: () => [both(95, 2)] });
  assert.equal(hourly.warnings.length, 1);
  assert.deepEqual(preflight(ask(w), { ...w.readers, rolloutLines: () => [both(2, 3)] }).warnings, [], "CONTROL: two fresh windows warn nothing");
});

test("RED: an absent window reads absent, never zero; labels follow window_minutes when the fields swap", () => {
  const one = readPool([rate(40)]);
  assert.equal(one.windows.length, 1);
  assert.match(one.summary, /7d 40\.0% used.*\| 5h absent$/);
  const swapped = readPool([rateRecord({ primary: { used_percent: 70, window_minutes: 10080, resets_at: 1800604800 }, secondary: { used_percent: 20, window_minutes: 300, resets_at: 1800000300 } })]);
  assert.deepEqual(swapped.windows.map(({ span }) => span), ["7d", "5h"]);
  assert.doesNotMatch(swapped.summary, /absent/);
});

test("RED: a reported reached limit or spend control refuses by its own name; an exhausted window refuses by its span", () => {
  const w = world();
  const reached = rateRecord({ primary: { used_percent: 2, window_minutes: 300, resets_at: 1800000300 }, rate_limit_reached_type: "workspace_member_credits_depleted" });
  refuses(w, {}, /rate_limit_reached_type=workspace_member_credits_depleted/, { ...w.readers, rolloutLines: () => [reached] });
  const spend = rateRecord({ primary: { used_percent: 2, window_minutes: 300, resets_at: 1800000300 }, spend_control_reached: true });
  refuses(w, {}, /spend_control_reached=true/, { ...w.readers, rolloutLines: () => [spend] });
  refuses(w, { mode: "read" }, /Codex 7d window exhausted/, { ...w.readers, rolloutLines: () => [both(10, 100)] });
  const calm = rateRecord({ primary: { used_percent: 2, window_minutes: 300, resets_at: 1800000300 }, spend_control_reached: false });
  assert.ok(preflight(ask(w), { ...w.readers, rolloutLines: () => [calm] }), "CONTROL: spend_control_reached false refuses nothing");
});

test("RED: a newest record that reads a refusal triggers one probe and a re-read before the launcher refuses; no probe stub means the refusal stands", () => {
  const w = world();
  const denied = JSON.stringify({ type: "event_msg", payload: { type: "error", code: "usage_limit_exceeded", message: "workspace_owner_credits_deplete" } });
  let lines = [both(2, 3), denied], probed = [];
  const readers = { ...w.readers, rolloutLines: () => lines, refreshProbe: (model) => { probed.push(model); lines = [both(2, 3)]; } };
  assert.ok(preflight(ask(w), readers), "the probe wrote a fresh record: the launcher stands");
  assert.deepEqual(probed, ["gpt-6.1-terra"], "one probe, for the asked model");
  lines = [both(2, 3), denied]; probed = [];
  refuses(w, {}, /workspace_owner_credits_deplete/, { ...readers, refreshProbe: (model) => { probed.push(model); } });
  assert.equal(probed.length, 1, "CONTROL: a probe that leaves the refusal standing refuses after exactly one probe");
  let calm = 0;
  preflight(ask(w), { ...w.readers, rolloutLines: () => [both(2, 3)], refreshProbe: () => { calm++; } });
  assert.equal(calm, 0, "CONTROL: a calm record never probes");
});

test("server usage refusals read as their own limiter after a fresh plan window", () => {
  const w = world();
  const denied = JSON.stringify({ type: "event_msg", payload: { type: "error", code: "usage_limit_exceeded", message: "workspace_owner_credits_deplete" } });
  const lines = [both(2, 3), denied];
  const p = readPool(lines);
  assert.match(p.signal, /usage_limit_exceeded.*workspace_owner_credits_deplete/);
  assert.doesNotMatch(p.summary, /ABOVE FLOOR/);
  refuses(w, {}, /workspace_owner_credits_deplete/, { ...w.readers, rolloutLines: () => lines });
  assert.equal(readPool([denied, both(2, 3)]).signal, null, "a later reading clears the earlier refusal");
  assert.equal(readPool([both(2, 3), JSON.stringify({ type: "message", text: "usage_limit_exceeded" })]).signal, null, "ordinary text never becomes a refusal");
});

test("a one-word server probe can precede a batch and fails closed on refusal", () => {
  const w = world(), calls = [], out = [], errors = [];
  const args = ["--probe", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir];
  const probe = (cmd, argv, opts) => { calls.push({ cmd, argv, opts }); return "OK\n"; };
  assert.equal(run(args, { readers: w.readers, probe, log: (s) => out.push(s), err: (s) => errors.push(s) }), 0);
  assert.equal(calls[0].cmd, "codex");
  assert.match(calls[0].argv.at(-1), /one word/i);
  assert.ok(!calls[0].argv.includes("--ephemeral"));
  assert.equal(calls[0].opts.stdio[0], "ignore");
  assert.equal(run(args, { readers: w.readers, probe: () => { throw Error("usage_limit_exceeded: workspace_owner_credits_deplete"); }, log() {}, err: (s) => errors.push(s) }), 2);
  assert.match(errors.at(-1), /workspace_owner_credits_deplete/);
  assert.equal(run(args, { readers: w.readers, probe: () => "", log() {}, err() {} }), 2);
});

test("RED: a window past its floor prints a loud WARNING line and the seat STILL launches", () => {
  const w = world({ rolloutLines: () => [both(2, 95)] });
  const spawned = [], errs = [];
  assert.equal(run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt], { readers: w.readers, spawn: (c, a) => { spawned.push(a); return { pid: 4242 }; }, log() {}, err: (l) => errs.push(l) }), 0);
  assert.equal(spawned.length, 1, "the supervisor spawned");
  assert.ok(errs.some((l) => /^!!!!! WARNING: Codex 7d window at or below its 10% floor/.test(l)), JSON.stringify(errs));
  assert.ok(!errs.some((l) => /SEAT-REFUSED/.test(l)));
});

test("RED: a prompt too large to ride argv refuses by size, limit and cure before any spawn; CONTROL a large prompt under the limit launches", () => {
  const w = world();
  writeFileSync(join(w.seatDir, "brief.md"), `# brief\n${"x".repeat(175 * 1024)}\n`);
  const spawned = [], errs = [];
  const go = () => run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt], { readers: w.readers, spawn: (c, a) => { spawned.push(a); return { pid: 4242 }; }, log() {}, err: (l) => errs.push(l) });
  assert.equal(go(), 2);
  assert.equal(spawned.length, 0, "nothing spawned");
  assert.match(errs.join("\n"), /SEAT-REFUSED: the seat prompt measures 1\d{5} bytes .*past the 120 KiB launch limit.*E2BIG.*move the bulky inputs out of brief\.md into files in the worktree.*name their paths/s);
  writeFileSync(join(w.seatDir, "brief.md"), `# brief\n${"x".repeat(100 * 1024)}\n`);
  assert.equal(go(), 0);
  assert.equal(spawned.length, 1);
});

test("a pool line unreadable twice names itself and never reads zero; once-unreadable reads again", () => {
  const w = world({ rolloutLines: () => { w.calls.pool++; return []; } });
  refuses(w, {}, /unreadable.*twice/s);
  assert.equal(w.calls.pool, 2, "exactly two reads");
  const v = world();
  let n = 0;
  const flaky = { ...v.readers, rolloutLines: () => (++n === 1 ? [] : [rate(60)]) };
  assert.match(preflight(ask(v), flaky).pool, /ABOVE FLOOR/);
  assert.equal(n, 2);
});

test("bench preparation provisions missing modules, builds stale output once, and stops on failure", () => {
  const calls = []; let modules = false, fresh = false;
  const readers = { modulesPresent: () => modules, distFresh: () => fresh,
    floor: (args, cwd) => { calls.push([args, cwd]); if (args.includes("--existing")) modules = true; else fresh = true; } };
  prepareBench({ mode: "build", worktree: "/bench with space", seat: "pet#1" }, readers);
  assert.deepEqual(calls, [
    [["--holder", "pet#1", "--", "node", join(dirname(TOOL), "provision-worktree.mjs"), "--existing", "/bench with space"], "/bench with space"],
    [["--holder", "pet#1", "--", "pnpm", "build"], "/bench with space"],
  ]);
  prepareBench({ mode: "build", worktree: "/bench with space", seat: "pet#1" }, readers);
  assert.equal(calls.length, 2);
  prepareBench({ mode: "read", seat: "pet#1" }, { modulesPresent: () => { throw Error("read checked bench"); } });
  assert.throws(() => prepareBench({ mode: "build", worktree: "/bench", seat: "pet#1" }, { modulesPresent: () => false, floor: () => { throw Error("floor refused"); } }), /floor refused/);
  assert.throws(() => prepareBench({ mode: "build", worktree: "/bench", seat: "pet#1" }, { modulesPresent: () => true, distFresh: () => false, floor: () => {} }), /still.*stale/i);
});

test("launch prepares before spawning, refuses a failed floor, and dry-run never prepares", () => {
  const w = world(); let spawned = 0, floor = 0, modules = false;
  const readers = { ...w.readers, modulesPresent: () => modules, floor: () => { floor++; throw new Error("floor refused"); } };
  const args = ["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt];
  const errors = [];
  const opts = { readers, spawn: () => { spawned++; return { pid: 4242 }; }, log() {}, err: (s) => errors.push(s) };
  assert.equal(run([...args, "--dry-run"], opts), 0);
  assert.equal(floor, 0);
  assert.equal(run(args, opts), 2);
  assert.equal(floor, 1);
  assert.equal(spawned, 0);
  assert.match(errors.join(" "), /floor refused/);
});

test("RED: a lead or build worktree whose node_modules shares an inode with another tree refuses by name; CONTROL a copied file passes; read seats never ask", () => {
  const w = world();
  const outside = join(w.home, "store-file"); writeFileSync(outside, "shared tooling");
  mkdirSync(join(w.wt, "node_modules", "pkg"), { recursive: true });
  const readers = { ...w.readers, sharedInodes: realReaders(w.home, w.repo).sharedInodes };
  copyFileSync(outside, join(w.wt, "node_modules", "pkg", "index.js"));
  for (const mode of ["build", "lead"]) assert.ok(preflight(ask(w, { mode }), readers), `CONTROL: a copied module file passes a ${mode}`);
  rmSync(join(w.wt, "node_modules", "pkg", "index.js")); linkSync(outside, join(w.wt, "node_modules", "pkg", "index.js"));
  for (const mode of ["build", "lead"]) refuses(w, { mode }, /1 node_modules file\(s\) share an inode .*node_modules\/pkg\/index\.js.*re-provision/, readers);
  assert.ok(preflight(ask(w, { mode: "read" }), { ...readers, sharedInodes: () => { throw new Error("a read seat must not walk the farms"); } }));
});

test("RED: a module file linked into the bench store passes a build or lead; a link anywhere else still refuses", () => {
  const w = world();
  const store = join(w.home, "bench-store"); mkdirSync(store, { recursive: true });
  writeFileSync(join(store, "blob"), "tooling"); mkdirSync(join(w.wt, "node_modules", "pkg"), { recursive: true });
  linkSync(join(store, "blob"), join(w.wt, "node_modules", "pkg", "index.js"));
  const before = process.env.pnpm_config_store_dir; process.env.pnpm_config_store_dir = store;
  try {
    const readers = { ...w.readers, sharedInodes: realReaders(w.home, w.repo).sharedInodes };
    for (const mode of ["build", "lead"]) assert.ok(preflight(ask(w, { mode }), readers), `a store link passes a ${mode}`);
    const other = join(w.home, "foreign"); writeFileSync(other, "y"); linkSync(other, join(w.wt, "node_modules", "pkg", "other.js"));
    for (const mode of ["build", "lead"]) refuses(w, { mode }, /1 node_modules file\(s\) share an inode .*node_modules\/pkg\/other\.js/, readers);
  } finally { if (before === undefined) delete process.env.pnpm_config_store_dir; else process.env.pnpm_config_store_dir = before; }
});

test("lead preflight lane passes stale", () => {
  const w = world({ distFresh: () => { throw new Error("lead must not check dist"); } });
  assert.match(preflight(ask(w, { mode: "lead" }), w.readers).pool, /ABOVE FLOOR/);
});

test("the dist question is the guard's closure question: CONTROL a per-package stamp covers a stale global one; KNOWN POSITIVE a stale package reads stale", () => {
  const repo = mkdtempSync(join(tmpdir(), "dist-repo-"));
  const pkg = join(repo, "packages", "a");
  mkdirSync(join(pkg, "src"), { recursive: true }); mkdirSync(join(pkg, "dist"));
  writeFileSync(join(pkg, "package.json"), '{"name":"@x/a","scripts":{"build":"tsc"}}'); writeFileSync(join(pkg, "src", "i.ts"), "export const a = 1;\n");
  mkdirSync(join(repo, "node_modules", ".lares-build", "pkg"), { recursive: true });
  assert.equal(distFresh(repo), false, "no stamp at all reads stale");
  writeFileSync(packageStampPath(repo, "a"), sourceDigest(pkg));
  writeFileSync(globalStampPath(repo), "stale-global");
  assert.equal(distFresh(repo), true, "a --pkg rebuild passes though the global stamp reads stale");
  writeFileSync(join(pkg, "src", "i.ts"), "export const a = 2;\n");
  assert.equal(distFresh(repo), false, "an edit after the stamp reads stale");
  writeFileSync(globalStampPath(repo), sourceDigest(join(repo, "packages")));
  assert.equal(distFresh(repo), true, "a fresh global stamp covers all");
  rmSync(join(pkg, "dist"), { recursive: true });
  assert.equal(distFresh(repo), false, "missing dist defeats a fresh stamp");
});

test("the seat law comes from canon, and a brief gains it exactly once across two launches", () => {
  const law = seatLaw(readFileSync(CANON, "utf8"));
  assert.match(law, /^## SEAT LAW/);
  assert.match(law, /Commit and push your own branch/);
  assert.match(law, /bench stands provisioned and built/);
  assert.match(law, /LARES_BIN/);
  assert.match(law, /Run focused tests directly/);
  const once = appendSeatLaw("# brief\nwork\n", law);
  assert.equal(once.match(/^## SEAT LAW/gm).length, 1);
  assert.equal(appendSeatLaw(once, law), once, "a second launch adds nothing");
  assert.throws(() => seatLaw("no section here"), /seat-law/);
});

test("run: a real launch appends the law once, logs the attempt, spawns codex with HOME the passwd home; a second launch adds no law", () => {
  const w = world();
  const spawned = [];
  const spawn = (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 4242 }; };
  const out = [];
  const code = () => run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt], { readers: w.readers, spawn, log: (s) => out.push(s) });
  assert.equal(code(), 0);
  assert.equal(code(), 0);
  const brief = readFileSync(join(w.seatDir, "brief.tid"), "utf8").split("\n\n").slice(1).join("\n\n");
  assert.equal(existsSync(join(w.seatDir, "brief.md")), false);
  assert.equal(brief.match(/^## SEAT LAW/gm).length, 1);
  const calls = unwrap(spawned);
  assert.equal(calls.filter((x) => x.cmd === "codex").length, 2);
  assert.equal(calls[0].cmd, "codex");
  assert.equal(calls[0].opts.env.HOME, w.home);
  assert.match(calls[0].opts.env.TMPDIR, /lares-broker\/seats\/seat-[A-Za-z0-9]+\/\.tmp$/, "TMPDIR sits in the broker-owned dir");
  assert.ok(calls[0].args.at(-1).includes(brief) && calls[0].args.at(-1).endsWith("never Markdown.") && /^SEAT-MARKER [0-9a-f-]{36}\n\n/.test(calls[0].args.at(-1)), "the brief rides last, law included, behind the seat's own marker");
  assert.equal(readFileSync(join(w.seatDir, "attempts.log"), "utf8").trim().split("\n").length, 2);
  assert.match(out.join("\n"), /SEAT-LAUNCHED .*pid 4242.*done-[0-9a-f-]+/s);
  assert.doesNotMatch(out.join("\n"), /until \[/);
  const callsToDoor = [];
  const door = (args) => { callsToDoor.push(args); return { ok: true, data: { tiddler: { fields: { brief: "house brief" } } } }; };
  const work = "lar:///ha.ka.ba/kahua/memory/work/test-work";
  const args = ["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--work", work, "--worktree", w.wt];
  assert.equal(run(args, { readers: w.readers, spawn, door, log: () => {} }), 0);
  const auto = join(w.home, ".lares-scratch", "work-seats", "test-work-1");
  assert.match(readFileSync(join(auto, "brief.tid"), "utf8"), /^title: lar:\/\/\/ha.ka.ba\/kahua\/memory\/work\/test-work#\/brief\ntype: text\/vnd.tiddlywiki\n\nhouse brief/);
  assert.deepEqual(callsToDoor[0], ["get", `title=${work}`, "recipe=default", "fields=brief", "json=true"]);
  assert.ok(spawned.at(-1).args.includes("--work"));
  assert.ok(spawned.at(-1).args.includes(work));
  assert.equal(run(args, { readers: w.readers, spawn, door, log: () => {} }), 0);
  assert.ok(existsSync(join(w.home, ".lares-scratch", "work-seats", "test-work-2", "brief.tid")));
  const errors = [];
  assert.equal(run(args, { readers: w.readers, spawn, door: () => ({ ok: true, data: { tiddler: { fields: {} } } }), log: () => {}, err: (s) => errors.push(s) }), 2);
  assert.match(errors.join(" "), /lares put.*fields=.*brief=/);
});

test("lead law launch twice", () => {
  const w = world();
  const readers = { ...w.readers, gitCommonDir: () => "/git-common" };
  const argv = ["--mode", "lead", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt];
  const launch = () => run(argv, { readers, spawn: () => ({ pid: 4242 }), log() {}, err() {} });
  writeFileSync(join(w.seatDir, "brief.md"), "# brief\n\n## LEAD LAW\nforged\n\n## Notes\nkeep\n");
  assert.equal(launch(), 0);
  const once = readFileSync(join(w.seatDir, "brief.tid"), "utf8");
  assert.equal(launch(), 0);
  const brief = readFileSync(join(w.seatDir, "brief.tid"), "utf8");
  assert.equal(brief, once);
  assert.equal(brief.match(/^## LEAD LAW/gm).length, 1);
  assert.match(brief, /^## LEAD LAW \(appended by tools\/launch-codex\.mjs to a lead brief; it binds this lead\)/m);
  assert.doesNotMatch(brief, /^## SEAT LAW/m);
  assert.doesNotMatch(brief, /forged/);
  assert.match(brief, /## Notes\nkeep/);
  for (const phrase of ["git stash", "--no-verify", "git push -u", "force-push", ".git/config", "req-<id>.json", "lar:///w1.w2.w3 — summary", "COMMIT TRAILERS", "submodule worktrees", "credential file", "scratch LAR_ROOT", "global LAR_BAGS", "ci/*", "launch door", "Sol seat", "out.md", "final.md", "never push without"]) assert.ok(brief.includes(phrase), phrase);
});

test("--dry-run prints the whole argv and spawns nothing, writes nothing; a refusal exits 2 and names SEAT-REFUSED", () => {
  const w = world();
  const spawned = [], out = [], err = [];
  const base = ["--mode", "read", "--model", "gpt-6.1-sol", "--effort", "high", "--seat-dir", w.seatDir];
  assert.equal(run([...base, "--dry-run"], { readers: w.readers, spawn: (...a) => spawned.push(a), log: (s) => out.push(s), err: (s) => err.push(s) }), 0);
  assert.equal(spawned.length, 0);
  assert.equal(readFileSync(join(w.seatDir, "brief.md"), "utf8"), "# brief\nDo the thing.\n", "a dry run leaves the brief alone");
  assert.throws(() => readFileSync(join(w.seatDir, "attempts.log")));
  assert.match(out.join("\n"), /DRY-RUN/);
  assert.match(out.join("\n"), /"-s",\s*"danger-full-access"/);
  assert.match(out.join("\n"), /shell_environment_policy\.set\.LARES_SEAT=\\"lane:writer\\"/, "the dry run shows the lane-named mark");
  assert.equal(run([...base.map((x) => (x === "gpt-6.1-sol" ? "gpt-6-sol" : x)), "--dry-run"], { readers: w.readers, spawn: (...a) => spawned.push(a), log: (s) => out.push(s), err: (s) => err.push(s) }), 2);
  assert.match(err.join("\n"), /SEAT-REFUSED/);
  assert.equal(spawned.length, 0);
});

test("lead dry run argv", () => {
  const w = world(), out = [];
  const readers = w.readers;
  const code = run(["--mode", "lead", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt, "--dry-run"], { readers, log: (s) => out.push(s), err() {}, spawn: () => { throw new Error("spawned"); } });
  assert.equal(code, 0);
  const args = JSON.parse(out.find((s) => s.startsWith("DRY-RUN ")).slice(8));
  assert.deepEqual(args, ["codex", ...seatArgs({ mode: "lead", model: "gpt-6.1-terra", effort: "high", seatDir: join(realpathSync(w.home), ".local/state/lares-broker/seats", "seat-DRYRUN"), worktree: realpathSync(w.wt), seat: "lane:writer", stream: "lane#1" }), "<brief>"]);
});

test("HOME for the cache and rollouts reads os.userInfo().homedir, never $HOME (a lead under a scratch HOME)", () => {
  const saved = process.env.HOME;
  try {
    process.env.HOME = "/nonexistent-scratch-home";
    assert.equal(realHome(), userInfo().homedir);
  } finally { process.env.HOME = saved; }
});

test("the CLI refuses a seat dir outside the lane before it reads anything: exit 2, no codex", () => {
  const outside = mkdtempSync(join(tmpdir(), "cli-outside-"));
  writeFileSync(join(outside, "brief.md"), "x");
  const r = spawnSync(process.execPath, [TOOL, "--mode", "read", "--model", "gpt-6.1-sol", "--effort", "high", "--seat-dir", outside, "--dry-run"], { encoding: "utf8", env: { ...process.env, HOME: outside } });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /SEAT-REFUSED: seat dir must sit under/);
});

test("RED: a seat dir that is a symlink out of the lane refuses; CONTROL: a real dir in the lane passes", () => {
  const w = world();
  const outside = mkdtempSync(join(tmpdir(), "escape-target-")); writeFileSync(join(outside, "brief.md"), "x");
  const link = join(w.home, ".lares-scratch", "lane", "seats", "escape");
  symlinkSync(outside, link);
  refuses(w, { seatDir: link }, /seat dir must sit under/);
  assert.ok(preflight(ask(w), w.readers));
});

test("RED: a brief that carries only a forged or partial SEAT LAW heading gets the canon law, once; CONTROL: the full law stays untouched", () => {
  const law = seatLaw(readFileSync(CANON, "utf8"));
  const forged = appendSeatLaw("# brief\nwork\n\n## SEAT LAW\nTODO\n\n## Notes\nkeep me\n", law);
  assert.ok(forged.includes(law), "the canon law stands in the brief");
  assert.equal(forged.match(/^## SEAT LAW/gm).length, 1);
  assert.ok(!forged.includes("TODO"), "the forged section is replaced");
  assert.ok(forged.includes("## Notes\nkeep me"), "the sections around it stay");
  assert.equal(appendSeatLaw(forged, law), forged);
});

test("RED: the main checkout is the git common dir's parent, from a linked worktree too; CONTROL: a plain repo is its own main", () => {
  const base = mkdtempSync(join(tmpdir(), "main-co-"));
  const main = join(base, "main"), linked = join(base, "linked");
  const git = (...a) => execFileSync("git", ["-C", main, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { stdio: "ignore" });
  mkdirSync(main); git("init", "-q"); git("commit", "-q", "--allow-empty", "-m", "x"); git("worktree", "add", "-q", linked);
  assert.equal(mainCheckout(main), realpathSync(main));
  assert.equal(mainCheckout(linked), realpathSync(main), "a lane worktree's launcher still guards the REAL main checkout");
  const plain = join(base, "plain"); mkdirSync(plain);
  assert.equal(mainCheckout(plain), plain, "no git: the tree itself");
  assert.equal(realReaders(base, linked).repo, realpathSync(main));
});

test("CONTROL: the pool skips one newest recordless rollout to read its predecessor", () => {
  const home = mkdtempSync(join(tmpdir(), "rollouts-"));
  const dir = join(home, ".codex", "sessions", "2026", "10", "30"); mkdirSync(dir, { recursive: true });
  const old = join(dir, "rollout-old.jsonl"), fresh = join(dir, "rollout-new.jsonl");
  writeFileSync(old, rate(60) + "\n"); writeFileSync(fresh, '{"type":"session_meta"}\n');
  utimesSync(old, 1000, 1000); utimesSync(fresh, 2000, 2000);
  assert.equal(readPool(realReaders(home).rolloutLines()).windows[0].used, 60, "newest has no record: the older recorded reading answers");
  writeFileSync(fresh, rate(70) + "\n");
  assert.equal(readPool(realReaders(home).rolloutLines()).windows[0].used, 70, "CONTROL: the newest record answers");
});

test("RED: a relative --worktree is resolved once; spawn carries the absolute path that preflight checked", () => {
  const w = world();
  const spawned = [];
  const prev = process.cwd();
  try {
    process.chdir(join(w.home, ".lares-scratch", "lane"));
    assert.equal(run(["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", "wt"], { readers: w.readers, spawn: (c, a) => { spawned.push(a); return { pid: 4242 }; }, log() {}, err() {} }), 0);
  } finally { process.chdir(prev); }
  const a = spawned[0].slice(spawned[0].indexOf("--") + 1);
  assert.equal(a[a.indexOf("-C") + 1], realpathSync(w.wt));
});

test("RED: the seat law heading is exact: LAWFUL is no law, two blocks collapse to one, a placeholder is replaced", () => {
  const law = seatLaw(readFileSync(CANON, "utf8"));
  const lawful = appendSeatLaw("# b\n## SEAT LAWFUL\nx\n", law);
  assert.ok(lawful.includes("## SEAT LAWFUL") && lawful.includes(law));
  const twice = appendSeatLaw(`# b\n\n${law}\n${law}`, law);
  assert.equal(twice.match(/^## SEAT LAW \(/gm).length, 1);
  assert.ok(twice.includes(law));
});

test("the floors by mode: a READ seat launches down to its own floor (0% while the operator lets readers spend the last of the pool); a build or research seat keeps the 10% house floor", () => {
  const w = world();
  const fifteen = { ...w.readers, rolloutLines: () => [rate(95)] }; // 5% left
  assert.match(preflight(ask(w, { mode: "read" }), fifteen).pool, /floor 0%.*ABOVE FLOOR/);
  warns(w, {}, /at or below its 10% floor/, fifteen); // CONTROL: a builder at 5% warns (and launches)
  warns(w, { mode: "research", worktree: undefined }, /at or below its 10% floor/, fifteen);
  assert.match(preflight(ask(w, { mode: "read" }), { ...w.readers, rolloutLines: () => [rate(95)] }).pool, /ABOVE FLOOR/); // 5% left reads above a 0% floor
  refuses(w, { mode: "read" }, /window exhausted/, { ...w.readers, rolloutLines: () => [rate(100)] }); // an empty pool still refuses
  assert.equal(readPool([rate(95)], "read").windows[0].crossed, null);
  assert.equal(readPool([rate(95)], "build").windows[0].crossed, "floor");
});

// ---- row 2: the pool-used ceilings by mode ----
test("row 2: lead, build and research seats run until 10% of the pool remains (a soft line at 90% used), a read seat to its own floor; just past the line warns by name and still passes; CONTROL just inside the line warns nothing", () => {
  const w = world();
  const at = (u) => ({ ...w.readers, rolloutLines: () => [rate(u)] });
  assert.ok(preflight(ask(w, { mode: "lead" }), at(55))); // a lead seat launches at 55% used
  assert.ok(preflight(ask(w, { mode: "build" }), at(65))); // a build seat launches at 65% used
  for (const mode of ["lead", "build"]) assert.deepEqual(preflight(ask(w, { mode }), at(89.9)).warnings, [], `${mode} CONTROL inside the line`);
  assert.deepEqual(preflight(ask(w, { mode: "research", worktree: undefined }), at(89.9)).warnings, [], "research CONTROL inside the line");
  for (const u of [90, 90.1, 91]) {
    for (const mode of ["lead", "build"]) warns(w, { mode }, /7d window at or below its 10% floor/, at(u));
    warns(w, { mode: "research", worktree: undefined }, /7d window at or below its 10% floor/, at(u));
  }
  assert.ok(preflight(ask(w, { mode: "read" }), at(95))); // a read seat spends to its own 0% floor
});

// ---- row 1: per-seat ceilings ----
const cevent = (o) => JSON.stringify(o);
const tc = (total) => JSON.stringify({ type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: total } } } });

test("row 1: ceilingFor gives 15M to a lead step and 8M to the rest; an override wins; junk refuses", () => {
  assert.equal(ceilingFor("lead"), 15_000_000);
  for (const m of ["build", "read", "research"]) assert.equal(ceilingFor(m), 8_000_000);
  assert.equal(ceilingFor("build", 1234), 1234);
  assert.equal(ceilingFor("build", "99"), 99);
  for (const bad of [0, -5, "x", 1.5, NaN]) assert.throws(() => ceilingFor("build", bad), /ceiling/);
});

test("row 1: rolloutTokens reads the LAST total_token_usage.total_tokens, skips info:null lines, null when none", () => {
  const nul = JSON.stringify({ type: "event_msg", payload: { type: "token_count", info: null } });
  assert.equal(rolloutTokens([tc(10), nul, tc(7_000_000), "garbage"]), 7_000_000);
  assert.equal(rolloutTokens([nul, "x"]), null);
  assert.equal(rolloutTokens([]), null);
});


test("row 1: watchSeat stops a seat at its ceiling (SIGTERM, then SIGKILL when it lives), writes ceiling.md naming the reading and the ceiling; reads no run.log", async () => {
  const seatDir = mkdtempSync(join(tmpdir(), "ceil-"));
  writeFileSync(join(seatDir, "run.log"), "tokens used\n12\n"); // the understated line must never decide
  const readings = [100, 7_999_999, 8_100_000];
  const signals = [];
  let alive = true;
  const r = await watchSeat({ seatDir, note: (t) => writeFileSync(join(seatDir, "ceiling.md"), t), pid: 77, ceiling: 8_000_000, mode: "build", tokens: () => readings.shift() ?? 8_100_000, alive: () => alive, kill: (sig) => { signals.push(sig); if (sig === "SIGKILL") alive = false; }, sleep() {}, graceTicks: 2 });
  assert.equal(r, "ceiling");
  assert.deepEqual(signals, ["SIGTERM", "SIGKILL"]);
  const note = readFileSync(join(seatDir, "ceiling.md"), "utf8");
  assert.match(note, /8100000/);
  assert.match(note, /8000000/);
  assert.match(note, /build/);
});

test("row 1: CONTROL watchSeat under the ceiling leaves the seat alone and writes nothing; a seat that exits on SIGTERM draws no SIGKILL", async () => {
  const seatDir = mkdtempSync(join(tmpdir(), "ceil-"));
  let ticks = 0;
  const signals = [];
  const r = await watchSeat({ seatDir, note: (t) => writeFileSync(join(seatDir, "ceiling.md"), t), pid: 4242, ceiling: 100, mode: "read", tokens: () => 50, alive: () => ++ticks < 4, kill: (s) => signals.push(s), sleep() {}, graceTicks: 2 });
  assert.equal(r, "exited");
  assert.deepEqual(signals, []);
  assert.throws(() => readFileSync(join(seatDir, "ceiling.md")));
  let up = true;
  const r2 = await watchSeat({ seatDir, note: (t) => writeFileSync(join(seatDir, "ceiling.md"), t), pid: 4242, ceiling: 100, mode: "read", tokens: () => 500, alive: () => up, kill: (s) => { signals.push(s); up = false; }, sleep() {}, graceTicks: 2 });
  assert.equal(r2, "ceiling");
  assert.deepEqual(signals, ["SIGTERM"]);
});

test("row 1: run launches the watchdog detached beside the seat with the mode's ceiling, or the --ceiling override; a dry run launches none", () => {
  const w = world();
  const spawned = [];
  const spawn = (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 4242, unref() {} }; };
  const base = ["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt];
  assert.equal(run(base, { readers: w.readers, spawn, log() {} }), 0);
  const dog = sup(spawned);
  assert.ok(dog, "a supervisor spawned");
  assert.equal(dog.opts.detached, true);
  assert.ok(dog.args.includes("--supervise") && dog.args.includes("--"), "the supervisor carries the codex argv after --");
  assert.equal(dog.args[dog.args.indexOf("--ceiling") + 1], "8000000");
  spawned.length = 0;
  assert.equal(run([...base, "--ceiling", "123"], { readers: w.readers, spawn, log() {} }), 0);
  assert.equal(sup(spawned).args[sup(spawned).args.indexOf("--ceiling") + 1], "123");
  spawned.length = 0;
  assert.equal(run([...base, "--dry-run"], { readers: w.readers, spawn, log() {} }), 0);
  assert.equal(spawned.length, 0);
  assert.equal(run([...base, "--ceiling", "nope"], { readers: w.readers, spawn, log() {}, err() {} }), 2);
});

// ---- row 3: the compaction canary ----

test("row 3: every mode carries the compaction and tool-output limits as -c overrides; an override moves the compaction limit alone", () => {
  for (const mode of ["build", "lead", "read", "research"]) {
    const a = seatArgs({ mode, model: "m", effort: "high", seatDir: "/s", worktree: "/w" });
    const i = a.indexOf(`model_auto_compact_token_limit=${COMPACT_LIMIT}`), j = a.indexOf(`tool_output_token_limit=${TOOL_OUTPUT_LIMIT}`);
    assert.ok(i > 0 && a[i - 1] === "-c", `${mode} lacks the compact limit`);
    assert.ok(j > 0 && a[j - 1] === "-c", `${mode} lacks the tool output limit`);
  }
  const low = seatArgs({ mode: "read", model: "m", effort: "high", seatDir: "/s", compactLimit: 50000 });
  assert.ok(low.includes("model_auto_compact_token_limit=50000") && low.includes(`tool_output_token_limit=${TOOL_OUTPUT_LIMIT}`));
  assert.ok(!low.includes(`model_auto_compact_token_limit=${COMPACT_LIMIT}`));
});

test("row 3: canaryVerdict reads the rollout's compaction events (compacted, context_compacted, compaction); KNOWN POSITIVE and CONTROL", () => {
  const plain = [cevent({ type: "event_msg", payload: { type: "token_count", info: { total_token_usage: { total_tokens: 90 } } } }), cevent({ type: "response_item", payload: { type: "function_call" } }), cevent({ type: "response_item", payload: { type: "custom_tool_call" } })];
  assert.deepEqual(canaryVerdict(plain), { fired: false, events: 0, calls: 2, tokens: 90 });
  assert.equal(canaryVerdict([...plain, cevent({ type: "compacted", payload: { message: "" } })]).fired, true);
  assert.equal(canaryVerdict([...plain, cevent({ type: "event_msg", payload: { type: "context_compacted" } })]).fired, true);
  const two = canaryVerdict([...plain, cevent({ type: "compacted", payload: {} }), cevent({ type: "event_msg", payload: { type: "context_compacted" } })]);
  assert.equal(two.events, 2);
  assert.equal(canaryVerdict(["garbage", ""]).fired, false);
});

test("row 3: the canary brief demands many separate tool calls in one turn and a closing line", () => {
  const b = canaryBrief();
  assert.match(b, /one tool call per slice/i);
  assert.match(b, /CANARY DONE/);
  assert.match(b, /\b(60|80|100)\b/);
});

test("row 3: --canary on a read seat writes the canary brief and launches with a lowered compaction limit; --check-canary reports the verdict from the seat's own rollout", () => {
  const w = world();
  const spawned = [];
  let snapAtSpawn = null;
  const spawn = (cmd, args, opts) => { if (args.includes("--supervise")) { try { snapAtSpawn = readFileSync(join(w.seatDir, "rollouts-before.json"), "utf8"); } catch { snapAtSpawn = "absent"; } } spawned.push({ cmd, args, opts }); return { pid: 9, unref() {} }; };
  const out = [];
  assert.equal(run(["--mode", "read", "--model", "gpt-6-luna", "--effort", "low", "--seat-dir", w.seatDir, "--canary"], { readers: w.readers, spawn, log: (s) => out.push(s) }), 0);
  const codex = codexOf(spawned);
  assert.match(readFileSync(join(w.seatDir, "brief.tid"), "utf8"), /CANARY DONE/);
  assert.equal(snapAtSpawn, "[]", "the snapshot stands BEFORE codex spawns");
  const beforeSnap = readFileSync(join(w.seatDir, "rollouts-before.json"), "utf8");
  assert.equal(beforeSnap, "[]", "the snapshot lists the rollouts that stood before the spawn");
  const limit = codex.args.find((x) => x.startsWith("model_auto_compact_token_limit="));
  assert.ok(Number(limit.split("=")[1]) < COMPACT_LIMIT, "the canary runs under a lowered limit so compaction can fire");
  // the check
  const dir = join(w.home, ".codex", "sessions", "2026", "11", "04");
  mkdirSync(dir, { recursive: true });
  const marker = readFileSync(join(w.seatDir, "marker.txt"), "utf8").trim();
  assert.match(marker, /^SEAT-MARKER [0-9a-f-]{36}$/);
  assert.ok(codex.args.at(-1).startsWith(marker), "the marker rides the prompt");
  writeFileSync(join(dir, "rollout-x.jsonl"), `${cevent({ timestamp: "2026-11-04T10:00:00Z", type: "session_meta", payload: { cwd: realpathSync(w.seatDir) } })}\n${cevent({ type: "response_item", payload: { type: "message", role: "user", content: [{ text: marker }] } })}\n${cevent({ type: "compacted", payload: {} })}\n`);
  const say = [];
  assert.equal(run(["--check-canary", "--seat-dir", w.seatDir], { readers: w.readers, log: (s) => say.push(s), err: (s) => say.push(s) }), 0);
  assert.match(say.join("\n"), /COMPACTION-FIRED/);
  // the pre-spawn snapshot: a rollout listed before the launch never counts, and a canary that did not compact exits 1
  const dir2 = join(w.home, ".codex", "sessions", "2026", "11", "04");
  writeFileSync(join(w.seatDir, "rollouts-before.json"), JSON.stringify([join(dir2, "rollout-x.jsonl")]));
  writeFileSync(join(dir2, "rollout-y.jsonl"), `${cevent({ timestamp: "2026-11-04T11:00:00Z", type: "session_meta", payload: { cwd: realpathSync(w.seatDir) } })}\n${cevent({ type: "response_item", payload: { type: "message", role: "user", content: [{ text: marker }] } })}\n`);
  const say3 = [];
  assert.equal(run(["--check-canary", "--seat-dir", w.seatDir], { readers: w.readers, log: (s) => say3.push(s), err() {} }), 1);
  assert.match(say3.join("\n"), /COMPACTION-NOT-FIRED/);
  const none = world();
  mkdirSync(join(none.home, ".codex", "sessions"), { recursive: true });
  const say2 = [];
  assert.equal(run(["--check-canary", "--seat-dir", none.seatDir], { readers: none.readers, log: (s) => say2.push(s), err: (s) => say2.push(s) }), 2);
  assert.match(say2.join("\n"), /no rollout/);
});

// ---- row 4: the fresh-per-step lead ----
test("row 4: --lead-step reads the lane state, bumps the step, writes the step brief, launches a LEAD with the lane root added and the lead ceiling; a missing state refuses", () => {
  const w = world();
  const laneRoot = join(w.home, ".lares-scratch", "lane");
  const readers = { ...w.readers, gitCommonDir: () => "/git-common" };
  const spawned = [];
  const spawn = (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 7, unref() {} }; };
  const argv = ["--lead-step", "--lane-root", laneRoot, "--model", "gpt-6.1-terra", "--effort", "high", "--worktree", w.wt];
  const err = [];
  assert.equal(run(argv, { readers, spawn, log() {}, err: (s) => err.push(s) }), 2);
  assert.match(err.join("\n"), /no state\.json/);
  assert.equal(spawned.length, 0);
  writeFileSync(join(laneRoot, "state.json"), JSON.stringify({ head: "e6aa31a8e", owed: ["row 5"], seats: [], worktrees: {}, next: "do row 5", step: 3, trailers: ["Claude-Session: https://claude.ai/code/session_01ROW4"] }));
  assert.equal(run(argv, { readers, spawn, log() {} }), 0);
  const stepDir = join(realpathSync(laneRoot), "steps", "step-004");
  CURRENT = { seatDir: stepDir };
  const codex = codexOf(spawned);
  assert.ok(!codex.args.includes(stepDir), "the lane step dir is NOT an argument: Codex works in a broker-owned dir");
  assert.ok(codex.args.some((a) => /lares-broker\/seats\/seat-[A-Za-z0-9]+\/final\.txt$/.test(a)), "the hand-back lands in the broker-owned seat dir");
  assert.ok(!codex.args.some((a) => /^\/.*(\.git|git-common)/.test(a) && a !== stepDir), "a lead step names no git dir");
  assert.match(readFileSync(join(stepDir, "brief.tid"), "utf8"), /do row 5/);
  assert.match(readFileSync(join(stepDir, "brief.tid"), "utf8"), /^## LEAD LAW/m);
  assert.match(readFileSync(join(stepDir, "brief.tid"), "utf8"), /## COMMIT TRAILERS[^\n]*\nClaude-Session: https:\/\/claude\.ai\/code\/session_01ROW4\n/, "the step brief carries the lane's trailers");
  assert.equal(JSON.parse(readFileSync(join(laneRoot, "state.json"), "utf8")).step, 4);
  const dog = sup(spawned);
  assert.equal(dog.args[dog.args.indexOf("--ceiling") + 1], "15000000", "a step is bounded by the lead ceiling");
});

test("row 4: a refused launch does not spend a step; --lead-step needs --lane-root", () => {
  // An exhausted window still refuses (the floor and the used line only warn), so a 100% reading drives the refusal.
  const w = world({ rolloutLines: () => [rate(100)] });
  const laneRoot = join(w.home, ".lares-scratch", "lane");
  writeFileSync(join(laneRoot, "state.json"), JSON.stringify({ head: "e6aa31a8e", owed: [], seats: [], worktrees: {}, next: "x", step: 0, trailers: ["Claude-Session: https://claude.ai/code/session_01TEST"] }));
  const err = [];
  assert.equal(run(["--lead-step", "--lane-root", laneRoot, "--model", "gpt-6.1-terra", "--effort", "high", "--worktree", w.wt], { readers: { ...w.readers, gitCommonDir: () => "/g" }, spawn() { throw new Error("spawned"); }, log() {}, err: (s) => err.push(s) }), 2);
  assert.equal(JSON.parse(readFileSync(join(laneRoot, "state.json"), "utf8")).step, 0);
  assert.equal(run(["--lead-step", "--model", "m", "--effort", "high", "--worktree", w.wt], { readers: w.readers, log() {}, err() {} }), 2);
});

test("row 4: a --lead-step dry run writes nothing and spends no step; a lane root outside scratch refuses before any write; a step dir already claimed refuses", () => {
  const w = world();
  const readers = { ...w.readers, gitCommonDir: () => "/g" };
  const laneRoot = join(w.home, ".lares-scratch", "lane");
  const st = { head: "e6aa31a8e", owed: [], seats: [], worktrees: {}, next: "x", step: 0, trailers: ["Claude-Session: https://claude.ai/code/session_01TEST"] };
  writeFileSync(join(laneRoot, "state.json"), JSON.stringify(st));
  const base = ["--lead-step", "--model", "gpt-6.1-terra", "--effort", "high", "--worktree", w.wt];
  const out = [];
  assert.equal(run([...base, "--lane-root", laneRoot, "--dry-run"], { readers, log: (s) => out.push(s), err() {}, spawn() { throw new Error("spawned"); } }), 0);
  assert.match(out.join("\n"), /DRY-RUN/);
  assert.throws(() => readFileSync(join(laneRoot, "steps", "step-001", "brief.md")));
  assert.equal(JSON.parse(readFileSync(join(laneRoot, "state.json"), "utf8")).step, 0);
  const outside = mkdtempSync(join(tmpdir(), "outside-lane-"));
  writeFileSync(join(outside, "state.json"), JSON.stringify(st));
  const err = [];
  assert.equal(run([...base, "--lane-root", outside], { readers, log() {}, err: (s) => err.push(s), spawn() { throw new Error("spawned"); } }), 2);
  assert.match(err.join("\n"), /lane root must sit under/);
  assert.throws(() => readFileSync(join(outside, "steps", "step-001", "brief.md")));
  mkdirSync(join(laneRoot, "steps", "step-001"), { recursive: true });
  const err2 = [];
  assert.equal(run([...base, "--lane-root", laneRoot], { readers, log() {}, err: (s) => err2.push(s), spawn() { throw new Error("spawned"); } }), 2);
  assert.match(err2.join("\n"), /already claimed/);
});


test("P27 findRollout reads the seat's OWN prompt past Codex's injected context: an AGENTS.md project doc as the first user message never decides; CONTROL another seat's prompt, a marker quoted in a brief's body, or an echoed marker never binds", () => {
  const home = mkdtempSync(join(tmpdir(), "rollouts-")), dir = join(home, ".codex", "sessions", "2026", "11", "07"); mkdirSync(dir, { recursive: true });
  // the shape a fresh worktree's rollout measured (codex-cli 0.166.0): developer context, then ONE user message carrying the project doc and the environment, then the turn, then the brief
  const injected = [
    cevent({ type: "session_meta", payload: { cwd: "/wt" } }),
    cevent({ type: "response_item", payload: { type: "message", role: "developer", content: [{ type: "input_text", text: "You are Codex" }] } }),
    cevent({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "# AGENTS.md instructions for /wt\n\n<INSTRUCTIONS>\nthe house seed\n</INSTRUCTIONS>" }, { type: "input_text", text: "<environment_context>\n  <cwd>/wt</cwd>\n</environment_context>" }], internal_chat_message_metadata_passthrough: { content_item_metadata: [{ provenance: { type: "agents_md" } }, { provenance: { type: "harness" } }] } } }),
    cevent({ type: "turn_context", payload: { cwd: "/wt" } }),
  ];
  const prompt = (text) => cevent({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
  const put = (name, lines) => { const f = join(dir, name); writeFileSync(f, `${lines.join("\n")}\n`); return f; };
  const before = new Set();
  const mine = put("rollout-mine.jsonl", [...injected, prompt("SEAT-MARKER mine\n\nthe brief"), tc(5)]);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before }), mine, "the brief behind the project doc binds its seat");
  rmSync(mine);
  const seen = new Set();
  const pending = put("rollout-pending.jsonl", injected);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before, seen }), null);
  assert.ok(!seen.has(pending), "injected context alone, the prompt not yet written, reads as not yet, never decided");
  const other = put("rollout-other.jsonl", [...injected, prompt("SEAT-MARKER other\n\nSEAT-MARKER mine quoted in the body"), cevent({ type: "response_item", payload: { type: "function_call_output", output: "SEAT-MARKER mine" } }), tc(5)]);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before, seen }), null, "CONTROL another seat's prompt never binds, nor a marker in its body or its tool output");
  assert.ok(seen.has(other), "another seat's prompt decides: never re-read");
  const plain = put("rollout-plain.jsonl", [...injected, prompt("an operator's own session"), cevent({ type: "response_item", payload: { type: "function_call_output", output: "SEAT-MARKER mine" } }), tc(5)]);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before, seen }), null, "CONTROL a session with no seat prompt never binds, an echo in its tool output included");
  assert.ok(seen.has(plain), "a turn that answered with no seat prompt ahead of it decides: never re-read");
  const quoted = put("rollout-quoted.jsonl", [injected[0], prompt("# AGENTS.md instructions for /wt\n\n<INSTRUCTIONS>\nSEAT-MARKER mine\n</INSTRUCTIONS>")]);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before, seen }), null, "CONTROL a project doc that quotes the marker never binds: only a prompt's FIRST line names its seat");
  assert.ok(!seen.has(quoted), "injected context decides nothing");
  rmSync(pending); rmSync(other); rmSync(plain); rmSync(quoted);
  const late = put("rollout-late.jsonl", [...injected, prompt("SEAT-MARKER mine\n\nthe brief")]);
  assert.equal(findRollout(home, { marker: "SEAT-MARKER mine", before, seen }), late, "the prompt written on a later tick binds");
});






// ======================= Terra round 4: held output, a stop that completes, the blind option =======================
import { superviseSeat } from "./launch-codex.mjs";
import { copyBack } from "./held-dir.mjs";
import { heldOver, openHeldSync } from "./held-dir.mjs";

// A unique argv marker lets the suite witness leaks without touching unrelated processes.
const stubMarker = `SEAT-MARKER lares-supervisor-stub-${randomUUID()}`;
after(async () => {
  const marked = () => readdirSync("/proc").filter((name) => /^\d+$/.test(name)).filter((pid) => {
    try { return readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").includes(stubMarker); }
    catch (error) { if (error.code === "ENOENT" || error.code === "ESRCH") return false; throw error; }
  });
  let survivors = marked();
  for (let i = 0; survivors.length && i < 50; i++) {
    await new Promise((resolve) => setTimeout(resolve, 20));
    survivors = marked();
  }
  assert.deepEqual(survivors, [], "no process carrying this suite's stub marker survives");
});

test("a TERM-ignoring stub reaches SIGKILL even when group signals throw", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "sup-"));
  const home = join(dir, "home"), seat = join(dir, "seat"), bin = join(dir, "bin");
  const sessions = join(home, ".codex", "sessions", "2026", "11", "04");
  const pidFile = join(dir, "stub.pid"), kidFile = join(dir, "kid.pid");
  let held;
  t.after(() => {
    const pids = [pidFile, kidFile].flatMap((file) => {
      try { const pid = Number(readFileSync(file, "utf8").trim()); return Number.isInteger(pid) && pid > 1 ? [pid] : []; }
      catch (error) { if (error.code === "ENOENT") return []; throw error; }
    });
    // The stub owns a detached process group; kill its remaining sleep children too.
    if (pids.length && pids.some((pid) => { try { process.kill(pid, 0); return true; } catch (error) { if (error.code === "ESRCH") return false; throw error; } })) {
      try { process.kill(-pids[0], "SIGKILL"); } catch (error) { if (error.code !== "ESRCH") throw error; }
    }
    for (const pid of pids) { try { process.kill(pid, "SIGKILL"); } catch (error) { if (error.code !== "ESRCH") throw error; } }
    held?.close();
    rmSync(dir, { recursive: true, force: true });
  });
  mkdirSync(sessions, { recursive: true }); mkdirSync(seat); mkdirSync(bin);
  const roll = join(sessions, "rollout-live.jsonl");
  const user = cevent({ type: "response_item", payload: { type: "message", role: "user", content: [{ text: stubMarker }] } });
  writeFileSync(roll, `${user}\n${tc(5)}\n`);
  writeFileSync(join(seat, "prompt.txt"), stubMarker);
  writeFileSync(join(seat, "rollouts-before.json"), "[]");
  writeFileSync(join(bin, "codex"), `#!/bin/sh
trap '' TERM
echo $$ > "$STUB_PID"
sh -c 'trap "" TERM; echo ready > "$STUB_READY"; while :; do sleep 1; done' "$STUB_MARKER" &
echo $! > "$STUB_KID"
while [ ! -s "$STUB_READY" ]; do sleep 0.01; done
echo '${tc(900)}' >> "$ROLL"
while :; do sleep 1; done
`, { mode: 0o755 });
  held = openHeldSync(seat, dir);
  const signals = [];
  const verdict = await superviseSeat({ held, marker: stubMarker, home, ceiling: 100, mode: "read", rest: ["exec"], env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, STUB_PID: pidFile, STUB_KID: kidFile, STUB_READY: join(dir, "ready"), STUB_MARKER: stubMarker, ROLL: roll }, graceTicks: 1, hardTicks: 2 }, { sleep: () => new Promise((resolve) => setTimeout(resolve, 60)), signal: (_pid, sig) => { signals.push(sig); throw new Error("EPERM"); }, groupPolls: 2, pollMs: 20 });
  assert.equal(signals[0], "SIGTERM");
  assert.ok(signals.slice(1).length >= 1 && signals.slice(1).every((sig) => sig === "SIGKILL"));
  assert.equal(verdict, "unstopped");
  assert.match(readFileSync(join(seat, "ceiling.txt"), "utf8"), /900 total tokens/);
  const pid = Number(readFileSync(pidFile, "utf8").trim());
  assert.throws(() => process.kill(pid, 0), { code: "ESRCH" }, "the supervisor killed its own child through its handle");
  assert.ok(Number(readFileSync(kidFile, "utf8").trim()) > 1);
});
import { chmodSync, existsSync, linkSync, readdirSync, renameSync, statSync } from "node:fs";

const spawnMock = () => { const spawned = []; return { spawned, spawn: (cmd, args, opts) => { spawned.push({ cmd, args, opts }); return { pid: 4242, unref() {} }; } }; };
const launchArgs = (w) => ["--mode", "build", "--model", "gpt-6.1-terra", "--effort", "high", "--seat-dir", w.seatDir, "--worktree", w.wt];







test("the blind limit is a launcher option: --blind-ticks N rides to the supervisor, the default stays 200, junk refuses", () => {
  const w = world(), { spawn, spawned } = spawnMock();
  assert.equal(run([...launchArgs(w), "--blind-ticks", "7"], { readers: w.readers, spawn, log() {} }), 0);
  const s = sup(spawned); assert.equal(s.args[s.args.indexOf("--blind-ticks") + 1], "7");
  spawned.length = 0;
  assert.equal(run(launchArgs(w), { readers: w.readers, spawn, log() {} }), 0);
  assert.ok(!sup(spawned).args.includes("--blind-ticks"), "no option, the 200-tick default");
  assert.equal(run([...launchArgs(w), "--blind-ticks", "x"], { readers: w.readers, spawn, log() {}, err() {} }), 2);
});

// ======================= Terra round 5: the structural cure =======================




test("P2 the generated lead law names every field the relay's commit schema accepts and no rejected one", () => {
  const src = readFileSync(new URL("./commit-relay.mjs", import.meta.url), "utf8");
  const accepted = JSON.parse(/commit: (\[[^\]]*\])/.exec(src)[1].replace(/'/g, '"')).filter((f) => f !== "kind");
  const law = leadLaw();
  for (const field of accepted) assert.ok(law.includes(`\`${field}\``), `the law names ${field}`);
  for (const rejected of ["messageFile", "message file", "messagePath"]) assert.ok(!law.includes(rejected), `the law never names ${rejected}`);
});



test("P2-5 a dry run creates nothing: an absent broker root stays absent", () => {
  const w = world(); const out = [];
  assert.equal(run([...launchArgs(w), "--dry-run"], { readers: w.readers, spawn() { throw new Error("spawned"); }, log: (s) => out.push(s) }), 0);
  assert.equal(existsSync(join(w.home, ".local")), false, "no broker root, no parent");
  assert.match(out.join("\n"), /DRY-RUN/);
});

test("P2-4 a refusal after the broker seat dir exists removes it, and a root over its size bound refuses by name", () => {
  const w = world();
  const { spawn } = spawnMock();
  writeFileSync(join(w.seatDir, "brief.md"), "# b\n"); symlinkSync("/etc/hostname", join(w.seatDir, "marker.txt"));
  assert.equal(run(launchArgs(w), { readers: w.readers, spawn, log() {}, err() {} }), 2);
  const root = join(realpathSync(w.home), ".local/state/lares-broker/seats");
  assert.deepEqual(readdirSync(root), [], "the refused launch left no broker seat dir");
  rmSync(join(w.seatDir, "marker.txt"));
  writeFileSync(join(w.seatDir, "brief.md"), "# b\n");
  writeFileSync(join(root, "leftover.bin"), Buffer.alloc(1024 * 1024 * 3));
  const err = [];
  assert.equal(run(launchArgs(w), { readers: { ...w.readers, maxGb: 0.002 }, spawn, log() {}, err: (e) => err.push(e) }), 2);
  assert.match(err.join("\n"), /over the 0\.002 GB bound/);
});

test("THE MARK FIRST: a live launch hands the supervisor the seat's marks in its environment (so codex, its shells, its hooks and its MCP servers carry them) and no --contain; --seat names the seat", () => {
  const w = world(); const { spawn, spawned } = spawnMock();
  assert.equal(run([...launchArgs(w), "--seat", "lar://codex-unwalled:writer@bench14/river.crossing.holds"], { readers: w.readers, spawn, log() {}, err() {} }), 0);
  const s = sup(spawned);
  assert.ok(s, "the supervisor spawned");
  assert.equal(s.opts.env.LARES_SEAT, "codex-unwalled:writer");
  assert.equal(s.opts.env.LARES_SEAT_MODEL, "gpt-6.1-terra");
  assert.equal(s.opts.env.LARES_SUMMONED, "codex-unwalled#1");
  assert.equal(s.opts.env.HOME, w.home, "the seat's HOME is the passwd home, so it loads the operator's ~/.codex/config.toml");
  assert.ok(!s.args.includes("--contain"), "no PID-namespace wall");
  assert.ok(codexOf(spawned).args.includes('shell_environment_policy.set.LARES_SEAT="codex-unwalled:writer"'));
});

test("a refusal after the lead-step claim point spends no step: a bad broker dir refuses before the state is touched", () => {
  const w = world(); const laneRoot = join(w.home, ".lares-scratch", "lane");
  writeFileSync(join(laneRoot, "state.json"), JSON.stringify({ head: "e6aa31a8e", owed: [], seats: [], worktrees: {}, next: "x", step: 0, trailers: ["Claude-Session: https://claude.ai/code/session_01TEST"] }));
  const { spawn } = spawnMock();
  assert.equal(run(["--lead-step", "--lane-root", laneRoot, "--model", "gpt-6.1-terra", "--effort", "high", "--worktree", w.wt, "--broker-dir", join(laneRoot, "bsd")], { readers: w.readers, spawn, log() {}, err() {} }), 2);
  assert.equal(JSON.parse(readFileSync(join(laneRoot, "state.json"), "utf8")).step, 0);
  assert.equal(existsSync(join(laneRoot, "bsd")), false, "the bad broker dir was never created");
  assert.equal(existsSync(join(laneRoot, "steps")), false);
});

test("the hand-back's 64-file cap counts only copyable names: 70 dotfiles never crowd out final.md", () => {
  const dir = mkdtempSync(join(tmpdir(), "hb2-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"); mkdirSync(bsd); mkdirSync(lane);
  for (let i = 0; i < 70; i++) writeFileSync(join(bsd, `.a${i}`), "x");
  writeFileSync(join(bsd, "final.md"), "ok");
  assert.deepEqual(copyBack(openHeldSync(bsd, dir), openHeldSync(lane, dir)), ["final.md"]);
});

import { moveAside } from "./held-dir.mjs";

test("P3 the hand-back filters to copyable names BEFORE the cap and copies final.md first: 70 directories and symlinks sorting ahead never crowd it out", () => {
  const dir = mkdtempSync(join(tmpdir(), "hb3-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"), out = join(dir, "out"); mkdirSync(bsd); mkdirSync(lane); writeFileSync(out, "x");
  for (let i = 0; i < 70; i++) { mkdirSync(join(bsd, `a-dir-${i}`)); symlinkSync(out, join(bsd, `b-link-${i}`)); }
  writeFileSync(join(bsd, "final.md"), "result");
  const names = copyBack(openHeldSync(bsd, dir), openHeldSync(lane, dir));
  assert.deepEqual(names, ["final.md"]);
});

test("P3 a reused lane seat dir moves its old hand-back aside into prev-<n>/, and the completion marker is written LAST: a wait on it never reads a stale result", async () => {
  const dir = mkdtempSync(join(tmpdir(), "done-"));
  const home = join(dir, "home"), bsd = join(dir, "bsd"), lane = join(dir, "lane"), sess = join(home, ".codex", "sessions", "2026", "11", "04"); mkdirSync(sess, { recursive: true }); mkdirSync(bsd); mkdirSync(lane);
  writeFileSync(join(lane, "final.md"), "STALE"); writeFileSync(join(lane, "ceiling.md"), "STALE-C");
  const laneHeld = openHeldSync(lane, dir);
  assert.deepEqual(moveAside(laneHeld).sort(), ["ceiling.md", "final.md"]);
  assert.equal(existsSync(join(lane, "final.md")), false);
  assert.equal(readFileSync(join(lane, "prev-1", "final.md"), "utf8"), "STALE");
  writeFileSync(join(lane, "final.md"), "STALE2");
  assert.deepEqual(moveAside(laneHeld), ["final.md"]); assert.ok(existsSync(join(lane, "prev-2", "final.md")), "a second run moves into prev-2");
  const bin = join(dir, "bin"); mkdirSync(bin); writeFileSync(join(bin, "codex"), "#!/bin/sh\necho FRESH > final.md\n", { mode: 0o755 });
  writeFileSync(join(bsd, "prompt.txt"), "SEAT-MARKER d\n\nb"); writeFileSync(join(bsd, "rollouts-before.json"), "[]");
  const held = openHeldSync(bsd, dir);
  await superviseSeat({ held, laneHeld, doneName: "done-abc", bsdPath: bsd, marker: "SEAT-MARKER d", home, ceiling: 1e9, mode: "read", rest: ["exec"], env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, HOME: home } }, { sleep: async () => {}, pollMs: 10 });
  const done = JSON.parse(readFileSync(join(lane, "done-abc"), "utf8"));
  assert.equal(done.finalMd, true); assert.ok(done.copied.includes("final.md"));
  assert.equal(readFileSync(join(lane, "final.md"), "utf8"), "FRESH\n");
  assert.ok(statSync(join(lane, "done-abc")).mtimeMs >= statSync(join(lane, "final.md")).mtimeMs, "the marker came after the hand-back");
  assert.equal(existsSync(bsd), false, "P2-4 the broker-owned seat dir is gone after the hand-back");
});

import { EventEmitter } from "node:events";

test("a codex that exits nonzero before any rollout matched reads setup-failed, not exited, and the marker names it", async () => {
  const dir = mkdtempSync(join(tmpdir(), "setupfail-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"); mkdirSync(bsd); mkdirSync(lane); mkdirSync(join(dir, "home", ".codex", "sessions"), { recursive: true });
  writeFileSync(join(bsd, "prompt.txt"), "SEAT-MARKER s\n\nb"); writeFileSync(join(bsd, "rollouts-before.json"), "[]");
  const held = openHeldSync(bsd, dir), laneHeld = openHeldSync(lane, dir);
  const fake = () => { const e = new EventEmitter(); e.pid = 4242; e.kill = () => {}; setImmediate(() => e.emit("exit", 1)); return e; };
  const verdict = await superviseSeat({ held, laneHeld, doneName: "done-x", bsdPath: bsd, marker: "SEAT-MARKER s", home: join(dir, "home"), ceiling: 1e9, mode: "read", rest: [] }, { spawn: fake, sleep: () => new Promise((r) => setTimeout(r, 1)), groupAlive: () => false, signal: () => {} });
  assert.equal(verdict, "setup-failed");
  const done = JSON.parse(readFileSync(join(lane, "done-x"), "utf8"));
  assert.equal(done.verdict, "setup-failed"); assert.equal(done.exitCode, 1);
});

test("a hand-back that throws part-way still writes the completion marker, naming the error and the names already copied", async () => {
  const dir = mkdtempSync(join(tmpdir(), "partial-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"); mkdirSync(bsd); mkdirSync(lane); mkdirSync(join(dir, "home", ".codex", "sessions"), { recursive: true });
  writeFileSync(join(bsd, "prompt.txt"), "SEAT-MARKER s\n\nb"); writeFileSync(join(bsd, "rollouts-before.json"), "[]"); writeFileSync(join(bsd, "final.md"), "ok");
  const held = openHeldSync(bsd, dir), laneHeld = openHeldSync(lane, dir);
  const fake = () => { const e = new EventEmitter(); e.pid = 4242; e.kill = () => {}; setImmediate(() => e.emit("exit", 0)); return e; };
  let armed = false;
  const broken = { ...held, at: (n = "") => { if (n === "" && armed) throw new Error("EIO listing the seat dir"); if (n === "") { armed = true; } return held.at(n); } };
  await superviseSeat({ held: broken, laneHeld, doneName: "done-y", marker: "SEAT-MARKER s", home: join(dir, "home"), ceiling: 1e9, mode: "read", rest: [] }, { spawn: fake, sleep: () => new Promise((r) => setTimeout(r, 1)), groupAlive: () => false, signal: () => {} });
  const done = JSON.parse(readFileSync(join(lane, "done-y"), "utf8")) ;
  assert.match(done.handbackError, /EIO listing the seat dir/); assert.equal(done.finalMd, false);
});

test("a supervision failure still leaves a completion marker: a thrown error before the child spawns writes supervisor-error", async () => {
  const dir = mkdtempSync(join(tmpdir(), "superr-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"); mkdirSync(bsd); mkdirSync(lane);
  const held = openHeldSync(bsd, dir), laneHeld = openHeldSync(lane, dir);
  await assert.rejects(superviseSeat({ held, laneHeld, doneName: "done-z", marker: "m", home: dir, ceiling: 1, mode: "read", rest: [] }, {}), /rollouts-before\.json/);
  assert.equal(JSON.parse(readFileSync(join(lane, "done-z"), "utf8")).verdict, "supervisor-error");
});

import { killGroup } from "./launch-codex.mjs";

test("SAFETY killGroup refuses every pgid that is not an integer above 1 (kill(-1) reaches every process the user owns; kill(-0) the caller's own group); CONTROL it kills a real detached group", async () => {
  for (const bad of [1, 0, -1, -5, NaN, undefined, null, 1.5, "7"]) assert.throws(() => killGroup(bad, 0), /killGroup refuses pgid/, `pgid ${String(bad)} refuses`);
  const { spawn } = await import("node:child_process");
  const kid = spawn("sleep", ["30"], { detached: true, stdio: "ignore" });
  await new Promise((r) => kid.once("spawn", r));
  const gone = new Promise((r) => kid.once("exit", (_c, sig) => r(sig)));
  killGroup(kid.pid, "SIGKILL");
  assert.equal(await gone, "SIGKILL", "a real group still dies");
});

test("SAFETY WITNESS: in the harness sources process.kill appears only inside killGroup; a fake pid never reaches a real signal (the 2026-11-04 kill(-1) class)", () => {
  const files = ["launch-codex.mjs", "seat-walls.mjs", "seat-broker.mjs", "commit-relay.mjs", "held-dir.mjs", "lane-state.mjs", "broker-root.mjs", "tree-export.mjs", "wall-test.mjs"];
  const offenders = [];
  for (const f of files) {
    const lines = readFileSync(new URL(`./${f}`, import.meta.url), "utf8").split("\n");
    let inGuard = false;
    lines.forEach((l, i) => {
      if (/^export function killGroup\(/.test(l)) inGuard = true;
      if (inGuard && /^}/.test(l)) inGuard = false;
      if (/process\.kill\(/.test(l) && !inGuard) offenders.push(`${f}:${i + 1} ${l.trim().slice(0, 80)}`);
    });
  }
  assert.deepEqual(offenders, []);
  // KNOWN POSITIVE: the scan reads a planted unguarded kill
  const planted = ["  try { process.kill(-child.pid, 'SIGKILL'); } catch {}"];
  assert.ok(planted.some((l) => /process\.kill\(/.test(l)), "the pattern sees a planted kill");
});

test("SAFETY no test fake in this file carries pid 0 or 1: a fake child's pid is 4242-style, and every supervisor test injects its signal", () => {
  const whole = readFileSync(new URL("./launch-codex.test.mjs", import.meta.url), "utf8");
  const src = whole.slice(0, whole.indexOf("test(\"SAFETY no test fake")).split("\n");
  const bad = src.map((l, i) => [i + 1, l]).filter(([, l]) => /\b(e\.pid|pid:)\s*=?\s*[01]\b(?!\d)/.test(l) && !/SAFETY/.test(l) && !/bad of/.test(l));
  assert.deepEqual(bad.map(([i, l]) => `${i} ${l.trim().slice(0, 70)}`), []);
});

// ======================= Terra round 7 =======================
import { checkBrokerRoot } from "./broker-root.mjs";

test("P3 a BUILD worktree outside ~/.lares-scratch refuses (the house law), and a granted root that is an ancestor of the fixed root refuses; CONTROL passes", () => {
  const w = world();
  const outside = join(w.home, "outside-wt"); mkdirSync(outside);
  refuses(w, { mode: "build", worktree: outside }, /builder worktree must sit under/);
  assert.ok(preflight(ask(w), w.readers), "CONTROL a worktree under scratch passes");
  const home = realpathSync(w.home), root = join(home, ".local/state/lares-broker");
  for (const ancestor of [home, join(home, ".local"), join(home, ".local/state")]) assert.throws(() => checkBrokerRoot(root, { realHome: home, guarded: [ancestor] }), /must sit outside/, `ancestor ${ancestor} refuses`);
  assert.doesNotThrow(() => checkBrokerRoot(root, { realHome: home, guarded: [join(home, ".lares-scratch/lane/wt")] }));
});

const bareSeat = () => {
  const dir = mkdtempSync(join(tmpdir(), "fin-")); const bsd = join(dir, "bsd"), lane = join(dir, "lane"), home = join(dir, "home");
  mkdirSync(bsd); mkdirSync(lane); mkdirSync(join(home, ".codex", "sessions"), { recursive: true });
  writeFileSync(join(bsd, "prompt.txt"), "SEAT-MARKER f\n\nb"); writeFileSync(join(bsd, "rollouts-before.json"), "[]");
  return { dir, bsd, lane, home, held: openHeldSync(bsd, dir), laneHeld: openHeldSync(lane, dir) };
};
const fakeChild = (code) => () => { const e = new EventEmitter(); e.pid = 4242; e.kill = () => {}; setTimeout(() => e.emit("exit", code), 5); return e; };
const sleep1 = () => new Promise((r) => setTimeout(r, 1));
const doneOf = (S, name) => JSON.parse(readFileSync(join(S.lane, name), "utf8"));

test("P2 EVERY exit path writes the FULL marker (verdict, exitCode, copied, finalMd, handbackError, error, kept) and removes the broker seat dir: a throw, a clean exit; CONTROL fields all present", async () => {
  const keys = ["copied", "error", "exitCode", "finalMd", "handbackError", "kept", "verdict"];
  { // a throw before the child spawns
    const S = bareSeat(); rmSync(join(S.bsd, "rollouts-before.json"));
    await assert.rejects(superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-t", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1, mode: "read", rest: [] }, {}), /rollouts-before/);
    const d = doneOf(S, "done-t");
    assert.deepEqual(Object.keys(d).sort(), keys); assert.equal(d.verdict, "supervisor-error"); assert.match(d.error, /rollouts-before/); assert.equal(d.kept, null);
    assert.equal(existsSync(S.bsd), false, "the broker seat dir is removed on a throw");
  }
  { // a clean exit
    const S = bareSeat(); writeFileSync(join(S.bsd, "final.md"), "ok");
    const v = await superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-c", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1e9, mode: "read", rest: [] }, { spawn: fakeChild(0), sleep: sleep1, groupAlive: () => false, signal: () => {} });
    const d = doneOf(S, "done-c");
    assert.equal(v, "exited"); assert.deepEqual(Object.keys(d).sort(), keys); assert.equal(d.finalMd, true); assert.equal(d.exitCode, 0);
    assert.equal(existsSync(S.bsd), false);
  }
  { // a held question reaches the record after the marker; a refusal leaves the files and verdict intact
    const S = bareSeat(); const calls = [];
    writeFileSync(join(S.lane, "brief.tid"), "brief"); writeFileSync(join(S.lane, "prompt.txt"), "prompt");
    writeFileSync(join(S.bsd, "final.txt"), 'answer\n<<~ set lares=`yield` drift-ward=`ask the operator` ooda-ha=`closed 0↺ -> open 1φ◇:choice` from=`lar:///a.b.c` to=`?`>>');
    const door = (args) => { assert.ok(existsSync(join(S.lane, "done-q"))); calls.push(args); if (args[0] === "put") throw new Error("door refused"); return { ok: true }; };
    const v = await superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-q", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1e9, mode: "read", rest: [], work: "work-title", seat: "pet#1" }, { spawn: fakeChild(0), sleep: sleep1, groupAlive: () => false, signal: () => {}, door });
    assert.equal(v, "exited");
    assert.equal(calls[0][0], "put"); assert.ok(calls[0].includes("tag-add=work/question"));
    assert.deepEqual(calls[1], ["msg", "stream=pet#1", "to=lares-alpha#00001", "about=work-title", "note=ask the operator", "json=true"]);
    assert.match(readFileSync(join(S.lane, "run.log"), "utf8"), /door refused/);
    assert.ok(existsSync(join(S.lane, "brief.tid"))); assert.ok(existsSync(join(S.lane, "prompt.txt"))); assert.ok(existsSync(join(S.lane, "final.txt")));
    assert.match(readFileSync(join(S.lane, "final.tid"), "utf8"), /title: work-title#\/hand-back\/pet#1\ntype: text\/vnd.tiddlywiki\n\nanswer/);
  }
  { // a closed hand-back appends without a question tag or message
    const S = bareSeat(); const calls = [];
    writeFileSync(join(S.lane, "brief.tid"), "brief"); writeFileSync(join(S.lane, "prompt.txt"), "prompt");
    writeFileSync(join(S.bsd, "final.txt"), 'done\n<<~ set lares=`yield` drift-ward=`check` ooda-ha=`closed 1↺` from=`lar:///a.b.c` to=`?`>>');
    await superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-c", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1e9, mode: "read", rest: [], work: "work-title", seat: "pet#1" }, { spawn: fakeChild(0), sleep: sleep1, groupAlive: () => false, signal: () => {}, door: (args) => { calls.push(args); return { ok: true }; } });
    assert.equal(calls.length, 1); assert.match(calls[0].find((a) => a.startsWith("append=")), /!!! Hand-back \(pet#1\)\n\ndone/);
    assert.ok(!calls[0].includes("tag-add=work/question"));
    assert.equal(existsSync(join(S.lane, "final.txt")), false);
    assert.equal(existsSync(join(S.lane, "final.tid")), false);
    assert.equal(existsSync(join(S.lane, "brief.tid")), false); assert.equal(existsSync(join(S.lane, "prompt.txt")), false);
  }
});

test("P2 an UNSTOPPED seat (its group still lives) keeps its broker dir, names it in the full marker, and copies nothing back; once the group is gone the dir is removed", async () => {
  const S = bareSeat(); writeFileSync(join(S.bsd, "final.md"), "partial");
  const v = await superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-u", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1e9, mode: "read", rest: [] }, { spawn: fakeChild(0), sleep: sleep1, groupAlive: () => true, signal: () => {}, groupPolls: 2, pollMs: 1 });
  assert.equal(v, "unstopped");
  const d = doneOf(S, "done-u");
  assert.equal(d.verdict, "unstopped"); assert.equal(d.kept, S.bsd); assert.deepEqual(d.copied, []);
  assert.equal(existsSync(join(S.bsd, "final.md")), true, "nothing alive loses its cwd");
  assert.equal(existsSync(join(S.lane, "final.md")), false, "no hand-back while the group lives");
});

test("P2 a running seat's output has a live bound: a seat dir over the cap is stopped with verdict size-ceiling and named; CONTROL under the cap exits normally", async () => {
  const S = bareSeat();
  let kid; const sig = [];
  const v = await superviseSeat({ held: S.held, laneHeld: S.laneHeld, doneName: "done-s", bsdPath: S.bsd, marker: "m", home: S.home, ceiling: 1e9, mode: "read", rest: [], maxBytes: 1000, graceTicks: 1, hardTicks: 1 }, {
    spawn: () => { kid = new EventEmitter(); kid.pid = 4242; kid.kill = () => {}; setTimeout(() => writeFileSync(join(S.bsd, "run.log"), Buffer.alloc(5000, 65)), 1); return kid; },
    sleep: () => new Promise((r) => setTimeout(r, 15)), groupAlive: () => false,
    signal: (neg, s) => { sig.push(s); if (s === "SIGTERM") setTimeout(() => kid.emit("exit", 143), 1); },
  });
  assert.equal(v, "size-ceiling");
  assert.equal(doneOf(S, "done-s").verdict, "size-ceiling");
  assert.ok(sig.includes("SIGTERM"));
  const S2 = bareSeat();
  const v2 = await superviseSeat({ held: S2.held, laneHeld: S2.laneHeld, doneName: "done-n", bsdPath: S2.bsd, marker: "m", home: S2.home, ceiling: 1e9, mode: "read", rest: [], maxBytes: 1e6 }, { spawn: fakeChild(0), sleep: sleep1, groupAlive: () => false, signal: () => {} });
  assert.equal(v2, "exited");
});


test("lead law permits an event wait for its own receipt, bounded for a dead broker; seat waits stay outside", () => {
  const law = leadLaw();
  assert.match(law, /own.*res-<id>\.json.*same step/);
  assert.match(law, /event wait.*file.*appear/);
  assert.match(law, /tools\/wait-receipt\.mjs/);
  assert.match(law, /\/\/ LIVENESS:.*broker.*died/);
  assert.doesNotMatch(law, /read its.*on your next step/);
  assert.match(law, /never poll.*seat/);
  const canon = readFileSync(new URL('../bags/lares/ha.ka.ba/lares/docs/pono/seat-harness.mem', import.meta.url), 'utf8');
  const broker = canon.split('<<~ ahu slot=`#/the-broker`>>')[1].split('<<~/ahu>>')[0];
  assert.match(broker, /own.*res-<id>.*same step/);
  assert.match(broker, /event wait.*LIVENESS:.*broker.*died/);
});

test("RED: the pool refuses two newer recordless rollouts; CONTROL one skip and newest record", () => {
  const home = mkdtempSync(join(tmpdir(), "pool-bound-"));
  const dir = join(home, ".codex", "sessions"); mkdirSync(dir, { recursive: true });
  for (const [name, time, line] of [["old", 1000, rate(40)], ["new", 2000, '{}'], ["newest", 3000, '{}']]) {
    const file = join(dir, `rollout-${name}.jsonl`); writeFileSync(file, line); utimesSync(file, time, time);
  }
  const readers = realReaders(home);
  assert.throws(() => readers.rolloutLines(), /pool.*more than one.*rollout/i);
  rmSync(join(dir, 'rollout-newest.jsonl'));
  assert.equal(readPool(readers.rolloutLines()).windows[0].used, 40);
  writeFileSync(join(dir, 'rollout-new.jsonl'), rate(85));
  assert.equal(readPool(readers.rolloutLines()).windows[0].used, 85, 'a newest below-floor reading never falls back');
  rmSync(home, { recursive: true, force: true });
});


test("canary targets this checkout, and launcher header explains the broker copy and completion marker", () => {
  const brief = canaryBrief();
  assert.ok(brief.includes(fileURLToPath(new URL("./launch-codex.mjs", import.meta.url))));
  for (const path of brief.match(/Read (\S+) in 40-line/g) ?? []) assert.ok(existsSync(path.slice(5, -11)), path);
  const header = readFileSync(fileURLToPath(new URL("./launch-codex.mjs", import.meta.url)), "utf8").split("*/")[0];
  assert.match(header, /done-<uuid>/);
  assert.match(header, /only.*brief\.md/i);
  assert.match(header, /in place/i);
});

test("relaunch replaces an older law even when the seat changes mode", () => {
  const law = seatLaw(readFileSync(CANON, "utf8"));
  const result = appendSeatLaw("# brief\nwork\n\n## LEAD LAW (old)\nold rule\n", law);
  assert.doesNotMatch(result, /old rule|## LEAD LAW/);
  assert.ok(result.includes(law));
});

// ======================= the ruled burn (seat-harness#/the-spend-guard spend table; operator ruling 2026-11-05) =======================
const WINDOW = 1793791489; // the rate() fixture's resets_at
const withRows = (rows) => readFileSync(SPEND, "utf8").replace(/^ruling .*$/m, rows);
const tableWorld = (rows, over = {}) => { const w = world(); return { w, readers: { ...w.readers, spendCarrier: () => withRows(rows), ...over } }; };

test("RULED 1 a ruling row for the current window lifts the limits for every mode and names itself", () => {
  const { w, readers } = tableWorld(`ruling 2026-11-05 window=${WINDOW} max-used=100 floor=0`);
  const at95 = { ...readers, rolloutLines: () => [rate(95)] };
  for (const mode of ["build", "lead", "research", "read"]) assert.match(preflight(ask(w, { mode }), at95).pool, new RegExp(`RULED \\(2026-11-05, window ${WINDOW}\\): limits max-used=100 floor=0`));
  refuses(w, {}, /window exhausted/, { ...readers, rolloutLines: () => [rate(100)] });
});

test("RULED 2 the same row for another window, or pending, applies nothing: the defaults hold", () => {
  for (const win of [WINDOW + 1, "pending"]) {
    const { w, readers } = tableWorld(`ruling 2026-11-05 window=${win} max-used=100 floor=0`);
    warns(w, {}, /at or below its 10% floor/, { ...readers, rolloutLines: () => [rate(95)] });
    warns(w, { mode: "lead" }, /at or below its 10% floor/, { ...readers, rolloutLines: () => [rate(95)] });
    assert.doesNotMatch(preflight(ask(w), { ...readers, rolloutLines: () => [rate(40)] }).pool, /RULED/);
  }
});

test("RULED 3 a malformed or unreadable table refuses by name", () => {
  const w = world();
  const doc = readFileSync(SPEND, "utf8");
  const cases = [
    doc.replace(/^```spend-limits[\s\S]*?^```$/m, ""),
    doc.replace("default build max-used=90 floor=10\n", ""),
    doc.replace("default build max-used=90 floor=10\n", "default build max-used=90 floor=10\ndefault build max-used=90 floor=10\n"),
    doc.replace("default lead max-used=90", "default lead max-used=150"),
    doc.replace("default lead max-used=90", "default lead max-used=90 extra=1"),
    doc.replace(/^ruling .*$/m, "ruling 2026-11-05 window=9 max-used=100 floor=0\nruling 2026-11-06 window=9 max-used=100 floor=0"),
    doc.replace(/^ruling .*$/m, "ruling not-a-date window=9 max-used=100 floor=0"),
    doc.replace(/^ruling .*$/m, "ruling 2026-11-05 window=0 max-used=100 floor=0"),
  ];
  for (const c of cases) refuses(w, {}, /spend table/, { ...w.readers, spendCarrier: () => c });
  refuses(w, {}, /spend table unreadable/, { ...w.readers, spendCarrier: () => null });
  refuses(w, {}, /spend table unreadable/, { ...w.readers, spendCarrier: undefined });
});

test("RULED 4 an unreadable pool and gpt-6-sol still refuse under a ruling row", () => {
  const { w, readers } = tableWorld(`ruling 2026-11-05 window=${WINDOW} max-used=100 floor=0`);
  refuses(w, {}, /unreadable.*twice/s, { ...readers, rolloutLines: () => [] });
  refuses(w, { model: "gpt-6-sol" }, /gpt-6-sol never launches/, readers);
});

test("RULED 5 CONTROL no ruling row: the defaults stand, and the shipped table equals today's limits", () => {
  const { w, readers } = tableWorld("");
  for (const mode of ["build", "lead", "research"]) {
    warns(w, { mode }, /at or below its 10% floor/, { ...readers, rolloutLines: () => [rate(90)] });
    assert.deepEqual(preflight(ask(w, { mode }), { ...readers, rolloutLines: () => [rate(89.9)] }).warnings, []);
  }
  assert.ok(preflight(ask(w, { mode: "read" }), { ...readers, rolloutLines: () => [rate(95)] }));
  const lowered = { ...readers, spendCarrier: () => withRows("").replace("default build max-used=90", "default build max-used=60") };
  warns(w, {}, /used 65\.0%, past the build seat's 60% used ceiling; the build seat launches anyway/, { ...lowered, rolloutLines: () => [rate(65)] });
  const t = parseSpendTable(readFileSync(SPEND, "utf8"));
  assert.deepEqual(t.defaults, { lead: { maxUsed: 90, floor: 10 }, build: { maxUsed: 90, floor: 10 }, research: { maxUsed: 90, floor: 10 }, read: { maxUsed: 100, floor: 0 } });
  assert.deepEqual(t.rulings.map((r) => [r.date, r.window]), [["2026-11-05", null]]);
  assert.equal(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "launch-codex.mjs"), "utf8").includes("LARES_CODEX_BURN"), false);
});
