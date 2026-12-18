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
 *   node tools/memory-ash.mjs preview request=<aftermath/lane>            read the scoped wiki decision ladder (no writes)
 *   node tools/memory-ash.mjs review request=<aftermath/lane> stream=<seat>  register sourced offers and route open stops
 *
 * Burning belongs to o-takiage (`lares spirit otakiage scope=…`), which pins each entry into the ash git and deletes it under its
 * base; this tool leaves burning to that rite.
 *
 * `pool` names the face's projection root (`<root>/faces/<pet name>`); LARES_ASH_POOL stands in where none rides. A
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
const USAGE = "usage: node tools/memory-ash.mjs preview request=<aftermath/lane> | review request=<aftermath/lane> stream=<seat> | drill slug=<slug> [pool=<dir>] | restore slug=<slug> title=<title> [pool=<dir>]";

const [verb, ...rest] = process.argv.slice(2);
const opts = Object.fromEntries(rest.map((a) => { const at = a.indexOf("="); return at > 0 ? [a.slice(0, at), a.slice(at + 1)] : [a, ""]; }));
const pool = opts.pool || process.env.LARES_ASH_POOL || "";
if (!["drill", "restore", "preview", "review"].includes(verb) ||
    (["drill", "restore"].includes(verb) && (!opts.slug || !pool)) ||
    (verb === "restore" && !opts.title) ||
    (["preview", "review"].includes(verb) && (!opts.request || /[[\]]/.test(opts.request)))) {
  console.error(USAGE);
  process.exit(2);
}
const ash = await distModule(DIST, "memory-ash.js", "memory-ash", "pnpm run build:host");

const bin = process.env.LARES_BIN || "lares";
const [cmd, lead] = /\.(m?js)$/.test(bin) ? [process.execPath, [bin]] : [bin, []];
const lares = (argv, input) => spawnSync(cmd, [...lead, ...argv], { input: input ?? "", encoding: "utf8" });

const answer = (argv, input) => {
  const res = lares([...argv, "json=true"], input); // off-TTY a read answers prose; the envelope needs json=true
  if (res.status === 3 && argv[0] === "get" && argv.some(a => a.startsWith("title="))) return null;
  if (res.status !== 0) throw new Error(`lares ${argv[0]} refused: ${(res.stderr || res.stdout).trim().split("\n")[0]}`);
  const parsed = JSON.parse(res.stdout);
  if (!parsed.ok) throw new Error(`lares ${argv[0]} refused: ${JSON.stringify(parsed.error)}`);
  return parsed.data;
};
const get = title => answer(["get", `title=${title}`, "aperture=arc"]);
const filter = expr => {
  const data = answer(["get", `filter=${expr}`]);
  if (!Array.isArray(data?.titles)) throw new Error("wiki filter answered no title list");
  return data.titles;
};
const preview = () => {
  const entries = filter(`[[${opts.request}]] +[lares.aftermath[preview]]`);
  if (entries.length !== 1) throw new Error("aftermath preview answered no unique request");
  return JSON.parse(entries[0]);
};

/** The live wiki through its doors: a read answers the fields or undefined; a put lands through the engine or throws. */
const live = {
  fields(title) { return get(title)?.tiddler?.fields; },
  slotsOf(base) { return filter(`[prefix[${base}#]]`); },
  filter,
  put(title, fields) {
    const { text, title: _t, ...rest } = fields;
    const flat = Object.fromEntries(Object.entries(rest).filter(([k]) => !ash.VOLATILE_FIELDS.has(k)).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));
    const current = get(title)?.tiddler;
    const sameAsh = current?.fields?.ash && current.fields.ash === fields.ash && current.fields["ash-record-hash"] === fields["ash-record-hash"];
    if (current && !sameAsh) throw new Error(`put refuses a standing record: ${title}`);
    const data = answer(["put", `title=${title}`, `fields=${JSON.stringify(flat)}`, "file=-", ...(sameAsh ? [`base=${current.hash}`] : ["create=true"])], typeof text === "string" ? text : "");
    if (!["put", "noop"].includes(data?.decision)) throw new Error(`put refused: ${JSON.stringify(data)}`);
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

if (["preview", "review"].includes(verb)) {
  try {
    const plan = preview();
    if (verb === "preview") { console.log(JSON.stringify({ decision: "preview", mu: "_?", ...plan }, null, 2)); process.exit(0); }
    if (plan.stops.length && !opts.stream) throw new Error("review names its accountable stream=<pet>");
    for (const offer of plan.offers) {
      const entry = plan.entries.find(r => r.title === offer.title);
      const title = `${opts.request}/offer/${entry.digest}`;
      const data = answer(["put", `title=${title}`, "create=true", `fields=${JSON.stringify({ "memory-kind": "holding", status: "pending-review", "offer-into": offer.holding, "offer-of": offer.title, "candidate-version": entry.version, sources: JSON.stringify(offer.sources), "profile-digest": plan.profileDigest })}`, "file=-"], `!! Sourced holding offer awaiting review\n* Offer into [[${offer.holding}]].\n* ${offer.lift || offer.reason}\n* Scope: ${plan.lane}; reason: ${offer.reason}\n${offer.sources.map(s => `* [[${s.title}]] at ${s.version}`).join("\n")}\n* No source disposal or reference promotion follows this offer.\n`);
      if (!["put", "exists", "noop"].includes(data?.decision)) throw new Error(`offer refused: ${JSON.stringify(data)}`);
    }
    for (const stop of plan.stops) {
      if (!stop.resolver) throw new Error(`stop ${stop.title} lacks its appointed resolver`);
      const receipt = `${opts.request}/route/${ash.recordHash({ stop: stop.title, version: stop.version, resolver: stop.resolver }).replace("sha256-", "")}`;
      if (live.fields(receipt)?.status === "sent") continue;
      const sent = answer(["msg", `stream=${opts.stream}`, `to=${stop.resolver}`, `caused-by=${stop.title}`, `about=${opts.request}`, "note=!! Stop signal - read source and release the exact version"]);
      const routed = answer(["put", `title=${receipt}`, "create=true", `fields=${JSON.stringify({ "memory-kind": "log", status: "sent", stop: stop.title, "stop-version": stop.version, resolver: stop.resolver, message: sent.title })}`]);
      if (!["put", "exists", "noop"].includes(routed?.decision)) throw new Error("stop route receipt refused");
    }
    console.log(`memory-ash review: ${plan.offers.length} sourced pending offer(s), ${plan.stops.length} routed stop(s); nothing removed`);
    process.exit(0);
  } catch (err) {
    report({ ok: false, code: "aftermath-refused", detail: err instanceof Error ? err.message : String(err), cure: `node tools/memory-ash.mjs preview request=${opts.request}` });
  }
}

if (verb === "drill") {
  report(await ash.restoreDrill(pool, opts.slug), (r) => `memory-ash drill: ${r.verified.length} record(s) restored and verified from ${r.sha}`);
}
const read = ash.readAsh(pool, opts.slug);
if (!read.ok) report(read);
try {
  report(await ash.restoreAsh(read.manifest, [opts.title], live),
    (r) => `memory-ash restore: ${r.restored.length} restored${r.paperwork.length ? ` with ${r.paperwork.length} paperwork record(s)` : ""}, ${r.standing.length} standing, from ${read.sha}${r.restored.length > 0 ? `\n  ${r.restored.join("\n  ")}` : ""}`);
} catch (err) {
  report({ ok: false, code: "wiki-refused", detail: err instanceof Error ? err.message : String(err), cure: `lares get title=${opts.title}` });
}
