#!/usr/bin/env node
/**
 * wave — THE WAVE LOOP: a thin host loop around the git nalu (packages/lararium-mesh/src/git-nalu.ts, the fourth
 * projection-nalu instance). The nalu holds the judgment (waves accumulate, crests coalesce, raises reconcile per repo); this
 * loop only carries the house's records to it and its words back, and answers its vota with the herm's bench hand
 * (tools/bench-hand.mjs, which runs tools/door.mjs once per answer).
 *
 *   node tools/wave.mjs [as=<pet>#<n>] [root=<checkout>] [recipe=default] [once=true]
 *
 * THE HOUSE CARRIES EVERY RECORD; the loop reaches it through the lares CLI alone (the door) and writes no house file. The one host
 * file stays the PID lock.
 *   PREFERENCES  config tiddlers in the daemon-face wiki, each read every tick, each with a default where none stands:
 *                  $:/config/lares/wave/tended        the repository branches the loop tends (a TiddlyWiki list); default the
 *                                                     checkout's origin at develop
 *                  $:/config/lares/wave/cadence       seconds between ticks, and a wave's longest wait (default 60)
 *                  $:/config/lares/wave/crest-k       landed waves per crest (default 3)
 *                  $:/config/lares/wave/raise-window  the raise window (read for L5's raise; the raise itself rests held until then)
 *                  $:/config/lares/wave/hold          yes holds every wave, no lets them run (default no)
 *   HEADS        a spirit lands `lares msg stream=<pet>#<n> to=<host>/<owner>/<repo>@<branch> about=<branch>@<sha> note=…`;
 *                the loop reads `[lares.inbox[<address>]]` (entries no entry of any stream names in re), FALLBACK the
 *                `field:to` rows less every entry the runner's stream names in re, where the live house serves no repo inbox yet.
 *   CONTROLS     every peer calls one act, `lares lar:///engine.wave.steers stream=… to=<address> control=<word> [branch=<b>]`,
 *                which lands an entry noted `control <word> [<branch>]`; the loop hands it to the nalu and answers it (re=) with
 *                what moved. `hold`/`resume` also write the hold preference, so the state rests readable in the house.
 *   VERDICTS     land on the runner's stream (`as=`, default lares-alpha#00001): re= every entry the head's branch carried,
 *                to= its owner, about=<branch>@<sha>; a crest or raise verdict lands as a thought on the runner's stream.
 * Raises rest held (a green crest writes `raise-held`) until L5 wires the pūlama's raise.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { answer as benchAnswer } from "./bench-hand.mjs";

const SELF = fileURLToPath(import.meta.url);
const ROOT = join(dirname(SELF), "..");
export const USAGE = "usage: node tools/wave.mjs [as=<pet>#<n>] [root=<checkout>] [recipe=default] [once=true]";
const STREAM_PREFIX = "lar:///ha.ka.ba/kahua/memory/stream/";
export const PREF = "$:/config/lares/wave/";
export const DEFAULTS = Object.freeze({ cadence: 60, crestK: 3, raiseWindow: "", hold: false });

/** `host/owner/repo` from a git remote url: ssh `git@host:owner/repo.git`, `ssh://git@host[:port]/owner/repo`, `https://host/owner/repo(.git)`, a self-hosted host alike. */
export function repoPath(url) {
  const u = String(url).trim().replace(/\/+$/, "").replace(/\.git$/, "");
  const scheme = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+)$/i.exec(u);
  if (scheme) return `${scheme[1]}/${scheme[2]}`;
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/.exec(u);
  if (scp) return `${scp[1]}/${scp[2].replace(/^\/+/, "")}`;
  throw new Error(`origin url ${url} reads as no host/owner/repo`);
}
/** The queue address: `<host>/<owner>/<repo>@<branch>`. */
export const addressOf = (url, onto = "develop") => `${repoPath(url)}@${onto}`;
/** `{ repo, branch }` an address names. */
export function splitAddress(address) {
  const at = address.lastIndexOf("@");
  if (at <= 0) throw new Error(`${address} reads no <host>/<owner>/<repo>@<branch>`);
  return { repo: address.slice(0, at), branch: address.slice(at + 1) };
}
const clip = (text, n = 72) => (text.length <= n ? text : `${text.slice(0, n - 1)}…`);

export function realSh(cmd, args, { cwd, env, capture = true } = {}) {
  const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, encoding: "utf8", maxBuffer: 1 << 28, stdio: capture ? ["ignore", "pipe", "pipe"] : "inherit" });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: r.stderr ?? (r.error ? String(r.error.message) : "") };
}

/** The house door refused: the tick stops and names it. */
export class DoorRefusal extends Error {}

/** The door over the lares CLI: `{ msg, get, put }`, each answering `data`, a refusal throwing DoorRefusal. */
export function larCli({ env = process.env, sh = realSh, recipe = "default" } = {}) {
  const bin = env.LARES_BIN || "lares";
  const call = (verb, params) => {
    const argv = [verb, ...Object.entries({ ...params, recipe }).filter(([, v]) => v !== undefined).map(([k, v]) => `${k}=${v}`)];
    const r = bin.endsWith(".mjs") || bin.endsWith(".js") ? sh(process.execPath, [bin, ...argv], { env }) : sh(bin, argv, { env });
    let body;
    try { body = JSON.parse(r.stdout); } catch { throw new DoorRefusal(`lares ${verb}: no JSON answer (exit ${r.status}) ${(r.stderr || r.stdout).trim().slice(0, 200)}`); }
    if (r.status !== 0 || body.ok === false) throw new DoorRefusal(`lares ${verb}: ${JSON.stringify(body.error ?? body).slice(0, 300)}`);
    return body.data ?? body;
  };
  return { msg: (p) => call("msg", p), get: (p) => call("get", p), put: (p) => call("put", p) };
}

/** Reads the words: `{ as, root, recipe, once }`. Throws a usage fault by name. */
export function parseArgs(argv) {
  const out = { as: "lares-alpha#00001", root: "", recipe: "default", once: false };
  for (const a of argv) {
    const m = /^([a-z]+)=(.*)$/.exec(a);
    if (!m) throw new Error(`unknown argument ${a}`);
    const [, k, v] = m;
    if (k === "root" || k === "as" || k === "recipe") out[k] = v;
    else if (k === "once") out.once = v === "true";
    else throw new Error(`unknown key ${k}= (takes as=, root=, recipe=, once=)`);
  }
  return out;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

/** Takes the wave lock (a host PID file); answers a release function, or null where a live PID holds it. */
export function takeLock(file, pid = process.pid) {
  mkdirSync(dirname(file), { recursive: true });
  if (existsSync(file)) {
    const held = Number(readFileSync(file, "utf8").trim());
    if (held && held !== pid && alive(held)) return null;
  }
  writeFileSync(file, `${pid}\n`);
  return () => { try { if (Number(readFileSync(file, "utf8").trim()) === pid) unlinkSync(file); } catch { /* gone already */ } };
}

const words = (list) => (list ?? "").match(/\[\[[^\]]*\]\]|\S+/g)?.map((t) => t.replace(/^\[\[|\]\]$/g, "")).filter(Boolean) ?? [];
const FIELDS = "about,stream,note,re,to";
const fieldsOf = (d) => d.tiddler?.fields ?? d.fields ?? {};
const entryOf = (door, title) => {
  const f = fieldsOf(door.get({ title, fields: FIELDS }));
  return { title, about: f.about ?? "", stream: f.stream ?? "", note: f.note ?? "", re: words(f.re), to: f.to ?? "" };
};
const prefixOf = (stream) => `${STREAM_PREFIX}${stream.replace("#", "-")}-`;

/** One preference's text, or null where no record stands (a refused read reads as none: the default holds). */
function prefText(door, key) {
  try {
    const f = fieldsOf(door.get({ title: `${PREF}${key}`, fields: "text" }));
    return typeof f.text === "string" && f.text.trim() !== "" ? f.text.trim() : null;
  } catch (e) {
    if (e instanceof DoorRefusal) return null;
    throw e;
  }
}

/** The preferences as they stand now, each defaulted where no record names it. */
export function readPrefs(door, fallbackAddress) {
  const num = (key, dflt, min) => { const n = Number(prefText(door, key)); return Number.isFinite(n) && n >= min ? n : dflt; };
  const tended = words(prefText(door, "tended") ?? "");
  return {
    tended: tended.length ? tended : fallbackAddress ? [fallbackAddress] : [],
    cadence: num("cadence", DEFAULTS.cadence, 1),
    crestK: num("crest-k", DEFAULTS.crestK, 1),
    raiseWindow: prefText(door, "raise-window") ?? DEFAULTS.raiseWindow,
    hold: /^(yes|true|on)$/i.test(prefText(door, "hold") ?? ""),
  };
}

/** The queue: entries addressed to <address> that no entry names in re=. lares.inbox first, the field:to fallback where the house lacks it. */
export function inbox(door, as, address) {
  let titles;
  try { titles = door.get({ filter: `[lares.inbox[${address}]]` }).titles ?? []; }
  catch (e) {
    if (!(e instanceof DoorRefusal)) throw e;
    // FALLBACK: the live house serves a repository inbox only after this tree's next raise; until then read the same rows by field.
    const mine = (door.get({ filter: `[prefix[${prefixOf(as)}]]` }).titles ?? []).map((t) => entryOf(door, t));
    const answered = new Set(mine.flatMap((e) => e.re));
    titles = (door.get({ filter: `[prefix[${STREAM_PREFIX}]field:to[${address}]]` }).titles ?? []).filter((t) => !answered.has(t));
  }
  return titles.map((t) => entryOf(door, t));
}

/** A control entry's word and branch, or null where the entry carries no `control <word>` note. */
export function controlOf(e) {
  const m = /^control\s+(\S+)(?:\s+(\S+))?/.exec(e.note);
  return m ? { word: m[1], branch: e.about || m[2] || "" } : null;
}

/** The doors one repository's nalu runs on: vota through the bench hand, verdicts as entries through the msg door. */
export function doorsFor({ door, as, root, answer = benchAnswer, say = console.log }) {
  return {
    offer: async (votum) => answer(votum, { cwd: root }),
    verdict: (v) => {
      const h = v.head;
      const note = clip(`${v.kind} ${h ? h.branch : v.branch}: ${v.note}`);
      door.msg({ stream: as, note, ...(h ? { to: h.owner, re: h.entries.join(" "), about: `${h.branch}@${h.sha}` } : {}) });
      say(note);
    },
    raise: async () => { throw new Error("the pūlama raise rides L5; raises rest held"); },
  };
}

/** The loop's state: one nalu per tended address, built on first sight. */
export function makeLoop({ door, as = "lares-alpha#00001", root, GitNalu, answer = benchAnswer, say = console.log, now = () => performance.now() }) {
  const nalus = new Map();
  const naluFor = async (address, prefs) => {
    let n = nalus.get(address);
    if (!n) {
      const { repo, branch } = splitAddress(address);
      n = new GitNalu({ repo, branch, crestK: prefs.crestK, gate: { depth: 5, maxWaitMs: prefs.cadence * 1000, maxDepth: 8, maxRetries: 2, backoffBaseMs: 0, backoffMaxMs: 0 }, doors: doorsFor({ door, as, root, answer, say }) });
      await n.control("hold-raise"); // the raise rests held until L5 wires the pūlama
      nalus.set(address, n);
    }
    return n;
  };

  /** One tick over every tended address. A door refusal stops the tick and names it. */
  async function tick(fallbackAddress) {
    try {
      const prefs = readPrefs(door, fallbackAddress);
      const out = [];
      for (const address of prefs.tended) {
        const n = await naluFor(address, prefs);
        const entries = inbox(door, as, address);
        const heads = entries.filter((e) => !controlOf(e) && e.about.includes("@"));
        n.ingest(heads.map((e) => ({ title: e.title, owner: e.stream, about: e.about })));
        let hold = prefs.hold;
        for (const e of entries) {
          const c = controlOf(e);
          if (!c) continue;
          let line;
          try {
            if (c.word === "hold" || c.word === "resume") {
              hold = c.word === "hold";
              door.put({ title: `${PREF}hold`, text: hold ? "yes" : "no" });
            }
            line = await n.control(c.word, { branch: c.branch, nowMs: now() });
          } catch (err) {
            if (err instanceof DoorRefusal) throw err;
            line = `refused: ${err instanceof Error ? err.message : String(err)}`;
          }
          door.msg({ stream: as, to: e.stream, re: e.title, note: clip(`${c.word}: ${line}`) });
          say(`${address} ${c.word}: ${line}`);
        }
        await n.control(hold ? "hold" : "resume");
        const landed = await n.tick(now());
        out.push({ address, landed, stats: n.stats() });
      }
      return { ran: true, out };
    } catch (e) {
      if (!(e instanceof DoorRefusal)) throw e;
      say(`wave: the house door refused; this tick stops: ${e.message}`);
      return { ran: false, refused: e.message };
    }
  }
  return { tick, nalus };
}

if (process.argv[1] === SELF) {
  let opts;
  try { opts = parseArgs(process.argv.slice(2)); } catch (e) { console.error(`wave: ${e.message}\n${USAGE}`); process.exit(2); }
  const top = realSh("git", ["rev-parse", "--show-toplevel"], { cwd: opts.root || ROOT });
  if (top.status !== 0) { console.error("wave: no checkout to merge in (cure: root=<checkout>)"); process.exit(2); }
  const root = top.stdout.trim();
  const url = realSh("git", ["remote", "get-url", "origin"], { cwd: root });
  let fallback;
  try { if (url.status !== 0) throw new Error(`git remote get-url origin: ${url.stderr.trim()}`); fallback = addressOf(url.stdout, "develop"); } catch (e) { console.error(`wave: ${e.message}`); process.exit(2); }
  const lockFile = join(process.env.LAR_ROOT ? join(process.env.LAR_ROOT, "run") : tmpdir(), "wave.lock");
  const release = takeLock(lockFile);
  if (!release) { console.error(`wave: a wave loop runs already (the lock ${lockFile} names a live PID)`); process.exit(1); }
  const { GitNalu } = await import(pathToFileURL(join(root, "packages/lararium-mesh/dist/git-nalu.js")).href);
  const door = larCli({ recipe: opts.recipe });
  const loop = makeLoop({ door, as: opts.as, root, GitNalu });
  let stop = false;
  process.on("SIGINT", () => { stop = true; });
  process.on("SIGTERM", () => { stop = true; });
  try {
    do {
      await loop.tick(fallback);
      if (opts.once) break;
      const prefs = readPrefs(door, fallback);
      await new Promise((r) => setTimeout(r, prefs.cadence * 1000));
    } while (!stop);
  } finally { release(); }
}
