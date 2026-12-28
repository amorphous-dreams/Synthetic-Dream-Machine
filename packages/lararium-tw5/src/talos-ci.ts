/**
 * talos-ci: TALOS READS CI IN HIS OWN ROOM (lar:///ha.ka.ba/memory/rulings/a-sprite-lives-in-its-wiki). A small hand outside asks
 * GitHub and lays each finished full run and each finished push run of the trunk ONCE, as one tiddler of Talos's shrine
 * (`run-<id>-<attempt>`, tools/talos-ci.mjs); this pass hears it, reads what broke against the run before it, and rests what it says on
 * the run itself, Talos's own trail. Only a run that turns a green trunk red sends a word, one to each stream whose branch landed
 * between the two (lar:///ha.ka.ba/kina/talos-writes-to-everyone); a red already standing sends nothing, and a branch naming no
 * stream stays on the trail alone. A red that measured nothing (the network kept the tree away, a sibling's failure cancelled the
 * cell) turns nothing: the trunk stands as it stood, and its benches ride on to the next reading. A leaf
 * over any wiki that gets, puts, removes and lists titles, importing nothing, so the hands read the same names off it.
 *
 * ONE WRITER AFTER ANOTHER: the hand lays a run and never touches it again; the pass answers on it (`heard`, `new`, `text`). A word
 * to a stream (`word-<id>-<pet>-<bearing>`) asks the forge's tell hand (`subscribable=tell`), which carries it through the msg door and answers
 * `told`.
 *
 * THEIR YIN: as a later run gets heard, each older run of its trunk and event leaves with its words, once every word reads told and
 * nothing it first saw break still fails. The newest run stays, and the one it reads against.
 *
 * A run's fields: `run` `attempt` `event` `conclusion` `head` `url`, the seat (`forge` `repo` `target`), `before` (the title of the run
 * it reads against; absent on the first), `before-head`, `landed` (`<bench branch>@<trunk sha>` for each bench merged between the two
 * heads), and `jobs` (JSON, `RunJob` each: the jobs that failed or stopped short). The pass adds `stood` (`green` | `red`: the
 * trunk as this reading leaves it) and `since` (the benches landed since it last read green, held while nothing measured).
 */
type Fields = Readonly<Record<string, string>>;
export interface CiWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

const SHRINE = "lar:///ha.ka.ba/shrine/sprite/talos";
export const RUN = `${SHRINE}/run-`;
export const WORD = `${SHRINE}/word-`;
/** The one side run Talos holds open (talos-side.ts), overwritten in place; the hand reads the name off this leaf (tools/talos-side.mjs). */
export const SIDE = `${SHRINE}/side`;
/** Where a spirit's shrine and its streams stand (`SPIRIT_ROOT`, spelled here so this leaf imports nothing). */
const SPIRITS = "lar:///ha.ka.ba/shrine/spirit/";
/** What a word asks of the hand that carries it (vulcan-pass.ts `askOf`). */
export const TELL = "tell";

/** One job of a run that failed or stopped short: its failed steps, the tests its annotations name, and whether it named only a part (its time ran out, or its annotations hit their cap). */
export interface RunJob { readonly job: string; readonly conclusion: string; readonly steps?: readonly string[]; readonly tests?: readonly string[]; readonly cut?: boolean }

/** A gate step reads the cells beside it and fails because one of them failed: it names no cause of its own. */
export const GATE_STEP = /^(merge )?gate\b/i;
/** A step that reaches the network for the tree itself: the checkout, a fetch, a clone, a submodule. Read off the step's name. */
export const NETWORK_STEP = /checkout|fetch|clone|submodule/i;

/**
 * What failed in a run, each name with its cell, and the cells that measured or named only a part: their time ran out, their
 * annotations hit the cap, or the network kept the tree from them. A job names its tests, else its failed steps, else itself. Pure.
 */
export function failuresOf(jobs: readonly RunJob[]): { failed: Map<string, string>; blind: Set<string> } {
  const failed = new Map<string, string>(), blind = new Set<string>();
  for (const { job, conclusion, steps = [], tests = [], cut } of jobs) {
    const own = steps.filter((s) => !GATE_STEP.test(s));
    if (steps.length > 0 && own.length === 0) continue;
    const unmeasured = conclusion === "cancelled" || (own.length > 0 && own.every((s) => NETWORK_STEP.test(s)));
    if (cut || unmeasured) blind.add(job);
    if (tests.length > 0) for (const name of tests) failed.set(name, job);
    else if (!unmeasured) for (const name of own.length > 0 ? own.map((s) => `${job}: ${s}`) : [job]) failed.set(name, job);
  }
  return { failed, blind };
}

export interface NameDiff { state: "read" | "unread" | "no-baseline"; why: string; now: string[]; before: string[] | null; new: string[] | null; unsure: string[] | null; still: string[] | null; gone: string[] | null; partial: boolean }
/**
 * New, still failing and gone, from the failing names of this run (`now`) and of the previous whole run (`before`). Pure.
 * `null` or an empty `now` reads UNREAD: a red run that named nothing says so and never reads as "nothing new". `before` null reads
 * unread (no baseline: the names of this run stand alone); `before` = [] reads a previous whole run that failed no test.
 * `partial` (a cell's cap left names unnamed) rides through, so a name missing from the list never reads as gone for certain.
 * `blind` holds this run's names from a cell the previous run cut short: absent there they read `unsure`, and blame no landing.
 */
export function diffNames({ now, before, partial = false, blind = [] }: { now: readonly string[] | null; before: readonly string[] | null; partial?: boolean; blind?: readonly string[] }): NameDiff {
  const set = (x: readonly string[] | null): string[] | null => (Array.isArray(x) ? [...new Set<string>(x)].sort() : null);
  const n = set(now), b = set(before);
  const none = { new: null, still: null, gone: null, unsure: null, partial };
  if (n === null || n.length === 0) return { state: "unread", why: "its annotations name no test, so nothing can be said of new, still failing or gone", now: [], before: b, ...none };
  if (b === null) return { state: "no-baseline", why: "the previous whole run's failing test names went unread, so this run's names stand alone", now: n, before: null, ...none };
  const had = new Set(b), has = new Set(n), dim = new Set(blind);
  return { state: "read", why: partial ? "some names went unnamed (a cell's cap of ten, or its time limit), so a gone name may still fail" : "", now: n, before: b, new: n.filter((x) => !had.has(x) && !dim.has(x)), unsure: n.filter((x) => !had.has(x) && dim.has(x)), still: n.filter((x) => had.has(x)), gone: b.filter((x) => !has.has(x)), partial };
}

/** Failing names (`<file> > <test>`) folded by file, so one broken file reads as one thing: a lone name stays whole, many read as a count. Pure. */
export function byFile(names: readonly string[]): string {
  const files = new Map<string, string[]>();
  for (const name of names) { const [file, ...test] = name.split(" > "); files.set(file!, [...(files.get(file!) ?? []), test.join(" > ")]); }
  return [...files].map(([file, tests]) => (tests.length > 1 ? `${file} (${tests.length} tests)` : tests[0] ? `${file} (${tests[0].slice(0, 120)})` : file)).join("; ");
}

/** The streams whose benches a span landed (`bench/<pet>/<bearing>@<sha>` each), `<pet>/<bearing>` each once; a branch of another shape names none. Pure. */
export const streamsOf = (landed: string | undefined): string[] => [...new Set([...String(landed ?? "").matchAll(/(?:^|\s)bench\/([a-z0-9][a-z0-9-]*\/[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+)@/g)].map((m) => m[1]!))];

const jobsOf = (run: Fields | undefined): RunJob[] => { try { return JSON.parse(run?.["jobs"] || "[]") as RunJob[]; } catch { return []; } };
const order = (a: Fields, b: Fields): number => Number(a["run"]) - Number(b["run"]) || Number(a["attempt"]) - Number(b["attempt"]);
const lineOf = (run: Fields): string => ["forge", "repo", "target", "event"].map((k) => run[k] ?? "").join("\n");

/** Hear one run: the answer on the run itself, and a word for each stream that landed where the run turned a green trunk red. */
function hearRun(wiki: CiWiki, run: Fields): void {
  const title = run["title"]!, at = `${run["target"]}@${(run["head"] ?? "").slice(0, 10)}`;
  const jobs = jobsOf(run), { failed, blind } = failuresOf(jobs);
  if (run["conclusion"] === "success") { wiki.put({ ...run, heard: "yes", stood: "green", new: "{}", text: `CI reads ${at} green; run ${run["url"]}.` }); return; }
  const was = run["before"] ? wiki.get(run["before"]) : undefined;
  const read = was && failuresOf(jobsOf(was));
  // a red run that named nothing at all gives nothing to read against
  const then = read && (was["conclusion"] === "success" || read.failed.size + read.blind.size > 0) ? read : undefined;
  const d = diffNames({ now: [...failed.keys()], before: then ? [...then.failed.keys()] : null, blind: then ? [...failed].filter(([, cell]) => then.blind.has(cell)).map(([name]) => name) : [] });
  const fresh = d.new ?? [];
  const said = d.state === "unread" ? "no job named what failed" : d.state === "no-baseline" ? `failing: ${byFile(d.now)}; no earlier run names what stood red before it`
    : [fresh.length ? `newly failing: ${byFile(fresh)}` : "nothing newly failing", ...(d.still!.length ? [`${d.still!.length} failed before it`] : []), ...(d.unsure!.length ? [`${d.unsure!.length} unsure, since the run before read their cells only in part`] : [])].join("; ");
  // THE TURN: green before, and red now by something measured. A job whose time ran out measured its own end.
  const prior = was && (was["stood"] || (was["conclusion"] === "success" ? "green" : "red"));
  const measured = failed.size > 0 || blind.size === 0 || jobs.some((j) => j.cut);
  const landed = [was?.["since"], run["landed"]].filter(Boolean).join(" ");
  const turned = prior === "green" && measured;
  const streams = turned ? streamsOf(landed) : [];
  const span = turned ? ` Landed since the trunk last read green: ${landed || "no bench"}.`
    : was ? ` Landed since ${(was["head"] ?? "").slice(0, 10)}, the last head it read: ${run["landed"] || "no bench"}.` : "";
  const note = `CI reads ${at} red: ${said}; run ${run["url"]}.${span}`;
  for (const stream of streams) {
    const word = `${WORD}${run["run"]}-${stream.replace("/", "-")}`;
    if (!wiki.get(word)) wiki.put({ title: word, breath: "ask", asked: title.slice(RUN.length), "msg-from": SHRINE, "msg-to": `${SPIRITS}${stream}`, "caused-by": title, listenable: "ci-red", subscribable: TELL, place: "forge-node", note: `${note} Fix forward.` });
  }
  wiki.put({ ...run, heard: "yes", stood: measured || !prior ? "red" : prior, ...(!measured && prior === "green" && landed ? { since: landed } : {}), new: JSON.stringify(Object.fromEntries(fresh.map((name) => [name, failed.get(name)!]))), text: `${note}${streams.length ? ` Told: ${streams.join(", ")}.` : ""}` });
}

/** The older runs of the newest run's line leave with their words, once told and healed. */
function burnHealed(wiki: CiWiki, newest: Fields): void {
  const { failed, blind } = failuresOf(jobsOf(newest));
  for (const title of wiki.titles(RUN)) {
    const run = wiki.get(title);
    if (!run || run["heard"] !== "yes" || lineOf(run) !== lineOf(newest) || order(run, newest) >= 0 || title === newest["before"]) continue;
    const words = wiki.titles(`${WORD}${run["run"]}-`);
    if (words.some((w) => wiki.get(w)?.["breath"] !== "told")) continue;
    if (Object.entries(JSON.parse(run["new"] || "{}") as Record<string, string>).some(([name, cell]) => failed.has(name) || blind.has(cell))) continue;
    for (const t of [...words, title]) wiki.remove(t);
  }
}

/** Hear every run the hand laid and this pass has not answered, oldest first. A second hearing writes nothing. */
export function ciPass(wiki: CiWiki): void {
  const owed = wiki.titles(RUN).map((t) => wiki.get(t)).filter((f): f is Fields => f !== undefined && f["heard"] !== "yes").sort(order);
  for (const run of owed) { hearRun(wiki, run); burnHealed(wiki, run); }
}
