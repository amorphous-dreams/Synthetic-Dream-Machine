// TALOS-SPRITE, THE DOMAIN ARM (lar:///ha.ka.ba/lares/docs/pono/the-forge#/talos-sprite): the forge-guard lands one crest.
//
// The house arm asks by msg (lar:///ha.ka.ba/memory/rulings/one-msg-shape): kilo's talos pass judges each arm's run fact, its
// gates gather the ready heads into a crest, and the crest lands as ONE record on the forge's ask shore
// (a stream of Talos's shrine, `lar:///ha.ka.ba/shrine/sprite/talos/crest-<key>`, tag `crest`, breathing `ask`, `msg-to` the land
// hand, `msg-from` the talos pass,
// `caused-by=<branch>@<sha> …` the heads in order, `listenable=crest-ready`, `subscribable=land`, `place=forge-node`). The arm
// never asks by hand: the `memory/land/<pet>-<bearing>` ask burned, since the crest road covers every head a run fact readies.
// Talos cuts a land bench at the trunk's fresh head, merges each head onto it `--no-ff` in order, builds, runs the gates the
// change touches, and pushes the green to the trunk. It answers on the crest's record (breath `landed`, `refused` naming the
// `red` heads where it can, or `held`), which the pass hears; a red crest naming no culprit bisects through smaller crests. A
// lone head's verdict, and a landed crest's, also lands as words in each asking arm's OWN stream (its bench branch
// `bench/<pet>/<stream>` names `shrine/spirit/<pet>/<stream>`; lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine), never a
// `<shrine>/talos` side stream, so the arm's next breath reads it. One landing walks at a time; no clock decides.
import { wikiTitle } from "../packages/lararium-mesh/src/wiki-title.ts";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { HOME_RECIPE, streamAddressOf, twinBurns, twinOnly } from "./summon-launch.mjs";
import { BENCH_KAPAE, BENCH_RECIPE, BENCH_SLOT, READYING_RESTS, READYING_WALKS, readyingTitleOf, BENCH_READY, SPIRIT_ROOT, benchTitleOf, sameSeat, seatOfFields, seatWordOf, trunkFactTitle } from "../packages/lararium-mesh/src/config-defaults.ts";
import { houseExec as exec } from "./house-ask.mjs";
import { readForgeEra, readForgeTrunk, seatOf } from "./forge-config.mjs";
import { CREST_FILTER, isDraft, sameRevision } from "../packages/lararium-tw5/src/vulcan-pass.ts";
import { checkRunsForHead, checkVerdict } from "./ci-verdict.mjs";
import { curlGet, repoOf, runReading } from "./gh-rest.mjs";


/** The tree this walk runs from: the forge's own checkout, built, whose lares CLI already stands on it. */
export const SHORE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/**
 * THE WALK MERGES MEMES WITH A BUILT SHORE IT ALREADY HOLDS (talos.walk.merges-memes): `.gitattributes` names `*.mem
 * merge=mem-seal`, and the mirror's driver spells `node tools/mem-merge-driver.mjs`, which git runs at the worktree top. A land
 * bench stands unbuilt while it merges, so that driver finds no shore and every seal conflict stays conflicted. Each merge
 * therefore names the driver of the tree the walk runs from (`git -c`), which reads its own tree's build: driver and shore come
 * from one built tree. A crest that changes the merge code or the driver changes only the bench's copy, so the pair under the
 * walk never skews mid-crest (a shore built in the bench at its base would pair the trunk's build with whatever driver the
 * earlier heads merged in); the crest's own merge code merges once it lands and the forge's tree takes it. Pure.
 */
export const memSealDriverOf = (shore) => `${JSON.stringify(process.execPath)} ${JSON.stringify(join(shore, "tools/mem-merge-driver.mjs"))} %O %A %B %P %L`;

/** The witness fleet every landing runs, whatever it touched: CI's own roster (ci-cells.mjs, the `rest` cell), where a witness enrols by existing. */
export const WITNESS_RUN = ["tools/witness-all.sh", "--except-apart"];
/** The tag a crest msg carries (talos-pass.ts `CREST_TAG`). */
export const CREST_TAG = "crest";
/** The seat a held crest awaits: the familiar's host seat (talos-pass.ts `HOST_SEAT`). */
export const HOST_SEAT = "lar:///ha.ka.ba/lararium/hand/host-seat";
/** Every spirit's shrine root: a head's verdict line lands in the asking arm's stream, `<root><pet>/<stream>`. */
export const SHRINE = "lar:///ha.ka.ba/shrine/spirit/";
/** The pet a bench branch names (`bench/<pet>/<bearing>`), or null. Pure. */
export const petOf = (branch) => /^bench\/([a-z0-9][a-z0-9-]*)\//.exec(String(branch ?? ""))?.[1] ?? null;
/** The asking arm's own stream a bench branch names (`bench/<pet>/<stream>` -> `shrine/spirit/<pet>/<stream>`), or null. Pure. */
export const streamOf = (branch) => {
  const m = /^bench\/([a-z0-9][a-z0-9-]*)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/.exec(String(branch ?? ""));
  return m ? `${SHRINE}${m[1]}/${m[2]}` : null;
};

/**
 * The gates a change asks, from the paths it touches. Pure.
 * - every package it touches runs its own vitest suite;
 * - every landing runs the witnesses;
 * - a change under `tools/` owes every `tools/*.test.mjs`, and the shim suite among them refuses an AI seat and needs a host
 *   (python3, the hand-act guard), so Talos names that gate a HOST GATE: the landing holds for the familiar's host seat, never
 *   lands on a skipped gate.
 */
export function gatesOf(paths) {
  const packages = [...new Set(paths.map((p) => /^packages\/([^/]+)\//.exec(p)?.[1]).filter(Boolean))].sort();
  const host = paths.some((p) => p.startsWith("tools/")) ? ["tools/*.test.mjs"] : [];
  return { packages, witnesses: WITNESS_RUN, host };
}

/** The verdict line Talos lands in the asking spirit's working slot. Pure. */
export function verdictLine({ at, about, outcome, landed, why, gates, contained, trunk }) {
  const ran = gates?.ci ? ` (gates: the build, ${gates.ci})` : gates ? ` (gates: ${[...gates.packages.map((p) => `${p} suite`), "witnesses", ...gates.host.map((h) => `${h} owed to the host`)].join(", ")})` : "";
  if (outcome === "landed" && contained) return `[${at}] Talos: landed ${about}: contained, ${trunk}@${landed} already holds its every commit.`;
  if (outcome === "landed") return `[${at}] Talos: landed ${about} on ${trunk} as ${landed}${ran}.`;
  if (outcome === "held") return `[${at}] Talos: held ${about}: ${why}${ran}. The familiar's host seat runs the host gate and lands it.`;
  if (outcome === "fault") return `[${at}] Talos: fault ${about}: ${why}.`;
  if (outcome === "ask") return `[${at}] Talos: waits ${about}: ${why}${ran}.`;
  return `[${at}] Talos: refused ${about}: ${why}${ran}. Cure it on your bench, push, and ask again.`;
}

/** The machine's own words for a run it had no room for: the kernel refusing a process, or the floor gate stopping a run on disk or memory. */
const NO_ROOM = /\bEAGAIN\b|Resource temporarily unavailable|cannot fork\b|pthread_create|floor: stopped (?:below the C: floor|on memory)/i;
/** The floor gate's every stop, stillness beside them: a run that fell still may hang on its own work, so it refuses and says so. */
const STOP_WORDS = new RegExp(`${NO_ROOM.source}|stopped on stillness`, "i");
/**
 * A FULL FORGE WAITS, IT NEVER JUDGES (kīnā the-forge-runs-out-of-process-slots, a-crowded-host-refuses-a-sound-landing): a landing
 * the machine had no room for reads nothing of its heads, so it asks again and names the limit in place of bouncing them. Pure.
 */
export function waitsForRoom(verdict) {
  if (verdict.outcome !== "refused" || !NO_ROOM.test(verdict.why ?? "")) return verdict;
  return { outcome: "fault", why: `the forge had no room for this run, so the crest asks again: ${verdict.why}` };
}

const roomError = (error) => NO_ROOM.test([error?.code, error?.message, error?.stderr, error?.stdout].filter(Boolean).join("\n"));
const throwIfNoRoom = (error) => { if (roomError(error)) throw error; };

/**
 * The fields that answer a crest on its record; `red` names the culprit heads' branches where the walk read them, and a held
 * crest names the `gate` the forge cannot run and the `seat` it awaits. Pure.
 */
export function landFields({ outcome, landed, why, red, gate, seat, contained, walked, base }) {
  return {
    breath: outcome, ...(base ? { base } : {}), ...(landed ? { landed } : {}), ...(walked ? { walked } : {}), ...(contained ? { contained: "yes" } : {}), ...(why ? { why: String(why).replace(/\s+/g, " ") } : {}), ...(red?.length ? { red: red.join(" ") } : {}),
    ...(outcome === "held" ? { gate: gate ?? "", seat: seat ?? HOST_SEAT } : {}),
  };
}

/** The realm the forge wiki holds: an arm's stream rests there (forge-launch.mjs `FORGE_REALM`). */
export const FORGE_REALM = "forge";
/** The breaths of a stream whose body still works (or waits to): a fold leaves it to its hum. */
export const BREATHING = ["ask", "om"];

/**
 * THE LESSONS A LANDED STREAM CARRIES HOME (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin; approved by the operator
 * 2026-12-16): the lines its words tag `gem:` and the lines that lead `hum ·` (a hum's own summary), in order, each once. An agent
 * tags; the fold reads. Pure.
 */
export function lessonsOf(text) {
  const out = [];
  for (const line of String(text ?? "").split(/\r?\n/)) {
    const m = /^[ \t]*(?:[*#!]+[ \t]*)?(?:gem:|hum[ \t]+·)[ \t]*(\S.*)$/i.exec(line);
    if (m && !out.includes(m[1].trim())) out.push(m[1].trim());
  }
  return out;
}
/** The one line a fold lands on its shrine's `#/kulana`: the stream, its landed head, and its lessons. Pure. */
export function foldLine({ stream, sha, day, lessons }) {
  const leaf = String(stream).split("/").pop();
  const said = lessons.length ? lessons.join(" · ") : "its hum named no lesson (no `gem:` or `hum ·` line); git holds its words";
  return `''Folded (${day}, stream ${leaf}, landed ${sha}).'' ${said}`.replace(/\s+/g, " ");
}

/**
 * A LANDED STREAM FOLDS (agathodaemon.folds.at-landing): KAIROS, its head lands, and the trunk's hearing names it (`trunkFolds`). Its lessons append to its shrine's `#/kulana`,
 * then the stream tiddler burns under the base it read, and its home twin with it; git holds the ashes (the forge realm's mirror).
 * ITS STEPS GO WITH IT: each `ah` rests as its own entry beneath the stream (`steps(stream)` -> `[{ title, fields, hash, base }]`), so
 * their lessons lift beside the head's, and each burns once the line has landed. A step that names something `open:` stays.
 * A stream whose body still breathes (`ask`, `om`) takes `landed=<sha>` and waits: its hum is then the fold's kairos (forge-launch.mjs
 * `actOn` folds a stream that rests naming `landed`). The hands: `read(title)` -> `{ fields, hash }` or null in the forge wiki,
 * `kulana(pet, line)`, `lay(title, line)` (lays the spirit's own `#/kulana` where its shrine holds none), `burn(title, hash)`,
 * `twin(title)`, `mark(title, fields)`. Answers what moved, or why nothing did.
 */
export const LANDED_FIELD = "landed";
/** The line by which a step says its work still hangs. */
const OPEN_LINE = /^[ \t]*(?:[*#!]+[ \t]*)?open:[ \t]*\S/im;
/** The slot a fold lands its line in, on the spirit's own shrine. */
export const KULANA_SLOT = "#/kulana";
/**
 * THE ROOT TEXT THAT LAYS A SLOT (spirit.keeps.its-own-lessons): a slot joins its family through its parent's text, never by its own
 * address (`family-joins-by-text`), so the shrine root's `kahea` call for the slot becomes the slot's whole `ahu` block, and a root
 * that calls none takes the block at its end; the split then lands `<root><slot>` and writes the call back. Null where the root
 * already holds the block (the slot stands; a lay owes nothing). Pure.
 */
export function laidText(rootText, slot, line) {
  const text = String(rootText ?? "");
  if (text.includes(`<<~ ahu slot=\`${slot}\`>>`)) return null;
  const block = `<<~ ahu slot=\`${slot}\`>>\n\n${line}\n\n<<~/ahu>>`;
  const call = `<<~ kahea ahu slot=\`${slot}\`>>`;
  return text.includes(call) ? text.replace(call, () => block) : `${text.replace(/\s+$/, "")}${text.trim() ? "\n\n" : ""}${block}`;
}
/**
 * THE LANDING HUMS ITS LANE (forge-hand.landing.hums-its-lane): a lane a harness om'd rests in the home wiki, beside its shrine,
 * and the forge holds no stream for it, so no body's exit ever hums it; its bench lands and its children, `ah/` lines and ear
 * cursor linger as chatter. KAIROS, the trunk's hearing finds its head landed: the landing runs the same final hum the spirit's
 * own `lares spirit hum <pet> stream=<stream>` runs (the hum door, `closeEdge`: the last entry under breath `hum`, the stream
 * `returned`, its summoner joined), never a writer of its own. A lane whose root or any child already breathes `hum` reads
 * hummed and the landing writes nothing; a home twin points at a forge stream, whose own road folds it. The ports: `home(title)`
 * -> `{ fields, hummed }` or null in the home wiki, `hum(pet, stream, words)` -> `{ hummed, why? }`. Answers what moved.
 */
export const landingHumWords = ({ branch, sha }) => `Talos: ${branch}@${sha} landed on the trunk, and no body hummed this lane, so the landing hums it closed through the hum door, as the spirit's own return would.`;
async function landingHum(pet, stream, sha, { home, hum, branch }) {
  if (home === undefined || hum === undefined) return { folded: false, why: "absent" };
  const lane = await home(stream);
  if (!lane?.fields || twinOnly(lane.fields, streamAddressOf(stream, FORGE_REALM))) return { folded: false, why: "absent" };
  if (lane.hummed || lane.fields.breath === "hum") return { folded: false, why: "absent" };
  const leaf = String(stream).slice(SHRINE.length);
  const done = await hum(pet, stream, landingHumWords({ branch: branch ?? `bench/${leaf}`, sha }));
  return done?.hummed ? { folded: false, hummed: true } : { folded: false, why: `the landing hum refused: ${done?.why ?? "the hum door answered nothing"}` };
}

export async function fold(stream, sha, { read, steps = async () => [], kulana, lay, burn, twin, mark, home, hum, branch, now = () => new Date() }) {
  const pet = /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/([a-z0-9][a-z0-9-]*)\//.exec(String(stream ?? ""))?.[1];
  if (!pet) return { folded: false, why: "names no spirit's stream" };
  const live = await read(stream);
  if (!live?.hash) return await landingHum(pet, stream, sha, { home, hum, branch });
  if (BREATHING.includes(live.fields?.breath ?? "")) {
    if (live.fields[LANDED_FIELD] !== sha) await mark(stream, { [LANDED_FIELD]: sha });
    return { folded: false, why: `breathes ${live.fields.breath}; its hum folds it` };
  }
  const under = await steps(stream);
  const line = foldLine({ stream, sha, day: now().toISOString().slice(0, 10), lessons: lessonsOf([...under, live].map((one) => one.fields?.text ?? "").join("\n")) });
  // AN AI STREAM'S LESSON LANDS IN ITS OWN SPIRIT'S SHRINE (spirit.keeps.its-own-lessons): a shrine that calls `#/kulana` but holds
  // no slot yet refuses `spirit-slot-missing`, and the fold lays the slot there, `shrine/spirit/<pet>#/kulana`. A spirit
  // whose pet matches a sprite's name still lays in its own spirit shrine, never the sprite's: the sprite's `#/kulana` takes only
  // what its own deterministic pass writes (lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine).
  try { await kulana(pet, line); } catch (e) {
    if (lay === undefined || !/spirit-slot-missing/.test(`${e?.stderr ?? ""} ${e?.stdout ?? ""} ${e?.message ?? ""}`)) throw e;
    await lay(`${SHRINE}${pet}${KULANA_SLOT}`, line);
  }
  // The head burns last: a step that refuses leaves the stream standing for the next hearing.
  for (const step of under) if (!OPEN_LINE.test(step.fields?.text ?? "")) await burn(step.title, step.base ?? step.hash);
  await burn(stream, live.base ?? live.hash);
  await twin(stream).catch(() => false);
  return { folded: true };
}

/**
 * THE FOLD HEARS THE LANDING, NOT THE ROAD THAT LANDED IT (talos.fold.hears-every-landing): where the house hears its trunk move
 * (the raise hand's reconcile for the host checkout's seat, tools/vulcan-raise.mjs; the forge's wake for every seat it mirrors,
 * tools/forge-launch.mjs `trunkHearing`), every run fact of
 * that seat whose head the trunk `head` now contains folds its arm's stream, whichever hand merged it: the crest walk, or the
 * familiar's own `git merge` and push. A fact naming another seat stands aside; a fact naming none rides the ancestry read alone.
 * The fold names the bench head that landed. A stream already folded reads absent, and a breathing one already marked keeps its
 * mark, so a second hearing writes nothing. The ports: `runs()` -> the ready bench slots' fields, `contains(rev, head)` -> whether the trunk
 * holds the rev, `folds` the fold's hands. Answers the streams it folded, the home lanes its landing hummed closed (`landingHum`),
 * the breathing ones it left to their hum, and each fold that broke (the caller reads the head again at its next wake).
 */
export async function trunkFolds(at, head, { runs, contains, folds, now = () => new Date() }) {
  const out = { folded: [], hummed: [], waits: [], broke: [] };
  for (const fact of await runs()) {
    const seat = seatOfFields(fact);
    if (seat !== null && !sameSeat(seat, at)) continue;
    const rev = String(fact?.head ?? "");
    const stream = streamOf(fact?.branch);
    if (stream === null || !/^[0-9a-f]{7,40}$/.test(rev) || !(await contains(rev, head))) continue;
    try {
      const done = await fold(stream, rev.slice(0, 10), { ...folds, branch: fact.branch, now });
      if (done.folded) out.folded.push(stream);
      else if (done.hummed) out.hummed.push(stream);
      else if (done.why !== "absent") out.waits.push(stream);
    } catch (error) { out.broke.push({ stream, why: lastLine(error) }); }
  }
  return out;
}

/**
 * ONE HEARING PER TRUNK HEAD: a head whose trunk fact already reads `folded=<head>` folds nothing more; otherwise `folding(at, head)`
 * (a `trunkFolds` over the git that holds the seat) folds, and the fact takes `folded=<head>` once no fold broke, so a fold that
 * broke reads again at the next wake. Answers the hearing, or null where the head already stood folded. The ports: `read(title)`
 * -> fields|null, `put(title, fields)`.
 */
export async function hearTrunk(at, head, { read, put, folding }) {
  const title = trunkFactTitle(at);
  if (!head || sameRevision((await read(title))?.folded, head)) return null;
  const heard = await folding(at, head).catch((error) => ({ folded: [], hummed: [], waits: [], broke: [{ stream: "the trunk", why: lastLine(error) }] }));
  if (heard.broke.length === 0) await put(title, { folded: head });
  return heard;
}

/**
 * EVERY SEAT HEARD WHERE ITS GIT STANDS: the forge hears each seat it mirrors off that seat's trunk fact, its `contains` reading
 * that mirror, and stands aside for the seat the host checkout holds (`house`), which the raise hand hears; no seat folds twice.
 * The ports: `mirrors()` -> [{ at, mirror }], `folding(at, head, mirror)`, `read`, `put`. Answers each seat's hearing.
 */
export async function mirrorsHear({ mirrors, house, read, put, folding }) {
  const out = [];
  for (const { at, mirror } of await mirrors()) {
    if (sameSeat(at, house)) continue;
    const head = String((await read(trunkFactTitle(at)))?.head ?? "").trim();
    const heard = await hearTrunk(at, head, { read, put, folding: (seat, h) => folding(seat, h, mirror) });
    if (heard !== null) out.push({ at, head, ...heard });
  }
  return out;
}

/**
 * The titles a filter read answers. A stood-down house answers its await (house-down-get.ts), which names no titles: that answer
 * refuses by the house's own words (forge-config.mjs `standsDown`), so a reader waits through the restand and never reads the
 * await as a wiki that holds no records. Pure.
 */
export function titlesAnswered(stdout, filter) {
  const data = JSON.parse(stdout)?.data;
  if (data?.["house-down"] === true) throw new Error(`the forge wiki did not answer ${filter}: the house stands down (${data.await?.why ?? "no await named"})`);
  return data?.titles ?? [];
}

/** Every ready bench slot the forge wiki holds, with its title: the trunk hearing's `runs` port. */
export async function forgeRuns() {
  const filter = benchFilterOf(`field:state[${BENCH_READY}]`);
  const { stdout } = await exec("lares", ["get", `title=${wikiTitle(RUN_RECIPE)}`, `filter=${filter}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const out = [];
  for (const title of titlesAnswered(stdout, filter)) { const live = await doorRead(title, RUN_RECIPE); if (live) out.push({ title, ...live.fields }); }
  return out;
}

/** Read every crest page from the forge; never mistake a truncated page for the whole history. */
export async function forgeCrests({ head } = {}) {
  if (!/^[0-9a-f]{7,40}$/.test(String(head ?? ""))) throw new Error("a commit head must name the crest history read");
  const filter = `[tag[crest]field:subscribable[sweep]] [tag[crest]field:landed[${head.slice(0, 10)}]]`, fields = "title,breath,landed,caused-by,walked,owners,forge,repo,target,subscribable,contained,ci-signature,ci-head,ci-url,ci-failures";
  const out = [], seen = new Set();
  let after = null;
  for (;;) {
    let stdout;
    try { ({ stdout } = await exec("lares", ["get", `title=${wikiTitle("forge")}`, `filter=${filter}`, `fields=${fields}`, ...(after ? [`after=${after}`] : []), "json=true"], { maxBuffer: 16 * 1024 * 1024 })); }
    catch (error) {
      if (after && /filter-cursor-stale/.test(String(error.stdout ?? ""))) { after = null; out.length = 0; seen.clear(); continue; }
      throw error;
    }
    const data = JSON.parse(stdout)?.data;
    if (!Array.isArray(data?.entries) || data?.["house-down"]) throw new Error("the forge did not answer its crest history");
    if (data.entries.some((entry) => entry.omitted?.length)) throw new Error("the forge omitted fields from its crest history");
    out.push(...data.entries.map((entry) => entry.fields));
    if (!data.next) return out;
    if (seen.has(data.next)) throw new Error("the forge's crest history repeated its page cursor");
    seen.add(data.next); after = data.next;
  }
}

/** The reading a crest holds of one finished run (`crestReadings`), or null where none does. */
export async function forgeReading(run) {
  const { stdout } = await exec("lares", ["get", `title=${wikiTitle("forge")}`, `filter=[tag[crest]field:ci-run[${run}]limit[1]]`, "fields=ci-read", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  return JSON.parse(stdout)?.data?.entries?.[0]?.fields?.["ci-read"] ?? null;
}

/** One canonical failing-step set: order and duplicated gate names do not create a new red. */
export function failureSignature(failing) {
  return JSON.stringify([...new Set((failing ?? []).flatMap((f) => f.steps?.length ? f.steps.map((step) => String(step)) : [`job without a named step: ${f.job}`]))].sort());
}

const sameTrunk = (r, seat, branch) => r.forge === seat?.forge && r.repo === seat?.repo && r.target === branch;
/** The landed crest that pushed `head`, or null. Pure. */
export const crestAt = (records, { seat, branch, head }) => records.find((r) => sameTrunk(r, seat, branch) && r.breath === "landed" && r.subscribable !== "sweep"
  && r.contained !== "yes" && typeof r.landed === "string" && r.landed.length >= 7 && head.startsWith(r.landed)) ?? null;

/** Failing names (`<file> > <test>`) folded by file, so one broken file reads as one thing: a lone test keeps its name, many read as a count. Pure. */
export function byFile(names) {
  const files = new Map();
  for (const name of names) { const [file, ...test] = name.split(" > "); files.set(file, [...(files.get(file) ?? []), test.join(" > ")]); }
  return [...files].map(([file, tests]) => `${file} (${tests.length === 1 ? tests[0].slice(0, 120) : `${tests.length} tests`})`).join("; ");
}

/**
 * THE MAKERS OF A SPAN OF THE TRUNK: the pets whose benches its merges name (`Merge remote-tracking branch 'origin/bench/<pet>/…'`),
 * each once. A word goes to the pet: the stream that landed folded with its landing, and no body reads a folded stream's inbox. Pure.
 */
export const makersIn = (subjects) => [...new Set([...String(subjects ?? "").matchAll(/'origin\/(bench\/[^']+)'/g)].map((m) => petOf(m[1])).filter(Boolean))];

/** The crest and earlier sweep evidence in first-parent order, bounded by the last green. */
export function redCrestOf({ records, ancestry, head, signature, seat, branch, title }) {
  const same = (r) => sameTrunk(r, seat, branch);
  const matches = (short, full) => typeof short === "string" && short.length >= 7 && full.startsWith(short);
  const at = (r) => String(r["ci-head"] || String(r["caused-by"] ?? "").split("@").at(-1));
  const sweeps = records.filter((r) => same(r) && r.subscribable === "sweep" && r.title !== title);
  for (const ancestor of ancestry) {
    const onHead = sweeps.filter((r) => matches(at(r), ancestor));
    if (onHead.some((r) => r.breath === "refused" && r["ci-signature"] === signature)) return { duplicate: true };
    // A covering read and the covered head's own sweep can both ask about this very head; neither may wait on the other.
    if (ancestor === head) continue;
    if (onHead.some((r) => r.breath === "landed")) break;
    const unnamed = onHead.find((r) => r.breath === "refused" && !r["ci-signature"]);
    if (unnamed) return { pending: true, reopen: unnamed.title };
    if (onHead.some((r) => r.breath === "ask")) return { pending: true };
    const held = onHead.find((r) => r.breath === "held");
    if (held) return { pending: true, reopen: held.title };
  }
  const crest = crestAt(records, { seat, branch, head });
  return crest ? { crest } : { missing: true };
}
/** A `contains(rev, head)` over one git dir: `fetch()` once before the first read, then the ancestry read. */
export function containsOver(gitDir, fetch) {
  let fetched = null;
  return async (rev, head) => {
    fetched ??= fetch();
    await fetched;
    try { await exec("git", ["-C", gitDir, "merge-base", "--is-ancestor", rev, head]); return true; } catch { return false; }
  };
}

/**
 * THE HOST SEAT'S HAND ACT (the-forge #/seams 5): a held crest lands ONE named record for the seat it awaits, one per relation, so a
 * repeated hold rewrites it. Its cure walks every held crest (`--seat`), so the record never needs to list them. Pure.
 */
export const HAND_ACT_DIR = "lar:///ha.ka.ba/memory/forge/hand-acts";
export const SEAT_ACT = `${HAND_ACT_DIR}/host-seat`;
export const SEAT_CURE = "node tools/talos-land.mjs --seat";
export function seatActOf({ crest, gate, why }) {
  return { kind: "hand-act", asker: "talos-sprite", relation: "host-seat", seat: HOST_SEAT, crest, gate: gate ?? "", why: String(why ?? "").replace(/\s+/g, " "), cure: SEAT_CURE, state: "asked" };
}

/**
 * THE CREST'S GATE IN THE BETA ERA (`$:/config/lares/talos/era`, Talos #/kulana): GitHub's sharded CI judges each head the arm
 * pushed, and the landing reads that verdict (tools/ci-verdict.mjs) before its push, never a local suite. The beta flip drops
 * `bench/**` from `.github/workflows/ci.yml`'s `branches-ignore` by hand, so a pushed bench head raises the run this gate reads. Every head must read green at its own sha: a red head refuses by name,
 * and a head nothing measured yet (`unread`), or a read that could not reach GitHub (`unreadable`), holds the crest for the host
 * seat, which reads again later and lands it. A `network` red (ciRead `weighNetwork`) holds the same way, owed and never refused;
 * a scoped green walks to the nearest first-parent head whose run ran the cells (tools/ci-verdict.mjs `witnessOf`) before it
 * reaches this gate. Pure over the readings, in the crest's order.
 */
export const CI_GATE = "the CI verdict on each pushed head";
export function ciGateOf(readings) {
  const red = readings.filter((r) => r.state === "red");
  if (red.length) return { outcome: "refused", red: red.map((r) => r.branch), why: red.map((r) => `CI reads ${r.branch}@${r.sha.slice(0, 10)} red: ${r.why}`).join("; ") };
  const waits = readings.filter((r) => r.state !== "green");
  if (waits.length) return { outcome: "held", gate: `ci-verdict ${waits.map((r) => `${r.branch}@${r.sha}`).join(" ")}`, seat: HOST_SEAT, why: waits.map((r) => `CI reads ${r.branch}@${r.sha.slice(0, 10)} ${r.state}: ${r.why}`).join("; ") };
  return null;
}
/** The gate an alpha landing names: CI reads the pushed trunk after it lands (the whole-tier sweep), never ahead of the push. */
export const CI_AFTER = "the genesis bake and its parity; CI reads the pushed trunk after";
/** The one tree a landing takes a side on and re-cuts: genesis follows the tree as a build write. */
export const GENESIS = "genesis/";
/** Whether every conflicted path stands under genesis/, so the landing takes the trunk's side and the bake re-cuts it. Pure. */
export const genesisOnly = (paths) => paths.length > 0 && paths.every((p) => p.startsWith(GENESIS));
/** The merge subject a landing writes onto `trunk`, as the familiar's hand wrote each (`git log --merges <trunk>`). Pure. */
export const mergeMessage = (branch, trunk) => `Merge remote-tracking branch 'origin/${branch}' into ${trunk}`;
/** The subject of the commit that carries a landing's build writes and genesis bake. Pure. */
export const BAKE_MESSAGE = "lar:///talos.carries.the-whole-landing/bake — the landing's build writes and genesis bake, re-cut from the merged tree";

/**
 * THE LANDING'S OWN DUTY (tools/genesis-parity-witness.sh: genesis follows the tree, no hand between): bake genesis from the merged
 * and built tree, commit what the build and the bake wrote (nothing where the skins stood still), then read genesis parity. A throw
 * names the red step. The ports: `run(cmd, args, opts)`, `git(args)`.
 */
export async function bakeLanding(bench, { run, git }) {
  // THE BENCH BAKES ITS OWN GENESIS: the forge image names LAR_GENESIS=/app/genesis for its own vessel, and the bake reads that
  // name before its default, so the landing names the bench's genesis/ for both the bake and the parity read.
  const env = { ...process.env, LAR_GENESIS: join(bench, GENESIS) };
  // THE LANDING RUNS THE STAMP WRITER ITSELF (lar:///ha.ka.ba/kina/a-landing-leaves-its-stamp-behind): a node-package code-meme's
  // `source-sha256` digests a file outside tw5 (`uds-channel/seat.ts`), yet its only writer, sync-heleuma, rides tw5's build, and the
  // build cache keys tw5 on tw5's own bytes and its deps (never lararium-node). A landing that moved only that source read a tw5 HIT,
  // so no build restamped the anchor, `add -u` found nothing, and every later fresh build wrote the stamp into a dirty tree.
  await run("pnpm", ["--filter", "@lararium/tw5", "build:heleuma"], { cwd: bench, env });
  await run("pnpm", ["--filter", "@lararium/node", "build:genesis"], { cwd: bench, env });
  // The bake rewrites the tw5 plugin files the tw5 stamp digests, so the landing re-stamps that package, as the familiar's hand
  // did after each bake; type-parity (CI's rest cell) otherwise reads the landed dist as stale.
  await run("node", ["tools/stamp-build.mjs", ".", "--pkg", "lararium-tw5"], { cwd: bench, env });
  await git(["-C", bench, "add", "-u"]);
  if (existsSync(join(bench, GENESIS))) await git(["-C", bench, "add", "-A", "--", GENESIS]);
  let moved = false;
  try { await git(["-C", bench, "diff", "--cached", "--quiet"]); } catch { moved = true; }
  if (moved) await git(["-C", bench, "commit", "-q", "-m", BAKE_MESSAGE]);
  await run("bash", ["tools/genesis-parity-witness.sh"], { cwd: bench, env });
  return { moved };
}

/**
 * THE STREAM THAT MADE A CONFLICT WAKES AGAIN (talos.carries.the-whole-landing): a merge that conflicts outside genesis asks the
 * arm's own stream to breathe `ask` once more, its verdict line already standing there, so the body that wakes reads why. Once per
 * head (`rewoke=<sha>`), and never while a body still breathes on it. Answers the fields to put, or null. Pure.
 */
export function rewakeFieldsOf(fields, sha, now = new Date()) {
  if (!fields || BREATHING.includes(fields.breath ?? "") || fields.rewoke === sha) return null;
  if (fields.subscribable !== "om") return null;
  return { breath: "ask", asked: now.toISOString(), rewoke: sha };
}

/** One ci-verdict reading of a pushed head, through the reader's JSON door; an exit with no JSON reads `unreadable`. */
// THE READER RUNS FROM THE TREE IT JUDGES: `tree` names the land bench or the sweep's tree pinned to the landed sha, whose own
// tools/ci-verdict.mjs runs there. The forge's code tree links into the host's live checkout, which a hand moves under the running
// forge, so no read runs from it. A tree standing absent (a reap took it, or no cut made it) reads `unreadable` in words naming
// that tree and the sha to cut it at, never a bare `spawn node ENOENT` off the missing cwd.
export async function ciRead(branch, sha, { tree, rerun = (id) => exec("gh", ["run", "rerun", String(id), "--failed"], { cwd: tree }) }) {
  const reader = join(tree, "tools", "ci-verdict.mjs");
  if (!existsSync(reader)) return { state: "unreadable", why: `no tree stands at ${tree} holding tools/ci-verdict.mjs (a reap took it, or no cut made it); cut a tree at ${sha} and read again` };
  let stdout = "", why = "";
  try { ({ stdout } = await exec(process.execPath, [reader, "--branch", branch, "--head", sha, "--json"], { cwd: tree, maxBuffer: 16 * 1024 * 1024 })); }
  catch (error) { stdout = String(error?.stdout ?? ""); why = lastLine(error); }
  let v;
  try { v = JSON.parse(stdout); }
  catch { return { state: "unreadable", why: why || "ci-verdict answered no reading" }; }
  return weighNetwork({ state: v.state === "unreadable" && /HTTP 429/.test(v.why ?? "") ? "rate-limited" : String(v.state), why: String(v.why ?? ""), network: v.network === true, run: v.run ?? null, url: v.url ?? null, failing: v.failing ?? [], names: v.failingNames ?? null, attempt: Number(v.attempt ?? 1), ...(typeof v.coveredBy === "string" ? { coveredBy: v.coveredBy } : {}) }, { rerun });
}

/**
 * WHERE A HEAD READS IN THE TRUNK'S FULL RUNS (landings ride five waters). `runs` lists the trunk's dispatched runs, each a whole
 * battery; `contains(sha)` says whether that run's head carries this one. A head whose own run ran on answers by it. A head whose
 * run gave way, or that never asked for one (notes alone), reads at the first later run that ran on and carries it: no head waits
 * on a verdict that cannot come. Null where no full run speaks for the head yet. Runs order by id, never by a clock. Pure.
 */
export function fullRunOf(runs, sha, contains) {
  const ran = runs.filter((r) => r.conclusion !== "cancelled").sort((a, b) => a.databaseId - b.databaseId);
  return ran.findLast((r) => r.headSha === sha) ?? ran.find((r) => r.headSha !== sha && contains(r.headSha)) ?? null;
}

/**
 * WHAT A FINISHED RUN SAID RESTS ON THE CREST THAT ASKED: `ci-run` names the run and its attempt, `ci-read` holds the whole reading. A
 * finished run never changes, so every later sweep, past a restart too, reads it off the forge wiki, and it burns with its crest.
 */
export const crestReadings = ({ title, heldReading, put }) => ({
  async get(run) { try { return JSON.parse(await heldReading(run)); } catch { return null; } },
  put: async (run, reading) => { await put(title, { "ci-run": run, "ci-read": JSON.stringify(reading) }).catch(() => {}); },
});

/**
 * ONE LOOK ANSWERS THE WHOLE LINE (lar:///ha.ka.ba/kina/stale-sweeps-spend-the-ci-allowance): the first sweep of a line asks GitHub
 * for the trunk's full runs, and every sweep behind it reads that same answer, a refusal among them (`line`, held by `talosWalk`
 * until the line empties). A red pays once for its failing names, ever: a whole reading rests on a crest (`crestReadings`, `kept`). Only a head no full run speaks for looks at its own checks: a push
 * whose small checks failed asks for no full run, and a trunk that dispatches none carries its verdict there. Small checks alone
 * never read green.
 */
export async function ciSweepRead(branch, sha, { tree, get = curlGet, detail = ciRead, line = new Map(), kept = null } = {}) {
  const once = async (key, look) => { if (!line.has(key)) line.set(key, Promise.resolve().then(look)); return line.get(key); };
  try {
    const origin = (await exec("git", ["remote", "get-url", "origin"], { cwd: tree })).stdout.trim();
    const repo = repoOf(origin);
    if (!repo) return { state: "unreadable", why: "origin names no GitHub repository" };
    const names = (at) => once(`names ${repo} ${at}`, () => detail(branch, at, { tree }));
    const runs = await once(`runs ${repo} ${branch}`, () => (get(`repos/${repo}/actions/workflows/ci.yml/runs?branch=${encodeURIComponent(branch)}&event=workflow_dispatch&per_page=100`).workflow_runs ?? []).map(runReading));
    const carries = new Set();
    for (const { headSha } of runs) {
      // A head the mirror has not fetched yet carries nothing this look can prove.
      try { await exec("git", ["merge-base", "--is-ancestor", sha, headSha], { cwd: tree }); carries.add(headSha); } catch { /* not carried */ }
    }
    const run = fullRunOf(runs, sha, (head) => carries.has(head));
    if (run === null) {
      const reading = checkVerdict(checkRunsForHead(repo, sha, { get }), sha);
      if (reading.state !== "red" && (runs.length > 0 || (reading.state !== "cancelled" && !reading.smallOnly))) return reading;
      const full = await names(sha);
      return { ...full, url: full.url ?? reading.url, run: full.run ?? reading.run };
    }
    if (run.headSha !== sha) return { state: "unread", coveredBy: run.headSha, why: `the full run ${run.databaseId} carries this head` };
    const base = { run: run.databaseId, url: run.url, head: sha };
    if (run.status !== "completed") return { ...base, state: "unread", why: `run ${run.databaseId} still reads ${run.status}` };
    if (run.conclusion === "success") return { ...base, state: "green", why: `run ${run.databaseId} completed success` };
    const whole = `run-${run.databaseId}-${run.attempt}`;
    const held = await once(`held ${whole}`, async () => await kept?.get(whole) ?? null);
    if (held) return held;
    const full = await names(sha);
    const reading = { ...full, url: full.url ?? run.url, run: full.run ?? run.databaseId };
    if (reading.state === "red" && reading.names?.state === "read") await kept?.put(whole, reading);
    return reading;
  } catch (error) {
    const why = lastLine(error);
    return { state: /HTTP 429/.test(why) ? "rate-limited" : "unreadable", why };
  }
}

/**
 * RED: NETWORK HOLDS, NEVER REFUSES (talos.the-ci-read.weighs-what-ran): a red whose failed steps all reached the network for the
 * tree (tools/ci-verdict.mjs `networkRed`) measured no code. On the run's first attempt Talos re-runs its failed jobs once
 * (`gh run rerun <id> --failed`) and holds the crest owed; a red on a later attempt asks no rerun, holds, and names the second
 * network red. The run's own attempt count marks "once", never a clock. A reading of any other state passes through as it stands.
 */
export async function weighNetwork(reading, { rerun }) {
  if (reading.state !== "red" || reading.network !== true) return reading;
  const run = reading.run;
  if (run == null) return { ...reading, state: "network", why: `red: network on a run no id names; held, no rerun asked — ${reading.why}` };
  if ((reading.attempt ?? 1) >= 2) return { ...reading, state: "network", why: `second network red: run ${run} attempt ${reading.attempt} failed again only reaching the network for the tree; held, no further rerun — ${reading.why}` };
  try { await rerun(run); }
  catch (error) { return { ...reading, state: "network", why: `red: network on run ${run}; its rerun refused (${lastLine(error)}); held — ${reading.why}` }; }
  return { ...reading, state: "network", why: `red: network on run ${run}: re-ran run ${run}'s failed jobs once (attempt 2 owed); held — ${reading.why}` };
}

const hhmm = (now = new Date()) => now.toISOString().slice(11, 16);
const lastLine = (error) => {
  const lines = [error?.stderr, error?.stdout, error?.message, error?.code].filter(Boolean).join("\n").trim().split("\n").filter(Boolean);
  const room = lines.find((line) => STOP_WORDS.test(line));
  if (room) {
    const at = room.search(STOP_WORDS);
    return room.slice(Math.max(0, at - 100), at + 300).replace(/\s+/g, " ");
  }
  return (lines.slice(-3).join(" ") || String(error)).replace(/\s+/g, " ").slice(0, 400);
};

/**
 * The domain arm's hands, as ports so a test drives them: `git(args, cwd)`, `run(cmd, args, opts)`, `put(title, fields)`,
 * `append(title, text)`, `provision(bench)`, `refresh(branch)` (fetch the trunk and the branch into the mirror), `claim(bench)`,
 * `release(bench)`, `scratch()` (a fresh LAR_ROOT per suite), `era()` (`alpha` | `beta`, the forge wiki's `$:/config/lares/talos/era`),
 * `trunk({ forge, repo })` (the trunk the forge wiki's entry names for the crest's seat, read where the crest names no target).
 * The walk folds no stream: it lays the trunk fact, and the trunk's hearing folds every head that landed (`trunkFolds`).
 * The hands stand over the crest's seat: their mirror clones the repo the crest names (tools/forge-launch.mjs `talosHandsHere`).
 */
/** Vulcan's trunk fact a landing lays for its seat: the head `trunk` names now, at the forge. Pure. */
export const trunkFactOf = (landed, trunk, seat) => ({ head: String(landed), branch: trunk, forge: seat.forge, repo: seat.repo, place: "forge-node" });

/**
 * THE ANSWER LANDS ON EVERY EXIT: a walk that throws anywhere (a trunk read, the mirror's refresh, the bench's cut, before or
 * after its own guards) answers `fault` on the crest with the throw's words, so its heads can gather again.
 * A put that itself refuses throws on: the door that carries the answer broke, and the keeper owes it.
 */
export async function land(open, hands) {
  try { return await walkCrest(open, hands); }
  catch (error) {
    const verdict = { outcome: "fault", why: `talos-hand-broken: ${lastLine(error)}` };
    await hands.put(open.title, landFields(verdict));
    return verdict;
  }
}

async function walkCrest(open, hands) {
  if (open.ask?.sweep === true) return sweepLand(open, hands);
  const { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch, ci = null, bake = null, rewake = null, era = () => "alpha", trunk: trunkHand = readForgeTrunk, aside = benchInForge, now = () => new Date(), shore = SHORE } = hands;
  const asked = open.ask?.heads ?? [];
  let heads = asked;
  // THE CREST NAMES ITS SEAT: the (forge, repo) its heads ride; a crest naming none lands nothing and says so.
  const at = seatOfFields(open.ask);
  if (at === null) {
    const verdict = { outcome: "refused", why: "the crest names no forge and repo, so no trunk and no mirror stand for it" };
    await put(open.title, landFields(verdict));
    return verdict;
  }
  // THE CREST NAMES ITS TRUNK (the gates read it off the forge wiki); a crest naming none reads its seat's entry.
  const trunk = open.ask?.target || (await trunkHand(at));
  // A crest that walked another head than it asked names the heads it walked (`walked`), so its answer reads true of them.
  let walked = null;
  let baseAt = null;
  const answerBoth = async (answered) => {
    const given = waitsForRoom(answered);
    const verdict = walked ? { ...given, walked } : given;
    await put(open.title, landFields({ ...verdict, ...(baseAt && verdict.outcome === "refused" ? { base: baseAt } : {}) }));
    // A held crest names the seat's hand act, so the operator's attention it costs stays visible (one record per relation).
    if (verdict.outcome === "held") await put(SEAT_ACT, seatActOf({ crest: open.title, gate: verdict.gate, why: verdict.why })).catch(() => {});
    // A lone head's verdict is its own; a landed crest lands every head and a held crest holds every head. A red crest of many
    // bisects, so it speaks to no arm yet.
    // THE TRUNK MOVED: the landing lays Vulcan's trunk fact before any verdict line, so kilo's pass hears it and proposes the
    // raise (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise), and the verdict line's own shore event wakes a trunk hearing that
    // finds the fact standing: the hearing folds each arm's stream with its verdict line in it (`hearTrunk`). A contained crest
    // moved nothing.
    if (verdict.outcome === "landed" && !verdict.contained && verdict.landed) await put(trunkFactTitle(at), trunkFactOf(verdict.landed, trunk, at)).catch(() => {});
    if (verdict.outcome !== "fault" && (heads.length === 1 || verdict.outcome !== "refused")) {
      for (const h of heads) {
        const stream = streamOf(h.branch);
        if (stream) await append(stream, `\n${verdictLine({ at: hhmm(now()), about: `${h.branch}@${h.sha}`, trunk, ...verdict })}\n`).catch(() => {});
      }
    }
    return verdict;
  };
  if (heads.length === 0) return answerBoth({ outcome: "refused", why: `crest-malformed: caused-by names no <branch>@<sha>` });
  // The branches a landed crest walked shed against the trunk head it holds; the shed never throws, so the answer still lands.
  const shedOf = async (walkedHeads, head) => (await shedLanded({ git, mirror, trunk, head, branches: walkedHeads.map((h) => h.branch) }).catch(() => [])).filter((r) => r.shed).map((r) => r.branch);

  // THE CREST READS THE HEAD ORIGIN HOLDS (forge-hand.the-crest.reads-the-head-origin-holds): each bench walks at the head its
  // branch names on origin as the walk takes it (the refresh fetches a moved ref into the mirror), never the head a heard record
  // or a refused crest carried; a branch absent from origin walks the sha the crest asked.
  heads = [];
  for (const h of asked) { await refresh(h.branch); heads.push({ ...h, sha: (await originHeadOf(git, mirror, h.branch)) ?? h.sha }); }
  if (heads.some((h, i) => h.sha !== asked[i].sha)) walked = heads.map((h) => `${h.branch}@${h.sha}`).join(" ");
  const about = heads.map((h) => `${h.branch}@${h.sha}`).join(" ");
  const bench = await mkdtemp(join(benches, "talos-"));
  await rm(bench, { recursive: true, force: true });
  claim(bench);
  let gates;
  try {
    await git(["-C", mirror, "worktree", "add", "--detach", bench, `refs/remotes/origin/${trunk}`]);
    const base = (await git(["-C", bench, "rev-parse", "HEAD"])).trim();
    baseAt = base;
    // Each head MERGES in the crest's order (`--no-ff`, as the familiar's hand landed every bench), so a resolution an arm made
    // when it merged the trunk in rides with its work; a pick of its non-merge commits replayed each and re-conflicted there.
    // A head the trunk already holds brings nothing.
    // Every merge names the walk's own tree's seal driver, whose build the bench lacks (`memSealDriverOf`).
    let brought = 0;
    for (const h of heads) {
      try { await git(["-C", bench, "cat-file", "-e", `${h.sha}^{commit}`]); }
      catch (error) { throwIfNoRoom(error); if (error?.code === 128 && !/not a valid object|bad object/i.test(String(error.stderr ?? error.message))) throw error; return await answerBoth({ outcome: "refused", red: [h.branch], why: `${h.sha} stands nowhere on origin/${h.branch}; push it first` }); }
      try { await git(["-C", bench, "merge-base", "--is-ancestor", h.sha, "HEAD"]); continue; } catch (error) { throwIfNoRoom(error); if (error?.code === 128) throw error; /* the head brings work */ }
      try { await git(["-C", bench, "-c", `merge.mem-seal.driver=${memSealDriverOf(shore)}`, "merge", "--no-ff", "--no-edit", "-m", mergeMessage(h.branch, trunk), h.sha]); }
      catch (error) {
        if (waitsForRoom({ outcome: "refused", why: lastLine(error) }).outcome === "fault") return await answerBoth({ outcome: "refused", why: lastLine(error) });
        const conflicted = (await git(["-C", bench, "diff", "--name-only", "--diff-filter=U"]).catch((e) => { throwIfNoRoom(e); return ""; })).split("\n").filter(Boolean);
        if (!conflicted.length) throw error;
        if (genesisOnly(conflicted)) {
          // GENESIS TAKES A SIDE, THEN THE BAKE RE-CUTS IT: genesis follows the tree (a build write), so the trunk's whole genesis
          // stands for the merge and the bake below re-cuts it from the merged tree.
          await git(["-C", bench, "rm", "-r", "-q", "-f", "--", GENESIS]);
          await git(["-C", bench, "checkout", "HEAD", "--", GENESIS]);
          await git(["-C", bench, "commit", "--no-edit", "-q"]);
        } else {
          await git(["-C", bench, "merge", "--abort"]).catch(() => {});
          const why = `the merge of ${h.branch}@${h.sha} into ${trunk} conflicts${conflicted.length ? ` in ${conflicted.join(", ")}` : ""} (${lastLine(error)}); merge ${trunk} into your branch`;
          // A CONFLICT OUTSIDE GENESIS RE-WAKES THE STREAM THAT MADE IT, once per head, so its arm cures what only it can read.
          if (rewake) { const stream = streamOf(h.branch); if (stream) await rewake(stream, h.sha, why).catch(() => {}); }
          return await answerBoth({ outcome: "refused", red: [h.branch], why });
        }
      }
      brought++;
    }
    // CONTAINED: a crest whose every commit already stands on the trunk landed before it asked; it answers landed, never refused.
    if (brought === 0) return await answerBoth({ outcome: "landed", contained: true, landed: base.slice(0, 10), why: `contained: every commit of ${about} already stands on ${trunk}@${base.slice(0, 10)}`, shed: await shedOf(heads, base) });
    const paths = (await git(["-C", bench, "diff", "--name-only", `${base}..HEAD`])).split("\n").filter(Boolean);
    gates = gatesOf(paths);
    try { await provision(bench); }
    catch (error) { return await answerBoth({ outcome: "refused", why: `the build refused: ${lastLine(error)}`, gates }); }
    // THE ERA ROUTES THE GATE (Talos #/kulana), read at each landing so a flip needs no restart. With a CI hand: alpha pushes on
    // the landing's own duty and CI judges the trunk after; beta reads CI's verdict at each head before the push. With none, the
    // local suites and witnesses gate the push in either era.
    const beta = ci !== null && (await era()) === "beta";
    if (ci !== null) {
      if (beta) {
        // THE BETA LANDING: every head reads green at its own sha before the push; a red head refuses by name, an unread one holds.
        const readings = [];
        for (const h of heads) readings.push({ ...h, ...(await ci(h.branch, h.sha, bench).catch((error) => ({ state: "unreadable", why: lastLine(error) }))) });
        gates = { ...gates, ci: CI_GATE };
        const stop = ciGateOf(readings);
        if (stop) return await answerBoth({ ...stop, gates });
      } else {
        // THE ALPHA LANDING (lar:///ha.ka.ba/memory/rulings/land-early-ci-delivers): the push holds only on what the landing alone
        // can do, the merge, the build, the genesis bake and genesis parity. No suite and no witness runs
        // here (the operator, 2026-12-20: "CI carries the full QA weight _after_ crests land"); CI judges the pushed trunk after, through the sweep,
        // and a red two branches make between them gets its cure landed after.
        gates = { ...gates, ci: CI_AFTER };
      }
      if (bake) {
        try { await bake(bench); }
        catch (error) { return await answerBoth({ outcome: "refused", why: `the genesis bake or its parity reads red: ${lastLine(error)}`, gates }); }
      }
    } else {
      for (const pkg of gates.packages) {
        try { await run("npx", ["vitest", "run"], { cwd: join(bench, "packages", pkg), env: { ...process.env, LAR_ROOT: await scratch() } }); }
        catch (error) { return await answerBoth({ outcome: "refused", why: `the ${pkg} suite reads red: ${lastLine(error)}`, gates }); }
      }
      try { await run("bash", gates.witnesses, { cwd: bench }); }
      catch (error) { return await answerBoth({ outcome: "refused", why: `the witness fleet reads red: ${lastLine(error)}`, gates }); }
      if (gates.host.length) return await answerBoth({ outcome: "held", gate: gates.host.join(" "), seat: HOST_SEAT, why: `the change touches tools/, and ${gates.host.join(", ")} runs only at a host seat`, gates });
    }
    // THE LAST LOOK BEFORE THE PUSH: a hand may set a head aside while its crest builds, and the push is the last joint where that
    // still stops it. The crest refuses naming no culprit, so the gates bisect it and the rest crest again without that head.
    const dropped = [];
    for (const h of heads) { const why = asideWhyOf(await aside(at, h.branch), h.sha); if (why) dropped.push(`the crest drops ${h.branch}@${h.sha}, ${why}`); }
    if (dropped.length) return await answerBoth({ outcome: "refused", why: dropped.join(" · "), gates });
    try { await git(["-C", bench, "push", "origin", `HEAD:refs/heads/${trunk}`]); }
    catch (error) {
      throwIfNoRoom(error);
      return await answerBoth({ outcome: "fault", why: `push to ${trunk} failed: ${lastLine(error)}`, gates });
    }
    const pushed = (await git(["-C", bench, "rev-parse", "HEAD"])).trim();
    // THE LANDING SHEDS ITS BRANCH: each head the push carried leaves origin where the pushed trunk holds it (`shedLanded`).
    const shed = await shedOf(heads, pushed);
    return await answerBoth({ outcome: "landed", landed: pushed.slice(0, 10), gates, shed });
  } catch (error) {
    return answerBoth({ outcome: "fault", why: `talos-hand-broken: ${lastLine(error)}`, gates });
  } finally {
    await git(["-C", mirror, "worktree", "remove", "--force", bench]).catch(() => {});
    await rm(bench, { recursive: true, force: true }).catch(() => {});
    release(bench);
  }
}

/**
 * THE WHOLE-TIER SWEEP (the alpha era, Talos #/kulana): after a landing, GitHub's sharded CI judges the trunk whole at the sha the
 * landing pushed, and the sweep reads that verdict on the record that asked: `landed` green, `refused` red (fix forward), `held` for
 * the host seat while CI has not read it. It speaks to no arm's stream. No CI hand: it holds for the seat by name.
 */
/**
 * THE SWEEP WAITS ON A RUN STILL RUNNING (talos.carries.the-whole-landing): a landing pushes before CI reads it, so the sweep's first
 * read mostly finds the run still going (`unread`). It reads again under the house poll law (CI reads at least three minutes apart;
 * ci-verdict.mjs), one read a pass, the crest asking again, so no count gives up and no pin rests held between reads. The verdict alone decides.
 */
export const SWEEP_PAUSE_MS = 4 * 60 * 1000;
/**
 * A COVERED HEAD TAKES THE COVERING HEAD'S VERDICT (landings ride five waters, step 2): on a gated trunk one full run flies and the newest head
 * waits, so a head between them loses its run before any job began and never gets a verdict of its own (`coveredBy`, ci-verdict.mjs). The reader
 * follows to the head that took its place, and on where that one lost its place too. Each hop names a newer run, so a head met twice ends the walk
 * unread: no head holds a crest for a verdict that cannot come. The answer names the head it was read at (`at`).
 */
export async function readCovered(ci, branch, sha, tree) {
  const met = new Set([sha]);
  let reading = await ci(branch, sha, tree);
  while (typeof reading.coveredBy === "string" && !met.has(reading.coveredBy)) {
    const at = reading.coveredBy;
    met.add(at);
    const next = await ci(branch, at, tree);
    reading = { ...next, at, why: `${sha.slice(0, 10)} lost its run to the newer head ${at.slice(0, 10)}, whose reading stands for it: ${next.why}` };
  }
  return met.size > 1 ? { ...reading, covered: [...met].slice(0, -1) } : reading;
}

/** Only an explicitly followed covering chain, or the same head, clears a held sweep. */
export async function clearCoveredSweeps({ records, reading, head, seat, branch, title, put, verdict, ancestry = [], fields = {} }) {
  const covered = [...(reading.covered ?? []), reading.at ?? head];
  for (const r of records) {
    if (r.title === title || r.subscribable !== "sweep" || r.breath !== "held" || r.forge !== seat?.forge || r.repo !== seat?.repo || r.target !== branch) continue;
    const m = /^(.*)@([0-9a-f]{7,40})$/.exec(String(r["caused-by"] ?? ""));
    if (!m || m[1] !== branch) continue;
    if (covered.some((sha) => sha.startsWith(m[2]))) {
      await put(r.title, { ...landFields(verdict), ...fields, why: `covered by ${String(reading.at ?? head).slice(0, 10)}: ${verdict.why}`, "ci-head": reading.at ?? head });
    } else if (ancestry.some((sha) => sha.startsWith(m[2]))) {
      // The verdict may cover it; only that head's check-run reading can establish the cancellation.
      await put(r.title, { breath: "ask", why: `a newer verdict at ${String(reading.at ?? head).slice(0, 10)} asks this held sweep to read coverage` });
    }
  }
}
// THE SWEEP HOLDS NO PIN BETWEEN READS (forge-hand.the-raise.wakes-the-forge): one read a pass; a run still going answers `ask` and the next image reads again.
export async function sweepLand(open, { put, refresh, git, mirror, benches, ci = null, sweepCi = ci, line, crests = null, heldReading = null, notify = null, claim = () => {}, release = () => {} }) {
  const head = open.ask?.heads?.[0];
  const kept = heldReading && crestReadings({ title: open.title, heldReading, put });
  let reading;
  const answer = async (verdict, fields = {}) => {
    if (crests && ["landed", "refused"].includes(verdict.outcome) && reading) {
      try {
        const records = await crests({ head: reading.at ?? sha });
        const ancestry = (await git(["-C", mirror, "rev-list", "--first-parent", reading.at ?? sha])).trim().split("\n").filter(Boolean);
        await clearCoveredSweeps({ records, reading, head: sha, seat: seatOfFields(open.ask), branch: head.branch, title: open.title, put, verdict, ancestry, fields });
      } catch (error) { return { outcome: "ask", why: `covered sweeps remain owed: ${lastLine(error)}` }; }
    }
    await put(open.title, { ...landFields(verdict), ...fields });
    if (verdict.outcome === "held") await put(SEAT_ACT, seatActOf({ crest: open.title, gate: verdict.gate, why: verdict.why })).catch(() => {});
    return verdict;
  };
  if (!head) return answer({ outcome: "refused", why: "sweep-malformed: caused-by names no <target>@<sha>" });
  if (sweepCi === null) return answer({ outcome: "held", gate: `ci-verdict ${head.branch}@${head.sha}`, seat: HOST_SEAT, why: "this hand reads no CI" });
  let sha = head.sha;
  try { await refresh(head.branch); sha = (await git(["-C", mirror, "rev-parse", `${head.sha}^{commit}`])).trim(); }
  catch (error) { return answer({ outcome: "held", gate: `ci-verdict ${head.branch}@${head.sha}`, seat: HOST_SEAT, why: `the sweep could not resolve ${head.sha}: ${lastLine(error)}` }); }
  // THE READER RUNS FROM A TREE PINNED TO THE LANDED SHA: a detached worktree off the mirror, cut as a landing cuts its bench, so
  // the sweep never runs the forge's code tree (the live checkout a hand moves). It leaves the mirror once the sweep reads.
  // THE SWEEP HOLDS ITS TREE (talos.ci-read.finds-its-tree): the forge's reap takes every clean, landed, unclaimed worktree, and
  // this one reads clean and landed by design, so the sweep claims it from its cut to its answer, as a landing claims its bench.
  // Before each read the tree must stand: one the reap or an orphan sweep took anyway gets cut again at the landed sha.
  const tree = await mkdtemp(join(benches, "talos-sweep-"));
  claim(tree);
  const pin = async () => {
    if (existsSync(join(tree, ".git"))) return;
    await rm(tree, { recursive: true, force: true });
    // `--force` re-registers a path whose dir left while the mirror still lists it (an orphan sweep removes the dir alone).
    await git(["-C", mirror, "worktree", "add", "--force", "--detach", tree, sha]);
  };
  const unpinned = (error) => answer({ outcome: "held", gate: `ci-verdict ${head.branch}@${head.sha}`, seat: HOST_SEAT, why: `the sweep could not pin a tree at ${sha.slice(0, 10)}: ${lastLine(error)}` });
  try {
    const read = async () => {
      try { await pin(); } catch (error) { return { unpinned: error }; }
      return readCovered((branch, at, cut) => sweepCi(branch, at, cut, line, kept), head.branch, sha, tree).catch((error) => ({ state: "unreadable", why: lastLine(error) }));
    };
    reading = await read();
    if (reading.unpinned) return unpinned(reading.unpinned);
  } finally {
    await git(["-C", mirror, "worktree", "remove", "--force", tree]).catch(() => {});
    await rm(tree, { recursive: true, force: true }).catch(() => {});
    release(tree);
  }
  // A SWEEP NEVER HOLDS (lar:///ha.ka.ba/kina/an-empty-crest-holds-the-line): only a verdict answers, green or red. A run still
  // going, a chain that ends unread, a network red its rerun owes and a look that went unread each ask again: the crest stays `ask`,
  // and the next image reads once more, SWEEP_PAUSE_MS on (or past a rate limit's allowance), holding no pin between.
  if (reading.state !== "green" && reading.state !== "red") {
    const reset = /allowance resets at (\S+)/.exec(reading.why)?.[1];
    const retry = /retry after (\d+)/i.exec(reading.why)?.[1];
    const until = reading.state !== "rate-limited" ? SWEEP_PAUSE_MS : reset ? Date.parse(reset) - Date.now() : retry ? Number(retry) * 1000 : SWEEP_PAUSE_MS;
    // clockless: P — the allowance's time spaces a new pass; it never counts a look or decides the result.
    const retryAfterMs = Number.isFinite(until) ? Math.min(2147483647, Math.max(SWEEP_PAUSE_MS, until)) : SWEEP_PAUSE_MS;
    return { outcome: "ask", why: reading.why, retryAfterMs };
  }
  const stop = ciGateOf([{ ...head, sha, ...reading }]);
  if (stop) {
    let failures = (reading.failing ?? []).map((f) => `${f.job}: ${f.steps?.length ? f.steps.join(", ") : "no failing step named"}`).join("; ");
    let signature = failureSignature(reading.failing), at = reading.at ?? sha, url = reading.url;
    const newly = reading.names?.state === "read" && reading.names.previousHead ? reading.names : null;
    if (newly) failures = newly.new.length ? `newly failing: ${byFile(newly.new)}${newly.still.length ? `; ${newly.still.length} more failed before it` : ""}` : `nothing newly failing; ${newly.still.length} failed before it`;
    if (crests && notify) {
      try {
        const records = await crests({ head: at });
        const own = records.find((r) => r.title === open.title);
        // Freeze the exact message before sending: a crash or a partial send retries the same idempotent msg key.
        if (own?.["ci-signature"] && own["ci-head"] && own["ci-url"] && own["ci-failures"]) {
          signature = own["ci-signature"]; at = own["ci-head"]; url = own["ci-url"]; failures = own["ci-failures"];
        }
        if (signature === "[]" || !url || !failures) return { outcome: "ask", why: "the red run's failing steps or address went unread; the makers remain owed" };
        const seat = seatOfFields(open.ask);
        let crest = null, pets = [];
        if (newly) {
          // THE RUN BEFORE IT NAMES WHAT BROKE AND WHO LANDED SINCE: only a name that failed anew speaks, to each maker between the two heads.
          crest = crestAt(records, { seat, branch: head.branch, head: at });
          if (newly.new.length) pets = makersIn(await git(["-C", mirror, "log", "--first-parent", "--format=%s", `${newly.previousHead}..${at}`]));
        } else {
          const ancestry = (await git(["-C", mirror, "rev-list", "--first-parent", at])).trim().split("\n").filter(Boolean);
          const plan = redCrestOf({ records, ancestry, head: at, signature, seat, branch: head.branch, title: open.title });
          if (plan.pending) {
            if (plan.reopen) await put(plan.reopen, { breath: "ask", why: "a later red asks this held sweep to read again before choosing its first red crest" });
            return { outcome: "ask", why: "an earlier sweep still asks; its verdict chooses the first red crest" };
          }
          crest = plan.crest ?? null;
          if (crest) pets = [...new Set(String(crest.walked || crest["caused-by"] || "").split(/\s+/).map((word) => petOf(word.split("@")[0])).filter(Boolean))];
          if (crest && !pets.length) return { outcome: "ask", why: `crest ${crest.title} names no maker's pet` };
          if (!crest && !plan.duplicate) return { outcome: "ask", why: `no landed crest names ${at}; the makers remain owed` };
        }
        if (pets.length) {
          if (!crest) return { outcome: "ask", why: `no landed crest names ${at}; the makers remain owed` };
          await put(open.title, { "ci-signature": signature, "ci-head": at, "ci-url": url, "ci-failures": failures });
          const note = `CI reads ${head.branch}@${at.slice(0, 10)} red: ${failures}; run ${url}. ${newly ? `Landed since ${newly.previousHead.slice(0, 10)}, the last head it read. ` : ""}Fix forward.`;
          for (const pet of pets) await notify(pet, crest.title, note);
        }
      } catch (error) { return { outcome: "ask", why: `the makers remain owed: ${lastLine(error)}` }; }
    }
    return answer({ outcome: "refused", why: `${stop.why}${failures ? `; failing jobs and steps: ${failures}` : ""}${url ? `; ${url}` : ""}: fix forward` }, { "ci-signature": signature, "ci-head": at, ...(url ? { "ci-url": url } : {}), ...(failures ? { "ci-failures": failures } : {}) });
  }
  return answer({ outcome: "landed", landed: head.sha, why: `CI reads ${head.branch}@${sha.slice(0, 10)} green: ${reading.why}` });
}

/**
 * THE WALK SAYS ITS ANSWER (talos.crest.reads-one-record): one forge log line per answer, naming the crest, the outcome, and its
 * heads in order (the heads it walked, where origin moved one off the head the crest asked), so a landed crest never reads as a
 * hang. Pure.
 */
export function walkLine(open, verdict) {
  const about = verdict?.walked || (open?.ask?.heads ?? []).map((h) => `${h.branch}@${h.sha}`).join(" ") || "no head";
  const why = verdict?.why ? `: ${String(verdict.why).replace(/\s+/g, " ")}` : "";
  const outcome = verdict?.outcome ?? "refused";
  if (outcome === "fault") return `${open.title}: fault ${about}${why}`;
  if (outcome === "ask") return `${open.title}: CI read deferred${why}`;
  if (outcome === "landed" && verdict.contained) return `${open.title}: contained ${about} at ${verdict.landed}`;
  if (outcome === "landed") return `${open.title}: landed ${about} as ${verdict.landed ?? "an unnamed head"}`;
  if (outcome === "held") return `${open.title}: held ${about} for ${verdict.gate ?? "a host gate"}${why}`;
  return `${open.title}: refused ${about}${verdict?.red?.length ? ` (red ${verdict.red.join(" ")})` : ""}${why}`;
}

/** ONE SHIP AT A TIME: Talos walks one landing to its end before the next, so two greens never race the trunk. */
export function talosWalk(walk = land) {
  let tail = Promise.resolve(), sweeps = Promise.resolve(), line = null, waiting = 0;
  // A sweep reads CI on a trunk already pushed and moves nothing, so it never waits in the queue a landing holds, nor holds one.
  return (open, hands) => {
    // The sweeps that stand in line together share one look at GitHub (`ciSweepRead`); the look leaves with the last of them.
    if (open?.ask?.sweep === true) {
      line ??= new Map(); waiting++;
      const look = line, next = sweeps.then(() => walk(open, { ...hands, line: look }));
      sweeps = next.catch(() => {}).then(() => { if (--waiting === 0) line = null; });
      return next;
    }
    const next = tail.then(() => walk(open, hands)); tail = next.catch(() => {}); return next;
  };
}

/** The real hands, over the forge's own exec and door. */
export function forgeHands({ mirror, benches, provision, refresh, claim, release }) {
  const git = async (args) => (await exec("git", args, { maxBuffer: 64 * 1024 * 1024 })).stdout;
  const run = (cmd, args, opts) => exec(cmd, args, { maxBuffer: 64 * 1024 * 1024, ...opts });
  const put = (title, fields) => exec("lares", ["put", `title=${wikiTitle("forge", title)}`, `fields=${JSON.stringify(fields)}`]);
  // An arm's stream rests in the forge wiki: the verdict lands there, never on its home twin (a twin that took words never burns).
  const append = (title, text) => exec("lares", ["put", `title=${wikiTitle("forge", title)}`, `append=${text}`]);
  const scratch = () => mkdtemp(join(benches, ".talos-lar-"));
  // The CI reader: GitHub's verdict on a pushed head, run from the tree each read names; the era picks when it reads.
  // A landing names its bench and a sweep its tree pinned to the landed sha (`tree`), so the reader runs from the tree it judges.
  const ci = (branch, sha, tree) => ciRead(branch, sha, { tree });
  const sweepCi = (branch, sha, tree, line, kept) => ciSweepRead(branch, sha, { tree, line, kept });
  const crests = forgeCrests;
  const notify = async (pet, cause, note) => {
    const { stdout } = await exec("lares", ["msg", "stream=talos", "from=lar://forge/ha.ka.ba/shrine/sprite/talos", `to=${pet}`, `caused-by=${cause}`, `note=${note}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
    const result = JSON.parse(stdout);
    if (result.ok !== true) throw new Error(`the maker's msg refused: ${stdout.slice(0, 300)}`);
  };
  const bake = (bench) => bakeLanding(bench, { run, git });
  // The era and each repo's trunk ride the forge wiki, the records kilo's talos pass reads; the trunk reads where a crest names no target.
  const era = () => readForgeEra();
  const trunk = (at) => readForgeTrunk(at);
  const aside = benchInForge;
  const rewake = async (stream, sha) => {
    const live = await doorRead(stream, "forge");
    const fields = rewakeFieldsOf(live?.fields, sha);
    if (fields !== null) await put(stream, fields);
  };
  return { git, run, put, append, provision, refresh, mirror, benches, claim, release, scratch, ci, sweepCi, crests, heldReading: forgeReading, notify, bake, rewake, era, trunk, aside };
}

/** One record through the door, `{ fields, hash }`, or null where the wiki holds none. */
export async function doorRead(title, recipe) {
  try {
    const { stdout } = await exec("lares", ["get", `title=${wikiTitle(recipe, title)}`, "aperture=arc", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
    const tiddler = JSON.parse(stdout)?.data?.tiddler;
    return tiddler?.hash ? { fields: tiddler.fields ?? {}, hash: tiddler.hash, base: tiddler.base ?? tiddler.hash } : null;
  } catch { return null; }
}
/** A base-checked delete through the door; answers whether the record left. */
export async function doorBurn(title, recipe, base) {
  const { stdout } = await exec("lares", ["delete", `title=${wikiTitle(recipe, title)}`, `base=${base}`, "json=true"]);
  return JSON.parse(stdout)?.ok === true;
}
/** The home twin's hands: read and burn in the shrine's home wiki. */
export const homeTwinHands = () => ({ read: async (title) => { const live = await doorRead(title, HOME_RECIPE); return live && { ...live, hash: live.base }; }, remove: (title, base) => doorBurn(title, HOME_RECIPE, base) });
/** Burn a forge stream's home twin where it reads twin-only. */
export const burnHomeTwin = (title) => twinBurns(title, FORGE_REALM, homeTwinHands());
/** The fold's real hands, over the house's doors: the forge's hum and the host's trunk hearing each reach them. */
export function foldHands() {
  return {
    read: (title) => doorRead(title, "forge"),
    steps: async (stream) => {
      const { stdout } = await exec("lares", ["get", `title=${wikiTitle("forge")}`, `filter=[prefix[${stream}/ah/]sort[created]]`, "all=true", "json=true"], { maxBuffer: 16 * 1024 * 1024 });
      const said = JSON.parse(stdout)?.data;
      if (!Array.isArray(said?.titles)) throw new Error(`the forge listed no steps under ${stream}: ${stdout.slice(0, 200)}`);
      const out = [];
      for (const title of said.titles) { const live = await doorRead(title, "forge"); if (!live) throw new Error(`the step ${title} did not read`); out.push({ title, ...live }); }
      return out;
    },
    kulana: (pet, line) => exec("lares", ["spirit", "ah", pet, "slot=#/kulana", `add=${line}`]),
    // The slot joins through the shrine root's text, under the hash the read named, so a sibling's write since refuses this one.
    lay: async (title, line) => {
      const at = title.indexOf("#");
      const root = title.slice(0, at), slot = title.slice(at);
      const live = await doorRead(root, HOME_RECIPE);
      if (!live?.hash) throw new Error(`no shrine stands at ${root} to lay ${slot} in`);
      const text = laidText(live.fields.text, slot, line);
      if (text === null) throw new Error(`${title} already stands; the slot write refused for another cause`);
      const { stdout } = await exec("lares", ["put", `title=${wikiTitle(HOME_RECIPE, root)}`, `base=${live.base}`, `text=${text}`, "json=true"]);
      if (JSON.parse(stdout)?.data?.decision !== "put") throw new Error(`the lay of ${title} answered ${stdout.slice(0, 200)}`);
    },
    burn: async (title, hash) => { if (!(await doorBurn(title, "forge", hash))) throw new Error(`the stream ${title} moved past ${hash}`); },
    twin: burnHomeTwin,
    mark: (title, fields) => exec("lares", ["put", `title=${wikiTitle("forge", title)}`, `fields=${JSON.stringify(fields)}`]),
    // THE LANE A HARNESS OM'D rests in the home wiki: its root, and whether it or any child already breathes `hum`.
    home: async (title) => {
      const live = await doorRead(title, HOME_RECIPE);
      if (!live?.hash) return null;
      const { stdout } = await exec("lares", ["get", `title=${wikiTitle(HOME_RECIPE)}`, `filter=[prefix[${title}/]field:breath[hum]]`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
      return { fields: live.fields, hummed: (JSON.parse(stdout)?.data?.titles ?? []).length > 0 };
    },
    // THE HUM DOOR ITSELF: the spirit's own return line, its words on stdin; a refusal answers its words, and the lane stays.
    hum: async (pet, stream, words) => {
      try {
        await exec("lares", ["spirit", "hum", pet, `stream=${stream}`], { maxBuffer: 16 * 1024 * 1024, input: words });
        return { hummed: true };
      } catch (error) { return { hummed: false, why: lastLine(error) }; }
    },
  };
}

// ── EVERY PUSHED BENCH READIES BY ONE ROAD (forge.readies.every-bench) ──────────────────────────────────────────────────────────
// Talos hears a bench slot, and the forge alone readies one: at a body's end (a hum, or a death) it pushes what the bench holds,
// so no commit sits private on a bench through its reap, and at each wake it readies every pushed `bench/<pet>/<bearing>` head its
// mirror's fetch finds that the trunk lacks and no live body holds (an arm that pushed from the host, a body whose end readied
// nothing). Each ready record names `build=landing` (talos-pass.ts `LANDING_BUILDS`): the landing builds, bakes and reads parity,
// and CI judges after; its `tier` reads off the era (`small` in alpha, `whole` in beta), its `touches` off the head's change
// against the trunk.
//
// THE BENCH RESTS ON ITS BEARING (mantle.holds.intent, the operator 2026-12-18): a seat's bench branch keeps ONE slot in the
// stream child the branch names, in the forge wiki (config-defaults.ts `benchTitleOf`: `<stream>#/bench/<forge>/<repo>`),
// overwritten in place. `state=kapae` sets its head aside (`why`, `by`; the operator's hand in the glass, or the stream's own put,
// one act): the forge readies no head it names. A different head pushed on the branch overwrites the slot at `ready`, so the
// set-aside falls out, and the forge lifts every slot of its own seat once its branch leaves that seat's mirror. The slot rests in
// the forge wiki's working layer, so a raise (which clears the temp plane) leaves it standing; git re-derives it anyway.

/** The tier a landing-build record names, off Talos's era: `whole` in beta, `small` in alpha. Pure. */
export const tierOfEra = (era) => (era === "beta" ? "whole" : "small");
/**
 * The ready record a pushed head writes, every field named: a write in place overwrites a set-aside whole (the door's put patches
 * the fields it names, so a blank `why` and `by` clear a set-aside's words). Pure.
 */
export const benchRecordOf = ({ head, tree, branch, touches, tier, seat }) => ({
  seat: seatWordOf(seat), forge: seat.forge, repo: seat.repo, branch, head, state: BENCH_READY, why: "", by: "",
  tree, staged: tree, build: "landing", tests: "", touches: touches.join(" "), tier,
});
/** The words a set-aside head carries, or null where the record sets this head nothing aside (another head, `ready`, or none). Pure. */
export const asideWhyOf = (record, rev) => (record?.state === BENCH_KAPAE && record.head && record.head === rev ? `set aside by ${record.by || "an unnamed hand"}: ${record.why || "no why named"}` : null);

/** The head origin names for `branch` in the mirror after its refresh, or null where the mirror holds no such branch. */
export async function originHeadOf(git, mirror, branch) {
  try { return (await git(["-C", mirror, "rev-parse", "--verify", "-q", `refs/remotes/origin/${branch}^{commit}`])).trim() || null; } catch (error) { throwIfNoRoom(error); return null; }
}

/**
 * THE BENCH NAMES ITS CUT: the forge lays the head it cut a bench at on the bench's own per-worktree ref, so a body's end reads
 * whether it carries a commit of its own. Null where the bench names no cut (a bench cut before this ref, or a host checkout).
 */
export const BENCH_CUT_REF = "refs/worktree/cut";
export async function cutOf(git, bench) {
  try { return (await git(["-C", bench, "rev-parse", "--verify", "-q", `${BENCH_CUT_REF}^{commit}`])).trim() || null; } catch { return null; }
}
/** Whether `rev` stands in `ref`, through the `git` port (an ancestry read that throws reads as lacking). */
const holds = async (git, dir, rev, ref) => { try { await git(["-C", dir, "merge-base", "--is-ancestor", rev, ref]); return true; } catch { return false; } };

/**
 * Push the bench's head to its own branch, then ready it where the trunk lacks it and its seat's record sets it nothing aside. The
 * ports: `git(args)`, `ready(record)`, `aside(seat, branch)` -> the seat's bench slot for the branch or null, `trunk({ forge,
 * repo })` (the trunk the forge wiki's entry names for the repo the bench clones), `era()`. Answers what moved: `{ pushed, readied,
 * why }`. A bench whose branch names no pet, or whose push the origin refuses, readies nothing and says why; uncommitted work stays
 * on the bench (the reap keeps a dirty bench).
 */
export async function benchReadies({ bench, branch }, { git, ready, aside, trunk: trunkHand = readForgeTrunk, era: eraHand = readForgeEra }) {
  const pet = petOf(branch);
  if (!bench || !pet || streamOf(branch) === null) return { pushed: false, readied: false, why: `${branch ?? "no branch"} names no arm's bench` };
  const head = (await git(["-C", bench, "rev-parse", "HEAD"])).trim();
  // AN UNBORN STREAM CARRIES NOTHING HOME (forge-hand/the-fold.reads-its-own.commits): a bench still at its cut, whose cut the
  // trunk holds, made no commit of its own; it pushes no branch and readies nothing, so no hearing reads its cut as a landing.
  const cut = await cutOf(git, bench);
  if (cut !== null && cut === head) {
    const seat = await seatOf(bench, git);
    const trunk = await trunkHand(seat);
    await git(["-C", bench, "fetch", "-q", "origin", `+refs/heads/${trunk}:refs/remotes/origin/${trunk}`]);
    if (await holds(git, bench, head, `origin/${trunk}`)) return { pushed: false, readied: false, why: `${branch}@${head.slice(0, 10)} carries no commit of its own past its cut; nothing pushed, nothing readied` };
  }
  try { await git(["-C", bench, "push", "-q", "origin", `HEAD:refs/heads/${branch}`]); }
  catch (error) { return { pushed: false, readied: false, why: `the push of ${branch}@${head.slice(0, 10)} refused: ${lastLine(error)}` }; }
  const seat = await seatOf(bench, git);
  const setAside = asideWhyOf(await aside(seat, branch), head);
  if (setAside) return { pushed: true, readied: false, why: setAside };
  const trunk = await trunkHand(seat);
  await git(["-C", bench, "fetch", "-q", "origin", `+refs/heads/${trunk}:refs/remotes/origin/${trunk}`]);
  if (await holds(git, bench, head, `origin/${trunk}`)) return { pushed: true, readied: false, why: `${trunk} already holds ${head.slice(0, 10)}` };
  const tree = (await git(["-C", bench, "rev-parse", "HEAD^{tree}"])).trim();
  const touches = (await git(["-C", bench, "diff", "--name-only", `origin/${trunk}...HEAD`])).split("\n").filter(Boolean);
  await ready(benchRecordOf({ head, tree, branch, touches, tier: tierOfEra(await eraHand()), seat }));
  return { pushed: true, readied: true, why: `${branch}@${head.slice(0, 10)} readied for Talos` };
}

/**
 * Ready every pushed bench head one seat's mirror holds, after the caller's fetch: a head readies where the trunk lacks it, no live
 * body holds its bench (`held(branch)`: that body's end readies it), and its record stands at another head or at none, so each
 * head readies once; a head a kapae record names readies nothing. Every record of this seat whose branch the mirror's remote refs
 * lack lifts (the fetch prunes a deleted branch), whatever its state: no commit lookup, and no other seat's record. The ports:
 * `git(args)`, `mirror` (the seat's bare mirror, origin's heads under `refs/remotes/origin/`), `held(branch)`, `records()` -> this
 * seat's bench slots `{ title, hash, ...fields }`, `ready(record)`, `lift(record)`, `folded()` (the head the seat's trunk fact names folded; absent, a landed slot lifts at once), `trunk(at)`, `era()`. Answers each head it
 * readied, held or set aside, and each record it lifted.
 */
export async function pushedReadies(at, { git, mirror, held, records: recordsHand, ready, lift, folded = null, trunk: trunkHand = readForgeTrunk, era: eraHand = readForgeEra }) {
  const trunk = `refs/remotes/origin/${await trunkHand(at)}`;
  const seat = seatWordOf(at);
  const records = new Map((await recordsHand()).filter((record) => record.seat === seat || sameSeat(seatOfFields(record), at)).map((record) => [record.branch, record]));
  const standing = new Set();
  let tier = null;
  const out = [];
  for (const line of String(await git(["-C", mirror, "for-each-ref", "--format=%(objectname) %(refname)", "refs/remotes/origin/bench/"])).split("\n").filter(Boolean)) {
    const [rev, ref] = line.split(" ");
    const branch = ref.slice("refs/remotes/origin/".length);
    standing.add(branch);
    if (streamOf(branch) === null || await holds(git, mirror, rev, trunk)) continue;
    const record = records.get(branch);
    const setAside = asideWhyOf(record, rev);
    if (setAside) { out.push({ branch, rev, readied: false, why: setAside }); continue; }
    if (await held(branch)) { out.push({ branch, rev, readied: false, why: "a live body holds its bench; its end readies it" }); continue; }
    if (record?.state === BENCH_READY && record.head === rev && record.tree && record.build && record.staged) continue;
    const tree = (await git(["-C", mirror, "rev-parse", `${rev}^{tree}`])).trim();
    const touches = (await git(["-C", mirror, "diff", "--name-only", `${trunk}...${rev}`])).split("\n").filter(Boolean);
    tier ??= tierOfEra(await eraHand());
    await ready(benchRecordOf({ head: rev, tree, branch, touches, tier, seat: at }));
    out.push({ branch, rev, readied: true, why: `${branch}@${rev.slice(0, 10)} readied for Talos` });
  }
  // THE RECORD'S YIN: a branch that left this seat's mirror takes its record with it, ready or set aside. A ready record whose head
  // the trunk holds (a shed landing) waits for the trunk hearing's fold first (`folded()` -> the head the trunk fact names folded),
  // so the hearing still finds the slot it folds the arm's stream by.
  let foldedAt;
  for (const [branch, record] of records) {
    if (standing.has(branch)) continue;
    if (folded && record.state === BENCH_READY && record.head && await holds(git, mirror, record.head, trunk)) {
      foldedAt ??= String((await folded()) ?? "").trim();
      if (!foldedAt || !(await holds(git, mirror, record.head, foldedAt))) continue;
    }
    await lift(record);
    out.push({ branch, rev: record.head ?? "", readied: false, lifted: true, why: `${branch} left the mirror; its record lifts` });
  }
  return out;
}
// ── THE LANDING SHEDS ITS BRANCH (forge-hand.the-landing.sheds-its-branch, the operator 2026-12-19) ─────────────────────────────
// Talos and Vulcan tend the branches: a bench branch whose head the trunk now holds leaves origin by the land hand's own act, keyed
// on content alone. A landing sheds each branch its crest walked, and each forge's first walk of a seat sheds every bench branch
// that seat's trunk already holds, so a backlog clears itself. Only `bench/<pet>/<bearing>` sheds, never the trunk or any other
// ref; origin's heads read fresh right before, a head the trunk lacks stays (a moved head re-queues through the pushed walk), and
// each delete rides a lease on the head read, so a push that lands between the read and the delete wins and the branch stays.

/** The refs no shed ever touches, whatever a crest or a trunk entry names. */
export const NEVER_SHED = /^(develop|main|master|trunk|feature\/|wip\/|crest\/)/;
/** Whether a branch name reads sheddable: a `bench/<pet>/<bearing>` branch that names no trunk. Pure. */
export const sheddable = (branch, trunk) => streamOf(branch) !== null && branch !== trunk && !NEVER_SHED.test(String(branch));

/**
 * Shed every bench branch on origin whose head the trunk holds. The ports: `git(args)`, `mirror` (the seat's bare mirror, its remote
 * `origin`), `trunk` (the trunk's branch name), `head` (the trunk head the landing pushed; absent, origin's trunk head read now),
 * `branches` (the branches to weigh; absent, every `bench/` head origin holds). Answers one entry per weighed branch,
 * `{ branch, sha, shed, why }`; a refusal anywhere leaves that branch standing and names why, and never throws.
 */
export async function shedLanded({ git, mirror, trunk, head = null, branches = null }) {
  const out = [];
  const asked = branches === null ? ["refs/heads/bench/*"] : branches.filter((b) => sheddable(b, trunk)).map((b) => `refs/heads/${b}`);
  if (asked.length === 0) return out;
  let listing;
  try { listing = String(await git(["-C", mirror, "ls-remote", "origin", `refs/heads/${trunk}`, ...asked])); }
  catch (error) { return [{ branch: "*", sha: "", shed: false, why: `origin's heads read nowhere: ${lastLine(error)}` }]; }
  const heads = new Map();
  for (const line of listing.split("\n").filter(Boolean)) { const [sha, ref] = line.split(/\s+/); if (ref?.startsWith("refs/heads/")) heads.set(ref.slice("refs/heads/".length), sha); }
  const at = head ?? heads.get(trunk) ?? null;
  if (!at) return [{ branch: "*", sha: "", shed: false, why: `origin names no ${trunk}, so no ancestry reads` }];
  for (const [branch, sha] of heads) {
    if (!sheddable(branch, trunk)) continue;
    if (!(await holds(git, mirror, sha, at))) { out.push({ branch, sha, shed: false, why: `${branch}@${sha.slice(0, 10)} stands off ${trunk}@${String(at).slice(0, 10)}; it stays and readies again` }); continue; }
    try { await git(["-C", mirror, "push", "-q", `--force-with-lease=refs/heads/${branch}:${sha}`, "origin", `:refs/heads/${branch}`]); }
    catch (error) { out.push({ branch, sha, shed: false, why: `the delete of ${branch}@${sha.slice(0, 10)} refused (${lastLine(error)}); it stays` }); continue; }
    await git(["-C", mirror, "update-ref", "-d", `refs/remotes/origin/${branch}`]).catch(() => {});
    out.push({ branch, sha, shed: true, why: `${branch}@${sha.slice(0, 10)} landed on ${trunk}; its branch shed` });
  }
  return out;
}
/** The wiki a bench slot rests in: the forge wiki, where kilo's talos pass reads it (land.hand.reads-one). */
export const RUN_RECIPE = BENCH_RECIPE;
/** The filter over every bench slot under every shrine, narrowed by one more step (`field:seat[…]`). Pure. */
export const benchFilterOf = (step = "") => `[prefix[${SPIRIT_ROOT}]regexp[${BENCH_SLOT}/]${step}]`;
/** The ready door's argv: the seat's one slot for the branch, its fields written in place. Pure. */
export function readyArgsOf(record) {
  const title = benchTitleOf(record, record?.branch);
  if (title === null) throw new Error(`${record?.forge ?? "?"}/${record?.repo ?? "?"} ${record?.branch ?? "?"} names no bench slot`);
  return ["put", `title=${wikiTitle(RUN_RECIPE, title)}`, `fields=${JSON.stringify(record)}`];
}
export const readyInForge = (record) => exec("lares", readyArgsOf(record));
/** Every bench slot of one seat the forge wiki holds, through the door: its fields with `title` and `hash` each. */
export async function benchesInForge(at) {
  const filter = benchFilterOf(`field:seat[${seatWordOf(at)}]`);
  const { stdout } = await exec("lares", ["get", `title=${wikiTitle(RUN_RECIPE)}`, `filter=${filter}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 });
  const out = [];
  for (const title of titlesAnswered(stdout, filter)) {
    const live = await doorRead(title, RUN_RECIPE);
    if (live) out.push({ ...live.fields, title, hash: live.hash, base: live.base });
  }
  return out;
}
/** Lift one bench slot through a base-checked delete: a slot moved since the read stays. */
export const liftBench = (record) => doorBurn(record.title, RUN_RECIPE, record.base ?? record.hash);
/** The seat's bench slot for a branch in the forge wiki, or null. */
export const benchInForge = async (at, branch) => { const title = benchTitleOf(at, branch); return title === null ? null : (await doorRead(title, RUN_RECIPE))?.fields ?? null; };
/** The readying record's door argv: one record per seat (@lararium/mesh `readyingTitleOf`), its `state` the walk's. Pure. */
export const readyingArgsOf = (at, state) => ["put", `title=${wikiTitle(RUN_RECIPE, readyingTitleOf(at))}`, `fields=${JSON.stringify({ state, forge: at.forge, repo: at.repo })}`];

/** The non-bare worktrees `git worktree list --porcelain` names, each with its branch. Pure. */
export function worktreesOf(porcelain) {
  const out = [];
  for (const entry of String(porcelain).trim().split("\n\n")) {
    const lines = entry.split("\n");
    const bench = lines.find((l) => l.startsWith("worktree "))?.slice("worktree ".length);
    const branch = lines.find((l) => l.startsWith("branch refs/heads/"))?.slice("branch refs/heads/".length);
    if (bench && branch && !lines.includes("bare")) out.push({ bench, branch });
  }
  return out;
}

// ── THE HOST SEAT LANDS A HELD CREST BY MSG (the-forge #/seams 5) ──────────────────────────────────────────────────────────────
// A held crest waits on the seat its record names. The familiar's host seat runs `node tools/talos-land.mjs --seat`: it reads every
// crest the forge wiki holds at `held`, walks each through the same land walk with the seat's own hands (git and gh the forge
// lacks), and answers on the crest record itself, so the pass hears the answer as the record moving (talos-pass.ts crestDoors).
// Once no crest still reads held, the seat's hand act reads `answered`.

/** The filter the host seat lists crests by: live crests only, each parallel draft aside (vulcan-pass.ts `CREST_FILTER`). */
export const SEAT_FILTER = CREST_FILTER;
/** The land ask a held crest carries, as the walk reads it, or null where the record holds no held crest (a draft holds none). Pure. */
export function seatAskOf(fields) {
  if (!fields || isDraft(fields) || fields.breath !== "held" || !String(fields.tags ?? "").split(/\s+/).includes(CREST_TAG)) return null;
  const heads = String(fields["caused-by"] ?? "").split(/\s+/).flatMap((about) => { const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(about); return m ? [{ branch: m[1], sha: m[2] }] : []; });
  return { title: fields.title, asked: fields.asked ?? "", kind: "land", ask: { heads, target: fields.target || null, forge: fields.forge ?? null, repo: fields.repo ?? null } };
}

/**
 * Walk every held crest of the seat's own (forge, repo) once, in title order. The ports: `titles()` the crest titles, `read(title)`
 * -> fields or null, `walk(open)` the land walk, `put(title, fields)`, `at` the (forge, repo) the seat's checkout clones: a crest
 * another repo's heads ride stays held for a seat that clones that repo. Answers each crest's verdict in order. A seat that
 * finds none held writes nothing.
 */
export async function seatLands({ titles, read, walk, put, at }) {
  const out = [];
  for (const title of [...(await titles())].sort()) {
    const open = seatAskOf(await read(title));
    if (open === null || !sameSeat(seatOfFields(open.ask), at)) continue;
    out.push({ title, ...(await walk(open)) });
  }
  if (out.length && out.every((v) => v.outcome !== "held")) await put(SEAT_ACT, { state: "answered" }).catch(() => {});
  return out;
}

/** The host seat's own hands: its checkout's git as the mirror, a scratch bench root, the checkout's own provisioning. */
export async function seatHands({ checkout = process.cwd() } = {}) {
  const { tmpdir } = await import("node:os");
  const mirror = (await exec("git", ["-C", checkout, "rev-parse", "--path-format=absolute", "--git-common-dir"])).stdout.trim();
  const benches = await mkdtemp(join(tmpdir(), "talos-seat-"));
  const hands = forgeHands({
    mirror, benches,
    refresh: async () => { await exec("git", ["-C", mirror, "fetch", "--prune", "origin", "+refs/heads/*:refs/remotes/origin/*"]); },
    provision: async (bench) => { await exec(process.execPath, [join(bench, "tools/provision-worktree.mjs"), "--existing", bench], { maxBuffer: 64 * 1024 * 1024 }); },
    claim: () => {}, release: () => {},
  });
  return hands;
}

async function seatMain() {
  const hands = await seatHands();
  const listed = async () => { const { stdout } = await exec("lares", ["get", "title=lar://forge/", `filter=${SEAT_FILTER}`, "json=true"], { maxBuffer: 16 * 1024 * 1024 }); return JSON.parse(stdout)?.data?.titles ?? []; };
  const at = await seatOf(process.cwd(), hands.git);
  const walked = await seatLands({ titles: listed, read: async (title) => (await doorRead(title, "forge"))?.fields ?? null, walk: (open) => land(open, hands), put: hands.put, at });
  for (const v of walked) console.log(`talos-seat: ${v.title}: ${v.outcome}${v.why ? ` (${v.why})` : ""}`);
  if (!walked.length) console.log("talos-seat: no crest reads held");
  await rm(hands.benches, { recursive: true, force: true }).catch(() => {});
}

if (process.argv[1] && new URL(import.meta.url).pathname === (await import("node:fs")).realpathSync(process.argv[1]) && process.argv.includes("--seat")) await seatMain();
