import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { AutomergeDocStore } from '@lararium/mesh/automerge-doc-store';
import { emptyLarDoc } from '@lararium/mesh/base-doc';
import type { ChangeOrigin } from '@lararium/mesh/tiddler-store';
import { COURSE, leaveCourse } from '../src/course-leaving.js';
import { storeGroundOf, WORKING_BAG, type CourseStore } from '../src/course-leave-verb.js';

const Repo = createRequire(import.meta.resolve('@lararium/mesh'))('@automerge/automerge-repo').Repo as new (o: { network: [] }) => { create<T>(d: T): unknown; shutdown(): Promise<void> };
const origin: ChangeOrigin = { kind: 'lares-verb', requestId: 'course-leave-test' };
const course = "!! Rank\n\n# ''A.'' Alpha.\n## child\n# ''B.'' Beta.\n";

async function standing() {
  const repo = new Repo({ network: [] });
  const store = new AutomergeDocStore(repo.create(emptyLarDoc()) as never, WORKING_BAG);
  await store.put({ tiddler: { title: COURSE, text: course } }, origin);
  return { repo, store };
}

describe('the course ground over a bag store cuts the item under the course\'s base guard', () => {
  it('lands the course without the item', async () => {
    const { repo, store } = await standing();
    const a = await leaveCourse(storeGroundOf(store as unknown as CourseStore, WORKING_BAG, origin), { title: 'A.' });
    expect(a).toMatchObject({ decision: 'left', entry: "# ''A.'' Alpha.\n## child\n" });
    expect((await store.get(COURSE))!.tiddler['text']).toBe("!! Rank\n\n# ''B.'' Beta.\n");
    await repo.shutdown();
  });
  it('a preview leaves the course untouched', async () => {
    const { repo, store } = await standing();
    expect((await leaveCourse(storeGroundOf(store as unknown as CourseStore, WORKING_BAG, origin), { title: 'A.', preview: true })).decision).toBe('preview');
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course);
    await repo.shutdown();
  });
  it('refuses `moved` and leaves the course as another hand wrote it', async () => {
    const { repo, store } = await standing();
    const ground = storeGroundOf(store as unknown as CourseStore, WORKING_BAG, origin);
    const raced = { ...ground, change: async (...a: Parameters<typeof ground.change>) => {
      await store.put({ tiddler: { title: COURSE, text: course + '# C.\n' } }, origin);
      return ground.change(...a);
    } };
    await expect(leaveCourse(raced, { title: 'A.' })).rejects.toMatchObject({ reason: 'moved' });
    expect((await store.get(COURSE))!.tiddler['text']).toBe(course + '# C.\n');
    await repo.shutdown();
  });
});
