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
 *   node tools/memory-ash.mjs burn request=<aftermath/lane> slug=<ash> pool=<dir>  recheck, pin, drill and CAS-delete approved leaves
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
const USAGE = "usage: node tools/memory-ash.mjs preview request=<aftermath/lane> | review request=<aftermath/lane> stream=<seat> | burn request=<aftermath/lane> slug=<unique-ash> pool=<dir> | drill slug=<slug> [pool=<dir>] | restore slug=<slug> title=<title> [pool=<dir>]";

const [verb, ...rest] = process.argv.slice(2);
const opts = Object.fromEntries(rest.map((a) => { const at = a.indexOf("="); return at > 0 ? [a.slice(0, at), a.slice(at + 1)] : [a, ""]; }));
const pool = opts.pool || process.env.LARES_ASH_POOL || "";
if (!["drill", "restore", "preview", "review", "burn", "aftermath"].includes(verb) ||
    (["drill", "restore", "burn"].includes(verb) && (!opts.slug || !pool)) ||
    (verb === "restore" && !opts.title) ||
    (["preview", "review", "burn", "aftermath"].includes(verb) && (!opts.request || /[[\]]/.test(opts.request)))) {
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
  const rows = filter(`[[${opts.request}]] +[lares.aftermath[preview]]`);
  if (rows.length !== 1) throw new Error("aftermath preview answered no unique request");
  return JSON.parse(rows[0]);
};

/** The live wiki through its doors: a read answers the fields or undefined; a put lands through the engine or throws. */
const live = {
  fields(title) { return get(title)?.tiddler?.fields; },
  slotsOf(base) { return filter(`[prefix[${base}#]]`); },
  filter,
  remove(title, expected) {
    const found = get(title)?.tiddler;
    if (!found?.hash || ash.recordHash(found.fields) !== ash.recordHash(expected)) throw new Error("candidate moved before compare-and-set delete");
    const data = answer(["delete", `title=${title}`, `base=${found.hash}`]);
    if (data?.decision !== "removed") throw new Error(`delete refused: ${JSON.stringify(data)}`);
  },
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

if (["preview", "review", "burn", "aftermath"].includes(verb)) {
  try {
    const plan = preview();
    const cast = verb === "aftermath";
    const emit = data => console.log(JSON.stringify(opts.json === "true" ? { ok: true, data } : data, null, 2));
    if (verb === "preview" || (cast && opts.yes !== "true")) { emit({ decision: "preview", mu: "_?", ...plan }); process.exit(0); }
    if (cast) opts.slug ||= `aftermath-${plan.lane}-${ash.recordHash({ request: ash.recordHash(live.fields(opts.request)), profile: plan.profileDigest }).slice(-16)}`;
    let changed = 0;
    if (verb === "review" || cast) {
      if (plan.stops.length && !opts.stream) throw new Error("review names its accountable stream=<pet>#<n>");
      for (const offer of plan.offers) {
        const row = plan.rows.find(r => r.title === offer.title);
        const title = `${opts.request}/offer/${row.digest}`;
        const data = answer(["put", `title=${title}`, "create=true", `fields=${JSON.stringify({ "memory-kind": "holding", status: "pending-review", "offer-into": offer.holding, "offer-of": offer.title, "candidate-version": row.version, sources: JSON.stringify(offer.sources), "profile-digest": plan.profileDigest })}`, "file=-"], `!! Sourced holding offer awaiting review\n* Offer into [[${offer.holding}]].\n* ${offer.lift || offer.reason}\n* Scope: ${plan.lane}; reason: ${offer.reason}\n${offer.sources.map(s => `* [[${s.title}]] at ${s.version}`).join("\n")}\n* No source disposal or reference promotion follows this offer.\n`);
        if (!["put", "exists", "noop"].includes(data?.decision)) throw new Error(`offer refused: ${JSON.stringify(data)}`);
        if (data.decision === "put") changed++;
      }
      for (const stop of plan.stops) {
        if (!stop.resolver) throw new Error(`stop ${stop.title} lacks its appointed resolver`);
        const receipt = `${opts.request}/route/${ash.recordHash({ stop: stop.title, version: stop.version, resolver: stop.resolver }).replace("sha256-", "")}`;
        if (live.fields(receipt)?.status === "sent") continue;
        const sent = answer(["msg", `stream=${opts.stream}`, `to=${stop.resolver}`, `re=${stop.title}`, `about=${opts.request}`, "note=!! Stop signal - read source and release the exact version"]);
        const routed = answer(["put", `title=${receipt}`, "create=true", `fields=${JSON.stringify({ "memory-kind": "log", status: "sent", stop: stop.title, "stop-version": stop.version, resolver: stop.resolver, message: sent.title })}`]);
        if (!["put", "exists", "noop"].includes(routed?.decision)) throw new Error("stop route receipt refused");
        if (routed.decision === "put") changed++;
      }
      if (!cast) { console.log(`memory-ash review: ${plan.offers.length} sourced pending offer(s), ${plan.stops.length} routed stop(s); nothing removed`);
      process.exit(0); }
    }
    const pinned = new Map(plan.rows.map(r => [r.title, r.version]));
    const titles = plan.rows.filter(r => r.action === "ash").map(r => r.title);
    if (!titles.length) {
      if (cast) { emit({ decision: changed ? "reviewed" : "standing", offers: plan.offers.length, stops: plan.stops.length }); process.exit(0); }
      throw new Error("no ash candidates; sourced lifts remain pending review");
    }
    if (cast && !pool) throw new Error("the reviewed ash cast needs pool=<projection> or LARES_ASH_POOL");
    const tests = ["packages/lararium-node/tests/memory-ash.test.ts", "packages/lararium-tw5/tests/memory-aftermath.test.ts", `aftermath:${opts.request}`, `request:${ash.recordHash(live.fields(opts.request))}`, `profile:${plan.profileDigest}`];
    const rooted = ash.readAsh(pool, opts.slug);
    // The island's preview names the request's paperwork and every lane it carries; this tool only captures them as evidence.
    const landingHeads = plan.lanes.map(l => `lar:///ha.ka.ba/kahua/memory/lane-head/${l}`);
    const evidenceTitles = new Set([opts.request, plan.profile, ...landingHeads, ...plan.paperwork, ...plan.rows.flatMap(r => r.sources.map(s => s.title)), ...filter(`[prefix[${opts.request}/]]`)].filter(Boolean));
    const evidence = rooted.ok ? [...(rooted.manifest.evidence ?? [])] : [...evidenceTitles].map(title => ({ title, fields: live.fields(title) }));
    if (evidence.some(r => !r.fields)) throw new Error("decision evidence disappeared before capture");
    if (!rooted.ok) evidence.push({ title: `${opts.request}/captured-preview`, fields: { title: `${opts.request}/captured-preview`, text: JSON.stringify(plan) } });
    // The burn day rides a recorded stamp, never a clock: the request's own created field, else its modified field (TW5 or ISO
    // form), then a day=<YYYY-MM-DD> argument, then the day the lane's landing commit names (the lane-head record's sha, read
    // from the checkout). A request shaped like aftermath/seat-wake carries no stamp and still burns on its landing's day.
    const dayOf = v => { const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(String(v ?? "")); return m ? `${m[1]}-${m[2]}-${m[3]}` : ""; };
    const landingDay = () => {
      const about = live.fields(`lar:///ha.ka.ba/kahua/memory/lane-head/${plan.lane}`)?.about ?? "";
      const sha = /@([0-9a-f]{40,64})$/.exec(about)?.[1];
      return sha ? dayOf(spawnSync("git", ["show", "-s", "--format=%cs", sha], { cwd: ROOT, encoding: "utf8" }).stdout.trim()) : "";
    };
    const asked = live.fields(opts.request);
    const burnDay = dayOf(asked?.created) || dayOf(asked?.modified) || dayOf(opts.day) || landingDay();
    if (!burnDay) throw new Error(`the request ${opts.request} carries no created or modified stamp, no day= was named, and its lane-head names no landing commit`);
    const burned = await ash.burnWithAsh({ pool, slug: opts.slug, titles, tests, evidence, day: burnDay, wiki: live, resume: true, paperwork: plan.paperwork,
      authorize: record => {
        const row = preview().rows.find(r => r.title === record.title);
        // The preview's version hashes the wiki-side tiddler (tags as lists, dates); the door's record hash hashes the door's shape. Never one against the other: bind to the version this cast's own preview read, which the engine CAS then holds at delete.
        return row?.decision === "burn" && row.version === pinned.get(record.title) ? { ok: true } : { ok: false, code: "aftermath-retained", detail: `${record.title}: ${row?.reasons.join("; ") || "no exact scoped decision"}`, cure: `node tools/memory-ash.mjs preview request=${opts.request}` };
      },
    });
    if (cast && burned.ok) {
      emit({ decision: burned.burned.length ? "burned" : changed ? "reviewed" : "standing", ash: burned.sha, removed: burned.burned, offers: plan.offers.length, stops: plan.stops.length });
      process.exit(0);
    }
    report(burned, r => `memory-ash burn: ${r.burned.length} removed from rooted ash ${r.sha}; completed receipts survive retries`);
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
