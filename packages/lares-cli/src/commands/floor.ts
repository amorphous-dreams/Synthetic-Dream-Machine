/**
 * `lares vessel floor status [title=<title> file=<carrier>|cid=<envelope-cid>]|accept [<release-cid>]|seed [genesis=<dir>] [nexus=<aid>] [porch=<origin>]` — the vessel's pin on its Nexus's floor.
 * It rides the VESSEL door (the pin belongs to the vessel), never a top-level verb (the help's one-screen law).
 *
 * The VESSEL pins the floor (w26-floor-lane#/the-vessel-pin): one pin per (vessel, Nexus), in the vessel's control home.
 * `status` names the pinned release (or the genesis floor), the newest release the board shows, whether it descends from
 * the pin (a fast-forward) and whether a fork stands. `accept` fast-forwards along `prior` from the pin to the named
 * release, or the sole newest, verifying each one (the steward's seal, the cabal's approval, the epoch lineage); it refuses a
 * release that does not descend from the pin (`floor-not-descendant`) and refuses while two heads stand
 * (`floor-fork-unsettled`, naming both). Nothing accepts by itself. After an accept no island swaps its floor live, so each
 * live wiki raises the reboot-pending alert and the accepted floor mounts at the next boot. A seat session reads the status
 * and never accepts (`floor-needs-hand`).
 *
 * Both entries ride the store door (`floor-status`, `floor-accept`), so a standing vessel's own Repo answers.
 *
 * `seed [genesis=<dir>]` reads the seed a genesis dir offers (its CID and digests) beside the founding record's digests where
 * a house answers (`floor-status`), ratchet by ratchet; it moves nothing (`../seed-offered.ts`). The dir: `genesis=`, else the
 * one resolver's (`LAR_GENESIS`, the configured one, the root's, the shipped one), else the checkout's shipped genesis where
 * no house root stands. An image carries its genesis at `/app/genesis` (LAR_GENESIS), so inside a vessel this names the seed
 * the image offers; `json=true` carries `seed`, and `image=<digest>` prints the whole pūlama frame (`{"digest":…,"seed":…}`) as
 * the one stdout line, which the shim hands to `pulama-main image '<frame>'` unparsed (it wins over `json=true`). Where no house
 * answers (the one-shot image run at `up`), the founding record reads at boot.
 *
 * `status` prints both truths for every place (D1, shore recommendation 8): the founding record (the stored genesis island)
 * beside the seed (offered) and the floor pin, ratchet by ratchet. A place in no Nexus charter prints that part and names
 * the Nexus refusal on its own line; the read still answers.
 *
 * A seed the image offers needs no hand: a standing node vessel follows it by itself at that image's boot (`@lararium/node`
 * `seed-follow`), once per seed per Nexus, as a LOCAL FLOOR over the accept's base, and the boot that mounts it settles it (par
 * confirms it, else the prior lands back). The engine never follows that way, and the founding record never moves.
 *
 * `status title=<title> file=<carrier>` (or `cid=<envelope-cid>` in place of `file=`) asks THE SETTLE DOOR (`floor-settle`): it
 * holds until the house's canon source has followed a checkout write, the floor tiddler of the wiki the title's address names (the daemon's where hostless)
 * naming a floor whose record index carries the record at that envelope CID, and answers that floor. `file=` hashes the carrier
 * through the cut's own road (`carrierRecordCid`), and a file git tracks nowhere refuses by name, since no floor would ever list it. The entry's change event ends the hold, or this caller's leaving; no clock does.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/w26-floor-lane#/the-vessel-pin
 */
import { ratchetWords, ratchetsDiffer, type GenesisDigests, type RatchetDifference } from "@lararium/mesh/genesis-compare";
import { type FloorAcceptOutcome, type FloorStatus, type FloorMountMove, type FloorSettle } from "@lararium/mesh/floor-pin";
import { FloorRefused, FLOOR_GRAINS, seedWhollyOnPin, type FoundingSeedTruth, floorCardFor, floorEntryLine, readFloorDrifts, entryInGrain, type FloorCard, type FloorDriftEntry, type FloorGrain, type FloorLagInput } from "@lararium/node";
import { emit, exitFor } from "../render.js";
import { boundParams } from "../line-bind.js";
import { storeVerb, storeFailure } from "../store-door.js";
import { runVerb } from "../verb-call.js";
import { readVerbOutcome } from "../verb-result.js";
import { vesselDid } from "../env.js";
import { readHouseLag } from "../floor-lag.js";
import type { ParsedArgs } from "../parse-args.js";
import { HouseRootUnnamed, resolveGenesis } from "@lararium/node";
import { repoRoot } from "@lararium/mesh/node";
import { existsSync, readFileSync } from "node:fs";
import { carrierRecordCid, checkoutTracking, type CarrierTracking } from "@lararium/node";
import { larBootstrapPath, larGenesisDir } from "../env.js";
import { udsAlive } from "../local-connector.js";
import { floorSeedRead, foundingRecordFromStatus, type FloorSeedRead } from "../seed-offered.js";

const short = (cid: string | null | undefined): string => (cid ? `${cid.slice(0, 16)}…` : "(genesis floor)");

/** What the floor-status entry answers: the Nexus part where a charter stands, and both truths always. */
export type FloorStatusOutput = Partial<FloorStatus> & {
  readonly genesis?: {
    readonly record: GenesisDigests;
    readonly seed: FoundingSeedTruth | null;
    readonly floorPin: { readonly manifestCid: string; readonly ratchets: readonly RatchetDifference[] } | null;
    readonly line: string;
    readonly unread?: string;
  };
  readonly nexusRefused?: { readonly refusal: string; readonly message: string };
  /** The four drifts, each by its own word (`@lararium/node` floor-card). */
  readonly drifts?: readonly FloorDriftEntry[];
  /** The one card the read refreshed in the daemon wiki's working layer. */
  readonly card?: FloorCardReceipt;
};

/** What the card's write answered: its title and the door's decision (`put`, `noop`, or `unwritten` with the reason). */
export interface FloorCardReceipt { readonly title: string; readonly decision: string; readonly state: string; readonly why?: string }

/** The seed side speaks its floor by this name, so "the floor" names the canon floor alone. */
const seedWords = (rs: readonly RatchetDifference[]): string => rs.map((r) => `${r.ratchet === "floor" ? "the seed's floor" : r.ratchet} ${r.reading}`).join(" · ");

/** One line per drift, by its own word. */
function driftEntryLines(s: FloorStatusOutput, grain: FloorGrain): string[] {
  return (s.drifts ?? []).filter((r) => entryInGrain(r, grain)).map(floorEntryLine);
}

/** The human lines of `floor status`: both truths, then the Nexus part or its refusal by name. */
export function floorStatusLines(s: FloorStatusOutput, grain: FloorGrain = "all"): string[] {
  const lines: string[] = [s.nexus !== undefined ? `floor status · nexus ${s.nexus}` : "floor status"];
  if (grain !== "all") return [...lines, ...driftEntryLines(s, grain)];
  const g = s.genesis;
  if (g?.unread !== undefined) lines.push(`  founding record: unread here (${g.unread})`);
  else if (g) {
    const d = (v: string | null) => v ?? "absent";
    lines.push(`  founding record: engine ${d(g.record.engine)} · grammar ${d(g.record.grammar)} · lararium ${d(g.record.lararium)} · plugins ${d(g.record.plugins)} · floor ${d(g.record.floor)}`);
    lines.push(g.seed === null
      ? "  seed (offered):  none reads"
      : ratchetsDiffer(g.seed.ratchets) && seedWhollyOnPin(g.seed)
        ? `  seed (offered):  ${g.seed.cid} — the pin already carries this seed; serving stands on the founding record because mounts read the floor beside it`
      // A household's pin carrying the skins and not yet the engine waits on the next boot's follow; a cadence Nexus's follow holds
      // the engine at the base's own and carries the skins all the same, so its pin waits on the engine alone.
      : ratchetsDiffer(g.seed.ratchets) && g.seed.onPin === true && g.seed.engineFollows === true
        ? `  seed (offered):  ${g.seed.cid} — the pin already carries this seed's skins; its engine waits on the next boot's follow, pinned to the seed's engine CID (${seedWords(g.seed.ratchets)})`
      : ratchetsDiffer(g.seed.ratchets) && g.seed.onPin === true
        ? `  seed (offered):  ${g.seed.cid} — the pin already carries this seed's skins over the base's engine; the engine alone stays held behind this Nexus's cadence (${seedWords(g.seed.ratchets)})`
      : ratchetsDiffer(g.seed.ratchets)
        ? `  seed (offered):  ${g.seed.cid} — a newer seed waits: ${seedWords(g.seed.ratchets)}; the founding record keeps serving`
        : `  seed (offered):  ${g.seed.cid} — same on every ratchet`);
    lines.push(g.floorPin !== null
      ? `  floor pin:       ${g.floorPin.manifestCid} — ${ratchetWords(g.floorPin.ratchets)}`
      : s.nexusRefused
        ? "  floor pin:       none (no Nexus charter; the founding record's genesis floor serves)"
        : `  floor pin:       ${s.pinned?.manifest ?? "?"} — its manifest does not read from this vessel's CAS`);
  }
  lines.push(...driftEntryLines(s, "all"));
  if (s.card) lines.push(`  card:            ${s.card.title} (${s.card.decision}${s.card.why ? `: ${s.card.why}` : ""})`);
  if (s.nexusRefused) {
    lines.push(`  nexus:           refused ${s.nexusRefused.refusal} — ${s.nexusRefused.message}`);
    return lines;
  }
  if (s.pinned) {
    // A LOCAL FLOOR names itself (floor.road.reads-whole): its base, the seed it carries and whether a boot's par confirmed it; read
    // bare, a staged adoption printed as "(genesis floor) … (accepted)" and hid that a follow moved it.
    const l = s.pinned.local;
    const local = l ? `  local floor over ${short(l.base)} · seed ${short(l.receipt)} · ${l.state === "staged" ? "staged (the next boot that mounts it settles it: par confirms, else the prior lands back)" : "confirmed"}` : "";
    lines.push(`  pinned:  ${short(s.pinned.release)}  floor ${short(s.pinned.manifest)}  (${s.pinSource})${local}`);
  }
  if (s.fork) lines.push(`  FORK:    ${s.fork.join(" · ")} — the cabal settles it; no accept moves until then`);
  else if (s.newest === null || s.newest === undefined) lines.push("  newest:  no release counts on the board");
  else lines.push(`  newest:  ${short(s.newest)}  ${s.newest === s.pinned?.release ? "(the pin)" : s.descends ? `fast-forward over ${s.path?.length ?? 0} release(s)` : "does NOT descend from the pin"}`);
  if (s.refused && s.refused.length > 0) lines.push(`  set aside: ${s.refused.map((r) => `${short(r.keyCid)} ${r.reason}`).join(", ")}`);
  return lines;
}

/** The human lines of `floor seed`: the seed (offered) with its CID and dir, then the founding record or why none reads. */
export function floorSeedLines(r: FloorSeedRead): string[] {
  if (r.offered === null) return ["floor seed", `  seed (offered):  none reads at ${r.genesis}`];
  const d = (v: string | null) => v ?? "absent";
  const o = r.offered.digests;
  const lines = ["floor seed", `  seed (offered):  ${r.offered.cid} at ${r.genesis}`,
    `  seed digests:    engine ${d(o.engine)} · grammar ${d(o.grammar)} · lararium ${d(o.lararium)} · plugins ${d(o.plugins)} · floor ${d(o.floor)}`];
  if (r.noHouse === true) lines.push("  founding record: reads at boot (no house answers here)");
  else if (r.offer === null) lines.push(`  founding record: unread here (${r.recordUnread ?? "no house answers"})`);
  else {
    const g = r.offer.record;
    lines.push(`  founding record: engine ${d(g.engine)} · grammar ${d(g.grammar)} · lararium ${d(g.lararium)} · plugins ${d(g.plugins)} · floor ${d(g.floor)}`);
  }
  lines.push(`  ${r.seed}`);
  return lines;
}

/** The genesis dir `floor seed` reads: the named one, else the one resolver's, else the checkout's shipped genesis. */
function floorSeedDir(args: ParsedArgs): string {
  const named = args.options["genesis"];
  if (named !== undefined && named.trim() !== "") return named;
  try { return larGenesisDir(); }
  catch (err) {
    if (!(err instanceof HouseRootUnnamed)) throw err;
    return resolveGenesis({ explicit: process.env["LAR_GENESIS"], corpusRoot: repoRoot, shippedRoot: repoRoot }).dir;
  }
}

/**
 * Does a house answer here? A daemon on the socket, or a vessel founded under the root (its bootstrap stands). The one-shot
 * image run at `up` holds neither, and the store door then opens nothing: the founding record reads at boot.
 */
async function houseAnswers(): Promise<boolean> {
  if (await udsAlive()) return true;
  try { return existsSync(larBootstrapPath()); }
  catch (err) { if (err instanceof HouseRootUnnamed) return false; throw err; }
}

/** `floor seed`: the read and its answer; the founding record reads through the store door, and its failure only names why. */
async function cmdFloorSeed(args: ParsedArgs): Promise<number> {
  // `image=<digest>`: the one stdout line becomes the whole pūlama frame, so a shim passes it straight on with no JSON in
  // shell. It wins over `json=true`: the frame IS the machine line, and the envelope would only wrap what the shim hands on.
  const image = args.options["image"];
  if (image !== undefined && image.trim() === "") {
    emit(args, { ok: false, error: { code: "usage", message: "floor seed image= names the image digest the frame carries" }, human: () => console.error("lares vessel floor seed: image= takes the image digest (`image=<digest>`)") });
    return 2;
  }
  const read = await floorSeedRead({
    genesisDir: floorSeedDir(args),
    record: async () => {
      if (!(await houseAnswers())) return { noHouse: true };
      try { return foundingRecordFromStatus((await storeVerb("floor-status", {})).output, "the house answers no founding record"); }
      catch (err) { return { unread: (err instanceof Error ? err.message : String(err)).replace(/[\r\n]+/g, " ").trim() || "no house answers" }; }
    },
  });
  if (image !== undefined) {
    process.stdout.write(JSON.stringify({ digest: image.trim(), seed: read.seed }) + "\n");
    return 0;
  }
  emit(args, { ok: true, data: { ...read }, human: () => { for (const line of floorSeedLines(read)) console.log(line); } });
  return 0;
}

/** The doors `floor status` reads and writes through: the vessel's status, the disk lag, the card's landing. */
export interface FloorDoors {
  status(common: Record<string, unknown>): Promise<Record<string, unknown>>;
  lag(): Promise<{ readonly lag: FloorLagInput | null; readonly why?: string }>;
  vessel(): Promise<string>;
  putCard(card: FloorCard): Promise<{ readonly decision: string; readonly why?: string }>;
}

/** Where the card lands unwritten, the cure rides the reason: a vessel standing, then the read again. */
const UNWRITTEN_CURE = "stand the vessel with `lares vessel stand`, then read again with `lares vessel floor status`";
const unwritten = (why: string): { decision: string; why: string } => ({ decision: "unwritten", why: `${why}; ${UNWRITTEN_CURE}` });

/** Land the card in the worn face's daemon wiki working layer through the tiddler door, as any hand's put would. */
async function putCardLive(card: FloorCard): Promise<{ decision: string; why?: string }> {
  let out;
  try { out = readVerbOutcome(await runVerb("tiddler-put", { recipe: "default", title: card.title, text: card.text, fields: card.fields }, await vesselDid())); }
  catch (e) { return unwritten((e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim()); }
  // AN OWED CARD LANDED IN THE VESSEL'S MEMORY AND WAITS ON A SESSION'S SEAL: the reason names that wait, never a vessel to stand.
  if (out.code === "owed") return { decision: "owed", why: out.error ?? "owed: the card's save rests on no disk yet" };
  return out.ok ? { decision: String(out.output["decision"] ?? "put") } : unwritten(out.error ?? "the door refused and named no reason");
}

export const LIVE_FLOOR_DOORS: FloorDoors = {
  status: async (common) => (await storeVerb("floor-status", common)).output,
  lag: async () => {
    try { return { lag: await readHouseLag() }; }
    catch (e) { return { lag: null, why: `the disk lag faulted: ${(e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim()}` }; }
  },
  vessel: () => vesselDid(),
  putCard: putCardLive,
};

/**
 * THE ONE READING: the four drifts into their four entries, and the one card they refresh. The vessel answers seed and shadow;
 * this door adds the disk lag (the disk lives here). The card write never fails the read: a door that refuses leaves `unwritten`
 * with its reason, and the entries still print.
 */
export async function readFloorStatus(common: Record<string, unknown>, doors: FloorDoors): Promise<FloorStatusOutput> {
  const output = await doors.status(common);
  if (typeof output["refused"] === "string") throw new FloorRefused(String(output["refusal"] ?? "floor-status-refused"), output["refused"]);
  const s = output as unknown as FloorStatusOutput;
  const lag = await doors.lag();
  const entries = readFloorDrifts({
    seed: s.genesis?.seed ?? null, ...(s.genesis?.unread !== undefined ? { seedWhy: `the founding record reads unread here (${s.genesis.unread})` } : {}),
    shadow: (output["floorShadow"] ?? null) as never, ...(typeof output["floorShadowWhy"] === "string" ? { shadowWhy: output["floorShadowWhy"] } : {}), lag: lag.lag, ...(lag.why !== undefined ? { lagWhy: lag.why } : {}),
  });
  const card = floorCardFor(entries, { vessel: await doors.vessel(), ...(s.nexus !== undefined ? { nexus: s.nexus } : {}) });
  const put = await doors.putCard(card).catch((e: unknown) => unwritten((e instanceof Error ? e.message : String(e)).replace(/[\r\n]+/g, " ").trim()));
  return { ...s, drifts: entries, card: { title: card.title, decision: put.decision, state: card.fields["floor-state"] ?? "level", ...("why" in put && put.why ? { why: put.why } : {}) } };
}

/** The island entries a moved floor rewrote: each island swaps itself on the floor document's change. */
function swappedNote(swapped: readonly FloorMountMove[] | undefined): string {
  if (!swapped?.length) return "";
  return ` (island floor tiddlers moved: ${swapped.map((s) => s.slug).join(", ")}; each island swaps on the floor document's change)`;
}

/** Which files a checkout's git never tracked; no house pool stands apart here, since the caller names one canon file. */
const CHECKOUT_TRACKING: CarrierTracking = checkoutTracking(() => null);

/** What the settle door asks, off `status`'s args: the title, the envelope CID (`cid=`, else hashed off `file=`), and the recipe. */
export function floorSettleAsk(options: Readonly<Record<string, unknown>>, read: (path: string) => string = (path) => readFileSync(path, "utf8"), tracking: CarrierTracking = CHECKOUT_TRACKING):
  { readonly title: string; readonly cid: string; readonly recipe?: string } | { readonly usage: string } {
  const title = options["title"];
  if (typeof title !== "string" || !title) return { usage: "the settle door names the record with title=<title>" };
  const named = options["cid"], file = options["file"];
  if ((typeof named === "string") === (typeof file === "string")) return { usage: "the settle door names the record's bytes with one of file=<carrier> or cid=<envelope-cid>" };
  const cid = typeof named === "string" ? named : carrierRecordCid(read(file as string), title);
  if (cid === null) return { usage: `${String(file)} declares no record titled ${title}` };
  // THE FLOOR LISTS CANON AS GIT TRACKS IT, so a file git never heard of reaches no floor and a hold on it would never end.
  const tracked = typeof file === "string" ? tracking(file) : null;
  if (tracked !== null && "untracked" in tracked && tracked.untracked.length > 0) {
    return { usage: `git tracks no ${String(file)} yet, and the floor lists canon as git tracks it: run \`git add ${String(file)}\` in that checkout, then ask again` };
  }
  const recipe = options["recipe"];
  return { title, cid, ...(typeof recipe === "string" && recipe ? { recipe } : {}) };
}

/** The human line of a settle answer: the floor that carries the record, or the hold's end without one. */
export function floorSettledLine(title: string, r: FloorSettle): string {
  return r.settled
    ? `floor status → SETTLED: the floor ${r.floor} carries ${title}`
    : `floor status → WITHDRAWN: the hold on ${title} ended before a floor carried it`;
}

/** The settle door's words with the wiki its title names read off it: `lar://lararium/…` follows that recipe's mount, a hostless title the daemon's. */
export async function foldedSettle(options: Readonly<Record<string, unknown>>, bind: typeof boundParams = boundParams): Promise<Readonly<Record<string, unknown>>> {
  const title = options["title"];
  if (typeof title !== "string" || !/^(?:[a-z][a-z0-9-]*:)*lar:\/\/[^/]|^(?:[a-z][a-z0-9-]*:)+lar:/i.test(title.trim())) return options;
  const bound = await bind(["vessel", "floor"], { step: "status", title });
  if (bound === null) throw new FloorRefused("address-out-of-reach", `address-out-of-reach: title=${title} names no wiki this house reaches`);
  const { recipe: _recipe, ...rest } = options;
  const wiki = bound["recipe"];
  return { ...rest, title: bound["title"], ...(typeof wiki === "string" && wiki !== "default" ? { recipe: wiki } : {}) };
}

async function cmdFloorSettleRead(args: ParsedArgs, common: Record<string, unknown>): Promise<number> {
  const ask = floorSettleAsk(await foldedSettle(args.options));
  if ("usage" in ask) {
    emit(args, { ok: false, error: { code: "usage", message: ask.usage }, human: () => console.error(`lares vessel floor status: ${ask.usage}`) });
    return 2;
  }
  const { output } = await storeVerb("floor-settle", { ...common, ...ask });
  if (typeof output["refused"] === "string") throw new FloorRefused(String(output["refusal"] ?? "floor-settle-refused"), output["refused"]);
  const r = output as unknown as FloorSettle;
  emit(args, { ok: r.settled, data: { ...r, title: ask.title, cid: ask.cid }, ...(r.settled ? {} : { error: { code: "floor-settle-withdrawn", message: floorSettledLine(ask.title, r) } }),
    human: () => console.log(floorSettledLine(ask.title, r)) });
  return r.settled ? 0 : 1;
}

export async function cmdFloor(args: ParsedArgs, doors: FloorDoors = LIVE_FLOOR_DOORS): Promise<number> {
  const act = args.positional[0];
  if (act === "seed") return cmdFloorSeed(args);
  if (act !== "status" && act !== "accept") {
    emit(args, { ok: false, error: { code: "usage", message: "vessel floor takes status, accept or seed" }, human: () => console.error("lares vessel floor: name `status`, `accept [<release-cid>]` or `seed [genesis=<dir>]`") });
    return 2;
  }
  const common = {
    ...(args.options["nexus"] !== undefined ? { aid: args.options["nexus"] } : {}),
    ...(args.options["porch"] !== undefined ? { porch: args.options["porch"] } : {}),
  };
  try {
    if (act === "status" && args.options["title"] !== undefined) return await cmdFloorSettleRead(args, common);
    if (act === "status") {
      const grain = (args.options["grain"] ?? "all") as FloorGrain;
      if (!(FLOOR_GRAINS as readonly string[]).includes(grain)) {
        emit(args, { ok: false, error: { code: "usage", message: `grain= names one of ${FLOOR_GRAINS.join(" | ")}` }, human: () => console.error(`lares vessel floor status: grain= names one of ${FLOOR_GRAINS.join(" | ")} (got "${grain}")`) });
        return 2;
      }
      const s = await readFloorStatus(common, doors);
      emit(args, {
        ok: true, data: { ...s, ...(s.drifts ? { drifts: s.drifts.filter((r) => entryInGrain(r, grain)) } : {}) },
        human: () => { for (const line of floorStatusLines(s, grain)) console.log(line); },
      });
      return 0;
    }
    const target = args.positional[1];
    const { output } = await storeVerb("floor-accept", { ...common, ...(target !== undefined ? { release: target } : {}) });
    if (typeof output["refused"] === "string") throw new FloorRefused(String(output["refusal"] ?? "floor-accept-refused"), output["refused"]);
    const r = output as unknown as FloorAcceptOutcome & { swapped?: readonly FloorMountMove[] };
    if (!r.ok) throw new FloorRefused(r.refusal, `${r.refusal}: ${r.detail}`);
    emit(args, {
      ok: true, data: { ...r },
      human: () => {
        if (!r.moved) { console.log(`floor accept → HELD: the pin already names ${short(r.pin.release)}; nothing lands`); return; }
        console.log(`floor accept → PINNED ${r.pin.release}`);
        console.log(`  from:     ${short(r.prior.release)}`);
        console.log(`  walked:   ${r.path.map(short).join(" → ")}`);
        console.log(`  floor:    ${r.pin.manifest} (${r.staged.length} blob(s) staged in this vessel's CAS)`);
        if (r.remount?.act === "alert") console.log(`  remount:  ${r.remount.why}`);
        else if (r.remount?.act === "swap-live") console.log(`  remount:  the floor swaps live${swappedNote(r.swapped)}`);
      },
    });
    return 0;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const failure = storeFailure(err, err instanceof FloorRefused ? err.refusal : "error");
    emit(args, { ok: false, error: failure, human: () => console.error(`lares vessel floor ${act}: ${msg}`) });
    return exitFor(failure.code);
  }
}
