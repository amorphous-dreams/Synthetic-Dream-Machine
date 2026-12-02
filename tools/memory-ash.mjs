#!/usr/bin/env node
/**
 * memory-ash — the HOST's hand on the ash (working-memory-stage#/ash, wave memory-stage-ash-restore). The projection git stands
 * on the host that holds the face's pool, so the ash's git half runs here; every record it reads or writes crosses the wiki's
 * own doors (`lares get`, `lares put create=true`), so the engine takes each write. The rules live in
 * packages/lararium-node/src/memory-ash.ts; this tool holds none.
 *
 *   node tools/memory-ash.mjs drill slug=<slug> pool=<dir>                  read the ash back and restore it into an isolated target
 *   node tools/memory-ash.mjs restore slug=<slug> title=<title> pool=<dir>  restore one burned title (with its family) into the live wiki
 *
 * `pool` names the face's projection root (`<projections>/faces/<pet name>`); LARES_ASH_POOL stands in where none rides. A
 * restore refuses where a differing live version stands (newer-live) and writes nothing; each put lands only where no record
 * stands (`create=true`), so a concurrent write between the read and the put refuses at the engine.
 *
 * LARES_BIN names another `lares`. Exit: 0 drilled or restored · 1 the ash or the wiki refused · 2 usage or an unbuilt dist.
 */
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { distModule } from "./corpus-read.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(ROOT, "packages/lararium-node/dist/src");
const USAGE = "usage: node tools/memory-ash.mjs drill slug=<slug> [pool=<dir>] | restore slug=<slug> title=<title> [pool=<dir>]";

const [verb, ...rest] = process.argv.slice(2);
const opts = Object.fromEntries(rest.map((a) => { const at = a.indexOf("="); return at > 0 ? [a.slice(0, at), a.slice(at + 1)] : [a, ""]; }));
const pool = opts.pool || process.env.LARES_ASH_POOL || "";
if (!["drill", "restore"].includes(verb) || !opts.slug || !pool || (verb === "restore" && !opts.title)) {
  console.error(USAGE);
  process.exit(2);
}
const ash = await distModule(DIST, "memory-ash.js", "memory-ash", "pnpm run build:host");

const bin = process.env.LARES_BIN || "lares";
const [cmd, lead] = /\.(m?js)$/.test(bin) ? [process.execPath, [bin]] : [bin, []];
const lares = (argv, input) => spawnSync(cmd, [...lead, ...argv], { input: input ?? "", encoding: "utf8" });

/** The live wiki through its doors: a read answers the fields or undefined; a put lands through the engine or throws. */
const live = {
  fields(title) {
    const res = lares(["get", `title=${title}`, "aperture=arc"]);
    if (res.status === 3) return undefined;
    let answer;
    try { answer = JSON.parse(res.stdout); } catch { throw new Error(`lares get title=${title} answered no JSON: ${res.stderr.trim()}`); }
    return answer?.data?.tiddler?.fields ?? undefined;
  },
  put(title, fields) {
    const { text, title: _t, ...rest } = fields;
    const flat = Object.fromEntries(Object.entries(rest).filter(([k]) => !ash.VOLATILE_FIELDS.has(k)).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    const res = lares(["put", `title=${title}`, `fields=${JSON.stringify(flat)}`, "file=-", "create=true"], typeof text === "string" ? text : "");
    if (res.status !== 0) throw new Error(`lares put title=${title} refused: ${(res.stderr || res.stdout).trim().split("\n")[0]}`);
  },
};

const report = (reading, ok) => {
  if (!reading.ok) {
    console.error(`memory-ash ${verb}: ${reading.code}: ${reading.detail}\n  cure: ${reading.cure}`);
    process.exit(1);
  }
  console.log(ok(reading));
  process.exit(0);
};

if (verb === "drill") {
  report(await ash.restoreDrill(pool, opts.slug), (r) => `memory-ash drill: ${r.verified.length} record(s) restored and verified from ${r.sha}`);
}
const read = ash.readAsh(pool, opts.slug);
if (!read.ok) report(read);
try {
  report(await ash.restoreAsh(read.manifest, [opts.title], live),
    (r) => `memory-ash restore: ${r.restored.length} restored, ${r.standing.length} standing, from ${read.sha}${r.restored.length > 0 ? `\n  ${r.restored.join("\n  ")}` : ""}`);
} catch (err) {
  report({ ok: false, code: "wiki-refused", detail: err instanceof Error ? err.message : String(err), cure: `lares get title=${opts.title}` });
}
