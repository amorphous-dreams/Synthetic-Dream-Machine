/**
 * lane-founding — the one-change founding act: a course item lands in its Spirit's shrine as the work that drives it.
 *
 * THE WORK DRIVES FROM THE SHRINE (lar:///ha.ka.ba/lares/api/pono/weave#/work-drives; spirit-circle#/one-circle burns a mandate
 * record apart from the shrine): the course entry moves whole and verbatim into `shrine/spirit/<slug>#/work-drives` and leaves the
 * course in the same act, so its numbered lines stand as the open acts om reads at each wake. The shrine already stands (a hand
 * trues it before any wake); the act refuses `shrine-absent` where none answers. Both records rest in one bag, and the store keeps
 * one document per bag, so the ground lands the course without the item and the shrine with it as ONE change: both land or
 * neither. The course's base guards the change at its final synchronous step (`FoundingGround.change` runs `guard` last), the
 * shrine's canonical hash guards its family: a record that moved since the read refuses `moved` naming it, and both stay as they
 * stood. The lane's touch log appends after the change lands.
 *
 * Isomorphic: the act reads and writes through a `FoundingGround`; the verb (`lane-found-verb.ts`) seats a ground over the working
 * bag's store, and a test seats one over a map.
 *
 */
import { FRAME_MARKS } from "@lararium/memetic-frame";
import { ACT_CLOSED, actHeadingOf, actSlugOf, spiritOf, workSlotActs, WORK_SLOT } from "@lararium/mesh/spirit-stack";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { selectCourseEntry } from "./lane-course-entry.js";

export const COURSE = stageTitleOf("state/course");
/** The heading the work slot opens on where the act founds it. */
export const SECTION = "The course entries this Spirit carries";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A record as the ground reads it: its string fields and the hash that guards it. */
export interface FoundingRecord { readonly fields: Record<string, string>; readonly hash: string }
/** A shrine as the ground reads it: the carrier whole as text, and the canonical hash a writer hands back as its base. */
export interface FoundingShrine { readonly text: string; readonly hash: string }

export interface FoundingGround {
  read(title: string): Promise<FoundingRecord | null>;
  /** The record as it stands this instant; no await between this read and the change it guards. */
  readNow(title: string): FoundingRecord | null;
  /** The shrine whole; null where no carrier stands at the address. */
  readShrine(uri: string): Promise<FoundingShrine | null>;
  /**
   * Land the course record and the shrine's new text as ONE change. The ground refuses `moved` naming the shrine where its family
   * moved past `baseHash`; `guard` runs last, synchronously, and throws to land nothing.
   */
  change(course: { readonly title: string; readonly fields: Record<string, string> }, shrine: { readonly uri: string; readonly text: string; readonly baseHash: string }, guard: () => void): Promise<void>;
  /** Log the landed titles in the lane's touch log. */
  touch(slug: string, titles: readonly string[]): Promise<void>;
}

export interface FoundingAsk { readonly slug: string; readonly lead: string; readonly preview?: boolean }

export interface FoundingAnswer {
  readonly decision: "founded" | "preview";
  /** The work slot the entry lands in: `shrine/spirit/<slug>#/work-drives`. */
  readonly work: string;
  readonly shrine: string;
  readonly course: string;
  readonly entry: string;
  /** True where the act founds the work slot; false where the entry joins a standing one. */
  readonly created: boolean;
}

const OPEN = new RegExp(`<<~ ahu slot=\`${WORK_SLOT}\`>>`);
const CLOSE_MARK = `<<^ code=\`${FRAME_MARKS.find((m) => m.name === "ETX")!.code}\``;

/**
 * The shrine's text with the entry set into its work slot: appended before the slot's own close where the slot stands (a nested
 * slot's opens and closes counted past), else a new slot block before the carrier's close mark. Null where the text carries
 * neither (no carrier frame to set it in).
 */
export function shrineTextWith(text: string, entry: string): { readonly text: string; readonly created: boolean } | null {
  const body = entry.endsWith("\n") ? entry : `${entry}\n`;
  const open = OPEN.exec(text);
  if (open !== null) {
    const tags = /<<~ ahu slot=|<<~\/ahu>>/g;
    tags.lastIndex = open.index + open[0].length;
    for (let depth = 1, m = tags.exec(text); m !== null; m = tags.exec(text)) {
      depth += m[0] === "<<~/ahu>>" ? -1 : 1;
      if (depth > 0) continue;
      const before = text.slice(0, m.index).replace(/\s+$/, "");
      return { text: `${before}\n\n${body}\n${text.slice(m.index)}`, created: false };
    }
    return null;
  }
  const at = text.lastIndexOf(CLOSE_MARK);
  if (at < 0) return null;
  const before = text.slice(0, at).replace(/\s+$/, "");
  return { text: `${before}\n\n<<~ ahu slot=\`${WORK_SLOT}\`>>\n\n!! ${SECTION}\n\n${body}\n<<~/ahu>>\n\n${text.slice(at)}`, created: true };
}

/** The work slot's own text inside a shrine carrier (its nested slots' opens and closes counted past); empty where none stands. */
export function workSlotTextOf(text: string): string {
  const open = OPEN.exec(text);
  if (open === null) return "";
  const from = open.index + open[0].length;
  const tags = /<<~ ahu slot=|<<~\/ahu>>/g;
  tags.lastIndex = from;
  for (let depth = 1, m = tags.exec(text); m !== null; m = tags.exec(text)) {
    depth += m[0] === "<<~/ahu>>" ? -1 : 1;
    if (depth <= 0) return text.slice(from, m.index);
  }
  return "";
}

/**
 * THE WAKE NAMES ITS ACT (the-wake.names.its-act): an act already landed founds no second time. The entry refuses `act-landed` where
 * it opens closed itself, or where the shrine's work slot already holds an act of its heading marked landed (and none of it open).
 */
function landedRefusal(slug: string, entry: string, shrine: string): VerbRefusal | null {
  const first = entry.split("\n").find((line) => /^#\s+\S/.test(line))?.replace(/^#\s+/, "") ?? entry.trim().split("\n")[0] ?? "";
  const heading = actHeadingOf(first);
  const key = actSlugOf(heading);
  if (key === "") return null;
  const standing = workSlotActs(workSlotTextOf(shrine)).filter((a) => a.slug === key);
  const closed = ACT_CLOSED.test(first.replace(/\s+/g, " ").trim()) || (standing.length > 0 && standing.every((a) => a.landed));
  return closed ? new VerbRefusal("act-landed", `act-landed: the act "${heading}" already reads landed (${slug}'s #/work-drives), so founding it again would wake a body to finished work. Nothing moved. Name an act still open, or true the slot if the landing stands wrong: \`lares get title=${spiritOf(slug)}${WORK_SLOT}\``) : null;
}

export async function foundLane(ground: FoundingGround, ask: FoundingAsk): Promise<FoundingAnswer> {
  const { slug, lead } = ask;
  if (!SLUG.test(slug)) throw new VerbRefusal("slug-malformed", `slug-malformed: "${slug}" must read as lowercase words joined by hyphens (a pet such as \`lane-found\`). Nothing moved.`);
  const uri = spiritOf(slug);
  const work = `${uri}${WORK_SLOT}`;
  const course = await ground.read(COURSE);
  if (course === null) throw new VerbRefusal("course-absent", `course-absent: ${COURSE} stands nowhere this face reads. Nothing moved.`);
  const shrine = await ground.readShrine(uri);
  if (shrine === null) throw new VerbRefusal("shrine-absent", `shrine-absent: no shrine stands at ${uri}; true the Spirit's shrine first (\`lares spirit om ${slug}\` prints the skeleton, \`lares spirit ah ${slug} new=true file=<path>\` lands it), then found its work. Nothing moved.`);
  const picked = selectCourseEntry(course.fields["text"] ?? "", lead);
  if ("refused" in picked) {
    throw new VerbRefusal(picked.refused, `${picked.refused}: the lead "${lead}" selects ${picked.count} top-level course items. ${picked.cure} Nothing moved.`);
  }
  const landed = landedRefusal(slug, picked.entry, shrine.text);
  if (landed !== null) throw landed;
  const next = shrineTextWith(shrine.text, picked.entry);
  if (next === null) throw new VerbRefusal("shrine-unframed", `shrine-unframed: ${uri} reads as no framed carrier, so its work slot has nowhere to stand; read it whole (\`lares get title=${uri} aperture=arc\`) and true its frame. Nothing moved.`);
  const answer = { work, shrine: uri, course: COURSE, entry: picked.entry, created: next.created } as const;
  if (ask.preview === true) return { decision: "preview", ...answer };
  const guard = (): void => {
    if (ground.readNow(COURSE)?.hash !== course.hash) throw new VerbRefusal("moved", `moved: ${COURSE} changed since you read it; read it again and name the lead once more. Nothing moved.`);
  };
  await ground.change({ title: COURSE, fields: { ...course.fields, title: COURSE, text: picked.rest } }, { uri, text: next.text, baseHash: shrine.hash }, guard);
  await ground.touch(slug, [COURSE, uri]);
  return { decision: "founded", ...answer };
}
