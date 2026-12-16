/**
 * kukulu-names-the-seed — after a raise that stood, the kūkulu names a newer seed offer (the seed's floor) the release carries
 * than the vessel serves, by its own word, the floor card's title and the runnable line.
 * The vessel cuts its checkout's canon into its floor at each boot (floor-design §1).
 */
import { describe, expect, it, vi } from "vitest";
import { riteKukulu, stepInPhase, type RitePorts, type StandReading } from "../src/rite-kukulu.js";

const HEAD = "a".repeat(40), IMAGE = "sha256:" + "ab".repeat(32);
const READING: StandReading = { revision: HEAD, image: IMAGE, how: "built", vessel: "standing", current: false, pulama: "level", lit: true, admitted: true, offer: false };
const ABSENT = { ok: false as const, code: "lei-absent", message: "no lei" };
const CARD = "lar:///ha.ka.ba/lares/floor/0123456789ab";

function fakes(over: { raise?: number } = {}) {
  const said: string[] = [];
  const ports: RitePorts = {
    checkout: async () => ({ head: HEAD, branch: "main" }),
    stage: async () => ({ code: 0, reading: READING }),
    raise: async () => over.raise ?? 0,
    tty: () => true,
    entry: async () => ABSENT,
    say: (line) => { said.push(line); },
  };
  return { ports, said };
}
const offer = (floor: string) => async () => ({ record: { engine: "e", grammar: "g", lararium: "l", plugins: "p", floor: "f1" }, seed: { cid: "bafyseed", digests: { engine: "e", grammar: "g", lararium: "l", plugins: "p", floor } } });

describe("kukulu: the seed line after the raise", () => {
  it("RED: a newer seed's floor names the seed offer by its own word, the card's title and the runnable line; the phase reads 9-seed", async () => {
    const f = fakes();
    const out = await riteKukulu({ ...f.ports, seedOffer: offer("f2"), floorCard: async () => ({ title: CARD }) }, {});
    const text = f.said.join("\n");
    expect(text).toContain("the image offers a newer seed (the seed's floor moved); the new vessel follows it at its boot");
    expect(text).toContain(CARD);
    expect(text).toContain("`lares vessel floor status grain=seed`");
    expect(out).toMatchObject({ data: { floor: { moved: true, card: CARD } } });
    expect(stepInPhase(out.data)).toBe("9-seed");
  });

  it("RED (floor.road.reads-whole): a quiet day stood no new vessel, so the seed line promises no boot it never made", async () => {
    const f = fakes();
    const quiet: RitePorts = { ...f.ports, stage: async () => ({ code: 0, reading: { ...READING, current: true } }), seedOffer: offer("f2"), floorCard: async () => ({ title: CARD }) };
    const out = await riteKukulu(quiet, {});
    const text = f.said.join("\n");
    expect(out.data).toMatchObject({ quiet: true, floor: { moved: true } });
    expect(text).toContain("the vessel already runs this image and no new vessel booted this run");
    expect(text).not.toContain("the new vessel follows it at its boot");
  });

  it("a matching seed names its ratchets without reading a floor card; a failed raise carries no floor result", async () => {
    const same = fakes();
    const floorCard = vi.fn(async () => ({ title: CARD }));
    const out = await riteKukulu({ ...same.ports, seedOffer: offer("f1"), floorCard }, {});
    expect(same.said).toContain(`kūkulu: the image at ${HEAD} offers seed bafyseed: same on every ratchet as the founding record`);
    expect(floorCard).not.toHaveBeenCalled();
    expect(out.data).not.toHaveProperty("floor");
    const failed = fakes({ raise: 1 });
    const down = await riteKukulu({ ...failed.ports, seedOffer: offer("f2") }, {});
    expect(down.data).not.toHaveProperty("floor");
  });
});
