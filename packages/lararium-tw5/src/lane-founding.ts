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
import { FORGE_BRANCH, stageTitleOf } from "@lararium/mesh/stage-roots";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { selectCourseRow } from "./lane-course-row.js";

export const COURSE = stageTitleOf("state/course");
export const SECTION = "The course row this lane consumed";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const workTitleOf = (slug: string): string => `${FORGE_BRANCH}${slug}`;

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
  const work = workTitleOf(slug);
  const course = await ground.read(COURSE);
  if (course === null) throw new VerbRefusal("course-absent", `course-absent: ${COURSE} stands nowhere this face reads. Nothing moved.`);
  const standing = await ground.read(work);
  const picked = selectCourseRow(course.fields["text"] ?? "", lead);
  if ("refused" in picked) {
    throw new VerbRefusal(picked.refused, `${picked.refused}: the lead "${lead}" selects ${picked.count} top-level course items. ${picked.cure} Nothing moved.`);
  }
  const answer = { work, course: COURSE, row: picked.row, created: standing === null } as const;
  if (ask.preview === true) return { decision: "preview", ...answer };
  const nextCourse = { ...course.fields, title: COURSE, text: picked.rest };
  const nextWork = standing === null
    ? { title: work, tags: "work/question", text: workTextWith(null, slug, picked.row) }
    : { ...standing.fields, title: work, text: workTextWith(standing.fields["text"] ?? "", slug, picked.row) };
  const guard = (): void => {
    const nowCourse = ground.readNow(COURSE);
    if (nowCourse?.hash !== course.hash) throw new VerbRefusal("moved", `moved: ${COURSE} changed since you read it; read it again and name the lead once more. Nothing moved.`);
    const nowWork = ground.readNow(work);
    if ((nowWork?.hash ?? null) !== (standing?.hash ?? null)) throw new VerbRefusal("moved", `moved: ${work} changed since you read it; read it again and found once more. Nothing moved.`);
  };
  await ground.change([{ title: COURSE, fields: nextCourse }, { title: work, fields: nextWork }], guard);
  await ground.touch(slug, [COURSE, work]);
  return { decision: "founded", ...answer };
}
