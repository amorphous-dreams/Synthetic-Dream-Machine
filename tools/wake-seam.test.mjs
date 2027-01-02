/**
 * wake-seam.test — THE JOINT TEST (wake.speaks.the-nouns #2, trued by wake.burns.into-the-stream): an owed stream kilo places
 * (`placePass`, from the built plugin) fed through each keeper's plan reads a launch. An owed act rests as its own stream tiddler
 * breathing `owed`, its fields its needs (lar:///ha.ka.ba/memory/rulings/an-owed-act-is-a-stream-tiddler); kilo writes no wake
 * record: it lays `place` and the msg fields ONTO THE OWED STREAM itself (lar:///ha.ka.ba/memory/rulings/the-shrine-carries-the-lifecycle). Here that
 * stream lands as the vessel projects it (a `.tid` header), the forge's `askOf` and the porch's `porchAskOf` read it, and each
 * launch plans the one line spoken from the stream: its address, the realm the keeper hears leading it. No body starts: the
 * forge runs dry, the porch spawns a fake.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { placePass } from "../packages/lararium-tw5/dist/kilo-place.js";
import { answer, askOf } from "./forge-launch.mjs";
import { tidFields } from "./shore-hand.mjs";
import { porchAskOf } from "./agathodaemon-lanai.mjs";
import { launchPorch } from "./porch-launch.mjs";
import { turnOf } from "./body-wake.mjs";
import { launchPlan, run } from "./summon-launch.mjs";
import { wakeOfLine } from "../packages/lararium-mesh/src/wake-line.ts";

const SHRINE = "lar:///ha.ka.ba/shrine/spirit/ferry";
const STREAM = `${SHRINE}/bridge.reads.far-bank`;

/** A shipped place record read as its header fields, as kilo's own suite reads it. */
function place(slug) {
  const text = readFileSync(new URL(`../packages/lararium-tw5/tiddlers-lararium/place-${slug}.tid`, import.meta.url), "utf8");
  const [header, body] = text.split(/\r?\n\r?\n/, 2);
  const fields = { text: body ?? "" };
  for (const line of header.split(/\r?\n/)) { const i = line.indexOf(": "); fields[line.slice(0, i)] = line.slice(i + 2); }
  return fields;
}

/** One kilo pass over a house holding the two places and the owed streams; answers each stream it placed, as the shore projects it. */
function kiloWakes(...owed) {
  const store = new Map([place("herm-lanai"), place("forge-node"), ...owed].map((f) => [f.title, { ...f }]));
  const wiki = { get: (t) => store.get(t), put: (f) => store.set(f.title, { ...f }), remove: (t) => store.delete(t), titles: (p) => [...store.keys()].filter((t) => t.startsWith(p)).sort() };
  const { woke } = placePass(wiki);
  // The vessel projects the record as a `.tid` header; the keepers read it back off the shore as fields.
  return woke.map((title) => tidFields(`${Object.entries(store.get(title)).filter(([k]) => k !== "text").map(([k, v]) => `${k}: ${v}`).join("\n")}\n\n${store.get(title).text ?? ""}`));
}

const quiet = { exited: undefined };
const ADDRESS = `lar://forge/${STREAM.slice("lar:///".length)}`;

test("an owed stream kilo places at the forge reads a launch: the forge speaks the line from the stream and cuts its bench", async () => {
  const [wake] = kiloWakes({ title: STREAM, text: "Read the far bank.", breath: "owed", cap: "claude-cli", "need-shell": "yes", "need-toolchain": "git", place: "forge-node" });
  assert.equal(wake.title, STREAM, "the msg lands on the owed stream itself, never a wake record");
  assert.deepEqual([wake["msg-to"], wake.listenable, wake.subscribable, wake.place, wake.breath, wake.act], [STREAM, "owed", "om", "forge-node", "owed", undefined]);
  const open = askOf(wake);
  assert.equal(open.kind, "launch");
  assert.deepEqual(open.ask, { cap: "claude-cli", prompt: `lares spirit om ferry stream=${ADDRESS}`, cwd: "/home/forge", model: null, log: null, branch: "bench/ferry/bridge.reads.far-bank" });
  let cut = null;
  const receipt = await answer({ ...open.ask, breath: ADDRESS }, (args, deps) => run([...args, "dry-run=true"], deps), async () => ({ ok: true }), async (branch) => { cut = branch; return "/tmp"; }, quiet);
  assert.equal(receipt.ok, true, JSON.stringify(receipt));
  assert.equal(cut, "bench/ferry/bridge.reads.far-bank");
  // ONE CARD (lar:///ha.ka.ba/lares/templates/waking-card): the turn ends on the line, byte for byte, and a reader reads it back off that last line; its om renders the card.
  const prompt = receipt.turn;
  assert.equal(prompt, turnOf("claude-cli", `lares spirit om ferry stream=${ADDRESS}`));
  assert.equal(prompt.split("\n").at(-1), `lares spirit om ferry stream=${ADDRESS}`);
  assert.equal(wakeOfLine(prompt.split("\n").at(-1))?.pet, "ferry");
  // THE CARD RIDES THE LAUNCH: where the launcher read the card, the same ask carries it whole and the line still ends the turn.
  const card = "! Waking card ~ ferry\n\nread the far bank";
  const carded = launchPlan({ cap: "claude-cli", prompt: open.ask.prompt, card });
  const turn = carded.turn;
  assert.ok(turn.includes(card) && turn.split("\n").at(-1) === open.ask.prompt, "the card rides whole, the one line closes");
});

test("the page one msg wakes finds its room by its work: read on the lanai, change on a bench of its own, no place spoken", () => {
  // The fields `lares msg to=<pet>/<bearing> work=… model=…` leaves (lar:///engine.msg.wakes#/act), and nothing else.
  const page = (work) => ({ title: STREAM, text: "Read the far bank.", breath: "owed", work, cap: "claude-cli", model: "claude-sonnet-5-6", "msg-from": "hand" });
  const [read] = kiloWakes(page("read")), [change] = kiloWakes(page("change"));
  assert.deepEqual([read.place, change.place], ["herm-lanai", "forge-node"]);
  const porch = porchAskOf(read).ask, forge = askOf(change).ask;
  assert.deepEqual([porch.prompt, porch.model, porch.doorsOnly], [`lares spirit om ferry stream=${ADDRESS}`, "claude-sonnet-5-6", true]);
  assert.deepEqual([forge.prompt, forge.model, forge.branch], [`lares spirit om ferry stream=${ADDRESS}`, "claude-sonnet-5-6", "bench/ferry/bridge.reads.far-bank"]);
});

test("two owed streams take two benches, each named by its own title; a `# owed ·` line in #/intent owes nothing", () => {
  const owed = (bearing) => ({ title: `${SHRINE}/${bearing}`, text: "the work", breath: "owed", place: "forge-node" });
  const wakes = kiloWakes(owed("crates.ship.out"), owed("nets.mend.whole"), { title: `${SHRINE}#/intent`, text: "# owed · ''Swim.'' place=forge-node" });
  assert.deepEqual(wakes.map((w) => w.title).sort(), [`${SHRINE}/crates.ship.out`, `${SHRINE}/nets.mend.whole`]);
  assert.deepEqual(wakes.map((w) => askOf(w).ask.branch).sort(), ["bench/ferry/crates.ship.out", "bench/ferry/nets.mend.whole"]);
  for (const w of wakes) assert.equal(askOf(w).ask.prompt, `lares spirit om ferry stream=lar://forge/${w.title.slice("lar:///".length)}`);
});

test("an owed stream kilo places on the herm lanai reads a porch launch: doors-only, the default cap, the line from the stream, its own room", async (t) => {
  const [wake] = kiloWakes({ title: STREAM, text: "Read the far bank.", breath: "owed", "need-web": "yes" });
  assert.equal(wake.place, "herm-lanai");
  assert.equal(askOf(wake), null, "the forge leaves the lanai its own");
  const open = porchAskOf(wake);
  assert.deepEqual([open.ask.cap, open.ask.prompt, open.ask.doorsOnly, open.ask.breath], ["claude-cli", `lares spirit om ferry stream=${ADDRESS}`, true, ADDRESS]);
  // The plan the porch takes reads the stream's address as its breath.
  assert.equal(launchPlan({ cap: open.ask.cap, prompt: open.ask.prompt, breath: open.ask.breath, doorsOnly: true }).breath, ADDRESS);
  const root = await mkdtemp(join(tmpdir(), "wake-seam-")); t.after(() => rm(root, { recursive: true, force: true }));
  const auth = join(root, "host-auth"); await writeFile(auth, "secret");
  let spawned = null;
  const spawn = (bin, argv, options) => { const child = new EventEmitter(); child.pid = 9; spawned = { bin, argv, options }; return child; };
  const r = await launchPorch(open.ask, { house: root, authFile: auth, spawn, card: async () => null, put: async () => {} });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(spawned.bin, "claude");
  assert.ok(r.body.endsWith(`ferry-bridge.reads.far-bank-${createHash("sha256").update(ADDRESS).digest("hex").slice(0, 16)}`), r.body);
  r.child.emit("exit", 0, null);
  await r.finished;
});
