import { describe, expect, it } from 'vitest';
import { selectCourseEntry } from '../src/lane-course-entry.js';

describe('course entry selection', () => {
  const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n# ''Second lane.'' Work.\n\n!! Friction\n* ''First lane.'' Another.\n";
  it('moves one whole entry, including nested lines, without changing other bytes', () => {
    const r = selectCourseEntry(course, 'Second lane');
    expect(r).toEqual({ entry: "# ''Second lane.'' Work.\n", rest: "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n\n!! Friction\n* ''First lane.'' Another.\n" });
  });
  it('counts ambiguity and absence rather than guessing', () => {
    expect(selectCourseEntry(course, 'First lane')).toMatchObject({ refused: 'entry-ambiguous', count: 2 });
    expect(selectCourseEntry(course, 'Missing')).toMatchObject({ refused: 'entry-absent', count: 0 });
  });
  it('keeps nested list lines with their parent', () => {
    const r = selectCourseEntry(course, 'First lane.\'\' Keep');
    expect(r).toMatchObject({ entry: "# ''First lane.'' Keep every word.\n## child stays with parent\n" });
  });
  it('leaves a following indented paragraph outside the selected list item', () => {
    expect(selectCourseEntry('* Lane\n  Separate paragraph\n', 'Lane')).toEqual({
      entry: '* Lane\n', rest: '  Separate paragraph\n',
    });
  });
  it('does not consume a nested-looking line from a different top-level list', () => {
    expect(selectCourseEntry('* Lane\n## Other list\n', 'Lane')).toEqual({
      entry: '* Lane\n', rest: '## Other list\n',
    });
  });
  it('includes TW5 mixed nested markers beneath the same top-level item', () => {
    expect(selectCourseEntry('# Lane\n#* Child\n#; Term\n#: Definition\n#> Quote\n# Next\n', 'Lane')).toEqual({
      entry: '# Lane\n#* Child\n#; Term\n#: Definition\n#> Quote\n', rest: '# Next\n',
    });
  });
});
