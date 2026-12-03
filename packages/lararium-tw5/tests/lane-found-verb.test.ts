import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { AutomergeDocStore } from '@lararium/mesh/automerge-doc-store';
import { emptyLarDoc } from '@lararium/mesh/base-doc';
import type { ChangeOrigin } from '@lararium/mesh/tiddler-store';
import { COURSE, foundLane, workTitleOf } from '../src/lane-founding.js';
import { storeGroundOf, WORKING_BAG, type FoundingStore } from '../src/lane-found-verb.js';

const Repo = createRequire(import.meta.resolve('@lararium/mesh'))('@automerge/automerge-repo').Repo as new (o: { network: [] }) => { create<T>(d: T): unknown; shutdown(): Promise<void> };
const origin: ChangeOrigin = { kind: 'lares-verb', requestId: 'lane-found-test' };
const course = "!! Rank\n\n# ''A.'' Alpha.\n## child\n# ''B.'' Beta.\n";

async function standing() {
  const repo = new Repo({ network: [] });
  const store = new AutomergeDocStore(repo.create(emptyLarDoc()) as never, WORKING_BAG);
  await store.put({ tiddler: { title: COURSE, text: course } }, origin);
  return { repo, store };
}

describe('the founding ground over a bag store', () => {
  it('lands the course and the work record as one change', async () => {
    const { repo, store } = await standing();
    const a = await foundLane(storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin), { slug: 'alpha', lead: 'A.' });
    expect(a.decision).toBe('founded');
    expect((await store.get(COURSE))!.tiddler['text']).toBe("!! Rank\n\n# ''B.'' Beta.\n");
    expect((await store.get(workTitleOf('alpha')))!.tiddler['text']).toContain("# ''A.'' Alpha.\n## child\n");
    expect((await store.get('lar:///ha.ka.ba/kahua/memory/touch/alpha'))!.tiddler['text']).toContain(`[[${COURSE}]]`);
    await repo.shutdown();
  });
  it('a dry founding previews and leaves the course and the work title untouched', async () => {
    const { repo, store } = await standing();
    const a = await foundLane(storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin), { slug: 'alpha', lead: 'A.', preview: true });
    expect(a.decision).toBe('preview');
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course);
    expect(await store.get(workTitleOf('alpha'))).toBeNull();
    await repo.shutdown();
  });
  it('refuses `moved` and leaves both untouched when another hand writes the course before the change', async () => {
    const { repo, store } = await standing();
    const ground = storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin);
    const raced = { ...ground, change: async (puts: Parameters<typeof ground.change>[0], guard: () => void) => {
      await store.put({ tiddler: { title: COURSE, text: course + '# C.\n' } }, origin);
      return ground.change(puts, guard);
    } };
    await expect(foundLane(raced, { slug: 'alpha', lead: 'A.' })).rejects.toMatchObject({ reason: 'moved' });
    expect(await store.get(workTitleOf('alpha'))).toBeNull();
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course + '# C.\n');
    await repo.shutdown();
  });
});
