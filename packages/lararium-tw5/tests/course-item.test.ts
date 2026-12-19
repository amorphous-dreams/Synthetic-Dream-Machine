import { describe, expect, it } from 'vitest';
import { courseTitleOf, selectCourseItem } from '../src/course-item.js';

describe('a course item answers by its title (rulings/om-founds-with-intent)', () => {
  const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n# ''Second lane.'' Work.\n\n!! Friction\n* ''First lane.'' Another.\n";
  it('reads the bold title a line or an intent leads with, list and heading marks dropped', () => {
    expect(courseTitleOf("# ''Second lane.'' Work.")).toBe('Second lane.');
    expect(courseTitleOf("''The operator's lane.'' Words")).toBe("The operator's lane.");
    expect(courseTitleOf("! ''Heading.'' more")).toBe('Heading.');
    expect(courseTitleOf('carry the ferry across')).toBeNull();
    expect(courseTitleOf("# landed abc1234 · ''First lane.'' Done.")).toBeNull();
  });
  it('cuts one whole item by its title, nested lines and all, without changing other bytes', () => {
    expect(selectCourseItem(course, 'Second lane.')).toEqual({ entry: "# ''Second lane.'' Work.\n", rest: "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays with parent\n\n!! Friction\n* ''First lane.'' Another.\n" });
  });
  it('counts ambiguity and absence rather than guessing; a title answers whole, never by its first words', () => {
    expect(selectCourseItem(course, 'First lane.')).toMatchObject({ refused: 'entry-ambiguous', count: 2 });
    expect(selectCourseItem(course, 'Second')).toMatchObject({ refused: 'entry-absent', count: 0 });
    expect(selectCourseItem(course, '')).toMatchObject({ refused: 'entry-absent', count: 0 });
  });
  it('leaves a following indented paragraph and another list outside the item', () => {
    expect(selectCourseItem("* ''Lane.''\n  Separate paragraph\n", 'Lane.')).toEqual({ entry: "* ''Lane.''\n", rest: '  Separate paragraph\n' });
    expect(selectCourseItem("* ''Lane.''\n## Other list\n", 'Lane.')).toEqual({ entry: "* ''Lane.''\n", rest: '## Other list\n' });
  });
  it('includes TW5 mixed nested markers beneath the same top-level item', () => {
    expect(selectCourseItem("# ''Lane.''\n#* Child\n#; Term\n#: Definition\n#> Quote\n# Next\n", 'Lane.')).toEqual({
      entry: "# ''Lane.''\n#* Child\n#; Term\n#: Definition\n#> Quote\n", rest: '# Next\n',
    });
  });
});
