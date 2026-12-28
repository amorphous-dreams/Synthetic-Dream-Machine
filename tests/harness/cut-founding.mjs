// cut-founding — A HARD STOP AT A NAMED FILE, for the scratch foundings a suite runs (`e2e/a-cut-founding-finds-its-way.test.ts`).
//
// A person's founding stops where the power fails, never where a test throws. This module loads ahead of the `lares` CLI
// (`node --import`) and kills its own process with SIGKILL as the file a suite names comes to rest: no `finally` runs, no buffer
// drains, no hold gets released. It acts only under a root the harness staged (`.lar-test-scratch`).
//
//   LAR_CUT_TRACE=<file>   writes each file that comes to rest under the root, one line each, in order
//   LAR_CUT_AT=<pattern>   the file the stop waits for (a RegExp over the path under the root)
//   LAR_CUT_NTH=<n>        which of its landings (1 where unset)
//   LAR_CUT_WHEN=half      stops with half the bytes written, as a full disk leaves them; `after` (where unset) stops with all at rest
//   LAR_CUT_CARD=<code>    the face card the person types back; with none, only a new card can answer
import fs from "node:fs";
import { appendFileSync, existsSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { join, relative } from "node:path";

const root = process.argv.find((x) => x.startsWith("root="))?.slice(5) ?? process.env.LAR_ROOT;
const founding = process.argv.includes("found");
// A vessel that pours stops too: `LAR_CUT_AFTER=<file>` counts landings once that file stands under the root.
const pouring = process.env.LAR_CUT_AFTER;
const armed = root && (founding || pouring) && existsSync(join(root, ".lar-test-scratch"));

if (armed) {
  const at = process.env.LAR_CUT_AT ? new RegExp(process.env.LAR_CUT_AT) : null;
  const nth = Number(process.env.LAR_CUT_NTH ?? "1");
  const half = process.env.LAR_CUT_WHEN === "half";
  const trace = process.env.LAR_CUT_TRACE;
  const append = appendFileSync;
  let seen = 0;
  const under = (path) => { const r = relative(root, String(path)); return r.startsWith("..") ? null : r; };
  const stops = (path) => {
    const r = under(path);
    if (r === null || (pouring && !existsSync(join(root, pouring)))) return false;
    if (trace) append(trace, `${r}\n`);
    return at !== null && at.test(r) && ++seen === nth;
  };
  const cut = () => process.kill(process.pid, "SIGKILL");
  const sync = (name, pathAt) => {
    const real = fs[name];
    fs[name] = function (...args) {
      const stop = typeof args[pathAt] !== "number" && stops(args[pathAt]);
      if (stop && half) { real.call(this, args[0], args[1].slice(0, args[1].length >> 1)); cut(); }
      const answer = real.apply(this, args);
      if (stop) cut();
      return answer;
    };
  };
  sync("writeFileSync", 0);
  sync("renameSync", 1);
  sync("linkSync", 1);
  const rename = fs.promises.rename;
  fs.promises.rename = async function (from, to) {
    const stop = stops(to);
    await rename.call(this, from, to);
    if (stop) cut();
  };
  syncBuiltinESMExports();
}

if (armed && founding) {
  // THE PERSON'S OWN CARD: the CLI's real ceremony mints and prints it, and the code a suite hands in stands for their typing.
  // The harness route seats one fixed card for every other suite, so it leaves here first.
  await import(new URL("../../tools/test-ward-route.mjs", import.meta.url).href);
  const node = await import(new URL("../../packages/lararium-node/dist/src/index.js", import.meta.url).href);
  const { faceCardAsk } = await import(new URL("../../packages/lares-cli/dist/src/face-card-prompt.js", import.meta.url).href);
  const { faceFromCard } = await import(new URL("../../packages/lararium-mesh/dist/face-card.js", import.meta.url).href);
  const { coldKeySeedFromCode } = await import(new URL("../../packages/lararium-mesh/dist/cold-key-card.js", import.meta.url).href);
  const fresh = faceCardAsk("lares found", { flags: { "whole-card": true }, options: {}, positional: [] });
  let held = false;   // a card this process minted serves each face it founds, as at a terminal
  node.seatFaceCard(async (face) => {
    if (held || (face.index === 0 && !face.stands)) { held = true; return fresh(face); }
    if (!process.env.LAR_CUT_CARD) throw new Error("cut-founding: the founding asks for the face card, and this person holds none");
    return faceFromCard(coldKeySeedFromCode(process.env.LAR_CUT_CARD), face.index);
  });
}
