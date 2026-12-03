/**
 * living-lanes: WHICH LANES STILL LIVE, for the stage's stream ROOT (lar:///ha.ka.ba/kahua/memory/work/residue-pass, "a landed
 * lane's stream stops being a root"). A lane lives while it holds an open seat, or while no landed `lane-head/<lane>` fact
 * stands; it ends once its head reads landed (`ancestry=in-develop`, `about` naming its own branch or develop's landing merge) and every seat mirror it has stands
 * closed (`status=revoked`) with no seat of it open. The stream roots of an ended lane leave the profile's root, so the lane's
 * stream folds with it. A leaf: pure over the records a caller hands it, read beside `memory-aftermath-trigger`'s own landed and
 * done law, so the invitation and the root never disagree.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { entityOf } from "./stream-entries.js";

const ROOT = "lar:///ha.ka.ba/kahua/memory/";
const LANE_HEAD = `${ROOT}lane-head/`;
const SEAT = `${ROOT}seat/`;
const LANE = /^[a-z0-9][a-z0-9.-]{0,79}$/;

/** The records a lane's verdict reads: one record's fields by title, and the titles under a prefix. */
export interface LaneWorld {
  get(title: string): Readonly<Record<string, unknown>> | undefined;
  titles(prefix: string): string[];
}

const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v));

/** True while the lane lives: an open seat, or no landed head. */
export function laneLives(world: LaneWorld, lane: string): boolean {
  const head = world.get(`${LANE_HEAD}${lane}`);
  const about = text(head?.["about"]);
  const landed = LANE.test(lane) && text(head?.["ancestry"]) === "in-develop" && (new RegExp(`^spirit/${lane.replace(/\./g, "\\.")}@[a-f0-9]{40,64}$`).test(about) || /^develop@[a-f0-9]{7,64}$/.test(about));
  if (!landed) return true;
  const seats = world.titles(`${SEAT}${lane}/`).map((t) => text(world.get(t)?.["status"]));
  // A landed lane seated before the card wrote mirrors carries none; landed and seatless reads as ended.
  return seats.some((status) => status !== "revoked");
}

/** The input titles whose stream's lane lives; a title naming no stream stays (it names no lane to end). */
export function livingLanesOf(titles: readonly string[], fieldsOf: (title: string) => Readonly<Record<string, unknown>> | undefined, world: LaneWorld): string[] {
  const verdict = new Map<string, boolean>();
  return titles.filter((title) => {
    const stream = text(fieldsOf(title)?.["stream"]).trim();
    if (stream === "") return true;
    const lane = entityOf(stream);
    let lives = verdict.get(lane);
    if (lives === undefined) verdict.set(lane, lives = laneLives(world, lane));
    return lives;
  });
}
