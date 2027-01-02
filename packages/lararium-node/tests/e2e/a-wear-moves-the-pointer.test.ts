/**
 * a-wear-moves-the-pointer: A PERSON TURNS BETWEEN TWO LIT FACES AND NOTHING CLOSES. A real vessel holds two faces, each seated once.
 *
 *   P1  RED: the wear answers while the herm, the daemon island and every wiki that stood stand on, in the same threads
 *   P2  each face reads its own page under one title, and a draft one face began waits with that face
 *   P3  an act only the seated face carries brings the seat to the worn face, and lands there
 *   P4  a worn face that went dark refuses by name: no word of its asks falls to the face at the seat
 *   P6  RED: an edit on disk in the worn face's own daemon folder reaches its page while the face stands beside the seat
 *   P7  RED: a face worn beside the seat writes its other wikis in place, at the door and on disk
 *   P8  RED: a face worn beside the seat founds a wiki of its own, lists it and writes there, and the seat stays
 *   P9  RED: a face worn beside the seat retires its own wiki, and the other face's wiki of the same word stands
 *   P10 an edit in a workspace folder, which the seat's own island writes, lands with the face whose wiki it holds, whoever wears
 *   P11 RED: code one face approved boots in that face's own wiki beside the seat, and in no other face's wiki of the same word
 *   P0  RED: an unlocked face nobody wears runs no wiki and holds none, and a wear wakes the chosen one's alone
 *   P12 an edit on disk in an unlocked face's folder waits there whole while another face wears, and lands once that face gets worn
 *   P13 a draft one face began comes through a real move of the seat, both ways, and the other face reads none of it
 *   P5  asks placed while the pointer moves answer for one face whole, and none lands in both
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, larSealHome, seatWardGatherer, seatFaceCard, seatFaceRoute,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { runPromoteVerb } from "../../dist/src/commands/promote.js";
import { readCatalogPointer } from "../../dist/src/vessel-paths.js";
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

const ROOT = mkdtempSync(join(tmpdir(), "a-wear-moves-the-pointer-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
const PAGE = "lar:///ha.ka.ba/memory/the-same-title", DRAFT = "Draft of 'a half-typed page'";
/** Each thread this process runs, by its id: an island that closed and stood again reads under another. */
const threads = (): Map<string, string> => new Map(readdirSync("/proc/self/task").flatMap((id) => {
  try { return [[id, readFileSync(`/proc/self/task/${id}/comm`, "utf8").trim()] as const]; } catch { return []; }
}));

/** The id a wiki took at its making: a verb pressed by its own name takes it. */
const madeId = (said: string): string => { expect(said, said.slice(0, 600)).toContain('"status":"done"'); return /"slug":"(id-[a-z2-7]{26})"/.exec(said)![1]!; };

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
  /** One verb placed by its own name, as the terminal places it. */
  const place = (verb: string, args: Record<string, unknown>): Promise<string> => new Promise((resolve, reject) => {
    const sock = createConnection(vessel.storeClaim.socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify({ verb, args, requestedBy, requestId: `place-${++asks}` }) + "\n"));
    sock.on("data", (chunk: string) => { buf += chunk; const nl = buf.indexOf("\n"); if (nl !== -1) { sock.end(); resolve(buf.slice(0, nl)); } });
    sock.on("error", reject);
  });
  /** The one file under the faces' folders whose words hold `words`, once the house wrote it. */
  const fileOf = async (words: string): Promise<string> => {
    const holding = (): string[] => ["faces", "realms"].flatMap((top) => {
      try { return readdirSync(join(ROOT, top), { recursive: true, encoding: "utf8" }).map((rel) => join(ROOT, top, rel)); } catch { return []; }
    }).filter((file) => { try { return !file.includes("/.git/") && readFileSync(file, "utf8").includes(words); } catch { return false; } });
    await expect.poll(holding, { timeout: 60_000 }).toHaveLength(1);
    return holding()[0]!;
  };
  const edits = (file: string, from: string, to: string): void => writeFileSync(file, readFileSync(file, "utf8").replace(from, to));
  /** Bring the seat to a face by an act only the seat carries, and wait for the other to stand lit beside it. */
  const seats = async (face: number): Promise<void> => {
    await wear(face);
    await place("circle-list", {});
    expect(vessel.mountOrdinal()).toBe(face);
    await expect.poll(() => vessel.composedOrdinals(), { timeout: 60_000 }).toEqual([1 - face]);
  };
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
        seatAsked: () => { seated += 1; void vessel.seatWorn(); },
      });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({
        standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
        floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
        mountOrdinal: () => vessel.mountOrdinal(), composedOrdinals: () => vessel.composedOrdinals(),
        wornOrdinal: () => vessel.wornOrdinal(), wornBeside: () => vessel.wornBeside(),
        wornCarries: (slug) => vessel.wornCarries(slug),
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

  /** The daemon wikis of faces beside the seat that run a thread here. */
  const besideAwake = (): string[] => [...threads().values()].filter((name) => name.includes("@da"));

  test("P0 RED: an unlocked face nobody wears runs no wiki, and a wear wakes the chosen one's alone", async () => {
    expect([vessel.wornOrdinal(), vessel.mountOrdinal(), vessel.composedOrdinals()], "CONTROL: face 0 stands unlocked beside the seat").toEqual([1, 1, [0]]);
    await reads();
    expect(besideAwake(), "an unlocked face nobody wears").toEqual([]);
    await wear(0);
    await reads();
    expect(besideAwake(), "CONTROL: the worn face's wiki runs").toHaveLength(1);
  });

  test("P1 RED: every island that stood stands on, in its own thread, and the daemon island never restarts", async () => {
    // A face beside the seat may still be starting its wiki, so each one answers once before the count.
    for (const face of [0, 1]) { await wear(face); await reads(); }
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

  test("P3 an act only the seated face carries brings the seat to the worn face, and lands there", async () => {
    await seats(1);
    await wear(0);
    seated = 0;
    const told = await place("circle-list", {});
    expect(told, told.slice(0, 600)).toContain('"status":"done"');
    expect([seated, vessel.mountOrdinal(), vessel.wornOrdinal()]).toEqual([1, 0, 0]);
    await place("circle-list", {});
    expect(seated, "the seat stands with the worn face, so nothing brings it again").toBe(1);
    await expect.poll(() => vessel.composedOrdinals(), { timeout: 60_000 }).toEqual([1]);
    // The face that left the seat stands lit beside it, so the way back moves the pointer alone.
    await wear(1);
    expect(vessel.mountOrdinal()).toBe(0);
    expect(await reads()).toContain("written by two");
  });

  test("P13 a half-typed draft comes through a real move of the seat, both ways, and the other face reads none of it", async () => {
    await seats(0);
    const title = "Draft of 'typed as the seat moved'", fields = { "draft.of": "typed as the seat moved", "draft.title": "typed as the seat moved" };
    const everyDraft = { filter: "[has[draft.of]]", fields: "title,text", all: true };
    for (const words of ["first half", "first half, and more"]) {
      expect(await call({ title, text: words, fields }, "put")).toContain('"status":"done"');
      // Nothing waits between the save and the turn: the words leave with the face in whatever state the save left them.
      await seats(1);
      expect(await reads(title)).not.toContain("first half");
      expect(await call(everyDraft)).not.toContain("first half");
      await seats(0);
      expect(await reads(title), "the draft came back whole").toContain(`"${words}"`);
    }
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

  test("P6 RED: an edit on disk in the worn face's own daemon folder reaches its page, and the seat stays", async () => {
    await seats(1);
    await wear(0);
    const title = "lar:///ha.ka.ba/memory/edited-on-disk";
    expect(await call({ title, text: "one typed this at the door" }, "put")).toContain('"status":"done"');
    const file = await fileOf("one typed this at the door");
    expect(file).toContain("/faces/one/");
    edits(file, "one typed this at the door", "one typed this in an editor");
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("one typed this in an editor");
    expect(vessel.mountOrdinal(), "the hat's own island took it").toBe(1);
    // An edit made while the other face wears waits for nobody either, and no word of it reaches that face.
    await wear(1);
    edits(file, "one typed this in an editor", "one typed this unworn");
    expect(await reads(title)).not.toContain("one typed this");
    await wear(0);
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("one typed this unworn");
  });

  test("P12 an edit on disk in an unlocked face's folder waits there whole while another face wears, and lands once it gets worn", async () => {
    const title = "lar:///ha.ka.ba/memory/edited-while-unworn";
    await wear(0);
    expect(await call({ title, text: "one wrote this at the door" }, "put")).toContain('"status":"done"');
    const file = await fileOf("one wrote this at the door");
    await wear(1);
    edits(file, "one wrote this at the door", "one wrote this on the disk");
    // Two asks of the worn face cross the vessel while the edit rests.
    for (const word of ["first", "second"]) expect(await call({ title: `lar:///ha.ka.ba/memory/${word}-between`, text: word }, "put")).toContain('"status":"done"');
    expect(readFileSync(file, "utf8"), "no hand wrote over it").toContain("one wrote this on the disk");
    expect(await reads(title), "the worn face reads none of it").not.toContain("one wrote this");
    await wear(0);
    await expect.poll(() => reads(title), { timeout: 60_000 }).toContain("one wrote this on the disk");
  });

  test("P7 RED: a face worn beside the seat writes its other wikis in place, at the door and on disk", async () => {
    await seats(0);
    const minted = await place("init-wiki", { slug: "notes" });
    expect(minted, minted.slice(0, 600)).toContain('"status":"done"');
    const title = "lar://notes/ha.ka.ba/memory/a-note", bare = "lar:///ha.ka.ba/memory/a-note", beside = "lar://notes/ha.ka.ba/memory/beside-the-seat";
    const put = await call({ title, text: "a note begun" }, "put");
    expect(put, put.slice(0, 600)).toContain('"status":"done"');
    const file = await fileOf("a note begun");
    console.log(`[measured] the note rests at ${file.slice(ROOT.length)}`);
    const landed = (words: string): Promise<void> => expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain(words);
    // Worn beside the seat, the face writes and reads that wiki in an island of its own.
    await seats(1);
    await wear(0);
    seated = 0;
    const startedAt = performance.now();
    const wrote = await call({ title: beside, text: "written beside the seat" }, "put");
    console.log(`[measured] the first act in a named wiki beside the seat took ${Math.round(performance.now() - startedAt)} ms`);
    expect(wrote, wrote.slice(0, 600)).toContain('"status":"done"');
    expect(await reads(beside)).toContain("written beside the seat");
    expect(await reads(title)).toContain("a note begun");
    expect(dirname(await fileOf("written beside the seat")), "its words reach the wiki's own folder").toBe(dirname(file));
    edits(file, "a note begun", "a note edited in place");
    await landed("a note edited in place");
    // An edit made while the other face wears lands too, and that face reads no word of the wiki.
    await wear(1);
    edits(file, "a note edited in place", "a note edited in the gap");
    for (const one of [title, bare, beside]) expect(await call({ title: one })).not.toMatch(/a note (begun|edited)|written beside/);
    await wear(0);
    await landed("a note edited in the gap");
    expect([seated, vessel.mountOrdinal()], "not one of these moved the seat").toEqual([0, 1]);
    // The seat follows, and reads the very same records.
    await seats(0);
    expect(await reads(title)).toContain("a note edited in the gap");
    expect(await reads(beside)).toContain("written beside the seat");
    expect(readFileSync(file, "utf8")).toContain("a note edited in the gap");
  });

  test("P8 RED: a face worn beside the seat founds a wiki and writes there, and the seat stays", async () => {
    await seats(1);
    await wear(0);
    seated = 0;
    const startedAt = performance.now();
    const minted = await place("init-wiki", { slug: "ledger" });
    console.log(`[measured] a face beside the seat founded a wiki in ${Math.round(performance.now() - startedAt)} ms`);
    expect(minted, minted.slice(0, 600)).toContain('"status":"done"');
    expect(await place("list-wikis", {})).toContain('"ledger"');
    const title = "lar://ledger/ha.ka.ba/memory/an-entry";
    const put = await call({ title, text: "an entry begun" }, "put");
    expect(put, put.slice(0, 600)).toContain('"status":"done"');
    const file = await fileOf("an entry begun");
    expect(file).toContain("/realms/ledger/wikis/ledger/");
    edits(file, "an entry begun", "an entry edited on disk");
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("an entry edited on disk");
    expect([seated, vessel.mountOrdinal()], "not one of these moved the seat").toEqual([0, 1]);
    // The other face lists no such wiki and reads no word of it.
    await wear(1);
    expect(await place("list-wikis", {})).not.toContain('"ledger"');
    expect(await reads(title)).not.toContain("an entry");
    // The seat follows, and the wiki stands there whole.
    await seats(0);
    expect(await place("list-wikis", {})).toContain('"ledger"');
    expect(await reads(title)).toContain("an entry edited on disk");
  });

  test("P9 RED: a face worn beside the seat retires its own wiki, a draft in it counts, and the other face's wiki of the same word stands", async () => {
    await seats(1);
    const title = "lar://almanac/ha.ka.ba/memory/a-day";
    const lands = async (answer: Promise<string>): Promise<string> => { const said = await answer; expect(said, said.slice(0, 600)).toContain('"status":"done"'); return said; };
    const twos = madeId(await lands(place("init-wiki", { slug: "almanac" })));
    await lands(call({ title, text: "two's day" }, "put"));
    await wear(0);
    const ones = madeId(await lands(place("init-wiki", { slug: "almanac" })));
    await lands(call({ title: "lar://almanac/#Draft%20of%20a-day", text: "half a day", fields: { "draft.of": "a-day", "draft.title": "a-day" } }, "put"));
    seated = 0;
    // A half-typed page rests in the draft layer: the retire names it, and nothing leaves.
    expect(await lands(place("retire-wiki", { slug: ones, "dry-run": true }))).toMatch(/"total":1/);
    expect(await place("retire-wiki", { slug: ones })).toContain("wiki-not-empty");
    expect(await lands(place("retire-wiki", { slug: ones, force: true, count: 1 }))).toContain('"status":"retired"');
    expect(await place("list-wikis", {})).not.toContain(ones);
    expect([seated, vessel.mountOrdinal()], "the seat stayed").toEqual([0, 1]);
    await wear(1);
    expect(await place("list-wikis", {})).toContain(twos);
    expect(await reads(title)).toContain("two's day");
  });

  test("P10 an edit in a workspace folder lands with the face whose wiki it holds, whichever face wears and whichever sits", async () => {
    await seats(1);
    // A file lay in the bound folder before anybody made its wiki.
    const older = join(ROOT, "workspaces", "workbench", "ha.ka.ba", "memory", "an-older-plank.tid");
    mkdirSync(join(older, ".."), { recursive: true });
    writeFileSync(older, "title: lar:///ha.ka.ba/memory/an-older-plank\ntype: text/vnd.tiddlywiki\n\nlay here first\n");
    const bench = madeId(await place("init-wiki", { slug: "workbench" }));
    const first = "lar://workbench/ha.ka.ba/memory/an-older-plank";
    await expect.poll(() => reads(first), { timeout: 60_000, interval: 500 }).toContain("lay here first");
    edits(older, "lay here first", "lay here and changed");
    await expect.poll(() => reads(first), { timeout: 60_000, interval: 500 }).toContain("lay here and changed");
    const title = "lar://workbench/ha.ka.ba/memory/a-plank";
    const put = await call({ title, text: "a plank rests" }, "put");
    expect(put, put.slice(0, 600)).toContain('"status":"done"');
    const file = join(ROOT, "workspaces", "workbench", "ha.ka.ba", "memory", "a-plank.tid");
    await expect.poll(() => { try { return readFileSync(file, "utf8"); } catch { return ""; } }, { timeout: 60_000 }).toContain("a plank rests");
    // Its face sits, and the other wears: the seat's own watch takes the edit.
    await wear(0);
    seated = 0;
    edits(file, "a plank rests", "a plank sawn");
    await new Promise((done) => setTimeout(done, 3_000));
    await wear(1);
    expect(await reads(title), "it landed while the other face wore").toContain("a plank sawn");
    expect([seated, vessel.mountOrdinal()]).toEqual([0, 1]);
    // The other face sits: the edit reaches no wiki of that face, and lands once its own face wears.
    await seats(0);
    edits(file, "a plank sawn", "a plank planed");
    await new Promise((done) => setTimeout(done, 3_000));
    expect(await place("list-wikis", {})).not.toContain(bench);
    expect(await reads(title)).not.toContain("a plank");
    await wear(1);
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("a plank planed");
    expect(readFileSync(file, "utf8")).toContain("a plank planed");
    // Worn beside the seat, the face edits the folder again.
    await seats(0);
    await wear(1);
    edits(file, "a plank planed", "a plank oiled");
    await expect.poll(() => reads(title), { timeout: 60_000, interval: 500 }).toContain("a plank oiled");
  });

  test("P11 RED: code one face sets aside stops in its own wiki, and runs on in the other face's wiki of the same word", async () => {
    // The code answers for itself: a filter operator that says it runs, asked through each face's own door.
    const module = { title: "lar://workshop/ha.ka.ba/rites/a-rite", text: "exports.arite=function(){return [\"the rite runs\"];};", fields: { type: "application/javascript", "module-type": "filteroperator" } };
    const answers = (): Promise<string> => call({ title: "lar://workshop/", filter: "[arite[]]" });
    let workshop = "";
    for (const face of [1, 0]) {
      await seats(face);
      workshop = madeId(await place("init-wiki", { slug: "workshop" }));
      const said = await call(module, "put");
      expect(said, said.slice(0, 600)).toContain('"status":"done"');
      await vessel.restartWiki(workshop);
      await expect.poll(answers, { timeout: 60_000, interval: 500 }).toContain("the rite runs");
    }
    // Below the hand's gate: what a person sets aside lands in the first face's own store and on its own board.
    const board = (action: "list" | "raise" | "lower", digest?: string): Promise<Record<string, unknown>> =>
      runPromoteVerb({ repo: vessel.repo, catalogUrl: readCatalogPointer(STORAGE)!, face: 0, action, args: { recipe: workshop, ...(digest ? { digest } : {}) }, casDir: larDataDir(), restartWiki: (wiki, at) => vessel.restartWiki(wiki, at) });
    const { running } = await board("list") as { running: Array<{ title: string; digest: string }> };
    const digest = running.find((one) => one.title.endsWith("a-rite"))!.digest;
    await board("raise", digest);
    await expect.poll(answers, { timeout: 60_000, interval: 500 }).not.toContain("the rite runs");
    await wear(1);
    expect(await answers(), "the other face set nothing aside").toContain("the rite runs");
    await wear(0);
    expect(await answers(), "a wear brings nothing back").not.toContain("the rite runs");
    await board("lower", digest);
    await expect.poll(answers, { timeout: 60_000, interval: 500 }).toContain("the rite runs");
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
