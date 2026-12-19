import { describe, expect, it } from 'vitest';
import { COURSE, leaveCourse, type CourseGround, type CourseRecord } from '../src/course-leaving.js';

/** An in-memory ground: one map stands for the working bag's one document. */
function groundOf(seed: Record<string, Record<string, string>>) {
  const held = new Map(Object.entries(seed));
  const hashOfFields = (f: Record<string, string>): string => JSON.stringify(Object.entries(f).sort());
  const record = (title: string): CourseRecord | null => { const f = held.get(title); return f ? { fields: { ...f }, hash: hashOfFields(f) } : null; };
  const log: string[] = [];
  let before: (() => void) | null = null;
  const ground: CourseGround = {
    read: async (title) => record(title),
    readNow: record,
    change: async (course, guard) => {
      before?.();
      guard();
      held.set(course.title, { ...course.fields });
      log.push(`change:${course.title}`);
    },
  };
  return { ground, held, log, beforeChange: (fn: () => void) => { before = fn; } };
}

const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays\n# ''Second lane.'' Work.\n";

describe('a course item leaves the course by its title as it becomes a spirit\'s work (rulings/om-founds-with-intent)', () => {
  it('lands the course without the item in one change and answers its words', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    const a = await leaveCourse(g.ground, { title: 'First lane.' });
    expect(a).toEqual({ decision: 'left', course: COURSE, title: 'First lane.', entry: "# ''First lane.'' Keep every word.\n## child stays\n" });
    expect(g.held.get(COURSE)!['text']).toBe("!! Rank\n\n# ''Second lane.'' Work.\n");
    expect(g.log).toEqual([`change:${COURSE}`]);
  });
  it('previews and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    expect(await leaveCourse(g.ground, { title: 'Second lane.', preview: true })).toMatchObject({ decision: 'preview', entry: "# ''Second lane.'' Work.\n" });
    expect(g.log).toEqual([]);
  });
  it('a title no item carries, or no course at all, answers absent and moves nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    expect(await leaveCourse(g.ground, { title: 'Nothing.' })).toMatchObject({ decision: 'absent', entry: '' });
    expect(await leaveCourse(groundOf({}).ground, { title: 'First lane.' })).toMatchObject({ decision: 'absent' });
    expect(g.log).toEqual([]);
  });
  it('refuses ambiguity naming the count, and a blank title, landing nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course + "# ''Second lane.'' Again.\n" } });
    await expect(leaveCourse(g.ground, { title: 'Second lane.' })).rejects.toMatchObject({ reason: 'entry-ambiguous', message: expect.stringContaining('2') });
    await expect(leaveCourse(g.ground, { title: ' ' })).rejects.toMatchObject({ reason: 'fields-malformed' });
    expect(g.log).toEqual([]);
  });
  it('refuses `moved` naming the course when its base moves before the change, the item staying', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    g.beforeChange(() => { g.held.set(COURSE, { title: COURSE, text: course + '# Late.\n' }); });
    await expect(leaveCourse(g.ground, { title: 'First lane.' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(COURSE) });
    expect(g.held.get(COURSE)!['text']).toBe(course + '# Late.\n');
    expect(g.log).toEqual([]);
  });
});
