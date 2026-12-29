/**
 * A LOCK KEEPS THE WORDS A FULL DISK REFUSED. Ana writes while the disk stands full, then locks her face. The lock lands at once and
 * names what waits; her key goes, her words wait here sealed, and they read once the disk has room and her face lights.
 *
 * WHICH DISK: where the host lets a user mount one (`unshare -rm`), the file runs itself again on a small tmpfs it really fills. Where
 * it does not, the vessel's own sync refuses in the disk's name. Each test's name says which ran.
 */
import { spawnSync } from "node:child_process";
import { closeSync, mkdtempSync, openSync, rmSync, statfsSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { durableSyncIo } from "../../dist/src/fs-atomic.js";
import { hiveWaits, landHiveWaits } from "../../dist/src/hive-waits.js";
import { standTwoFaces, type TwoFaces } from "../support/two-faces.js";

const REAL = process.env["LARES_TEST_REAL_DISK"] === "1", MOUNT = `mount -t tmpfs -o size="$2" full "$1"`;
const mounts = (): boolean => { const at = mkdtempSync(join(tmpdir(), "a-small-disk-")); try { return spawnSync("unshare", ["-rm", "sh", "-c", MOUNT, "sh", at, "1m"]).status === 0; } finally { rmSync(at, { recursive: true, force: true }); } };
const outside = !REAL && mounts();

describe.runIf(outside)("on a really full disk", () => {
  test("every story below holds on a small tmpfs, filled to its last page", () => {
    const at = mkdtempSync(join(tmpdir(), "a-small-disk-"));
    try {
      const ran = spawnSync("unshare", ["-rm", "sh", "-c", `${MOUNT} && TMPDIR="$1" LARES_TEST_REAL_DISK=1 exec npx vitest run --config vitest.e2e.config.ts --maxWorkers=1 --reporter=verbose tests/e2e/a-lock-keeps-the-words.test.ts`, "sh", at, "700m"], { cwd: join(import.meta.dirname, "..", ".."), encoding: "utf8", maxBuffer: 1 << 28 });
      console.log(`${ran.stdout}\n${ran.stderr}`);
      expect(ran.status, "the run on the full tmpfs, printed above").toBe(0);
    } finally { rmSync(at, { recursive: true, force: true }); }
  });
});

describe.skipIf(outside)(REAL ? "a lock on a really full tmpfs" : "a lock on a disk whose sync refuses", () => {
  let two: TwoFaces;
  const filler = (): string => join(two.root, "filler"), sync = durableSyncIo.sync;
  const fill = (): void => {
    if (!REAL) { durableSyncIo.sync = () => Promise.reject(Object.assign(new Error("ENOSPC: no space left on device, fsync"), { code: "ENOSPC" })); return; }
    const file = openSync(filler(), "w");
    try { for (const size of [1 << 20, 1 << 16, 4096]) try { for (;;) writeSync(file, Buffer.alloc(size, 1)); } catch (error) { if ((error as NodeJS.ErrnoException).code !== "ENOSPC") throw error; } } finally { closeSync(file); }
    expect(statfsSync(two.root).bavail, "no page left").toBe(0);
  };
  const empty = (): void => { durableSyncIo.sync = sync; if (REAL) rmSync(filler(), { force: true }); };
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
    expect(JSON.stringify(await two.vessel.seatWorn())).toBe('{"turned":true}');
    expect(await two.vessel.dropFace(1), "the same lock says the same").toBe(said);
    await two.dropKey(1); two.vessel.releaseFace(1);
    empty();
    await two.openKeys();
    expect(await two.vessel.lightFace(1)).toBe("lit");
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
