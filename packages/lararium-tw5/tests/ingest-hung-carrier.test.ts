import { expect, test } from "vitest";
import { carrierHash } from "@lararium/mesh/crypto";
import { tw5 } from "./test-tw5.js";
import { wikiSkip } from "./test-wiki.js";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor } from "../src/action-handler.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { placeMeme, type MemeSink } from "../src/place-meme.js";
import type { TiddlerFields } from "../src/deserializer.js";
import type { VerbContext } from "../src/verb-dispatcher.js";

const BAG = "lar:///ha.ka.ba/bags/ingest-hung";
const HUNG = "lar:///t.hung/carrier";
const FREE = "lar:///t.free/carrier";
const meme = (title: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  `\`\`\`toml meta\nuri-path = "${title.slice("lar:///".length)}"\n\`\`\`\n\nprose\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

test("a hung carrier lets another family land before it settles", async () => {
  const records = new Map<string, TiddlerFields>();
  const sink: MemeSink = {
    titles: () => [...records.keys()], read: (title) => records.get(title),
    land: (fields) => { records.set(String(fields.title), fields); },
    tombstone: (title) => { records.delete(title); },
  };
  let release!: () => void;
  let entered!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const inVet = new Promise<void>((resolve) => { entered = resolve; });
  const hung = placeMeme({ uri: HUNG, text: meme(HUNG), holdAnswer: true, vet: () => { entered(); return held; } }, sink);
  await inVet;
  expect(records.has(HUNG)).toBe(false);

  try {
    const composite = new CompositeStore();
    const store = new MemoryTiddlerStore();
    composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
    const invocation = { requestId: "hung", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-10-25" } as unknown as Verb;
    const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
    const wave = await makeActionReactorFor("INGEST", { tw5, composite })(
      { "source-uri": "file:///staged/free.mem", "to-bag": BAG, "change-id": "chg-free", carriers: [
        { uri: FREE, text: meme(FREE), diskHash: "sha256:01", syncedHash: null },
      ] }, ctx,
    ) as Record<string, unknown>;
    expect(wave["carriers"]).toMatchObject([{ uri: FREE, decision: "ingest" }]);
    expect(await store.get(FREE)).toBeTruthy();
    expect(records.has(HUNG)).toBe(false);
  } finally {
    release();
  }
  expect((await hung).decision).toBe("ingest");
  expect(records.has(HUNG)).toBe(true);
});

test("another carrier in the same wave lands while a body waits", async () => {
  const { createHash } = await import("node:crypto");
  const bytes = new TextEncoder().encode(meme(HUNG));
  const cid = createHash("sha256").update(bytes).digest("hex");
  let release!: () => void;
  let entered!: () => void;
  let landed!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const inResolver = new Promise<void>((resolve) => { entered = resolve; });
  const freeLanded = new Promise<void>((resolve) => { landed = resolve; });
  const composite = new CompositeStore();
  const store = new MemoryTiddlerStore();
  store.subscribe((change) => { if (change.title === FREE && change.record) landed(); });
  composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
  const invocation = { requestId: "same-wave", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-10-25" } as unknown as Verb;
  const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
  const wave = makeActionReactorFor("INGEST", { tw5, composite, resolveByCid: async () => { entered(); await held; return bytes; } })(
    { "source-uri": "file:///staged/wave.mem", "to-bag": BAG, "change-id": "chg-wave", carriers: [
      { uri: HUNG, textCid: cid, diskHash: "sha256:01", syncedHash: null },
      { uri: FREE, text: meme(FREE), diskHash: "sha256:02", syncedHash: null },
    ] }, ctx,
  );
  try {
    await inResolver;
    await freeLanded;
    expect(await store.get(FREE)).toBeTruthy();
    expect(await store.get(HUNG)).toBeNull();
  } finally {
    release();
  }
  expect((await wave as Record<string, unknown>)["carriers"]).toMatchObject([
    { uri: HUNG, decision: "ingest" }, { uri: FREE, decision: "ingest" },
  ]);
});

test("another carrier in the same wave lands while a floor read waits", async () => {
  let release!: () => void;
  let entered!: () => void;
  let landed!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const inFloor = new Promise<void>((resolve) => { entered = resolve; });
  const freeLanded = new Promise<void>((resolve) => { landed = resolve; });
  const composite = new CompositeStore();
  const getLive = composite.getLive.bind(composite);
  composite.getLive = async (title) => {
    if (title === HUNG) { entered(); await held; }
    return getLive(title);
  };
  const store = new MemoryTiddlerStore();
  store.subscribe((change) => { if (change.title === FREE && change.record) landed(); });
  composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
  const invocation = { requestId: "floor-wave", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-10-25" } as unknown as Verb;
  const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
  const wave = makeActionReactorFor("INGEST", { tw5, composite })(
    { "source-uri": "file:///staged/wave.mem", "to-bag": BAG, "change-id": "chg-floor", carriers: [
      { uri: HUNG, text: meme(HUNG), diskHash: "sha256:01", syncedHash: null },
      { uri: FREE, text: meme(FREE), diskHash: "sha256:02", syncedHash: null },
    ] }, ctx,
  );
  try {
    await inFloor;
    await freeLanded;
    expect(await store.get(FREE)).toBeTruthy();
    expect(await store.get(HUNG)).toBeNull();
  } finally {
    release();
  }
  expect((await wave as Record<string, unknown>)["carriers"]).toMatchObject([
    { uri: HUNG, decision: "ingest" }, { uri: FREE, decision: "ingest" },
  ]);
});

test.skipIf(wikiSkip)("two packs in one wave both stand in the aside maps", async () => {
  const composite = new CompositeStore();
  const store = new MemoryTiddlerStore();
  composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
  const pack = (n: string): { uri: string; text: string; ext: string; diskHash: string; syncedHash: null } => {
    const text = `${JSON.stringify([{ title: `lar:///t.pack/${n}-one`, text: "one" }, { title: `lar:///t.pack/${n}-two`, text: "two" }])}\n`;
    return { uri: `lar:///t.pack/${n}`, text, ext: ".json", diskHash: carrierHash(text), syncedHash: null };
  };
  const invocation = { requestId: "packs", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-10-25" } as unknown as Verb;
  const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
  await makeActionReactorFor("INGEST", { tw5, composite })(
    { "source-uri": "file:///staged/packs", "to-bag": BAG, "change-id": "chg-packs", carriers: [pack("a"), pack("b")] }, ctx,
  );
  const paths = JSON.parse(String((await store.get("$:/config/OriginalTiddlerPaths"))!.tiddler["text"])) as Record<string, string>;
  const hashes = JSON.parse(String((await store.get("$:/config/OriginalTiddlerHashes"))!.tiddler["text"])) as Record<string, string>;
  expect(Object.keys(paths).sort()).toEqual(["lar:///t.pack/a-one", "lar:///t.pack/a-two", "lar:///t.pack/b-one", "lar:///t.pack/b-two"]);
  expect(Object.keys(hashes).sort()).toEqual(["lar:///t.pack/a-one", "lar:///t.pack/a-two", "lar:///t.pack/b-one", "lar:///t.pack/b-two"]);
}, 60_000);

/**
 * A FLOOR READ THAT HANGS UNDER ONE CARRIER, at each native grain: the lane reads the floor beneath every title the carrier's parse
 * yields before the carrier enters the write chain, so the wave's other carrier lands while it waits. A pack's floor stands under
 * its members' titles, a single native carrier's under its own address.
 */
async function hungFloorWave(hungTitle: string, hung: { uri: string; text: string; ext: string }): Promise<{ wave: Record<string, unknown>; store: MemoryTiddlerStore }> {
  let release!: () => void;
  let entered!: () => void;
  let landed!: () => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const inFloor = new Promise<void>((resolve) => { entered = resolve; });
  const freeLanded = new Promise<void>((resolve) => { landed = resolve; });
  const composite = new CompositeStore();
  const getLive = composite.getLive.bind(composite);
  composite.getLive = async (title) => {
    if (title === hungTitle) { entered(); await held; }
    return getLive(title);
  };
  const store = new MemoryTiddlerStore();
  store.subscribe((change) => { if (change.title === FREE && change.record) landed(); });
  composite.addLayer({ bagId: BAG, store, writable: true, defaultWritable: true });
  const invocation = { requestId: "native-floor", title: "ingest", action: "INGEST", args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "test", requestedAt: "2026-12-14" } as unknown as Verb;
  const ctx = { daemon: composite, invocation, cap: async () => ({ ok: true }) } as unknown as VerbContext;
  const wave = makeActionReactorFor("INGEST", { tw5, composite })(
    { "source-uri": "file:///staged/native-floor", "to-bag": BAG, "change-id": "chg-native-floor", carriers: [
      { ...hung, diskHash: carrierHash(hung.text), syncedHash: null },
      { uri: FREE, text: meme(FREE), diskHash: "sha256:02", syncedHash: null },
    ] }, ctx,
  );
  try {
    await inFloor;
    await freeLanded;
    expect(await store.get(FREE)).toBeTruthy();
    expect(await store.get(hungTitle)).toBeNull();
  } finally {
    release();
  }
  return { wave: await wave as Record<string, unknown>, store };
}

test.skipIf(wikiSkip)("another carrier in the same wave lands while a pack member's floor read waits", async () => {
  const PACK = "lar:///t.pack/hung";
  const text = `${JSON.stringify([{ title: `${PACK}-one`, text: "one" }, { title: `${PACK}-two`, text: "two" }])}\n`;
  const { wave, store } = await hungFloorWave(`${PACK}-one`, { uri: PACK, text, ext: ".json" });
  expect((wave["carriers"] as Array<Record<string, unknown>>)[1]).toMatchObject({ uri: FREE, decision: "ingest" });
  expect((await store.get(`${PACK}-one`))?.tiddler["text"]).toBe("one");
  expect((await store.get(`${PACK}-two`))?.tiddler["text"]).toBe("two");
}, 60_000);

test.skipIf(wikiSkip)("another carrier in the same wave lands while a single native carrier's floor read waits", async () => {
  const NATIVE = "lar:///t.native/hung";
  const { wave, store } = await hungFloorWave(NATIVE, { uri: NATIVE, text: "plain words\n", ext: ".txt" });
  expect(wave["carriers"]).toMatchObject([{ uri: NATIVE, decision: "ingest" }, { uri: FREE, decision: "ingest" }]);
  expect((await store.get(NATIVE))?.tiddler["text"]).toBe("plain words\n");
}, 60_000);
