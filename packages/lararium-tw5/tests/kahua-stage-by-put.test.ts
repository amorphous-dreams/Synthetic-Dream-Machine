/**
 * kahua-stage-by-put — the wiki's own put stages an entry into a face's local canon (`bags/daemon-<F>`), now that the kahua
 * door holds no `stage` act (ruling A, yin-collapse#17: one shape in the wiki).
 *
 * A framed meme put there rests as its FAMILY (root plus slots), and the recompose the kahua lift reads it through
 * (`recomposeMeme`) hands back the carrier byte for byte. Put MERGES fields over the standing entry where the old stage replaced
 * them; the stage takes put's law (one law for one intent), so a field a re-stage drops rides `unset`, and the lift's entry
 * digest covers whatever stands. Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import type { MemeVerbOptions } from "../src/meme-verbs.js";
import { makeTiddlerPutReactor } from "../src/tiddler-verbs.js";
import { recomposeMeme } from "../src/meme-project.js";
import { normalizeMemeSource } from "../src/meme-normalize.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { kahuHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const KAHU = await kahuHand();
const CANON = bagUri("daemon-6f1c2b9e-4d3a-4e5f-8a7b-0c1d2e3f4a5b");
const T = "lar:///ha.ka.ba/memory/test/two-slot";
const q = "`";
/** A two-slot carrier at `lares meme normalize`'s fixed point, its check already minted over its span. */
const CARRIER = [
  `<<!DOCTYPE type=${q}memetic-wikitext+tiddlywiki${q} spec=${q}lar:///ha.ka.ba/lares/api/pono/memetic-wikitext${q}>>`, "",
  `<<^ code=${q}&#x0001;${q} from=${q}?${q} to=${q}${T}${q}>>`, `<<^ code=${q}&#x0002;${q}>>`, "",
  "```toml meta", `title = "${T}"`, `type  = "text/memetic-wikitext+tiddlywiki"`, "```", "",
  "! Two slots", "",
  `<<~ ahu slot=${q}#/a${q}>>`, "", "!! A", "", "alpha body", "", "<<~/ahu>>", "",
  `<<~ ahu slot=${q}#/b${q}>>`, "", "!! B", "", "beta body", "", "<<~/ahu>>", "",
  `<<^ code=${q}&#x0003;${q} bcc=${q}ni:///sha-256;S7MzKMYCr0_H8l5pfJn9od5q2QLCmeR3uobQcadS_fw${q}>>`, "",
  `<<^ code=${q}&#x0004;${q} to=${q}?${q}>>`, "",
].join("\n");

const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

function rig() {
  const store = new MemoryTiddlerStore(CANON);
  const composite = new CompositeStore();
  composite.addLayer({ bagId: CANON, store, writable: true });
  const opts: MemeVerbOptions = { composite, kahuReach: KAHU, tw5: { $tw: { wiki: { getTiddlerText: () => "" } } } as unknown as MemeVerbOptions["tw5"] };
  const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)({ bag: CANON, because: "canon-copy-up", ...args }, ctx());
  const fields = async (title: string) => (await store.get(title))?.tiddler as Record<string, unknown> | undefined;
  return { store, put, fields };
}

describe("put stages an entry into the face's local canon", () => {
  test("a framed meme put lands as its family (root, #/a, #/b), and the lift's recompose hands back the normalized carrier byte for byte", async () => {
    expect(normalizeMemeSource(CARRIER).text).toBe(CARRIER);
    const r = rig();
    expect(await r.put({ title: T, text: CARRIER })).toMatchObject({ decision: "put" });
    const family = new Map<string, Record<string, unknown>>();
    for (const title of [T, `${T}#/a`, `${T}#/b`]) {
      const f = await r.fields(title);
      expect(f, title).toBeDefined();
      family.set(title, f!);
    }
    expect(String(family.get(T)!["text"])).not.toContain("alpha body");
    expect(recomposeMeme({ getTiddler: (t: string) => (family.has(t) ? { fields: family.get(t) } : undefined) } as never, T)).toBe(CARRIER);
  });

  test("the stage's field law: put merges fields over the standing entry where the old stage replaced them; CONTROL: `unset` drops the field a re-stage leaves out", async () => {
    const r = rig();
    await r.put({ title: "memo", text: "body", fields: { tags: "a", caption: "C" } });
    await r.put({ title: "memo", text: "body", fields: { tags: "b" } });
    expect(await r.fields("memo")).toMatchObject({ tags: "b", caption: "C" });
    await r.put({ title: "memo", text: "body", fields: { tags: "b" }, unset: ["caption"] });
    expect(await r.fields("memo")).not.toHaveProperty("caption");
    expect(await r.put({ title: "memo", text: "body", fields: { tags: "b" } })).toMatchObject({ decision: "noop" });
  });
});
