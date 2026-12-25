/**
 * projection-filter — THE OPERATOR'S TITLE PREFERENCE over what a granted mirror writes, as TiddlyWiki filters. Placement
 * decides what may reach plaintext disk (the bag a record rests in and that bag's mirror grant); this filter only narrows it.
 *
 * TiddlyWiki's syncer saves what `$:/config/SyncFilter` selects; the house's disk projector is a syncer to files, and its
 * rule takes the same shape: filter tiddlers in TiddlyWiki's own `$:/config/` namespace, shipped in the memetic-wikitext
 * plugin (so each wiki reads them as shadows an operator may override):
 *
 *   $:/config/lares/ProjectionFilter                  every mirror: TW5's own volatile namespaces (temp, state, status, story, history)
 *   $:/config/lares/ProjectionFilter/temp             a wiki's user temp layer: the system namespace and the house config
 *
 * The filter carries operator preferences for TW5's temp/state namespaces and the user temp class. It does not choose a
 * record's home and does not authorize disk ingress. A mirror class reads the base filter and its own, so each class's
 * preference stays in a short list beside the others.
 *
 * Where a TiddlyWiki engine stands (an island), the live tiddler text runs through `wiki.filterTiddlers`, and the house's
 * `[lar.path[]]` operator (`@lararium/tw5` `filters/lar-path`) maps a title to {@link resolvedTitlePath} there. Where none
 * stands (a CLI scan, a projector under test), {@link filterSelects} runs the SAME text over the operator subset these
 * filters use: `prefix`, `suffix`, `match`, `regexp` (each negatable with `!`) and `lar.path`. An operator outside that
 * subset reads the filter as unreadable, and the caller withholds.
 *
 * Imports nothing: the plugin's `lar.path` module inlines it.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */

/** The base filter's title, and each mirror class's own. */
export const PROJECTION_FILTER = "$:/config/lares/ProjectionFilter";
export type ProjectionClass = "temp";
export const projectionFilterTitle = (cls: ProjectionClass): string => `${PROJECTION_FILTER}/${cls}`;

/**
 * The shipped preferences. The plugin build writes each into its `$:/config/` tiddler from here
 * (`tiddlers/config-projection-filter*.tid`), so the shipped shadow and this default read one source.
 */
export const PROJECTION_FILTER_TEXT: Readonly<Record<"base" | ProjectionClass, string>> = {
  // TW5's own volatile namespaces, as its `$:/config/SyncFilter` and `$:/config/SaverFilter` keep them unsaved: the temp,
  // state and status prefixes, and the story and history lists (UI navigation state: a tab that opens a tiddler rewrites
  // `$:/StoryList`, so a projected one stands off against every edit the disk carries).
  base: [
    "[prefix[$:/temp/]]",
    "[prefix[$:/state/]]",
    "[prefix[$:/status/]]",
    "[prefix[$:/StoryList]]",
    "[prefix[$:/HistoryList]]",
  ].join("\n"),
  temp: "[prefix[lar:///ha.ka.ba/lararium/config/]]",
};

const SCHEME = /[A-Za-z][A-Za-z0-9+.-]*:/y;
const UPPER_SCHEME = /^[^:]*[A-Z]/;

/** Whether `title` already reads as its resolved path, answered without building a string: most titles do. */
function standsResolved(title: string): boolean {
  SCHEME.lastIndex = 0;
  let at = SCHEME.test(title) ? SCHEME.lastIndex : 0;
  if ((at > 0 && UPPER_SCHEME.test(title)) || title.includes("%")) return false;
  while (title[at] === "/") at++;
  while (at < title.length) {
    let end = title.indexOf("/", at);
    if (end < 0) end = title.length;
    else if (end === title.length - 1) return false;
    if (end === at || (title[at] === "." && (end === at + 1 || (end === at + 2 && title[at + 1] === ".")))) return false;
    at = end + 1;
  }
  return true;
}

/**
 * The path a title resolves to, read the way a reader resolves a URL: the scheme lower-cased, each percent escape decoded
 * (a malformed one keeps its bytes), and the `.` and `..` segments folded. A rule that reads a title by prefix reads it
 * here first (`[lar.path[]prefix[…]]`), so no spelling of a path slips past the prefix it resolves to.
 */
export function resolvedTitlePath(title: string): string {
  if (standsResolved(title)) return title;
  const scheme = /^[A-Za-z][A-Za-z0-9+.-]*:/.exec(title)?.[0] ?? "";
  let rest = title.slice(scheme.length);
  try { rest = decodeURIComponent(rest); } catch { /* a malformed escape keeps its bytes */ }
  const segments = rest.split("/");
  let leading = 0;
  while (leading < segments.length && segments[leading] === "") leading++;
  const out: string[] = Array(leading).fill("");
  for (const segment of segments.slice(leading)) {
    if (segment === "") continue;
    if (segment === ".") continue;
    if (segment === ".." && out.length > leading && out[out.length - 1] !== "") { out.pop(); continue; }
    out.push(segment);
  }
  return scheme.toLowerCase() + out.join("/");
}

/** A filter text this evaluator cannot read: the caller withholds rather than guess. */
export class ProjectionFilterUnreadable extends Error {
  override readonly name = "ProjectionFilterUnreadable";
}

interface Step { readonly negate: boolean; readonly op: string; readonly operand: string }

/** Parse a filter text into runs of steps: `[op[operand]op[operand]…]`, runs apart by whitespace. */
function parseRuns(text: string): Step[][] {
  const runs: Step[][] = [];
  let i = 0;
  const fail = (why: string): never => { throw new ProjectionFilterUnreadable(`${why} at ${i} in ${JSON.stringify(text)}`); };
  while (i < text.length) {
    if (/\s/.test(text[i]!)) { i++; continue; }
    if (text[i] !== "[") fail("a run opens with `[`");
    i++;
    const steps: Step[] = [];
    while (text[i] !== "]") {
      if (i >= text.length) fail("an unclosed run");
      const negate = text[i] === "!";
      if (negate) i++;
      const name = /^[a-z][a-z0-9.-]*/.exec(text.slice(i))?.[0];
      if (!name) fail("a step names no operator");
      i += name!.length;
      if (text[i] !== "[") fail("an operand opens with `[`");
      const close = text.indexOf("]", i + 1);
      if (close < 0) fail("an unclosed operand");
      steps.push({ negate, op: name!, operand: text.slice(i + 1, close) });
      i = close + 1;
    }
    i++;
    if (steps.length === 0) fail("an empty run");
    runs.push(steps);
  }
  return runs;
}

const compiled = new Map<string, Step[][]>();
const regexps = new Map<string, RegExp>();

/** Whether `title` passes one testing step, its `!` aside. */
function passes(title: string, s: Step): boolean {
  switch (s.op) {
    case "prefix": return title.startsWith(s.operand);
    case "suffix": return title.endsWith(s.operand);
    case "match": return title === s.operand;
    case "regexp": {
      let re = regexps.get(s.operand);
      if (!re) { re = new RegExp(s.operand); regexps.set(s.operand, re); }
      return re.test(title);
    }
    default: throw new ProjectionFilterUnreadable(`the operator \`${s.op}\` stands outside the projection subset`);
  }
}

/** One run over one title. Every step reads even after a miss, so an unreadable step still throws. */
function runSelects(run: readonly Step[], title: string): boolean {
  let at = title;
  let kept = true;
  for (const s of run) {
    if (s.op !== "lar.path") { if (passes(at, s) === s.negate) kept = false; continue; }
    if (s.negate || s.operand !== "") throw new ProjectionFilterUnreadable("`lar.path` takes no operand and no `!`");
    at = resolvedTitlePath(at);
  }
  return kept;
}

/** Whether any run of `text` selects `title`, run over a one-title source. */
export function filterSelects(text: string, title: string): boolean {
  let runs = compiled.get(text);
  if (!runs) { runs = parseRuns(text); compiled.set(text, runs); }
  for (const run of runs) if (runSelects(run, title)) return true;
  return false;
}

/** Reads a filter tiddler's text where an engine holds one; absent, the shipped default answers. */
export type ProjectionFilterText = (title: string) => string | undefined;

const NO_CLASSES: readonly ProjectionClass[] = [];

/**
 * THE ONE VERDICT: whether `title` stays off plaintext disk for a mirror (and a wave) of the classes named. The base filter
 * always reads; each class adds its own. A filter text the evaluator cannot read withholds.
 */
export function projectionWithheld(title: string, classes: readonly ProjectionClass[] = NO_CLASSES, read?: ProjectionFilterText): boolean {
  try {
    if (filterSelects(read?.(PROJECTION_FILTER) ?? PROJECTION_FILTER_TEXT.base, title)) return true;
    for (const c of classes) if (filterSelects(read?.(projectionFilterTitle(c)) ?? PROJECTION_FILTER_TEXT[c], title)) return true;
    return false;
  } catch (e) { if (e instanceof ProjectionFilterUnreadable) return true; throw e; }
}
