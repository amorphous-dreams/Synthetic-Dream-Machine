import { describe, expect, it } from 'vitest';
import { spiritOf, WORK_SLOT } from '@lararium/mesh/spirit-stack';
import { COURSE, SECTION, foundLane, shrineTextWith, workSlotTextOf, type FoundingGround, type FoundingRecord } from '../src/lane-founding.js';

/** A carrier as a shrine stands: the frame, the meta, its slots. */
const carrier = (uri: string, slots: ReadonlyArray<[string, string]>): string =>
  `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n`
  + slots.map(([slot, body]) => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`).join('\n\n')
  + `\n\n<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** An in-memory ground: one map stands for the working bag's one document, and `change` lands every put or none. */
function groundOf(seed: Record<string, Record<string, string>>, shrines: Record<string, string> = {}) {
  const held = new Map(Object.entries(seed));
  const memes = new Map(Object.entries(shrines));
  const hashOfFields = (f: Record<string, string>): string => JSON.stringify(Object.entries(f).sort());
  const record = (title: string): FoundingRecord | null => { const f = held.get(title); return f ? { fields: { ...f }, hash: hashOfFields(f) } : null; };
  const log: string[] = [];
  let before: (() => void) | null = null;
  const ground: FoundingGround = {
    read: async (title) => record(title),
    readNow: record,
    readShrine: async (uri) => { const text = memes.get(uri); return text === undefined ? null : { text, hash: `h:${text}` }; },
    change: async (course, shrine, guard) => {
      before?.();
      if (`h:${memes.get(shrine.uri)}` !== shrine.baseHash) throw Object.assign(new Error(`moved: ${shrine.uri}`), { reason: 'moved' });
      guard();
      held.set(course.title, { ...course.fields });
      memes.set(shrine.uri, shrine.text);
      log.push(`change:${course.title}|${shrine.uri}`);
    },
    touch: async (slug, titles) => { log.push(`touch:${slug}:${titles.length}`); },
  };
  return { ground, held, memes, log, beforeChange: (fn: () => void) => { before = fn; } };
}

const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays\n# ''Second lane.'' Work.\n";
const FIRST = spiritOf('first-lane');
const SECOND = spiritOf('second-lane');

describe('the founding act sets the course entry into the shrine (weave#/work-drives)', () => {
  it('lands the course without the item and the shrine with a founded work slot, in one change', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: carrier(FIRST, [['#/orders', 'Carry the lane.']]) });
    const a = await foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' });
    expect(a).toMatchObject({ decision: 'founded', work: `${FIRST}${WORK_SLOT}`, shrine: FIRST, created: true, entry: "# ''First lane.'' Keep every word.\n## child stays\n" });
    expect(g.held.get(COURSE)!['text']).toBe("!! Rank\n\n# ''Second lane.'' Work.\n");
    const text = g.memes.get(FIRST)!;
    expect(text).toContain(`<<~ ahu slot=\`#/work-drives\`>>\n\n!! ${SECTION}\n\n# ''First lane.'' Keep every word.\n## child stays\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\``);
    expect(text).toContain('Carry the lane.');
    expect(g.log).toEqual([`change:${COURSE}|${FIRST}`, 'touch:first-lane:2']);
  });
  it('appends the entry inside a standing work slot without losing its bytes, past a nested slot', async () => {
    const standing = carrier(SECOND, [['#/work-drives', "!! Acts\n\n# ''Old.'' Act.\n\n<<~ ahu slot=`#/work-drives/note`>>\n\nA note.\n\n<<~/ahu>>"], ['#/open', 'Open intent.']]);
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: standing });
    const a = await foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' });
    expect(a.created).toBe(false);
    const text = g.memes.get(SECOND)!;
    expect(text).toContain("A note.\n\n<<~/ahu>>\n\n# ''Second lane.'' Work.\n\n<<~/ahu>>\n\n<<~ ahu slot=`#/open`>>");
    expect(text).toContain("# ''Old.'' Act.");
  });
  it('previews and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [spiritOf('x')]: carrier(spiritOf('x'), [['#/orders', 'o']]) });
    const a = await foundLane(g.ground, { slug: 'x', lead: 'Second lane', preview: true });
    expect(a).toMatchObject({ decision: 'preview', created: true });
    expect(g.log).toEqual([]);
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('refuses absence and ambiguity, naming the count, and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course + "# ''Second lane.'' Again.\n" } }, { [spiritOf('x')]: carrier(spiritOf('x'), [['#/orders', 'o']]) });
    await expect(foundLane(g.ground, { slug: 'x', lead: 'Second lane' })).rejects.toMatchObject({ reason: 'entry-ambiguous', message: expect.stringContaining('2') });
    await expect(foundLane(g.ground, { slug: 'x', lead: 'Nothing' })).rejects.toMatchObject({ reason: 'entry-absent' });
    expect(g.log).toEqual([]);
  });
  it('refuses a malformed slug, an absent course and an absent shrine, naming the cure', async () => {
    await expect(foundLane(groundOf({}).ground, { slug: 'Bad Slug', lead: 'a' })).rejects.toMatchObject({ reason: 'slug-malformed' });
    await expect(foundLane(groundOf({}).ground, { slug: 'ok', lead: 'a' })).rejects.toMatchObject({ reason: 'course-absent' });
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'shrine-absent', message: expect.stringContaining('lares spirit ah first-lane new=true') });
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('refuses `moved` naming the course when its base moves before the change, leaving both untouched', async () => {
    const shrine = carrier(FIRST, [['#/orders', 'o']]);
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: shrine });
    g.beforeChange(() => { g.held.set(COURSE, { title: COURSE, text: course + '# Late.\n' }); });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(COURSE) });
    expect(g.memes.get(FIRST)).toBe(shrine);
    expect(g.held.get(COURSE)!['text']).toBe(course + '# Late.\n');
    expect(g.log).toEqual([]);
  });
  it('refuses `moved` naming the shrine when it moves before the change', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: carrier(SECOND, [['#/orders', 'o']]) });
    g.beforeChange(() => { g.memes.set(SECOND, carrier(SECOND, [['#/orders', 'newer']])); });
    await expect(foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(SECOND) });
    expect(g.memes.get(SECOND)).toContain('newer');
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('reads a text with no carrier frame as nowhere to stand', () => {
    expect(shrineTextWith('plain words', '# a\n')).toBeNull();
  });
});

describe('a landed act founds no second time (the-wake.names.its-act)', () => {
  const slot = "!! Acts\n\n# landed 2061ada51 · ''First lane.'' Done before.\n\n# ''Other.'' Open.";
  it("refuses act-landed where the shrine's work slot already holds the heading landed, and moves nothing", async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: carrier(FIRST, [['#/work-drives', slot]]) });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'act-landed' });
    expect(g.log).toEqual([]);
    expect(g.held.get(COURSE)!['text']).toBe(course);
    expect(g.memes.get(FIRST)).toContain('landed 2061ada51');
  });
  it("founds where the same heading stands open beside a landed twin, or where the slot holds it nowhere", async () => {
    const twin = `${slot}\n\n# ''First lane.'' Again, open.`;
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: carrier(FIRST, [['#/work-drives', twin]]) });
    expect((await foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).decision).toBe('founded');
    const h = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: carrier(SECOND, [['#/work-drives', slot]]) });
    expect((await foundLane(h.ground, { slug: 'second-lane', lead: 'Second lane' })).decision).toBe('founded');
  });
  it("a course entry that opens closed refuses, and a preview refuses the same", async () => {
    const closedCourse = "!! Rank\n\n# landed abc1234 · ''First lane.'' Done.\n";
    const g = groundOf({ [COURSE]: { title: COURSE, text: closedCourse } }, { [FIRST]: carrier(FIRST, [['#/orders', 'x']]) });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'landed abc1234', preview: true })).rejects.toMatchObject({ reason: 'act-landed' });
  });
  it('workSlotTextOf reads the slot past a nested slot, and answers empty where none stands', () => {
    const text = carrier(FIRST, [['#/work-drives', "!! A\n\n# one\n\n<<~ ahu slot=`#/work-drives/note`>>\n\n# inner\n\n<<~/ahu>>\n\n# two"], ['#/open', '# other']]);
    expect(workSlotTextOf(text)).toContain('# two');
    expect(workSlotTextOf(text)).not.toContain('# other');
    expect(workSlotTextOf(carrier(FIRST, [['#/open', 'x']]))).toBe('');
  });
});
