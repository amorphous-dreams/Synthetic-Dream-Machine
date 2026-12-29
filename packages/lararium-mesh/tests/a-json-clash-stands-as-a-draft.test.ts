/**
 * A TIDDLER PARTS INTO PAGE AND DRAFT ONLY WHERE NO ONE VALUE HOLDS WHAT BOTH HANDS SAID, inside a JSON text as in a line of words
 * (lar:///ha.ka.ba/kina/a-json-clash-loses-a-value). Two devices write apart, then meet; both read alike.
 */
import { describe, expect, test } from "vitest";
import { AutomergeDocStore } from "../src/automerge-doc-store.js";
import { emptyLarDoc, type LarDoc } from "../src/base-doc.js";
import { draftsOffLive } from "../src/parallel-drafts.js";
import { oneMerge } from "../src/one-merge.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const hand = { kind: "tw-local", instanceId: "hand" } as const;
const JSON_TYPE = "application/json", DICT_TYPE = "application/x-tiddler-dictionary";

/** One page, two devices, each device's saves in turn; then both meet until nothing moves. Answers the text and the drafts, alike on both. */
async function meet(type: string, began: string, ours: string | string[], theirs: string | string[]): Promise<{ text: unknown; drafts: unknown[] }> {
  const repo = openRepo({ backend: new MemoryBackend() });
  const h1 = await repo.create<LarDoc>(emptyLarDoc()), one = new AutomergeDocStore(h1, "working");
  const say = (store: AutomergeDocStore, text: string) => store.put({ tiddler: { title: "T", type, text } }, hand, { base: store.headsNow()! });
  await say(one, began);
  const h2 = await repo.clone(h1), two = new AutomergeDocStore(h2, "working");
  for (const text of [ours].flat()) await say(one, text);
  for (const text of [theirs].flat()) await say(two, text);
  for (let pass = 0; pass < 3; pass++) { h1.merge(h2); h2.merge(h1); }
  const settled = one.headsNow();
  h1.merge(h2); h2.merge(h1);
  expect(one.headsNow(), "a further meeting moves nothing").toEqual(settled);
  const read = async (store: AutomergeDocStore) => ({ text: (await store.get("T"))!.tiddler.text, drafts: draftsOffLive(store.parallelDrafts("T")).map(({ tiddler }) => tiddler.text) });
  const answer = await read(one);
  expect(await read(two), "both devices read alike").toEqual(answer);
  return answer;
}

describe("two hands inside one JSON text", () => {
  test("RED: one key, two values: one stands and the other waits in a draft", async () => {
    const { text, drafts } = await meet(JSON_TYPE, '{"a":1,"b":1}', '{"a":"ours","b":1}', '{"a":"theirs","b":1}');
    expect([text, ...drafts].sort()).toEqual(['{"a":"ours","b":1}', '{"a":"theirs","b":1}']);
  });

  test("RED: one dictionary key, two values: the draft reads as a dictionary", async () => {
    const { text, drafts } = await meet(DICT_TYPE, "a: 1\nb: 1", "a: ours\nb: 1", "a: theirs\nb: 1");
    expect([text, ...drafts].sort()).toEqual(["a: ours\nb: 1", "a: theirs\nb: 1"]);
  });

  test("RED: two keys of one nested object both stand, over several saves, and nothing drafts", async () => {
    expect(await meet(JSON_TYPE, '{"o":{"x":1,"y":1,"z":1}}', ['{"o":{"x":2,"y":1,"z":1}}', '{"o":{"x":2,"y":1,"z":2}}'], '{"o":{"x":1,"y":2,"z":1}}'))
      .toEqual({ text: '{"o":{"x":2,"y":2,"z":2}}', drafts: [] });
  });

  test("RED: two hands each add to one nested list: both items stand", async () => {
    expect(await meet(JSON_TYPE, '{"tabs":["a"]}', '{"tabs":["a","ours"]}', '{"tabs":["a","theirs"]}')).toEqual({ text: expect.stringMatching(/^\{"tabs":\["a",("ours","theirs"|"theirs","ours")\]\}$/), drafts: [] });
  });

  test("RED: one item of a list, edited by both, stands once and the other waits in a draft", async () => {
    const { text, drafts } = await meet(JSON_TYPE, '[{"id":1,"v":0},{"id":2}]', '[{"id":1,"v":"ours"},{"id":2}]', '[{"id":1,"v":"theirs"},{"id":2}]');
    expect([text, ...drafts].sort()).toEqual(['[{"id":1,"v":"ours"},{"id":2}]', '[{"id":1,"v":"theirs"},{"id":2}]']);
  });

  test("a nested value one hand let go and the other wrote waits for a person", async () => {
    const { text, drafts } = await meet(JSON_TYPE, '{"o":{"x":1,"y":1}}', '{"o":{"y":1}}', '{"o":{"x":2,"y":1}}');
    expect([text, ...drafts].sort()).toEqual(['{"o":{"x":2,"y":1}}', '{"o":{"y":1}}']);
  });

  test("CONTROL: the same value from both hands, and different keys, raise nothing", async () => {
    expect(await meet(JSON_TYPE, '{"a":1}', '{"a":2}', '{"a":2}')).toEqual({ text: '{"a":2}', drafts: [] });
    expect(await meet(JSON_TYPE, '{"a":1,"b":1}', '{"a":2,"b":1}', '{"a":1,"b":2}')).toEqual({ text: '{"a":2,"b":2}', drafts: [] });
  });

  test("RED: a merge with no shared document reads the same: nested keys join, one key two ways names its field", () => {
    const at = (text: string) => ({ type: JSON_TYPE, text });
    expect(oneMerge("T", at('{"o":{"x":1,"y":1}}'), at('{"o":{"x":2,"y":1}}'), at('{"o":{"x":1,"y":2}}'))).toMatchObject({ merged: at('{"o":{"x":2,"y":2}}'), conflicts: [] });
    expect(oneMerge("T", at('{"a":1}'), at('{"a":"ours"}'), at('{"a":"theirs"}'))).toMatchObject({ merged: at('{"a":"theirs"}'), conflicts: ["text"], ours: at('{"a":"ours"}') });
  });
});
