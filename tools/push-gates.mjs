#!/usr/bin/env node
/**
 * push-gates — THE CHEAP GATES, ONE CALL, BEFORE A BENCH PUSH. Each gate below calls a check the tree already
 * carries (a witness under tools/, or one named vitest file); this script holds no check of its own. Every gate
 * runs past a red one, each prints one line (name, pass or fail, seconds), and the exit reads 1 when any failed. The gates
 * share nothing, so up to four run side by side, longest first; the lines print in table order once all have ended.
 *
 *   node tools/push-gates.mjs                 every gate, in table order
 *   node tools/push-gates.mjs --only a,b      the named gates alone
 *   node tools/push-gates.mjs --list          the gates and the command each one calls
 *   node tools/push-gates.mjs --verbose       one gate at a time, its own output streaming through (a red gate prints its tail either way)
 *
 * The wider roster stays with `bash tools/witness-all.sh --fast`; the whole suites, the e2e sets and the image build
 * stay with the floor, the landing and CI. `seal` reads the built memetic-frame package and names its build when
 * the bench lacks one.
 */
import { spawn } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const witness = (name) => ["bash", [`tools/${name}.sh`]];
const vitestFile = (pkg, file) => ["pnpm", ["--filter", pkg, "exec", "vitest", "run", file, "--maxWorkers=1"]];

/** name · what a red one caught on trunk · the command. Table order runs cheapest first. */
export const GATES = [
  ["speech", "a copula in a line the system speaks", ...witness("speech-ward-witness")],
  ["evergreen", "a retired word in a test, a comment that narrates history", ...witness("evergreen-boundary-witness")],
  ["blur", "a database word standing for a tiddler, a record or an entry", ...witness("row-blur-witness")],
  ["image", "an image COPY naming a path the tree lacks", ...witness("image-copies-witness")],
  ["seal", "a carrier whose block check misses its body", ...witness("bcc-witness")],
  ["typecheck", "a type error in package source", ...witness("typecheck-witness")],
  ["typecheck-tests", "a test type error above its package's ceiling", ...witness("typecheck-tests-witness")],
  ["edges", "a carrier edge that answers nowhere", ...vitestFile("@lararium/tw5", "tests/carrier-edges.test.ts")],
  ["corpus", "a carrier off its rendered bytes", ...vitestFile("@lararium/node", "tests/seed-fixed-point-corpus.test.ts")],
];

/** How many gates run at once. */
const HANDS = 4;

async function main(argv) {
  const verbose = argv.includes("--verbose");
  const at = argv.indexOf("--only");
  const only = at < 0 ? null : String(argv[at + 1] ?? "").split(",").filter(Boolean);
  const unknown = (only ?? []).filter((name) => !GATES.some(([gate]) => gate === name));
  if (unknown.length) { console.error(`push-gates: no gate named ${unknown.join(", ")} (--list names them)`); return 2; }
  const chosen = GATES.filter(([name]) => !only || only.includes(name));
  if (argv.includes("--list")) { for (const [name, catches, cmd, args] of chosen) console.log(`${name.padEnd(16)} ${catches}\n${" ".repeat(17)}${cmd} ${args.join(" ")}`); return 0; }
  const ended = new Map(), waiting = [...chosen].reverse();   // the table runs cheapest first, so its tail holds the longest
  const run = (cmd, args) => new Promise((done) => {
    const began = Date.now();
    let said = "";
    const child = spawn(cmd, args, { cwd: ROOT, stdio: verbose ? "inherit" : ["ignore", "pipe", "pipe"] });
    const end = (ok) => done({ ok, said, seconds: ((Date.now() - began) / 1000).toFixed(1) });
    for (const stream of [child.stdout, child.stderr]) stream?.setEncoding("utf8").on("data", (chunk) => { said += chunk; });
    child.once("error", (error) => { said += error.message; end(false); });
    child.once("close", (code) => end(code === 0));
  });
  const hand = async () => { for (let gate; (gate = waiting.shift());) ended.set(gate[0], await run(gate[2], gate[3])); };
  await Promise.all(Array.from({ length: verbose ? 1 : HANDS }, hand));
  const red = [];
  for (const [name] of chosen) {
    const { ok, said, seconds } = ended.get(name);
    console.log(`${name.padEnd(16)} ${ok ? "pass" : "FAIL"}  ${seconds.padStart(6)}s`);
    if (ok) continue;
    red.push(name);
    if (!verbose) console.log(said.trimEnd().split("\n").slice(-12).map((line) => `    ${line}`).join("\n"));
  }
  console.log(red.length ? `push-gates: ${red.length} of ${chosen.length} red (${red.join(", ")})` : `push-gates: all ${chosen.length} green`);
  return red.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
