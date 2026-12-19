/**
 * talos-burn: THE FORGE EXHALES WHEN A CREST LANDS (lar:///ha.ka.ba/memory/rulings/every-yang-names-its-yin, amended: yin by
 * construction, at kairos). The landing's own answer fires the burn: when the land hand moves a crest record to `landed`, the
 * forge wiki's engine (wave-shore.ts `hearRuns`) burns what that crest's arms laid for the landed heads. No agent cleans; an
 * agent MAY tag a line `gem:` in its own stream, and the house lifts it.
 *
 * THE FAMILIES A CREST'S ARMS LAY, AND THE KAIROS THAT BURNS EACH (every match keys on the landed head's `<branch>@<sha>`, so a
 * newer push on the same branch keeps its own records):
 *   bench slot   the crest's seat's slot in the branch's stream child (`<stream>#/bench/<forge>/<repo>`, config-defaults.ts
 *                `benchTitleOf`) in the forge wiki, where the forge readies it and kilo's talos pass reads it. KAIROS: its head
 *                lands; the burn drops it while it still reads `ready` at the landed head (a kapae slot never crests, and a newer
 *                head keeps its own slot).
 *   heard mark   `$:/state/lares/talos/heard/<key>` in the forge's state, keyed on the slot's seat and branch. KAIROS: its rev lands.
 *                Its writer, the talos pass, spends it live whatever this burn's flag reads (talos-pass.ts `landedCrestOf`): the door
 *                refuses every `$:/` title, so no hand's sweep could take it.
 *   vulcan fact  `$:/state/lares/vulcan/fact/<key>` and its proposal `$:/state/lares/vulcan/bench-<key>`, for the bench whose
 *                `branch` and `head` name the landed head. KAIROS: the head lands (the reap hand lays the fact again from the
 *                host if the bench still stands; the reap kairos clears it after).
 *   summons      the arm's own stream `lar:///ha.ka.ba/shrine/spirit/<pet>/<stream>` keeps its words (`text`) and its name; its
 *                summons fields (`SUMMONS_FIELDS`: pid, bench, log, msg-*, …) burn once its body rests (`breath` hum). A body
 *                still breathing keeps them: the hum is its own kairos, and a later landing reads it again.
 *   gem lines    a stream line tagged `gem:` lifts (a pure fold, `gemsOf`) into `lar:///ha.ka.ba/memory/gems/<pet>`, one
 *                record per spirit, a line lifting once. The lift survives; nothing else of the stream's residue does.
 *   the crest    `lar:///ha.ka.ba/shrine/sprite/talos/crest-<key>` itself. KAIROS: its own landing, after its flight has read
 *                the answer.
 *   unlanded     a crest the hand answered `refused` or `held` (`UNLANDED_BREATHS`): its verdict closed its stream and its flight
 *                read it, yet nothing of it landed. KAIROS: a later landing of any head on a branch it carried. A branch that moves to
 *                the trunk breaks the set it judged, and a head still owed rides again in a newer crest.
 *   dry list     `$:/state/lares/talos/would-burn`, the one record the dry burn writes. KAIROS: the next landing rewrites it, and
 *                a live landing burns it.
 *
 * ONE WRITER PER CREST (talos.crest.reads-one-record): the pass writes a crest once, as it asks; the land hand alone answers on
 * it; the burn removes it whole and never puts a field on it. The burn's dry list once rode the crest itself and blanked every
 * older crest's list at each landing, so every engine the forge wiki composes (each one wakes this pass, wiki-engine.ts
 * `composeWikiEngine`) rewrote crest records from its own view while the land hand answered them through the door: concurrent
 * writers on one record, and the CRDT stood the losers as `Draft of '<crest>' by <actor>`.
 *
 * FIRST LIVE RUN DRY: until Talos's `#/kulana` carries a line `burn: live`, a landing burns nothing and writes what it would
 * burn on the dry list's own record (`DRY_LIST`). The ruling lar:///ha.ka.ba/memory/rulings/burn-live-when-fully-featured holds it dry: the
 * familiar writes the line, as the operator's act approved ahead, once the sprites stand fully featured and one dry list reads true.
 */

import { BENCH_READY, benchTitleOf, seatOfFields } from "@lararium/mesh/config-defaults";
import { CREST, TALOS_SHRINE, heardTitleOf } from "./talos-pass.js";
import { BENCH_FACT, PROPOSAL } from "./vulcan-pass.js";

type Fields = Readonly<Record<string, string>>;

/** The reads and writes the burn takes: the forge wiki's view (talos-pass.ts `talosWikiOf`). */
export interface BurnWiki {
  get(title: string): Fields | undefined;
  put(fields: Fields): void;
  remove(title: string): void;
  titles(prefix: string): string[];
}

/** Where Talos's kulana stands live in the forge wiki: the flag line reads here. */
export const KULANA = `${TALOS_SHRINE}#/kulana`;
/** The field that carries the dry list. */
export const WOULD_BURN = "would-burn";
/** The one record the dry burn writes: `crest` names the newest landing, `would-burn` its list. No crest record carries it. */
export const DRY_LIST = "$:/state/lares/talos/would-burn";
/** Every spirit's streams: `<root><pet>/<stream>`. */
export const SPIRIT_STREAMS = "lar:///ha.ka.ba/shrine/spirit/";
/** Where a stream's gem lines lift: `<root><pet>`. */
export const GEMS = "lar:///ha.ka.ba/memory/gems/";
/** The fields a summons lays on an arm's stream; they burn once the body rests, and the words stay. */
export const SUMMONS_FIELDS = [
  "asked", "bench", "branch", "cap", "caused-by", "cwd", "errand-note", "exit", "face", "listenable", "log",
  "msg-from", "msg-to", "offered-as", "offerer", "pid", "place", "subscribable",
] as const;

/** Whether a kulana text flips the burn live: a line `burn: live` (a bullet or bold marks may lead). Pure. */
export function burnLive(kulana: string | undefined): boolean {
  return /(?:^|\n)[ \t]*(?:[*#]+[ \t]*)?(?:'')?burn:(?:'')?[ \t]*live[ \t]*(?:\r?\n|$)/i.test(kulana ?? "");
}

/** One landed head: its bench branch and the sha the trunk took. */
export interface LandedHead { readonly branch: string; readonly sha: string }

/** The heads a crest carried, from its `caused-by`, whatever its breath. Pure. */
export function crestHeadsOf(crest: Fields | undefined): LandedHead[] {
  return String(crest?.["caused-by"] ?? "").split(/\s+/).flatMap((word) => {
    const m = /^(\S+)@([0-9a-f]{7,40})$/.exec(word);
    return m ? [{ branch: m[1]!, sha: m[2]! }] : [];
  });
}

/** The heads a landed crest carried, from its `caused-by`; a crest not landed carries none. Pure. */
export function landedHeadsOf(crest: Fields | undefined): LandedHead[] {
  return crest?.["breath"] === "landed" ? crestHeadsOf(crest) : [];
}

/** The answers that close a crest's stream with nothing landed; each such crest burns at a later landing on one of its branches. */
export const UNLANDED_BREATHS: readonly string[] = ["refused", "held"];

/** The refused or held crests (other than `except`) carrying a head on any of `branches`: what a landing on those branches burns. Pure over the wiki. */
export function unlandedCrestsOn(wiki: Pick<BurnWiki, "get" | "titles">, branches: ReadonlySet<string>, except: string): string[] {
  return wiki.titles(CREST).filter((title) => {
    if (title === except) return false;
    const f = wiki.get(title);
    return UNLANDED_BREATHS.includes(f?.["breath"] ?? "") && crestHeadsOf(f).some((h) => branches.has(h.branch));
  });
}

/** Two shas name one commit where the shorter (seven or more) leads the longer. Pure. */
export const sameSha = (a: string | undefined, b: string | undefined): boolean => {
  if (!a || !b || a.length < 7 || b.length < 7) return false;
  return a.length <= b.length ? b.startsWith(a) : a.startsWith(b);
};

/** The pet and stream a bench branch names (`bench/<pet>/<stream>`), or null. Pure. */
export function benchOf(branch: string): { pet: string; stream: string } | null {
  const m = /^bench\/([a-z0-9][a-z0-9-]*)\/([a-zA-Z0-9][a-zA-Z0-9._-]*)$/.exec(branch);
  return m ? { pet: m[1]!, stream: `${SPIRIT_STREAMS}${m[1]}/${m[2]}` } : null;
}

/** The words a stream's lines tag `gem:` (after an optional bullet), in order. The arm sets the tag; this fold reads it. Pure. */
export function gemsOf(text: string | undefined): string[] {
  return String(text ?? "").split(/\r?\n/).flatMap((line) => {
    const m = /^[ \t]*(?:[*#]+[ \t]*)?gem:[ \t]*(\S.*)$/i.exec(line);
    return m ? [m[1]!.trim()] : [];
  });
}

/** What one landing burns, strips and lifts. */
export interface BurnPlan {
  /** records that leave whole. */
  readonly remove: readonly string[];
  /** records that keep their words and lose the named fields. */
  readonly strip: readonly { readonly title: string; readonly fields: readonly string[] }[];
  /** gem lines each home takes (only lines it lacks). */
  readonly lift: readonly { readonly home: string; readonly lines: readonly string[] }[];
  /** streams whose body still breathes, so their summons fields wait for the hum. */
  readonly breathing: readonly string[];
}

/** The plan a landed crest names over the forge wiki as it stands. Reads only. Pure over the wiki. */
export function burnPlanOf(wiki: BurnWiki, crestTitle: string): BurnPlan {
  const crest = wiki.get(crestTitle);
  const heads = landedHeadsOf(crest);
  const remove: string[] = [], strip: { title: string; fields: string[] }[] = [];
  const lift: { home: string; lines: string[] }[] = [], breathing: string[] = [];
  if (heads.length === 0) return { remove, strip, lift, breathing };
  const facts = wiki.titles(BENCH_FACT).map((t) => [t, wiki.get(t)] as const);
  const at = seatOfFields(crest);
  for (const { branch, sha } of heads) {
    const named = benchOf(branch);
    if (!named) continue;
    const { pet, stream } = named;
    // the seat's bench slot and its heard mark, while each still names the landed head
    const run = benchTitleOf(at, branch), heard = heardTitleOf(at, branch);
    if (run === null || heard === null) continue;
    const fact = wiki.get(run);
    if (fact && fact["branch"] === branch && fact["state"] === BENCH_READY && sameSha(fact["head"], sha)) remove.push(run);
    const mark = wiki.get(heard);
    if (mark && mark["branch"] === branch && sameSha(mark["rev"], sha)) remove.push(heard);
    // Vulcan's bench fact and proposal for the bench whose head landed
    for (const [title, f] of facts) {
      if (f?.["branch"] !== branch || !sameSha(f["head"], sha)) continue;
      remove.push(title, `${PROPOSAL}${title.slice(BENCH_FACT.length)}`);
    }
    // the arm's stream: words stay, gem lines lift, summons fields burn once the body rests
    const words = wiki.get(stream);
    if (!words) continue;
    const home = `${GEMS}${pet}`;
    const held = new Set(String(wiki.get(home)?.["text"] ?? "").split(/\r?\n/));
    const leaf = stream.slice(SPIRIT_STREAMS.length + pet.length + 1);
    const lines = gemsOf(words["text"]).map((g) => `* ${leaf} · ${g}`).filter((l) => !held.has(l));
    const prior = lift.find((l) => l.home === home);
    if (lines.length) { if (prior) prior.lines.push(...lines.filter((l) => !prior.lines.includes(l))); else lift.push({ home, lines }); }
    const fields = SUMMONS_FIELDS.filter((k) => words[k] !== undefined);
    if (fields.length === 0) continue;
    if (words["breath"] !== "hum") { breathing.push(stream); continue; }
    if (!strip.some((s) => s.title === stream)) strip.push({ title: stream, fields });
  }
  // the refused and held crests this landing resolves: any carrying a head on a branch that just landed
  remove.push(...unlandedCrestsOn(wiki, new Set(heads.map((h) => h.branch)), crestTitle));
  remove.push(crestTitle);
  return { remove: [...new Set(remove)].filter((t) => wiki.get(t) !== undefined), strip, lift, breathing };
}

/** The dry list a plan reads as, one clause per act, ` · `-joined. Pure. */
export function wouldBurnOf(plan: BurnPlan): string {
  return [
    ...plan.remove.map((t) => `burn ${t}`),
    ...plan.strip.map((s) => `strip ${s.title} (${s.fields.join(" ")})`),
    ...plan.lift.map((l) => `lift ${l.lines.length} gem line${l.lines.length === 1 ? "" : "s"} to ${l.home}`),
    ...plan.breathing.map((s) => `keep ${s} summons (body breathes)`),
  ].join(" · ");
}

/**
 * THE LANDING EXHALES: the crest records in `titles` that read `landed` fire their burn. Dry (the default), the newest landing's
 * plan rewrites the dry list's own record and nothing else moves; live (`burn: live` in Talos's kulana), the plan lands and the
 * dry list burns with it. The burn puts no field on any crest, so its writes move no crest and fire no second pass.
 * CONVERGES: a dry list already naming the same crest and list writes nothing, and a burned crest reads gone. Answers the crests
 * it fired on.
 */
export function crestLands(wiki: BurnWiki, titles: readonly string[]): string[] {
  const moved = titles.filter((t) => t.startsWith(CREST));
  if (moved.length === 0) return [];
  const live = burnLive(wiki.get(KULANA)?.["text"]);
  const landed = moved.filter((t) => landedHeadsOf(wiki.get(t)).length > 0);
  if (landed.length === 0) return [];
  for (const title of landed) {
    const plan = burnPlanOf(wiki, title);
    if (!live) {
      const list = wouldBurnOf(plan);
      const was = wiki.get(DRY_LIST);
      if (was?.["crest"] !== title || was[WOULD_BURN] !== list) wiki.put({ title: DRY_LIST, crest: title, [WOULD_BURN]: list });
      continue;
    }
    for (const { home, lines } of plan.lift) {
      const was = wiki.get(home);
      const text = [String(was?.["text"] ?? "").replace(/\s+$/, ""), ...lines].filter((l) => l !== "").join("\n");
      wiki.put({ ...(was ?? { tags: "gem" }), title: home, text });
    }
    for (const { title: stream, fields } of plan.strip) {
      const was = wiki.get(stream);
      if (!was) continue;
      wiki.put(Object.fromEntries(Object.entries(was).filter(([k]) => !fields.includes(k))));
    }
    for (const t of plan.remove) wiki.remove(t);
    if (wiki.get(DRY_LIST)) wiki.remove(DRY_LIST);
  }
  return landed;
}
