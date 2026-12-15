/**
 * `lares spirit otakiage scope=<crest:<sha> [since=<sha>] | lane:<slug> | family:<prefix>> [pool=<dir>] [day=<YYYY-MM-DD>] [dry=true]`
 * — O-TAKIAGE BURNS BY A NAMED SCOPE (ruled 2026-12-03, "o-takiage stands
 * apart"). hum marks; o-takiage burns: this rite takes the `ash-ready` entries hum marked inside the scope and nothing else.
 *
 *   SCOPE    the island leaf (`@lararium/tw5/otakiage-scope`) reads the scope: a crest resolves its lanes off the wave's landed
 *            verdicts, back along the was-chain to `since=`; a lane holds its traces and the entries its own hum marked; a family
 *            holds its prefix.
 *   HOLD     the house's own retain law (`[[…]] +[lares.retain[]]`) holds every entry a link, pin or hold still reaches; the
 *            answer names each with its reason. The rest burn.
 *   RECEIPT  memory-ash's burn (`burnWithAsh`): each burnable entry (with its slots) pins whole into the face's projection git as
 *            one ash commit tagged `ash/<slug>`, the restore drills against that revision, and only then each entry deletes
 *            under the base it reads at that moment (a neighbour's splice may have moved its link). The wiki keeps no ghost:
 *            an `ashed/<slug>` tag marks the burn complete with its count and bytes, and the restore reads the record back from the commit
 *            (`node tools/memory-ash.mjs restore slug=… title=…`).
 *   POOL     `pool=` (or LARES_ASH_POOL) names the projection git; none named, the face's own root holds it
 *            (`faces/<pet name>`, the git `lares surface commit` writes), read for `face=` or the face that answered.
 *   DAY      the causal day rides a recorded stamp, never the clock: `day=`, else the newest `modified`/`created` the entries
 *            carry (the wave hands the crest commit's own day).
 *   BYTES    the answer names the scope's bytes before (every ash-ready entry it held) and after (what still stands).
 *
 * The wave runs it once a crest's raise naps; a hand may run it too. No hand gate stands here: what burns, hum already marked,
 * and every burn keeps its restore.
 */
import { STAGE_ROOT, stageTitleOf } from "@lararium/mesh/stage-roots";
import { execFileSync } from "node:child_process";
import { repoRoot } from "@lararium/mesh/node";
import { createHash } from "node:crypto";
import { burnWithAsh, readAsh, recordHash, restoreCommand, type BurnWiki } from "@lararium/node";
import { LANDING_FILTER, crestLanes, inScope, landingOf, parseScope, scopeWord, type Landing, type OtakiageScope } from "@lararium/tw5/otakiage-scope";
import { ASH_READY } from "@lararium/tw5/stream-entries";
import { findingsOf, foldedIds, laneFold, liftsOf, workFindingsOf, type FoldWorld, type Lift } from "@lararium/tw5/memory-close-fold";
import { stringifyDate } from "@lararium/mesh/field-form";
import { SpiritRefusal, fieldsAndHashOf, tiddlersOf, titlesOf } from "@lararium/mesh/spirit-shrine";
import { RESIDUE_RECIPE, crestGaugeOf, isGaugeTitle, residueRecordFields, recordTitleOf, tallyTitleOf, type BurnFacts, type Gem } from "@lararium/tw5/residue-math";

/** One door call, as the spirit door carries it. */
export type OtakiageDoor = (verb: string, args: Record<string, unknown>) => Promise<Record<string, unknown>>;

/** The doors a dry run may call: reads alone. A door outside this set moves a record, so a dry run refuses it before it runs. */
export const DRY_READ_DOORS: ReadonlySet<string> = new Set(["wiki-filter", "tiddler-get"]);

/**
 * SOURCE OVER REPORT: a dry run proves it wrote nothing by the doors it called. The wrapper refuses a door outside the read set
 * before it runs, and names each door the run called, so the answer's proof reads from the calls and never from the word "dry".
 */
export function provingDryDoor(door: OtakiageDoor): { door: OtakiageDoor; called: string[] } {
  const called: string[] = [];
  return {
    called,
    door: async (verb, args) => {
      if (!DRY_READ_DOORS.has(verb)) throw new SpiritRefusal("otakiage-dry-wrote", `otakiage-dry-wrote: a dry run reached for the ${verb} door, which moves a record; a dry run lands nothing, so it stopped before the call. Nothing moved.`, 4);
      called.push(verb);
      return await door(verb, args);
    },
  };
}

export interface OtakiageAsk {
  readonly scope: string; readonly since: string | null; readonly pool: string | null; readonly day: string | null; readonly dry: boolean; readonly recipe: string;
  /** The face's projection root, where no pool rides named: the face's own projection git holds its ash. */
  readonly facePool?: () => Promise<string>;
  /** A `pet:<name>` scope burns exactly these titles (the per-pet rite's held-back survivors), each pinned whole in ash like any scope's entries. */
  readonly titles?: readonly string[];
  /** The final hum's lifts and touched entries for the burn's residue record; a bare rite lifts none and reads the touch log itself. */
  readonly residue?: { readonly gems: readonly Gem[]; readonly touched: readonly string[]; readonly onRecord?: (entry: ResidueRecord) => void };
}
/** The residue record a burn wrote in the herm. */
export type ResidueRecord = { readonly title: string; readonly fields: Record<string, string> };
export interface OtakiageAnswer {
  readonly scope: string; readonly lanes: string[]; readonly landings: string[]; readonly burnable: string[]; readonly burned: string[];
  readonly held: Array<{ title: string; why: string }>; readonly slug: string | null; readonly ash: string | null;
  readonly bytes: { before: number; after: number }; readonly dry: boolean; readonly restore: string | null;
  /** A dry run's proof: the doors it called (reads alone) and the writes it made (none). */
  readonly proof?: { readonly writes: 0; readonly doors: string[] }; readonly gauges?: string[];
}

type Fields = Record<string, string>;
const bytesOf = (f: Fields | undefined): number => (f === undefined ? 0 : Buffer.byteLength(JSON.stringify(f)));
const dayOf = (v: unknown): string => { const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(String(v ?? "")); return m ? `${m[1]}-${m[2]}-${m[3]}` : ""; };
const stringy = (f: Record<string, unknown>): Fields => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Array.isArray(v) ? v.join(" ") : String(v)]));

/** THE TESTS each ash names as the proof of its restore. */
const TESTS = ["packages/lares-cli/tests/spirit-otakiage-scope.test.ts", "packages/lararium-node/tests/memory-ash.test.ts"];

/**
 * THE WHOLE ANSWER: a `wiki-filter` door answers one page (32 entries) and names `next` where more stand; this door follows
 * the cursor to its end, so a scope reads every record its filter names, never the first page alone.
 */
export function pagedDoor(door: OtakiageDoor): OtakiageDoor {
  return async (verb, args) => {
    const first = await door(verb, args);
    if (verb !== "wiki-filter" || typeof first["next"] !== "string") return first;
    const titles: unknown[] = [...(Array.isArray(first["titles"]) ? first["titles"] : [])];
    const entries: unknown[] = [...(Array.isArray(first["entries"]) ? first["entries"] : [])];
    let page = first;
    for (let n = 0; typeof page["next"] === "string" && n < 1000; n++) {
      page = await door(verb, { ...args, after: page["next"] });
      if (Array.isArray(page["titles"])) titles.push(...page["titles"]);
      if (Array.isArray(page["entries"])) entries.push(...page["entries"]);
    }
    return { ...first, ...(Array.isArray(first["titles"]) ? { titles } : {}), ...(Array.isArray(first["entries"]) ? { entries } : {}), next: null };
  };
}

/**
 * THE BURNED TITLES: every record an ash in the pool pinned (the entries and their paperwork), read off the `ash/otakiage-*` tags.
 * A citation into one of them resolves (its bytes stand in git), so a RETAIN whose every reason names such a citation reads REVIEW.
 */
export function burnedTitles(pool: string): Set<string> {
  const burned = new Set<string>();
  let tags = "";
  try { tags = execFileSync("git", ["-C", pool, "tag", "-l", "ash/otakiage-*"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return burned; }
  for (const tag of tags.split("\n").map((t) => t.trim()).filter(Boolean)) {
    const read = readAsh(pool, tag.replace(/^ash\//, ""));
    if (!read.ok) continue;
    for (const r of [...read.manifest.records, ...(read.manifest.evidence ?? [])]) burned.add(r.title.split("#", 1)[0]!);
  }
  return burned;
}

/** A retain verdict (`RETAIN <reasons>` / `REVIEW …`) where each reason cites a record already burned reads resolved: REVIEW. */
export function resolveBurnedCitations(verdict: string, burned: ReadonlySet<string>): string {
  if (!verdict.startsWith("RETAIN ") || burned.size === 0) return verdict;
  const reasons = verdict.slice(7).split(" ; ");
  const resolved = reasons.every((r) => {
    const m = /^citation unresolved (\S+)/.exec(r);
    return m !== null && burned.has(m[1]!.replace(/@[0-9a-f]{16,64}$/, "").split("#", 1)[0]!);
  });
  return resolved ? "REVIEW citations resolve into ash" : verdict;
}

export async function otakiageScoped(realDoor: OtakiageDoor, ask: OtakiageAsk): Promise<OtakiageAnswer> {
  const proving = ask.dry ? provingDryDoor(realDoor) : null;
  const door: OtakiageDoor = pagedDoor(proving === null ? realDoor : proving.door);
  const scope = parseScope(ask.scope, ask.since);
  if ("refusal" in scope) throw new SpiritRefusal("otakiage-scope-malformed", scope.refusal, 2);
  const word = scopeWord(scope);
  const R = ask.recipe;

  // THE LANES: a crest reads the wave's landed verdicts; a lane names itself; a family holds none.
  let lanes: string[] = scope.kind === "lane" ? [scope.lane] : [];
  let landings: Landing[] = [];
  if (scope.kind === "crest") {
    const listed = tiddlersOf(await door("wiki-filter", { recipe: R, filter: LANDING_FILTER, fields: ["title", "note", "text"] }));
    const read = crestLanes(listed.map((r) => landingOf(r.title, r.fields)).filter((l): l is Landing => l !== null), scope.sha, scope.since);
    lanes = read.lanes; landings = read.landings;
    if (lanes.length === 0) {
      throw new SpiritRefusal("otakiage-scope-empty", `otakiage-scope-empty: no landed verdict names ${scope.sha.slice(0, 12)}${scope.since === null ? "" : ` before ${scope.since.slice(0, 12)}`}, so the crest resolves no lane and nothing burned; read the wave's landings: \`lares get filter='${LANDING_FILTER.replace("FLOOR GATE LANDED", `FLOOR GATE LANDED ${scope.sha.slice(0, 9)}`)}'\`, or name a lane: \`lares spirit otakiage scope=lane:<slug>\``, 4);
    }
  }

  // THE FACE'S POOL asks once: the burn and the burned-title read share one answer.
  let facePooled: Promise<string> | null = null;
  const facePool = ask.facePool === undefined ? undefined : () => (facePooled ??= ask.facePool!());
  let burned: ReadonlySet<string> = new Set();
  const burnedOf = async (): Promise<ReadonlySet<string>> => {
    let rest: string | null = [ask.pool, process.env["LARES_ASH_POOL"]].find((p): p is string => typeof p === "string" && p.trim() !== "") ?? null;
    if (rest === null && facePool !== undefined) { try { rest = await facePool(); } catch { rest = null; } }
    return rest !== null && rest.trim() !== "" ? burnedTitles(rest) : new Set();
  };

  // THE CANDIDATES: the ash-ready entries the scope holds, each read whole (its fields and its base).
  const named = new Set(scope.kind === "pet" ? ask.titles ?? [] : []);
  const holds = (title: string, fields: Readonly<Record<string, unknown>>): boolean => scope.kind === "pet" ? named.has(title) : inScope(scope, lanes, title, fields);
  const marked = scope.kind === "pet" ? [...named].map((title) => ({ title, fields: {} as Record<string, unknown> })) : tiddlersOf(await door("wiki-filter", { recipe: R, filter: `[tag[${ASH_READY}]]`, fields: ["title", "stream", "folded"] }));
  const titles = marked.filter((r) => holds(r.title, r.fields)).map((r) => r.title).sort();
  if (titles.length === 0) {
    const cure = scope.kind === "pet" ? `read the residue: \`lares spirit otakiage ${scope.pet}\`` : scope.kind === "family" ? `hum marks what folds: \`lares spirit hum <pet>\`; read the family: \`lares get filter='[prefix[${scope.prefix}]]'\`` : lanes.map((l) => `\`lares spirit hum ${l}\``).join(" · ") + (lanes.length > 0 ? " (a lane whose writers only beat through lares msg founds its record at hum)" : "");
    // THE TALLY: a refusal names what it read, so an empty scope never hides a record it failed to see.
    const tally = scope.kind === "family"
      ? `the prefix held ${titlesOf(await door("wiki-filter", { recipe: R, filter: `[prefix[${scope.prefix}]]` })).length} records and ${marked.filter((r) => r.title.startsWith(scope.prefix)).length} carried ${ASH_READY} (${marked.length} ${ASH_READY} records stand in the house)`
      : `${marked.length} ${ASH_READY} records stand in the house and none fell inside the scope`;
    throw new SpiritRefusal("otakiage-scope-empty", `otakiage-scope-empty: ${word} holds no ${ASH_READY} entry (${tally}; lanes: ${lanes.join(", ") || "none"}), so nothing burned; hum marks first: ${cure}`, 4);
  }
  const cache = new Map<string, { fields: Fields; hash: string | null } | null>();
  const refresh = async (title: string): Promise<void> => {
    const got = await door("tiddler-get", { recipe: R, title });
    cache.set(title, got["tiddler"] ? (() => { const { fields, hash } = fieldsAndHashOf(got); return { fields: stringy(fields), hash }; })() : null);
  };
  for (const title of titles) await refresh(title);
  const slotTitles = titlesOf(await door("wiki-filter", { recipe: R, filter: titles.map((t) => `[prefix[${t}#]]`).join(" ") }));
  for (const title of slotTitles) await refresh(title);
  // The scope's bytes: every record this run read (the entries and their slots), before and after.
  const standing = (): number => [...cache.values()].reduce((n, v) => n + bytesOf(v?.fields), 0);
  const before = standing();

  // THE HOLD: the house's retain law answers per title; RETAIN (or no verdict) holds, REVIEW lets the burn proceed.
  // A citation into a record already burned stands resolved: its ash rests in the pool's git, read only where a verdict cites an unresolved record.
  const verdict = new Map<string, string>();
  const entries = titlesOf(await door("wiki-filter", { recipe: R, filter: `${titles.map((t) => `[[${t}]]`).join(" ")} +[lares.retain[]]` }));
  if (entries.some((entry) => entry.includes("citation unresolved"))) burned = await burnedOf();
  for (const entry of entries) {
    const m = /^(RETAIN|REVIEW) (.+?) · (.*)$/.exec(entry);
    if (m) verdict.set(m[2]!, resolveBurnedCitations(`${m[1]} ${m[3]}`, burned));
  }
  const held: Array<{ title: string; why: string }> = [];
  const burnable: string[] = [];
  for (const title of titles) {
    const v = verdict.get(title);
    if (v === undefined) held.push({ title, why: "the retain law answered no verdict" });
    else if (v.startsWith("RETAIN ")) held.push({ title, why: v.slice(7) });
    else burnable.push(title);
  }
  await holdChainSplits(door, R, burnable, held, (title) => cache.get(title)?.fields);
  const answer = (over: Partial<OtakiageAnswer>): OtakiageAnswer => ({
    scope: word, lanes, landings: landings.map((l) => l.title), burnable, burned: [], held, slug: null, ash: null, bytes: { before, after: before }, dry: ask.dry, restore: null, ...(proving === null ? {} : { proof: { writes: 0 as const, doors: [...new Set(proving.called)].sort() } }), ...over,
  });
  if (ask.dry || burnable.length === 0) return answer({});

  // THE POOL: named (`pool=`, LARES_ASH_POOL), else the face's own projection root, the git `lares surface commit` writes.
  let pool = [ask.pool, process.env["LARES_ASH_POOL"]].find((p): p is string => typeof p === "string" && p.trim() !== "") ?? null;
  let unread = "no pool rides";
  if (pool === null && facePool !== undefined) {
    try { pool = await facePool(); } catch (e) { unread = `the face's pool reads none (${e instanceof Error ? e.message : String(e)})`; }
  }
  if (pool === null || pool.trim() === "") {
    throw new SpiritRefusal("otakiage-pool-unnamed", `otakiage-pool-unnamed: each burn pins its ash in the face's projection git first, and ${unread}; name it: \`lares spirit otakiage scope=${word} pool=<root>/faces/<face>\` (or set LARES_ASH_POOL). Nothing burned.`, 2);
  }
  const stamps = burnable.flatMap((t) => [dayOf(cache.get(t)?.fields["modified"]), dayOf(cache.get(t)?.fields["created"])]).filter(Boolean).sort();
  const day = dayOf(ask.day) || stamps.at(-1) || "";
  if (day === "") {
    throw new SpiritRefusal("otakiage-day-unread", `otakiage-day-unread: no entry carries a modified or created stamp, and the burn day rides a recorded stamp, never the clock; name it: \`lares spirit otakiage scope=${word} day=<YYYY-MM-DD>\`. Nothing burned.`, 2);
  }
  // THE RESUME: a partial burn's ash tag stands with no `ashed/` mark; while an entry of that ash still stands, the rite carries on under that slug
  // and burns the entries it left, so one ash holds the whole burn. An entry the retain law reaches now holds; the rest burn.
  const resumed = await partialAsh(pool, scope, holds, async (title) => { if (!cache.has(title)) await refresh(title); return cache.get(title) ?? null; });
  let hold: string[] = [];
  let burnTitles = burnable;
  if (resumed !== null) {
    const standing = resumed.roots.filter((t) => cache.get(t) != null);
    for (const title of titlesOf(await door("wiki-filter", { recipe: R, filter: standing.map((t) => `[prefix[${t}#]]`).join(" ") }))) await refresh(title);
    const again = new Map<string, string>();
    if (burned.size === 0) burned = await burnedOf();
    for (const entry of titlesOf(await door("wiki-filter", { recipe: R, filter: `${standing.map((t) => `[[${t}]]`).join(" ")} +[lares.retain[]]` }))) {
      const m = /^(RETAIN|REVIEW) (.+?) · (.*)$/.exec(entry);
      if (m) again.set(m[2]!, resolveBurnedCitations(`${m[1]} ${m[3]}`, burned));
    }
    held.length = 0; burnable.length = 0;
    for (const title of standing) {
      const v = again.get(title);
      if (v === undefined) held.push({ title, why: "the retain law answered no verdict" });
      else if (v.startsWith("RETAIN ")) held.push({ title, why: v.slice(7) });
      else burnable.push(title);
    }
    await holdChainSplits(door, R, burnable, held, (title) => cache.get(title)?.fields);
    hold = held.map((x) => x.title);
    burnTitles = resumed.roots;
  }
  const slug = resumed?.slug ?? `otakiage-${scope.kind}-${createHash("sha256").update(JSON.stringify([word, burnable.map((t) => [t, recordHash(cache.get(t)!.fields)])])).digest("hex").slice(0, 16)}`;

  // THE WIKI THE ASH READS AND WRITES: every read off the snapshot this run took (refreshed after each write), every write a door.
  const wiki: BurnWiki = {
    fields: (title) => cache.get(title)?.fields,
    slotsOf: (base) => [...cache.keys()].filter((t) => t.startsWith(`${base}#`) && cache.get(t) !== null),
    filter: async (expr) => titlesOf(await door("wiki-filter", { recipe: R, filter: expr })),
    put: async (title, fields) => {
      const { text, title: _t, ...rest } = stringy(fields as Record<string, unknown>);
      const put = await door("tiddler-put", { recipe: R, title, fields: rest, ...(text === undefined ? {} : { text }) });
      if (!["put", "noop"].includes(String(put["decision"] ?? ""))) throw new Error(`put refused: ${title} answered ${String(put["decision"] ?? "nothing")}`);
      await refresh(title);
    },
    reread: async (title) => { await refresh(title); return cache.get(title)?.fields; },
    remove: async (title) => {
      const base = cache.get(title)?.hash ?? undefined;
      const gone = await door("tiddler-delete", { recipe: R, title, ...(base === undefined ? {} : { base }) });
      if (String(gone["decision"] ?? "") !== "removed") throw new Error(`delete refused: ${title} answered ${String(gone["decision"] ?? "nothing")}`);
      await refresh(title);
    },
  };
  // THE TOUCHED ENTRIES, read ahead of the burn (the burn may take the touch log with them).
  const touched = ask.residue?.touched ?? (scope.kind === "lane" ? await touchedBy(door, R, scope.lane) : []);
  const crestTouched = new Map<string, string[]>(scope.kind === "crest" ? await Promise.all(lanes.map(async (l) => [l, await touchedBy(door, R, l)] as const)) : []);
  const stood = new Map([...cache.entries()].map(([t, v]) => [t, bytesOf(v?.fields)] as const));
  const burn = await burnWithAsh({
    pool, slug, titles: burnTitles, tests: [...TESTS, `scope:${word}`], day, wiki, resume: true, hold,
    // Each entry re-reads in scope and still ash-ready right before its delete: an entry hum un-marked or a move outside stays.
    authorize: (record) => {
      const f = cache.get(record.title)?.fields;
      const ready = scope.kind === "pet" || (f?.["tags"] ?? "").split(/\s+/).includes(ASH_READY) || record.title.includes("#");
      return ready && f !== undefined && (record.title.includes("#") || holds(record.title, f))
        ? { ok: true } : { ok: false, code: "otakiage-unmarked", detail: `${record.title} no longer reads ${ASH_READY} inside ${word}`, cure: `lares spirit otakiage scope=${word} dry=true` };
    },
  });
  // THE RESIDUE RECORD, whole or partial: what this pass removed reads off the entries that stood before it and stand no more.
  for (const title of stood.keys()) await refresh(title);
  const gone = [...stood.keys()].filter((t) => stood.get(t)! > 0 && cache.get(t) == null);
  const gauges: string[] = [];
  const facts: BurnFacts = {
    state: burn.ok ? "whole" : gone.length > 0 ? "partial" : "refused", burned: gone.filter((t) => !t.includes("#")).length,
    freed: gone.reduce((n, t) => n + stood.get(t)!, 0), held: held.length, slug,
  };
  // A crest names its lanes: each lane's share lands as one gauge entry keyed by the crest sha. Any other scope records its burn as before.
  if (scope.kind === "crest") { for (const lane of lanes) gauges.push(`${lane}: ${await crestGauge(door, R, { lane, sha: scope.sha, touched: crestTouched.get(lane) ?? [] })}`); }
  else {
    const entry = await burnRecord(door, R, { lane: scope.kind === "lane" ? scope.lane : scope.kind === "pet" ? scope.pet : scope.kind, touched, gems: ask.residue?.gems ?? [], burn: facts });
    if (entry !== null) ask.residue?.onRecord?.(entry);
  }
  if (!burn.ok) throw new SpiritRefusal(burn.code, `${burn.code}: ${burn.detail}; cure: ${burn.cure}`, 1);
  // THE BURN'S COMPLETION MARK RIDES GIT (lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers: git holds the ashes, no ash
  // ledger stands): an annotated `ashed/<slug>` tag on the pin names the count and the bytes. A burn cut short tags none, so its ash
  // still reads open to a resume.
  const gemCount = ask.residue?.gems.length ?? 0;
  const done = `${ASHED}${slug}`;
  try {
    execFileSync("git", ["-C", pool, "tag", "-f", "-a", done, "-m", `${day} · otakiage ${word} burned ${facts.burned} tiddler(s), ${facts.freed} bytes${gemCount > 0 ? `, ${gemCount} gem(s) lifted` : ""} · ash ${slug} at ${burn.sha.slice(0, 12)}`, burn.sha], { stdio: ["ignore", "ignore", "pipe"] });
  } catch (e) {
    throw new SpiritRefusal("otakiage-ash-unmarked", `otakiage-ash-unmarked: the burn pinned ash ${slug} at ${burn.sha} and removed its tiddlers, but the pool ${pool} took no ${done} tag (${e instanceof Error ? e.message.slice(0, 200) : String(e)}); the ash tag stands unmarked, so a re-run resumes it: \`lares spirit otakiage scope=${word}\`. Restore one entry: ${restoreCommand(slug, "<title>", pool)}`, 1);
  }
  return answer({ burned: [...burn.burned].filter((t) => !t.includes("#")), slug, ash: burn.sha, bytes: { before, after: standing() }, restore: restoreCommand(slug, "<title>", pool), gauges });
}

/** The git tag prefix that marks a burn complete (`ashed/<slug>` beside its `ash/<slug>` pin). */
export const ASHED = "ashed/";

/**
 * THE PARTIAL ASH a scope left (work/burn-resumes act 2): an ash tag of this scope's
 * kind, rooted in this pool, whose every entry the scope holds and which no `ashed/` tag marks complete while an entry stands live,
 * names a burn cut short. The first such slug (in sort order) resumes; none standing, a fresh burn pins its own.
 */
async function partialAsh(pool: string, scope: OtakiageScope, holds: (title: string, fields: Readonly<Record<string, unknown>>) => boolean,
  live: (title: string) => Promise<{ fields: Fields } | null>): Promise<{ slug: string; roots: string[] } | null> {
  // THE ASH IS THE GIT HISTORY: the pool's `ash/otakiage-<kind>-*` tags name every burn this scope began, and an `ashed/<slug>` tag
  // marks one complete. A tag with no mark stands cut short; a complete burn whose entry a restore brought back never reads as partial.
  let tags = "";
  let marked = "";
  try {
    tags = execFileSync("git", ["-C", pool, "tag", "-l", `ash/otakiage-${scope.kind}-*`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    marked = execFileSync("git", ["-C", pool, "tag", "-l", `${ASHED}otakiage-${scope.kind}-*`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch { return null; }
  const complete = new Set(marked.split("\n").map((t) => t.trim().slice(ASHED.length)).filter((slug) => slug !== ""));
  const slugs = tags.split("\n").map((t) => t.trim().replace(/^ash\//, "")).filter((slug) => slug !== "" && !complete.has(slug)).sort();
  for (const slug of slugs) {
    const read = readAsh(pool, slug);
    if (!read.ok) continue;
    const bases = read.manifest.records.filter((r) => !r.title.includes("#"));
    if (!bases.every((r) => holds(r.title, r.fields))) continue;
    const roots = bases.map((r) => r.title);
    for (const title of roots) if ((await live(title)) !== null) return { slug, roots };
  }
  return null;
}

/**
 * THE CHAIN RULE LIVES HERE: the delete door removes one record through
 * TW5 and moves no other, so o-takiage keeps each stream unsplit. A stream burns whole or from an end: a run of burning
 * entries that a live entry precedes (its `prev` stands and does not burn) AND a live entry follows (a successor the wiki's own
 * filter names, `[all[tiddlers]field:prev[<title>]field:stream[<stream>]]`) would split the chain, so the whole run holds,
 * named `chain-splits`. Holding a run can turn its neighbours into a middle, so the read repeats until nothing more holds. A
 * survivor keeps the `prev` it was written with: the ash's restore reconnects it, and a `prev` naming nothing forks nothing.
 * `burnable` and `held` move in place.
 */
async function holdChainSplits(door: OtakiageDoor, R: string, burnable: string[], held: Array<{ title: string; why: string }>, fieldsOf: (title: string) => Fields | undefined): Promise<void> {
  const entries = new Map<string, { stream: string; prev: string | null }>();
  for (const title of burnable) {
    const f = fieldsOf(title);
    const stream = (f?.["stream"] ?? "").trim();
    if (stream === "" || (f?.["note"] ?? "").trim() === "") continue;
    entries.set(title, { stream, prev: (f?.["prev"] ?? "").trim() || null });
  }
  if (entries.size === 0) return;
  const successors = new Map<string, string[]>();
  for (const [title, e] of entries) successors.set(title, titlesOf(await door("wiki-filter", { recipe: R, filter: `[all[tiddlers]field:prev[${title}]field:stream[${e.stream}]]` })));
  const standing = new Map<string, boolean>();
  const stands = async (title: string): Promise<boolean> => {
    if (!standing.has(title)) standing.set(title, titlesOf(await door("wiki-filter", { recipe: R, filter: `[[${title}]is[tiddler]]` })).includes(title));
    return standing.get(title)!;
  };
  const burning = new Set(burnable);
  for (let moved = true; moved;) {
    moved = false;
    for (const [title, e] of entries) {
      if (!burning.has(title)) continue;
      // The run's live entry before: walk back through burning entries to the first prev that does not burn.
      let before = e.prev;
      for (const seen = new Set<string>(); before !== null && burning.has(before) && !seen.has(before);) { seen.add(before); before = entries.get(before)?.prev ?? null; }
      if (before === null || burning.has(before) || !(await stands(before))) continue;
      // The run's live entry after: any successor, through burning entries, that does not burn.
      let after: string | null = null;
      for (const queue = [...(successors.get(title) ?? [])], seen = new Set<string>(); queue.length > 0 && after === null;) {
        const next = queue.shift()!;
        if (seen.has(next)) continue;
        seen.add(next);
        if (!burning.has(next)) after = next; else queue.push(...(successors.get(next) ?? []));
      }
      if (after === null) continue;
      burning.delete(title);
      held.push({ title, why: `chain-splits: ${before} stands before it and ${after} after it in ${e.stream}, so its burn would split the chain; a stream burns whole or from an end` });
      moved = true;
    }
  }
  burnable.splice(0, burnable.length, ...burnable.filter((title) => burning.has(title)));
}

const ROOT = STAGE_ROOT;
// ── the final hum ────────────────────────────────────────────────────

export interface FinalHumAsk {
  readonly lane: string; readonly world: FoldWorld; readonly recipe: string; readonly pool: string | null;
  readonly facePool: (() => Promise<string>) | undefined; readonly span: string;
}
export interface FinalHumAnswer {
  readonly lifts: Lift[]; readonly homes: string[];
  readonly otakiage: OtakiageAnswer | null; readonly refused: { readonly code: string; readonly message: string } | null;
  /** The residue ratio record this hum wrote in the herm (work/residue-gauge act 2), or null where the lane holds no tally. */
  readonly residue: { readonly title: string; readonly fields: Record<string, string> } | null;
}

/**
 * THE FINAL HUM LIFTS, THEN THE RITE BURNS (operator design, 2026-12-03: "gem lifting … should come as part of the final hum
 * that triggers o-takiage"). A lane's last hum, once its crest landed:
 *
 *   GATHER   the lane's records, as hum already read them.
 *   PROPOSE  the leaf (`liftsOf`) names each gem and its home: rulings, operator words and open findings to the lane's `finding/<lane>#/findings`,
 *            catmas to the catma store, lessons to the lane's lessons record; an id a home already holds lifts no line twice.
 *   LAND     each home takes its lines (a gem's continuation lines ride with it); no lift-list record lands, since the burn's
 *            `ashed/` tag names the gem count.
 *   MARK     each lifted entry takes `ash-ready`, folded into its home; every other trace of the lane, its work record among them,
 *            takes the mark too, for the git pin holds each whole.
 *   BURN     o-takiage takes the residue in the same scope (`lane:<lane>`), the lifted entries with it; a refusal rides the answer.
 *   GAUGE    the lane's residue: the herm's tally says the bytes the lane's summoned
 *            streams wrote; the touch log, read ahead of the burn, names the entries it wrote; after the burn, the bytes of those entries
 *            that still stand over the bytes written reads as the ratio, one herm entry per lane per crest, naming the gems lifted.
 *            A lane the operator's hand wrote alone holds no tally, so no entry lands.
 */
export async function finalHum(door: OtakiageDoor, ask: FinalHumAsk): Promise<FinalHumAnswer> {
  const R = ask.recipe;
  const read = async (title: string): Promise<Fields | null> => {
    const got = await door("tiddler-get", { recipe: R, title });
    return got["tiddler"] ? stringy(fieldsAndHashOf(got).fields) : null;
  };
  // THE TOUCHED ENTRIES, read ahead of the burn: the touch log names what the lane wrote, and the burn takes the log with them.
  const touched = await touchedBy(door, R, ask.lane);
  // THE LANE'S FINAL FOLD: the landing stands proved (git or the hum); every trace the lane left, its work
  // record and lane-head among them, takes the mark once its findings (the answered ones, the work record's old slot) stand in
  // `finding/<lane>`, a home the burn never reaches.
  const stampNow = stringifyDate(new Date());
  const fold = laneFold(ask.world, ask.lane, { day: `${stampNow.slice(0, 4)}-${stampNow.slice(4, 6)}-${stampNow.slice(6, 8)}`, settled: new Set(), final: true });
  const homeNow = (await read(findingsOf(ask.lane)))?.["text"] ?? "";
  const heldIds = foldedIds(homeNow);
  const carried = [...(fold.findings?.fields["text"] ?? "").split("\n"), ...((await read(workFindingsOf(ask.lane)))?.["text"] ?? "").split("\n")]
    .filter((l) => l.startsWith("* ")).filter((l, i, all) => { const id = /^\* ([0-9a-f]{8}) ·/.exec(l)?.[1]; return (id === undefined || !heldIds.has(id)) && all.indexOf(l) === i && !homeNow.includes(l); });
  if (carried.length > 0) {
    const put = await door("tiddler-put", { recipe: R, title: findingsOf(ask.lane), text: `${homeNow.trimEnd() || "!! Findings"}\n${carried.join("\n")}\n`, fields: { "memory-kind": "working" } });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) throw new SpiritRefusal("final-hum-lift-refused", `final-hum-lift-refused: ${findingsOf(ask.lane)} answered ${String(put["decision"] ?? "nothing")}, so the fold marks no entry and burns nothing; read it: \`lares get title=${findingsOf(ask.lane)}\`.`, 4);
  }
  const standing = new Map<string, string>();
  const homeText = (home: string): string => standing.get(home) ?? "";
  const lifts0 = liftsOf(ask.world, ask.lane);
  for (const home of new Set(lifts0.map((l) => l.home))) standing.set(home, (await read(home))?.["text"] ?? "");
  const lifts = liftsOf(ask.world, ask.lane, homeText);
  const putOk = async (title: string, args: Record<string, unknown>): Promise<void> => {
    const put = await door("tiddler-put", { recipe: R, title, ...args });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) throw new SpiritRefusal("final-hum-lift-refused", `final-hum-lift-refused: ${title} answered ${String(put["decision"] ?? "nothing")}, so the fold marks no entry and burns nothing; read it: \`lares get title=${title}\``, 4);
  };
  // LAND: each home takes its fresh lines under the words it already holds.
  const homes = [...new Set(lifts.map((l) => l.home))];
  for (const home of homes) {
    const was = homeText(home).trimEnd();
    const lines = lifts.filter((l) => l.home === home).map((l) => l.line);
    await putOk(home, { text: `${was === "" ? `!! Lifted · ${ask.lane}` : was}\n${lines.join("\n")}\n`, ...(was === "" ? { fields: { "memory-kind": "working" } } : {}) });
  }
  const stamp = stringifyDate(new Date());
  // MARK: each lifted entry folds into its home.
  for (const l of lifts) await putOk(l.title, { fields: { folded: l.home }, tagsAdd: [ASH_READY] });
  // EVERYTHING ELSE SHEDS: the gems stand in their homes, so the rest of the lane (its work record and slots included) takes the mark
  // and burns into the git pin, which holds each record whole.
  for (const title of fold.ashReady) if (!lifts.some((l) => l.title === title)) await putOk(title, { fields: { folded: findingsOf(ask.lane) }, tagsAdd: [ASH_READY] });
  // BURN: the residue, the lifted entries with it; the day reads off this hum's own stamp.
  let otakiage: OtakiageAnswer | null = null;
  let refused: { readonly code: string; readonly message: string } | null = null;
  // THE BURN RECORDS ITSELF (work/burn-resumes act 3), whole or partial; where no burn ran, the tally alone records the crest.
  let recorded: ResidueRecord | null = null;
  const gems = lifts.map((l) => ({ id: l.id, kind: l.kind, home: l.home, bytes: Buffer.byteLength(l.line) }));
  try {
    otakiage = await otakiageScoped(door, { scope: `lane:${ask.lane}`, since: null, pool: ask.pool, day: `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}`, dry: false, recipe: R, ...(ask.facePool === undefined ? {} : { facePool: ask.facePool }), residue: { gems, touched, onRecord: (entry) => { recorded = entry; } } });
  } catch (e) {
    if (!(e instanceof SpiritRefusal)) throw e;
    refused = { code: e.code, message: e.message };
  }
  const residue = recorded ?? await gaugeResidue(door, { lane: ask.lane, crest: stamp, touched, gems: lifts, read });
  return { lifts, homes, otakiage, refused, residue };
}

/** The entries a lane's touch log names (the burn may take the log with them, so it reads ahead), the gauge's own entries left out. */
async function touchedBy(door: OtakiageDoor, R: string, lane: string): Promise<string[]> {
  const touchLog = stageTitleOf(`touch/${lane}`);
  const got = await door("tiddler-get", { recipe: R, title: touchLog });
  const text = got["tiddler"] ? String(stringy(fieldsAndHashOf(got).fields)["text"] ?? "") : "";
  return [...text.matchAll(/\[\[(.+?)\]\]/g)].map((m) => m[1]!).filter((t) => t !== touchLog && !isGaugeTitle(t));
}

/**
 * THE CREST'S SHARE (work/residue-gauge, goalpost 1): after the burn, one lane's written and standing bytes land as one herm entry keyed
 * by the crest sha, the hum entries it counted marked `claimed-by`, and the open tally closed. A failed write never changes the burn's answer.
 */
async function crestGauge(door: OtakiageDoor, R: string, a: { lane: string; sha: string; touched: readonly string[] }): Promise<string> {
  try {
    const tally = await door("tiddler-get", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane) });
    const open = tally["tiddler"] ? Number(stringy(fieldsAndHashOf(tally).fields)["written-bytes"] ?? 0) || 0 : null;
    const hums = tiddlersOf(await door("wiki-filter", { recipe: RESIDUE_RECIPE, filter: `[prefix[${recordTitleOf(a.lane, "")}]]`, fields: ["title", "lane", "crest", "written-bytes", "standing-bytes", "claimed-by"] }));
    let standingNow = 0;
    for (const title of a.touched) {
      const got = await door("tiddler-get", { recipe: R, title });
      if (got["tiddler"]) standingNow += bytesOf(stringy(fieldsAndHashOf(got).fields));
    }
    const at = stringifyDate(new Date());
    const g = crestGaugeOf({ lane: a.lane, sha: a.sha, at, tally: open, standingNow, entries: hums.map((r) => ({ title: r.title, fields: stringy(r.fields) })) });
    const put = await door("tiddler-put", { recipe: RESIDUE_RECIPE, title: g.title, fields: g.fields });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) return `refused ${String(put["decision"] ?? "")}`;
    for (const title of g.claims) await door("tiddler-put", { recipe: RESIDUE_RECIPE, title, fields: { "claimed-by": a.sha } });
    if (open !== null) await door("tiddler-put", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane), fields: { "written-bytes": "0", writes: "0", "last-crest": a.sha } });
    return `landed ${g.title}`;
  } catch (e) { return `fault ${e instanceof Error ? e.message : String(e)}`; /* the gauge never changes the burn's answer */ }
}

/**
 * THE BURN'S RECORD (work/burn-resumes act 3): every burn, whole or partial, records itself in the herm: the entries it took, the bytes
 * it freed, its ash, and the lane's residue as the tally reads it (`unknown` for a lane with no tally). A tally the
 * entry read closes for the lane's next crest. A failed write never changes the burn's answer.
 */
async function burnRecord(door: OtakiageDoor, R: string, a: { lane: string; touched: readonly string[]; gems: readonly Gem[]; burn: BurnFacts }): Promise<ResidueRecord | null> {
  try {
    const stamp = stringifyDate(new Date());
    const tally = await door("tiddler-get", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane) });
    const written = tally["tiddler"] ? Number(stringy(fieldsAndHashOf(tally).fields)["written-bytes"] ?? 0) || 0 : null;
    let standing = 0;
    for (const title of a.touched) {
      const got = await door("tiddler-get", { recipe: R, title });
      if (got["tiddler"]) standing += bytesOf(stringy(fieldsAndHashOf(got).fields));
    }
    const fields = residueRecordFields({ lane: a.lane, crest: stamp, written, standing, gems: a.gems, burn: a.burn });
    const title = recordTitleOf(a.lane, stamp);
    const put = await door("tiddler-put", { recipe: RESIDUE_RECIPE, title, fields });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) return null;
    if (written !== null) await door("tiddler-put", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane), fields: { "written-bytes": "0", writes: "0", "last-crest": stamp } });
    return { title, fields };
  } catch { return null; }
}

/**
 * THE RESIDUE RECORD (work/residue-gauge act 2): bytes standing over bytes written, after Aftermath. Written reads off the herm's
 * tally; standing sums the touched entries that still read (a burned entry stands no more, so it counts none).
 * The entry lands in the herm's working layer; a lane with no tally (the operator's hand wrote alone) lands none, and a failed
 * write never changes the hum's answer.
 */
async function gaugeResidue(door: OtakiageDoor, a: { lane: string; crest: string; touched: readonly string[]; gems: readonly Lift[]; read: (title: string) => Promise<Fields | null> }): Promise<{ title: string; fields: Record<string, string> } | null> {
  try {
    const tally = await door("tiddler-get", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane) });
    if (!tally["tiddler"]) return null;
    const written = Number(stringy(fieldsAndHashOf(tally).fields)["written-bytes"] ?? 0) || 0;
    let standing = 0;
    for (const title of a.touched) standing += bytesOf((await a.read(title)) ?? undefined);
    const fields = residueRecordFields({ lane: a.lane, crest: a.crest, written, standing, gems: a.gems.map((l) => ({ id: l.id, kind: l.kind, home: l.home, bytes: Buffer.byteLength(l.line) })) });
    const title = recordTitleOf(a.lane, a.crest);
    const put = await door("tiddler-put", { recipe: RESIDUE_RECIPE, title, fields });
    if (!["put", "noop"].includes(String(put["decision"] ?? ""))) return null;
    // The crest's reading closes the tally: the lane's next crest counts its own writing from nothing.
    await door("tiddler-put", { recipe: RESIDUE_RECIPE, title: tallyTitleOf(a.lane), fields: { "written-bytes": "0", writes: "0", "last-crest": a.crest } });
    return { title, fields };
  } catch { return null; }
}

// ── the landed sweep ──────────────────────────────────────

const M = ROOT;
/** The families a lane's bookkeeping stands in; the sweep reads each for the lanes that left entries there. */
const SHED_FAMILIES = ["seat/", "touch/", "lane-head/", "forge/", "aftermath/", "aftermath-invitation/"] as const;
/** The families that name a lane at all: a bare `work/` design record (a rite's own words) never makes a candidate. */
const LANE_FAMILIES = ["seat/", "touch/", "lane-head/"] as const;
/** The fields the lane's fold reads off each trace: the log graph's edges, its note and writer, its marks, its text. */
export const LANE_FIELDS = ["title", "stream", "prev", "re", "to", "note", "writer", "tags", "status", "text", "memory-kind", "memory-class", "memory-protection", "seat", "lane", "about", "ancestry", "aftermath-status", "asks", "ask-day"] as const;

/** A lane the sweep wonders about, with the head sha its `lane-head` record names (a pointer only: git reads the commit). */
export interface LandedCandidate { readonly lane: string; readonly about: string | null }
/** The host's git read: which candidates sit inside develop, and how stale the develop ref reads. A dry run never fetches. */
export type LandedRead = (candidates: readonly LandedCandidate[], opts: { readonly fetch: boolean }) => Promise<{ readonly lanes: string[]; readonly staleness: string }>;

/**
 * THE GIT READ, run in the checkout (`repoRoot`, never the cwd); a real run fetches first, a dry run reads the local refs and
 * names how old `origin/develop` stands. A lane counts landed where its head is an ancestor of `origin/develop` yet sits off
 * develop's first-parent chain (the floor gate merges, never squashes, so a head came in by a merge; a branch at its base sits
 * on that chain and never counts), and no commit on that chain reverts the head or the merge that took it. The head reads from
 * every arm `origin/bench/<lane>/<bearing>`, else from the sha the lane-head record names (a pointer only: git judges the commit).
 */
export const landedReadIn = (root: string): LandedRead => async (candidates, opts) => {
  const git = (...a: string[]): string | null => { try { return execFileSync("git", ["-C", root, ...a], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 256 << 20 }).trim(); } catch { return null; } };
  if (opts.fetch) git("fetch", "-q", "origin");
  const at = git("log", "-1", "--format=%h %cI", "origin/develop");
  const staleness = `origin/develop reads ${at ?? "unresolved"}${opts.fetch ? " (fetched)" : " (not fetched: a dry run reads the local refs)"}`;
  const chain = new Set<string>();
  const mergedAs = new Map<string, string>();
  const mergeBase = new Map<string, string>();
  for (const line of (git("rev-list", "--first-parent", "--parents", "origin/develop") ?? "").split("\n")) {
    const [sha, , second] = line.split(" ");
    if (sha === undefined || sha === "") continue;
    chain.add(sha);
    if (second !== undefined) { mergedAs.set(second, sha); mergeBase.set(sha, line.split(" ")[1]!); }
  }
  const reverted = new Set([...(git("log", "--first-parent", "--format=%B", "--grep=This reverts commit", "origin/develop") ?? "").matchAll(/This reverts commit ([0-9a-f]{40})/g)].map((m) => m[1]!));
  const lanes: string[] = [];
  for (const c of candidates) {
    // THE LANE'S ARMS: every bench branch its Spirit pushed (`origin/bench/<lane>/<bearing>`), else the head its `about` names.
    const arms = (git("for-each-ref", "--format=%(objectname)", `refs/remotes/origin/bench/${c.lane}/`) ?? "").split("\n").filter((sha) => sha !== "");
    const about = c.about === null ? null : git("rev-parse", "--verify", "-q", `${c.about}^{commit}`);
    const tips = arms.length > 0 ? arms : about === null || about === "" ? [] : [about];
    if (tips.length === 0 || !tips.every((tip) => !chain.has(tip) && git("merge-base", "--is-ancestor", tip, "origin/develop") !== null)) continue;
    // A first-parent revert of a head, its merge, or ANY commit of an arm's own range (the merge's first parent..head) takes the lane back out.
    const range = new Set(tips.flatMap((tip) => { const merge = mergedAs.get(tip); return [tip, ...(merge === undefined ? [] : [merge, ...(git("rev-list", `${mergeBase.get(merge)!}..${tip}`) ?? "").split("\n")])]; }));
    if ([...range].some((sha) => reverted.has(sha))) continue;
    lanes.push(c.lane);
  }
  return { lanes, staleness };
};
export const defaultLandedRead: LandedRead = landedReadIn(repoRoot);

/** The shas the lane's arms stand at now (every `origin/bench/<lane>/<bearing>` and local `bench/<lane>/<bearing>`), read in the checkout. */
export const defaultHeads = async (lane: string): Promise<string[]> => {
  let out = "";
  try { out = execFileSync("git", ["-C", repoRoot, "for-each-ref", "--format=%(objectname)", `refs/remotes/origin/bench/${lane}/`, `refs/heads/bench/${lane}/`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { /* no such branch */ }
  return [...new Set(out.split("\n").map((sha) => sha.trim()).filter((sha) => sha !== ""))];
};

export interface ShedAsk { readonly recipe: string; readonly pool: string | null; readonly dry: boolean; readonly facePool?: () => Promise<string>; readonly landed: LandedRead }
export interface ShedAnswer {
  readonly scope: "landed"; readonly dry: boolean; /** How old the develop ref the proof read stands. */ readonly staleness: string;
  readonly lanes: Array<{ lane: string; marks: number; lifts: number; burned: number; refused: string | null }>;
  readonly skipped: Array<{ lane: string; why: string }>;
  readonly proof?: { readonly writes: 0; readonly doors: string[] };
}

/**
 * THE SWEEP: every lane git shows inside develop runs the final hum's law (lifts first, then the mark and burn of its
 * bookkeeping: heard cursor, touch, lane-head, invitation, request, talk and work record), each lane in its own `lane:<slug>` ash.
 * A dry run reads, folds in memory and writes nothing (the door proves it).
 */
export async function shedLanded(realDoor: OtakiageDoor, ask: ShedAsk): Promise<ShedAnswer> {
  const proving = ask.dry ? provingDryDoor(realDoor) : null;
  const door: OtakiageDoor = pagedDoor(proving === null ? realDoor : proving.door);
  const R = ask.recipe;
  const listed = tiddlersOf(await door("wiki-filter", { recipe: R, filter: LANE_FAMILIES.map((f) => `[prefix[${M}${f}]]`).join(" "), fields: ["title", "about"] }));
  const slugs = new Set<string>();
  const about = new Map<string, string>();
  for (const r of listed) {
    if (!LANE_FAMILIES.some((f) => r.title.startsWith(`${M}${f}`))) continue;
    const lane = /^[a-z0-9][a-z0-9.-]{0,79}(?=[/#]|$)/.exec(r.title.slice(M.length).replace(/^[a-z-]+\//, ""))?.[0];
    if (lane === undefined) continue;
    slugs.add(lane);
    const sha = /^spirit\/.+@([0-9a-f]{40,64})$/.exec(String(r.fields["about"] ?? ""))?.[1];
    if (r.title.startsWith(`${M}lane-head/`) && sha !== undefined) about.set(lane, sha);
  }
  const read = await ask.landed([...slugs].sort().map((lane) => ({ lane, about: about.get(lane) ?? null })), { fetch: !ask.dry });
  const landed = new Set(read.lanes);
  const lanes: ShedAnswer["lanes"] = [];
  const skipped: ShedAnswer["skipped"] = [];
  for (const lane of [...slugs].sort()) {
    if (!landed.has(lane)) continue;
    const found = tiddlersOf(await door("wiki-filter", { recipe: R, filter: [`[prefix[${M}stream/${lane}-]]`, ...SHED_FAMILIES.map((f) => `[prefix[${M}${f}${lane}]]`)].join(" "), fields: [...LANE_FIELDS, "modified", "created"] }));
    const held = new Map<string, Record<string, string>>(found.map((entry) => [entry.title, stringy(entry.fields)]));
    const world: FoldWorld = { get: (t) => held.get(t), titles: (prefix) => [...held.keys()].filter((t) => t.startsWith(prefix)).sort() };
    // The fold's day names its in-memory ask record and rides the newest stamp the lane's own entries carry, never the clock; a lane whose entries carry none reads "undated".
    const day = found.flatMap((entry) => [dayOf(stringy(entry.fields)["modified"]), dayOf(stringy(entry.fields)["created"])]).filter(Boolean).sort().at(-1) ?? "undated";
    const fold = laneFold(world, lane, { day, settled: new Set(), final: true });
    if (ask.dry) { lanes.push({ lane, marks: fold.ashReady.length, lifts: liftsOf(world, lane).length, burned: 0, refused: null }); continue; }
    const out = await finalHum(door, { lane, world, recipe: R, pool: ask.pool, span: "measure", facePool: ask.facePool });
    lanes.push({ lane, marks: fold.ashReady.length, lifts: out.lifts.length, burned: out.otakiage?.burned.length ?? 0, refused: out.refused?.message ?? null });
  }
  return { scope: "landed", dry: ask.dry, staleness: read.staleness, lanes, skipped, ...(proving === null ? {} : { proof: { writes: 0, doors: proving.called } }) };
}
