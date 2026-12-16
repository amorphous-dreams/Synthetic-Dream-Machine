/**
 * vulcan-pass: VULCAN'S HOUSE ARM, A PURE PASS BEHIND PORTS (ruling lar:///ha.ka.ba/memory/rulings/sprites-gain-the-new-affordances).
 * Vulcan's hands stand in a place (tools/forge-reap.mjs reaps benches, tools/forge-launch.mjs answers asks); its decisions stand
 * here. The pass takes its reads as arguments and touches no host, disk or clock: every host fact arrives as a record a hand laid.
 * It reads the bench facts and the wake msgs, proposes reap or keep for each bench as a msg record aimed at the hand (ruling
 * lar:///ha.ka.ba/memory/rulings/one-msg-shape), a stream in Vulcan's own shrine (lar:///ha.ka.ba/memory/rulings/a-sprite-keeps-a-shrine),
 * and writes only what lacks. A bench goes by recorded state alone (its pid and
 * start tick read live by the hand, an open wake, an unlanded head, unsaved work), never by age.
 *
 * Records:
 *   `lar:///ha.ka.ba/memory/forge/bench/<key>` a bench fact a hand laid: `bench` (the worktree path), `repo`, `head`, `branch`,
 *       `readable` (no where the hand could not read the bench; `why` names the cause), `dirty`, `held` (yes/no), `body`
 *       (live, closed or none: the hand's read of the bench's pid and start tick), `landed` (yes/no), and `place` where the hand
 *       stands across a place boundary. `<key>` hashes the bench path (`benchKeyOf`).
 *   `lar:///ha.ka.ba/memory/wake/<…>` the wake msgs: `bench` and `returned` name which bench a wake holds open.
 *   `lar:///ha.ka.ba/shrine/sprite/vulcan/bench-<key>` the proposal the pass writes, one act stream of Vulcan's shrine:
 *       `msg-to` (the bench), `msg-from` (this pass), `caused-by`
 *       (the digest of the reads that decided it; one proposal per msg-from + caused-by + msg-to), `listenable` (`bench-fact`),
 *       `subscribable` (`reap` or `keep`), `why`, `wake-open`, and `place` carried from the fact.
 *
 * The open-ask read the forge keeper runs (`askOf`) stands here too: which records ask the forge, and what each asks.
 */

export const STAGE = "lar:///ha.ka.ba/memory/";
export const BENCH_FACT = `${STAGE}forge/bench/`;
/** Vulcan's shrine: its root stands as canon in the lares bag; each bench's proposal lands as its act stream `<shrine>/bench-<key>`. */
export const VULCAN_SHRINE = "lar:///ha.ka.ba/shrine/sprite/vulcan";
export const PROPOSAL = `${VULCAN_SHRINE}/bench-`;
export const WAKE = `${STAGE}wake/`;
/** Where the talos pass lands its crest msgs, streams of Talos's shrine (talos-ears.ts `CREST`); the land hand reads them here. */
export const CREST = "lar:///ha.ka.ba/shrine/sprite/talos/crest-";
/** The pass's own address: every proposal names it `msg-from`. */
export const VULCAN_FROM = "lar:///ha.ka.ba/lararium/kilo/vulcan";
/** The tags an ask carries: a wake a body answers, a crest msg the talos pass sends the land hand. */
export const WAKE_TAG = "wake";
export const CREST_TAG = "crest";

export type Fields = Readonly<Record<string, string>>;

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
 * claim keeps it, an unlanded head keeps it; past those it goes. No clock decides. Pure.
 */
export function decide({ dirty, live, held = false, closed, landed, readable = true }: { dirty: boolean; live: boolean; held?: boolean; closed: boolean; landed: boolean; readable?: boolean }): ["kept" | "reap", string] {
  if (!readable) return ["kept", "record or tree unreadable"];
  if (dirty) return ["kept", "uncommitted work"];
  if (live) return ["kept", "body lives"];
  if (held) return ["kept", "cut by this forge, body not yet logged"];
  if (!landed) return ["kept", "head neither landed nor pushed"];
  return ["reap", closed ? "body closed and head landed" : "no body, head landed"];
}

/** One wake as the reaper reads it: the bench it names and whether it came back. */
export interface WakeHold { readonly title: string; readonly bench: string; readonly returned: string }
export const wakeHoldOf = (fields: Fields): WakeHold => ({ title: fields["title"] ?? "", bench: fields["bench"] ?? "", returned: fields["returned"] ?? "" });

/** A wake still out (not returned) holds the bench it names, a bench beneath it, or the bench it stands beneath. Pure. */
export const wakeHolds = (wake: WakeHold, bench: string): boolean =>
  wake.returned === "" && wake.bench !== "" && (samePath(wake.bench, bench) || inside(bench, wake.bench) || inside(wake.bench, bench));
/** A returned wake names its bench's body closed. Pure. */
export const wakeHanded = (wake: WakeHold, bench: string): boolean =>
  wake.returned !== "" && wake.bench !== "" && (samePath(wake.bench, bench) || inside(bench, wake.bench));

const yes = (v: string | undefined): boolean => v === "yes" || v === "true";

/** The decision a bench fact and the wakes standing beside it make. Pure. */
export function benchDecision(fact: Fields, wakes: readonly WakeHold[]): { decision: Decision; open: boolean } {
  const bench = fact["bench"] ?? "";
  if (bench === "") return { decision: ["kept", "the fact names no bench"], open: false };
  if (fact["readable"] === "no") return { decision: ["kept", (fact["why"] ?? "").trim() || "record or tree unreadable"], open: false };
  // An open wake that names no bench could hold any bench: never guess it away.
  const unplaced = wakes.find((w) => w.returned === "" && w.bench === "");
  if (unplaced) return { decision: ["kept", `open wake has no bench: ${unplaced.title}`], open: true };
  const open = wakes.some((w) => wakeHolds(w, bench));
  const handed = wakes.some((w) => wakeHanded(w, bench));
  const body = fact["body"] ?? "none";
  return {
    open,
    decision: decide({ dirty: yes(fact["dirty"]), live: open || body === "live", held: yes(fact["held"]), closed: body === "closed" || handed, landed: yes(fact["landed"]) }),
  };
}

/** The proposal one bench's decision writes: the one msg shape, aimed at the hand that reaps. Pure. */
export function proposalOf(fact: Fields, wakes: readonly WakeHold[]): Record<string, string> {
  const bench = fact["bench"] ?? "";
  const { decision, open } = benchDecision(fact, wakes);
  const held = wakes.filter((w) => (w.bench !== "" && (wakeHolds(w, bench) || wakeHanded(w, bench))) || (w.returned === "" && w.bench === ""));
  const reads = [
    ...["bench", "repo", "head", "branch", "readable", "why", "dirty", "held", "body", "landed"].map((k) => `${k}=${fact[k] ?? ""}`),
    ...held.map((w) => `wake=${w.title}|${w.bench}|${w.returned}`).sort(),
  ].join("\n");
  return {
    title: proposalTitle(bench),
    "msg-to": bench, "msg-from": VULCAN_FROM, "caused-by": digestOf(reads),
    listenable: "bench-fact", subscribable: decision[0] === "reap" ? "reap" : "keep",
    why: decision[1], "wake-open": open ? "yes" : "no",
    ...(fact["place"] ? { place: fact["place"] } : {}),
  };
}

export interface VulcanAnswer {
  /** Every bench's proposal as it stands after the pass, in bench order. */
  readonly proposals: Record<string, string>[];
  /** The proposal titles this pass wrote (the rest stood already). */
  readonly wrote: string[];
  /** The proposal titles this pass removed: their bench fact left. */
  readonly removed: string[];
  /** The asks the forge's records hold open. */
  readonly asks: OpenAsk[];
}

/**
 * One pass over every bench fact. Converges: a pass over records that already stand writes nothing; a proposal whose bench fact
 * left leaves with it. The pass proposes; the hand reaps.
 */
export function vulcanPass(wiki: VulcanWiki): VulcanAnswer {
  const wakes = wiki.titles(WAKE).map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined).map((f) => wakeHoldOf({ title: f["title"] ?? "", ...f }));
  const facts = wiki.titles(BENCH_FACT).map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined && (f["bench"] ?? "") !== "");
  facts.sort((x, y) => (x["bench"]! < y["bench"]! ? -1 : x["bench"]! > y["bench"]! ? 1 : 0));
  const proposals: Record<string, string>[] = [], wrote: string[] = [], removed: string[] = [];
  const standing = new Set<string>();
  for (const fact of facts) {
    const want = proposalOf(fact, wakes);
    standing.add(want["title"]!);
    proposals.push(want);
    const was = wiki.get(want["title"]!);
    if (was === undefined || Object.keys({ ...was, ...want }).some((k) => k !== "text" && was[k] !== want[k])) { wiki.put(want); wrote.push(want["title"]!); }
  }
  for (const title of wiki.titles(PROPOSAL)) if (!standing.has(title)) { wiki.remove(title); removed.push(title); }
  const asks = openAsksOf([...wiki.titles(WAKE), ...wiki.titles(CREST)].map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined));
  return { proposals, wrote, removed, asks };
}

// ── THE OPEN ASK: which records ask the forge, and what each asks ──

const tagsOf = (value = ""): string[] => [...String(value).matchAll(/\[\[([^\]]*)\]\]|(\S+)/g)].map((m) => (m[1] ?? m[2])!);

export interface LaunchAsk { cap: string | null; prompt: string | null; cwd: string | null; model: string | null; log: string | null; branch: string | null; doorsOnly?: true }
/** One head a crest asks to land: its bench branch and the sha it lands. */
export interface CrestHead { readonly branch: string; readonly sha: string }
/** What a crest msg asks the land hand: its heads in order, the target branch, the repo. */
export interface CrestAsk { readonly heads: readonly CrestHead[]; readonly target: string; readonly repo: string | null }
export type OpenAsk =
  | { readonly title: string; readonly asked: string; readonly kind: "land"; readonly ask: CrestAsk }
  | { readonly title: string; readonly asked: string; readonly kind: "launch"; readonly ask: LaunchAsk };

/**
 * The open ask a record carries, or null. IDEMPOTENT BY INTENT: a record asks while it breathes `ask`, and the forge acts once per
 * `asked` moment; an asker re-arms a refused or hummed record by landing `ask` at a new moment, never by a clock. A body whose
 * child already ended breathes `hum`, answered or not, so a lost answer put never re-spawns a body that ran. Pure.
 */
export function askOf(fields: Fields | null | undefined): OpenAsk | null {
  if (typeof fields?.["title"] !== "string" || fields["breath"] !== "ask") return null;
  const tags = tagsOf(fields["tags"]);
  const asked = fields["asked"] || "";
  const opt = (key: string): string | null => ((fields[key] ?? "") === "" ? null : fields[key]!);
  if (tags.includes(CREST_TAG)) {
    if (fields["subscribable"] !== "land") return null;
    return { title: fields["title"], asked, kind: "land", ask: { heads: crestHeadsOf(fields["caused-by"]), target: opt("target") ?? "develop", repo: opt("repo") } };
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

/** A Map-backed wiki: a hand lays its facts here and runs the pass in its own process until the kilo pointer wires the pass. */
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
