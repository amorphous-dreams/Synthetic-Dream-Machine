/**
 * lane-founding — the one-change founding act: a lane's work record founds from its course item.
 *
 * The course row moves whole and verbatim into `work/<slug>` under its consumed-course heading and leaves the course in
 * the same act. Both records rest in one bag, and the store keeps one document per bag, so the ground lands the course without
 * the item and the work record with it as ONE change: both land or neither. Each record's base guards the change at its final
 * synchronous step (`FoundingGround.change` runs `guard` last): a record that moved since the read refuses `moved` naming it, and
 * both stay as they stood. The lane's touch log appends after the change lands.
 *
 * Isomorphic: the act reads and writes through a `FoundingGround`; the verb (`lane-found-verb.ts`) seats a ground over the working
 * bag's store, and a test seats one over a map.
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/work/lane-found
 */
import { FORGE_BRANCH, OLD_STAGE_ROOT, OLD_WORK_CLASS, stageTitleOf } from "@lararium/mesh/stage-roots";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { selectCourseRow } from "./lane-course-row.js";

/** The course as new writes name it; an old-era course record keeps its title and reads through `courseTitleOf`. */
export const COURSE = stageTitleOf("state/course");
const OLD_COURSE = `${OLD_STAGE_ROOT}state/course`;
export const SECTION = "The course row this lane consumed";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A forge lane's work record as new writes name it (`memory/forge/<slug>`). */
export const workTitleOf = (slug: string): string => `${FORGE_BRANCH}${slug}`;
const oldWorkTitleOf = (slug: string): string => `${OLD_WORK_CLASS}${slug}`;

/** A record as the ground reads it: its string fields and the hash that guards it. */
export interface FoundingRecord { readonly fields: Record<string, string>; readonly hash: string }

export interface FoundingGround {
  read(title: string): Promise<FoundingRecord | null>;
  /** The record as it stands this instant; no await between this read and the change it guards. */
  readNow(title: string): FoundingRecord | null;
  /** Land every put as ONE change; `guard` runs last, synchronously, and throws to land nothing. */
  change(puts: ReadonlyArray<{ readonly title: string; readonly fields: Record<string, string> }>, guard: () => void): Promise<void>;
  /** Log the landed titles in the lane's touch log. */
  touch(slug: string, titles: readonly string[]): Promise<void>;
}

export interface FoundingAsk { readonly slug: string; readonly lead: string; readonly preview?: boolean }

export interface FoundingAnswer {
  readonly decision: "founded" | "preview";
  readonly work: string;
  readonly course: string;
  readonly row: string;
  readonly created: boolean;
}

/** The work record's text with the consumed row set under its section. */
function workTextWith(standing: string | null, slug: string, row: string): string {
  const heading = `!! ${SECTION}\n`;
  if (standing === null) return `! ${slug}\n\n${heading}${row}`;
  const joined = standing.endsWith("\n") || standing === "" ? standing : `${standing}\n`;
  if (joined.includes(`\n${heading}`) || joined.startsWith(heading)) return `${joined}${row}`;
  return `${joined}\n${heading}${row}`;
}

export async function foundLane(ground: FoundingGround, ask: FoundingAsk): Promise<FoundingAnswer> {
  const { slug, lead } = ask;
  if (!SLUG.test(slug)) throw new VerbRefusal("slug-malformed", `slug-malformed: "${slug}" must read as lowercase words joined by hyphens (a work slug such as \`lane-found\`). Nothing moved.`);
  // DUAL READ: a record that stands under the prior root keeps its title and takes the edit in place; a new work record lands at the new one.
  const newCourse = await ground.read(COURSE);
  const oldCourse = newCourse === null ? await ground.read(OLD_COURSE) : null;
  const course = newCourse ?? oldCourse;
  const courseTitle = newCourse !== null ? COURSE : OLD_COURSE;
  if (course === null) throw new VerbRefusal("course-absent", `course-absent: ${COURSE} (or ${OLD_COURSE}) stands nowhere this face reads. Nothing moved.`);
  const newWork = await ground.read(workTitleOf(slug));
  const oldWork = newWork === null ? await ground.read(oldWorkTitleOf(slug)) : null;
  const standing = newWork ?? oldWork;
  const work = oldWork !== null ? oldWorkTitleOf(slug) : workTitleOf(slug);
  const picked = selectCourseRow(course.fields["text"] ?? "", lead);
  if ("refused" in picked) {
    throw new VerbRefusal(picked.refused, `${picked.refused}: the lead "${lead}" selects ${picked.count} top-level course items. ${picked.cure} Nothing moved.`);
  }
  const answer = { work, course: courseTitle, row: picked.row, created: standing === null } as const;
  if (ask.preview === true) return { decision: "preview", ...answer };
  const nextCourse = { ...course.fields, title: courseTitle, text: picked.rest };
  const nextWork = standing === null
    ? { title: work, tags: "work/question", text: workTextWith(null, slug, picked.row) }
    : { ...standing.fields, title: work, text: workTextWith(standing.fields["text"] ?? "", slug, picked.row) };
  const guard = (): void => {
    const nowCourse = ground.readNow(courseTitle);
    if (nowCourse?.hash !== course.hash) throw new VerbRefusal("moved", `moved: ${courseTitle} changed since you read it; read it again and name the lead once more. Nothing moved.`);
    const nowWork = ground.readNow(work);
    if ((nowWork?.hash ?? null) !== (standing?.hash ?? null)) throw new VerbRefusal("moved", `moved: ${work} changed since you read it; read it again and found once more. Nothing moved.`);
  };
  await ground.change([{ title: courseTitle, fields: nextCourse }, { title: work, fields: nextWork }], guard);
  await ground.touch(slug, [courseTitle, work]);
  return { decision: "founded", ...answer };
}
