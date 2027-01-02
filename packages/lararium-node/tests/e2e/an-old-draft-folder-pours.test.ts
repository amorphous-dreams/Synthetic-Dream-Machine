/**
 * an-old-draft-folder-pours — A HOUSE THAT KEPT DRAFTS IN A FOLDER OF THEIR OWN STANDS AGAIN, and every word in it reads in its wiki
 * from `personal`, once. A real vessel opens over a founded scratch house; the fold (`settleFaceFolders`) and the pour
 * (`poolIngestPorts`) run as its own start runs them.
 *
 * Meme: lar:///ha.ka.ba/lararium/api/disk-projection
 */
import { afterEach, describe, expect, test } from "vitest";
import { createConnection } from "node:net";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-built.js";
import { TEST_CUSTODY, TEST_PASSPHRASE, TEST_SLOT } from "../found-route.js";
import {
  runInit, runFoundTheFace, foundSeedCharter, openNodeVessel, seatFaceCard, seatFaceRoute, seatWardGatherer,
  FsCustodyIo, makeCustodyHolder, seatCustody, larDataDir, larIdentityDir, larSealHome, loadVesselVerifyingKey,
} from "../../dist/src/index.js";
import type { NodeVesselResult } from "../../dist/src/open-node-vessel.js";
import { makeUdsSeat, serveUdsFront } from "../../dist/src/uds-channel.js";
import { floorVerbsFor } from "../../dist/src/floor-verbs.js";
import { houseFaceCard } from "../support/test-face-card.js";

seatFaceRoute(async () => [TEST_SLOT]);
seatFaceCard(houseFaceCard);
seatWardGatherer(async () => TEST_SLOT.pins.flatMap((pin) => (pin.kind === "passphrase" ? [{ kind: "passphrase" as const, passphrase: pin.passphrase }] : [])));

async function unlockTestCustody(): Promise<void> {
  const homes = { identity: larIdentityDir(), storage: larDataDir(), seal: larSealHome() };
  const holder = makeCustodyHolder({ io: new FsCustodyIo(homes), homes });
  seatCustody(holder);
  const opened = await holder.unlock([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
  if (opened.reading !== "opens") throw new Error(`the test route did not open this root's custody: ${opened.reading}`);
  await holder.unlockFaces([{ kind: "passphrase", passphrase: TEST_PASSPHRASE }]);
}

const leaving: Array<() => Promise<void>> = [];
// A lit vessel's teardown stands its islands down (~4s alone); four e2e workers beside it stretch that past vitest's
// 10s hook default, as the companion set on shard 3 read. The hook takes the bound the vessel suites give theirs.
afterEach(async () => { while (leaving.length) await leaving.pop()!(); });

interface Staged { readonly root: string; readonly storageDir: string; readonly genesisDir: string }

async function stageFounded(): Promise<Staged> {
  const root = mkdtempSync(join(tmpdir(), "old-drafts-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "old drafts founder", readBack: async () => {} }));
  await withLarRoot(root, () => direct(runFoundTheFace)({ storageDir, genesisDir }));
  return { root, storageDir, genesisDir };
}

/** One unlocked composition asking for `wikiId`; the root holds for the vessel's whole life (each island Worker copies the env). */
async function composeLit(at: Staged, wikiId: string): Promise<{ vessel: NodeVesselResult; down: () => Promise<void> }> {
  await withLarRoot(at.root, () => unlockTestCustody());
  const previous = process.env["LAR_ROOT"];
  process.env["LAR_ROOT"] = at.root;
  const release = (): void => { if (previous === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = previous; };
  let vessel: NodeVesselResult;
  try {
    vessel = await openNodeVessel({ hostId: "old-drafts", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, });
  } catch (err) { release(); throw err; }
  let gone = false;
  const down = async () => { if (!gone) { gone = true; try { await vessel.teardown(); } finally { release(); } } };
  leaving.push(down);
  return { vessel, down };
}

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

let asks = 0;
async function askVerb(at: Staged, vessel: NodeVesselResult, verb: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const requestedBy = await withLarRoot(at.root, async () => `0x${await loadVesselVerifyingKey()}`);
  const front = serveUdsFront({ claim: vessel.storeClaim });
  front.attach(makeUdsSeat({
    standing: vessel.daemon.standing, answers: vessel.daemon.answers,
    placeVerb: (o) => vessel.daemon.placeVerb(o), claim: vessel.storeClaim, repo: vessel.repo,
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"), wornOrdinal: () => vessel.wornOrdinal(), faceKey: (ordinal) => vessel.faceKey(ordinal), siblingFaceOf: (p) => vessel.siblingFaceOf(p),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-ask-${++asks}` }); }
  finally { await front.close(); }
}

/** A verb's output, wherever the outcome line carries it. */
const outputOf = (answer: Record<string, unknown>): Record<string, unknown> =>
  ((answer["results"] as { summary?: { output?: Record<string, unknown> } } | undefined)?.summary?.output
    ?? (answer["output"] as Record<string, unknown> | undefined) ?? {});


const tid = (title: string, text: string): string => `title: ${title}\n\n${text}`;
/** Every file under a folder, a git tree left out, by its path. */
const filesUnder = (dir: string): string[] => !existsSync(dir) ? [] : readdirSync(dir, { withFileTypes: true }).filter((e) => e.name !== ".git")
  .flatMap((e) => e.isDirectory() ? filesUnder(join(dir, e.name)) : [join(dir, e.name)]);

describe("an old house's draft folder, through a real start", () => {
  test("each word stands in personal once, a name personal holds keeps both files, and a second start moves nothing", async () => {
    const at = await stageFounded(), faces = join(at.root, "faces");
    const get = async (vessel: NodeVesselResult, title: string) => {
      const answer = await askVerb(at, vessel, "call", { verb: "get", params: { title: `lar://notes/#${encodeURIComponent(title)}` }, surface: "cli" });
      const held = outputOf(answer)["tiddler"] as { fields?: Record<string, string>; bag?: string } | undefined;
      return { text: held?.fields?.["text"], raw: JSON.stringify(answer).slice(0, 900) };
    };
    // The house as it stood: a wiki of the face's own, and one draft its person began, resting in personal.
    const first = await composeLit(at, "notes");
    const made = await askVerb(at, first.vessel, "init-wiki", { slug: "notes" });
    expect(made["status"]).toBe("done");
    const PERSONAL = `lar:///ha.ka.ba/wikis/${String(outputOf(made)["slug"])}/personal`;
    await first.down();
    const again = await composeLit(at, "notes");
    await again.vessel.homeWikiSettled();
    const put = await askVerb(at, again.vessel, "call", { verb: "put", params: { title: "lar://notes/#Draft%20of%20Twin", text: "the newer half", bag: "personal" }, surface: "cli" });
    expect(put["status"], JSON.stringify(put).slice(0, 900)).toBe("done");
    await expect.poll(() => filesUnder(faces).filter((p) => p.includes("Twin")), { timeout: 30_000 }).toHaveLength(1);
    await again.down();
    const personal = dirname(filesUnder(faces).find((p) => p.includes("Twin"))!), draft = join(dirname(personal), "draft"), twin = basename(filesUnder(personal).find((p) => p.includes("Twin"))!);
    expect(basename(personal)).toBe("personal");

    // What an older build left beside it: drafts in a folder of their own, one of them under a name personal holds.
    mkdirSync(draft, { recursive: true });
    writeFileSync(join(draft, "Draft of Pond.tid"), tid("Draft of Pond", "half a pond"));
    writeFileSync(join(draft, "Draft of Reed.tid"), tid("Draft of Reed", "half a reed"));
    writeFileSync(join(draft, twin), tid("Draft of Twin", "the older half"));

    const standing = async (): Promise<Record<string, string>> => {
      const { vessel, down } = await composeLit(at, "notes");
      await vessel.homeWikiSettled();
      for (const [title, text] of [["Draft of Pond", "half a pond"], ["Draft of Reed", "half a reed"], ["Draft of Twin", "the newer half"]] as const) {
        await expect.poll(async () => (await get(vessel, title)).text, { timeout: 30_000, message: title }).toBe(text);
        expect((await get(vessel, title)).raw, `${title} rests in personal`).toContain(PERSONAL);
      }
      await down();
      const files = filesUnder(faces).filter((p) => /Pond|Reed|Twin/.test(p));
      return Object.fromEntries(files.map((p) => [p.slice(dirname(personal).length + 1), readFileSync(p, "utf8").trim().split("\n\n").at(-1)!]));
    };
    const settled = await standing();
    expect(Object.entries(settled).map(([path, text]) => [path.split("/")[0], text]).sort()).toEqual([
      ["draft", "the older half"], ["personal", "half a pond"], ["personal", "half a reed"], ["personal", "the newer half"]]);
    expect(await standing(), "a second start reads the same files and the same words").toEqual(settled);
  });
});
