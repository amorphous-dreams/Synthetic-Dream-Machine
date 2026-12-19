/**
 * lane-founding — the one-change founding act: a course item lands in its Spirit's shrine as the work that drives it.
 *
 * THE INTENT DRIVES FROM THE SHRINE (lar:///ha.ka.ba/lares/api/pono/weave#/the-intent-drives; the shrine reads as one sentence,
 * lar:///ha.ka.ba/memory/rulings/shrine-streams-as-tiddlers): the course entry moves whole and verbatim into the shrine's course
 * stream, the plain tiddler `shrine/spirit/<slug>/course`, and leaves the course in the same act, so its numbered lines stand as
 * open acts the `#/streams` view shows at each wake. The view itself holds no words; the founding never writes it. The shrine
 * already stands (a hand trues it before any wake); the act refuses `shrine-absent` where none answers. Every record rests in one
 * bag, and the store keeps one document per bag, so the ground lands the course without the item and the stream with it as ONE
 * change: both land or neither. The course's base guards the change at its final synchronous step (`FoundingGround.change` runs
 * `guard` last), the stream's hash guards the stream: a record that moved since the read refuses `moved` naming it, and both stay
 * as they stood.
 *
 * Isomorphic: the act reads and writes through a `FoundingGround`; the verb (`lane-found-verb.ts`) seats a ground over the working
 * bag's store, and a test seats one over a map.
 *
 */
import { spiritOf, streamTitleOf } from "@lararium/mesh/spirit-stack";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { selectCourseEntry } from "./lane-course-entry.js";

export const COURSE = stageTitleOf("state/course");
/** The stream a founded course entry lands in, under the shrine: `<shrine>/course`. */
export const COURSE_STREAM = "course";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A record as the ground reads it: its string fields and the hash that guards it. */
export interface FoundingRecord { readonly fields: Record<string, string>; readonly hash: string }
/** A shrine as the ground reads it: the carrier whole as text, and the canonical hash a writer hands back as its base. */
export interface FoundingShrine { readonly text: string; readonly hash: string }
/** A stream tiddler as the ground reads it: its plain words, the hash that guards it, and the head its `landed` field names (blank: none). */
export interface FoundingStream { readonly text: string; readonly hash: string; readonly landed?: string }

export interface FoundingGround {
  read(title: string): Promise<FoundingRecord | null>;
  /** The record as it stands this instant; no await between this read and the change it guards. */
  readNow(title: string): FoundingRecord | null;
  /** The shrine whole; null where no carrier stands at the address. */
  readShrine(uri: string): Promise<FoundingShrine | null>;
  /** One stream tiddler's words; null where none stands yet. */
  readStream(title: string): Promise<FoundingStream | null>;
  /**
   * Land the course record and the stream's new words as ONE change. The ground refuses `moved` where the stream moved past
   * `baseHash` (null: none stood); `guard` runs last, synchronously, and throws to land nothing.
   */
  change(course: { readonly title: string; readonly fields: Record<string, string> }, stream: { readonly title: string; readonly text: string; readonly baseHash: string | null }, guard: () => void): Promise<void>;
}

export interface FoundingAsk { readonly slug: string; readonly lead: string; readonly preview?: boolean }

export interface FoundingAnswer {
  readonly decision: "founded" | "preview";
  /** The stream tiddler the entry lands in: `shrine/spirit/<slug>/course`. */
  readonly work: string;
  readonly shrine: string;
  readonly course: string;
  readonly entry: string;
  /** True where the act mints the stream tiddler; false where the entry joins a standing one. */
  readonly created: boolean;
}

/** A stream's words with the entry appended, a blank line between. */
export function streamTextWith(text: string, entry: string): string {
  const body = entry.replace(/\s+$/, "");
  const before = text.replace(/\s+$/, "");
  return before === "" ? `${body}\n` : `${before}\n\n${body}\n`;
}

/**
 * A LANDED STREAM FOUNDS NOTHING MORE (rulings/an-owed-act-is-a-stream-tiddler): a stream closes as it lands, its own tiddler
 * reading `landed <head>` until Talos's fold burns it, so the course stream reading landed refuses `stream-landed`; a founding
 * after the fold mints the stream anew. The course's words stay prose, never parsed for a closed mark.
 */
function landedRefusal(work: string, stream: FoundingStream | null): VerbRefusal | null {
  const head = (stream?.landed ?? "").trim();
  return head === "" ? null : new VerbRefusal("stream-landed", `stream-landed: ${work} reads landed ${head}, so founding into it would wake a body to finished work. Nothing moved. Wait for its fold, which burns it, then found again (\`lares get title=${work}\` reads it).`);
}

export async function foundLane(ground: FoundingGround, ask: FoundingAsk): Promise<FoundingAnswer> {
  const { slug, lead } = ask;
  if (!SLUG.test(slug)) throw new VerbRefusal("slug-malformed", `slug-malformed: "${slug}" must read as lowercase words joined by hyphens (a pet such as \`lane-found\`). Nothing moved.`);
  const uri = spiritOf(slug);
  const work = streamTitleOf(slug, COURSE_STREAM);
  const course = await ground.read(COURSE);
  if (course === null) throw new VerbRefusal("course-absent", `course-absent: ${COURSE} stands nowhere this face reads. Nothing moved.`);
  const shrine = await ground.readShrine(uri);
  if (shrine === null) throw new VerbRefusal("shrine-absent", `shrine-absent: no shrine stands at ${uri}; true the Spirit's shrine first (\`lares spirit om ${slug}\` prints the skeleton, \`lares spirit ah ${slug} new=true file=<path>\` lands it), then found its work. Nothing moved.`);
  const picked = selectCourseEntry(course.fields["text"] ?? "", lead);
  if ("refused" in picked) {
    throw new VerbRefusal(picked.refused, `${picked.refused}: the lead "${lead}" selects ${picked.count} top-level course items. ${picked.cure} Nothing moved.`);
  }
  const stream = await ground.readStream(work);
  const landed = landedRefusal(work, stream);
  if (landed !== null) throw landed;
  const answer = { work, shrine: uri, course: COURSE, entry: picked.entry, created: stream === null } as const;
  if (ask.preview === true) return { decision: "preview", ...answer };
  const guard = (): void => {
    if (ground.readNow(COURSE)?.hash !== course.hash) throw new VerbRefusal("moved", `moved: ${COURSE} changed since you read it; read it again and name the lead once more. Nothing moved.`);
  };
  await ground.change({ title: COURSE, fields: { ...course.fields, title: COURSE, text: picked.rest } }, { title: work, text: streamTextWith(stream?.text ?? "", picked.entry), baseHash: stream?.hash ?? null }, guard);
  return { decision: "founded", ...answer };
}
