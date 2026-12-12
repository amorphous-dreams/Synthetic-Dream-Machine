/**
 * dry-proof — a dry door proves the store's heads stood still (source over report).
 * Fakes for the readers; one real Automerge store for the lane-found preview. No live house.
 */
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { AutomergeDocStore } from '@lararium/mesh/automerge-doc-store';
import { emptyLarDoc } from '@lararium/mesh/base-doc';
import type { ChangeOrigin } from '@lararium/mesh/tiddler-store';
import { provingDry } from '../src/dry-proof.js';
import { COURSE, foundLane } from '../src/lane-founding.js';
import { storeGroundOf, WORKING_BAG, type FoundingStore } from '../src/lane-found-verb.js';
import { stampCarrier } from '@lararium/memetic-frame';
import { spiritOf } from '@lararium/mesh/spirit-stack';
import { normalizeMemeSource } from '../src/meme-normalize.js';
import { storeMemeSink } from '../src/meme-sinks.js';
import { placeMeme } from '../src/place-meme.js';

const Repo = createRequire(import.meta.resolve('@lararium/mesh'))('@automerge/automerge-repo').Repo as new (o: { network: [] }) => { create<T>(d: T): unknown; shutdown(): Promise<void> };
const origin: ChangeOrigin = { kind: 'lares-verb', requestId: 'dry-proof-test' };
// The founding sets its entry into the Spirit's shrine (work-folds-into-the-shrine), so the shrine stands before it founds.
const SHRINE = spiritOf('alpha');
const shrineText = stampCarrier(normalizeMemeSource(`<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n<<^ code=\`&#x0001;\` from=\`?\` to=\`${SHRINE}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\ntitle     = "${SHRINE}"\ntype      = "text/memetic-wikitext+tiddlywiki"\nuri-path  = "ha.ka.ba/shrine/spirit/alpha"\n\`\`\`\n\n<<~ ahu slot=\`#/orders\`>>\n\nCarry the lane.\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`).text);

describe('provingDry', () => {
  it('RED: heads that stand still prove the dry run wrote nothing', async () => {
    const { answer, proof } = await provingDry(() => ['h1', 'h2'], async () => 'previewed');
    expect(answer).toBe('previewed');
    expect(proof).toEqual({ proved: true, before: ['h1', 'h2'], after: ['h1', 'h2'] });
  });
  it('RED: heads that moved refuse dry-wrote and name both readings', async () => {
    let heads = ['h1'];
    await expect(provingDry(() => heads, async () => { heads = ['h1', 'h3']; return 'x'; })).rejects.toMatchObject({ reason: 'dry-wrote', message: expect.stringContaining('h1 -> h1,h3') });
  });
  it('RED: a store that answers no heads proves nothing, and says so', async () => {
    const { proof } = await provingDry(() => null, async () => 1);
    expect(proof.proved).toBe(false);
    expect(proof.why).toMatch(/no heads/);
  });
  it('a real store: the lane-found preview leaves the heads level; the real founding moves them', async () => {
    const repo = new Repo({ network: [] });
    const store = new AutomergeDocStore(repo.create(emptyLarDoc()) as never, WORKING_BAG);
    await store.put({ tiddler: { title: COURSE, text: "!! Rank\n\n# ''A.'' Alpha.\n" } }, origin);
    expect((await placeMeme({ uri: SHRINE, text: shrineText, holdAnswer: true }, storeMemeSink(store as never, WORKING_BAG, origin))).decision).toBe('ingest');
    const ground = storeGroundOf(store as unknown as FoundingStore, WORKING_BAG, origin);
    const dry = await provingDry(() => store.headsNow(), () => foundLane(ground, { slug: 'alpha', lead: 'A.', preview: true }));
    expect(dry.proof.proved).toBe(true);
    await expect(provingDry(() => store.headsNow(), () => foundLane(ground, { slug: 'alpha', lead: 'A.' }))).rejects.toMatchObject({ reason: 'dry-wrote' });
    await repo.shutdown();
  });
});
