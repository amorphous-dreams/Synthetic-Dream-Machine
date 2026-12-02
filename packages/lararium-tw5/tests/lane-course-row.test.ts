import { describe, expect, it } from 'vitest';
import { selectCourseRow } from '../src/lane-course-row.js';

describe('course row selection', () => {
  const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n# ''Second lane.'' Work.\n\n!! Friction\n* ''First lane.'' Another.\n";
  it('moves one whole row, including nested lines, without changing other bytes', () => {
    const r = selectCourseRow(course, 'Second lane');
    expect(r).toEqual({ row: "# ''Second lane.'' Work.\n", rest: "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n\n!! Friction\n* ''First lane.'' Another.\n" });
  });
  it('counts ambiguity and absence rather than guessing', () => {
    expect(selectCourseRow(course, 'First lane')).toMatchObject({ refused: 'row-ambiguous', count: 2 });
    expect(selectCourseRow(course, 'Missing')).toMatchObject({ refused: 'row-absent', count: 0 });
  });
  it('keeps nested list lines with their parent', () => {
    const r = selectCourseRow(course, 'First lane.\'\' Keep');
    expect(r).toMatchObject({ row: "# ''First lane.'' Keep every word.\n## child stays with parent\n" });
  });
});
