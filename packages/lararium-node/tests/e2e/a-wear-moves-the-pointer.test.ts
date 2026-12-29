/**
 * a-wear-moves-the-pointer: A PERSON TURNS BETWEEN TWO LIT FACES AND NOTHING CLOSES. A real vessel holds two faces, each seated once.
 *
 *   P1  RED: the wear answers while the herm, the daemon island and every wiki that stood stand on, in the same threads
 *   P2  each face reads its own page under one title, and a draft one face began waits with that face
 *   P3  an ask that names a wiki only the seated face holds brings the seat to the worn face, and lands there
 *   P4  a worn face that went dark refuses by name: no word of its asks falls to the face at the seat
 *   P5  asks placed while the pointer moves answer for one face whole, and none lands in both
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { holdLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "a-wear-moves-the-pointer-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title", DRAFT = "Draft of 'a half-typed page'";
/** Each thread this process runs, by its id: an island that closed and stood again reads under another. */
const threads = (): Map<string, string> => new Map(readdirSync("/proc/self/task").flatMap((id) => {
  try { return [[id, readFileSync(`/proc/self/task/${id}/comm`, "utf8").trim()] as const]; } catch { return []; }
}));

describe("a wear moves the pointer among lit faces", () => {
  let vessel: NodeVesselResult, requestedBy: string, front: ReturnType<typeof serveUdsFront>;
  let release = (): void => {};
  let seated = 0;
  let asks = 0;
  const call = (params: Record<string, unknown>, verb = "get"): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli" }, requestedBy, requestId: `point-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  const reads = (title = PAGE): Promise<string> => call({ title });
  const wear = async (face: number): Promise<number> => {
    const startedAt = performance.now();
    setMountedFace(face);
    expect(await vessel.wearMounted()).toEqual({ turned: true });
    const took = Math.round(performance.now() - startedAt);
    console.log(`[measured] a wear of h${face} took ${took} ms`);
    return took;
  };

  beforeAll(async () => {
    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    release = (await holdLarRoot(ROOT, async () => {
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "two hats", readBack: async () => {} });
      for (const [handleIndex, petname] of [[0, "one"], [1, "two"]] as const) await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex, petname });
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      setMountedFace(0);
      vessel = await openNodeVessel({ hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({
        standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
        floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
        mountOrdinal: () => vessel.mountOrdinal(), composedOrdinals: () => vessel.composedOrdinals(),
        wornOrdinal: () => vessel.wornOrdinal(), wornBeside: () => vessel.wornBeside(),
        seatWorn: async () => { seated += 1; const out = await vessel.seatWorn(); if (!("turned" in out && out.turned)) throw new Error(`face-not-seated: ${JSON.stringify(out)}`); },
      }));
      // The second face takes the seat once, so its daemon wiki holds a layer of its own from here on.
      await wear(1);
      expect(vessel.mountOrdinal(), "a face no wear ever seated takes the seat").toBe(1);
      await vi.waitFor(() => { expect(vessel.composedOrdinals()).toEqual([0]); }, { timeout: 60_000 });
    })).release;
  });
  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally { release(); rmSync(ROOT, { recursive: true, force: true }); }
  });
  beforeEach(async () => { await wear(1); });

  test("P1 RED: every island that stood stands on, in its own thread, and the daemon island never restarts", async () => {
    await reads();
    const before = threads(), restarts = vessel.daemonIslandState().restarts, handles = Object.keys(vessel.repo.handles);
    const took: number[] = [];
    for (const face of [0, 1, 0, 1]) {
      took.push(await wear(face));
      expect([vessel.wornOrdinal(), vessel.mountOrdinal()]).toEqual([face, 1]);
      await reads();
    }
    console.log(`[measured] four wears between two lit faces took ${took.join(", ")} ms`);
    const after = threads();
    const islands = [...before].filter(([, name]) => name === "herm" || name === "daemon" || name.includes("@da"));
    expect(islands.length, "CONTROL: the herm, the seated daemon and the lit hat each run a named thread").toBeGreaterThanOrEqual(3);
    expect(islands.filter(([id]) => !after.has(id)), "islands that closed").toEqual([]);
    expect(vessel.daemonIslandState().restarts).toBe(restarts);
    expect(handles.filter((id) => !(id in vessel.repo.handles)), "documents that left the Repo").toEqual([]);
  });

  test("P2 each face reads its own page under one title, and a half-typed draft waits with the face that began it", async () => {
    expect(await call({ title: PAGE, text: "written by two" }, "put")).toContain('"status":"done"');
    await wear(0);
    expect(await call({ title: PAGE, text: "written by one" }, "put")).toContain('"status":"done"');
    expect(await call({ title: DRAFT, text: "half a sent", fields: { "draft.of": "a half-typed page", "draft.title": "a half-typed page" } }, "put")).toContain('"status":"done"');
    expect(await reads()).toContain("written by one");
    // A rename and a msg rest with the hat that wrote them, as its puts do.
    const before = "lar:///ha.ka.ba/memory/before-the-rename", after = "lar:///ha.ka.ba/memory/after-the-rename";
    expect(await call({ title: before, text: "one renames this" }, "put")).toContain('"status":"done"');
    const renamed = await call({ title: before, to: after }, "rename");
    expect(renamed, renamed.slice(0, 600)).toContain('"status":"done"');
    const told = await call({ stream: "moku", note: "one said this" }, "msg");
    expect(told, told.slice(0, 600)).toContain('"status":"done"');
    expect(await reads(after)).toContain("one renames this");
    const said = { filter: "[prefix[lar:///ha.ka.ba/memory/stream/]]", fields: "title,note", all: true };
    expect(await call(said)).toContain("one said this");
    expect(vessel.mountOrdinal()).toBe(1);
    await wear(1);
    expect(await reads(after)).not.toContain("one renames this");
    expect(await call(said)).not.toContain("one said this");
    expect(await reads()).toContain("written by two");
    expect(await reads(DRAFT), "the draft stays with the face that began it").not.toContain("half a sent");
    expect(await call({ filter: "[has[draft.of]]", fields: "title,text", all: true })).not.toContain("half a sent");
    await wear(0);
    expect(await reads()).toContain("written by one");
    expect(await reads(DRAFT)).toContain("half a sent");
    expect(vessel.mountOrdinal(), "not one of these moved the seat").toBe(1);
  });

  test("P3 an act in a wiki only the seated face holds brings the seat to the worn face, and lands there", async () => {
    await wear(0);
    seated = 0;
    const title = "lar://lararium/ha.ka.ba/memory/by-the-worn-face";
    const put = await call({ title, text: "one wrote this" }, "put");
    expect(put, put.slice(0, 600)).toContain('"status":"done"');
    expect([seated, vessel.mountOrdinal(), vessel.wornOrdinal()]).toEqual([1, 0, 0]);
    expect(await reads(title)).toContain("one wrote this");
    expect(seated, "the seat stands with the worn face, so nothing brings it again").toBe(1);
    await expect.poll(() => vessel.composedOrdinals(), { timeout: 60_000 }).toEqual([1]);
    // The face that left the seat stands lit beside it, so the way back moves the pointer alone.
    await wear(1);
    expect(vessel.mountOrdinal()).toBe(0);
    expect(await reads()).toContain("written by two");
  });

  test("P4 a worn face that went dark refuses by name, and its words reach no other face", async () => {
    const other = vessel.mountOrdinal() === 0 ? 1 : 0;
    await wear(other);
    await vessel.dropFace(other);
    const refused = await call({ title: "lar:///ha.ka.ba/memory/said-in-the-dark", text: "nobody hears" }, "put");
    vessel.releaseFace(other);
    expect(await vessel.lightFace(other)).toBe("lit");
    expect(refused, "the refusal names the face's own state").toMatch(/"reason":"face-(not-open|closing)"/);
    for (const face of [0, 1]) { await wear(face); expect(await reads("lar:///ha.ka.ba/memory/said-in-the-dark")).not.toContain("nobody hears"); }
  });

  test("P5 asks placed while the pointer moves each land in one face alone", async () => {
    const at = (n: number): string => `lar:///ha.ka.ba/memory/while-it-turns-${n}`;
    const puts: Promise<string>[] = [];
    for (let n = 0; n < 12; n += 1) { puts.push(call({ title: at(n), text: `word ${n}` }, "put")); if (n % 3 === 2) await wear(n % 2); }
    expect((await Promise.all(puts)).filter((out) => !out.includes('"status":"done"'))).toEqual([]);
    const held: string[] = [];
    for (const face of [0, 1]) { await wear(face); for (let n = 0; n < 12; n += 1) if ((await reads(at(n))).includes(`word ${n}`)) held.push(String(n)); }
    expect(held.sort()).toEqual(Array.from({ length: 12 }, (_, n) => String(n)).sort());
  });
});
