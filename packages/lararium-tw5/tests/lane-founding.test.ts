import { describe, expect, it } from 'vitest';
import { spiritOf, streamTitleOf } from '@lararium/mesh/spirit-stack';
import { COURSE, COURSE_STREAM, foundLane, streamTextWith, type FoundingGround, type FoundingRecord } from '../src/lane-founding.js';

/** A carrier as a shrine stands: the frame, the meta, its slots. */
const carrier = (uri: string, slots: ReadonlyArray<[string, string]>): string =>
  `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n<<^ code=\`&#x0001;\` from=\`?\` to=\`${uri}\`>>\n<<^ code=\`&#x0002;\`>>\n\n`
  + slots.map(([slot, body]) => `<<~ ahu slot=\`${slot}\`>>\n\n${body}\n\n<<~/ahu>>`).join('\n\n')
  + `\n\n<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** An in-memory ground: one map stands for the working bag's one document, and `change` lands every put or none. */
function groundOf(seed: Record<string, Record<string, string>>, shrines: Record<string, string> = {}, streams: Record<string, string> = {}) {
  const held = new Map(Object.entries(seed));
  const memes = new Map(Object.entries(shrines));
  const words = new Map(Object.entries(streams));
  const hashOfFields = (f: Record<string, string>): string => JSON.stringify(Object.entries(f).sort());
  const record = (title: string): FoundingRecord | null => { const f = held.get(title); return f ? { fields: { ...f }, hash: hashOfFields(f) } : null; };
  const stream = (title: string) => { const text = words.get(title); return text === undefined ? null : { text, hash: `h:${text}` }; };
  const log: string[] = [];
  let before: (() => void) | null = null;
  const ground: FoundingGround = {
    read: async (title) => record(title),
    readNow: record,
    readShrine: async (uri) => { const text = memes.get(uri); return text === undefined ? null : { text, hash: `h:${text}` }; },
    readStream: async (title) => stream(title),
    readStreams: async (shrine) => [...words].filter(([t]) => t.startsWith(`${shrine}/`)).map(([title, text]) => ({ title, text })),
    change: async (course, next, guard) => {
      before?.();
      if ((stream(next.title)?.hash ?? null) !== next.baseHash) throw Object.assign(new Error(`moved: ${next.title}`), { reason: 'moved' });
      guard();
      held.set(course.title, { ...course.fields });
      words.set(next.title, next.text);
      log.push(`change:${course.title}|${next.title}`);
    },
    touch: async (slug, titles) => { log.push(`touch:${slug}:${titles.length}`); },
  };
  return { ground, held, memes, words, log, beforeChange: (fn: () => void) => { before = fn; } };
}

const course = "!! Rank\n\n# ''First lane.'' Keep every word.\n## child stays\n# ''Second lane.'' Work.\n";
const FIRST = spiritOf('first-lane');
const SECOND = spiritOf('second-lane');
const SHRINE = (uri: string) => carrier(uri, [['#/intent', 'I.'], ['#/kulana', 'K.'], ['#/streams', '<$list/>']]);
const FIRST_COURSE = streamTitleOf('first-lane', COURSE_STREAM);
const SECOND_COURSE = streamTitleOf('second-lane', COURSE_STREAM);

describe('the founding act sets the course entry into the shrine\'s course stream (weave#/the-intent-drives)', () => {
  it('lands the course without the item and the course stream with the entry, in one change, never touching the shrine carrier', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: SHRINE(FIRST) });
    const a = await foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' });
    expect(a).toMatchObject({ decision: 'founded', work: `${FIRST}/course`, shrine: FIRST, created: true, entry: "# ''First lane.'' Keep every word.\n## child stays\n" });
    expect(g.held.get(COURSE)!['text']).toBe("!! Rank\n\n# ''Second lane.'' Work.\n");
    expect(g.words.get(FIRST_COURSE)).toBe("# ''First lane.'' Keep every word.\n## child stays\n");
    expect(g.memes.get(FIRST)).toBe(SHRINE(FIRST));
    expect(g.log).toEqual([`change:${COURSE}|${FIRST_COURSE}`, 'touch:first-lane:2']);
  });
  it('appends the entry to a standing course stream without losing its words', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: SHRINE(SECOND) }, { [SECOND_COURSE]: "# ''Old.'' Act.\n" });
    const a = await foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' });
    expect(a.created).toBe(false);
    expect(g.words.get(SECOND_COURSE)).toBe("# ''Old.'' Act.\n\n# ''Second lane.'' Work.\n");
  });
  it('previews and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [spiritOf('x')]: SHRINE(spiritOf('x')) });
    const a = await foundLane(g.ground, { slug: 'x', lead: 'Second lane', preview: true });
    expect(a).toMatchObject({ decision: 'preview', created: true });
    expect(g.log).toEqual([]);
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('refuses absence and ambiguity, naming the count, and lands nothing', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course + "# ''Second lane.'' Again.\n" } }, { [spiritOf('x')]: SHRINE(spiritOf('x')) });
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
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: SHRINE(FIRST) });
    g.beforeChange(() => { g.held.set(COURSE, { title: COURSE, text: course + '# Late.\n' }); });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(COURSE) });
    expect(g.words.has(FIRST_COURSE)).toBe(false);
    expect(g.held.get(COURSE)!['text']).toBe(course + '# Late.\n');
    expect(g.log).toEqual([]);
  });
  it('refuses `moved` naming the stream when it moves before the change', async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: SHRINE(SECOND) }, { [SECOND_COURSE]: '# o\n' });
    g.beforeChange(() => { g.words.set(SECOND_COURSE, '# newer\n'); });
    await expect(foundLane(g.ground, { slug: 'second-lane', lead: 'Second lane' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(SECOND_COURSE) });
    expect(g.words.get(SECOND_COURSE)).toBe('# newer\n');
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it('streamTextWith appends with one blank line and mints an empty stream with the entry alone', () => {
    expect(streamTextWith('', '# a')).toBe('# a\n');
    expect(streamTextWith('# x\n\n\n', '# a\n')).toBe('# x\n\n# a\n');
  });
});

describe('a landed act founds no second time (the-wake.names.its-act)', () => {
  const words = "# landed 2061ada51 · ''First lane.'' Done before.\n\n# ''Other.'' Open.";
  it("refuses act-landed where any of the shrine's streams already holds the heading landed, and moves nothing", async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: SHRINE(FIRST) }, { [`${FIRST}/first-lane.lands.it`]: words });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).rejects.toMatchObject({ reason: 'act-landed', message: expect.stringContaining(`[prefix[${FIRST}/]sort[title]]`) });
    expect(g.log).toEqual([]);
    expect(g.held.get(COURSE)!['text']).toBe(course);
  });
  it("founds where the same heading stands open beside a landed twin, or where the streams hold it nowhere", async () => {
    const g = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [FIRST]: SHRINE(FIRST) }, { [FIRST_COURSE]: `${words}\n\n# ''First lane.'' Again, open.` });
    expect((await foundLane(g.ground, { slug: 'first-lane', lead: 'First lane' })).decision).toBe('founded');
    const h = groundOf({ [COURSE]: { title: COURSE, text: course } }, { [SECOND]: SHRINE(SECOND) }, { [SECOND_COURSE]: words });
    expect((await foundLane(h.ground, { slug: 'second-lane', lead: 'Second lane' })).decision).toBe('founded');
  });
  it("a course entry that opens closed refuses, and a preview refuses the same", async () => {
    const closedCourse = "!! Rank\n\n# landed abc1234 · ''First lane.'' Done.\n";
    const g = groundOf({ [COURSE]: { title: COURSE, text: closedCourse } }, { [FIRST]: SHRINE(FIRST) });
    await expect(foundLane(g.ground, { slug: 'first-lane', lead: 'landed abc1234', preview: true })).rejects.toMatchObject({ reason: 'act-landed' });
  });
});
