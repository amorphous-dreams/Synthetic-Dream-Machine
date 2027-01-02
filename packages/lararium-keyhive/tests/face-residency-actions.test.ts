import { expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import type { ActionVerb } from "@lararium/mesh/residency-actions";
import { MemoryTiddlerStore, type VerbContext } from "@lararium/tw5";
import { tw5 } from "../../lararium-tw5/tests/test-tw5.js";
import { faceAsks } from "../src/face-ask.js";
import { faceAction } from "../src/face-action.js";
import { lightAFace } from "../src/house-verbs.js";

const from = "lar:///test/from", to = "lar:///test/to", origin = { kind: "tw-local", instanceId: "test" } as const;
const keys = ["a".repeat(64), "b".repeat(64)], faces = keys.map((key, handleIndex) => ({ atom: { key }, handleIndex }));
const asks = faceAsks({ placeVerifyingKey: "c".repeat(64), registerBags: [] } as never, ((at: { presenter?: string }) => faces.find((face) => face.atom.key === at.presenter) ?? null) as never, lightAFace);
const context = (action: string, presenter?: string) => ({ presenter, cap: async () => ({ ok: true }), invocation: { action, requestId: "request", requestedBy: "test" } } as unknown as VerbContext);

for (const verb of ["ADD", "COPY", "MOVE", "CLEAR", "DROP"] as const satisfies readonly ActionVerb[]) {
  test(`${verb} acts on the requesting face's own bags`, async () => {
    const sources = keys.map(() => new MemoryTiddlerStore(from)), destinations = keys.map(() => new MemoryTiddlerStore(to));
    const composites = sources.map((source, i) => {
      const composite = new CompositeStore();
      void composite.addLayer({ bagId: from, store: source, writable: true });
      void composite.addLayer({ bagId: to, store: destinations[i]!, writable: true });
      return composite;
    });
    for (let i = 0; i < keys.length; i++) await sources[i]!.put({ tiddler: { title: `lar:///face-${i}`, text: `words-${i}` } }, origin);
    const run = faceAction(verb, asks, (face) => ({ composite: composites[face.handleIndex!]!, tw5 }));
    for (let i = 0; i < keys.length; i++) {
      const args = verb === "CLEAR" || verb === "DROP" ? { bag: from } : { title: `lar:///face-${i}`, "from-bag": from, "to-bag": to, "change-id": `change-${i}` };
      await expect(run(args, context(verb, keys[i]))).resolves.toMatchObject({ verb });
      if (verb === "CLEAR" || verb === "DROP") {
        expect((await sources[i]!.get(`lar:///face-${i}`))?.meta?.deleted).toBe(true);
        if (i === 0) expect((await sources[1]!.get("lar:///face-1"))?.tiddler.text).toBe("words-1");
      } else {
        expect((await destinations[i]!.get(`lar:///face-${i}`))?.tiddler.text).toBe(`words-${i}`);
        expect(await destinations[i]!.get(`lar:///face-${1-i}`)).toBeNull();
      }
    }
    await expect(run({}, context(verb))).rejects.toMatchObject({ reason: "waking-floor" });
  });
}
