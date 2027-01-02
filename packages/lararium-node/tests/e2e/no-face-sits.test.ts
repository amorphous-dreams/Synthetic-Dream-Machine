/**
 * no-face-sits: THE HERM STANDS, AND EVERY FACE RUNS IN ITS OWN PLACE. One real vessel, two unlocked faces, and an act of every kind.
 *
 *   N1  RED: a face's first wear founds the wikis its folders declare, and nothing that stood closes
 *   N2  RED: acts of every kind run as the worn face, and the islands that stood at its wear stand at the end
 *   N3  a file changed in a workspace folder lands with the wiki it belongs to, whichever face wears
 *   N4  a face locked amid its writes loses no word it was told landed, in the wiki and on disk
 *   N5  the same acts under two orders of wearing leave each face the same pages
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { unlockedFaceOrdinals } from "../../dist/src/custody-seat.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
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
import { SHARE_CONFIG_FILE, serializeShareFile } from "@lararium/mesh/share-config";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

const ROOT = mkdtempSync(join(tmpdir(), "no-face-sits-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title";
/** Each thread this process runs, by its id: an island that closed and stood again reads under another. */
const threads = (): Map<string, string> => new Map(readdirSync("/proc/self/task").flatMap((id) => {
  try { return [[id, readFileSync(`/proc/self/task/${id}/comm`, "utf8").trim()] as const]; } catch { return []; }
}));


describe("the herm stands, each face runs in its own place, and no act takes one down for another", () => {
  let vessel: NodeVesselResult, requestedBy: string, front: ReturnType<typeof serveUdsFront>;
  let release = (): void => {};
  let asks = 0;
  const call = (params: Record<string, unknown>, verb = "get"): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb: "call", args: { verb, params, surface: "cli" }, requestedBy, requestId: `point-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  /** One verb placed by its own name, as the terminal places it. */
  const place = (verb: string, args: Record<string, unknown>): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb, args, requestedBy, requestId: `place-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  /** The one file under the house's folders whose words hold `words`, once the house wrote it. */
  const fileOf = async (words: string): Promise<string> => {
    const holding = (): string[] => ["faces", "realms", "workspaces"].flatMap((top) => {
      try { return readdirSync(join(ROOT, top), { recursive: true, encoding: "utf8" }).map((rel) => join(ROOT, top, rel)); } catch { return []; }
    }).filter((file) => { try { return !file.includes("/.git/") && readFileSync(file, "utf8").includes(words); } catch { return false; } });
    await expect.poll(holding, { timeout: 60_000 }).toHaveLength(1);
    return holding()[0]!;
  };
  const edits = (file: string, from: string, to: string): void => writeFileSync(file, readFileSync(file, "utf8").replace(from, to));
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
      // The second face never wore here, and a wiki of its own waits on disk for the first time it does.
      // Beside it stands a realm's wiki nobody founded, which the face worn first takes.
      for (const [at, words] of [[["faces", "two", "wikis", "orchard"], "a tree waits on disk"], [["realms", "commons", "wikis", "commons"], "a well waits on disk"]] as const) {
        const waits = join(ROOT, ...at, "ha.ka.ba", "memory");
        mkdirSync(waits, { recursive: true });
        writeFileSync(join(waits, "waits.tid"), `title: lar:///ha.ka.ba/memory/waits\ntype: text/vnd.tiddlywiki\n\n${words}\n`);
      }
      // One wiki of the second face works in a folder the operator named.
      mkdirSync(join(ROOT, "workspaces", "workbench"), { recursive: true });
      mkdirSync(join(ROOT, "config"), { recursive: true });
      writeFileSync(join(ROOT, "config", SHARE_CONFIG_FILE), serializeShareFile([{ slug: "workbench", kind: "wiki", read: "", write: "", workspace: "workbench" }]));
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      setMountedFace(0);
      vessel = await openNodeVessel({
        hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS,
      });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({
        standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
        floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
        mountOrdinal: () => vessel.mountOrdinal(), composedOrdinals: () => vessel.composedOrdinals(),
        litOrdinals: () => unlockedFaceOrdinals(), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal),
      }));
    })).release;
  });
  afterAll(async () => {
    try { await front?.close(); await vessel?.teardown(); }
    finally { release(); rmSync(ROOT, { recursive: true, force: true }); }
  });

  const lands = async (answer: Promise<string>): Promise<string> => { const said = await answer; expect(said, said.slice(0, 600)).toContain('"status":"done"'); return said; };
  /** The islands that carry the place or a daemon wiki, by thread id. */
  const islands = (): Map<string, string> => new Map([...threads()].filter(([, name]) => name === "herm" || name === "daemon" || name.includes("@da")));
  /** Which of `before` closed since, each by its name. */
  const closedSince = (before: ReadonlyMap<string, string>): string[] => { const now = threads(); return [...before].filter(([id]) => !now.has(id)).map(([, name]) => name); };

  test("N1 RED: a face's first wear founds the wikis its folders declare, and nothing that stood closes", async () => {
    await reads();
    await expect.poll(() => reads("lar://commons/ha.ka.ba/memory/waits"), { timeout: 60_000, interval: 500 }).toContain("a well waits on disk");
    expect(await reads("lar://orchard/ha.ka.ba/memory/waits"), "another face's own wiki").not.toContain("a tree waits");
    const before = islands();
    expect(before.size, "CONTROL: the place and the worn face each run a thread").toBeGreaterThanOrEqual(2);
    await wear(1);
    await reads();
    expect(closedSince(before), "islands that closed").toEqual([]);
    await expect.poll(() => reads("lar://orchard/ha.ka.ba/memory/waits"), { timeout: 60_000, interval: 500 }).toContain("a tree waits on disk");
    expect(await reads("lar://commons/ha.ka.ba/memory/waits"), "the first face founded it").not.toContain("a well waits");
    const poured = (await vessel.poolSettled()).leaves;
    expect(poured.map((l) => l.leaf), "CONTROL: both folders answer").toEqual(expect.arrayContaining(["realms/commons/wikis/commons", "faces/two/wikis/orchard"]));
    expect(poured.filter((l) => l.failed !== undefined), "no face's pour calls another's folder a failure").toEqual([]);
  });

  test("N2 RED: acts of every kind run as the worn face, and nothing closes under them", async () => {
    const closed: string[] = [];
    for (const [face, other, word] of [[0, 1, "ones"], [1, 0, "twos"], [0, 1, "ones"]] as const) {
      await wear(face);
      await reads();
      const before = islands(), step = async (named: string, act: Promise<string>): Promise<string> => {
        const said = await act, gone = closedSince(before);
        if (gone.length > 0) { closed.push(`${named} as face ${face} closed ${gone.join(", ")}`); for (const [id] of [...before]) if (!threads().has(id)) before.delete(id); }
        return said;
      };
      await step("a put", lands(call({ title: PAGE, text: `kept by ${word}` }, "put")));
      await step("a circle's list", lands(place("circle-list", {})));
      await step("a list of wikis", lands(place("list-wikis", {})));
      await step("a list of shares", lands(place("share-list", {})));
      await step("a new wiki", place("init-wiki", { slug: `${word}-shed` }));
      await step("a page in it", lands(call({ title: `lar://${word}-shed/ha.ka.ba/memory/a-tool`, text: `a tool of ${word}` }, "put")));
      await step("a walk over every wiki", call({ filter: "[all[wikis]] :visit[prefix[lar:///ha.ka.ba/memory/a-tool]]", fields: "title" }));
      await step("a read that names a layer", call({ filter: "[prefix[lar:///ha.ka.ba/memory/]]", bag: "working", fields: "title" }));
      expect(await reads(), `no word of face ${other} answers`).toContain(`kept by ${word}`);
    }
    expect(closed, "acts that took an island down").toEqual([]);
  });

  test("N3 a file changed in a workspace folder lands with its own wiki, whichever face wears", async () => {
    await wear(1);
    await lands(place("init-wiki", { slug: "workbench" }));
    const title = "lar://workbench/ha.ka.ba/memory/a-plank", file = join(ROOT, "workspaces", "workbench", "ha.ka.ba", "memory", "a-plank.tid");
    await lands(call({ title, text: "a plank rests" }, "put"));
    await expect.poll(() => { try { return readFileSync(file, "utf8"); } catch { return ""; } }, { timeout: 60_000 }).toContain("a plank rests");
    await wear(0);
    await lands(place("circle-list", {}));
    edits(file, "a plank rests", "a plank sawn");
    expect(await reads(title), "the other face reads none of it").not.toContain("a plank");
    await wear(1);
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("a plank sawn");
    expect(readFileSync(file, "utf8"), "no hand wrote over it").toContain("a plank sawn");
  });

  test("N4 a face locked amid its writes loses no word it was told landed", async () => {
    for (const [face, slug] of [[0, ""], [1, "workbench"]] as const) {
      await wear(face);
      await reads();
      const titleOf = (n: number): string => `lar://${slug}/ha.ka.ba/memory/amid-${face}-${n}`;
      const said = Array.from({ length: 24 }, (_, n) => call({ title: titleOf(n), text: `word ${n} of face ${face}` }, "put"));
      await Promise.race(said);   // the first one landed, and the rest stand in flight
      await vessel.dropFace(face);
      const told = (await Promise.all(said)).map((answer) => answer.includes('"status":"done"'));
      vessel.releaseFace(face);
      expect(await vessel.lightFace(face)).toBe("lit");
      await wear(face);
      expect(told.filter(Boolean).length, "CONTROL: some landed before the lock").toBeGreaterThan(0);
      console.log(`[measured] face ${face} locked with ${told.filter(Boolean).length} of 24 told landed`);
      for (const [n, landed] of told.entries()) if (landed) {
        await expect.poll(() => reads(titleOf(n)), { timeout: 60_000, interval: 500 }).toContain(`word ${n} of face ${face}`);
        await fileOf(`word ${n} of face ${face}`);
      }
    }
  });

  test("N5 the same acts under two orders of wearing leave each face the same pages", async () => {
    const walk = async (run: string, order: readonly number[]): Promise<string[]> => {
      for (const [turn, face] of order.entries()) {
        await wear(face);
        const nth = order.slice(0, turn).filter((one) => one === face).length;
        await lands(call({ title: `lar:///ha.ka.ba/memory/${run}/page-${nth}`, text: `turn ${nth} of face ${face}` }, "put"));
        await lands(place("circle-list", {}));
      }
      const held: string[] = [];
      for (const face of [0, 1]) {
        await wear(face);
        for (const nth of [0, 1, 2]) held.push(`${face}:${nth}:${(await reads(`lar:///ha.ka.ba/memory/${run}/page-${nth}`)).includes(`turn ${nth} of face ${face}`)}`);
      }
      return held;
    };
    const turns = await walk("by-turns", [0, 1, 0, 1, 0, 1]), runs = await walk("in-a-row", [1, 1, 1, 0, 0, 0]);
    expect(turns).toEqual(runs);
    expect(turns.every((one) => one.endsWith("true")), turns.join(" ")).toBe(true);
  });
});
