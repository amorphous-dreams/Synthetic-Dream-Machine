/**
 * `lares spirit summon <pet>#<n> shrine=<uri>@<hash> [launch params]`, and the edge half of `handback` — THE HOUSE STARTS ITS
 * OWN ARMS UNDER A PINNED SHRINE (charter collapse, operator 2026-12-06).
 *
 *   summon    reads the offering Spirit's shrine whole through the meme door and holds its canonical hash to the pin
 *             (`shrine-unknown`, `shrine-moved`), normalizes the launch params once (`launch-cap`, `model`, `allowed-tools`,
 *             `workdir`, `branch`, `log`, `craft`, `repo`, `for`, `body`, `current`, `depth`, `bench`), lands the edge
 *             `summons/<id16>` keyed by the launch hash, forks the instance's stream with a first `summoned` entry carrying the
 *             pin and every param, then starts the instance through the forge with the one wake line and exactly those values.
 *             A summons whose edge already names a launch answers `standing` and starts nothing; a launch that started nothing
 *             leaves the edge and the entry standing, so the same line retries with no second fork.
 *   handback  the one return door stands in `./spirit.ts` (the record lands or reads first); `closeEdge` here names the record
 *             on the instance's open edge and joins the summoner's stream with one `hand-back` entry, once per edge (`joined`).
 *             A stream write the msg door refuses never stops the summons or the hand-back: the answer names why.
 *
 * The pure core (pin, launch envelope, refusals) stands in `@lararium/mesh/spirit-summons`; the host process gate stands in
 * `tools/summon-launch.mjs`. This door keeps the door calls and the launch seam.
 */
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { SpiritRefusal, fieldsAndHashOf, shq, titlesOf } from "@lararium/mesh/spirit-shrine";
import {
  LAUNCH_KEYS, SUMMONS_TAG, canonicalHex, edgeRead, edgeWrite, instanceTagOf, launchCraft, launchFields, launchHolds, launchModel, launchOf, launchRead,
  launchReach, omLine, paramOf, refLine, pinLine, shrineHolds, shrinePinOf, shrineWakeLines, summonCall, wakeLine,
  type InstanceTag, type ShrinePin, type SummonLaunch,
} from "@lararium/mesh/spirit-summons";
import { NOTE_MAX, readStream } from "@lararium/tw5/stream-entries";
import { summonedStream } from "../summoned-stream.js";
import { emit } from "../render.js";
import { DoorUsage, wordOf, type DoorAnswer } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import type { EdgeAsk, EdgeClosed } from "./spirit.js";

/** What a launch asks of the host: the cap, the one line, the model, the reach the instance holds (the guest's, or as its summons shaped it; null: no permission flag), where the process stands, and where its stream lands (null: nowhere). */
export interface LaunchAsk { readonly cap: string; readonly prompt: string; readonly model: string | null; readonly allowedTools: string | null; readonly cwd: string; readonly branch?: string | null; readonly place?: string; readonly log: string | null; /** The lanai launch: the body starts with the lares door alone, its card named by `seatCard` and landed from `seatCardText`. */ readonly doorsOnly?: boolean; readonly seatCard?: string; readonly seatCardText?: string }
export type LaunchAnswer = { readonly ok: true; readonly pid: number | null; /** The log holding the body's stream and exit code, where the forge keeps one beside the seat. */ readonly log?: string; /** What the forge read of the body: `spawned` (a process stands, no sign of the body yet) apart from `running` (the body's own log line or session file), and the evidence it read. */ readonly state?: "spawned" | "running"; readonly evidence?: string | null; /** The bench the body stands in, where the forge cut one. */ readonly bench?: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The launch seam: the host tool by default; a suite names a stub, so no test starts a model. */
export type Launch = (ask: LaunchAsk) => Promise<LaunchAnswer>;

/** What this door borrows from the spirit door: its door call (refusals printed, the answering face kept), the hand read, the clock, the launch. */
export interface SummonCtx {
  readonly door: (label: string, verb: string, verbArgs: Record<string, unknown>) => Promise<Record<string, unknown>>;
  readonly face: () => number | null;
  readonly hand: () => boolean;
  readonly now: () => Date;
  readonly launch: Launch;
  /** One door call whose refusal comes back as an answer, never printed: the stream writes, which stop no summons. */
  readonly soft: (verb: string, verbArgs: Record<string, unknown>) => Promise<DoorAnswer>;
  /** The stream this session writes as, where a summons started it (`LARES_SUMMONED`); null otherwise. A suite names its own. */
  readonly summoned: () => string | null;
}

/** What a stream write answers: the stream, the entry that landed (null: none), its `re`, and why where nothing landed. */
export interface StreamLanding {
  readonly stream: string | null;
  readonly title: string | null;
  readonly decision: "landed" | "standing" | "skipped" | "refused";
  readonly re: readonly string[];
  readonly why?: string;
}

const RECIPE = "default";

/**
 * A POST that waits as long as the forge works. The runtime's bundled fetch cuts a request at 300 seconds without response
 * headers, and a first bench provisioning outlasts that, so the asker would read a working forge as silent. This sender
 * carries no header timer; the caller's own signal bounds the whole wait.
 */
export const patientFetch: typeof fetch = (input, init) => new Promise<Response>((resolve, reject) => {
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url);
  const request = (url.protocol === "https:" ? httpsRequest : httpRequest)(url, { method: init?.method ?? "GET", headers: init?.headers as Record<string, string> | undefined, signal: init?.signal ?? undefined }, (res) => {
    const chunks: Buffer[] = [];
    res.on("data", (c: Buffer) => chunks.push(c));
    res.on("end", () => resolve(new Response(Buffer.concat(chunks), { status: res.statusCode ?? 502 })));
    res.on("error", reject);
  });
  request.on("error", reject);
  request.end(typeof init?.body === "string" ? init.body : undefined);
});

/** Why a forge call went unanswered, named for the reader: the transport's own words, never a bare "unusable". */
const unansweredWhy = (error: unknown): string => {
  if (!(error instanceof Error)) return "no reply came back";
  const cause = error.cause instanceof Error ? `: ${error.cause.message}` : "";
  return `${error.name === "TimeoutError" ? "the 30-minute wait ran out" : error.message}${cause}`;
};
/** The compose forge owns the launch. A lost receipt leaves the edge unlaunched: the arm may have started, so a hand reads the forge first. */
export const forgeLaunch = (send: typeof fetch = patientFetch): Launch => async (ask) => {
  try {
    const { place = "http://forge:4789", ...launchAsk } = ask;
    const response = await send(`${place}/launch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(launchAsk), signal: AbortSignal.timeout(1_800_000) });
    const out: unknown = await response.json();
    if (typeof out === "object" && out !== null && "ok" in out) {
      if (out.ok === true && "pid" in out && (typeof out.pid === "number" || out.pid === null)) return { ok: true, pid: out.pid, ...("log" in out && typeof out.log === "string" ? { log: out.log } : {}), ...("state" in out && (out.state === "spawned" || out.state === "running") ? { state: out.state } : {}), ...("evidence" in out && (typeof out.evidence === "string" || out.evidence === null) ? { evidence: out.evidence } : {}), ...("bench" in out && typeof out.bench === "string" ? { bench: out.bench } : {}) };
      if (out.ok === false && "code" in out && typeof out.code === "string" && "message" in out && typeof out.message === "string" && out.code !== "launch-cap-failed") return { ok: false, code: out.code, message: out.message };
    }
  } catch { /* A request may have reached the forge even when its answer did not return. */ }
  return { ok: false, code: "launch-cap-failed", message: "launch-cap-failed: the forge answered no usable receipt; whether a process started stands unknown. Read the forge before retrying." };
};

export const hostLaunch: Launch = forgeLaunch();

/** The forge's answer to a bench cut: the bench's path as the forge sees it, or why none stands. */
export type BenchCut = { readonly ok: true; readonly bench: string } | { readonly ok: false; readonly code: string; readonly message: string };
/** The bench seam: ask the forge to cut one bench for a branch from the library mirror; a suite names a stub. */
export type CutBench = (branch: string) => Promise<BenchCut>;
export const forgeBench = (send: typeof fetch = patientFetch, place = "http://forge:4789"): CutBench => async (branch) => {
  let why = "the forge sent a reply no bench could be read from";
  try {
    const response = await send(`${place}/bench`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ branch }), signal: AbortSignal.timeout(1_800_000) });
    const out: unknown = await response.json();
    if (typeof out === "object" && out !== null && "ok" in out) {
      if (out.ok === true && "bench" in out && typeof out.bench === "string") return { ok: true, bench: out.bench };
      if (out.ok === false && "code" in out && typeof out.code === "string" && "message" in out && typeof out.message === "string") return { ok: false, code: out.code, message: out.message };
    }
  } catch (error) { why = unansweredWhy(error); }
  return { ok: false, code: "forge-bench-unanswered", message: `forge-bench-unanswered: ${why}; nothing landed. Cure: read \`docker logs --tail 40 lares-surface-forge-1\` and \`docker exec lares-surface-forge-1 ps -eo pid,etime,cmd\`, then retry; a retry adopts a half-made bench.` };
};
export const hostBench: CutBench = forgeBench();

function tagOf(args: ParsedArgs, verb: string): InstanceTag {
  const tag = instanceTagOf(args.positional[1]);
  if (tag === null) throw new DoorUsage(`an instance tag is required: \`lares spirit ${verb} <pet>#<n> …\` (a pet name, '#', an instance id; got "${args.positional[1] ?? ""}")`);
  return tag;
}

const fieldsAt = async (ctx: Pick<SummonCtx, "door">, label: string, title: string): Promise<{ fields: Record<string, string>; hash: string | null }> =>
  fieldsAndHashOf(await ctx.door(label, "tiddler-get", { recipe: RECIPE, title }));

/** The `shrine=<uri>@<hash>` a line names, or the usage it owes. */
function pinOf(args: ParsedArgs, line: string): ShrinePin {
  const word = wordOf(args.options["shrine"]);
  const pin = shrinePinOf(word);
  if (pin === null) throw new DoorUsage(`${line} names the offering Spirit's shrine pinned by its hash: shrine=lar:///ha.ka.ba/shrine/spirit/<pet>@<64 hex> (got "${word ?? ""}"; \`lares get title=<shrine> aperture=measure\` names its hash)`);
  return pin;
}

/** The canonical hash the whole-meme door answers for a shrine's address; null where no carrier answers it. */
async function shrineHashAt(ctx: Pick<SummonCtx, "door">, label: string, uri: string): Promise<string | null> {
  const out = await ctx.door(label, "tiddler-get", { recipe: RECIPE, title: uri, meme: true, aperture: "arc" });
  const meme = out["meme"] as { canonicalHash?: unknown } | null | undefined;
  const hex = typeof meme?.canonicalHash === "string" ? canonicalHex(meme.canonicalHash) : "";
  return hex === "" ? null : hex;
}

/** THE PIN HOLDS, OR NOTHING ACTS: the shrine read whole and its canonical hash held to the pin (`pin` null: pin what it holds now). */
export async function shrineVerified(ctx: Pick<SummonCtx, "door">, label: string, uri: string, pin: ShrinePin | null, line: string): Promise<ShrinePin> {
  const live = await shrineHashAt(ctx, label, uri);
  const held = pin ?? shrinePinOf(refLine(uri, live ?? ""));
  const refused = shrineHolds(held ?? { uri, hash: "", pet: "" }, live, line);
  if (refused !== null) throw refused;
  return held!;
}

// ── the log graph: summon forks a stream, a hand-back joins it (comms-ux-enacts landing 17) ─────────────────────────

/** A note cut to the msg door's one line. */
const noteOf = (words: string): string => [...words.replace(/\s+/g, " ").trim()].slice(0, NOTE_MAX).join("").trim();

export { summonedStream };

/**
 * THE SUMMONER'S STREAM: `--stream` (a malformed one refuses), else the summoning session's own (`LARES_SUMMONED`, the stream a
 * summons started it under). Null for a hand that names none: the fork lands with no `re`, offered by `hand`.
 */
function summonerOf(args: ParsedArgs, ctx: Pick<SummonCtx, "summoned">): string | null {
  const named = wordOf(args.options["stream"]);
  if (named !== null) {
    if (readStream(named) === null) throw new DoorUsage(`stream= names the summoner's stream as its Spirit's pet, lowercase and hyphen-joined, never #<n> (got "${named}")`);
    return named;
  }
  const own = ctx.summoned();
  return own !== null && readStream(own) !== null ? own : null;
}

/** A stream's heads through the filter door (`[lares.heads[<pet>]]`, the reader's view), or the refusal's words. */
async function headsIn(ctx: Pick<SummonCtx, "soft">, stream: string): Promise<string[] | { why: string }> {
  const answer = await ctx.soft("wiki-filter", { recipe: RECIPE, filter: `[lares.heads[${stream}]]` });
  return answer.ok ? titlesOf(answer.output) : { why: answer.message };
}

/** One msg on `stream` through the door, softly: the entry landed, or why nothing did. */
async function landMsg(ctx: Pick<SummonCtx, "soft">, stream: string, re: string[], msgArgs: Record<string, unknown>): Promise<StreamLanding> {
  const answer = await ctx.soft("msg", { recipe: RECIPE, ...msgArgs, re });
  const title = answer.ok ? answer.output["title"] : null;
  if (typeof title === "string" && title !== "") return { stream, title, decision: "landed", re };
  return { stream, title: null, decision: "refused", re, why: answer.ok ? `the msg door answered no entry (${String(answer.output["decision"] ?? "nothing")})` : answer.message };
}

/**
 * THE INSTANCE'S STREAM'S FIRST ENTRY: `re` the summoner's head, `about` the pinned shrine, and the whole launch (`launchFields`)
 * on the entry itself, so the wake and the hand-back read the launch the summons started. Its note names the launch hash, so
 * another param lands another entry. Lands once per edge.
 */
export async function forkStream(ctx: SummonCtx, launch: SummonLaunch, launchHash: string, summoner: string | null, forked: string | null): Promise<StreamLanding> {
  // The fork lands on the Spirit's one stream, its pet: every stream of a Spirit writes as the Spirit (never `#<n>`).
  const stream = launch.pet;
  if (readStream(stream) === null) {
    return { stream: null, title: null, decision: "skipped", re: [], why: `${stream} reads no stream name (a pet, lowercase and hyphen-joined), so no stream forks` };
  }
  if (forked !== null) return { stream, title: forked, decision: "standing", re: [] };
  const heads = summoner === null ? [] : await headsIn(ctx, summoner);
  if (!Array.isArray(heads)) return { stream, title: null, decision: "refused", re: [], why: heads.why };
  const model = launchModel(launch);
  return await landMsg(ctx, stream, heads, {
    stream, slug: "summoned", about: pinLine(launch.shrine), launch: launchFields(launch), seat: launch.launchCap, ...(model === null ? {} : { model }),
    note: noteOf(`summoned by ${launch.offerer} under ${launch.shrine.hash.slice(0, 12)}, launch ${launchHash.slice(0, 12)}`),
  });
}

/** A put the door landed (`put`, `noop`), or `spirit-write-refused` naming what it answered and the cure that follows. */
const putLanded = (receipt: Record<string, unknown>, uri: string, cure: string): void => {
  const decision = String(receipt["decision"] ?? "");
  if (decision !== "put" && decision !== "noop") throw new SpiritRefusal("spirit-write-refused", `spirit-write-refused: the tiddler door answered ${decision || "nothing"} for ${uri}${cure.startsWith(";") ? "" : ", "}${cure}`, 4);
};

/** A base-checked field patch on the edge; a conflict re-reads, a count of rounds, never a wait. */
async function edgeNotes(ctx: SummonCtx, label: string, uri: string, fields: Record<string, string>): Promise<void> {
  for (let round = 0; round < 8; round++) {
    const live = await fieldsAt(ctx, label, uri);
    const receipt = await ctx.door(label, "tiddler-put", { recipe: RECIPE, title: uri, ...(live.hash !== null ? { base: live.hash } : {}), fields });
    if (String(receipt["decision"] ?? "") !== "conflict") return;
  }
}

const FORGE_PREFIX = "$:/config/lares/forge/";

/** Walk every bounded filter page; a stalled cursor must never masquerade as a complete registry. */
async function filterTitles(ctx: SummonCtx, filter: string): Promise<string[]> {
  const titles: string[] = [];
  const seen = new Set<string>();
  let after: string | undefined;
  for (;;) {
    const page = await ctx.door("summon", "wiki-filter", { recipe: RECIPE, filter, ...(after ? { after } : {}) });
    titles.push(...titlesOf(page));
    const next = page["next"];
    if (typeof next !== "string" || !next) return titles;
    if (seen.has(next)) throw new SpiritRefusal("forge-filter-stalled", "forge-filter-stalled: the registry or terms cursor repeated; retry after the wiki settles.", 4);
    seen.add(next);
    after = next;
  }
}

/** Find the first forge that offers the launch's craft and cap and whose terms filter includes the pinned shrine. */
async function selectForge(ctx: SummonCtx, launch: SummonLaunch): Promise<string> {
  const craft = launchCraft(launch);
  const titles = (await filterTitles(ctx, `[all[shadows+tiddlers]prefix[${FORGE_PREFIX}]]`)).sort();
  for (const title of titles) {
    const { fields } = await fieldsAt(ctx, "summon", title);
    const words = (value: string | undefined): string[] => (value ?? "").split(/\s+/).filter(Boolean);
    if (!words(fields["capabilities"]).includes(craft) || !words(fields["launch-caps"]).includes(launch.launchCap)) continue;
    const terms = fields["terms"]?.trim();
    const place = fields["place"]?.trim();
    if (!terms || !place) continue;
    if ((await filterTitles(ctx, terms)).includes(launch.shrine.uri)) return place;
  }
  throw new SpiritRefusal("forge-craft-unmatched", `forge-craft-unmatched: no forge welcomes craft ${craft} and launch cap ${launch.launchCap} for ${launch.shrine.uri}; standing forges: ${titles.length ? titles.join(", ") : "none"}. Read their capabilities and terms, then summon with a craft one offers.`, 4);
}

/** The line that summons this launch again, as a cure names it. */
const summonLine = (launch: SummonLaunch): string => summonCall(launch, pinLine(launch.shrine), launch.params);

/** `lares spirit summon <pet>#<n> shrine=<uri>@<hash> …`: read and hold the pin, land the edge and the entry, start the instance. */
export async function summonInstance(args: ParsedArgs, ctx: SummonCtx): Promise<number> {
  const tag = tagOf(args, "summon");
  const pin = pinOf(args, `lares spirit summon ${tag.tag}`);
  // THE SUMMONER'S STREAM READS BEFORE ANYTHING LANDS, so a malformed `--stream` leaves no edge.
  const summoner = summonerOf(args, ctx);
  const words = Object.fromEntries(LAUNCH_KEYS.map((key) => [key, wordOf(args.options[key])]));
  // THE PIN HOLDS FIRST: its read names the face that answers, which the launch then carries.
  await shrineVerified(ctx, "summon", pin.uri, pin, summonCall(tag, pinLine(pin)));
  const launch = launchOf(tag, pin, words, summoner ?? "hand", ctx.face());
  const line = summonLine(launch);
  const malformed = launchHolds(launch);
  if (malformed !== null) throw malformed;
  // NO SPIRIT WORKS IN A SHARED CHECKOUT: the forge cuts each one its own bench, so a summons names no directory.
  if (paramOf(launch, "workdir") !== null) throw new SpiritRefusal("launch-workdir-refused", `launch-workdir-refused: every summoned Spirit works in its own bench, so a summons names no workdir; nothing started. Leave it out: \`${summonCall(launch, pinLine(pin))}\``, 4);
  const edge = edgeWrite(launch);
  const stands = await fieldsAt(ctx, "summon", edge.uri);
  const standing = edgeRead(edge.uri, stands.fields);
  const prompt = wakeLine(launch);
  // A RETRY FINDS THE SUMMONS STANDING: an edge that names its launch starts no second instance.
  if (standing !== null && standing.launched !== null) {
    emit(args, {
      ok: true, data: { instance: launch.tag, shrine: pinLine(pin), edge: edge.uri, decision: "standing", launched: standing.launched, handback: standing.handback },
      human: () => console.log(`summons stands: ${edge.uri} (${launch.tag}, launched ${standing.launched}${standing.handback === null ? "" : `, handed back ${standing.handback}`}); nothing started`),
    });
    return 0;
  }
  const place = await selectForge(ctx, launch);
  // THE EDGE LANDS AHEAD OF THE LAUNCH, so a process never stands that the house holds no record of.
  if (standing === null) {
    putLanded(await ctx.door("summon", "tiddler-put", { recipe: RECIPE, title: edge.uri, fields: { ...edge.fields, "offered-as": ctx.hand() ? "hand" : "seat" } }), edge.uri, `so nothing started; read it: \`lares get title=${shq(edge.uri)}\``);
  }
  // THE ENTRY CARRIES THE LAUNCH AHEAD OF THE PROCESS: the instance wakes into a stream already holding what started it.
  const fork = await forkStream(ctx, launch, edge.hash, summoner, stands.fields["forked"] || null);
  if (fork.decision === "landed") {
    await edgeNotes(ctx, "summon", edge.uri, { stream: fork.stream!, forked: fork.title!, ...(summoner === null ? {} : { "summoner-stream": summoner }) });
  }
  const log = paramOf(launch, "log");
  const branch = paramOf(launch, "branch") ?? `spirit/${launch.pet}`;
  // THE GUEST'S REACH, or the summons's shaping of it; the edge records what the instance launched holding (a receipt, never a gate).
  const reach = launchReach(launch);
  const started = await ctx.launch({ cap: launch.launchCap, prompt, model: launchModel(launch), allowedTools: reach, cwd: process.cwd(), branch, log, place });
  if (!started.ok) {
    throw new SpiritRefusal(started.code, `${started.message.startsWith(`${started.code}:`) ? started.message : `${started.code}: ${started.message}`} The edge ${edge.uri} stands with no launch named, so the same line starts it once the cap answers: \`${line}\``, 4);
  }
  const cwd = started.bench ?? process.cwd();
  const launched = `${launch.launchCap}${launchModel(launch) === null ? "" : ` ${launchModel(launch)}`}`;
  await edgeNotes(ctx, "summon", edge.uri, { launched, "launched-at": ctx.now().toISOString(), "launched-in": cwd, "launched-branch": branch, "launched-reach": reach, ...(log === null ? {} : { "launched-log": log }), ...(started.pid === null ? {} : { "launched-pid": String(started.pid) }), ...(started.state === undefined ? {} : { "launched-state": started.state }) });
  emit(args, {
    ok: true, data: { instance: launch.tag, shrine: pinLine(pin), edge: edge.uri, decision: "launched", launched, pid: started.pid, ...(started.state === undefined ? {} : { state: started.state, evidence: started.evidence ?? null }), prompt, offerer: launch.offerer, face: launch.face, reach, cwd, log, params: launch.params, stream: fork.stream, summoner, fork },
    human: () => console.log(`summoned: ${launch.tag} under ${pinLine(pin)}\n  launched: ${launched}${started.pid === null ? "" : ` (pid ${started.pid})`}${started.state === undefined ? "" : `, ${started.state}`} in ${cwd}\n  reach: ${reach.split(",").join(" ")}\n  ${log === null ? "its log lands nowhere (summon with log=/absolute/file to keep one)" : `its log: ${log}`}\n  ${streamLine(fork, summoner)}\n  edge: ${edge.uri}\n  it hands back by: lares spirit handback ${shq(launch.tag)} record=<uri>`),
  });
  return 0;
}

/** The fork as one line a person reads. */
function streamLine(fork: StreamLanding, summoner: string | null): string {
  if (fork.title === null) return `no stream forked: ${fork.why ?? "nothing landed"}`;
  const off = fork.re.length === 0 ? (summoner === null ? "no summoner's stream named (stream=<pet>)" : `${summoner} holds no entry yet`) : `re ${fork.re.join(", ")}`;
  return `stream: ${fork.stream} ${fork.decision === "standing" ? "stands" : "forks"} at ${fork.title} (${off}); its msgs default to it`;
}

/**
 * THE HAND-BACK JOINS THE SUMMONER'S STREAM: one entry on it, `to` the summoner, `re` the pinned shrine and the instance's last
 * entry (its stream's heads), `about` the hand-back record at its hash. Lands once per edge (`joined`). A summons that named no
 * summoner's stream joins none.
 */
async function joinStream(ctx: SummonCtx, edge: Readonly<Record<string, string>>, tag: string, handback: string): Promise<StreamLanding> {
  const joined = edge["joined"] || null;
  const summoner = edge["summoner-stream"] || null;
  if (summoner === null) return { stream: null, title: null, decision: "skipped", re: [], why: "the summons named no summoner's stream, so the hand-back joins none" };
  if (joined !== null) return { stream: summoner, title: joined, decision: "standing", re: [] };
  // The instance writes its Spirit's one stream, the tag's pet (the tag's `#<n>` leaves with the summons cut, slice 2).
  const own = tag.replace(/#[A-Za-z0-9_-]+$/, "");
  const heads = readStream(own) === null ? [] : await headsIn(ctx, own);
  if (!Array.isArray(heads)) return { stream: summoner, title: null, decision: "refused", re: [], why: heads.why };
  const re = [...(edge["shrine"] ? [edge["shrine"]] : []), ...heads];
  return await landMsg(ctx, summoner, re, { stream: summoner, to: summoner, about: handback, slug: "hand-back", note: noteOf(`hand-back from ${tag}`) });
}

/**
 * THE EDGE HALF OF THE ONE RETURN DOOR (`lares spirit handback <pet>#<n> …`, in `./spirit.ts`): the record already stands; here
 * the instance's summons edge names it as `<uri>@<hash>`. WHICH EDGE: the instance's one edge with no hand-back yet, else its
 * one edge; null where none names the instance (the hand-back stands on its own). Several open edges refuse `summons-ambiguous`.
 */
export async function closeEdge(ctx: SummonCtx, ask: EdgeAsk): Promise<EdgeClosed | null> {
  const again = `lares spirit handback ${shq(ask.tag)} record=${shq(ask.record)}`;
  const all = titlesOf(await ctx.door("handback", "wiki-filter", { recipe: RECIPE, filter: `[tag[${SUMMONS_TAG}]field:instance[${ask.tag}]]` }));
  if (all.length === 0) return null;
  const open = all.length === 1 ? all : titlesOf(await ctx.door("handback", "wiki-filter", { recipe: RECIPE, filter: `[tag[${SUMMONS_TAG}]field:instance[${ask.tag}]!has[handback]]` }));
  if (open.length > 1) throw new SpiritRefusal("summons-ambiguous", `summons-ambiguous: ${open.length} open summonses name ${ask.tag} (${open.slice(0, 3).join(", ")}); the hand-back itself stands at ${ask.record}, and no edge names it yet. Each summons of one instance hands back before the next starts.`, 4);
  const uri = open[0] ?? all[0]!;
  const edge = await fieldsAt(ctx, "handback", uri);
  const standing = edgeRead(uri, edge.fields);
  if (standing === null || standing.instance !== ask.tag) return null;
  const back = await fieldsAt(ctx, "handback", ask.record);
  if (back.hash === null) throw new SpiritRefusal("handback-unknown", `handback-unknown: no record stands at ${ask.record} under the face that answered; the edge ${uri} names nothing. Hand the report itself back: \`lares spirit handback ${shq(ask.tag)} file=<path|->\``, 4);
  const handback = `${ask.record}@${back.hash}`;
  if (standing.handback !== handback) {
    putLanded(await ctx.door("handback", "tiddler-put", { recipe: RECIPE, title: uri, ...(edge.hash !== null ? { base: edge.hash } : {}), fields: { handback, "handback-at": ctx.now().toISOString() } }), uri, `; the hand-back itself stands at ${ask.record}. Run the line again once the edge settles: \`${again}\``);
  }
  // THE HAND-BACK RIDES AS A MSG on the summoner's stream, after the edge names the record; the edge records the entry.
  const join = await joinStream(ctx, edge.fields, ask.tag, handback);
  if (join.decision === "landed") await edgeNotes(ctx, "handback", uri, { joined: join.title! });
  return { edge: uri, offerer: standing.offerer, decision: standing.handback === handback ? "standing" : "put", join };
}

/**
 * The `summoned` entry the Spirit's stream (its pet) holds for one pin; null where none stands (a hand's own om names a pin no
 * summons landed). Two summonses of one pet under one pin read the first entry until slice 2 keys the launch on its bearing.
 */
async function summonedEntry(ctx: Pick<SummonCtx, "door">, tag: InstanceTag, pin: ShrinePin): Promise<SummonLaunch | null> {
  const titles = titlesOf(await ctx.door("om", "wiki-filter", { recipe: RECIPE, filter: `[field:stream[${tag.pet}]field:shrine[${pinLine(pin)}]]` }));
  for (const title of titles.sort()) {
    const launch = launchRead(tag, (await fieldsAt(ctx, "om", title)).fields);
    if (launch !== null) return launch;
  }
  return null;
}

/**
 * THE WAKE UNDER A PINNED SHRINE (`lares spirit om <pet> shrine=<uri>@<hash> instance=<n>`): the shrine read whole and held to
 * its pin a second time, then the stream's own `summoned` entry read for the launch, and the lines the wake leads with. Null
 * where the line names no shrine.
 */
export async function shrineWake(args: ParsedArgs, ctx: Pick<SummonCtx, "door" | "face">, pet: string): Promise<{ tag: InstanceTag; shrine: ShrinePin; launch: SummonLaunch | null; lead: string } | null> {
  if (wordOf(args.options["shrine"]) === null) return null;
  const tag = instanceTagOf(`${pet}#${wordOf(args.options["instance"]) ?? ""}`);
  if (tag === null) throw new DoorUsage(`a wake under a shrine names its instance: \`lares spirit om ${pet} shrine=<uri>@<hash> instance=<n>\``);
  const pin = pinOf(args, `lares spirit om ${pet}`);
  await shrineVerified(ctx, "om", pin.uri, pin, omLine(tag, pinLine(pin)));
  const launch = await summonedEntry(ctx, tag, pin);
  return { tag, shrine: pin, launch, lead: shrineWakeLines(tag, pin, launch, ctx.face()) };
}
