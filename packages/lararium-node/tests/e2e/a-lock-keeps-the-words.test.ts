/**
 * A LOCK KEEPS THE WORDS A FULL DISK REFUSED. Ana writes while the disk stands full, then locks her face. The lock lands at once and
 * names what waits; her key goes, her words wait here sealed, and they read once the disk has room and her face lights.
 *
 * WHICH DISK: where the host lets a user mount one (`unshare -rm`), the file runs itself again on a small tmpfs it really fills. Where
 * it does not, the vessel's own sync refuses in the disk's name. Each test's name says which ran.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { durableSyncIo } from "../../dist/src/fs-atomic.js";
import { hiveWaits, landHiveWaits } from "@lararium/keyhive/hive-waits";
import { fillDisk, mounts, REAL_DISK, runOnSmallDisk } from "../support/full-disk.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const outside = !REAL_DISK && mounts();

test.runIf(outside)("on a really full disk, every story below holds on a small tmpfs filled to its last page", () => { runOnSmallDisk("tests/e2e/a-lock-keeps-the-words.test.ts"); });

describe.skipIf(outside)(REAL_DISK ? "a lock on a really full tmpfs" : "a lock on a disk whose sync refuses", () => {
  let two: TwoFaces;
  const sync = durableSyncIo.sync;
  let empty = (): void => {};
  const fill = (): void => {
    if (REAL_DISK) { empty = fillDisk(two.root); return; }
    durableSyncIo.sync = () => Promise.reject(Object.assign(new Error("ENOSPC: no space left on device, fsync"), { code: "ENOSPC" }));
    empty = () => { durableSyncIo.sync = sync; };
  };
  const put = async (title: string, text: string): Promise<unknown> => { const said = await two.call({ title, text }, "put"); return (JSON.parse(said) as { results: { summary: { output?: unknown } } }).results.summary.output ?? said; };
  const read = (title: string): Promise<string> => two.call({ title });

  beforeAll(async () => { two = await standTwoFaces(); await two.wear(0); for (const slug of ["garden", "orchard"]) await two.place("init-wiki", { slug }); });
  afterAll(async () => { if (two) empty(); await two?.close(); });

  test("one face locks beside another: its titles get named, its key goes, and its words read at the next light", async () => {
    expect(await put("lar://garden/#Page", "one")).toMatchObject({ rested: true });
    fill();
    for (const title of ["Late", "Later"]) expect(await put(`lar://garden/#${title}`, `${title} words`)).toMatchObject({ rested: false });
    await two.wear(1);
    const said = await two.vessel.dropFace(0);
    for (const word of ["garden", '"Late"', '"Later"', "ENOSPC"]) expect(said).toContain(word);
    expect(said).not.toContain('"Page"');
    expect(said).not.toContain("no home at all");
    await two.dropKey(0); two.vessel.releaseFace(0);
    expect(hiveWaits().length, "the words wait here").toBeGreaterThan(0);
    expect(JSON.stringify(hiveWaits()), "whose, and no title").not.toMatch(/Late|garden/);

    empty();
    await two.openKeys();
    expect(await two.vessel.lightFace(0)).toBe("lit");
    await two.wear(0);
    for (const title of ["Late", "Later"]) expect(await read(`lar://garden/#${title}`)).toContain(`${title} words`);
    expect(await landHiveWaits(), "nothing waits any more").toEqual([]);
  });

  test("a wiki begun on the full disk refuses by the disk's name, so no word of it waits, and another founds once the disk has room", async () => {
    fill();
    expect(await two.place("init-wiki", { slug: "meadow" })).toMatch(/"ok":false,"error":"[^"]*ENOSPC/);
    expect(JSON.stringify(await put("lar://orchard/#Pear", "pear words")), "a first word that would mint its layer refuses too").toContain("ENOSPC");
    await two.wear(1);
    await two.vessel.dropFace(0);
    await two.dropKey(0); two.vessel.releaseFace(0);
    empty();
    await two.openKeys();
    expect(await two.vessel.lightFace(0)).toBe("lit");
    await two.wear(0);
    expect(await two.place("init-wiki", { slug: "clover" })).toContain('"status":"minted"');
    // The name she typed for the refused one rests in her book, so asking again finishes it: one meadow, listed once.
    const listed = async (): Promise<number> => ((JSON.parse(await two.place("list-wikis", {})) as { results: { summary: { output: { wikis: unknown[] } } } }).results.summary.output.wikis).length;
    const before = await listed();
    expect(await two.place("init-wiki", { slug: "meadow" })).toMatch(/"status":"(minted|completed)"/);
    expect(await listed()).toBe(before + 1);
    expect(await put("lar://meadow/#Grass", "grass words")).toMatchObject({ rested: true });
    expect(await put("lar://orchard/#Pear", "pear words")).toMatchObject({ rested: true });
  });

  test("the seated face locks while another stands worn: the seat turns on the full disk, and its words wait", async () => {
    const title = "lar:///ha.ka.ba/memory/ben-writes-late";
    await two.wear(1);
    expect(two.vessel.mountOrdinal(), "Ben sits").toBe(1);
    fill();
    expect(await put(title, "ben's words")).toMatchObject({ rested: false });
    await two.wear(0);
    // As the lock door runs it: the words first, the seat to the worn face, then the close.
    const said = await two.vessel.sealForLock(1);
    expect(said).toContain("ben-writes-late"); expect(said).not.toContain("no home at all");
    // Ana still wears her face beside this lock. What she saves now waits as Ben's words do, and her save says so.
    expect(await put("lar://orchard/#Beside", "beside words")).toMatchObject({ rested: false, restCode: "waits", restWhy: expect.stringMatching(/Beside.*wait here, sealed.*once the disk has room/s) });
    expect(hiveWaits().length).toBeGreaterThan(0);
    expect(JSON.stringify(await two.vessel.seatWorn())).toBe('{"turned":true}');
    expect(await two.vessel.dropFace(1), "the same lock says the same").toBe(said);
    await two.dropKey(1); two.vessel.releaseFace(1);
    empty();
    await two.openKeys();
    expect(await two.vessel.lightFace(1)).toBe("lit");
    expect(await put("lar://orchard/#Beside", "beside words"), "the same save again, with room: its words stand already, and nothing waits").toMatchObject({ decision: "noop" });
    expect(await landHiveWaits()).toEqual([]);
    await two.wear(1);
    expect(await read(title)).toContain("ben's words");
  });

  test("the whole house locks and stands again: every face's words read", async () => {
    await two.wear(0);
    fill();
    expect(await put("lar://garden/#Last", "last words")).toMatchObject({ rested: false });
    const { whole, waits } = await two.vessel.closeFaces("a whole lock closes every face", { strict: true });
    expect(whole).toBe(true);
    for (const word of ["garden", '"Last"', "ENOSPC"]) expect(waits).toContain(word);
    await two.dropKey();
    await two.vessel.teardown();
    expect(hiveWaits().length).toBeGreaterThan(0);

    empty();
    await two.openKeys();
    await two.standAgain();
    await two.wear(0);
    expect(await read("lar://garden/#Last")).toContain("last words");
    expect(await read("lar://garden/#Late")).toContain("Late words");
    expect(await landHiveWaits()).toEqual([]);
  });
});
