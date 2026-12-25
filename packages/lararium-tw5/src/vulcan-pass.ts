/**
 * vulcan-pass: VULCAN'S HOUSE ARM, A PURE PASS BEHIND PORTS (ruling lar:///ha.ka.ba/memory/rulings/sprites-gain-the-new-affordances).
 * Vulcan's hands stand in a place (tools/forge-reap.mjs reaps benches, tools/vulcan-disk.mjs reads disk by kind,
 * tools/forge-launch.mjs answers asks); its decisions stand here, and run in the forge wiki's kilo wherever its pointer names the
 * `vulcan` pass (modules/kilo.ts). The pass takes its reads as arguments and touches no host, disk or clock: every host fact
 * arrives as a record a hand laid. It reads the bench facts and the wake streams, proposes reap or keep for each bench as a msg
 * record aimed at the hand (ruling lar:///ha.ka.ba/memory/rulings/one-msg-shape), and writes only what lacks. A bench goes by
 * recorded state alone (its pid and start tick read live by the hand, an open wake, an unlanded head, unsaved work), never by age.
 *
 * PLACED BY FATE, EACH RECORD WITH ITS YIN (the operator's steer, 2026-12-16): every record here derives again from the host and
 * the streams, so each rests in the wiki's temp/state plane (`$:/state/lares/vulcan/…`, which the projection withholds and no
 * fleet needs), one record per live relation overwritten in place, never one per event.
 *
 * Records:
 *   `$:/state/lares/vulcan/fact/<key>` a bench fact the reap hand laid: `bench` (the worktree path), `repo`, `head`, `branch`,
 *       `readable` (no where the hand could not read the bench; `why` names the cause), `dirty`, `held` (yes/no), `body`
 *       (live, closed or none: the hand's read of the bench's pid and start tick), `landed` (yes/no), and `place` where the hand
 *       stands across a place boundary. `<key>` hashes the bench path (`benchKeyOf`). YIN: the hand removes it when its bench
 *       reaps, or when the bench stands in no worktree list the hand read whole.
 *   the wake streams: a stream under `lar:///ha.ka.ba/shrine/spirit/` breathing `subscribable: om` (and not `refused`) holds the
 *       bench its `bench` names until it carries `returned`.
 *   `$:/state/lares/vulcan/bench-<key>` the proposal the pass writes, a stream Vulcan's shrine lists: `msg-to` (the bench),
 *       `msg-from` (this pass), `caused-by` (the digest of the reads that decided it; one proposal per msg-from + caused-by +
 *       msg-to), `listenable` (`bench-fact`), `subscribable` (`reap` or `keep`), `why`, `wake-open`, and `place` carried from the
 *       fact. YIN: it leaves with its fact, so it clears once the bench reaps (or once the hand finds the bench gone).
 *   `$:/state/lares/vulcan/disk/<kind>` one disk gauge per kind (`DISK_KINDS`), overwritten whole by the disk hand: `kind`,
 *       `bytes`, `of` (what the hand read), `readable`, `why`, `place`. YIN: overwritten in place at each read; the pass clears a
 *       gauge whose kind left `DISK_KINDS`.
 *
 *   `$:/state/lares/vulcan/trunk/<forge>/<repo>` one landed trunk per seat as a hand read it: `head` (the sha the trunk names),
 *       `branch` (the trunk's name), `forge`, `repo`, `place`. The landing lays its crest's seat's fact (tools/talos-land.mjs, on a
 *       landed verdict) and the raise hand lays the house checkout's from the remote it reads. YIN: overwritten in place at each read.
 *   `$:/state/lares/vulcan/house` the revision the house stands on as the raise hand read it (the vessel image's revision
 *       label), and the seat the house builds from (its checkout's `forge` and `repo`): `revision`, `forge`, `repo`, `place`. The
 *       pass raises the house off that seat's trunk fact alone, so a second repo's landing raises nothing. YIN: overwritten in
 *       place at each read.
 *   `lar:///ha.ka.ba/shrine/sprite/vulcan/raise` THE RAISE PROPOSAL (lar:///ha.ka.ba/shrine/sprite/vulcan #/raise), a stream of
 *       Vulcan's shrine on the forge's shore: where the trunk names a head the house does not stand on, the pass writes ONE msg
 *       in the one shape, `caused-by` the landed head, `msg-to` the house, `place` the raise hand's seat (`host-seat`),
 *       `listenable` `trunk-landed`, `subscribable` `raise`, breathing `ask` with `asked` the head. One proposal per head: a new
 *       head rewrites it whole; the same head never rewrites it, so the hand's answer (`answer`: `raised <rev>` · `refused <why>`
 *       · `held <why>`) stands on it. No clock decides; the trunk fact moving wakes the pass. YIN: the next head overwrites it.
 *
 * The open-ask read the forge keeper runs (`askOf`) stands here too: which records ask the forge, and what each asks.
 */

import { OWES_OPERATOR_LIGHT, RAISE_OWED_BREATH, TrunkUnnamed, VULCAN_RAISE, forgeRepoTitle, forgeTrunk, seatOfFields, trunkFactTitle, type ForgeRepo } from "@lararium/mesh/config-defaults";

export const STAGE = "lar:///ha.ka.ba/memory/";
/** Vulcan's derived plane: temp/state, withheld from every mirror, never a fleet's to share. */
export const VULCAN_STATE = "$:/state/lares/vulcan/";
export const BENCH_FACT = `${VULCAN_STATE}fact/`;
/** Vulcan's shrine: its root stands as canon in the lararium bag, and its `#/streams` lists each bench's proposal beside its own. */
export const VULCAN_SHRINE = "lar:///ha.ka.ba/shrine/sprite/vulcan";
export const PROPOSAL = `${VULCAN_STATE}bench-`;
/** One gauge per disk kind: `<root><kind>`. */
export const DISK = `${VULCAN_STATE}disk/`;
export const WAKE = `${STAGE}wake/`;
/** The summoned streams: each a summons or kilo landed carries the msg fields and, once answered, the `bench` its body holds. */
export const STREAMS = "lar:///ha.ka.ba/shrine/spirit/";
/** The pass word a kilo pointer names to wake Vulcan. */
export const VULCAN_PASS = "vulcan";
/** The kilo pointer's title (kilo-place.ts `KILO_POINTER`, repeated so this leaf imports nothing). */
export const KILO_POINTER = "lar:///ha.ka.ba/lararium/kau/kilo";
/** Where the talos pass lands its crest msgs, streams of Talos's shrine (talos-pass.ts `CREST`); the land hand reads them here. */
export const CREST = "lar:///ha.ka.ba/shrine/sprite/talos/crest-";
/** The pass's own address: every proposal names it `msg-from`. */
export const VULCAN_FROM = "lar:///ha.ka.ba/lararium/kilo/vulcan";
/** The tags an ask carries: a wake a body answers, a crest msg the talos pass sends the land hand. */
export const WAKE_TAG = "wake";
export const CREST_TAG = "crest";
/**
 * A PARALLEL DRAFT ASKS NOTHING (talos.crest.reads-one-record): the CRDT stands a losing concurrent write as `Draft of '<title>'
 * by <actor>` carrying `draft.of`, and it keeps its target's tag and breath; it waits on a person's settling, never on a hand. Pure.
 */
export const isDraft = (fields: Fields | null | undefined): boolean => (fields?.["draft.of"] ?? "") !== "";
/** The filter every crest listing reads: the crest root, each parallel draft aside. */
export const CREST_FILTER = `[prefix[${CREST}]!is[draft]]`;

export type Fields = Readonly<Record<string, string>>;

/** Each seat's landed trunk as a hand read it (`<root><forge>/<repo>`, @lararium/mesh `trunkFactTitle`), and the revision and
 *  seat the house stands on (host facts a hand lays). */
export const TRUNK_FACTS = `${VULCAN_STATE}trunk/`;
export const HOUSE_FACT = `${VULCAN_STATE}house`;
/** The one raise proposal: a stream of Vulcan's shrine, so it rests on the forge's shore where the raise hand hears it. */
export const RAISE = VULCAN_RAISE;
/** Where the raise hand stands: outside the vessel it raises. */
export const RAISE_PLACE = "host-seat";
/** What the proposal asks the house: the hand answers it. */
export const RAISE_TO = "lar:///ha.ka.ba/lararium/house";

/** The reads and writes the pass takes; a Map in a test or a hand, a TW5 wiki behind a kilo module once the pointer wires it. */
export interface VulcanWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Two FNV-1a lanes over the UTF-16 units, sixteen hex: a stable key with no host crypto. Pure. */
export function digestOf(text: string): string {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c ^ (a & 0xff), 0x01000193) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
}

/** A posix path made plain: no `.`, no `..` past what it climbs, no trailing or doubled slash. Pure (no host path). */
export function plainPath(path: string): string {
  const abs = path.startsWith("/");
  const out: string[] = [];
  for (const part of path.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") { if (out.length > 0 && out.at(-1) !== "..") out.pop(); else if (!abs) out.push(".."); continue; }
    out.push(part);
  }
  return `${abs ? "/" : ""}${out.join("/")}` || (abs ? "/" : ".");
}
/** `path` stands strictly beneath `root`. Pure. */
export function inside(root: string, path: string): boolean {
  const r = plainPath(root), p = plainPath(path);
  return p !== r && p.startsWith(r === "/" ? "/" : `${r}/`);
}
const samePath = (a: string, b: string): boolean => plainPath(a) === plainPath(b);

export const benchKeyOf = (bench: string): string => digestOf(plainPath(bench));
export const benchFactTitle = (bench: string): string => `${BENCH_FACT}${benchKeyOf(bench)}`;
export const proposalTitle = (bench: string): string => `${PROPOSAL}${benchKeyOf(bench)}`;

export type Decision = readonly ["kept" | "reap", string];
/**
 * One decision per bench, ranked: an unreadable bench keeps, unsaved work keeps it, a living body (or an open wake) keeps it, a held
 * claim keeps it, a failed body whose work never landed keeps its log, an unlanded head keeps it; past those it goes. No clock decides. A head standing at
 * its own cut (`carried` false, the fact's `at-cut`) carried no commit, so its verdict names nothing landed. Pure.
 */
export function decide({ dirty, live, held = false, closed, landed, readable = true, failed, carried = true }: { dirty: boolean; live: boolean; held?: boolean; closed: boolean; landed: boolean; readable?: boolean; failed?: string; carried?: boolean }): ["kept" | "reap", string] {
  if (!readable) return ["kept", "record or tree unreadable"];
  if (dirty) return ["kept", "uncommitted work"];
  if (live) return ["kept", "body lives"];
  if (held) return ["kept", "cut by this forge, body not yet logged"];
  // A FAILED BREATH KEEPS ITS TESTIMONY: a body that exited other than code=0 and landed nothing leaves its log as the only word on
  // why; the bench stays until a hand reads it (reaper-burns-failed-body-testimony). Work that landed speaks for itself.
  if (failed && !(landed && carried)) return ["kept", `body failed (${failed}): its log keeps the testimony`];
  if (!landed) return ["kept", "head neither landed nor pushed"];
  if (!carried) return ["reap", closed ? "body closed, nothing landed" : "no body, nothing landed"];
  return ["reap", closed ? "body closed and head landed" : "no body, head landed"];
}

/** One wake as the reaper reads it: the bench it names, whether it came back, and the breath it last drew. */
export interface WakeHold { readonly title: string; readonly bench: string; readonly returned: string; readonly breath: string }
export const wakeHoldOf = (fields: Fields): WakeHold => ({ title: fields["title"] ?? "", bench: fields["bench"] ?? "", returned: fields["returned"] ?? "", breath: fields["breath"] ?? "" });

/**
 * The breaths that end a stream's body: `hum` (the body rested) and `cut` (its crest landed). A body that ends clean and hums
 * without handing words back (`returned`) still ended, so its wake releases the bench (lar:///ha.ka.ba/kina/forge-benches-never-reap:
 * 29 landed benches sat kept "body lives" behind hummed streams that carried no `returned`).
 */
export const ENDED_BREATHS: ReadonlySet<string> = new Set(["hum", "cut"]);
/** A wake that came back or whose body's breath ended. Pure. */
export const wakeEnded = (wake: WakeHold): boolean => wake.returned !== "" || ENDED_BREATHS.has(wake.breath);
/** A wake still out (not ended) holds the bench it names, a bench beneath it, or the bench it stands beneath. Pure. */
export const wakeHolds = (wake: WakeHold, bench: string): boolean =>
  !wakeEnded(wake) && wake.bench !== "" && (samePath(wake.bench, bench) || inside(bench, wake.bench) || inside(wake.bench, bench));
/** An ended wake names its bench's body closed. Pure. */
export const wakeHanded = (wake: WakeHold, bench: string): boolean =>
  wakeEnded(wake) && wake.bench !== "" && (samePath(wake.bench, bench) || inside(bench, wake.bench));

/** The stream a bench's branch names (`bench/<pet>/<stream>`), by its own title, or "" for any other ref. Pure. */
const streamOfBranch = (branch: string | undefined): string => {
  const arm = /^(?:refs\/heads\/)?bench\/(.+)$/.exec(branch ?? "");
  return arm ? `${STREAMS}${arm[1]}` : "";
};
/**
 * An open wake that names no bench yet may hold the bench whose branch bears its name, and no other arm's; a bench on no arm
 * branch tells nobody's name, so any such wake holds it, save a `held` one: an ask paused before its launch cut no bench. Pure.
 */
const unplacedHolds = (wake: WakeHold, fact: Fields): boolean => {
  if (wakeEnded(wake) || wake.bench !== "") return false;
  const stream = streamOfBranch(fact["branch"]);
  return stream === "" ? wake.breath !== "held" : stream === wake.title;
};

const yes = (v: string | undefined): boolean => v === "yes" || v === "true";

/** The decision a bench fact and the wakes standing beside it make. Pure. */
export function benchDecision(fact: Fields, wakes: readonly WakeHold[]): { decision: Decision; open: boolean } {
  const bench = fact["bench"] ?? "";
  if (bench === "") return { decision: ["kept", "the fact names no bench"], open: false };
  if (fact["readable"] === "no") return { decision: ["kept", (fact["why"] ?? "").trim() || "record or tree unreadable"], open: false };
  const unplaced = wakes.find((w) => unplacedHolds(w, fact));
  if (unplaced) return { decision: ["kept", `open wake has no bench: ${unplaced.title}`], open: true };
  const open = wakes.some((w) => wakeHolds(w, bench));
  const handed = wakes.some((w) => wakeHanded(w, bench));
  const body = fact["body"] ?? "none";
  return {
    open,
    decision: decide({ dirty: yes(fact["dirty"]), live: open || body === "live", held: yes(fact["held"]), closed: body === "closed" || handed, landed: yes(fact["landed"]), carried: !yes(fact["at-cut"]), ...(fact["exit"] ? { failed: fact["exit"] } : {}) }),
  };
}

/** The proposal one bench's decision writes: the one msg shape, aimed at the hand that reaps. Pure. */
export function proposalOf(fact: Fields, wakes: readonly WakeHold[]): Record<string, string> {
  const bench = fact["bench"] ?? "";
  const { decision, open } = benchDecision(fact, wakes);
  const held = wakes.filter((w) => (w.bench !== "" && (wakeHolds(w, bench) || wakeHanded(w, bench))) || unplacedHolds(w, fact));
  const reads = [
    ...["bench", "repo", "head", "branch", "readable", "why", "dirty", "held", "body", "exit", "landed", "at-cut"].map((k) => `${k}=${fact[k] ?? ""}`),
    ...held.map((w) => `wake=${w.title}|${w.bench}|${w.returned}|${w.breath}`).sort(),
  ].join("\n");
  return {
    title: proposalTitle(bench),
    "msg-to": bench, "msg-from": VULCAN_FROM, "caused-by": digestOf(reads),
    listenable: "bench-fact", subscribable: decision[0] === "reap" ? "reap" : "keep",
    why: decision[1], "wake-open": open ? "yes" : "no",
    ...(fact["place"] ? { place: fact["place"] } : {}),
  };
}

/** The fields a proposal carries: the pass compares and owns these alone, so a store's own fields never re-write a proposal. */
export const PROPOSAL_FIELDS = ["msg-to", "msg-from", "caused-by", "listenable", "subscribable", "why", "wake-open", "place"] as const;

/** Whether the pointer's `passes` words name the vulcan pass (a pointer naming none runs kilo's defaults, which leave it out). */
export const vulcanNamed = (pointer: Fields | undefined): boolean => (pointer?.["passes"] ?? "").split(/[\s,]+/).includes(VULCAN_PASS);
/** Whether the wiki's own kilo pointer wakes the vulcan pass; where none does, the reap hand runs the pass itself. */
export const vulcanWakes = (wiki: Pick<VulcanWiki, "get">): boolean => vulcanNamed(wiki.get(KILO_POINTER));

/** A stream that holds a bench while it breathes: a summoned stream (`subscribable: om`) not refused. Pure. */
export const streamHolds = (fields: Fields): boolean => fields["subscribable"] === "om" && fields["breath"] !== "refused";

/**
 * Every wake the wiki holds: the summoned streams, each by its own title. The reap hand reads the same streams, so both digest
 * one view.
 */
export const wakesOf = (wiki: Pick<VulcanWiki, "get" | "titles">): WakeHold[] =>
  wiki.titles(STREAMS).map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined && streamHolds(f)).map((f) => wakeHoldOf(f));

// ── DISK BY KIND: one gauge per kind, overwritten in place ──

/** The kinds the disk hand reads, each its own gauge. */
export const DISK_KINDS = ["benches", "pnpm-store", "docker-images", "docker-volumes", "build-cache", "git-objects"] as const;
export type DiskKind = (typeof DISK_KINDS)[number];
export const diskTitle = (kind: string): string => `${DISK}${kind}`;

/** One kind's reading as a hand takes it: the bytes and what it read, or the cause it could not. */
export type DiskReading = { readonly bytes: number; readonly of: string } | { readonly why: string; readonly of?: string };

/** The gauge one kind's reading lays: the whole record, so an overwrite leaves no stale field behind. Pure. */
export function diskGaugeOf(kind: DiskKind, reading: DiskReading, place = ""): Record<string, string> {
  const read = "bytes" in reading && Number.isFinite(reading.bytes) && reading.bytes >= 0;
  return {
    title: diskTitle(kind), kind,
    bytes: read ? String(Math.round((reading as { bytes: number }).bytes)) : "",
    of: reading.of ?? "",
    readable: read ? "yes" : "no",
    why: read ? "" : ("why" in reading ? reading.why : "") || "unread",
    ...(place ? { place } : {}),
  };
}

/** `docker system df --format '{{json .}}'` lines: each Type's Size, in bytes, by kind. Pure. */
export function dockerDfOf(text: string): Partial<Record<DiskKind, number>> {
  const kinds: Record<string, DiskKind> = { Images: "docker-images", "Local Volumes": "docker-volumes", "Build Cache": "build-cache" };
  const out: Partial<Record<DiskKind, number>> = {};
  for (const line of text.split("\n")) {
    let entry: { Type?: string; Size?: string };
    try { entry = JSON.parse(line); } catch { continue; }
    const kind = kinds[entry.Type ?? ""], bytes = bytesOf(entry.Size ?? "");
    if (kind && bytes !== null) out[kind] = bytes;
  }
  return out;
}
/** A size as docker writes it (`1.2GB`, `512kB`, `0B`), in bytes; null where unreadable. Decimal units, as docker counts. Pure. */
export function bytesOf(size: string): number | null {
  const m = /^\s*([0-9]+(?:\.[0-9]+)?)\s*([kKMGTP]?i?B)\s*$/.exec(size);
  if (!m) return null;
  const unit = m[2]!.toUpperCase().replace("IB", "B");
  const scale = ({ B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12, PB: 1e15 } as Record<string, number>)[unit];
  return scale === undefined ? null : Math.round(Number(m[1]) * scale);
}
/** `git count-objects -v`: loose and packed bytes together (its sizes count KiB). Null where unreadable. Pure. */
export function gitObjectsOf(text: string): number | null {
  const kib = (key: string): number | null => { const m = new RegExp(`^${key}: (\\d+)$`, "m").exec(text); return m ? Number(m[1]) : null; };
  const loose = kib("size"), pack = kib("size-pack"), garbage = kib("size-garbage") ?? 0;
  return loose === null || pack === null ? null : (loose + pack + garbage) * 1024;
}
/** `du -sb <path>` output: the bytes its first line names. Null where unreadable. Pure. */
export function duOf(text: string): number | null {
  const m = /^(\d+)\s/.exec(text);
  return m ? Number(m[1]) : null;
}

// ── THE RAISE: a landed head the house does not stand on asks one raise ──

/** Two revisions name one commit: the shorter a prefix (seven hex at least) of the longer. Pure. */
export function sameRevision(a: string | undefined, b: string | undefined): boolean {
  const x = (a ?? "").trim().toLowerCase(), y = (b ?? "").trim().toLowerCase();
  if (!/^[0-9a-f]{7,40}$/.test(x) || !/^[0-9a-f]{7,40}$/.test(y)) return false;
  return x.length <= y.length ? y.startsWith(x) : x.startsWith(y);
}

/**
 * The raise proposal the trunk and house facts ask, or null where they ask none: no trunk head read, no house revision read (an
 * unread house never licenses a raise, nor one naming no seat), or the house already stands on the head. `named` reads the
 * trunk where the fact names no branch (the pass hands it the house seat's entry in its wiki); with none handed, that read
 * refuses (`TrunkUnnamed`). Pure.
 */
export function raiseProposalOf(trunk: Fields | undefined, house: Fields | undefined, named?: () => string): Record<string, string> | null {
  const head = (trunk?.["head"] ?? "").trim(), revision = (house?.["revision"] ?? "").trim();
  const seat = seatOfFields(house);
  if (!/^[0-9a-f]{7,40}$/i.test(head) || revision === "" || seat === null) return null;
  if (sameRevision(head, revision)) return null;
  return {
    title: RAISE, "msg-to": RAISE_TO, "msg-from": VULCAN_FROM, "caused-by": head,
    listenable: "trunk-landed", subscribable: "raise", place: RAISE_PLACE,
    breath: "ask", asked: head, branch: trunk?.["branch"] || (named ?? (() => { throw new TrunkUnnamed(seat); }))(), revision, forge: seat.forge, repo: seat.repo,
    why: `the trunk landed ${head.slice(0, 10)} and the house stands on ${revision.slice(0, 10)}`,
  };
}

/** The raise the hand answers, or null: a proposal breathing `ask` at its place, naming its head. Pure. */
export function raiseAskOf(fields: Fields | null | undefined): { title: string; head: string; asked: string } | null {
  if (!fields || fields["title"] !== RAISE || fields["breath"] !== "ask" || fields["subscribable"] !== "raise" || fields["place"] !== RAISE_PLACE) return null;
  const head = (fields["caused-by"] ?? "").trim();
  return /^[0-9a-f]{7,40}$/i.test(head) ? { title: RAISE, head, asked: fields["asked"] ?? head } : null;
}

/**
 * THE RAISE ANSWERS ITS HEAD (vulcan.raise.answers-its-head): a proposal breathing `answered` whose answer reads `raised <rev>` at
 * another revision than its `caused-by` holds no answer for the head it asks (an answer for an older head landed over a newer
 * ask), so the pass and the hand ask that head again. A refusal, or `raised` at the head itself (prefix-safe), stands. Pure.
 */
export function raiseAnsweredOff(fields: Fields | null | undefined): boolean {
  if (!fields || fields["breath"] !== "answered") return false;
  const m = /^raised\s+(\S+)/.exec(fields["answer"] ?? "");
  return m !== null && !sameRevision(m[1], fields["caused-by"]);
}

/**
 * The trunk this wiki's entry names for one (forge, repo) (`$:/config/lares/forge/<forge>/repo/<repo>`, its `trunk` field); an
 * absent entry refuses (`TrunkUnnamed`). Pure over the wiki.
 */
export const trunkOf = (wiki: Pick<VulcanWiki, "get">, at: ForgeRepo): string => forgeTrunk(wiki.get(forgeRepoTitle(at)), at);

/**
 * THE RAISE NAMES THE LIGHT IT NEEDS (vulcan.the-raise.names-the-light-it-needs): a raise that stopped at the pūlama's gate on the
 * operator's light breathes `owed` and names `owes: operator-light`; it holds every later trunk head unasked while the house still
 * stands on the revision it names, so no rite piles up per head behind the light. Once the house moves off that revision (the
 * operator's terminal struck the light and raised), it owes nothing more. Pure.
 */
export function raiseOwesLight(fields: Fields | null | undefined, revision: string | null | undefined): boolean {
  if (!fields || fields["breath"] !== RAISE_OWED_BREATH || fields["owes"] !== OWES_OPERATOR_LIGHT) return false;
  const at = (fields["revision"] ?? "").trim(), now = (revision ?? "").trim();
  return at !== "" && now !== "" && sameRevision(at, now);
}

/** Write the one raise proposal where the facts ask one and none stands answered for that head. Answers whether it wrote. */
export function raisePass(wiki: Pick<VulcanWiki, "get" | "put">): Record<string, string> | null {
  // THE HOUSE'S SEAT picks the trunk fact: the house raises off the repo it builds from, never another seat's landing.
  const house = wiki.get(HOUSE_FACT);
  const seat = seatOfFields(house);
  if (seat === null) return null;
  const want = raiseProposalOf(wiki.get(trunkFactTitle(seat)), house, () => trunkOf(wiki, seat));
  if (want === null) return null;
  const was = wiki.get(RAISE);
  if (raiseOwesLight(was, house?.["revision"])) return null;
  if (was !== undefined && sameRevision(was["caused-by"], want["caused-by"]) && !raiseAnsweredOff(was)) return null;
  wiki.put(want);
  return want;
}

export interface VulcanAnswer {
  /** Every bench's proposal as it stands after the pass, in bench order. */
  readonly proposals: Record<string, string>[];
  /** The proposal titles this pass wrote (the rest stood already). */
  readonly wrote: string[];
  /** The titles this pass removed: proposals whose bench fact left, gauges whose kind left. */
  readonly removed: string[];
  /** The asks the forge's records hold open. */
  readonly asks: OpenAsk[];
  /** The raise proposal this pass wrote, or null where none was owed or one stood for the head. */
  readonly raise: Record<string, string> | null;
}

/**
 * One pass over every bench fact. Converges: a pass over records that already stand writes nothing; a proposal whose bench fact
 * left leaves with it, and a disk gauge whose kind left the list leaves too. The pass proposes; the hand reaps.
 */
export function vulcanPass(wiki: VulcanWiki): VulcanAnswer {
  const wakes = wakesOf(wiki);
  const facts = wiki.titles(BENCH_FACT).map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined && (f["bench"] ?? "") !== "");
  facts.sort((x, y) => (x["bench"]! < y["bench"]! ? -1 : x["bench"]! > y["bench"]! ? 1 : 0));
  const proposals: Record<string, string>[] = [], wrote: string[] = [], removed: string[] = [];
  const standing = new Set<string>();
  for (const fact of facts) {
    const want = proposalOf(fact, wakes);
    if (standing.has(want["title"]!)) continue;
    standing.add(want["title"]!);
    proposals.push(want);
    const was = wiki.get(want["title"]!);
    if (was === undefined || PROPOSAL_FIELDS.some((k) => (was[k] ?? "") !== (want[k] ?? ""))) { wiki.put(want); wrote.push(want["title"]!); }
  }
  for (const title of wiki.titles(PROPOSAL)) if (!standing.has(title)) { wiki.remove(title); removed.push(title); }
  const kinds = new Set<string>(DISK_KINDS.map(diskTitle));
  for (const title of wiki.titles(DISK)) if (!kinds.has(title)) { wiki.remove(title); removed.push(title); }
  const asks = openAsksOf([...wiki.titles(WAKE), ...wiki.titles(CREST)].map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined));
  const raise = raisePass(wiki);
  if (raise !== null) wrote.push(RAISE);
  return { proposals, wrote, removed, asks, raise };
}

// ── THE OPEN ASK: which records ask the forge, and what each asks ──

const tagsOf = (value = ""): string[] => [...String(value).matchAll(/\[\[([^\]]*)\]\]|(\S+)/g)].map((m) => (m[1] ?? m[2])!);

export interface LaunchAsk { cap: string | null; prompt: string | null; cwd: string | null; model: string | null; log: string | null; branch: string | null; doorsOnly?: true }
/** One head a crest asks to land: its bench branch and the sha it lands. */
export interface CrestHead { readonly branch: string; readonly sha: string }
/**
 * What a crest msg asks the land hand: its heads in order, the target trunk (null where the crest names none, so the land hand
 * reads the crest seat's entry in the forge wiki), and the seat (`forge`, `repo`) whose mirror it lands through.
 */
export interface CrestAsk { readonly heads: readonly CrestHead[]; readonly target: string | null; readonly forge: string | null; readonly repo: string | null }
/** What a word asks the tell hand: carry `note` to the maker `pet` through the msg door, naming the run that caused it (talos-ci.ts). */
export interface TellAsk { readonly pet: string; readonly cause: string; readonly note: string }
export type OpenAsk =
  | { readonly title: string; readonly asked: string; readonly kind: "land"; readonly ask: CrestAsk }
  | { readonly title: string; readonly asked: string; readonly kind: "tell"; readonly ask: TellAsk }
  | { readonly title: string; readonly asked: string; readonly kind: "launch"; readonly ask: LaunchAsk };

/**
 * The open ask a record carries, or null. IDEMPOTENT BY INTENT: a record asks while it breathes `ask`, and the forge acts once per
 * `asked` moment; an asker re-arms a refused or hummed record by landing `ask` at a new moment, never by a clock. A body whose
 * child already ended breathes `hum`, answered or not, so a lost answer put never re-spawns a body that ran. Pure.
 */
export function askOf(fields: Fields | null | undefined): OpenAsk | null {
  if (typeof fields?.["title"] !== "string" || fields["breath"] !== "ask" || isDraft(fields)) return null;
  const tags = tagsOf(fields["tags"]);
  const asked = fields["asked"] || "";
  const opt = (key: string): string | null => ((fields[key] ?? "") === "" ? null : fields[key]!);
  if (tags.includes(CREST_TAG)) {
    if (fields["subscribable"] !== "land") return null;
    return { title: fields["title"], asked, kind: "land", ask: { heads: crestHeadsOf(fields["caused-by"]), target: opt("target"), forge: opt("forge"), repo: opt("repo") } };
  }
  if (fields["subscribable"] === "tell" && fields["place"] === "forge-node") {
    return { title: fields["title"], asked, kind: "tell", ask: { pet: (fields["msg-to"] ?? "").split("/").at(-1)!, cause: fields["caused-by"] ?? "", note: fields["note"] ?? "" } };
  }
  if (!tags.includes(WAKE_TAG) || fields["place"] !== "forge-node") return null;
  return { title: fields["title"], asked, kind: "launch", ask: {
    cap: opt("cap"), prompt: opt("prompt"), cwd: opt("cwd"), model: opt("model"), log: opt("log"), branch: opt("branch"),
    ...(fields["doors-only"] === "true" ? { doorsOnly: true as const } : {}),
  } };
}
/** A crest msg's heads, from its `caused-by` (`<branch>@<sha>` each, space-joined, in order); a word naming no full head drops. Pure. */
export function crestHeadsOf(cause: string | undefined): CrestHead[] {
  return String(cause ?? "").split(/\s+/).flatMap((word) => {
    const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(word);
    return m ? [{ branch: m[1]!, sha: m[2]! }] : [];
  });
}

/** Every open ask the records hold, in their order. Pure. */
export const openAsksOf = (records: readonly (Fields | null | undefined)[]): OpenAsk[] => records.map(askOf).filter((a): a is OpenAsk => a !== null);

/** A Map-backed wiki: a test's, or a hand's snapshot of the house it writes through (tools/forge-reap.mjs `houseVulcanWiki`). */
export function memoryWiki(seed: readonly Fields[] = []): VulcanWiki & { store: Map<string, Fields> } {
  const store = new Map<string, Fields>();
  for (const f of seed) if (f["title"]) store.set(f["title"], { ...f });
  return {
    store,
    get: (t) => store.get(t),
    put: (f) => { store.set(f["title"]!, { ...f }); },
    remove: (t) => { store.delete(t); },
    titles: (prefix) => [...store.keys()].filter((t) => t.startsWith(prefix)).sort(),
  };
}
