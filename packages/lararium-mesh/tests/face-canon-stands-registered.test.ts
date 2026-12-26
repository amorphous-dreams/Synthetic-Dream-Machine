/**
 * face-canon-stands-registered — a worn face's daemon canon stands only where its bag stands registered and sealed.
 *
 * The canon's document seals under the face, so a save there waits on a bag the face registers. A worn face that stands
 * unlit registers no daemon bag (`wornFaceWikiBags`), so it stands no canon either: `standingDaemonCanonBag` answers the
 * canon's bag under the one condition the register set reads.
 */
import { VESSEL_STATE_HOME } from "../src/vessel-state.js";
import { describe, expect, test } from "vitest";
import { daemonFaceCanonBag, emptyLarDoc, standFaceDaemonCanon, standingDaemonCanonBag, tiddlerText, wornFaceWikiBags, type LarDoc } from "../src/index.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const F = "123e4567-e89b-42d3-a456-426614174000";

describe("the face daemon canon follows its registration", () => {
  test("an unlit worn face stands no canon; a lit one stands the canon its register set seals", () => {
    expect(standingDaemonCanonBag({ lit: false, faceRelation: F })).toBeNull();
    expect(standingDaemonCanonBag({ lit: true, faceRelation: null })).toBeNull();
    const bag = standingDaemonCanonBag({ lit: true, faceRelation: F });
    expect(bag).toBe(daemonFaceCanonBag(F));
    const bags = wornFaceWikiBags({ lit: true, daemonCanon: bag! });
    expect(bags.registered).toContain(bag);
    expect(bags.sealed).toContain(bag);
  });

  test("two stands at once make one canon under the registered bag, and the control document names it", async () => {
    const repo = openRepo({ backend: new MemoryBackend() });
    const control = await repo.create<LarDoc>(emptyLarDoc());
    const stand = () => standFaceDaemonCanon({ repo, state: control, faceRelation: F });
    const [first, second] = await Promise.all([stand(), stand()]);
    expect(first.bagId).toBe(standingDaemonCanonBag({ lit: true, faceRelation: F }));
    expect(second.url).toBe(first.url);
    expect((await stand()).url).toBe(first.url);
    expect(tiddlerText(control.doc()?.tiddlers?.[`${VESSEL_STATE_HOME}/daemon-canon/${encodeURIComponent(F)}`] as never)).toBe(first.url);
    await repo.shutdown();
  });
});
