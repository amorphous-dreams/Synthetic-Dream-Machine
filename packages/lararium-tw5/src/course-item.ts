/**
 * course-item — a top-level course item, found by its title, cut out without normalising any of its bytes.
 *
 * A course item opens on a top-level list line (`# ` or `* `) whose words lead with its title in bold (`''Title.''`); its nested
 * lines (`##`, `#*`, `#;` …, under the same marker) ride with it. The title keys the item: an om that founds a spirit with the
 * item's words as its `intent=` names that title, and the item leaves the course in the same act (rulings/om-founds-with-intent).
 */
export type CourseItemSelection =
  | { entry: string; rest: string }
  | { refused: 'entry-absent' | 'entry-ambiguous'; count: number; cure: string };

/** The title a course line or an intent's words lead with: the first bold span (`''Title.''`) after any list or heading marks; null where none leads. */
export function courseTitleOf(words: string): string | null {
  const first = words.replace(/^\s+/, '').split('\n')[0] ?? '';
  const title = /^(?:[#*!]+\s*)?''([^\n]+?)''/.exec(first)?.[1]?.trim();
  return title === undefined || title === '' ? null : title;
}

/** The one top-level course item whose title reads `title`, and the course without it. Refuses by count where none or several answer. */
export function selectCourseItem(course: string, title: string): CourseItemSelection {
  const items: { start: number; end: number; title: string | null }[] = [];
  const lines = course.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  let offset = 0;
  let current: { start: number; end: number; title: string | null; marker: string } | undefined;
  for (const line of lines) {
    const top = /^([#*])\s+/.exec(line);
    if (top) {
      current = { start: offset, end: offset + line.length, title: courseTitleOf(line), marker: top[1]! };
      items.push(current);
    } else if (current && line[0] === current.marker && /^[#*;:>]{2,}/.test(line)) {
      current.end = offset + line.length;
    } else {
      current = undefined;
    }
    offset += line.length;
  }
  const want = title.trim();
  const matches = want === '' ? [] : items.filter((item) => item.title === want);
  if (matches.length !== 1) return {
    refused: matches.length ? 'entry-ambiguous' : 'entry-absent', count: matches.length,
    cure: 'A course item answers by the title its words lead with (`# \'\'Title.\'\' …`); one title, one item.',
  };
  const { start, end } = matches[0]!;
  return { entry: course.slice(start, end), rest: course.slice(0, start) + course.slice(end) };
}
