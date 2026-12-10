/** Select a top-level course list item without normalising any of its bytes. */
export type CourseEntrySelection =
  | { entry: string; rest: string }
  | { refused: 'entry-absent' | 'entry-ambiguous'; count: number; cure: string };

export function selectCourseEntry(course: string, lead: string): CourseEntrySelection {
  const starts: { start: number; end: number; lead: string }[] = [];
  const lines = course.match(/[^\n]*\n|[^\n]+$/g) ?? [];
  let offset = 0;
  let current: { start: number; end: number; lead: string; marker: string } | undefined;
  for (const line of lines) {
    const top = /^([#*])\s+([^\r\n]*)/.exec(line);
    if (top) {
      current = { start: offset, end: offset + line.length, lead: top[2]!.replace(/^''/, ''), marker: top[1]! };
      starts.push(current);
    } else if (current && line[0] === current.marker && /^[#*;:>]{2,}/.test(line)) {
      current.end = offset + line.length;
    } else {
      current = undefined;
    }
    offset += line.length;
  }
  const matches = lead ? starts.filter(entry => entry.lead.startsWith(lead)) : [];
  if (matches.length !== 1) return {
    refused: matches.length ? 'entry-ambiguous' : 'entry-absent', count: matches.length,
    cure: 'Name enough lead words to select exactly one top-level course item.',
  };
  const { start, end } = matches[0]!;
  return { entry: course.slice(start, end), rest: course.slice(0, start) + course.slice(end) };
}
