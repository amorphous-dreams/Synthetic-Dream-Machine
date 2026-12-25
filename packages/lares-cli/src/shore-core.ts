/**
 * shore-core — the two lines every shore act rides: `wiki-act` carrying the `shore` verb into the active
 * wiki's island, and the `shore` verb itself into the daemon island, each answer read whole and the two read
 * as one shore (`askShore`). `lares shore` sends a person's answers through it; `lares ingest watch=true` sends what it
 * sensed on disk; `lares ingest apply=true` asks its settle word.
 */

import { wikiSlugOfBag } from "@lararium/mesh/surface-recipe-door";
import { summaryOutput, type SubmitResult } from "./verb-result.js";
import { runVerb } from "./verb-call.js";
import { OutcomeUnknown } from "./local-connector.js";
import { sendCustodyFrame, type CustodyDoorAnswer } from "./custody-door.js";

/** The verb the island answers at its disk shore (`@lararium/node` `shore-verb.ts`, `SHORE_VERB`). */
export const SHORE_VERB = "shore";

/** The island's answer to one shore act, read whole. */
export interface ShoreAnswer {
  readonly ok:      boolean;
  readonly output:  Record<string, unknown>;
  readonly refusal: string | null;
  readonly why:     string | null;
  readonly requestId?: string;
}

/** Read a `wiki-act` outcome as the island's shore answer. A verb that failed outright answers as a refusal. */
export function readShoreAnswer(result: SubmitResult): ShoreAnswer {
  if (result.status === "error") {
    return { ok: false, output: {}, refusal: "verb-error", why: result.errorMessage ?? "the daemon refused and named no reason", requestId: result.requestId };
  }
  const output = summaryOutput(result) ?? {};
  const ok = output["ok"] === true;
  return {
    ok, output,
    refusal: ok ? null : typeof output["refusal"] === "string" ? output["refusal"] : "shore-answer-unread",
    why: ok ? null : typeof output["why"] === "string" ? output["why"] : "the island answered in a shape this door cannot read",
    requestId: result.requestId,
  };
}

/** Every pending removal one island's shore listed, read across its pages. */
export interface ShoreListing {
  readonly ok:        true;
  readonly pending:   ReadonlyArray<Record<string, unknown>>;
  readonly requestId?: string;
}

/**
 * READ EVERY PAGE OF ONE ISLAND'S LIST. The island answers a page at a time and names the cursor of the page
 * behind (`next`); this hands each cursor back as `after` until none remains. A page that carries a count
 * where its entries belong refuses by name (`shore-list-unpaged`): a list that printed nothing over a full shore
 * would state a thing nobody measured. A cursor that fails to move forward refuses the same way. Each page
 * names the mark of the shore it read (`mark`, folding every entry that pends); a mark that moves between two
 * pages refuses as `shore-list-moved`, since the entries read would then name no one shore.
 */
export async function readShoreList(
  ask: (shoreArgs: Readonly<Record<string, unknown>>) => Promise<ShoreAnswer>,
  listArgs: Readonly<Record<string, unknown>>,
): Promise<ShoreListing | (ShoreAnswer & { readonly ok: false })> {
  const pending: Array<Record<string, unknown>> = [];
  let counts: string | null = null;
  let mark: string | null = null;
  let requestId: string | undefined;
  const refuse = (refusal: string, why: string): ShoreAnswer & { readonly ok: false } =>
    ({ ok: false, output: {}, refusal, why, ...(requestId !== undefined ? { requestId } : {}) });
  for (let after: string | null = null; ;) {
    const answer = await ask(after === null ? { ...listArgs, op: "list" } : { ...listArgs, op: "list", after });
    requestId = answer.requestId;
    if (!answer.ok) return answer as ShoreAnswer & { readonly ok: false };
    const o = answer.output;
    if (!Array.isArray(o["pending"])) {
      const count = (o["pending"] as { boundedArrayCount?: unknown } | null | undefined)?.boundedArrayCount;
      return refuse("shore-list-unpaged", typeof count === "number"
        ? `the shore's pending arrived as a count of ${count} and named none of them; this vessel answers an unpaged list`
        : "the shore's answer named no pending array");
    }
    // The mark folds every entry that pends; two pages under one mark read one shore.
    const told = String(o["pendingCount"]);
    const markNow = typeof o["mark"] === "string" ? o["mark"] : null;
    if (markNow === null) return refuse("shore-list-unpaged", "the shore's page named no mark of the shore it read; this vessel answers an unpaged list");
    if (mark !== null && markNow !== mark) return refuse("shore-list-moved", `the shore moved while the read walked its pages (${counts} pending, then ${told}); read it again`);
    mark = markNow;
    counts = told;
    pending.push(...(o["pending"] as Array<Record<string, unknown>>));
    const next = o["next"];
    if (typeof next !== "string" || next === "") break;
    if (after !== null && next <= after) return refuse("shore-list-unpaged", "the shore's cursor stood still between two pages");
    after = next;
  }
  // The pages owe every entry the count names.
  if (counts !== String(pending.length)) return refuse("shore-list-unpaged", `the shore counted ${counts} pending and its pages named ${pending.length}`);
  return { ok: true, pending, ...(requestId !== undefined ? { requestId } : {}) };
}

/**
 * A settle ask's page: at most this many carriers, so every entry an island answers rides whole under the outcome's
 * entry cap (`AUDIT_ARRAY_CAP`, `@lararium/tw5` `verb-vm.ts`); `tests/shore-two-islands.test.ts` welds the two.
 */
export const SETTLE_PAGE = 32;

/** One carrier as a settle word names it. */
export interface SettleCarrier { readonly uri: string; readonly records: string; readonly heads?: readonly string[] }

/** What the settle word said, as a gesture reports it. */
export interface SettleReading {
  /** True where the island answered that the projection the named records cause has run. */
  readonly settled: boolean;
  /** False where no island of the vessel mounts a disk shore: no projection follows these records at all. */
  readonly shore: boolean;
  /** False where no mirror of the island holds the bag: it projects nothing of these records. */
  readonly mirrored: boolean;
  readonly settledCount: number;
  readonly elsewhereCount: number;
  /** Carriers a later settle word took over: this word ended, claiming no projection for them. */
  readonly supersededCount: number;
  readonly refusal?: string;
  readonly why?: string;
}

/**
 * THE SETTLE WORD. A gesture that landed records names each carrier with the hash its records render, and with
 * the causal heads it landed where the island's store keeps history; the island answers once the projection
 * those records cause has run (`settle`, `shore-verb.ts`), so a scan that follows reads what the projection
 * left. The island holds no clock for it. A word that named heads ends by name (`far-side-closed`) when the
 * link that would carry them closes first, so the caller's own wait stands as one bound among others.
 */
export async function askSettle(
  ask: (shoreArgs: Readonly<Record<string, unknown>>) => Promise<ShoreAnswer>,
  bag: string, carriers: ReadonlyArray<SettleCarrier>,
): Promise<SettleReading> {
  const answer = await ask({ op: "settle", bag, carriers: carriers.map((c) => ({ uri: c.uri, records: c.records, ...(c.heads !== undefined && c.heads.length > 0 ? { heads: [...c.heads] } : {}) })) });
  const o = answer.output;
  const count = (name: string): number => (typeof o[name] === "number" ? (o[name] as number) : 0);
  if (!answer.ok) return { settled: false, shore: true, mirrored: true, settledCount: 0, elsewhereCount: 0, supersededCount: 0, refusal: answer.refusal ?? "verb-error", why: answer.why ?? "the island refused" };
  return { settled: true, shore: o["shore"] !== false, mirrored: o["mirrored"] !== false, settledCount: count("settledCount"), elsewhereCount: count("elsewhereCount"), supersededCount: count("supersededCount") };
}

type RunVerb = (name: string, args: Record<string, unknown>, did: string) => Promise<SubmitResult>;

/**
 * THE ISLANDS THAT MOUNT A DISK SHORE, as the vessel names them (`shore-islands`). Each standing wiki's island answers the
 * shore verb for the mirrors its recipe designates, reached through `wiki-act` by its name; the daemon island answers it for the mirrors it mounts (the
 * daemon wiki's working layer and crossroads), reached by the verb itself (`shore`, registered where the
 * node entry injects its door). Each answers for the pending removals its own projector holds.
 */
export type ShoreIsland = "daemon" | `wiki:${string}`;
export const isShoreIsland = (v: unknown): v is ShoreIsland => v === "daemon" || (typeof v === "string" && v.startsWith("wiki:") && v.length > 5);
const placeOf = (island: ShoreIsland): string => (island === "daemon" ? "daemon" : `${island.slice(5)} wiki's`);

/** Every island that mounts a disk shore, read off the vessel. A roster that names anything unreadable throws: no count rests on part of one. */
export const shoreIslands = async (did: string, run: RunVerb = runVerb): Promise<readonly ShoreIsland[]> => (await shoreRoster(did, run)).islands;

/** The same roster, with each lit hat's island by its handle index (`hats`). */
async function shoreRoster(did: string, run: RunVerb): Promise<{ readonly islands: readonly ShoreIsland[]; readonly hats: Readonly<Record<string, unknown>> }> {
  const result = await run("shore-islands", {}, did);
  const output = result.status === "error" ? null : summaryOutput(result), named = output?.["islands"], hats = output?.["hats"];
  if (!Array.isArray(named) || !named.includes("daemon") || !named.every(isShoreIsland)) {
    throw new Error(`shore-roster-unread: the vessel named no whole roster of its disk shores${result.status === "error" ? `: ${result.errorMessage ?? "it refused"}` : ""}`);
  }
  return { islands: named, hats: hats !== null && typeof hats === "object" ? hats as Record<string, unknown> : {} };
}

/** Send one shore act to ONE island and read its answer. Throws what `runVerb` throws. */
export async function askIsland(
  island: ShoreIsland, shoreArgs: Readonly<Record<string, unknown>>, did: string, run: RunVerb = runVerb,
): Promise<ShoreAnswer> {
  return readShoreAnswer(island === "daemon"
    ? await run(SHORE_VERB, { ...shoreArgs }, did)
    : await run("wiki-act", { wiki: island.slice(5), verb: SHORE_VERB, args: { ...shoreArgs } }, did));
}

/** An island that mounts no projection holds nothing at its shore: its refusal reads as an empty shore. */
const holdsNoShore = (a: ShoreAnswer): boolean => !a.ok && a.refusal === "no-disk-shore";

/** An island's refusal, its name kept and the island named in its reason. */
const refusedAt = (island: ShoreIsland, a: ShoreAnswer): ShoreAnswer =>
  ({ ...a, why: `the ${placeOf(island)} island: ${a.why ?? "refused"}` });

/**
 * Send one shore act to every island that mounts a disk shore, and answer as one shore. Throws what
 * `runVerb` throws.
 *
 *   list     reads every page of each island (`readShoreList`) and answers both lists as one page, each
 *            entry naming its island; an island that mounts no projection lists nothing
 *   sense    each island looks; the counts add
 *   settle   asked in pages of at most SETTLE_PAGE carriers, so each island's entries ride whole; each island
 *            answers for the mirrors it holds, and the word stands where every island gave it. Each carrier
 *            reads ONCE across islands: settled where any island that mirrors the bag projected it, superseded
 *            where a later word took it and none projected it, elsewhere otherwise. `mirrored` reads true where
 *            any island mirrors the bag, and `shore` false where no island mounts a disk shore at all. Pages
 *            ride one at a time and each island's ask holds until that island answers; an ask whose socket
 *            went names that island unsettled (`settle-unanswered`, with its request id), and no page re-asks
 *            on a pause. An island whose composition mounts no layer for the bag (`bag-unmounted`) refuses the
 *            settle only where no other island read the carrier; the bag's own wiki, asleep or not, gets asked last. The settle ends where every page stands answered or an island refuses or goes silent
 *   answers  (`restore`, `remove`) go to the island whose list holds the pending removals the answer names
 *            (by carrier, by bag, or all).
 *            Where several islands hold it, or a set splits across them, the answer refuses by name
 *            (`shore-answer-incomplete`) and names how to split it: two bags never fold into one answer.
 *            Where none holds it, the daemon island answers and names what stands there.
 *
 * Any other refusal keeps its name and says which island gave it. The CLI reaches a node vessel over its
 * sock alone, and the node entry injects the daemon island's shore door at every boot
 * (`node-daemon-island.ts`), so the second line stands wherever the first does; a line that fails refuses
 * by name rather than reading as an empty shore.
 */
export async function askShore(shoreArgs: Readonly<Record<string, unknown>>, did: string, run: RunVerb = runVerb, at?: ShoreIsland): Promise<ShoreAnswer> {
  const ask = (island: ShoreIsland) => (a: Readonly<Record<string, unknown>>) => askIsland(island, a, did, run);
  const op = typeof shoreArgs["op"] === "string" ? shoreArgs["op"] : "list";
  const { islands: roster, hats } = at !== undefined ? { islands: [at], hats: {} as Readonly<Record<string, unknown>> } : await shoreRoster(did, run);
  // A FACE NAMES ONE SHORE: a lit hat's daemon wiki stands in its own island, and the worn face's in the daemon's.
  const face = shoreArgs["face"], hat = roster.find((island) => island === hats[String(face)]);
  if (face !== undefined && hat !== undefined) {
    const { face: _face, ...rest } = shoreArgs;
    const answer = await askShore(rest, did, run, hat);
    return { ...answer, output: { ...answer.output, face } };
  }
  const reach: readonly ShoreIsland[] = face !== undefined ? ["daemon"] : roster;

  if (op === "list") {
    const pending: Array<Record<string, unknown>> = [];
    const marks: string[] = [];
    let requestId: string | undefined;
    for (const island of reach) {
      const listed = await readShoreList(ask(island), { ...shoreArgs, op: "list" });
      if (!listed.ok) { if (holdsNoShore(listed)) { marks.push(`${island}:none`); continue; } return refusedAt(island, listed); }
      requestId ??= listed.requestId;
      pending.push(...listed.pending.map((r) => ({ ...r, island })));
      marks.push(`${island}:${listed.pending.length}`);
    }
    return {
      ok: true, refusal: null, why: null, ...(requestId !== undefined ? { requestId } : {}),
      output: { ok: true, op: "list", pending, pendingCount: pending.length, mark: marks.join(" "), next: null },
    };
  }

  if (op === "sense") {
    const answers: Array<{ island: ShoreIsland; answer: ShoreAnswer }> = [];
    for (const island of reach) answers.push({ island, answer: await ask(island)(shoreArgs) });
    const refused = answers.find((a) => !a.answer.ok && !holdsNoShore(a.answer));
    if (refused) return refusedAt(refused.island, refused.answer);
    const held = answers.filter((a) => a.answer.ok).map((a) => a.answer.output);
    const sum = (name: string): number => held.reduce((n, o) => n + (typeof o[name] === "number" ? (o[name] as number) : 0), 0);
    const output: Record<string, unknown> = { ok: true, op, pendingCount: sum("pendingCount") };
    const requestId = answers.find((a) => a.answer.requestId !== undefined)?.answer.requestId;
    return { ok: true, output, refusal: null, why: null, ...(requestId !== undefined ? { requestId } : {}) };
  }

  if (op === "settle") {
    const carriers = Array.isArray(shoreArgs["carriers"]) ? (shoreArgs["carriers"] as unknown[]) : [];
    const pages: unknown[][] = [];
    for (let at = 0; at < carriers.length; at += SETTLE_PAGE) pages.push(carriers.slice(at, at + SETTLE_PAGE));
    if (pages.length === 0) pages.push([]);
    const kinds = ["settled", "elsewhere", "superseded"] as const;
    const reading = new Map<string, Set<(typeof kinds)[number]>>();
    let shore = false; let mirrored = false; let requestId: string | undefined;
    // AN ISLAND WHOSE COMPOSITION MOUNTS NO LAYER FOR THE BAG reads none of the page's carriers (`bag-unmounted`: the herm holds
    // house canon's mirror and reads it through the floor). Another island may read them, so the refusal waits on the whole page,
    // and the bag's OWN wiki gets asked last: it stacks the bag as its canon, and the ask wakes it where it sleeps.
    const ownSlug = wikiSlugOfBag(String(shoreArgs["bag"] ?? ""));
    const own: ShoreIsland | null = !ownSlug ? null : `wiki:${ownSlug}`;
    let unmounted: ShoreAnswer | null = null;
    // SETTLE BY EVIDENCE. The unit of work: one page at one island, asked once and held until the island answers it
    // (the island answers once the projection those records cause has run). Pages ride in order. An ask whose socket
    // went names that island unsettled by its request id and ends the settle there: no re-ask, no pause. The caller,
    // a person or a spirit, may interrupt the held ask.
    for (const page of pages) {
      const unread = (): boolean => (page as Array<{ uri?: unknown }>).some((c) => !reading.has(String(c?.uri)));
      for (const island of own === null || reach.includes(own) ? reach : [...reach, own]) {
        if (!reach.includes(island) && (unmounted === null || !unread())) continue;
        let answer: ShoreAnswer;
        try {
          answer = await ask(island)({ ...shoreArgs, carriers: page });
        } catch (err) {
          if (!(err instanceof OutcomeUnknown)) throw err;
          return {
            ok: false, output: {}, refusal: "settle-unanswered", requestId: err.requestId,
            why: `the ${placeOf(island)} island's settle stands unsettled: its socket went before it answered (request ${err.requestId}); read it back with \`lares vessel request ${err.requestId}\` and settle again`,
          };
        }
        if (!answer.ok) {
          if (holdsNoShore(answer)) continue;
          if (answer.refusal !== "bag-unmounted") return refusedAt(island, answer);
          unmounted ??= refusedAt(island, answer);
          continue;
        }
        shore = true;
        requestId ??= answer.requestId;
        const o = answer.output;
        if (o["mirrored"] !== true) continue;
        mirrored = true;
        // AN ISLAND THAT MIRRORS THE BAG READS EVERY CARRIER OF THE PAGE EXACTLY ONCE: entries that miss one, name
        // one twice, or name one the page never asked refuse by name, never count.
        const asked = (page as Array<{ uri?: unknown }>).map((c) => String(c?.uri)).sort();
        const named = kinds.flatMap((kind) => (Array.isArray(o[kind]) ? (o[kind] as unknown[]).map(String) : [])).sort();
        if (asked.length !== named.length || asked.some((uri, i) => uri !== named[i])) {
          return { ok: false, output: {}, refusal: "shore-answer-incomplete", why: `the ${placeOf(island)} island's settle answer reads ${named.length} entry(s) for the ${asked.length} carrier(s) it was asked` };
        }
        for (const kind of kinds) {
          const entries = o[kind];
          const count = o[`${kind}Count`];
          if (!Array.isArray(entries) || (typeof count === "number" && count !== entries.length)) {
            return { ok: false, output: {}, refusal: "shore-answer-incomplete", why: `the ${placeOf(island)} island's settle answer carries no whole ${kind} records` };
          }
          for (const uri of entries as string[]) {
            let held = reading.get(uri);
            if (!held) { held = new Set(); reading.set(uri, held); }
            held.add(kind);
          }
        }
      }
      // A carrier no island read stands unsettled, and the island that could not see its layer says so by name.
      if (unmounted !== null && unread()) return unmounted;
    }
    // ONE READING PER CARRIER, whichever islands mirror its bag.
    let settledCount = 0, elsewhereCount = 0, supersededCount = 0;
    for (const held of reading.values()) {
      if (held.has("settled")) settledCount += 1;
      else if (held.has("superseded")) supersededCount += 1;
      else elsewhereCount += 1;
    }
    const output: Record<string, unknown> = {
      ok: true, op, ...(typeof shoreArgs["bag"] === "string" ? { bag: shoreArgs["bag"] } : {}), shore, mirrored, settledCount, elsewhereCount, supersededCount,
    };
    return { ok: true, output, refusal: null, why: null, ...(requestId !== undefined ? { requestId } : {}) };
  }

  // AN ANSWER GOES TO THE ISLAND THAT HOLDS ITS STATE, read from what each island lists right now: a set of carriers may
  // stand pending at any. Where the state stands at several islands, or a set splits across them, the answer refuses by
  // name and changes nothing.
  const uris = Array.isArray(shoreArgs["uris"]) ? (shoreArgs["uris"] as unknown[]).filter((u): u is string => typeof u === "string") : [];
  const bag = typeof shoreArgs["bag"] === "string" ? shoreArgs["bag"] : null;
  const holders: ShoreIsland[] = [];
  for (const island of reach) {
    // THE LISTING READS THE SHORE THE ANSWER NAMES: a face's answer lists that face's own projector, never the worn face's.
    const listed = await readShoreList(ask(island), { op: "list", ...(uris.length > 0 ? { uris } : {}), ...(bag !== null ? { bag } : {}), ...(shoreArgs["face"] !== undefined ? { face: shoreArgs["face"] } : {}) });
    if (!listed.ok) { if (holdsNoShore(listed)) continue; return refusedAt(island, listed); }
    if (listed.pending.length > 0) holders.push(island);
  }
  if (holders.length > 1) {
    return { ok: false, output: {}, refusal: "shore-answer-incomplete", why: "what the answer names stands pending at more than one island; name one bag with `bag`, or answer each island's carriers apart" };
  }
  // No island lists the state: the daemon's answers, and names what stands there.
  const island = holders[0] ?? reach[0]!;
  const answer = await ask(island)(shoreArgs);
  return answer.ok ? answer : refusedAt(island, answer);
}

/** How long one island's census page may take: the island's own drain wait (five seconds) and the page beside it. */

/** What one census read of every disk shore names: each carrier not settled, and each island that could not answer. */
export interface ShoreCensus {
  readonly carriers: ReadonlyArray<{ readonly state: string; readonly uri: string; readonly bagId: string | null; readonly island: ShoreIsland }>;
  /** Each file a mirror's checkout never tracked, by path: an owed commit (absent: none). */
  readonly untracked?: ReadonlyArray<{ readonly path: string; readonly bagId: string | null; readonly island: ShoreIsland }>;
  readonly unanswered: ReadonlyArray<{ readonly part: string; readonly why: string }>;
}

/**
 * THE SHORE'S CENSUS: ask every island that mounts a disk shore which carriers its projector has not settled, reading
 * each island's pages to the end. An island that mounts no projection holds none; an island that refuses, throws, or
 * answers in a shape this door cannot read lands in `unanswered`, by name, and never reads as an empty shore.
 */
export async function askShoreCensus(did: string, run: RunVerb = runVerb): Promise<ShoreCensus> {
  const carriers: Array<ShoreCensus["carriers"][number]> = [];
  const untracked: Array<NonNullable<ShoreCensus["untracked"]>[number]> = [];
  const unanswered: Array<ShoreCensus["unanswered"][number]> = [];
  for (const island of await shoreIslands(did, run)) {
    const part = `the ${placeOf(island)} island's disk projector`;
    const entries: Array<ShoreCensus["carriers"][number]> = [];
    let failed: string | null = null;
    for (let after: string | null = null, pages = 0; ; pages++) {
      const shoreArgs: Record<string, unknown> = after === null ? { op: "census" } : { op: "census", after };
      let answer: ShoreAnswer;
      try {
        answer = await askIsland(island, shoreArgs, did, run);
      } catch (e) { failed = e instanceof Error ? e.message : String(e); break; }
      if (!answer.ok) { if (!holdsNoShore(answer)) failed = `${answer.refusal ?? "refused"}: ${answer.why ?? "named no reason"}`; break; }
      const o = answer.output;
      if (!Array.isArray(o["carriers"])) { failed = "the census answered no carrier array (a vessel older than this door, or a page past the outcome's entry cap)"; break; }
      for (const c of o["carriers"] as Array<Record<string, unknown>>) {
        entries.push({ state: String(c["state"]), uri: String(c["uri"]), bagId: typeof c["bagId"] === "string" ? c["bagId"] : null, island });
      }
      // THE OWED COMMITS ride the first page: each file a mirror's checkout never tracked, and each checkout git could not read.
      if (pages === 0) {
        for (const u of Array.isArray(o["untracked"]) ? o["untracked"] as Array<Record<string, unknown>> : []) {
          if (typeof u["path"] === "string" && !untracked.some((t) => t.path === u["path"])) untracked.push({ path: u["path"], bagId: typeof u["bagId"] === "string" ? u["bagId"] : null, island });
        }
        for (const u of Array.isArray(o["untrackedUnread"]) ? o["untrackedUnread"] as Array<Record<string, unknown>> : []) {
          const part = `the checkout under ${String(u["root"])}`;
          if (!unanswered.some((x) => x.part === part)) unanswered.push({ part, why: String(u["why"]) });
        }
      }
      const next = o["next"];
      if (typeof next !== "string" || next === "") {
        if (typeof o["carrierCount"] === "number" && o["carrierCount"] !== entries.length && pages === 0) failed = `the census counted ${String(o["carrierCount"])} carriers and named ${entries.length}`;
        break;
      }
      if (after !== null && next <= after) { failed = "the census cursor stood still between two pages"; break; }
      after = next;
    }
    carriers.push(...entries);
    if (failed !== null) unanswered.push({ part, why: failed });
  }
  return { carriers, ...(untracked.length > 0 ? { untracked } : {}), unanswered };
}

/** One island's part of a hand's flush: its own answer, or why it gave none. */
export type ShoreFlushPart =
  | {
    readonly island: string; readonly answered: true;
    readonly written: ReadonlyArray<Record<string, unknown>>; readonly writtenCount: number;
    readonly unwritten: ReadonlyArray<Record<string, unknown>>; readonly unwrittenCount: number;
    readonly fileWrites: number; readonly drained: boolean;
    /** NO BASE WAITS SILENT: the island's Synced base pins still waiting on their seal, how many wait on a rest that answered
     *  nothing readable, and how many of the waves' bases wait with a pin (`pinsWaiting`, `@lararium/node` shore-verb). */
    readonly pendingPins?: ReadonlyArray<Record<string, unknown>>; readonly pendingPinCount?: number;
    readonly pendingPinUnreadCount?: number; readonly waitingBaseCount?: number;
  }
  | { readonly island: string; readonly answered: false; readonly refusal: string; readonly why: string };

/** What a hand's flush reads: each island the vessel asked, and whether every carrier reached disk. */
export interface ShoreFlushReading {
  readonly islands: readonly ShoreFlushPart[];
  /** True where every island answered and none left a carrier unwritten. */
  readonly whole: boolean;
}

/** The one line a hand's flush rides: the custody door's `shore-flush` frame, injectable so a test drives it without a vessel. */
export type ShoreFlushLine = (frame: { readonly op: "shore-flush" }) => Promise<CustodyDoorAnswer | null>;

const LIVE_FLUSH_LINE: ShoreFlushLine = (frame) => sendCustodyFrame(frame, undefined);

/**
 * THE HAND'S FLUSH, WHOLE ISLAND: the vessel's own flush (`flushShores`, the one the teardown runs) through the custody door's
 * `shore-flush` frame, so it reaches every island that mounts a disk shore: the daemon's, with each lit sibling's projector,
 * and every resident wiki's. Each part names its island; one that refused or stayed silent reads `answered: false`, by name,
 * never as written. No vessel, or a refusal, reads as one unanswered part (`vessel`).
 */
export async function askShoreFlush(line: ShoreFlushLine = LIVE_FLUSH_LINE): Promise<ShoreFlushReading> {
  const unanswered = (refusal: string, why: string): ShoreFlushReading => ({ islands: [{ island: "vessel", answered: false, refusal, why }], whole: false });
  const answer = await line({ op: "shore-flush" });
  if (answer === null) return unanswered("unanswered", "no vessel answered the flush on this store's socket (stand the vessel: lares vessel stand), or it gave no answer in time");
  if (answer["status"] === "error") {
    const reason = (answer["refusal"] as { reason?: unknown } | undefined)?.reason;
    return unanswered(typeof reason === "string" ? reason : "refused", typeof answer["errorMessage"] === "string" ? answer["errorMessage"] : "the vessel refused the flush");
  }
  const reading = answer["reading"] as { islands?: unknown } | undefined;
  if (answer["op"] !== "shore-flush" || !Array.isArray(reading?.islands)) return unanswered("shore-answer-unread", "the vessel answered no flush (a vessel older than this door)");
  const islands: ShoreFlushPart[] = (reading.islands as Array<Record<string, unknown>>).map((o) => {
    const island = String(o["island"]);
    if (o["answered"] !== true) return { island, answered: false, refusal: typeof o["refusal"] === "string" ? o["refusal"] : "unanswered", why: typeof o["why"] === "string" ? o["why"] : "named no reason" };
    return {
      island, answered: true,
      written: (o["written"] ?? []) as Array<Record<string, unknown>>, writtenCount: Number(o["writtenCount"] ?? 0),
      unwritten: (o["unwritten"] ?? []) as Array<Record<string, unknown>>, unwrittenCount: Number(o["unwrittenCount"] ?? 0),
      fileWrites: Number(o["fileWrites"] ?? 0), drained: o["drained"] === true,
      pendingPins: (Array.isArray(o["pendingPins"]) ? o["pendingPins"] : []) as Array<Record<string, unknown>>,
      pendingPinCount: Number(o["pendingPinCount"] ?? 0), pendingPinUnreadCount: Number(o["pendingPinUnreadCount"] ?? 0),
      waitingBaseCount: Number(o["waitingBaseCount"] ?? 0),
    };
  });
  return { islands, whole: islands.every((i) => i.answered && i.unwrittenCount === 0) };
}

/** The exit a hand's flush takes, never usage's 2: 0 every asked island wrote what it owed · 4 a carrier stayed unwritten
 *  (the work fell short) · 3 an asked island could not answer (nothing answered for it). */
export function shoreFlushExit(reading: ShoreFlushReading): 0 | 3 | 4 {
  if (reading.islands.some((i) => !i.answered)) return 3;
  return reading.whole ? 0 : 4;
}
