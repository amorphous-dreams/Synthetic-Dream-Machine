import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { MemoryTiddlerStore, type VerbContext } from "@lararium/tw5";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";
import { faceAsks } from "../src/face-ask.js";
import { faceAction } from "../src/face-action.js";
import { lightAFace } from "../src/house-verbs.js";

const bag = "lar:///ha.ka.ba/wikis/daemon/working", title = "lar:///test.ingest.face/page";
const meme = (text: string) => `<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "test.ingest.face/page"\n\`\`\`\n\n${text}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
test("an unnamed INGEST lands on the asking face and preserves the cross-face guard", async () => {
  const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
  const stores = keys.map(() => new MemoryTiddlerStore(bag));
  const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
  const composite = new CompositeStore();
  const wave = faceAction("INGEST", asks, () => ({ composite, tw5, faceTarget: async (face, target) => target !== bag || face === null || !stores[face] ? null : { store: stores[face]!, owner: face, worn: null } }));
  const ctx = (i: number) => ({ presenter: keys[i], worn: { ordinal: i, presenter: keys[i] }, cap: async () => ({ ok: true }), invocation: { action: "INGEST", requestId: `r${i}`, requestedBy: "test" } } as unknown as VerbContext);
  const args = (i: number) => ({ "source-uri": "/test", "to-bag": bag, "change-id": `chg-${i}`, carriers: [{ uri: title, text: meme(`words-${i}`), diskHash: `sha256:0${i}`, syncedHash: null }] });
  await wave(args(0), ctx(0));
  expect(String((await stores[0]!.get(title))?.tiddler.text)).toContain("words-0");
  expect(await stores[1]!.get(title)).toBeNull();
  await wave(args(1), ctx(1));
  expect(String((await stores[1]!.get(title))?.tiddler.text)).toContain("words-1");
  expect(String((await stores[0]!.get(title))?.tiddler.text)).toContain("words-0");
  const unattended = await wave({ ...args(0), carriers: [{ uri: title, text: meme("a conflicting file"), diskHash: "sha256:11", syncedHash: null }] }, { ...ctx(0), asker: "seat" });
  expect((unattended["carriers"] as Array<{ decision: string }>)[0]!.decision).toBe("conflict");
  expect(String((await stores[0]!.get(title))?.tiddler.text)).toContain("words-0");
  await expect(wave({ ...args(0), face: 1 }, ctx(0))).rejects.toMatchObject({ reason: "face-hand-refused" });
});
