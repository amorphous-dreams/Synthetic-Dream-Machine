import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { stampCarrier } from '@lararium/memetic-frame';
import { AutomergeDocStore } from '@lararium/mesh/automerge-doc-store';
import { emptyLarDoc } from '@lararium/mesh/base-doc';
import { spiritOf, workSlotOf } from '@lararium/mesh/spirit-stack';
import type { ChangeOrigin } from '@lararium/mesh/tiddler-store';
import { COURSE, foundLane } from '../src/lane-founding.js';
import { storeGroundOf, WORKING_BAG, type FoundingStore } from '../src/lane-found-verb.js';
import { normalizeMemeSource } from '../src/meme-normalize.js';
import { storeMemeSink } from '../src/meme-sinks.js';
import { placeMeme, readMeme } from '../src/place-meme.js';

const Repo = createRequire(import.meta.resolve('@lararium/mesh'))('@automerge/automerge-repo').Repo as new (o: { network: [] }) => { create<T>(d: T): unknown; shutdown(): Promise<void> };
const origin: ChangeOrigin = { kind: 'lares-verb', requestId: 'lane-found-test' };
const course = "!! Rank\n\n# ''A.'' Alpha.\n## child\n# ''B.'' Beta.\n";
const SHRINE = spiritOf('alpha');

const shrineText = (orders: string): string => stampCarrier(normalizeMemeSource(`<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n<<^ code=\`&#x0001;\` from=\`?\` to=\`${SHRINE}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\ntitle     = "${SHRINE}"\ntype      = "text/memetic-wikitext+tiddlywiki"\nuri-path  = "ha.ka.ba/shrine/spirit/alpha"\n\`\`\`\n\n<<~ ahu slot=\`#/orders\`>>\n\n${orders}\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`).text);

async function standing() {
  const repo = new Repo({ network: [] });
  const store = new AutomergeDocStore(repo.create(emptyLarDoc()) as never, WORKING_BAG);
  await store.put({ tiddler: { title: COURSE, text: course } }, origin);
  const placed = await placeMeme({ uri: SHRINE, text: shrineText('Carry the lane.'), holdAnswer: true }, storeMemeSink(store as never, WORKING_BAG, origin));
  expect(placed.decision).toBe('ingest');
  return { repo, store };
}

describe('the founding ground over a bag store sets the entry into the shrine', () => {
  it('lands the course and the shrine family as one change, the entry standing in the work slot', async () => {
    const { repo, store } = await standing();
    const a = await foundLane(storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin), { slug: 'alpha', lead: 'A.' });
    expect(a).toMatchObject({ decision: 'founded', work: workSlotOf('alpha'), created: true });
    expect((await store.get(COURSE))!.tiddler['text']).toBe("!! Rank\n\n# ''B.'' Beta.\n");
    expect(String((await store.get(workSlotOf('alpha')))!.tiddler['text'])).toContain("# ''A.'' Alpha.\n## child");
    const whole = await readMeme(SHRINE, storeMemeSink(store as never, WORKING_BAG, origin));
    expect(whole!.text).toContain('Carry the lane.');
    expect((await store.get('lar:///ha.ka.ba/memory/touch/alpha'))!.tiddler['text']).toContain(`[[${SHRINE}]]`);
    await repo.shutdown();
  });
  it('a dry founding previews and leaves the course and the shrine untouched', async () => {
    const { repo, store } = await standing();
    const a = await foundLane(storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin), { slug: 'alpha', lead: 'A.', preview: true });
    expect(a.decision).toBe('preview');
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course);
    expect(await store.get(workSlotOf('alpha'))).toBeNull();
    await repo.shutdown();
  });
  it('refuses `moved` and leaves both untouched when another hand writes the course before the change', async () => {
    const { repo, store } = await standing();
    const ground = storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin);
    const raced = { ...ground, change: async (...a: Parameters<typeof ground.change>) => {
      await store.put({ tiddler: { title: COURSE, text: course + '# C.\n' } }, origin);
      return ground.change(...a);
    } };
    await expect(foundLane(raced, { slug: 'alpha', lead: 'A.' })).rejects.toMatchObject({ reason: 'moved' });
    expect(await store.get(workSlotOf('alpha'))).toBeNull();
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course + '# C.\n');
    await repo.shutdown();
  });
  it('refuses `moved` naming the shrine when another hand trues it before the change', async () => {
    const { repo, store } = await standing();
    const ground = storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin);
    const raced = { ...ground, change: async (...a: Parameters<typeof ground.change>) => {
      const sink = storeMemeSink(store as never, WORKING_BAG, origin);
      const base = (await readMeme(SHRINE, sink))!.canonicalHash;
      await placeMeme({ uri: SHRINE, text: shrineText('A rival order.'), baseHash: base, holdAnswer: true }, sink);
      return ground.change(...a);
    } };
    await expect(foundLane(raced, { slug: 'alpha', lead: 'A.' })).rejects.toMatchObject({ reason: 'moved', message: expect.stringContaining(SHRINE) });
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course);
    expect(await store.get(workSlotOf('alpha'))).toBeNull();
    await repo.shutdown();
  });
});
