/**
 * rite-kukulu — the kūkulu rite's order: the ONE human verb that raises the house again around its hearth, with a tessera
 * kept across the gap wherever a kukulu lei stands.
 *
 * It reads where the house stands on every run and walks only what remains, so a run that stopped picks up wherever the
 * house stands; no file remembers a half-done run. The rite runs on the host, behind its ports, in one order:
 *
 *   0. lei          the kukulu lei on the line reads FIRST; where none stands a real terminal is offered one on the spot
 *                   (`KUKULU_LEI_RETURNS` per lit face, under one passphrase), and a no names the plain line before anything slow
 *   1. sync         (forward only) fetch, then fast-forward the checkout's own branch where the tree stands clean and behind
 *                   its upstream; a dirty tree behind it, a branch diverged from it, or a detached head stops with one line.
 *                   It never switches a branch, never stashes, and never merges anything but a fast-forward. After a
 *                   fast-forward (and where the checkout stands current yet a submodule's commit differs from its recorded
 *                   pin) each submodule is set to the pin the superproject records, never a newer one; a submodule holding
 *                   local or untracked changes stops the rite with one line naming it, and its work stays
 *   2. checkout     the checkout's head and branch
 *   3. stage        the host shim makes the image of the revision (the tag holds it, a kept rev tag takes the tag, or a
 *                   build from the commit; `rollback=` names the image that ran before, or an older revision, and never
 *                   touches the checkout) and READS the house: the vessel, the pūlama's code, lit, admitted, an offer
 *   4. gate         a seat with no terminal stops here, before anything is spent or moved, only where the day owes a
 *                   route: the pūlama's light (its code moved, none runs, or it stands unlit), or its admit (a new vessel
 *                   on an image no admission and no kukulu lei carries). The line names the hand act. A MOVED CLOSURE UNDER
 *                   A LIT KEEPER rides the kukulu lei instead: a return left licenses the keeper's successor (no route; the
 *                   lit keeper's own held keys pass sealed to it, and the rite's begin spends the return); returns spent, or
 *                   no lei standing, names the hand's ONE act (`lares lei kui rite=kukulu …`), after which the seat restands
 *                   alone; a lei read that answered nothing twice stops as `kukulu-lei-unread` and asks no hand at all, unless a
 *                   the kukulu lei's keeper half holds a return, which then carries the light; the scheduled struck fire (`keeper: struck-due`)
 *                   no lei carries, so it stops here before the begin and names the hand. A new vessel's image no admission and no offer carries
 *                   takes the keeper half's admit BEFORE the raise (`admitByLei`); a refusal stops as `kukulu-admit-refused`, so no
 *                   raise stands a vessel the keeper would hold locked
 *   5. rite-begin   IN THE VESSEL, where a vessel stands: every lit face's kukulu lei returns once and rests its guest
 *                   half (`rite-begun`). No lei standing on the line runs the restand with no rite. FIRST the vessel reads
 *                   the begin that stands (`standing`: guest halves resting unlanded on the line): one at this head is
 *                   RESUMED (no return, no tessera, the offer that rests reused); one at another head whose landing never
 *                   started (no permanent mark at its head, and the standing vessel runs another image than the begin's;
 *                   with no mark the digest decides, the tag's label counting only where no digest reads) is
 *                   SUPERSEDED: the fresh begin names those tesserae and the vessel sets each down as its face, no hand;
 *                   any other at another head refuses `kukulu-begun-stale` with the one line that clears it. A vessel down at the start (a Ctrl+C at the
 *                   light) shows its halves to the vessel the raise stands, and the rite lands them there
 *   6. rite-offer   IN THE STANDING VESSEL, over the image the host made: one vouch per face, rested for the next vessel to
 *                   carry to the pūlama (`kukulu-offer.json`), so the pūlama lights on it with no admit
 *   7. raise        the shim's restand: down (keep, census), the pūlama re-stood where its code moved and woken by its lei
 *                   (where none covers it the raise stops and names `lares pulama light`), up, its admit attached where owed,
 *                   the vessel's unlock and the face last worn. The down stops a standing vessel gracefully (SIGTERM under Docker's stop grace), and the node's teardown flushes every shore
 *                   (every resident island with a mirror) before any island goes down; the rite names that before the raise
 *                   ({@link STOP_FLUSHES_LINE})
 *   8. rite-land    IN THE NEW VESSEL: each face's host half (`rite-landed`); the rite reads par only where every pair reads par,
 *                   and at par it writes the permanent mark (head, image, branch) the next run's supersede reads
 *   9. canon        after a raise that stood, the house reads its lag: the canon bags behind the canon source (the carriers in
 *                   `bags/` the canon layers lack or hold in other bytes), and a newer seed offer (the seed's floor) the release carries
 *                   than the vessel serves, named by its card. WHERE THE CANON SOURCE STANDS IN A CHECKOUT (a household: operator ruling
 *                   2026-11-28), canon follows the head the raise stood: the rite asks the vessel to lay the checkout's holdings into
 *                   their canon bags (`lares vessel lay canon=true`, under the license the rite's lei already carries, so a seat's rite
 *                   lays too), and every carrier the head switch carried off tombstones there. Between raises the vessel's checkout
 *                   watch lands each disk edit live and raises an in-wiki alert for a vanish. A SHARED TIER (a canon source in no
 *                   checkout) keeps the lag line: its canon fills through promote and the floor's sealed cut, never from a raise
 *
 * A QUIET DAY spends nothing: a vessel that already runs the image under a lit pūlama begins no rite; the raise only tops
 * up the unlock and the face worn.
 *
 * A CTRL+C AT ANY PROMPT leaves the house where the next run reads it: the begun halves and the offer rest in the vessel and the
 * house's config, the restand reads where it stopped, and the next run resumes; no prompt stands between a return and its rest.
 *
 * THE IMAGE COMES BEFORE THE RETURN. A build that fails spends no lei and leaves the vessel standing as it stood.
 *
 * THE SEED THE IMAGE OFFERS (D1). The host says the seed (offered) at the head beside the founding record (the stored
 * genesis island), ratchet by ratchet (`seedOffer`, `kukuluSeedLine`). The rite itself moves no ratchet: the new vessel FOLLOWS the
 * seed its image offers at its boot (`seed-follow`, genesis-follows#1), once per seed, a local floor over the pin's base before any
 * mount reads it, so the raise serves the image's skins with no hand; the founding record never moves, and the engine stays held.
 */
import { waitBoard, type BoardReading } from "./rite-board.js";
import { compareGenesisDigests, ratchetWords, ratchetsDiffer, type GenesisDigests, seedRatchetStances, seedStanceWords } from "@lararium/mesh/genesis-compare";
import { awaitVesselAnswer } from "./vessel-readiness-wait.js";
import type { IslandBreathRecord } from "@lararium/mesh/island-breath-verdict";

export type RiteVerbAnswer =
  | { readonly ok: true; readonly output: Record<string, unknown> }
  | { readonly ok: false; readonly code: string; readonly message: string };

/** The refusal a rite stops on where its lei spent every return. */
export const RETURNS_SPENT = "swarm-lei-returns-spent";
/** The refusal a begin answers where no kukulu lei stands on the line: the restand goes on with no rite. */
/** The refusal `lei show` reads of a lei whose returns all lie spent (the begin's refill prompt owns it). */
const RETURNS_SPENT_REFUSAL = "returns-spent";
export const LEI_ABSENT = "swarm-lei-absent";
/** The refusal a rite stops on, before its raise, where the kukulu lei's keeper half admitted nothing for a new vessel's image. */
export const ADMIT_REFUSED = "kukulu-admit-refused";

/** The returns per lit face a kūkulu lei strung on the spot carries, where the rite finds none standing. */
export const KUKULU_LEI_RETURNS = 6;

/**
 * A spent line's refill: the rite, the branch, the face (or every open face), and the returns the spent lei carried where known.
 * `absent`: no lei stands on the line at all, so the offer strings a first one rather than refills a spent one.
 */
export interface RefillReq { readonly rite: "keep" | "kukulu"; readonly branch: string; readonly face?: number; readonly all?: boolean; readonly returns?: number; readonly absent?: true }
/** `strung`: the hand strung the refill on a terminal; `remedy`: the plain line that does it by hand (it names no cid, a kui follows the tip itself). */
export interface RefillAnswer { readonly strung: boolean; readonly remedy: string }
/** The offer a real terminal gets: ask, then string the refill through the hand door; a pipe or an AI seat only reads the remedy. */
export type RefillPort = (req: RefillReq) => Promise<RefillAnswer>;

/** The checkout's fast-forward: `ok` goes on (the line names what moved, or that nothing did); otherwise the line names what stopped it. */
export interface SyncAnswer { readonly ok: boolean; readonly line: string }

/** Which image the stage makes: one revision (the checkout's head, or a `rollback=<rev>`), or the image that ran before. */
export type StageTarget = { readonly at: string } | { readonly prior: true };

/** Where the house stands once the image does: the shim's `rebuild image=true` reading. */
export interface StandReading {
  readonly revision: string;
  readonly image: string;
  readonly how: "stood" | "kept" | "built";
  readonly vessel: "standing" | "down";
  /** A vessel already runs the image. */
  readonly current: boolean;
  readonly pulama: "off" | "absent" | "level" | "closure-level" | "moved" | "unread";
  /**
   * THE KUKULU LEI'S KEEPER HALF STANDS WITH A RETURN LEFT at the pūlama (one lei, operator ruling 2026-12-03 late: the sealed
   * restart slot strings and unstrings with the kukulu lei; the hoʻāla lei's own verbs stand burned) (the shim reads its status). The hand's stringing already authorized the
   * waking's acts (operator rulings, 2026-11-26: standing lei caps carry the authorization until the lei expires by spends, and a
   * moved keeper code changes nothing, since the leis and the rollback cover it): the raise lights the keeper and admits the image
   * under the lei, one return each, with no route; the prior keeper image stays tagged as the rollback. Absent or false: as before.
   */
  readonly hoala?: boolean;
  /**
   * THE KEEPER TALLY, where the pūlama's code moved and it stands lit: `vests` where a successor the hand made names the
   * closure the new image carries (the raise hands the living fire to a successor, unattended, and asks no route); `struck-due`
   * where the handed run reached its count (the hand lights the successor); `lei` where no commit names the closure yet and the
   * keeper could rest one the kukulu lei licenses (`keeperLeiSpend`, no route). Absent, or null, the light rides as it did.
   */
  readonly keeper?: "vests" | "struck-due" | "lei" | null;
  /** The handed links left before the struck fire, as the lit keeper counts them before this raise; absent where none reads. */
  readonly remain?: number;
  readonly lit: boolean | null;
  readonly admitted: boolean | null;
  /** A kukulu offer resting from an earlier run names the image. */
  readonly offer: boolean;
  /** When that offer rested (the file's time, as the host reads it, UTC); absent where none rests or none reads. */
  readonly offerAt?: string;
}

/**
 * A kūkulu begun and never landed, as the standing vessel reads it: the face (its ordinal where the vessel names one), the
 * tessera, and the head it began at.
 */
export interface StandingBegin { readonly face: string; readonly ordinal?: number; readonly tessera: string; readonly head: string; readonly image?: string }
/** One half of the raw debt: every kūkulu half resting unlanded on the line, whatever face still verifies it (a shut or rehived face's too). */
export interface PendingBegin { readonly tessera: string; readonly group: string; readonly head: string; readonly image?: string; readonly face?: string }
/** One vouch the resting offer carries, named by the lit face whose group it names. */
export interface OfferVouch { readonly face?: string; readonly group: string; readonly branch: string; readonly head: string; readonly image: string }
/**
 * The standing read: the halves a lit face lands (`begins`), the raw debt (`pending`), and the resting offer's vouches (`offer`,
 * null where none rests), or the vessel's refusal. A vessel of an older image names no `pending`; the rite then reads its
 * `begins` alone.
 */
export type StandingAnswer =
  | { readonly ok: true; readonly begins: readonly StandingBegin[]; readonly pending: readonly PendingBegin[]; readonly offer: readonly OfferVouch[] | null;
      /** The resting offer's base (`sha256:<hex>`), null where none rests: an overwrite names it, or refuses `conflict`. */
      readonly offerBase: string | null }
  | { readonly ok: false; readonly code: string; readonly message: string };

/** The refusal a run answers where a begin stands unlanded at another head than the one it raises. */
export const BEGUN_STALE = "kukulu-begun-stale";
/** The refusal a run answers where a begin stands unlanded at this head that it cannot resume: another image, or a face no lit face lands. */
export const BEGUN_UNMATCHED = "kukulu-begun-unmatched";
/** The exit a shim answers when a Ctrl+C ended it (128 + SIGINT). */
export const INTERRUPTED = 130;

export interface RitePorts {
  /** The checkout's head and the branch it rides. */
  checkout(): Promise<{ readonly head: string; readonly branch: string }>;
  /** Fetch and fast-forward the checkout (forward only); absent, the checkout stands as it stands. */
  sync?(): Promise<SyncAnswer>;
  /** The shim's image step and its reading of the house (`rebuild image=true`); the answer carries its exit code. */
  stage(target: StageTarget): Promise<{ readonly code: number; readonly reading: StandReading | null }>;
  /** The shim's restand onto the image of the revision (`rebuild at=<rev>`, `keeper-to=<key>` where this rite carries a keeper
   *  move); the answer carries its exit code. */
  raise(revision: string, keeper?: { readonly to: string }): Promise<number>;
  /**
   * THE KEEPER MOVE (the keeper tally): stand the successor keeper beside the lit one and read the one-handoff key it offers and the
   * closure its host reads (`keeper-stand`), before the offer, so the vouches name the move; null where none stood. Absent, no rite
   * carries a keeper move and a moved closure relights struck.
   */
  keeperStand?(): Promise<{ readonly to: string; readonly closure: string } | null>;
  /**
   * THE COMMIT THE KUKULU LEI LICENSES (no route; operator ruling 2026-11-24: the keeper lei keeps no count of its own): the shim's
   * internal step (`pulama name-successor <rev> lei=<branch>`, no hand verb) checks the revision reachable from origin and the image's closure label equal to its D′;
   * the LOCAL bench verdict resting over that very tree and the CI run ride beside it as annotation and never block (the rite runs no
   * suite; ruling 2026-11-25-web2-annotates), and the keeper rests a commit naming D′, the verdict's reading and the license. The rite's own begin spends the lei's
   * return (the same return it spends for the lit face), and the vest names it. True where the commit rests (the stand then reads
   * `vests`); false where any guard refused (its lines name why). Absent, nothing licenses a commit.
   */
  keeperLeiSpend?(revision: string, branch: string): Promise<boolean>;
  /**
   * THE PRE-RAISE IMAGE ADMISSION (the shim's `pulama admit` with no terminal): the keeper hears the image the tag holds and admits it under the
   * kukulu lei's keeper half, on this raise's one return (keyed by intent), no route. True where the image stands admitted; false where no standing lei covered it (its lines name
   * why). Absent, the raise's own admit runs after the down, as before.
   */
  admitByLei?(): Promise<boolean>;
  /** A terminal on both ends, where a route can be typed; absent, the rite reads one. */
  tty?(): boolean;
  /** One store row, answered by the vessel that stands. */
  row(verb: "rite-begin" | "rite-land" | "rite-offer", args: Record<string, unknown>): Promise<RiteVerbAnswer>;
  /**
   * The debt on the branch's line, read by the vessel that stands (`rite receipts rite=kukulu`), as the face `face` names
   * where the operator names one (the worn face otherwise). Absent, the rite reads none and begins as it did.
   */
  standing?(branch: string, face?: number): Promise<StandingAnswer>;
  /**
   * THE NEW VESSEL'S BREATH (`lares vessel breath`, read in a process apart from the vessel's main thread): each mounting island's
   * latest state, phase and progress and the process's CPU work, as each island's own thread writes it (`island-breath`). After the
   * raise, a door that answers silent, composing or unreached sends the rite here, and the rite waits while the breath moves
   * (`vessel-readiness-wait`). Absent, a door's first refusal stands as it did.
   */
  breath?(): Promise<readonly IslandBreathRecord[] | null>;
  /**
   * THE BOARD (`rite-board`): the seats whose benches run a lares verb on the live house, the house's own git acts and any
   * index.lock, read before the rite spends anything. A holder makes the rite wait (naming it, the pace spacing the reads); a lock no
   * living process holds stops the rite with its cure. Absent, the rite reads no board.
   */
  board?(): Promise<BoardReading>;
  /** PACING between two post-stand reads; it decides nothing. Absent, the reads follow one another at once. */
  pace?(): Promise<void>;
  /** The keep a down left owed, run after the landing (`keep-owed`); absent, the raise runs it itself. */
  keepOwed?(): Promise<number>;
  /** The image the raised vessel runs, by digest, as the vessel's container reports it (null where none reads); absent, the rite lands over the digest it staged. */
  ranImage?(): Promise<string | null>;
  /** Where a spent kūkulu lei is offered its refill inline (and an absent one its first stringing); absent, the rite refuses as it did. */
  refill?: RefillPort;
  /**
   * Whether a kukulu lei stands on the line with a return left (for `face`, else any lit face): true where one stands, false or
   * "absent" where none was ever strung, any other string the refusal code the line reads instead (`returns-spent`, `forked`,
   * `unstrung`, a ward refusal); null where the line reads no answer. Read FIRST, before the fetch, the image step and the seed,
   * so a missing lei never costs the slow reads. Only an absent lei earns the offer to string one. Where the lit keeper offers
   * the lei's path to a seat with no terminal and the first read answered nothing, the rite asks ONCE more at the point of use
   * (after the image step); a second silence stops the rite by name (`kukulu-lei-unread`), route unasked.
   */
  leiStands?(branch: string, face?: number): Promise<boolean | string | null>;
  /**
   * THE RETURNS LEFT on the line's kukulu lei (the fewest any lit face holds), null where none reads. Where one return or none
   * stands left, the rite says the dry-lei notice before anything spends, so the wave streams it ahead of the raise that runs dry.
   */
  leiLeft?(branch: string, face?: number): Promise<number | null>;
  /**
   * The image the vessel stands from when the rite begins (its revision label and the tag the shim keeps it under as the
   * outgoing image); null where the host reads none. Absent, the answer names no prior.
   */
  prior?(): Promise<PriorImage | null>;
  /**
   * THE PERMANENT MARK (Erlang's installed-vs-permanent): the record a landing writes once it reads par (the vessel stood on the
   * new image and every half landed), naming the head, the image the vessel runs and the branch. Absent, no mark rests.
   */
  markPermanent?(mark: PermanentMark): Promise<void>;
  /** The permanent mark the last landing at par wrote; null where none rests or none reads. Absent, the rite reads none. */
  permanent?(): Promise<PermanentMark | null>;
  say(line: string): void;
  /**
   * The founding record's digests beside the seed the image at `head` offers (its CID and digests); null where the host reads
   * no founding record. Absent, the rite says nothing of the seed.
   */
  seedOffer?(head: string): Promise<SeedOffer | null>;
  /**
   * THE LAG after the raise (`lares vessel lay lag=true` in the vessel that stands): canon behind the canon source, and whether that
   * source stands in a checkout; null where the vessel reads none. Absent, the rite reads no lag.
   */
  houseLag?(): Promise<HouseLag | null>;
  /** The floor card the vessel's status refreshed (title only), or null where no vessel answers one. */
  floorCard?(): Promise<{ readonly title: string } | null>;
  /**
   * CANON FOLLOWS THE HEAD (a household alone): the vessel lays the checkout's holdings into their canon bags at the head the raise
   * stood and tombstones what the head switch carried off (`lares vessel lay canon=true`), diff-gated; null where it answered no
   * reading. Absent, the rite names the line that does it.
   */
  canonFollow?(): Promise<CanonFollowReading | null>;
  /**
   * THE READ-BACK (source over report): whether one known title stands in the face's canon, read by a get of that title after the
   * lay. The follow's line counts a holding `laid` only on this read; absent, no holding reads back and the line says so.
   */
  titleStands?(title: string): Promise<boolean>;
}

/** One holding's lag: the titles its canon source holds that its canon bag lacks (`new`) or holds in other bytes (`changed`). */
export interface LagHolding { readonly holding: string; readonly toBag: string; readonly new: readonly string[]; readonly changed: readonly string[] }
/**
 * One workspace's lag: the titles the checkout's `wikis/<slug>` holds new or moved against that wiki's working layer, and whether the
 * worn face mounts the working layer (a writer's seat there); `why` names what keeps it from mounting, `mounts` null where the seat read nowhere.
 */
export interface BenchLag { readonly slug: string; readonly toBag: string; readonly planned: readonly string[]; readonly mounts: boolean | null; readonly why?: string }
/**
 * The house's lag as the vessel reads it: the canon source dir and whether it stands in a checkout (an SDM repo, read by the
 * `pnpm-workspace.yaml` beside its `bags/`), each disk-sourced holding's canon lag and its total, the `wikis/` dir beside the source
 * (null where none stands), and each workspace's lag and its total.
 */
export interface HouseLag {
  readonly source: string; readonly checkout: boolean; readonly holdings: readonly LagHolding[]; readonly lag: number;
  readonly wikis: string | null; readonly benches: readonly BenchLag[]; readonly benchLag: number;
}

/** One holding the canon follow laid: its canon bag and the lay's verdict (0: landed, or level already), with why it took no road. */
/** `floor`: the face stands outside the Kahu cabal, so the lay read the floor and wrote nothing (lay.ts `HOUSE_CANON_FLOOR_REASON`). */
export interface CanonFollowHolding { readonly holding: string; readonly toBag: string; readonly exitCode: number; readonly reason?: string; readonly floor?: true }

/** The cut that carries house canon to a face reading the floor: develop bakes carry the floor byte for byte, a release bake re-cuts it. */
export const FLOOR_CUT_LINE = "pnpm --filter @lararium/node build:genesis-release";
/**
 * What the canon follow did at the head the raise stood: each holding it laid, the carriers it tombstoned per canon bag (the files
 * the head switch carried off), and each line a step refused with.
 */
export interface CanonFollowReading {
  readonly holdings: readonly CanonFollowHolding[];
  readonly tombstoned: Readonly<Record<string, number>>;
  readonly refused: readonly string[];
}

/** The line that lays a household's canon at the checkout's head by hand (diff-gated, so a re-run lands nothing twice). */
export const CANON_FOLLOW_LINE = "lares vessel lay canon=true";

/** The permanent mark: the head, the image and the branch of the last landing that read par. */
export interface PermanentMark { readonly head: string; readonly image: string; readonly branch: string }

/** The image a kūkulu replaced: its revision label and the tag the shim keeps it under. */
export interface PriorImage {
  readonly revision: string;
  readonly tag: string;
}

/**
 * The tag the shim gives the outgoing image (`<repo>:rev-<12 hex of the revision label>`, `rev-unlabeled-<12 hex of the id>`
 * where the image names no revision), from the image ref the vessel stands from.
 */
export function priorImageRef(imageRef: string, revision: string, id: string): PriorImage {
  const repo = /:[^/]*$/.test(imageRef) ? imageRef.slice(0, imageRef.lastIndexOf(":")) : imageRef;
  return revision.trim() !== ""
    ? { revision, tag: `${repo}:rev-${revision.slice(0, 12)}` }
    : { revision: "unlabeled", tag: `${repo}:rev-unlabeled-${id.replace(/^sha256:/, "").slice(0, 12)}` };
}

/**
 * Whether the restand stops the standing vessel: the shim's down runs where a vessel stands on another image, or where the
 * pūlama re-stands (absent, or its code moved); a vessel already on the image under a pūlama that only owes its light stays.
 */
export const restandStops = (r: StandReading): boolean => r.vessel === "standing" && (!r.current || r.pulama === "absent" || r.pulama === "moved");

/** What the rite says before a raise that stops the standing vessel: the graceful stop's shore flush, and the cure past its grace. */
export const STOP_FLUSHES_LINE = "kūkulu: the restand stops the standing vessel gracefully (compose stop, SIGTERM): its teardown flushes every shore (every resident island with a mirror) before any island goes down. A stop that runs past Docker's stop grace (20s) ends by SIGKILL, and an island that had not answered leaves its mirrors behind its records (they rest in the store): once the house stands, `lares shore flush` writes what the daemon and the active wiki owe (it reaches those two alone), and `lares shore` lists what stands";

/** The one command that raises a replaced image again with no rebuild: the rite itself, rolled back to its revision. */
export const wayBackCommand = (prior: PriorImage): string =>
  prior.revision === "unlabeled" ? `LARES_IMAGE=${prior.tag} tools/lares-container.sh up` : `lares rite kukulu rollback=${prior.revision.slice(0, 12)}`;

/** The founding record beside the seed an image offers. */
export interface SeedOffer {
  readonly record: GenesisDigests;
  readonly seed: { readonly cid: string; readonly digests: GenesisDigests };
}

/** The kūkulu's seed line: the seed the image at `head` offers beside the founding record, ratchet by ratchet. */
export function kukuluSeedLine(head: string, offer: SeedOffer): string {
  const ratchets = compareGenesisDigests(offer.record, offer.seed.digests);
  return ratchetsDiffer(ratchets)
    ? `kūkulu: the image at ${head} offers seed ${offer.seed.cid} beside the founding record: a newer seed waits: ${ratchetWords(ratchets)}; the founding record keeps serving, and the kūkulu moves no ratchet; ${seedStanceWords(seedRatchetStances(ratchets))}`
    : `kūkulu: the image at ${head} offers seed ${offer.seed.cid}: same on every ratchet as the founding record`;
}

export const RITE_KUKULU = "kukulu";

/** The line a vested handoff says (the keeper's own words, `keeperRemainLine`): the handed links left before the struck fire. */
export function vestedRemainLine(left: number): string {
  return left <= 0 ? "vested · 0 handed links remain: the next raise asks the struck fire" : `vested · ${left} handed ${left === 1 ? "link remains" : "links remain"} before the struck fire`;
}

/** The hand act a seat with no terminal names where the day owes a route. */
export const HAND_ACT = "lares rite kukulu";
/** The one door a route lights the keeper by. */
export const LIGHT_ACT = "lares pulama light";

/**
 * THE ROAD THAT WORKS, where the standing read stops the rite before anything spends. A vessel that still composes may never
 * finish (a composition that waits on what never comes), and a vessel standing locked on another image than the head's waits on
 * an unlock or an admission: the rite never routes around either, so its refusal names the act that clears it. Under a pūlama
 * `lares rite hoala` lights, admits and raises; with none, a hand stops and raises (`lares down`, then `lares up`, whose unlock
 * asks the route) or unlocks the vessel standing. Null for any other code.
 */
export function standingRoad(code: string, pulama: boolean, unadmitted = false): string | null {
  const hoala = "`lares rite hoala` lights the faces, admits the image and raises the vessel under the pūlama";
  if (code === "vessel-composing") {
    return pulama
      ? `A composition that never finishes clears by a stop and a raise: ${hoala}; then run \`${HAND_ACT}\` again`
      : `A composition that never finishes clears by a stop and a raise: \`lares down\`, then \`lares up\` (its unlock asks the route on a terminal); then run \`${HAND_ACT}\` again`;
  }
  if (code === "vessel-locked") {
    if (pulama && unadmitted) return `The pūlama has not admitted the image: ${hoala}`;
    return pulama
      ? `The vessel stands locked on another image than the head's: ${hoala}; then run \`${HAND_ACT}\` again`
      : `The vessel stands locked on another image than the head's: \`lares wear\` opens it (or \`lares down\`, then \`lares up\`); then run \`${HAND_ACT}\` again`;
  }
  return null;
}

/**
 * Where the fast-forward stands, from what git reads: the branch (`HEAD` when detached), its upstream (null where none),
 * how far HEAD stands ahead of and behind it, and whether a tracked file changed. `fast-forward` moves the branch;
 * `stand` builds what the checkout holds; `stop` names what it found.
 */
export type SyncPlan = { readonly act: "fast-forward" } | { readonly act: "stand"; readonly line: string } | { readonly act: "stop"; readonly line: string };
export function syncPlan(s: { readonly branch: string; readonly upstream: string | null; readonly ahead: number; readonly behind: number; readonly dirty: boolean }): SyncPlan {
  if (s.branch === "HEAD") return { act: "stop", line: "the checkout stands on a detached head, so no branch fast-forwards; check out a branch (or name an image: rollback=<rev>), then run it again; nothing moved" };
  if (s.upstream === null) return { act: "stand", line: `${s.branch} follows no upstream, so nothing fast-forwards; the image builds from the checkout's head` };
  if (s.behind === 0) return { act: "stand", line: s.ahead > 0 ? `${s.branch} stands ${s.ahead} ahead of ${s.upstream} and none behind; the image builds from the checkout's head` : `${s.branch} stands level with ${s.upstream}` };
  if (s.ahead > 0) return { act: "stop", line: `${s.branch} and ${s.upstream} diverged (${s.ahead} ahead, ${s.behind} behind), and a fast-forward cannot join them; merge or rebase by hand, then run it again; nothing moved` };
  if (s.dirty) return { act: "stop", line: `${s.branch} stands ${s.behind} behind ${s.upstream} beside uncommitted changes, so nothing fast-forwards; commit or set them aside by hand, then run it again; nothing moved` };
  return { act: "fast-forward" };
}

/** The line that clears a lei the line reads as standing not, by the refusal it read. */
export function leiClearing(refusal: string, branch: string, face?: number): string {
  const fresh = `lares lei kui rite=kukulu branch=${branch} returns=${KUKULU_LEI_RETURNS} ${face === undefined ? "all=true" : `face=${face}`}`;
  const show = `lares lei show rite=kukulu branch=${branch}${face === undefined ? "" : ` face=${face}`}`;
  if (refusal === "forked") return `two lei tips stand on the line and neither holds; string one fresh lei that names the tip you keep: ${fresh}`;
  if (refusal === "unstrung" || refusal === "returned" || refusal === "narrowed" || refusal === "head-mismatch") return `a fresh lei restrings the line: ${fresh}`;
  return `read the refusal with \`${show}\` and clear what it names before the rite runs`;
}

/** Whether the day owes the pūlama a light: none runs, its code moved (unless a successor vests it; a lei unspent vests nothing), or it stands unlit. */
export const owesLight = (r: StandReading): boolean => r.pulama === "absent" || (r.pulama === "moved" && !(r.keeper === "vests" && r.lit === true)) || r.lit === false;

/**
 * THE FACTS A PRE-RITE READING READS (course pulama-unblur): the stand as the rite would read it for the checkout's head, before
 * any image builds. `pulama` compares the checkout's closure with the running pūlama's; `keeper` adds `lei` where the pūlama names
 * `leiReady` (the kukulu lei could license the keeper's commit); `lei` reads as `leiStands` answers (true: a kukulu lei stands
 * on the line with a return left, null where no read answered); `current` names a vessel already running the image of the head, and
 * `admitted` and `offer` name that image wherever one stands already (the tag's, or the vessel's); an image yet to build carries none.
 * `sync` names what the rite's fast-forward reads first (`syncPlan`): a stop stops the rite, a fast-forward reads the upstream's head.
 */
export interface HandFacts {
  readonly pulama: StandReading["pulama"];
  readonly lit: boolean | null;
  readonly keeper?: "vests" | "struck-due" | "lei" | null;
  readonly vessel: "standing" | "down";
  readonly current: boolean;
  readonly admitted: boolean | null;
  readonly offer: boolean;
  readonly lei: boolean | string | null;
  readonly sync?: Parameters<typeof syncPlan>[0];
}

/** The refusal a no-terminal rite stops on where the keeper offers the lei's path and the line's lei answered no reading twice. */
export const LEI_UNREAD_REFUSAL = "kukulu-lei-unread";
/** The line a kukulu lei that answered no read says, wherever the verdict turns on it. */
const LEI_UNREAD = "reads unknown: the kukulu lei answered no reading (read it with `lares lei show rite=kukulu`)";

/**
 * WHETHER THE NEXT KŪKULU NEEDS A HAND (course pulama-unblur): one line, read off the facts a no-terminal rite reads and through
 * the same gates it walks (the light `owesLight` names, the admit gate, a spent lei's begin), so the reading and the rite never
 * disagree. `tools/lares-container.sh pulama status` prints the same line from the shim's own facts (one table welds the two).
 *   runs alone                            the rite raises with no route
 *   keeper vests under your successor the living fire passes to the successor the hand named ahead
 *   keeper vests under the standing lei   the kukulu lei licenses the keeper's commit and the fire passes with no route
 *   needs your hand: <why>                a no-terminal rite stops and names `lares rite kukulu` on a terminal
 *   reads unknown: <why>                  the rite stops before anything moves (`kukulu-pulama-unread`)
 */
export function kukuluHand(f: HandFacts): string {
  // THE SYNC READS FIRST, as the rite's fast-forward does: a stop ends the rite before any image; a fast-forward reads the upstream.
  const plan = f.sync === undefined ? null : syncPlan(f.sync);
  if (plan?.act === "stop" && f.sync !== undefined) {
    return `needs your hand: ${f.sync.branch === "HEAD" ? "the checkout stands detached" : f.sync.ahead > 0 ? `the checkout and ${f.sync.upstream ?? "its upstream"} diverged; the rite stops at the sync` : `the tree holds changes behind ${f.sync.upstream ?? "its upstream"}; the rite stops at the sync`}`;
  }
  const verdict = handVerdict(f);
  return plan?.act === "fast-forward" && f.sync?.upstream ? `${verdict} (after the fast-forward to ${f.sync.upstream})` : verdict;
}

function handVerdict(f: HandFacts): string {
  if (f.pulama === "off") return "runs alone";
  if (f.pulama === "unread" || (f.pulama !== "absent" && f.pulama !== "moved" && f.lit === null)) return "reads unknown: whether the pūlama stands lit, or what it runs (read it with `lares pulama status`)";
  const moved = f.pulama === "moved";
  const leiOk = f.lei === true;
  const leiUnread = f.lei === null;
  // The rite's leiGone: an absent lei, or one that stands not for a cause other than spent returns (a spent lei meets its begin).
  const leiGone = f.lei === false || (typeof f.lei === "string" && f.lei !== RETURNS_SPENT_REFUSAL);
  const byLei = moved && f.keeper === "lei" && f.lit === true && leiOk;
  const keeper = byLei ? "vests" : leiGone && f.keeper === "vests" ? null : f.keeper === "lei" ? null : f.keeper ?? null;
  const read: StandReading = { revision: "", image: "", how: "stood", vessel: f.vessel, current: f.current, pulama: f.pulama, keeper, lit: f.lit, admitted: f.admitted, offer: f.offer };
  if (owesLight(read)) {
    // A lei that answered no read decides the keeper lei's path where the pūlama offers one; elsewhere the light stays owed.
    if (moved && f.lit === true && f.keeper === "lei" && leiUnread && f.vessel === "standing") return LEI_UNREAD;
    const why = f.pulama === "absent" ? "no pūlama runs"
      : f.lit === false ? "the pūlama stands unlit"
      : keeper === "struck-due" ? "closure moved; struck due"
      : leiUnread && f.vessel === "down" ? "closure moved; no vessel stands to read the kukulu lei"
      : f.keeper === "lei" && f.lei === RETURNS_SPENT_REFUSAL ? "closure moved; the kukulu lei's returns lie spent"
      : leiOk || leiUnread ? "closure moved; keeper lei path off"
      : "closure moved; no standing kukulu lei";
    return `needs your hand: ${why}`;
  }
  if (f.current && !moved) return "runs alone";
  // THE ADMIT GATE: a new vessel enters on an admission, a resting offer, or a begun rite (a kukulu lei's return spent).
  const begins = f.vessel === "standing" && leiOk;
  if (f.vessel === "standing" && f.lei === RETURNS_SPENT_REFUSAL) return "needs your hand: the kukulu lei's returns lie spent";
  if (!begins && f.admitted !== true && !f.offer) {
    if (f.vessel === "standing" && leiUnread) return LEI_UNREAD;
    return `needs your hand: ${f.vessel === "down" ? "no vessel stands to begin the rite" : "no standing kukulu lei"} (the pūlama's admit of the new image reads your route)`;
  }
  if (byLei) return "keeper vests under the standing lei";
  if (moved && keeper === "vests") return "keeper vests under your successor";
  return "runs alone";
}

/**
 * `face` names the face the begin's and the offer's sessions act as where several faces stand open; each row still gathers
 * every lit face, one lei and one vouch apiece. Naming none, the rows name none, and their sessions ride the face the operator
 * wears. `rollback` stands the image that ran before (`true`) or the image of an older revision, with no checkout move.
 */
export async function riteKukulu(ports: RitePorts, opts: { readonly branch?: string; readonly face?: number; readonly rollback?: true | string }): Promise<{ code: number; data: Record<string, unknown> }> {
  const out = await raiseHouse(ports, opts);
  // THE LAG AND THE CANON FOLLOW ride only a raise that stood: a run that stopped, or one that waits on the hand before any raise, reads no lag.
  const done = out.code !== 0 || out.data["awaits"] === "hand" ? out : await lagAfterRaise(ports, out);
  ports.say(stepInLine(done.data, ports.tty ? ports.tty() : true));
  return done;
}

/** The phase a run reached or stopped at, by the rite's own numbered order (the header above names each). */
export function stepInPhase(data: Record<string, unknown>): string {
  const stopped = typeof data["stopped"] === "string" ? data["stopped"] : null;
  const at: Record<string, string> = { board: "0-board", checkout: "1-sync", image: "3-stage", pulama: "4-gate", lei: "4-gate", admit: "4-gate", standing: "5-rite-begin", offer: "6-rite-offer", raise: "7-raise" };
  if (stopped !== null) return at[stopped] ?? stopped;
  if (data["awaits"] === "hand") return "4-gate";
  if (data["begun"] === false && typeof data["refusal"] === "string") return "5-rite-begin";
  if (data["lag"] !== undefined || data["canon"] !== undefined) return "9-canon";
  if (data["landed"] !== undefined || data["par"] !== undefined) return "8-rite-land";
  return "7-raise";
}

/**
 * THE STEP-IN LINE (operator ruling, 2026-12-03 late: "the agent/operator can still 'step in' at any point"): every run names the
 * phase it reached or stopped at and the hand that ran it, and that any hand may re-run the rite there; the same intent (the head
 * and this house's custody root) spends nothing twice: a begun half resumes, an admitted image and a lit keeper spend nothing.
 */
export function stepInLine(data: Record<string, unknown>, tty: boolean): string {
  const head = typeof data["head"] === "string" ? data["head"].slice(0, 12) : "unread";
  const hand = tty ? "the operator at a terminal" : "a seat with no terminal (the familiar, the wave)";
  return `kūkulu: step-in · phase ${stepInPhase(data)} · hand: ${hand}; any hand re-runs \`${HAND_ACT}\` here, and the same intent (head ${head} + this house's custody root) spends nothing twice`;
}

/** Whether a seed line's ratchet words read the floor moved (`ratchetWords`: `… · floor moved`). */
const floorMoved = (words: unknown): boolean => typeof words === "string" && /(?:^|· )floor moved(?: ·|$)/.test(words);

/**
 * AFTER THE RAISE, THE LAG AND THE CANON FOLLOW (operator ruling 2026-11-28: the disk stands as one more replica). Every raise names
 * a newer sealed floor the release carries, and reads the canon bags against the canon source. A HOUSEHOLD (the canon source stands
 * in a checkout) lays its canon at the head the raise stood: the vessel's lay of the checkout's holdings, diff-gated, licensed by the
 * rite's lei (a seat's rite lays too), and each carrier the head switch carried off tombstones. A SHARED TIER keeps the lag line, and
 * its canon fills through promote and the floor's sealed cut. A vessel that waits on its unlock lays nothing yet and names the line.
 */
export async function lagAfterRaise(ports: RitePorts, out: { code: number; data: Record<string, unknown> }): Promise<{ code: number; data: Record<string, unknown> }> {
  if (!ports.houseLag) return out;
  // THE FLOOR the release carries, beside the floor the vessel serves: the seed line this run read, or a fresh read on a quiet day.
  let seedWords = (out.data["seed"] as { ratchets?: unknown } | undefined)?.ratchets;
  if (seedWords === undefined && out.data["rollback"] === undefined && ports.seedOffer && typeof out.data["head"] === "string") {
    const offer = await ports.seedOffer(out.data["head"]).catch(() => null);
    if (offer !== null) seedWords = ratchetWords(compareGenesisDigests(offer.record, offer.seed.digests));
  }
  const floor = floorMoved(seedWords);
  const card = floor && ports.floorCard ? await ports.floorCard().catch(() => null) : null;
  if (floor) ports.say(`kūkulu: the image offers a newer seed (the seed's floor moved); the new vessel follows it at its boot, once per seed, as a local floor over the pin's base, and the founding record never moves${card ? `; the card ${card.title} names each drift` : ""}: \`lares vessel floor status grain=seed\``);
  const floorData = floor ? { floor: "moved", ...(card ? { card: card.title } : {}) } : {};
  const read = await ports.houseLag().catch(() => null);
  if (read === null) {
    ports.say("kūkulu: the lag reads nowhere (the vessel answered no reading); `lares vessel lay lag=true` reads it");
    return { ...out, data: { ...out.data, lag: { read: false, ...floorData } } };
  }
  const fresh = read.holdings.reduce((n, h) => n + h.new.length, 0), moved = read.holdings.reduce((n, h) => n + h.changed.length, 0);
  const lag = { canon: read.lag, checkout: read.checkout, source: read.source, ...floorData };
  if (!read.checkout) {
    ports.say(read.lag === 0
      ? `kūkulu: canon stands level with ${read.source}`
      : `kūkulu: canon lags the canon source by ${read.lag} carrier(s) (${fresh} new, ${moved} changed) in ${read.source}; a shared tier's canon fills through promote and the floor's sealed cut, never from a raise: \`lares meme offer promote <cid>\`, then \`lares nexus release <manifest-file> cut=true\``);
    return { ...out, data: { ...out.data, lag } };
  }
  const warnings = Array.isArray(out.data["warnings"]) ? (out.data["warnings"] as unknown[]) : [];
  const why = out.data["awaits"] === "unlock" ? `the new vessel waits on its unlock, so canon follows once it opens: ${CANON_FOLLOW_LINE}`
    : !ports.canonFollow ? `this rite carries no canon follow; ${CANON_FOLLOW_LINE} lays canon at this head`
    : null;
  if (why !== null) {
    ports.say(`kūkulu: ${why}`);
    return { ...out, data: { ...out.data, lag, canon: { followed: false } } };
  }
  const f = await ports.canonFollow!().catch(() => null);
  if (f === null) {
    // A PAR LANDING READS GREEN: the house already stands balanced, so a canon follow that answered nothing rides as a warning.
    ports.say(`kūkulu: the canon follow answered no reading; the house stands, and the lay reads diff-gated, so ${CANON_FOLLOW_LINE} lays canon at this head safely`);
    return { ...out, data: { ...out.data, lag, canon: { followed: false }, warnings: [...warnings, "canon-follow-waits"] } };
  }
  const failed = f.holdings.filter((h) => h.exitCode !== 0);
  // A FLOOR READ LAYS NOTHING: the holding's canon reaches this face only through the floor's next cut, so the line never counts it laid.
  const floorRead = f.holdings.filter((h) => h.exitCode === 0 && h.floor === true);
  // SOURCE OVER REPORT: a holding the lay answered 0 counts laid only where a get of one known title reads it back. The known title is
  // the first the lag read named new or changed for that holding; a holding that stood level names none, so the fresh lag read must
  // show it level.
  const answered = f.holdings.filter((h) => h.exitCode === 0 && h.floor !== true);
  const unread: string[] = [];
  const laid: CanonFollowHolding[] = [];
  const titleOf = (name: string): string | undefined => { const l = read.holdings.find((x) => x.holding === name); return l ? (l.new[0] ?? l.changed[0]) : undefined; };
  const after = ports.titleStands && answered.some((h) => titleOf(h.holding) === undefined) ? await ports.houseLag().catch(() => null) : null;
  for (const h of answered) {
    const title = titleOf(h.holding);
    if (!ports.titleStands) { unread.push(`${h.holding}: the lay answered 0, and this rite carries no read-back, so it counts nothing laid`); continue; }
    if (title !== undefined) {
      const stands = await ports.titleStands(title).catch(() => false);
      if (stands) laid.push(h); else unread.push(`${h.holding}: the lay answered 0, yet a get of ${title} read nothing back, so it counts nothing laid`);
    } else {
      // A holding the fresh lag read lists no title behind (or lists not at all) stands level; a lag that reads nowhere proves nothing.
      const left = after?.holdings.find((l) => l.holding === h.holding);
      const behind = left === undefined ? 0 : left.new.length + left.changed.length;
      if (after !== null && behind === 0) laid.push(h);
      else unread.push(`${h.holding}: the lay answered 0, yet ${after === null ? "the fresh lag read answered nothing" : `the fresh lag read still names ${behind} title(s) behind`}, so it counts nothing laid`);
    }
  }
  const tombstoned = Object.values(f.tombstoned).reduce((n, c) => n + c, 0);
  ports.say(`kūkulu: canon follows the checkout at this head: ${laid.length}/${f.holdings.length} holding(s) laid and read back from ${read.source}${read.lag > 0 ? ` (${fresh} new, ${moved} changed before the lay)` : ""}${tombstoned > 0 ? ` · ${tombstoned} carrier(s) the head switch carried off tombstone` : ""}`);
  for (const h of floorRead) ports.say(`kūkulu:   ${h.holding}: this face stands outside the Kahu cabal and reads the floor; the lay wrote nothing, so its canon waits on the floor's next cut (\`${FLOOR_CUT_LINE}\`, then a raise)`);
  for (const line of unread) ports.say(`kūkulu:   ${line}`);
  for (const h of failed) ports.say(`kūkulu:   ${h.holding}: the lay answered ${h.exitCode}${h.reason !== undefined ? ` (${h.reason})` : ""}`);
  for (const [bag, n] of Object.entries(f.tombstoned).sort(([a], [b]) => (a < b ? -1 : 1))) if (n > 0) ports.say(`kūkulu:   ${bag}: ${n} tombstoned`);
  for (const line of f.refused) ports.say(`kūkulu:   ${line}`);
  const canon = { followed: failed.length === 0 && unread.length === 0 && f.refused.length === 0, holdings: f.holdings.length, failed: failed.length, tombstoned, laid: laid.length, ...(unread.length > 0 ? { unread: unread.length } : {}), ...(floorRead.length > 0 ? { floor: floorRead.length } : {}) };
  if (!canon.followed) {
    ports.say(`kūkulu: the house stands, the lines above name what the lay refused, and the lay reads diff-gated, so ${CANON_FOLLOW_LINE} runs again safely`);
    return { ...out, data: { ...out.data, lag, canon, warnings: [...warnings, "canon-follow-waits"] } };
  }
  return { ...out, data: { ...out.data, lag, canon } };
}

async function raiseHouse(ports: RitePorts, opts: { readonly branch?: string; readonly face?: number; readonly rollback?: true | string }): Promise<{ code: number; data: Record<string, unknown> }> {
  const forward = opts.rollback === undefined;
  // THE BOARD READS FIRST: nothing spends, syncs or stages while a seat, a house git act or a living lock holder stands mid-act.
  if (ports.board) {
    const board = await waitBoard(() => ports.board!(), (line) => ports.say(line), () => (ports.pace ? ports.pace() : Promise.resolve()));
    if (board.stale.length > 0) {
      for (const s of board.stale) ports.say(`kūkulu: ${s.cure}`);
      return { code: 1, data: { rite: RITE_KUKULU, begun: false, stopped: "board", refusal: "kukulu-board-stale-lock", locks: board.stale.map((s) => s.path) } };
    }
  }
  // THE LEI READS FIRST, before the fetch, the image step, the tag and the seed: where none stands the rite offers to string one
  // on the spot (as the unlock offers the keep lei), and a no names the plain line before anything slow runs.
  let absentSaid = false, leiGone = false, leiLicenses = false;
  /** What the line's lei read answered: undefined where no port reads one, null where the read answered nothing. */
  let leiRead: boolean | string | null | undefined;
  /** The returns the line's lei holds left, where the port reads them. */
  let leiLeft: number | null = null;
  if (ports.leiStands) {
    const line = opts.branch ?? (await ports.checkout()).branch;
    const stands = await ports.leiStands(line, opts.face).catch(() => null);
    leiRead = stands;
    // A LEI THAT STANDS WITH RETURNS LEFT licenses a successor with no route; a spent one waits for its refill and licenses none.
    leiLicenses = stands === true;
    // THE DRY-LEI NOTICE (operator ruling, 2026-12-03 late): a lei near its last return says so before this raise spends one.
    if (leiLicenses && ports.leiLeft) {
      leiLeft = await ports.leiLeft(line, opts.face).catch(() => null);
      if (leiLeft !== null && leiLeft <= 1) ports.say(`kūkulu: dry-lei notice: the kukulu lei on ${line} holds ${leiLeft} return${leiLeft === 1 ? "" : "s"} left; ${leiLeft === 1 ? "this raise spends it, and the next raise runs dry" : "this raise runs dry"}: string more on a terminal before it: lares lei kui rite=kukulu branch=${line} returns=${KUKULU_LEI_RETURNS} ${opts.face === undefined ? "all=true" : `face=${opts.face}`}`);
    }
    if (stands === false || stands === "absent") {
      const offer = ports.refill ? await ports.refill({ rite: "kukulu", branch: line, absent: true, returns: KUKULU_LEI_RETURNS, ...(opts.face === undefined ? { all: true } : { face: opts.face }) }) : null;
      if (offer?.strung === true) ports.say(`kūkulu: a kukulu lei of ${KUKULU_LEI_RETURNS} returns per lit face stands on ${line}; the rite goes on`);
      else { absentSaid = true; leiGone = true; ports.say(`kūkulu: no kukulu lei stands on ${line}, so the restand goes on with no rite${offer ? `; string one by hand first: ${offer.remedy}` : ""}`); }
    } else if (typeof stands === "string" && stands !== RETURNS_SPENT_REFUSAL) {
      leiGone = true;
      // A LEI THAT STANDS NOT FOR ANOTHER CAUSE names its own clearing line and asks nothing: stringing over a fork or a ward
      // refusal would answer a question nobody asked. A spent lei waits for the begin's own refill prompt, so the person hears it once.
      ports.say(`kūkulu: the kukulu lei on ${line} stands not (${stands}); ${leiClearing(stands, line, opts.face)}`);
    }
  }
  if (forward && ports.sync) {
    const synced = await ports.sync();
    ports.say(`kūkulu: ${synced.line}`);
    if (!synced.ok) return { code: 1, data: { rite: RITE_KUKULU, begun: false, stopped: "checkout", refusal: "kukulu-checkout-stops" } };
  }
  const checkout = await ports.checkout();
  const branch = opts.branch ?? checkout.branch;
  // THE IMAGE THIS RITE REPLACES, read before the stage moves its tag; every answer that raises names it.
  const prior = ports.prior ? await ports.prior().catch(() => null) : null;
  const target: StageTarget = forward ? { at: checkout.head } : opts.rollback === true ? { prior: true } : { at: opts.rollback as string };
  const staged = await ports.stage(target);
  if (staged.code !== 0 || staged.reading === null) {
    ports.say(`kūkulu: the shim's image step answered ${staged.code}${staged.reading === null && staged.code === 0 ? " and named no reading" : ""}; the vessel still stands as it stood, and no lei spent a return`);
    return { code: 1, data: { rite: RITE_KUKULU, branch, begun: false, stopped: "image" } };
  }
  let r = staged.reading;
  const head = r.revision, short = head.slice(0, 12);
  const base = { rite: RITE_KUKULU, branch, head, ...(forward ? {} : { rollback: true }), ...(leiLeft !== null ? { leiLeft } : {}) };
  const asFace = opts.face === undefined ? {} : { face: opts.face };
  // THE IMAGE BINDS THE BEGIN: the begin names the digest the host made; each landing names the digest the raised vessel RUNS (the
  // tag may move between the stage and the raise), so a landing over another image reads no par.
  const asImage = r.image === "" ? {} : { image: r.image };
  let landImage = r.image;
  /** The image the raised vessel runs read nowhere (a failed inspect): nothing lands, never over the staged digest. */
  let ranUnread = false;
  /** After a raise: the image the vessel runs, as its container reports it; a tag that moved since the stage says so. */
  const readRan = async (): Promise<void> => {
    if (!ports.ranImage) return;
    const ran = await ports.ranImage().catch(() => null);
    if (ran === null || ran === "") { ranUnread = true; return; }
    if (ran === r.image) return;
    ports.say(`kūkulu: the vessel runs ${ran}, not the image the begin bound (${r.image === "" ? "no digest" : r.image}); the tag moved between the stage and the raise, so the landing names the image that runs`);
    landImage = ran;
  };
  const tty = ports.tty ? ports.tty() : true;
  const pulama = r.pulama !== "off";
  if (r.pulama === "unread" || (pulama && r.pulama !== "absent" && r.pulama !== "moved" && r.lit === null)) {
    ports.say("kūkulu: whether the pūlama stands lit, or what it runs, reads unknown; read it with `tools/lares-container.sh pulama status`; nothing spent, nothing moved");
    return { code: 1, data: { ...base, begun: false, stopped: "pulama", refusal: "kukulu-pulama-unread" } };
  }
  // THE KUKULU LEI LICENSES THE SUCCESSOR where no successor names the moved closure yet (no route): the commit then rests, and the
  // stand reads as a hand's commit would (`vests`); this rite's own begin spends the lei's return, and the vest names it. A refusal
  // names its guard and the light stays owed. With no kukulu lei holding returns, or no successor to stand, nothing licenses one.
  // AT A TERMINAL the hand stands present and the light asks its route, so the rite takes no licensed step (the step refuses a terminal).
  /** The lit keeper offers the lei's path to a seat with no terminal: a kukulu lei holding a return licenses its successor. */
  const leiPath = r.keeper === "lei" && r.pulama === "moved" && r.lit === true && !tty && ports.keeperStand !== undefined && ports.keeperLeiSpend !== undefined;
  // THE LEI READS AGAIN AT ITS POINT OF USE (counted, never timed: one more ask): a read the vessel held behind another act
  // answered nothing before the image step, and a lei unread licenses nothing and refuses nothing. Where the second ask answers
  // nothing too, the rite stops by that name and asks no route: the seat reads the lei and runs the rite again.
  if (leiPath && leiRead === null && r.vessel === "standing" && ports.leiStands) {
    ports.say(`kūkulu: the kukulu lei on ${branch} answered no reading before the image step; the rite reads it once more here, where its return licenses the successor`);
    leiRead = await ports.leiStands(branch, opts.face).catch(() => null);
    // THE LEI'S KEEPER HALF CARRIES THE LIGHT where the kukulu lei reads nowhere (the vessel that reads it stands locked, the very day the
    // rite heals it): the rite licenses no successor and wakes the keeper by the lei's keeper half instead.
    if (leiRead === null && r.hoala === true) ports.say(`kūkulu: the kukulu lei on ${branch} answered no reading twice (the vessel held the read, or stands locked); the kukulu lei's keeper half holds a return, so the rite licenses no successor and the keeper wakes by that half`);
    else if (leiRead === null) {
      ports.say(`kūkulu: the kukulu lei on ${branch} answered no reading twice (the vessel held the read behind another act, or its door refused), so the rite licenses no successor and asks no route; the house stands as it stood, the image waits built, and nothing spent; read it with \`lares lei show rite=kukulu branch=${branch}\`, then run \`${HAND_ACT}\` again from this seat`);
      return { code: 1, data: { ...base, begun: false, stopped: "lei", refusal: LEI_UNREAD_REFUSAL } };
    } else {
      leiLicenses = leiRead === true;
      leiGone = leiRead === false || (typeof leiRead === "string" && leiRead !== RETURNS_SPENT_REFUSAL);
      if (leiLicenses) ports.say(`kūkulu: the kukulu lei on ${branch} stands with a return left`);
    }
  }
  let leiRefused = false;
  if (leiPath && leiLicenses) {
    const spent = await ports.keeperLeiSpend!(head, branch).catch(() => false);
    if (spent) { ports.say(`kūkulu: the kukulu lei on ${branch} licenses a successor naming the closure of ${short}; the rite's return spends on it, and the living fire passes with no route`); r = { ...r, keeper: "vests" }; }
    else { leiRefused = true; ports.say("kūkulu: the keeper rested no commit under the kukulu lei (the lines above name the guard that refused), so the moved closure owes the light"); }
  }
  // A KEEPER MOVE RIDES A LIVE RITE: with no lei to begin one, a moved closure relights struck, so the light stays owed.
  const light = owesLight(leiGone || !ports.keeperStand ? { ...r, keeper: r.keeper === "vests" ? null : r.keeper ?? null } : r);
  const awaitsHand = (why: string, extra: Record<string, unknown> = {}, hand: string = HAND_ACT) => {
    ports.say(`kūkulu: ${why}; the house stands as it stood, the image waits built, and nothing spent; your hand: ${hand} on a terminal`);
    return { code: 0, data: { ...base, ...extra, begun: false, awaits: "hand", hand } };
  };
  // THE LEI'S KEEPER HALF LICENSES THE LIGHT, a moved closure included: the raise spends its return where the keeper stands dark, and steps
  // back to the prior keeper closure where the new code fails its waking. No hand gets asked while a return stands, save one: THE
  // SCHEDULED STRUCK FIRE (the handed run reached its count) keeps the hand's route practiced by law, so no lei carries it, and the
  // shim's restand refuses it as well; the rite stops here, before its begin spends a lei, rather than promise a wake the raise refuses.
  const hoalaLicenses = light && !tty && r.hoala === true && r.keeper !== "struck-due";
  if (hoalaLicenses) ports.say(`kūkulu: the keeper owes its light (${r.pulama === "moved" ? "its code closure moved" : r.pulama === "absent" ? "no pūlama runs" : "it stands unlit"}), and the kukulu lei's keeper half holds a return: the raise wakes the keeper under the lei with no route; the prior keeper image stays tagged as the rollback (lares rite kukulu rollback=true)`);
  // THE LEI'S PATH NAMES ITS OWN CURE: where the lit keeper offers it and the line's lei licenses nothing, the hand's act strings
  // the lei (one route, once), never a route per restand; a guard that refused the licensed successor names its own cure above.
  if (!hoalaLicenses && light && leiPath) {
    const kui = `lares lei kui rite=kukulu branch=${branch} returns=${KUKULU_LEI_RETURNS} ${opts.face === undefined ? "all=true" : `face=${opts.face}`}`;
    const after = `the next \`${HAND_ACT}\` from this seat then restands with no route`;
    if (leiRefused) return awaitsHand(`the pūlama's code closure moved, the kukulu lei on ${branch} holds a return, and a guard refused the successor it licenses (the lines above name the guard and its cure): cure it and run \`${HAND_ACT}\` again from this seat, or name the successor by hand on a terminal: lares pulama name-successor`, { lei: "guard-refused" });
    if (leiRead === RETURNS_SPENT_REFUSAL) return awaitsHand(`the pūlama's code closure moved and the kukulu lei on ${branch} stands with no return left, so no successor takes the living fire and nothing lights; one route on a terminal strings more, and ${after}`, { lei: RETURNS_SPENT_REFUSAL }, kui);
    if (leiGone) {
      const cause = typeof leiRead === "string" && leiRead !== "absent" ? leiRead : null;
      const clearing = cause === null ? `one route on a terminal strings one: ${kui}` : leiClearing(cause, branch, opts.face);
      return awaitsHand(`the pūlama's code closure moved and no kukulu lei stands on ${branch}${cause === null ? "" : ` (${cause})`}, so no successor takes the living fire and nothing lights; ${clearing}; ${after}`, { lei: cause ?? "absent" }, clearing.includes(kui) ? kui : HAND_ACT);
    }
  }
  // AN UNLIT KEEPER NO RESTAND MOVES AND NO LEI WAKES lights at its one door, by your route (`lares pulama light`), never inside the rite's raise; the
  // next run walks on from there. A moved closure or an absent keeper still rides the raise, which re-stands the keeper first.
  if (!hoalaLicenses && light && r.hoala !== true && r.pulama !== "moved" && r.pulama !== "absent") return awaitsHand("the pūlama stands unlit", {}, LIGHT_ACT);
  if (!hoalaLicenses && light && !tty) {
    const why = r.pulama === "moved" ? (r.keeper === "struck-due" ? "the pūlama's code closure moved and the keeper's handed run owes the struck fire (the run reached its count of handed links in a row; the scheduled passphrase light keeps your route practiced, so no vouch and no lei carries it, and the run starts over after it)" : "the pūlama's code closure moved") : r.pulama === "absent" ? "no pūlama runs" : "the pūlama stands unlit";
    // A MOVED CLOSURE NAMES THE HANDED FIRE TOO: a successor on a terminal lets the next run vest the successor with no route.
    const handed = r.pulama === "moved" && r.lit === true && r.keeper !== "struck-due" ? " (or name its successor ahead on a terminal: lares pulama name-successor, and the next run hands it the living fire with no route; a kukulu lei with returns left on the line licenses that commit itself)" : "";
    return awaitsHand(`${why}, and its light reads your route on a terminal, which this seat holds none of${handed}`);
  }
  const tesseraeOf = (faces: readonly StandingBegin[]) => faces.map((f) => ({ face: f.face, tessera: f.tessera }));
  const resumeLine = (faces: readonly StandingBegin[]): string =>
    `kūkulu: resuming the begin ${r.offer && r.offerAt ? `of ${r.offerAt}` : `at ${short}`}; no lei spent (${faces.map((f) => `${f.face} tessera ${f.tessera}`).join(", ")})`;
  /** The owed landing, by hand: it names the head and image each begun half names (a landing that names others refuses). */
  const landCallOf = (faces: readonly StandingBegin[]): string =>
    faces.map((f) => `lares rite land tessera=${f.tessera} head=${f.head}${f.image === undefined || f.image === "" ? "" : ` image=${f.image}`}${f.ordinal === undefined ? "" : ` face=${f.ordinal}`}`).join("; ");
  /** The debt this run reads: what it resumes, or the refusal that names what it cannot (and the one line that clears it). */
  const judge = (read: Extract<StandingAnswer, { ok: true }>, image: string = r.image): { resume: readonly StandingBegin[]; offerMatches: boolean } | { refusal: string; stale: readonly PendingBegin[]; line: string } => {
    const pending = read.pending;
    const landable = new Map(read.begins.map((b) => [b.tessera, b]));
    const why = (p: PendingBegin): string | null =>
      p.head !== head ? `another head than this run raises, ${short}`
      : !landable.has(p.tessera) ? "its face stands shut or rehived, so no lit face lands it"
      : (p.image ?? "") !== image ? `another image than this run raises, ${image === "" ? "no digest" : image}`
      : null;
    const off = pending.flatMap((p) => { const w = why(p); return w === null ? [] : [{ p, w }]; });
    if (off.length === 0) {
      const resume = pending.map((p) => landable.get(p.tessera)!);
      const vouches = read.offer ?? [];
      const offerMatches = resume.length > 0 && pending.every((p) => vouches.some((v) => v.group === p.group && v.branch === branch && v.head === head && v.image === image));
      return { resume, offerMatches };
    }
    const heads = [...new Set(off.map(({ p }) => p.head))];
    const allStale = off.every(({ p }) => p.head !== head);
    const halves = off.map(({ p, w }) => `${p.face ?? p.group} tessera ${p.tessera} (begun at ${p.head.slice(0, 12)}${p.image === undefined ? "" : ` over ${p.image}`}: ${w})`).join(", ");
    // THE CLEARING LINE: each half a lit face holds, set down by the hand's abandon (a kāpae over it: it spends nothing, records
    // no par over an image the vessel never ran, and conferre reads it abandoned); a half no lit face holds waits for its face.
    const abandonLine = (p: PendingBegin): string => {
      const ordinal = landable.get(p.tessera)?.ordinal ?? opts.face;
      return `lares rite land abandon=true tessera=${p.tessera}${ordinal === undefined ? "" : ` face=${ordinal}`}`;
    };
    const held = off.filter(({ p }) => landable.has(p.tessera)), waiting = off.filter(({ p }) => !landable.has(p.tessera));
    const clear = [
      ...(held.length > 0 ? [`set each down by hand (it spends nothing and records no par; conferre reads it abandoned): ${held.map(({ p }) => abandonLine(p)).join("; ")}`] : []),
      ...(waiting.length > 0 ? [`${waiting.map(({ p }) => `${p.face ?? p.group} tessera ${p.tessera}`).join(", ")} waits for its face to stand again`] : []),
    ].join("; ");
    // ONE OTHER HEAD for EVERY pending half, each landable there: the rite rolled back to it lands them at their own head instead.
    const back = allStale && heads.length === 1 && pending.every((p) => p.head === heads[0] && landable.has(p.tessera)) ? `; or land it at its own head: lares rite kukulu rollback=${heads[0]!.slice(0, 12)} branch=${branch}` : "";
    return {
      refusal: allStale ? BEGUN_STALE : BEGUN_UNMATCHED,
      stale: off.map(({ p }) => p),
      line: `a kūkulu begun and never landed stands on ${branch}, and this run cannot resume it: ${halves}; it never stacks a second begin. clear it with: ${clear}${back}`,
    };
  };
  /**
   * THE LANDING THAT NEVER STARTED (kukulu-supersedes-a-stale-begin), read off the standing vessel, never off a clock: the
   * digest the vessel runs (`ranImage`, the running container's own image, read before any raise) and the revision label of the
   * image the tag names (`prior`). THE DIGEST DECIDES where it reads beside the half's bound image: the vessel runs that image,
   * true (the new vessel stood); it runs another, false (the begin spent nothing a landing ever used). The label reads only where
   * the digest cannot decide, since it names the TAG, not the vessel: a stage that built and never raised moves the tag onto the
   * stale begin's own image, whose label names the stale head while the vessel still runs the image before it (restand-files-
   * smooth, live at 6a5f6ca8b: the tag named 780870219's image while the vessel ran f2606b2e1's). Then a label naming the half's
   * head reads true, another false. No evidence at all (no digest, no label): null, and unknown never authorizes a set-down.
   *
   * THE PERMANENT MARK ANSWERS FIRST, where one rests (Erlang's installed-vs-permanent): a mark at the half's head says its landing
   * reached par once, true; a mark at another head beside a vessel running another image than the half's (the half's bound image,
   * or, where the half bound none, the vessel standing on the mark's own image) reads false, superseded; the tag's label never
   * reads where the mark answers. A vessel whose image reads nowhere still answers null.
   */
  let standingRan: string | null | undefined;
  let mark: PermanentMark | null | undefined;
  const sameHead = (a: string, b: string): boolean => a.length >= 7 && b.length >= 7 && (a.startsWith(b) || b.startsWith(a));
  const landingStarted = async (p: PendingBegin): Promise<boolean | null> => {
    if (standingRan === undefined) standingRan = ports.ranImage ? await ports.ranImage().catch(() => null) : null;
    if (mark === undefined) mark = ports.permanent ? await ports.permanent().catch(() => null) : null;
    const ran = standingRan !== null && standingRan !== "" ? standingRan : null;
    const bound = p.image !== undefined && p.image !== "" ? p.image : null;
    if (mark !== null) {
      if (sameHead(mark.head, p.head)) return true;
      if (ran === null) return null;
      if (bound !== null) return ran === bound;
      return ran === mark.image ? false : null;
    }
    if (ran !== null && bound !== null) return ran === bound;
    const label = prior !== null && prior.revision !== "unlabeled" && prior.revision.trim().length >= 7 ? prior.revision.trim() : null;
    if (label === null) return null;
    return label.startsWith(p.head) || p.head.startsWith(label);
  };
  /**
   * A STALE BEGIN THIS RUN SUPERSEDES, where the debt allows it: every pending half began at another head than this run raises,
   * a lit face lands each, and each landing never started. The run then begins fresh under the same lei, naming those tesserae
   * in its begin (the vessel sets each down as its own face, `by: "kukulu"`). Null where any half fails that: the refusal stands.
   */
  const supersedable = async (read: Extract<StandingAnswer, { ok: true }>, j: { refusal: string; stale: readonly PendingBegin[] }): Promise<Array<PendingBegin & { readonly face: string }> | null> => {
    if (j.refusal !== BEGUN_STALE || read.pending === undefined || j.stale.length !== read.pending.length || j.stale.length === 0) return null;
    const landable = new Map(read.begins.map((b) => [b.tessera, b]));
    const out: Array<PendingBegin & { readonly face: string }> = [];
    for (const p of j.stale) {
      const b = landable.get(p.tessera);
      if (p.head === head || b === undefined || (await landingStarted(p)) !== false) return null;
      out.push({ ...p, face: p.face ?? b.face });
    }
    return out;
  };
  const refuseDebt = (j: { refusal: string; stale: readonly PendingBegin[]; line: string }, extra: Record<string, unknown> = {}) => {
    ports.say(`kūkulu: ${j.line}; nothing spent, nothing moved`);
    return { code: 1, data: { ...base, ...extra, begun: false, stopped: j.refusal === BEGUN_STALE ? "begun-stale" : "begun-unmatched", refusal: j.refusal, stale: j.stale.map((p) => ({ face: p.face ?? p.group, tessera: p.tessera, head: p.head })) } };
  };
  /** After a clean raise and landing, the keep the down left owed runs (the raise deferred it to here). */
  const kept = async <T extends { code: number; data: Record<string, unknown> }>(out: T): Promise<T> => {
    if (out.code === 0 && out.data["awaits"] === undefined && ports.keepOwed) await ports.keepOwed();
    return out;
  };
  /**
   * AFTER THE STAND, THE VESSEL'S OWN READINESS DECIDES: a door that answers silent, composing or unreached while the new vessel
   * still breathes (its islands advance, or its process works) keeps the rite waiting, as long as it moves; a breath that names a
   * fault or stands still refuses by name.
   */
  const afterStand = async <T extends { readonly ok: boolean }>(read: () => Promise<T>) => {
    if (!ports.breath) return read();
    return awaitVesselAnswer(read, { breath: () => ports.breath!(), pace: () => (ports.pace ? ports.pace() : Promise.resolve()), say: (line) => ports.say(line), what: "the new vessel" });
  };
  /** Land each begun face in the vessel that stands now; the rite reads par only where every pair reads par. */
  const landAll = async (faces: readonly StandingBegin[], data: Record<string, unknown>): Promise<{ code: number; data: Record<string, unknown> }> => {
    if (ranUnread) {
      ports.say(`kūkulu: the image the raised vessel runs reads nowhere, so no landing names it: \`${HAND_ACT}\` lands the halves once it reads, and spends no lei`);
      return { code: 1, data: { ...data, begun: true, landed: false, refusal: "kukulu-ran-image-unread" } };
    }
    let par = true;
    const differs: string[] = [];
    for (const f of faces) {
      const landed = await afterStand(() => ports.row("rite-land", { tessera: f.tessera, head, ...(landImage === "" ? {} : { image: landImage }), ...(f.ordinal === undefined ? {} : { face: f.ordinal }) }));
      if (landed.ok) { par = landed.output["par"] === true && par; continue; }
      // THE BEGUN HALF NAMES WHAT LANDS: a vessel that runs another head or image than the half began at (a tag that moved between
      // the stage and the raise) lands nothing; the half stays red (landed-absent) and the rite reports it unlanded below.
      if (landed.code === "rite-land-differs") { differs.push(f.face); continue; }
      if (landed.code === "vessel-locked") {
        const road = standingRoad(landed.code, pulama, r.admitted === false);
        const open = pulama && r.admitted === false ? road : "Open it with `lares wear`";
        ports.say(`kūkulu: the new vessel stands locked, so the host halves wait. ${open}, then land the rite: ${landCallOf(faces)}`);
        return { code: 0, data: { ...data, begun: true, landed: false, awaits: "unlock" } };
      }
      ports.say(`kūkulu: the landing of ${f.face} refused: ${landed.message}`);
      return { code: 1, data: { ...data, begun: true, landed: false, refusal: landed.code } };
    }
    if (differs.length > 0) {
      // NO RECORD COMES OUT FALSE: no host half rests over an image the vessel never ran, so the rite reads landed:false, red, with
      // the way back where it names one.
      ports.say(`kūkulu: the vessel runs another head or image (${landImage === "" ? "no digest" : landImage}) than the rite began at, so no host half rests for ${differs.join(", ")}; conferre reads the begun half red (landed-absent)`);
      const wayBack = prior === null ? undefined : wayBackCommand(prior);
      if (wayBack !== undefined) ports.say(`kūkulu: to raise the replaced image ${prior!.tag} again, run: ${wayBack}`);
      return { code: 1, data: { ...data, begun: true, landed: false, par: false, refusal: "rite-land-differs", ...(wayBack === undefined ? {} : { wayBack }) } };
    }
    ports.say(par ? "kūkulu: landed; conferre reads every face's tessera par" : "kūkulu: landed at another head or image than the rite began at; conferre reads a tessera red");
    // THE PERMANENT MARK AT PAR: the landing stands permanent, so the next run's supersede reads it before any label or digest.
    if (par && ports.markPermanent) {
      await ports.markPermanent({ head, image: landImage, branch }).catch((e: unknown) =>
        ports.say(`kūkulu: the permanent mark did not write (${e instanceof Error ? e.message : String(e)}); the landing stands, and the next run's supersede reads the vessel's digest instead`));
    }
    if (par || prior === null) return kept({ code: par ? 0 : 1, data: { ...data, begun: true, landed: true, par } });
    // OFF PAR, the way back: the rite rolled back to the replaced image's revision (its kept tag, no rebuild).
    const wayBack = wayBackCommand(prior);
    ports.say(`kūkulu: to raise the replaced image ${prior.tag} again, run: ${wayBack}`);
    return { code: 1, data: { ...data, begun: true, landed: true, par, wayBack } };
  };
  /**
   * AFTER THE RAISE, where the debt read nowhere before it (a vessel down at the start, or one standing locked at the floor): the
   * vessel the raise stood reads it now. A matched debt lands; a debt that does not match exits non-zero by name.
   */
  const landWhatStands = async (data: Record<string, unknown>): Promise<{ code: number; data: Record<string, unknown> }> => {
    if (!ports.standing) return kept({ code: 0, data });
    const read = await afterStand(() => ports.standing!(branch, opts.face));
    if (!read.ok) {
      ports.say(`kūkulu: the new vessel reads no begun halves (${read.message}); once it opens, \`${HAND_ACT}\` lands any that rest and spends no lei`);
      return { code: 1, data: { ...data, refusal: read.code, ...(read.code === "vessel-locked" ? { awaits: "unlock" } : {}) } };
    }
    const j = judge(read, landImage);
    if ("refusal" in j) {
      ports.say(`kūkulu: ${j.line}`);
      return { code: 1, data: { ...data, refusal: j.refusal, stale: j.stale.map((p) => ({ face: p.face ?? p.group, tessera: p.tessera, head: p.head })) } };
    }
    if (j.resume.length === 0) return kept({ code: 0, data });
    ports.say(resumeLine(j.resume));
    return landAll(j.resume, { ...data, tesserae: tesseraeOf(j.resume), resumed: true });
  };
  // THE DEBT THAT STANDS, read before anything spends. A run that stopped after its begin (a Ctrl+C at the census, the light or
  // the admit; a restand that refused) left each lit face's guest half resting unlanded. A debt that matches this run (its head,
  // the image the host made, every half landable) RESUMES: no second return, no new tessera. Any other debt refuses by name with
  // the one line that clears it, and never stacks a second begin. A vessel standing LOCKED AT THE FLOOR on this image (a Ctrl+C at
  // the admit) reads nothing yet: the restand opens it (its re-admit), and the rite reads the debt after.
  let resume: readonly StandingBegin[] = [];
  let offerMatches = false;
  /** The resting offer's base as the standing read named it: the offer below overwrites only over it. */
  let offerBase: string | null | undefined;
  /** The stale halves this run's begin sets down (`supersedes`), where their landing never started. */
  let superseding: Array<PendingBegin & { readonly face: string }> = [];
  let readAfter = r.vessel === "down";
  if (r.vessel === "standing" && ports.standing) {
    const read = await ports.standing(branch, opts.face);
    if (!read.ok && read.code === "vessel-locked" && r.current) {
      readAfter = true;
      ports.say("kūkulu: the standing vessel stands locked at the floor, so its begun halves read nowhere yet; the restand opens it (its admit where owed), and the rite lands what it reads then");
    } else if (!read.ok) {
      const road = standingRoad(read.code, pulama);
      ports.say(`kūkulu: the standing vessel reads no begun halves (${read.message}); nothing spent, nothing moved${road === null ? "" : `. ${road}`}`);
      return { code: 1, data: { ...base, begun: false, stopped: "standing", refusal: read.code } };
    } else {
      const j = judge(read);
      if ("refusal" in j) {
        // A QUIET DAY BEGINS NO RITE, so nothing would carry the set-down: the refusal stands there.
        const sup = r.current && !light ? null : await supersedable(read, j);
        if (sup === null) return refuseDebt(j);
        superseding = sup;
        offerBase = read.offerBase;
      } else {
        resume = j.resume;
        offerMatches = j.offerMatches;
        offerBase = read.offerBase;
      }
    }
  }
  // A shim can fail after the new vessel has already come up. Both its exact image and its answering door must agree.
  const raiseReady = async (code: number): Promise<boolean> => {
    if (code === 0) return true;
    if (code === INTERRUPTED || !ports.ranImage || !ports.standing || !r.image) return false;
    const running = await ports.ranImage().catch(() => null);
    if (running !== r.image) return false;
    const answer = await afterStand(() => ports.standing!(branch, opts.face));
    if (!answer.ok) return false;
    ports.say(`kūkulu: the shim answered ${code}, but the requested image runs and the vessel answers; the rite continues`);
    return true;
  };
  // A QUIET DAY: the vessel already runs the image under a pūlama that owes no light; nothing to raise, nothing to spend. A debt
  // matched at this head lands after the top-up: the vessel runs the image of the head it began at.
  if (r.current && !light) {
    ports.say(resume.length > 0 ? resumeLine(resume) : readAfter ? `kūkulu: the vessel already runs the image of ${short}; the restand opens it` : `kūkulu: the vessel already runs the image of ${short}; no rite spends a return`);
    const code = await ports.raise(head);
    if (!(await raiseReady(code))) return { code: 1, data: { ...base, begun: false, quiet: true, stopped: "raise", ...(code === INTERRUPTED ? { interrupted: true } : {}) } };
    await readRan();
    if (readAfter) return landWhatStands({ ...base, begun: false, quiet: true });
    if (resume.length === 0) return kept({ code: 0, data: { ...base, begun: false, quiet: true } });
    return landAll(resume, { ...base, tesserae: tesseraeOf(resume), quiet: true, resumed: true });
  }
  const spent: Record<string, unknown> = {};
  if (prior !== null) {
    spent["prior"] = prior;
    ports.say(`kūkulu: the replaced image keeps the tag ${prior.tag} (revision ${prior.revision})`);
  }
  // THE SEED THE IMAGE OFFERS, said before anything spends; it reads and moves nothing. A rollback's image carries another
  // checkout's genesis, so it names none.
  if (forward && ports.seedOffer) {
    const offer = await ports.seedOffer(head);
    if (offer === null) ports.say("kūkulu: the host reads no founding record beside the seed this image offers; the rite goes on, and moves no ratchet");
    else {
      ports.say(kukuluSeedLine(head, offer));
      spent["seed"] = { cid: offer.seed.cid, ratchets: ratchetWords(compareGenesisDigests(offer.record, offer.seed.digests)) };
    }
  }
  // THE RITE, where a vessel stands to begin it: a kukulu lei standing grants the restand with no prompt. A matched debt is
  // resumed instead: it spent its returns once, and spends none again.
  let begunFaces: readonly StandingBegin[] = [];
  if (resume.length > 0) {
    begunFaces = resume;
    spent["tesserae"] = tesseraeOf(resume);
    spent["resumed"] = true;
    ports.say(resumeLine(resume));
  } else if (r.vessel === "standing" && !readAfter) {
    const asSupersedes = superseding.length === 0 ? {} : { supersedes: superseding.map((p) => p.tessera).join(",") };
    if (superseding.length > 0) {
      const at = [...new Set(superseding.map((p) => p.head.slice(0, 12)))].join(", ");
      const stood = standingRan ? standingRan : prior !== null && prior.revision !== "unlabeled" ? `revision ${prior.revision.slice(0, 12)}` : "its prior image";
      ports.say(`kūkulu: this run supersedes the begin at ${at}, whose landing never started (the vessel still stands on ${stood}, not the head or image the begin bound): ${superseding.map((p) => `${p.face} tessera ${p.tessera}`).join(", ")}; the fresh begin at ${short} sets each down (it spends nothing more and records no par; conferre reads it abandoned) under the same lei`);
    }
    let begun = await ports.row("rite-begin", { rite: RITE_KUKULU, branch, head, ...asImage, ...asFace, ...asSupersedes });
    let remedy = "";
    if (!begun.ok && begun.code === RETURNS_SPENT && ports.refill) {
      // A SPENT LEI OFFERS ITS OWN REFILL on a terminal, then the rite goes on; elsewhere the refusal names the plain line.
      const again = await ports.refill({ rite: "kukulu", branch, ...(opts.face === undefined ? { all: true } : { face: opts.face }) });
      if (again.strung) begun = await ports.row("rite-begin", { rite: RITE_KUKULU, branch, head, ...asImage, ...asFace, ...asSupersedes });
      else remedy = `; string more by hand: ${again.remedy}`;
    }
    if (!begun.ok && begun.code === LEI_ABSENT) { if (!absentSaid) ports.say(`kūkulu: no kukulu lei stands on ${branch}, so the restand goes on with no rite`); }
    else if (!begun.ok) {
      ports.say(`kūkulu: the rite begins nothing: ${begun.message}${remedy}`);
      return { code: 1, data: { ...base, ...spent, begun: false, refusal: begun.code } };
    } else {
      begunFaces = (Array.isArray(begun.output["faces"]) ? begun.output["faces"] as Array<Record<string, unknown>> : [])
        .map((f) => ({ face: String(f["face"]), ordinal: Number(f["ordinal"]), tessera: String(f["tessera"]), head, ...asImage }));
      const waits = Array.isArray(begun.output["waits"]) ? (begun.output["waits"] as unknown[]).map(String) : [];
      spent["tesserae"] = tesseraeOf(begunFaces);
      if (superseding.length > 0) spent["superseded"] = superseding.map((p) => ({ face: p.face, tessera: p.tessera, head: p.head }));
      if (waits.length > 0) spent["waits"] = waits;
      ports.say(`kūkulu: begun; each lit face's lei returned and its guest half rests (${begunFaces.map((f) => `${f.face} tessera ${f.tessera}`).join(", ")})`);
      for (const face of waits) ports.say(`kūkulu: ${face} carries no kukulu lei on this line and waits; the other faces' rite goes on`);
    }
  } else if (r.vessel === "standing") ports.say("kūkulu: the vessel stands locked, so no rite begins; the raise opens it, and the rite lands what it reads then");
  else ports.say("kūkulu: no vessel stands, so no rite begins; the raise reads the offer that rests, the admitted set, or your admit");
  const begun = begunFaces.length > 0;
  // THE ADMIT GATE: a new vessel under a pūlama enters on an admission, a kukulu offer, or the hand's admit (a route).
  const raisesNew = !r.current || r.pulama === "absent" || r.pulama === "moved";
  // THE LEI'S KEEPER HALF LICENSES THE ADMIT TOO, on the same return: the raise admits the image under it, and no hand gets asked.
  if (pulama && !light && raisesNew && !begun && r.admitted !== true && !r.offer && !tty && r.hoala !== true) {
    return awaitsHand(`the pūlama has not admitted the image of ${short}, no kukulu lei carries it, and its admit reads your route on a terminal (or string a lei first: lares lei kui rite=kukulu branch=${branch} returns=<n> all=true)`, spent);
  }
  // THE ADMIT RIDES BEFORE THE RAISE, never after it: a new vessel on an image no admission and no offer carries, under a lit keeper
  // whose kukulu lei keeper half holds a return, takes that half's admit here (one return, no route). A refusal stops the rite before the down, so
  // no raise stands a vessel the keeper would hold locked.
  if (pulama && !light && raisesNew && !begun && r.admitted !== true && !r.offer && !tty && r.hoala === true && ports.admitByLei) {
    const admitted = await ports.admitByLei().catch(() => false);
    if (!admitted) {
      ports.say(`kūkulu: the kukulu lei's keeper half admitted nothing for the image of ${short} (the lines above name why), and a raise would stand the vessel locked; the house stands as it stood, the image waits built, and no kukulu lei spent; string the kukulu lei (lares lei kui rite=kukulu returns=<n> all=true) or admit the image by hand on a terminal (lares pulama admit), then run \`${HAND_ACT}\` again`);
      return { code: 1, data: { ...base, ...spent, begun: false, stopped: "admit", refusal: ADMIT_REFUSED } };
    }
    ports.say(`kūkulu: the kukulu lei's keeper half admitted the image of ${short} before the raise; the new vessel enters by it`);
  }
  const landCall = landCallOf(begunFaces);
  let offered = false;
  let keeperMove: { readonly to: string; readonly closure: string } | null = null;
  if (begun) {
    // BEFORE THE LOWERING, the standing vessel writes what the next one carries to the pūlama, over the image the host made. A
    // resumed begin reuses the resting offer only where its vouches match every pending half (group, line, head, image); any
    // other offer is written afresh over the image this begin binds, which spends nothing.
    if (offerMatches) {
      offered = true;
      ports.say(`kūkulu: the offer the begin rested still vouches for each pending face over ${r.image}; reused, none written`);
    } else if (r.image === "") ports.say("kūkulu: the host names no digest for the image, so no offer rests for a pūlama; the rite goes on, and a vessel standing by a pūlama will wake at the floor.");
    else {
      // THE KEEPER MOVE rides this rite's vouches: the successor stands now and offers its key, before the offer is signed.
      if (r.keeper === "vests" && r.lit === true && ports.keeperStand) {
        const stood = await ports.keeperStand().catch(() => null);
        if (stood === null) ports.say("kūkulu: no successor keeper stood beside the lit one, so this rite carries no keeper move and the raise relights the pūlama struck (your passphrase on a terminal)");
        else { keeperMove = stood; ports.say(`kūkulu: the successor keeper stands and offers its one-handoff key; the vouches name the move to closure ${stood.closure.slice(0, 19)}`); }
      }
      const offer = await ports.row("rite-offer", { branch, head, image: r.image, ...asFace, ...(keeperMove ? { keeperTo: keeperMove.to, keeperNext: keeperMove.closure } : {}), ...(typeof offerBase === "string" ? { base: offerBase } : {}) });
      if (!offer.ok) {
        ports.say(`kūkulu: the standing vessel wrote no offer (${offer.message}); it still stands, the lei's return stays spent, and the begun half reads red until a vessel at ${head} lands it (${landCall}); \`${HAND_ACT}\` resumes it and spends no lei.`);
        return { code: 1, data: { ...base, ...spent, begun: true, landed: false, stopped: "offer", refusal: offer.code } };
      }
      offered = true;
      const names = (key: string): string[] => (Array.isArray(offer.output[key]) ? (offer.output[key] as unknown[]).map(String) : []);
      const faces = names("faces"), waits = names("waits");
      ports.say(`kūkulu: the offer rests for the next vessel (${String(offer.output["lei"] ?? "?")} lei, a vouch for each of ${faces.length > 0 ? faces.join(", ") : "the lit faces"} over ${r.image})`);
      for (const face of waits) ports.say(`kūkulu: ${face} carries no lei on this line and waits at the pūlama by name; the other faces stand lit`);
    }
  }
  if (restandStops(r)) ports.say(STOP_FLUSHES_LINE);
  const raised = await ports.raise(head, keeperMove ? { to: keeperMove.to } : undefined);
  if (!(await raiseReady(raised))) {
    // A CTRL+C at a prompt the restand asks (the light, the admit) ends the shim by the signal: the begun halves and
    // the offer rest where they stood, and the next run reads them and resumes.
    if (raised === INTERRUPTED) {
      ports.say(`kūkulu: interrupted during the restand; ${begun ? `the begun halves rest${offered ? " and the offer stands" : ""}, so \`${HAND_ACT}\` resumes them and spends no lei` : `\`${HAND_ACT}\` picks up from where the house stands`}.`);
      return { code: 1, data: { ...base, ...spent, begun, landed: false, stopped: "raise", interrupted: true } };
    }
    ports.say(`kūkulu: the shim's restand answered ${raised}; the lines above name where it stopped, and \`${HAND_ACT}\` picks up from where the house stands${begun ? `; the lei's return stays spent, and the begun half waits for its landing: the next run resumes it and spends no lei (or land it by hand at ${head}: ${landCall})` : ""}.`);
    return { code: 1, data: { ...base, ...spent, begun, landed: false, stopped: "raise" } };
  }
  await readRan();
  // EVERY VESTED HANDOFF SAYS THE LINKS LEFT before the struck fire (operator ruling, 2026-12-03 late), counting this vest.
  if (keeperMove !== null && typeof r.remain === "number") {
    const left = Math.max(0, r.remain - 1);
    spent["remain"] = left;
    ports.say(`kūkulu: ${vestedRemainLine(left)}`);
  }
  if (!begun) return readAfter ? landWhatStands({ ...base, ...spent, begun: false, raised: true }) : kept({ code: 0, data: { ...base, ...spent, begun: false, raised: true } });
  return landAll(begunFaces, { ...base, ...spent });
}
