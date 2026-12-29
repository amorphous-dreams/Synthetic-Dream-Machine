/**
 * a-guest-leaves-a-shared-wiki: ANA SHARES TWO WIKIS WITH BEN, on one real vessel that holds both faces, each asking by the terminal's own road.
 *
 *   G1  Ben saves a word of his own in the garden, leaves it, and it stays off his list through every later landing, which tells Ana nothing
 *   G2  Ben comes back: the next landing hands the garden over, with his word under it
 *   G3  Ana ends both shares: the orchard, where Ben saved nothing, leaves his list; the garden stays, says its share ended, and opens on his word alone
 *   G4  Ana shares the garden again: her pages and his word read together
 *   G5  Ana cannot retire a wiki she shares; once she ends the share and retires it, Ben stands as in G3
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-share-config
 */
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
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

const ROOT = mkdtempSync(join(tmpdir(), "a-guest-leaves-"));
const STORAGE = join(ROOT, "hearth", "vessel"), GENESIS = join(ROOT, "genesis");
describe("a guest leaves a shared wiki, and an owner ends its share", () => {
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
  const wear = async (face: number): Promise<void> => {
    setMountedFace(face);
    expect(await vessel.wearMounted()).toEqual({ turned: true });
  };

  beforeAll(async () => {
    mkdirSync(STORAGE, { recursive: true });
    cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), GENESIS, { recursive: true, filter: (src) => !src.endsWith("social-bootstrap.json") });
    release = (await holdLarRoot(ROOT, async () => {
      await direct(runInit)({ storageDir: STORAGE, genesisDir: GENESIS, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } });
      await foundSeedCharter({ name: "two hats", readBack: async () => {} });
      for (const [handleIndex, petname] of [[0, "ana"], [1, "ben"]] as const) await direct(runFoundTheFace)({ storageDir: STORAGE, genesisDir: GENESIS, handleIndex, petname });
      const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
      const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
      seatCustody(holder);
      await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
      requestedBy = `0x${await loadVesselVerifyingKey()}`;
      setMountedFace(0);
      vessel = await openNodeVessel({
        hostId: "lararium-node", wikiId: "lararium", storageDir: STORAGE, genesisDir: GENESIS,
        seatAsked: () => { void vessel.seatWorn(); },
      });
      front = serveUdsFront({ claim: vessel.storeClaim });
      front.attach(makeUdsSeat({
        standing: vessel.daemon.standing, answers: vessel.daemon.answers, placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
        floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), faceLife: vessel.faceLife, peerKind: async () => "hand", siblingFaceOf: (p) => vessel.siblingFaceOf(p),
        mountOrdinal: () => vessel.mountOrdinal(), composedOrdinals: () => vessel.composedOrdinals(),
        wornOrdinal: () => vessel.wornOrdinal(), wornBeside: () => vessel.wornBeside(),
        wornCarries: (slug) => vessel.wornCarries(slug),
        seatWorn: async () => { const out = await vessel.seatWorn(); if (!("turned" in out && out.turned)) throw new Error(`face-not-seated: ${JSON.stringify(out)}`); },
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

  type Listed = { slug: string; word?: string; handed?: true; ended?: true };
  const ANA = 0, BEN = 1, keys: string[] = [];
  const ask = async (verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const line = JSON.parse(await place(verb, args)) as { status: string; results?: { summary?: { output?: Record<string, unknown> } }; output?: Record<string, unknown>; errorMessage?: string };
    if (line.status !== "done") throw new Error(line.errorMessage ?? JSON.stringify(line).slice(0, 800));
    return line.results?.summary?.output ?? line.output ?? {};
  };
  /** The shared wikis on Ben's list, by the word Ana made each under. */
  const bensList = async (): Promise<Record<string, Listed>> => {
    await wear(BEN);
    return Object.fromEntries(((await ask("list-wikis", {}))["wikis"] as Listed[]).filter((one) => one.word !== undefined).map((one) => [one.word!, one]));
  };
  const land = async (more: Record<string, unknown> = {}): Promise<Record<string, unknown>> => {
    await wear(ANA);
    return ask("share-apply", { faces: [ANA, BEN].map((handleIndex) => ({ handleIndex, petname: ["ana", "ben"][handleIndex], key: keys[handleIndex] })), ...more });
  };
  const share = async (slug: string): Promise<void> => { await wear(ANA); await ask("share-set", { slug, kind: "wiki", owner: keys[ANA], read: keys[BEN], write: "" }); };
  const end = async (slug: string): Promise<void> => {
    expect(await land({ unshare: [`${keys[ANA]}/${slug}`] })).toMatchObject({ revoked: 1 });
    await ask("share-set", { slug, owner: keys[ANA], remove: true });
  };
  const reads = async (face: number, wiki: string, page: string): Promise<string> => { await wear(face); return call({ title: `lar://${wiki}/#${page}` }); };
  const writes = async (face: number, wiki: string, page: string, text: string): Promise<void> => {
    await wear(face);
    const put = await call({ title: `lar://${wiki}/#${page}`, text }, "put");
    expect(put, put.slice(0, 900)).toContain('"status":"done"');
  };

  test("SETUP Ana makes two wikis and shares both; Ben reads her page and saves one of his own", async () => {
    for (const [face, slug] of [[ANA, "garden"], [ANA, "orchard"], [BEN, "shed"]] as const) { await wear(face); await ask("init-wiki", { slug }); keys[face] = String((await ask("share-list", { slug }))["maker"]); }
    await writes(ANA, "garden", "Rose", "ana grows a rose");
    await share("garden"); await share("orchard");
    expect(await land()).toMatchObject({ granted: 2, pending: 0 });
    expect(Object.keys(await bensList()).sort()).toEqual(["garden", "orchard"]);
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
    await writes(BEN, "garden", "Snail", "ben met a snail");
    expect(await reads(ANA, "garden", "Snail"), "a reader's word rests with the reader").not.toContain("ben met a snail");
  });

  test("G1 RED: Ben cannot retire the garden, leaves it instead, and no later landing brings it back or says so", async () => {
    await wear(BEN);
    await expect(ask("retire-wiki", { slug: "garden" })).rejects.toThrow(/not-the-owner:.*lares wiki leave garden/);
    const quiet = await land();
    await wear(BEN);
    expect(await ask("leave-wiki", { slug: "garden" })).toMatchObject({ word: "garden", status: "left", ownWords: true });
    expect(await ask("leave-wiki", { slug: "garden" })).toMatchObject({ status: "already-left" });
    expect(Object.keys(await bensList())).toEqual(["orchard"]);
    expect(await land(), "Ana's landing answers as it did before he left").toEqual(quiet);
    expect(Object.keys(await bensList())).toEqual(["orchard"]);
    expect((await ask("leave-wiki", { list: true }))["left"]).toMatchObject([{ word: "garden" }]);
    // The same act by its card, as `lares wiki leave` and an AI's `act` place it: the page draws the answer.
    expect(await call({ slug: "garden" }, "wiki leave")).toContain("garden had left your list before; nothing moved");
    expect(await call({ list: "true" }, "lar:///engine.wiki.leaves")).toContain("wikis this face left (1):");
    expect(await reads(ANA, "garden", "Rose")).toContain("ana grows a rose");
  });

  test("G2 RED: Ben comes back, and the next landing lays his word over Ana's garden", async () => {
    await wear(BEN);
    expect(await call({ slug: "garden", back: "true" }, "wiki leave")).toContain("garden stands on your list again, open on your own words");
    expect(await land()).toMatchObject({ granted: 2 });
    expect((await bensList())["garden"]).toMatchObject({ handed: true });
    expect((await bensList())["garden"]!.ended).toBeUndefined();
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
  });

  /** What Ben meets once no share of the garden stands. */
  const onHisOwnWords = async (): Promise<void> => {
    expect((await bensList())["garden"]).toMatchObject({ handed: true, ended: true });
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
    expect(await reads(BEN, "garden", "Rose")).not.toContain("ana grows a rose");
    expect(await call({}, "wiki status"), "the list says whose share ended").toMatch(/garden \([^)]* ended the share; your own words stay\)/);
  };

  test("G3 RED: Ana ends both shares: the orchard leaves Ben's list, and the garden opens on his word alone", async () => {
    await end("garden"); await end("orchard");
    await writes(ANA, "garden", "Lily", "ana grows a lily");
    expect(Object.keys(await bensList())).toEqual(["garden"]);
    await onHisOwnWords();
    await writes(BEN, "garden", "Slug", "ben met a slug");
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
    expect(await reads(ANA, "garden", "Rose"), "Ana's garden stands whole").toContain("ana grows a rose");
  });

  test("G4 Ana shares the garden again, and Ben reads her pages beside his own", async () => {
    await share("garden"); await land();
    await writes(ANA, "garden", "Fern", "ana grows a fern");
    expect((await bensList())["garden"]!.ended).toBeUndefined();
    expect(await reads(BEN, "garden", "Snail")).toContain("ben met a snail");
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
    expect(await reads(BEN, "garden", "Rose")).toContain("ana grows a rose");
  });

  test("G5 Ana ends the share and retires her garden: Ben keeps his own words and reads nothing of hers", async () => {
    await wear(ANA);
    await expect(ask("retire-wiki", { slug: "garden", force: true, count: 1 })).rejects.toThrow(/wiki-shared/);
    await end("garden");
    await writes(ANA, "garden", "Oak", "ana grows an oak");
    await wear(ANA);
    expect(await ask("retire-wiki", { slug: "garden", force: true, count: 4 })).toMatchObject({ status: "retired" });
    await onHisOwnWords();
    expect(await reads(BEN, "garden", "Slug")).toContain("ben met a slug");
  });
});
