/**
 * config-defaults — the house's `$:/config/lares/…` settings: one table of shipped defaults, one pure reader.
 *
 * A setting rides a tiddler. The plugin build writes each entry's default into the house skin as a shadow
 * (`config-<slug>.tid`), so a wiki with no override answers the shipped text and a deleted override lets the shadow
 * answer again. Every reader takes the tiddler's text and hands it to {@link configValue}: a wiki VM hands it
 * `wiki.getTiddlerText(title)`, the vessel hands it a `tiddler-get` answer (`makeConfigCell`), and a host tool with no
 * house standing hands it the body of `$LAR_ROOT/config/<slug>.tid` (`readHouseConfig`). Blank or absent text leaves the
 * default standing; text the entry's kind cannot read falls to the default and the note names the title.
 *
 * Imports only the hash Talos's heard mark keys on (`benchKeyOf`): the plugin build, every vessel and the host tools read it.
 */

import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils.js";

/** How an entry's text reads: one whole non-negative number, one non-negative number, a list of words, or text verbatim. */
export type ConfigKind = "whole" | "number" | "list" | "text";

export interface ConfigDefault {
  /** The shipped text; empty where the setting ships unset. */
  readonly text: string;
  readonly kind: ConfigKind;
}

const PREFIX = "$:/config/lares/";

export const PERSONA_SLOTS_TITLE = "$:/config/lares/persona/slots";
export const CARRIAGE_RADIUS_TITLE = "$:/config/lares/carriage/radius";
export const SIBLING_HERMS_TITLE = "$:/config/lares/mesh/sibling-herms";
export const REACH_FACE_TITLE = "$:/config/lares/mesh/reach-face";
export const MESH_PEERS_TITLE = "$:/config/lares/mesh/peers";
export const DIAL_LABEL_TITLE = "$:/config/lares/mesh/dial-label";
export const LAN_DISCOVERY_TITLE = "$:/config/lares/mesh/lan-discovery";
export const HERM_SHORE_TITLE = "$:/config/lares/mesh/herm-shore";
export const WEB_ORIGIN_TITLE = "$:/config/lares/origins/web";
export const FLOW_ORIGIN_TITLE = "$:/config/lares/origins/flow";
export const BROKER_MAX_GB_TITLE = "$:/config/lares/forge/broker-max-gb";
export const DISK_MIN_C_GB_TITLE = "$:/config/lares/disk/min-c-gb";
export const DISK_MIN_ROOT_GB_TITLE = "$:/config/lares/disk/min-root-gb";
export const DISK_MAX_SPIRITS_TITLE = "$:/config/lares/disk/max-spirits";
export const DISK_MAX_CODEX_TITLE = "$:/config/lares/disk/max-codex";
export const MEMORY_PREWARM_TITLE = "$:/config/lares/sensorium/memory-prewarm";
export const TALOS_ERA_TITLE = "$:/config/lares/talos/era";

/** Every setting the house ships, by title. */
export const CONFIG_DEFAULTS: Readonly<Record<string, ConfigDefault>> = {
  // How many faces this vessel carries; unset leaves the vessel class's own ceiling standing.
  [PERSONA_SLOTS_TITLE]: { text: "", kind: "whole" },
  // The carriage standing radius a node takes on the routing chart.
  [CARRIAGE_RADIUS_TITLE]: { text: "1", kind: "whole" },
  // The herms a face's sibling channel stands over, one per line; empty stands no sibling channel.
  [SIBLING_HERMS_TITLE]: { text: "", kind: "list" },
  // The one http(s) origin a browser or a peer reaches this vessel by. Unset, the address its starter mapped stands (`LAR_PUBLIC_URL`).
  [REACH_FACE_TITLE]: { text: "", kind: "text" },
  // The peers a vessel dials first, each `<http read-face>#<publisher key hex>`.
  [MESH_PEERS_TITLE]: { text: "", kind: "list" },
  // The name this vessel's dial wears on the routing chart; unset, its key names it.
  [DIAL_LABEL_TITLE]: { text: "", kind: "text" },
  // `announce` answers mDNS questions for `_lararium._tcp` with a bare service and port; anything else stays quiet.
  [LAN_DISCOVERY_TITLE]: { text: "", kind: "text" },
  // The herm read-face a missing public byte is asked of; unset asks nobody beyond the fleet.
  [HERM_SHORE_TITLE]: { text: "", kind: "text" },
  // The Web page's and the read-face's own origins. Unset, each shares the reach face's origin.
  [WEB_ORIGIN_TITLE]: { text: "", kind: "text" },
  [FLOW_ORIGIN_TITLE]: { text: "", kind: "text" },
  // The forge's bounds: the broker root's size, the disk floors beneath the house, the lane and Codex worktree caps.
  [BROKER_MAX_GB_TITLE]: { text: "10", kind: "number" },
  [DISK_MIN_C_GB_TITLE]: { text: "30", kind: "number" },
  [DISK_MIN_ROOT_GB_TITLE]: { text: "40", kind: "number" },
  [DISK_MAX_SPIRITS_TITLE]: { text: "10", kind: "number" },
  [DISK_MAX_CODEX_TITLE]: { text: "12", kind: "number" },
  // Whether the vessel warms the memory sensorium's mempalace holder at boot: `on` warms it, anything else leaves it
  // cold until a first recall asks. Ships off while the sensorium stands deferred; the operator relights it here.
  [MEMORY_PREWARM_TITLE]: { text: "off", kind: "text" },
};

/** The file an entry rests in, as a plugin shadow source and under `$LAR_ROOT/config/`: `config-<path joined by ->.tid`. */
export function configFileName(title: string): string {
  if (!title.startsWith(PREFIX)) throw new Error(`[config] ${title} stands outside ${PREFIX}`);
  return `config-${title.slice(PREFIX.length).replace(/\//g, "-")}.tid`;
}

/** Where a reading came from: a live record (an override in the layer the reader resolves), or the shipped default. */
export type ConfigSource = "live" | "default";

export interface ConfigReading {
  /** The standing text, trimmed. */
  readonly text: string;
  readonly source: ConfigSource;
  /** Why the default stands where a record could not set it; null where the record set it or named nothing. */
  readonly note: string | null;
}

const reads = (kind: ConfigKind, text: string): boolean => {
  if (kind === "whole") return /^\d+$/.test(text) && Number.isSafeInteger(Number(text));
  if (kind === "number") return /^\d+(\.\d+)?$/.test(text);
  return true;
};

/**
 * Read one setting from its tiddler's text. `unreadable` names a source that could not answer (the cause, in words):
 * the default stands and the note carries that cause.
 */
export function configValue(title: string, text: string | undefined | null, unreadable?: string): ConfigReading {
  const entry = CONFIG_DEFAULTS[title];
  if (entry === undefined) throw new Error(`[config] ${title} names no shipped setting`);
  if (unreadable !== undefined) return { text: entry.text, source: "default", note: unreadable };
  const live = (text ?? "").trim();
  if (live === "" || live === entry.text) return { text: entry.text, source: "default", note: null };
  if (!reads(entry.kind, live)) {
    return { text: entry.text, source: "default", note: `${title} reads "${live}", which names no ${entry.kind === "whole" ? "whole number" : "number"}; the default stands` };
  }
  return { text: live, source: "live", note: null };
}

/** A numeric setting's standing number; undefined where the setting stands unset. */
export function configNumber(reading: ConfigReading): number | undefined {
  return reading.text === "" ? undefined : Number(reading.text);
}

/** A list setting's words: lines and commas both part them. */
export function configList(reading: ConfigReading): string[] {
  return reading.text.split(/[\n,]/).map((w) => w.trim()).filter((w) => w.length > 0);
}

/** A switch setting's standing answer: `on` alone lights it. */
export function configOn(reading: ConfigReading): boolean {
  return reading.text.toLowerCase() === "on";
}

/** The two eras Talos's flow reads. */
export const TALOS_ERAS = ["alpha", "beta"] as const;
export type TalosEra = (typeof TALOS_ERAS)[number];

/** The era a record's text names: `beta` alone (any case) flips it; every other word, or none, leaves the shipped `alpha`. */
export function talosEra(text: string | undefined | null): TalosEra {
  return String(text ?? "").trim().toLowerCase() === "beta" ? "beta" : "alpha";
}

// ── EACH FORGE NAMES EACH REPO'S TRUNK (the operator, 2026-12-18) ──
//
// `main` stays GitHub's default and the release target; every work branch cuts from its repo's trunk and lands there. A forge
// hosts benches of its kind from many repos at once, so the trunk resolves per (forge, repo): ONE entry per pair, titled under
// the forge's own registry entry (`$:/config/lares/forge/<forge>`), its `trunk` field naming the branch and its `origin` the
// remote a bench of that repo clones. The entries rest in the forge wiki, ONE home: the plugin ships each as a shadow, an entry
// the operator writes there answers above it, and every hand (host or wiki VM) reads that wiki. An absent entry refuses by
// title (`TrunkUnnamed`): no repo lands on a guessed branch.

/** Every forge's registry entry titles under this prefix (`$:/config/lares/forge/<forge>`), each repo it hosts under `<forge>/repo/<repo>`. */
export const FORGE_PREFIX = "$:/config/lares/forge/";
/** The `kind` a forge's registry entry carries: a forge's selector reads this kind, never a field's absence. */
export const FORGE_KIND = "forge";
/** The `kind` each (forge, repo) entry carries. */
export const FORGE_REPO_KIND = "forge-repo";
/** The `kind` each line's entry carries. */
export const FORGE_LINE_KIND = "forge-line";
/** The node forge (place `forge-node`): its hands cut, gate and land the benches of each repo it hosts. */
export const NODE_FORGE = "node";
/** The repo the house builds and raises from: Talos's gates land its heads and Vulcan raises the house off its trunk. */
export const HOUSE_REPO = "amorphous-dreams-Synthetic-Dream-Machine";

/** One bench's seat: the forge that hosts it and the repo it clones. */
export interface ForgeRepo {
  readonly forge: string;
  readonly repo: string;
  /** The line under the seat this work rides (`FORGE_LINES`); absent, it rides the seat's own trunk. */
  readonly line?: string;
}

/**
 * ONE SEAT, MANY LINES: a seat keeps one mirror and one lock, and each line under it names a second trunk its benches cut from and
 * land on. A head tells its own line by its history (tools/forge-lines.mjs `lineOf`), so no bench carries a label that could go
 * stale. A line's landing lays its own trunk fact, and Vulcan raises the house off the seat's own trunk alone.
 */
export interface ForgeLineEntry extends ForgeRepo {
  readonly line: string;
  readonly trunk: string;
  readonly note: string;
}

/** One shipped (forge, repo) entry: its trunk and the origin its benches clone. */
export interface ForgeRepoEntry extends ForgeRepo {
  readonly trunk: string;
  readonly origin: string;
  readonly note: string;
}

/** The entries the house ships; an operator adds a repo by writing its entry into the forge wiki. */
export const FORGE_REPOS: readonly ForgeRepoEntry[] = [
  {
    forge: NODE_FORGE, repo: HOUSE_REPO, trunk: "develop", origin: "git@github.com:amorphous-dreams/Synthetic-Dream-Machine.git",
    note: "The house's own repo: the node forge cuts its benches from `develop`, Talos lands them there, and Vulcan raises the house off it; `main` takes releases.",
  },
  {
    forge: NODE_FORGE, repo: "amorphous-dreams-TiddlyWiki5", trunk: "develop", origin: "git@github.com:amorphous-dreams/TiddlyWiki5.git",
    note: "The house's TiddlyWiki5 fork: the node forge cuts its benches from `develop` and Talos lands them there; it shares its upstream's shas, so its crests key on this seat.",
  },
  {
    forge: NODE_FORGE, repo: "joshuafontany-VSCode-TW5-Syntax", trunk: "dev", origin: "git@github.com:joshuafontany/VSCode-TW5-Syntax.git",
    note: "The TW5 syntax extension: hot changes land on `dev` and releases cut from `main`; the node forge cuts its benches from `dev` and Talos lands them there.",
  },
  {
    forge: NODE_FORGE, repo: "amorphous-dreams-mempalace", trunk: "develop", origin: "git@github.com:amorphous-dreams/mempalace.git",
    note: "The house's mempalace mirror, a sensorium dependency: its `develop` follows upstream `develop` unchanged and the house's submodule pin names a commit on it; the house carries no patch there.",
  },
];

/** The lines the house ships; an operator adds one by writing its entry into the forge wiki, and a blank `trunk` rests it. */
export const FORGE_LINES: readonly ForgeLineEntry[] = [
  {
    forge: NODE_FORGE, repo: HOUSE_REPO, line: "founding", trunk: "one-hive.one-mesh.stands",
    note: "The founding line: work for the next founding of the house lands here and raises nothing. `develop` takes the whole line on founding day.",
  },
];
/** Every line a seat keeps titles under this prefix. Pure. */
export const forgeLinePrefix = ({ forge, repo }: ForgeRepo): string => `${FORGE_PREFIX}${forge}/repo/${repo}/line/`;

/** The seat a record's `forge` and `repo` fields name, with the `line` it names if any, or null where it names no whole seat. Pure. */
export function seatOfFields(fields: Readonly<Record<string, unknown>> | null | undefined): ForgeRepo | null {
  const forge = String(fields?.["forge"] ?? "").trim(), repo = String(fields?.["repo"] ?? "").trim();
  const line = String(fields?.["line"] ?? "").trim();
  return forge && repo ? { forge, repo, ...(line ? { line } : {}) } : null;
}
/** Whether two seats name one (forge, repo) on one line. Pure. */
export const sameSeat = (a: ForgeRepo | null | undefined, b: ForgeRepo | null | undefined): boolean => !!a && !!b && a.forge === b.forge && a.repo === b.repo && (a.line ?? "") === (b.line ?? "");
/** The seat under a line: its (forge, repo) alone. Pure. */
export const seatUnder = ({ forge, repo }: ForgeRepo): ForgeRepo => ({ forge, repo });

/**
 * THE BENCH RESTS ON ITS BEARING (mantle.holds.intent, the operator 2026-12-18): a bench branch `bench/<pet>/<bearing>` keeps its
 * forge facts in the stream child the branch names (`lar:///ha.ka.ba/shrine/spirit/<pet>/<bearing>`), one slot per seat the
 * bearing works, `<child>#/bench/<forge>/<repo>`, overwritten in place (Vulcan's law). Every reader reads the slot's fields
 * (`[field:seat[<forge>/<repo>]field:branch[<branch>]]`), never its title past the shrine. The fields carry `seat`, `forge`,
 * `repo`, `branch`, `head`, `state` (`ready` · `kapae`), `why`, `by`, and the run's `tree`, `staged`, `build`, `tests`,
 * `touches` and `tier`. The slot rests in the forge wiki's working layer (`BENCH_RECIPE`), where the forge writes it and kilo's
 * talos pass hears it; a raise clears only the temp plane, so it stands through raises. Any other wiki reads it across the realm
 * (`lares get title=lar://forge/<slot>`): the waking card shows it at its aperture bands (spirit-unfold.ts `benchCardOf`).
 */
/** Every spirit's shrine root: a bench branch's stream child rests beneath it. */
export const SPIRIT_ROOT = "lar:///ha.ka.ba/shrine/spirit/";
/** The slot family a stream child's bench facts rest in, one `<slot>/<forge>/<repo>` per seat. */
export const BENCH_SLOT = "#/bench";
/** The wiki a bench slot rests in: the forge's, where the forge writes it and kilo's talos pass reads it. */
export const BENCH_RECIPE = "forge";
/** The filter every bench slot answers, whatever pet, bearing or seat. */
export const BENCH_FILTER = `[prefix[${SPIRIT_ROOT}]regexp[${BENCH_SLOT}/]]`;
/** The two states a bench slot holds: the forge readied its head, or the house set that head aside. */
export const BENCH_READY = "ready";
export const BENCH_KAPAE = "kapae";
/** A seat as one word, `<forge>/<repo>`: a bench slot's `seat` field, and its title's tail. Pure. */
export const seatWordOf = ({ forge, repo }: ForgeRepo): string => `${forge}/${repo}`;
/** Where a head lands as one word: the seat, with its line where it rides one (`<forge>/<repo>/line/<line>`). Pure. */
export const landingWordOf = (at: ForgeRepo): string => `${seatWordOf(at)}${at.line ? `/line/${at.line}` : ""}`;
/** Whether a branch names an arm's bench, `bench/<pet>/<bearing>`. Pure. */
export const isBenchBranch = (branch: unknown): branch is string => /^bench\/[a-z0-9][a-z0-9-]{0,79}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}$/.test(String(branch ?? ""));
/** The stream child a bench branch names (`bench/<pet>/<bearing>` -> `<SPIRIT_ROOT><pet>/<bearing>`), or null. Pure. */
export const benchStreamOf = (branch: unknown): string | null => (isBenchBranch(branch) ? `${SPIRIT_ROOT}${branch.slice("bench/".length)}` : null);
/** The bench slot's title for a seat's bench branch, or null where the seat names no forge and repo or the branch no bench. Pure. */
export function benchTitleOf(at: ForgeRepo | null | undefined, branch: unknown): string | null {
  const stream = benchStreamOf(branch);
  if (!at?.forge || !at.repo || stream === null) return null;
  return `${stream}${BENCH_SLOT}/${seatWordOf(at)}`;
}
/** Whether a title names a bench slot, `<SPIRIT_ROOT><pet>/<bearing>#/bench/<forge>/<repo>`. Pure. */
export const isBenchSlot = (title: unknown): boolean =>
  /^lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/[a-z0-9][a-z0-9-]{0,79}\/[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}#\/bench\/[^/#\s]+\/[^/#\s]+$/.test(String(title ?? ""));
/** The key a seat's bench branch takes where a derivation keys on it (Talos's heard mark): 16 hex of seat and branch. Pure. */
export function benchKeyOf(at: ForgeRepo | null | undefined, branch: unknown): string | null {
  if (!at?.forge || !at.repo || !isBenchBranch(branch)) return null;
  return bytesToHex(sha256(utf8ToBytes(`${seatWordOf(at)}\n${branch}`))).slice(0, 16);
}

/** Where a landing lays the trunk it moved, one fact per seat and per line: Vulcan raises the house off the fact its house's seat keys, never a line's. */
export const trunkFactTitle = (at: ForgeRepo): string => `$:/state/lares/vulcan/trunk/${landingWordOf(at)}`;

/**
 * THE BURST RIDES WHOLE (talos.crest.gathers-again): where the forge's readying walk over one seat's mirror stands, one record per
 * seat whose `state` reads `walking` while the walk lays its run facts and `rested` once it ends. Each fact lands its own put, so
 * Talos holds that seat's heard heads off the gates while the walk stands, and the burst queues whole when it rests.
 */
export const READYING_ROOT = "$:/state/lares/talos/readying/";
/** The record's `state` while the walk lays its facts, and once it ends. */
export const READYING_WALKS = "walking";
export const READYING_RESTS = "rested";
export const readyingTitleOf = ({ forge, repo }: ForgeRepo): string => `${READYING_ROOT}${forge}/${repo}`;

/**
 * THE PUSH SPEAKS TO THE FORGE (forge.hears.push): a hand that pushes bench heads to a seat's origin lays one record per seat in
 * Talos's shrine once origin holds them (tools/push-heard.mjs, which the pre-push hook starts). The record projects onto the forge's
 * shore, where the forge's watch hears it and sweeps; the walk fetches and readies by the heads the mirror then holds, so the
 * record wakes and never decides. It carries `forge`, `repo` and `heads` (`<branch>@<head>` words, `deleted` for a removed one).
 */
export const PUSHED_ROOT = "lar:///ha.ka.ba/shrine/sprite/talos/pushed/";
export const pushedTitleOf = ({ forge, repo }: ForgeRepo): string => `${PUSHED_ROOT}${forge}/${repo}`;

/** The entry that names a landing's trunk: the (forge, repo) pair's own, or its line's beneath it. */
export const forgeRepoTitle = (at: ForgeRepo): string => `${FORGE_PREFIX}${at.forge}/repo/${at.repo}${at.line ? `/line/${at.line}` : ""}`;

/**
 * A repo's name off its origin: the owner and the repo joined by `-` (`<owner>-<repo>`), so every spelling of one remote (ssh,
 * https, with or without `.git`) names one repo, and two owners of one repo name keep two. The forge's mirror takes the same
 * name with `.git` (tools/forge-launch.mjs `mirrorNameOf`).
 */
export function repoNameOf(origin: string): string {
  const parts = String(origin).trim().replace(/\/+$/, "").replace(/\.git$/, "").split(/[/:]/).filter(Boolean).map((p) => p.replace(/[^a-zA-Z0-9._-]/g, "-"));
  return parts.slice(-2).join("-") || "repo";
}

/** No entry names a trunk for this (forge, repo): the cure writes one. */
export class TrunkUnnamed extends Error {
  override name = "TrunkUnnamed";
  readonly at: ForgeRepo;
  constructor(at: ForgeRepo) {
    super(`no trunk stands for repo ${at.repo} on forge ${at.forge}: write \`${forgeRepoTitle(at)}\` into the forge wiki with a \`trunk\` field (and its \`origin\`)`);
    this.at = at;
  }
}

/** The trunk an entry's fields name: the `trunk` field's first line, trimmed; an absent or blank one refuses (`TrunkUnnamed`). Pure. */
export function forgeTrunk(fields: Readonly<Record<string, unknown>> | null | undefined, at: ForgeRepo): string {
  const trunk = String(fields?.["trunk"] ?? "").split("\n")[0]!.trim();
  if (trunk === "") throw new TrunkUnnamed(at);
  return trunk;
}

/** The `.tid` file and bytes a shipped entry's shadow source carries. */
export function forgeRepoShadow(entry: ForgeRepoEntry): { file: string; body: string } {
  return {
    file: configFileName(forgeRepoTitle(entry)),
    body: `title: ${forgeRepoTitle(entry)}\ntype: text/vnd.tiddlywiki\ntrunk: ${entry.trunk}\nkind: ${FORGE_REPO_KIND}\nforge: ${entry.forge}\nrepo: ${entry.repo}\norigin: ${entry.origin}\n\n${entry.note}\n`,
  };
}

/** The `.tid` file and bytes a shipped line's shadow source carries. */
export function forgeLineShadow(entry: ForgeLineEntry): { file: string; body: string } {
  return {
    file: configFileName(forgeRepoTitle(entry)),
    body: `title: ${forgeRepoTitle(entry)}\ntype: text/vnd.tiddlywiki\ntrunk: ${entry.trunk}\nkind: ${FORGE_LINE_KIND}\nforge: ${entry.forge}\nrepo: ${entry.repo}\nline: ${entry.line}\n\n${entry.note}\n`,
  };
}

/**
 * THE FORGE WIKI'S OWN SETTINGS, by title: each rides that wiki alone, so no house-config entry and no `$LAR_ROOT/config` file
 * carries it. The plugin ships each as a shadow; an override the operator writes there answers above it.
 *
 * `$:/config/lares/talos/era` names the era Talos's flow reads (lar:///ha.ka.ba/shrine/sprite/talos#/kulana): the house always
 * catfoods, and the era names how far the harnesses stand trusted. `alpha` readies a small-tier run, lands on the build, the
 * bake and genesis parity, and CI judges the pushed trunk after (fix forward); `beta` readies only a whole-tier run and lands a
 * head only on CI's verdict at that head. The forge's run-fact tier, the talos pass's readiness and the land hand's gate read it.
 */
export const FORGE_SETTINGS: Readonly<Record<string, string>> = {
  [TALOS_ERA_TITLE]: "alpha",
};

/** The `.tid` file and bytes a forge setting's shadow source carries. */
export function forgeSettingShadow(title: string): { file: string; body: string } {
  const text = FORGE_SETTINGS[title];
  if (text === undefined) throw new Error(`[config] ${title} names no forge setting`);
  return { file: configFileName(title), body: `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${text}\n` };
}

/**
 * The record the plugin's shadow layer answers for a forge-wiki title, or null where the plugin ships none: a (forge, repo)
 * entry's fields, or a forge setting's text. A host hand reads it where the forge wiki answers not-found, since the shadow it
 * reads ships in the same tree as the hand (the wiki answers the same record once a raise lays that tree's plugin). Pure.
 */
export function shippedForgeRecord(title: string): Record<string, string> | null {
  const entry = FORGE_REPOS.find((e) => forgeRepoTitle(e) === title);
  if (entry) return { title, kind: FORGE_REPO_KIND, forge: entry.forge, repo: entry.repo, trunk: entry.trunk, origin: entry.origin, text: entry.note };
  const line = FORGE_LINES.find((e) => forgeRepoTitle(e) === title);
  if (line) return { title, kind: FORGE_LINE_KIND, forge: line.forge, repo: line.repo, line: line.line, trunk: line.trunk, text: line.note };
  const text = FORGE_SETTINGS[title];
  return text === undefined ? null : { title, text };
}

/** The `.tid` bytes an entry's shadow source carries. */
export function configShadowBody(title: string): string {
  const entry = CONFIG_DEFAULTS[title];
  if (entry === undefined) throw new Error(`[config] ${title} names no shipped setting`);
  return entry.text.length > 0
    ? `title: ${title}\ntype: text/vnd.tiddlywiki\n\n${entry.text}\n`
    : `title: ${title}\ntype: text/vnd.tiddlywiki\n`;
}

/**
 * THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs): Vulcan's one raise proposal rests in the forge
 * wiki (`VULCAN_RAISE`, recipe `BENCH_RECIPE`). Where a raise stops at the pūlama's gate on a light only the operator's route
 * strikes (the rite answers `awaits: hand`), the raise hand writes the record breathing `owed`, its `owes` field naming
 * `operator-light` and its `hand` field the act that strikes it. An owed light holds every later trunk head unasked until the house
 * moves off the revision the record names (the light landed); the waking card reads it for every face as one line.
 */
export const VULCAN_RAISE = "lar:///ha.ka.ba/shrine/sprite/vulcan/raise";
/** The breath a raise holds while it waits on a hand the raise hand never holds. */
export const RAISE_OWED_BREATH = "owed";
/** What an owed raise owes: the operator's light, struck by their route on a terminal. */
export const OWES_OPERATOR_LIGHT = "operator-light";
/** The fields only an owed light carries; a fresh proposal or a landed light unsets them. */
export const OWED_LIGHT_FIELDS: readonly string[] = Object.freeze(["owes", "hand"]);
