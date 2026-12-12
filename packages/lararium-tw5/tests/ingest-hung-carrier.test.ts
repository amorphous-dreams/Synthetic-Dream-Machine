import { expect, test } from "vitest";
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
    const wave = await makeActionReactorFor("INGEST", { composite })(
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
