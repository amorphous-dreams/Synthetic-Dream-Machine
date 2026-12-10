// THE IMAGE WALK WAITS ON EVENTS (clocks yield to events, L5 13b): a command's own close settles it, a frame wait settles
// on its frame or on the aho's exit, a log wait on its line or the follower's close. No bound kills, no pace re-reads.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LEG = join(ROOT, "tools/rite-walk/image-leg.mjs");
const { ahoSession, followToLine, untilReads } = await import("./rite-walk/image-leg.mjs");

test("RED the image leg and the walker arm no timer: no sleep, no bound option, no timed kill", () => {
  for (const path of [LEG, join(ROOT, "tools/rite-walk.mjs")]) {
    const text = readFileSync(path, "utf8");
    assert.doesNotMatch(text, /setTimeout|setInterval|\bsleep\b/, path);
    assert.doesNotMatch(text, /\btimeout: |timeout = |timedOut|124/, path);
  }
  const leg = readFileSync(LEG, "utf8");
  assert.match(leg, /"--timeout", "20"/, "Docker's own stop grace stays");
  assert.doesNotMatch(leg, /for \(let i = 0; i < \d+/, "no counted look decides");
});

// A stand-in aho: it says one event per stdin line `say <event>`, answers `tools/call` only after `answer`, exits on `exit`.
const AHO = `
const rl = require("node:readline").createInterface({ input: process.stdin });
const held = [];
rl.on("line", (line) => {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.method === "say") { process.stderr.write("aho: " + m.params.event + " generation=1 pending=0\\n"); process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: m.id, result: {} }) + "\\n"); }
  else if (m.method === "exit") process.exit(0);
  else if (m.method === "hold") held.push(m.id);
  else process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: m.id, result: { ok: true } }) + "\\n");
});
rl.on("close", () => process.exit(0));
`;

test("RED an event wait settles on its event, and a wait still standing settles null at the aho's exit", async () => {
  const seat = ahoSession(["-e", AHO], process.env);
  const from = performance.now();
  const waiting = seat.event((e) => e.event === "child-standing", from);
  await seat.request("say", { event: "child-down" });
  await seat.request("say", { event: "child-standing" });
  assert.equal((await waiting).event, "child-standing");
  // An event already heard answers at once.
  assert.equal((await seat.event((e) => e.event === "child-down", from)).event, "child-down");
  const never = seat.event((e) => e.event === "vessel-opened", performance.now());
  const held = seat.request("hold");
  seat.send("exit");
  assert.equal(await never, null);
  assert.equal((await held).msg, null);
  assert.equal(seat.alive(), false);
  assert.equal(await seat.event(() => false, 0), null, "a wait asked after the exit answers null at once");
  assert.equal((await seat.request("anything")).msg, null);
});

test("RED close ends the client's stream and waits for the aho's own exit", async () => {
  const seat = ahoSession(["-e", AHO], process.env);
  assert.deepEqual((await seat.request("ping")).msg.result, { ok: true });
  const flight = seat.send("hold");
  await flight.flushed;
  await seat.close();
  assert.deepEqual(seat.exit(), { code: 0, signal: null });
  assert.equal((await flight.answer).msg, null);
});

test("RED a followed log answers at its line and ends the follower; a follower that closes without it reads empty", async () => {
  const late = `process.stdout.write("warming\\n"); process.stdin.resume(); setImmediate(() => process.stdout.write("[pulama] standing unlit\\n")); process.on("SIGTERM", () => process.exit(0));`;
  const heard = await followToLine(process.execPath, ["-e", late], "standing unlit");
  assert.equal(heard.line, "[pulama] standing unlit");
  const closed = await followToLine(process.execPath, ["-e", `console.error("fell over")`], "standing unlit");
  assert.equal(closed.line, "");
  assert.match(closed.said, /fell over/);
});

test("RED the read waits for the aho's word that something moved: one refusal, one event, one more read", async () => {
  const answers = [{ result: { isError: true, content: [{ text: "hearth-sleeps: the vessel stands down" }] } }, { result: { content: [{ text: "ok" }] } }];
  let asked = 0, move = null, alive = true;
  const seat = {
    request: async () => ({ msg: answers[asked++], ms: 0 }),
    event: () => new Promise((settle) => { move = settle; }),
    alive: () => alive,
  };
  const reading = untilReads(seat, {}, async () => { throw new Error("no dial expected"); });
  await new Promise((settle) => setImmediate(settle));
  assert.equal(asked, 1, "no pace re-reads while nothing moved");
  move({ event: "child-standing" });
  const back = await reading;
  assert.equal(back.ok, true);
  assert.equal(asked, 2);
  assert.deepEqual(back.seen.map((s) => s.answer), ["hearth-sleeps: the vessel stands down", "ok"]);

  // A locked vessel takes the dial once; an aho that exits ends the wait as a failure.
  asked = 0; let dials = 0;
  answers.splice(0, 2, { result: { isError: true, content: [{ text: "vessel-locked" }] } }, { result: { isError: true, content: [{ text: "hearth-sleeps" }] } });
  const falling = untilReads(seat, {}, async () => { dials += 1; });
  await new Promise((settle) => setImmediate(settle));
  await new Promise((settle) => setImmediate(settle));
  assert.equal(dials, 1);
  move(null);
  assert.equal((await falling).ok, false);
});
