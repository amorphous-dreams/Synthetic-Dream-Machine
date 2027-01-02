/**
 * hat-stands-in-its-island: AN UNWORN HAT'S DAEMON WIKI RUNS IN AN ISLAND OF ITS OWN WHILE SOMETHING CALLS IT, END TO END.
 *
 *   H1  RED: a hat worn once lights beside another worn face and sleeps until something calls its wiki, and that call already reads what somebody edited on its disk meanwhile. Its put and its reads answer in its own wiki and name it, its file lands
 *       in its own folder, its shore reads by its number, and the worn face sees none of it. A hat that closes refuses, its last put
 *       stands on disk and at rest, and it reads that page once it lights again.
 *   H2  RED: no message this vessel posts to any worker carries either lit face's seed: the island learns each face's public key.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { wikiLayers } from "@lararium/mesh/layer-address";
import { addressOfDocument, parseAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { selvesRecordOf } from "@lararium/mesh/persona-selves";
import { faceCatalogDocUrl } from "@lararium/mesh/catalog-view";
import { realmDocUrl } from "@lararium/mesh/realm-bag";
import { hearthName } from "@lararium/mesh/hearth-roster";
import { afterEach, describe, expect, test } from "vitest";
import { createConnection } from "node:net";
import { Worker } from "node:worker_threads";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { keySightings, watchWorkerPosts } from "../../../../tests/harness/key-sightings.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadIdentityAnchors, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import { readFaceAddressSecret } from "../../dist/src/fleet-join-custody.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { setMountedFace } from "../../dist/src/node-vessel-identity.js";
import { loadFaceAtom } from "../../dist/src/face-atom-store.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

/** `lares wear` by the test custody route (call inside `withLarRoot`): the vessel key and its faces open. */
async function unlockTestCustody(): Promise<void> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  seatCustody(holder);
  const opened = await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  if (opened.reading !== "opens") throw new Error(`the test route did not open this root's custody: ${opened.reading}`);
  await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
}

const leaving: Array<() => Promise<void>> = [];
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

interface Staged { readonly realm: string; readonly root: string; readonly storageDir: string; readonly genesisDir: string }

/** A scratch root, initialized and founded with two faces, `one` and `two`. */
async function stageFounded(): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "hat-stands-in-its-island-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  const { nexusAid: realm } = await withLarRoot(root, () => foundSeedCharter({ name: "two hats founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir, handleIndex: 0, petname: "one" }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir, handleIndex: 1, petname: "two" }));
  return { realm, root, storageDir, genesisDir };
}

/**
 * One unlocked composition on the staged root wearing `worn`: every face lights as it composes.
 *
 * THE ROOT HOLDS FOR THE VESSEL'S WHOLE LIFE, as a real vessel's process holds `LAR_ROOT` from its start to its stand-down:
 * each island Worker copies the env at its spawn, and the home read (`homeWikiRead`) spawns the home wiki's island after
 * `openNodeVessel` returns, once the daemon's working layer mounts. A window that closed at the return let that island wake
 * with no root (`HouseRootUnnamed` at its manifest), a race any slower mount loses.
 */
async function composeLit(at: Staged, worn: number): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  setMountedFace(worn);
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({
      hostId: "hat-stands-in-its-island", wikiId: "lararium", storageDir: at.storageDir, genesisDir: at.genesisDir, 
    });
  } catch (err) { release(); throw err; }
  let gone = false;
  const down = async () => { if (!gone) { gone = true; try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { vessel, down };
}

/** One verb over the vessel's own channel, as the CLI's `call` sends it: a line of JSON in, the outcome's line back. */
function askOverChannel(socketPath: string, inv: Record<string, unknown>): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const sock = createConnection(socketPath);
    let buf = "";
    sock.setEncoding("utf8");
    sock.on("connect", () => sock.write(JSON.stringify(inv) + "\n"));
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl !== -1) { sock.end(); resolve(JSON.parse(buf.slice(0, nl)) as Record<string, unknown>); }
    });
    sock.on("error", reject);
  });
}

/** Each ask takes its own request id: the seat's ledger answers a reused id (same verb, same args) from the outcome already
 *  on record and never runs the verb again, so two reads of one verb under one id would both read the first answer. */
let asks = 0;
const hats = new Map<number, string>();

/** One verb over the composition's served front, as the CLI asks it: the settled outcome's line. */
async function askVerb(at: Staged, vessel: NodeVesselResult, verb: string, args: Record<string, unknown>, hat?: number): Promise<Record<string, unknown>> {
  // An unworn hat asks as its own session does: the presenter its door verified and its ordinal ride the act.
  const life = hat === undefined ? null : vessel.faceLife.state(hat);
  const atom = life?.kind === "lit" ? life.atomKey : hats.get(hat ?? -1) ?? null;
  if (hat !== undefined && atom !== null) hats.set(hat, atom);
  const requestedBy = await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(hat === undefined ? o : { ...o, origin: "channel", face: "proof-session", ordinal: hat, requestedBy: `0x${atom}` }), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-${args["slug"] ?? "ask"}-${++asks}` }); }
  finally { await front.close(); }
}

const threadNames = (): string[] => readdirSync("/proc/self/task").map((id) => readFileSync(`/proc/self/task/${id}/comm`, "utf8").trim());
const NOTE = "lar:///ha.ka.ba/memory/the-hat-page", EARLY = "lar:///ha.ka.ba/memory/the-worn-page";
const say = (verb: string, params: Record<string, unknown>) => ({ verb, params, surface: "cli" });
/** The one file under a folder whose text holds `words`. */
const fileUnder = (dir: string, words: string): string => {
  const held = readdirSync(dir, { recursive: true, encoding: "utf8" }).map((rel) => join(dir, rel)).filter((p) => !p.includes("/.git/") && statSync(p).isFile() && readFileSync(p, "utf8").includes(words));
  expect(held, `one file holds "${words}"`).toHaveLength(1);
  return held[0]!;
};
/** Every file's text under a folder, its git store aside. */
const textsUnder = (dir: string): string => !existsSync(dir) ? "" : readdirSync(dir).filter((name) => name !== ".git")
  .map((name) => { const p = join(dir, name); return statSync(p).isDirectory() ? textsUnder(p) : readFileSync(p, "utf8"); }).join("\n");

/** The documents each of the vessel's homes holds a lock for, the fullest home first: the place keeps the board of every shared one. */
const documentsHeld = (at: Staged): string[][] => readdirSync(join(at.storageDir, "hives"))
  .map((home) => join(at.storageDir, "hives", home, "locks")).map((locks) => existsSync(locks) ? readdirSync(locks) : []).sort((a, b) => b.length - a.length);

describe("an unworn hat's daemon wiki runs in its own island", () => {
  test("H1 RED: it answers, writes its own folder, closes whole and wakes again, beside a worn face that sees none of it", async () => {
    const at = await stageFounded();
    const folder = (name: string) => join(at.root, "faces", name, "wikis", "daemon");
    const founded = new Set(documentsHeld(at).flat());
    const early = await composeLit(at, 1);
    const worn = await askVerb(at, early.vessel, "call", say("put", { title: EARLY, text: "written while worn" }));
    expect(worn["status"], JSON.stringify(worn)).toBe("done");
    await early.down();
    const register = addressOfDocument(parseAutomergeUrl(realmDocUrl(at.realm) as never).documentId);
    const { personaGroupId, secret } = await withLarRoot(at.root, async () => {
      await unlockTestCustody();
      const { personaGroupId } = (await loadIdentityAnchors(0))!;
      return { personaGroupId, secret: (await readFaceAddressSecret(personaGroupId))! };
    });
    const catalog = addressOfDocument(parseAutomergeUrl(faceCatalogDocUrl(secret) as never).documentId);
    const book = addressOfDocument(parseAutomergeUrl(wikiLayers(secret.slice(), "daemon").personal as never).documentId);
    secret.fill(0);
    const selves = addressOfDocument(parseAutomergeUrl(selvesRecordOf(personaGroupId).url as never).documentId);
    // The two faces' homes, told apart by what rests there: either may hold more.
    const homes = documentsHeld(at), third = homes.find((home) => home.includes(book) && home.includes(selves)), second = homes.slice(1).find((home) => home !== third);
    // Founding begins four planes, the promote board and the face's own book of names in the new face's own home. The first face takes the realm's register at the first
    // stand, and its first light writes its own pet name into its own selves record, so another device of that face reads the name.
    // Its light opens its catalog too, so whoever asks after the light reads which wikis the face holds.
    expect(third, "a face never worn holds what its founding made, the register, its own name and its catalog, and nothing more").toHaveLength(9);
    expect([founded.has(book), third!.includes(book)], "its founding opened its own book of names").toEqual([true, true]);
    expect(third!.filter((id) => !founded.has(id)).sort()).toEqual([catalog, register, selves].sort());
    expect([third!.includes(register), second!.includes(register)], "one home alone keeps the register: the founding face's").toEqual([true, false]);
    expect(second!.length, "a worn face adds its wiki's layers to its own six").toBeGreaterThan(6);

    // Somebody edits the unworn face's page on disk while nothing of it runs.
    const page = fileUnder(folder("two"), "written while worn");
    writeFileSync(page, readFileSync(page, "utf8").replace("written while worn", "written while worn, then edited on the disk"));
    const posts = watchWorkerPosts(Worker);
    leaving.push(async () => { posts.stop(); });
    const { vessel, down } = await composeLit(at, 0);
    const read = async (title: string, hat?: number) => JSON.stringify(await askVerb(at, vessel, "call", say("get", { title }), hat));
    // A HAT LIT WITH THE COMPOSITION SLEEPS: its keys stand open, and no thread of its own runs until the put below calls it.
    const lit = vessel.faceLife.state(1);
    expect(lit.kind, "face two lights with the composition").toBe("lit");
    const hatThread = `${hearthName((lit as { atomKey: string }).atomKey)}@daemon`.slice(0, 15);
    await read(EARLY);
    // barrier: the worn face's own island answered this read, and the CONTROL below reads the hat in this same list. `poolSettled` would call every lit face's wiki.
    if (process.platform === "linux") expect(threadNames(), "nobody called the unworn hat, and its island runs").not.toContain(hatThread);
    expect(readFileSync(page, "utf8"), "the edit waits whole").toContain("then edited on the disk");
    expect(await read(EARLY, 1), "the call that wakes it reads its disk first").toContain("then edited on the disk");
    if (process.platform === "linux") expect(threadNames(), "CONTROL: the call woke its island").toContain(hatThread);
    const put = await askVerb(at, vessel, "call", say("put", { title: NOTE, text: "written by the unworn hat" }), 1);
    expect(put["status"], JSON.stringify(put)).toBe("done");
    expect(await read(NOTE, 1)).toContain("written by the unworn hat");
    expect(await read(EARLY, 1), "the layer its own wear made").toContain("written while worn");
    // barrier: the two reads above already answered with the unworn hat's words, so its write rests before this one asks
    expect(await read(NOTE), "the worn face reads its own wiki").not.toContain("written by the unworn hat");
    const roster = JSON.stringify(await askVerb(at, vessel, "shore-islands", {}));
    // Who sits there leads the wiki's word, as a `lar:` address says it.
    const who = `${hearthName(hats.get(1)!)}@daemon`;
    expect(roster).toContain(`wiki:${who}`);
    // The system's own thread list, where the platform keeps one: the hat runs in a thread of its name beside the worn daemon's.
    if (process.platform === "linux") expect(threadNames()).toEqual(expect.arrayContaining(["daemon", who.slice(0, 15)]));

    // A WORD ANOTHER FACE LEAVES LANDS IN THE HAT'S OWN ENGINE: one that began from an older reading stands beside the newer words, and the hat's next look finds both.
    const LEFT = "lar:///ha.ka.ba/memory/the-left-page";
    const base = /heads:[0-9a-f,]+/.exec(JSON.stringify(await askVerb(at, vessel, "call", say("put", { title: LEFT, text: "as first read" }), 1)))![0];
    expect((await askVerb(at, vessel, "call", say("put", { title: LEFT, text: "moved on by the hat" }), 1))["status"]).toBe("done");
    const left = await askVerb(at, vessel, "call", say("put", { title: `two:${LEFT}`, text: "left by the worn face", base }));
    expect(JSON.stringify(left)).toContain('"status":"landed"');
    const both = JSON.stringify([await askVerb(at, vessel, "call", say("get", { filter: "[has[draft.of]]", fields: "title,text", all: true }), 1), await askVerb(at, vessel, "call", say("get", { title: LEFT }), 1)]);
    expect(both).toContain("Draft of");
    expect(["left by the worn face", "moved on by the hat"].filter((words) => !both.includes(words)), "neither word gets lost").toEqual([]);

    const act = async (verb: string) => JSON.stringify(await askVerb(at, vessel, "wiki-act", { wiki: who, verb, args: {} }));
    expect(await act("CLEAR"), "an act that names no face moves nothing in a hat's wiki").toContain("face-lane-holds-its-own");
    expect(await act("shore")).toContain('"status":"done"');

    await vessel.dropFace(1);
    expect(textsUnder(folder("two")), "its close leaves its folder whole").toContain("written by the unworn hat");
    // barrier: `dropFace` closed the face whole, and the line above read its words in their own folder
    expect(textsUnder(folder("one"))).not.toContain("written by the unworn hat");
    const shut = await askVerb(at, vessel, "call", say("get", { title: NOTE }), 1);
    expect([shut["status"], JSON.stringify(shut).includes("written by the unworn hat")], "a closed hat answers nobody").toEqual(["error", false]);
    // barrier: `dropFace` answered, and a call to the closed hat refused on the line above
    expect(JSON.stringify(await askVerb(at, vessel, "shore-islands", {}))).not.toContain(who);
    vessel.releaseFace(1);
    expect(await vessel.lightFace(1)).toBe("lit");
    expect(await read(NOTE, 1)).toContain("written by the unworn hat");
    // H2: the manifest each island opened from, and the light that came after it, name both faces by public key alone.
    const manifests = posts.sent.filter((m) => (m as { daemonAuth?: unknown }).daemonAuth !== undefined);
    expect(manifests.length, "an island opened").toBeGreaterThan(0);
    expect(posts.sent.some((m) => (m as { type?: unknown }).type === "daemon:face-lit"), "the relight crossed").toBe(true);
    for (const face of [0, 1]) {
      const seed = await withLarRoot(at.root, () => loadFaceAtom(face));
      expect(seed?.length, `face ${face}'s own seed reads from custody`).toBe(32);
      expect([...new Set(posts.sent.flatMap((m) => keySightings(m, seed!)))], `face ${face}'s seed stays with the vessel`).toEqual([]);
    }
    await down();
    expect(documentsHeld(at).slice(1).every((held) => held.length > 0), "each face keeps its own documents").toBe(true);
  });
});
