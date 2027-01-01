/** A lit face's catalog says which locks others handed it at the one door that opens it, however late it opens, until the face leaves. */
import { expect, test } from "vitest";
import { automergeSave } from "@lararium/mesh/automerge";
import { parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { privateDocUrl } from "@lararium/mesh/layer-address";
import { wikiUri } from "@lararium/mesh/lar-uris";
import { pinnedDoc } from "@lararium/mesh/pinned-doc";
import { storedRecord } from "@lararium/mesh/stored-record";
import { faceBindings, type BindingContext, type FaceBindingPorts } from "../src/face-bindings.js";
import type { HiveDoor } from "../src/hive-port.js";
import { memoryRepo } from "./memory-repo.js";

const ENGINEER = "ab".repeat(32);

test("RED: a face's own catalog, begun in its home at the light or at a later mount, hears each lock a share lands there", async () => {
  const repo = memoryRepo(), heard: string[] = [], begun: string[] = [], secret = "11".repeat(32);
  const bindings = faceBindings({
    auth: { atom: { key: "cd".repeat(32) }, handleIndex: 0 }, onStop: () => {}, owns: () => {}, siblings: () => new Map(),
    hiveDoor: async () => ({ begins: async (id: string) => { begun.push(id); }, handed: async (_id: string, locks: readonly string[]) => { heard.push(locks.join()); } }) as unknown as HiveDoor,
  } as unknown as FaceBindingPorts);
  const catalog = await bindings.beginsCatalog({ repo } as unknown as BindingContext, ENGINEER, secret);
  expect(begun, "its own home begins it").toEqual([catalog.documentId]);
  const url = privateDocUrl("seeds"), title = `${wikiUri(`id-${"g".repeat(26)}`)}/stores/${parseAutomergeUrl(url as never).documentId}`;
  await catalog.change((d) => { d.tiddlers[title] = storedRecord({ tiddler: { title, text: url, kind: "registry", owner: "0xsteward", locks: "lock-seeds" } } as never) as never; });
  await expect.poll(() => heard).toContain("lock-seeds");
});

test("RED: a catalog that would not open at the light says its locks once it opens, says each later one, and falls quiet when the face leaves", async () => {
  const repo = memoryRepo(), catalog = await repo.import<LarDoc>(automergeSave(pinnedDoc(emptyLarDoc() as never)));
  const handed: string[] = [], shares = async (word: string): Promise<string> => {
    const url = privateDocUrl(word), id = parseAutomergeUrl(url as never).documentId, title = `${wikiUri(`id-${"g".repeat(26)}`)}/stores/${id}`;
    await catalog.change((d) => { d.tiddlers[title] = storedRecord({ tiddler: { title, text: url, kind: "registry", owner: "0xsteward", locks: `lock-${word}` } } as never) as never; });
    return id;
  };
  const seeds = await shares("seeds");
  let opens = false, lit = true;
  const ctx = { repo: { find: async () => { if (!opens) throw new Error("the catalog has not arrived"); return catalog; } } } as unknown as BindingContext;
  const bindings = faceBindings({
    auth: { atom: { key: "cd".repeat(32) }, handleIndex: 0 }, onStop: () => {}, owns: () => {},
    siblings: () => new Map(lit ? [[ENGINEER, { handleIndex: 1, personaGroupId: "0xengineer", atom: { key: ENGINEER }, faceAddressSecret: "11".repeat(32) }]] : []),
    hiveDoor: async (key: string) => ({ handed: async (id: string, locks: readonly string[]) => { handed.push(`${key === ENGINEER ? "engineer" : key} ${id} ${locks.join()}`); } }) as unknown as HiveDoor,
  } as unknown as FaceBindingPorts);
  const engineer = () => bindings.catalogOfFace(ctx, bindings.litFaceOf(ctx, 1));
  await expect(engineer()).rejects.toThrow();
  expect(handed).toEqual([]);
  opens = true;
  await engineer();
  expect(handed, "whoever opens it reads behind the locks").toEqual([`engineer ${seeds} lock-seeds`]);
  await engineer();
  expect(handed, "CONTROL: a second reader says nothing again").toHaveLength(1);

  const soup = await shares("soup");
  await expect.poll(() => handed).toContain(`engineer ${soup} lock-soup`);

  bindings.faceLeft(ENGINEER);
  const before = handed.length;
  await shares("bread");
  expect(handed, "a face that left hears nothing").toHaveLength(before);
  await engineer();
  expect(handed.filter((one) => one.endsWith("lock-bread")), "lit again, it hears them all").toHaveLength(1);
});
