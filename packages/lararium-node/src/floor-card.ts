/**
 * floor-card — THE FOUR DRIFTS, EACH BY ITS OWN WORD, AND THE ONE CARD THAT HOLDS THEM (floor-mu, slice S1).
 *
 * Four readings the house already computes share one word ("floor moved") in the speech; they move different layers and
 * carry different cures. This module names each by its own word and reads each into one tiddler:
 *
 *   · disk lag          — the checkout's `wikis/<slug>` files ahead of their wiki's working layer (the checkout watch's lag);
 *   · working ahead     — edits resting in a wiki's working layer, short of canon (no door counts it yet: it reads `unread`, by name);
 *   · seed offer        — the genesis bake ahead of the founding record, ratchet by ratchet (the seed's floor reads "the seed's floor");
 *   · shadow tally      — whether mounts read the floor's offering clean, boot by boot (`floor-shadow`).
 *
 * Canon carries no drift of its own: the vessel cuts the checkout's canon into the floor at each boot and on each hint, and the
 * live canon documents hold only edits above it (floor-design §1).
 *
 * A tiddler reads `level`, `drifts` or `unread` (never a zero it did not count), and carries the carriers it names, the heads it
 * read, and the exact `lares` line for the next act. `floorCardFor` folds the tiddlers into ONE state card per (vessel, Nexus):
 * deterministic bytes, so a second read of the same drifts changes nothing (the door answers `noop`), a new cause moves the
 * `floor-cause` field and re-arms it, and a level tiddler leaves the card (a zero reading voids its tiddler). It writes nothing: the
 * caller lands the card through the tiddler door, so the pressure from outside becomes a thing to act upon inside the wiki.
 *
 */
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { createHash } from "node:crypto";
import { ratchetsDiffer, type RatchetDifference, seedRatchetStances, seedStanceWords, SEED_HELD_NEXT, SEED_OFFER_NEXT } from "@lararium/mesh/genesis-compare";
import { type FloorShadowTally } from "@lararium/mesh/floor-shadow";
import { seedWhollyOnPin, type FoundingSeedTruth } from "./genesis-truths.js";

export const FLOOR_WORDS = ["disk lag", "working ahead", "seed offer", "shadow tally"] as const;
export type FloorWord = (typeof FLOOR_WORDS)[number];

/** `grain=` names: `lag` carries the disk lag and working ahead; each other grain carries its one drift. */
export const FLOOR_GRAINS = ["seed", "shadow", "lag", "all"] as const;
export type FloorGrain = (typeof FLOOR_GRAINS)[number];

export interface FloorDriftEntry {
  readonly word:     FloorWord;
  readonly grain:    Exclude<FloorGrain, "all">;
  readonly state:    "level" | "drifts" | "unread";
  /** How many things drift; null where the reading did not count. */
  readonly count:    number | null;
  readonly carriers: readonly string[];
  /** The heads this reading read: a floor manifest, a seed CID, the checkout workspaces. */
  readonly heads:    readonly string[];
  /** One line: what the tiddler reads, or why it reads unread. */
  readonly detail:   string;
  /** The exact `lares` line for the next act. */
  readonly next:     string;
  /** Whether `next` reads the drift (`read`) or moves a layer toward level (`cure`). */
  readonly act:      "read" | "cure";
  /** A stub tiddler S1 does not count yet: it prints, and stays out of the card's state fold. */
  readonly notCounted?: true;
}

/** The disk lag as the CLI reads it (its `HouseLag`, narrowed to what the tiddler weighs). */
export interface FloorLagInput {
  /** The checkout's `wikis/` dir the workspaces stand under; null where none stands. */
  readonly wikis:    string | null;
  readonly benches:  ReadonlyArray<{ readonly slug: string; readonly planned: readonly string[] }>;
  readonly benchLag: number;
}

export interface FloorDriftInputs {
  /** The seed (offered) against the founding record; null where none reads. */
  readonly seed:   FoundingSeedTruth | null;
  readonly seedWhy?: string | undefined;
  readonly shadow: FloorShadowTally | null;
  /** Why the shadow tally reads nowhere where it stands corrupt (a missing file reads null with no reason). */
  readonly shadowWhy?: string | undefined;
  /** The disk lag; `null` where it did not read, `undefined` where this reading holds none (the vessel's own answer). */
  readonly lag:    FloorLagInput | null | undefined;
  readonly lagWhy?: string | undefined;
}

/** The seed side speaks its floor by this name, so "the floor" names the canon floor alone. */
const seedRatchet = (r: RatchetDifference): string => `${r.ratchet === "floor" ? "the seed's floor" : r.ratchet} ${r.reading}`;

const named = (items: readonly string[], cap = 6): string => `${items.slice(0, cap).join(", ")}${items.length > cap ? `, … ${items.length - cap} more` : ""}`;

export const SEED_NEXT = "lares vessel floor seed";
export const SHADOW_NEXT = "lares vessel read";
export const LAG_NEXT = "lares vessel floor status grain=lag";
/** The cure: a worn face holding a writer's seat arms the checkout watch, whose pour lands each trailing carrier. */
export const LAG_CURE = "lares wear <N>";
export const WORKING_NEXT = "lares vessel floor status grain=lag";

/** Read the four drifts into their four tiddlers, in the house's fixed order. */
export function readFloorDrifts(input: FloorDriftInputs): FloorDriftEntry[] {
  const tiddlers: FloorDriftEntry[] = [];

  // disk lag
  if (input.lag === undefined || input.lag === null) {
    tiddlers.push({ word: "disk lag", grain: "lag", state: "unread", count: null, carriers: [], heads: [],
      detail: input.lag === null ? `unread (${input.lagWhy ?? "the disk lag read nowhere"})` : "unread (`lares vessel floor status` carries the disk lag)", next: LAG_NEXT, act: "read" });
  } else {
    const l = input.lag;
    const carriers = [...new Set(l.benches.flatMap((b) => b.planned))].sort();
    const count = l.benchLag;
    tiddlers.push({ word: "disk lag", grain: "lag", state: count > 0 ? "drifts" : "level", count, carriers, heads: ["checkout workspaces"],
      detail: count > 0 ? `${count} working layer carrier(s) trail the checkout's workspaces; the checkout watch pours them under a worn face that holds a writer's seat there` : l.wikis === null ? "no checkout workspace stands" : `the working layers stand level with ${l.wikis}`,
      next: count > 0 ? LAG_CURE : LAG_NEXT, act: count > 0 ? "cure" : "read" });
  }

  // working ahead
  tiddlers.push({ word: "working ahead", grain: "lag", state: "unread", count: null, carriers: [], heads: [],
    detail: "not yet counted (no door counts a wiki's working-layer edits ahead of canon; floor-mu names it a later slice)", next: WORKING_NEXT, act: "read", notCounted: true });

  // seed offer
  if (input.seed === null) {
    tiddlers.push({ word: "seed offer", grain: "seed", state: "unread", count: null, carriers: [], heads: [],
      detail: `unread (${input.seedWhy ?? "no seed reads here"})`, next: SEED_NEXT, act: "read" });
  } else {
    const moved = input.seed.ratchets.filter((r) => r.reading !== "same");
    // Each moved ratchet reads its stance (follow-lei S0): a skin, and a household's engine, wait as an offer the next boot follows;
    // a cadence Nexus's engine stays held behind its cadence.
    const stances = seedRatchetStances(input.seed.ratchets, { engineFollows: input.seed.engineFollows === true });
    // The pin's own reading: a pin carrying the whole seed (its skins, and its engine where the seed moved one) holds the offer
    // already, so the status names no offer. A cadence Nexus's pin carries the skins over the base's engine (the follow holds it
    // there), so only the held engine still reads as a drift then, never "a newer seed waits" for a follow already done.
    const onPin = seedWhollyOnPin(input.seed);
    const heldOnly = input.seed.onPin === true && !onPin;
    tiddlers.push({ word: "seed offer", grain: "seed", state: !onPin && ratchetsDiffer(input.seed.ratchets) ? "drifts" : "level", count: heldOnly ? 1 : moved.length,
      carriers: heldOnly ? ["engine"] : moved.map((r) => r.ratchet === "floor" ? "the seed's floor" : r.ratchet), heads: [`seed ${input.seed.cid}`],
      detail: moved.length > 0 && onPin ? `the pin already carries this seed; serving stands on the founding record because mounts read the floor beside it and move once the shadow reads it clean (${input.seed.ratchets.map(seedRatchet).join(" · ")} against the founding record, which never moves)`
        : heldOnly && input.seed.engineFollows === true ? `the pin already carries this seed's skins; its engine waits on the next boot's follow, pinned to the seed's engine CID (${input.seed.ratchets.map(seedRatchet).join(" · ")} against the founding record, which never moves)`
        : heldOnly ? `the pin already carries this seed's skins over the base's engine; the engine alone waits: ${seedStanceWords(stances.filter((s) => s.stance === "held (engine)"))} (${input.seed.ratchets.map(seedRatchet).join(" · ")} against the founding record, which never moves)`
        : moved.length > 0 ? `a newer seed waits: ${input.seed.ratchets.map(seedRatchet).join(" · ")}; the founding record keeps serving; ${seedStanceWords(stances)}` : "the seed offered stands same on every ratchet",
      next: onPin ? SEED_NEXT : (heldOnly && input.seed.engineFollows !== true) || (stances.length > 0 && stances.every((s) => s.stance === "held (engine)")) ? SEED_HELD_NEXT : stances.length > 0 ? SEED_OFFER_NEXT : SEED_NEXT, act: "read" });
  }

  // shadow tally: level needs at least one clean boot; a tally no boot read clean says nothing level
  const cur = input.shadow?.current ?? null;
  if (cur === null) {
    tiddlers.push({ word: "shadow tally", grain: "shadow", state: "unread", count: null, carriers: [], heads: [],
      detail: input.shadowWhy !== undefined ? `unread (the tally file reads corrupt: ${input.shadowWhy})` : input.shadow === null ? "unread (no boot has read the shadow tally yet)" : "unread (no boot read the current floor yet)", next: SHADOW_NEXT, act: "read" });
  } else {
    const fields = cur.firstMismatch ? cur.firstMismatch.moved.map((m) => m.field) : [];
    const state = cur.mismatchBoots > 0 ? "drifts" : cur.cleanBoots > 0 ? "level" : "unread";
    tiddlers.push({ word: "shadow tally", grain: "shadow", state, count: cur.mismatchBoots, carriers: fields,
      heads: cur.floor ? [`floor ${cur.floor}`] : [],
      detail: state === "drifts" ? `boots read a mismatch (${fields.join(", ")} moved)` : state === "level" ? `clean across ${cur.cleanBoots} boot(s), ${cur.unreadBoots} unread; the flip stays the operator's` : "unread (no boot read this floor clean yet)",
      next: SHADOW_NEXT, act: "read" });
  }
  return tiddlers;
}

/** Whether a grain names this tiddler. */
export const entryInGrain = (tiddler: FloorDriftEntry, grain: FloorGrain): boolean => grain === "all" || tiddler.grain === grain;

/** One tiddler as one line, by its own word: `seed offer         drifts  1  <detail> · next: <line>`. */
export function floorEntryLine(tiddler: FloorDriftEntry): string {
  const count = tiddler.count === null ? "-" : String(tiddler.count);
  const names = tiddler.carriers.length > 0 ? ` [${named(tiddler.carriers)}]` : "";
  return `  ${tiddler.word.padEnd(18)} ${tiddler.state.padEnd(7)} ${count.padStart(3)}  ${tiddler.detail}${names} · ${tiddler.act} with: ${tiddler.next}`;
}

/** The card a vessel keeps per Nexus: its title, fields and text, deterministic in the tiddlers. */
export interface FloorCard {
  readonly title:  string;
  readonly text:   string;
  readonly fields: Readonly<Record<string, string>>;
  /** The tiddlers the card names (the level ones leave it). */
  readonly tiddlers:   readonly FloorDriftEntry[];
}

const shortOf = (value: string): string => createHash("sha256").update(value).digest("hex").slice(0, 12);

/** The card's title: a memory stage state title (never canon's lares namespace), one per vessel and one more per Nexus a charter names. */
export const floorCardTitle = (vessel: string, nexus?: string): string =>
  stageTitleOf(`state/floor-${shortOf(vessel)}${nexus ? `-${shortOf(nexus)}` : ""}`);

const cell = (s: string): string => s.replace(/\|/g, "&#124;").replace(/\r?\n/g, " ");

/** Fold the tiddlers into the one card; level tiddlers leave it, unread tiddlers stay (never a zero it did not count). */
export function floorCardFor(tiddlers: readonly FloorDriftEntry[], who: { readonly vessel: string; readonly nexus?: string | undefined }): FloorCard {
  const standing = tiddlers.filter((r) => r.state !== "level" && r.notCounted !== true);
  const cause = shortOf(JSON.stringify(standing.map((r) => [r.word, r.state, r.count, r.carriers, r.heads])));
  const state = standing.some((r) => r.state === "drifts") ? "armed" : standing.length > 0 ? "unread" : "level";
  const title = floorCardTitle(who.vessel, who.nexus);
  const text = [
    `! floor.drift.reads`, "",
    state === "level" ? "Every drift this vessel reads stands level." : `This card names each drift by its own word, the carriers it reads, the heads it read, and the exact next \`lares\` line. A new cause re-arms it; a level reading voids its tiddler.`,
    ...(standing.length > 0 ? ["", "|!word |!state |!count |!carriers |!heads |!detail |!next |",
      ...standing.map((r) => `|${r.word} |${r.state} |${r.count ?? "-"} |${cell(named(r.carriers, 12))} |${cell(r.heads.join(", "))} |${cell(r.detail)} |${r.act} with \`${cell(r.next)}\` |`)] : []),
    "", "Not yet counted: working ahead (no door counts a wiki's working-layer edits ahead of canon).", "", "Read it again: `lares vessel floor status` (`grain=seed|shadow|lag|all`).", "",
  ].join("\n");
  return {
    title, text, tiddlers: standing,
    fields: { tags: "floor-card", "floor-state": state, "floor-cause": cause, "floor-vessel": shortOf(who.vessel), ...(who.nexus ? { "floor-nexus": shortOf(who.nexus) } : {}) },
  };
}
