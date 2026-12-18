/**
 * offering — a received body rests in its receiving realm's git on arrival; the waves fold it or return it; the vessel's CAS
 * cache rests replica-fated and drops whole (lar:///ha.ka.ba/memory/state/git-cas-owed, step 5).
 *
 *   · the cache sits at `<vessel>/replica/cas`; `<vessel>/cas` never forms
 *   · a cache dropped whole refetches an offered body through the git reader
 *   · an upload killed before any fold still rests, and a gc keeps it, since the ref stands
 *   · one fold commit carries N uploads
 *   · an untaken offering survives one wave and returns after; git's prune then collects it
 *   · an offering a bag took leaves the offer at the next fold
 *
 * Every test stands on its own scratch dirs, each realm a scratch git repository.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sha256HexBytesSync } from "@lararium/mesh/crypto";
import { casDirForStorage, makeNodeCasResolver, writeCasEntriesFs } from "../src/node-cas.js";
import { vesselCasCacheDir } from "../src/vessel-homes.js";
import { OFFERED_REFS, OFFERINGS_FOLD_REF, foldOfferings, heardOfferingsRef, listOfferings, offerBody, offeredBlobReader, peerSyncWindow, readOffered, unfoldedOfferings } from "../src/offering.js";

let scratch: string;
let realms: string;
let realm: string;
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null" } }).trim();
const body = (s: string): Uint8Array => new TextEncoder().encode(s);
const savedCas = process.env["LAR_CAS"];

beforeEach(() => {
  delete process.env["LAR_CAS"];
  scratch = mkdtempSync(join(tmpdir(), "offering-"));
  realms = join(scratch, "realms");
  realm = join(realms, "library");
  mkdirSync(realm, { recursive: true });
  git(realm, "init", "-q");
  git(realm, "config", "user.name", "test");
  git(realm, "config", "user.email", "test@scratch");
});
afterEach(() => {
  rmSync(scratch, { recursive: true, force: true });
  if (savedCas === undefined) delete process.env["LAR_CAS"]; else process.env["LAR_CAS"] = savedCas;
});

describe("the CAS cache rests replica-fated", () => {
  test("the cache sits under replica/, and the vessel's own cas/ never forms", () => {
    const vessel = join(scratch, "hearth", "vessel");
    expect(casDirForStorage(vessel)).toBe(join(vessel, "replica", "cas"));
    expect(vesselCasCacheDir(vessel)).toBe(join(vessel, "replica", "cas"));
    writeCasEntriesFs([{ cid: sha256HexBytesSync(body("x")), bytes: body("x") }], casDirForStorage(vessel));
    expect(existsSync(join(vessel, "cas"))).toBe(false);
  });

  test("a cache dropped whole refetches an offered body through the git reader", async () => {
    const vessel = join(scratch, "hearth", "vessel");
    const bytes = body("an uploaded body no head carries yet");
    const { cid } = offerBody(realm, bytes);
    const cidDir = casDirForStorage(vessel);
    writeCasEntriesFs([{ cid, bytes }], cidDir);
    rmSync(cidDir, { recursive: true, force: true });
    const resolve = makeNodeCasResolver({ cidDir, corpusCasDir: null, shore: null, offered: offeredBlobReader(realms) });
    expect(Buffer.from((await resolve(cid))!).toString("utf8")).toBe("an uploaded body no head carries yet");
    expect(existsSync(cidDir)).toBe(false);
  });

  test("a body the shore carries in offers itself to the receiving realm before the cache takes it", async () => {
    const vessel = join(scratch, "hearth", "vessel");
    const bytes = body("a peer's blob ahead of its bag");
    const cid = sha256HexBytesSync(bytes);
    const resolve = makeNodeCasResolver({
      cidDir: casDirForStorage(vessel), corpusCasDir: null, offered: offeredBlobReader(realms), offer: (b) => { offerBody(realm, b); },
      shore: { discover: async () => ["peer"], fetchBlock: async (want: string) => (want === cid ? bytes : null) },
    });
    expect(await resolve(cid)).not.toBeNull();
    expect(listOfferings(realm).has(cid)).toBe(true);
  });
});

describe("an offering rests in git on arrival", () => {
  test("an upload killed before the fold still rests, and a gc keeps it", () => {
    const bytes = body("killed before the fold");
    const cid = sha256HexBytesSync(bytes);
    // A child process offers and dies before any fold runs: the body must rest on disk by then.
    const child = spawnSync(process.execPath, ["--input-type=module", "-e", `
      import { execFileSync } from "node:child_process";
      const oid = execFileSync("git", ["hash-object", "-w", "--stdin"], { cwd: ${JSON.stringify(realm)}, input: ${JSON.stringify("killed before the fold")} }).toString().trim();
      execFileSync("git", ["update-ref", "refs/offered/${cid}", oid], { cwd: ${JSON.stringify(realm)} });
      process.kill(process.pid, "SIGKILL");`]);
    expect(child.signal).toBe("SIGKILL");
    // the module's own road writes the same two things; a second offer of the same bytes lands nothing new
    expect(offerBody(realm, bytes).cid).toBe(cid);
    git(realm, "gc", "-q", "--prune=now");
    expect(Buffer.from(readOffered(realm, cid)!).toString("utf8")).toBe("killed before the fold");
    expect(git(realm, "for-each-ref", "--format=%(refname)", OFFERED_REFS)).toBe(`refs/offered/${cid}`);
  });

  test("one fold commit carries N uploads", () => {
    const cids = ["one", "two", "three"].map((s) => offerBody(realm, body(s)).cid);
    const f = foldOfferings(realm);
    expect(f.wave).toBe(1);
    expect([...f.folded].sort()).toEqual([...cids].sort());
    expect(git(realm, "rev-list", "--count", OFFERINGS_FOLD_REF)).toBe("1");
    const names = git(realm, "ls-tree", "--name-only", OFFERINGS_FOLD_REF).split("\n").sort();
    expect(names).toEqual([...cids, "waves"].sort());
    // the fold leaves the realm's own history alone
    expect(spawnSync("git", ["rev-parse", "--verify", "-q", "HEAD"], { cwd: realm }).status).not.toBe(0);
  });

  test("an untaken offering survives one wave, returns after, and git's prune collects it", () => {
    const { cid, oid } = offerBody(realm, body("nobody takes me"));
    const first = foldOfferings(realm);
    expect(first.held).toEqual([cid]);
    expect(readOffered(realm, cid)).not.toBeNull();
    const second = foldOfferings(realm);
    expect(second.returned).toEqual([cid]);
    expect(listOfferings(realm).size).toBe(0);
    expect(readOffered(realm, cid)).toBeNull();
    git(realm, "gc", "-q", "--prune=now");
    expect(spawnSync("git", ["cat-file", "-e", oid], { cwd: realm }).status).not.toBe(0);
  });

  test("a wider sync window holds an untaken offering longer", () => {
    const { cid } = offerBody(realm, body("a slow peer"));
    foldOfferings(realm, { syncWindowWaves: 2 });
    expect(foldOfferings(realm, { syncWindowWaves: 2 }).held).toEqual([cid]);
    expect(foldOfferings(realm, { syncWindowWaves: 2 }).returned).toEqual([cid]);
  });

  test("an offering a bag took leaves the offer at the next fold", () => {
    const bytes = body("a bag takes me");
    const { cid } = offerBody(realm, bytes);
    writeFileSync(join(realm, "taken.txt"), bytes);
    git(realm, "add", "taken.txt");
    git(realm, "commit", "-q", "-m", "a bag takes the body");
    const f = foldOfferings(realm);
    expect(f.taken).toEqual([cid]);
    expect(listOfferings(realm).size).toBe(0);
  });
});

describe("taken reads every realm the vessel holds", () => {
  test("a body another realm's HEAD carries reads as taken, not returned", () => {
    const bytes = body("a bag in another realm takes me");
    const { cid } = offerBody(realm, bytes);
    const other = join(realms, "elsewhere");
    mkdirSync(other, { recursive: true });
    git(other, "init", "-q");
    git(other, "config", "user.name", "test");
    git(other, "config", "user.email", "test@scratch");
    writeFileSync(join(other, "took.txt"), bytes);
    git(other, "add", "took.txt");
    git(other, "commit", "-q", "-m", "the other realm's bag takes the body");
    const f = foldOfferings(realm);
    expect(f.taken).toEqual([cid]);
    expect(listOfferings(realm).size).toBe(0);
  });
});

describe("the sync window reads the peers the realm syncs with", () => {
  const peer = (name: string): void => { git(realm, "remote", "add", name, join(scratch, `${name}.git`)); };

  test("with no peers the window reads one wave", () => {
    expect(peerSyncWindow(realm, 5)).toBe(1);
  });

  test("a peer that heard no fold holds every untaken offering on offer", () => {
    peer("origin");
    const { cid } = offerBody(realm, body("the peer never heard me"));
    foldOfferings(realm);
    expect(foldOfferings(realm).held).toEqual([cid]);
    expect(foldOfferings(realm).held).toEqual([cid]);
  });

  test("an offering returns once every peer heard the wave that first carried it", () => {
    peer("origin");
    peer("cousin");
    const { cid } = offerBody(realm, body("both peers must hear me"));
    const first = foldOfferings(realm);
    // origin hears wave 1; the cousin has heard nothing yet
    git(realm, "update-ref", heardOfferingsRef("origin"), first.commit!);
    expect(foldOfferings(realm).held).toEqual([cid]);
    const third = git(realm, "rev-parse", OFFERINGS_FOLD_REF);
    git(realm, "update-ref", heardOfferingsRef("cousin"), third);
    expect(foldOfferings(realm).returned).toEqual([cid]);
  });

  test("the window counts the waves the slowest peer lags", () => {
    peer("origin");
    offerBody(realm, body("lag"));
    const first = foldOfferings(realm);
    git(realm, "update-ref", heardOfferingsRef("origin"), first.commit!);
    foldOfferings(realm);
    foldOfferings(realm);
    // the realm stands at wave 3 and origin last heard wave 1
    expect(peerSyncWindow(realm, 3)).toBe(2);
  });
});

describe("the stand's recovery read", () => {
  test("names the offerings no fold carries yet", () => {
    const a = offerBody(realm, body("folded once")).cid;
    foldOfferings(realm);
    const b = offerBody(realm, body("a crash dropped my record")).cid;
    expect([...unfoldedOfferings(realm).keys()]).toEqual([b]);
    expect(unfoldedOfferings(realm).has(a)).toBe(false);
  });
});
