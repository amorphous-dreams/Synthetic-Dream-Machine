/**
 * course-leaving — the one-change act by which a course item leaves the course as it becomes a spirit's work.
 *
 * OM FOUNDS WITH INTENT (lar:///ha.ka.ba/memory/rulings/om-founds-with-intent): `lares spirit om <pet> intent='<words>'` founds the
 * shrine and seeds its `#/intent` with the words; where those words lead with a course item's title (`''Title.''`), the item
 * leaves `state/course` in that act. The title keys the item, never a clock. The act reads the course, cuts the one item the title
 * answers (`course-item.ts`), and lands the course without it as ONE guarded change: the course's base guards the write at its
 * final synchronous step, so a course that moved since the read refuses `moved` and stays as it stood. A title no item answers
 * leaves the course whole and answers `absent`: an intent that names no course item founds a spirit alone.
 *
 * Isomorphic: the act reads and writes through a `CourseGround`; the verb (`course-leave-verb.ts`) seats a ground over the working
 * bag's store, and a test seats one over a map.
 *
 * DAM: no clock, no state; writes only through its ground's `put`, which the verb rides on the bag's own store.
 */
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { selectCourseItem } from "./course-item.js";

export const COURSE = stageTitleOf("state/course");

/** A record as the ground reads it: its string fields and the hash that guards it. */
export interface CourseRecord { readonly fields: Record<string, string>; readonly hash: string }

export interface CourseGround {
  read(title: string): Promise<CourseRecord | null>;
  /** The record as it stands this instant; no await between this read and the change it guards. */
  readNow(title: string): CourseRecord | null;
  /** Land the course record's new fields through the bag's own store; `guard` runs last, synchronously, and throws to land nothing. */
  put(course: { readonly title: string; readonly fields: Record<string, string> }, guard: () => void): Promise<void>;
}

export interface CourseLeaveAsk { readonly title: string; readonly preview?: boolean }

export interface CourseLeaveAnswer {
  /** `left`: the item left the course · `preview`: it would leave, nothing landed · `absent`: no item carries the title. */
  readonly decision: "left" | "preview" | "absent";
  readonly course: string;
  readonly title: string;
  /** The item's words as they stood in the course; empty where none answered. */
  readonly entry: string;
}

export async function leaveCourse(ground: CourseGround, ask: CourseLeaveAsk): Promise<CourseLeaveAnswer> {
  const title = ask.title.trim();
  if (title === "") throw new VerbRefusal("fields-malformed", "fields-malformed: course-leave names the course item by its title: `title=<the item's bold title>`. Nothing moved.");
  const course = await ground.read(COURSE);
  if (course === null) return { decision: "absent", course: COURSE, title, entry: "" };
  const picked = selectCourseItem(course.fields["text"] ?? "", title);
  if ("refused" in picked) {
    if (picked.refused === "entry-absent") return { decision: "absent", course: COURSE, title, entry: "" };
    throw new VerbRefusal(picked.refused, `${picked.refused}: the title "${title}" answers ${picked.count} top-level course items. ${picked.cure} Nothing moved.`);
  }
  if (ask.preview === true) return { decision: "preview", course: COURSE, title, entry: picked.entry };
  const guard = (): void => {
    if (ground.readNow(COURSE)?.hash !== course.hash) throw new VerbRefusal("moved", `moved: ${COURSE} changed since you read it, so the item stays in the course. Nothing moved.`);
  };
  await ground.put({ title: COURSE, fields: { ...course.fields, title: COURSE, text: picked.rest } }, guard);
  return { decision: "left", course: COURSE, title, entry: picked.entry };
}
