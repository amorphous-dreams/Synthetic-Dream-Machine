/**
 * living-lanes: WHICH LANES STILL LIVE, for the stage's stream ROOT (a landed
 * lane's stream stops being a root). A lane lives while it holds an open seat, or while no landed `lane-head/<lane>` fact
 * stands; it ends once its head reads landed (`ancestry=in-develop`, `about` naming its own branch or develop's landing merge) and every seat mirror it has stands
 * closed (`status=revoked`) with no seat of it open. The stream roots of an ended lane leave the profile's root, so the lane's
 * stream folds with it. A leaf: pure over the records a caller hands it, read beside `memory-aftermath-trigger`'s own landed and
 * done law, so the invitation and the root never disagree.
 *
 * Meme: lar:///ha.ka.ba/lares/docs/pono/working-memory-stage
 */
import { STAGE_ROOT } from "@lararium/mesh/stage-roots";

const ROOT = STAGE_ROOT;
const LANE_HEAD = `${ROOT}lane-head/`;
const SEAT = `${ROOT}seat/`;
const LANE = /^[a-z0-9][a-z0-9.-]{0,79}$/;

/** The records a lane's verdict reads: one record's fields by title, and the titles under a prefix. */
export interface LaneWorld {
  get(title: string): Readonly<Record<string, unknown>> | undefined;
  titles(prefix: string): string[];
}

const text = (v: unknown): string => (typeof v === "string" ? v : Array.isArray(v) ? v.join(" ") : v == null ? "" : String(v));

/**
 * THE ONE LANDING-FACT READER. A lane's `lane-head/<lane>` fact reads landed where its `ancestry` holds `in-develop` and its
 * `about` names a head of the lane's own: an arm's bench branch (`bench/<lane>/<bearing>@<sha>`, the crest the forge writes once
 * the arm's head reads inside develop), the lane's old branch (`spirit/<lane>@<sha>`) or, once the branch has gone, develop's
 * landing merge (`develop@<sha>`); every reader of the fact asks here, so the shape and the check never part.
 */
export function laneLanded(head: Readonly<Record<string, unknown>> | undefined, lane: string): boolean {
  if (!LANE.test(lane) || text(head?.["ancestry"]) !== "in-develop") return false;
  const own = lane.replace(/\./g, "\\.");
  return new RegExp(`^(bench/${own}/[a-z0-9][a-z0-9.-]{0,159}|spirit/${own}|develop)@[a-f0-9]{40,64}$`).test(text(head?.["about"]));
}

/** The arm heads a landed fact names: its `about`, and each `arms` entry (one `bench/<lane>/<bearing>@<sha>` per landed arm). */
export function laneHeadsNamed(head: Readonly<Record<string, unknown>> | undefined): string[] {
  return [text(head?.["about"]), ...text(head?.["arms"]).split(/\s+/)].filter((h) => h !== "");
}

/** True while the lane lives: an open seat, or no landed head. */
export function laneLives(world: LaneWorld, lane: string): boolean {
  if (!laneLanded(world.get(`${LANE_HEAD}${lane}`), lane)) return true;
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
    const lane = stream;
    let lives = verdict.get(lane);
    if (lives === undefined) verdict.set(lane, lives = laneLives(world, lane));
    return lives;
  });
}
