import { describe, expect, it } from 'vitest';
import { COURSE, SECTION, foundLane, workTitleOf, type FoundingGround, type FoundingRecord } from '../src/lane-founding.js';

/** An in-memory ground: one map stands for the working bag's one document, and `change` lands every put or none. */
function groundOf(seed: Record<string, Record<string, string>>) {
  const held = new Map(Object.entries(seed));
  const hashOfFields = (f: Record<string, string>): string => JSON.stringify(Object.entries(f).sort());
  const record = (title: string): FoundingRecord | null => { const f = held.get(title); return f ? { fields: { ...f }, hash: hashOfFields(f) } : null; };
  const log: string[] = [];
  let before: (() => void) | null = null;
  const ground: FoundingGround = {
    read: async (title) => record(title),
    readNow: record,
    change: async (puts, guard) => {
      before?.();
      guard();
      for (const p of puts) held.set(p.title, { ...p.fields });
      log.push(`change:${puts.map((p) => p.title).join('|')}`);
    },
    touch: async (slug, titles) => { log.push(`touch:${slug}:${titles.length}`); },
  };
  return { ground, held, log, beforeChange: (fn: () => void) => { before = fn; } };
}

const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays\n# ''Second lane.'' Work.\n";

describe('the founding act', () => {
  it('lands the course without the item and the work record with it, in one change', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    const a = await foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' });
    expect(a).toMatchObject({ decision: 'founded', row: "# ''First lane.'' Keep every word.\n## child stays\n" });
    expect(g.held.get(COURSE)!['text']).toBe("!! Rank\n\n# ''Second lane.'' Work.\n");
    const work = g.held.get(workTitleOf('first-lane'))!;
    expect(work['text']).toContain(`!! ${SECTION}\n# ''First lane.'' Keep every word.\n## child stays\n`);
    expect(work['tags']).toBe('work/question');
    expect(g.log).toEqual([`change:${COURSE}|${workTitleOf('first-lane')}`, 'touch:first-lane:2']);
  });
  it('appends the row to a standing work record without losing its bytes', async () => {
    const w = workTitleOf('second-lane');
    const g = groundOf({ [COURSE]: { title: COURSE, text: course }, [w]: { title: w, tags: 'work/question', text: '! Second\n\nBody.\n' } });
    await foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' });
    expect(g.held.get(w)!['text']).toBe(`! Second\n\nBody.\n\n!! ${SECTION}\n# ''Second lane.'' Work.\n`);
    expect(g.held.get(w)!['tags']).toBe('work/question');
  });
  it('previews and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    const a = await foundLane(g.ground, { slug: 'x', lead: 'Second lane', preview: true });
    expect(a).toMatchObject({ decision: 'preview' });
    expect(g.log).toEqual([]);
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('refuses absence and ambiguity, naming the count, and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course + "# ''Second lane.'' Again.\n" } });
    await expect(foundLane(g.ground, { slug: 'x', lead: 'Second lane' })).rejects.toMatchObject({ reason: 'row-ambiguous', message: expect.stringContaining('2') });
    await expect(foundLane(g.ground, { slug: 'x', lead: 'Nothing' })).rejects.toMatchObject({ reason: 'row-absent' });
    expect(g.log).toEqual([]);
  });
  it('refuses a malformed slug and an absent course', async () => {
    const g = groundOf({});
    await expect(foundLane(g.ground, { slug: 'Bad Slug', lead: 'a' })).rejects.toMatchObject({ reason: 'slug-malformed' });
    await expect(foundLane(g.ground, { slug: 'ok', lead: 'a' })).rejects.toMatchObject({ reason: 'course-absent' });
  });
  it('refuses `moved` naming the course when its base moves before the change, leaving both untouched', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    g.beforeChange(() => { g.held.set(COURSE, { title: COURSE, text: course + '# Late.\n' }); });
    await expect(foundLane(g.ground, { slug: 'a-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(COURSE) });
    expect(g.held.has(workTitleOf('a-lane'))).toBe(false);
    expect(g.held.get(COURSE)!['text']).toBe(course + '# Late.\n');
    expect(g.log).toEqual([]);
  });
  it('refuses `moved` naming the work record when it moves before the change', async () => {
    const w = workTitleOf('second-lane');
    const g = groundOf({ [COURSE]: { title: COURSE, text: course }, [w]: { title: w, text: 'old\n' } });
    g.beforeChange(() => { g.held.set(w, { title: w, text: 'newer\n' }); });
    await expect(foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(w) });
    expect(g.held.get(w)!['text']).toBe('newer\n');
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('refuses `moved` where the work record appears between read and change', async () => {
    const w = workTitleOf('new-lane');
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    g.beforeChange(() => { g.held.set(w, { title: w, text: 'a rival\n' }); });
    await expect(foundLane(g.ground, { slug: 'new-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'moved' });
    expect(g.held.get(w)!['text']).toBe('a rival\n');
  });
});
