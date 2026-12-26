/**
 * noi-lands-the-far-record — NOI ON A REAL VESSEL: a papalohe wire in one pool wiki lands its msg in the daemon wiki, and the
 * daemon wiki's answer home lays `crossed`, end to end (lar:///ha.ka.ba/memory/rulings/addressing-reads-as-one #Noi asks).
 *
 * The in-process crossing (`@lararium/tw5` papalohe-crossing) stands both wikis on fakes and carries the verse event by hand. Live,
 * the road runs: the `forge` island's kilo `wire` pass fires `tm-verse-event` -> the island kernel posts `IslandMsg_Event` across
 * the worker boundary -> the vessel's pool hands it to `worker.event` -> `islandEventAsk` / `noiAsk` -> the daemon VM's
 * `placeVerb` -> the island's `VerbDispatcher` runs `tiddler-put` on `default` -> the daemon wiki hears the arrived msg as its own
 * wave and its own `wire` pass answers home -> the same road back lays `crossed` on the origin's msg. This witness boots a real
 * founded, lit vessel with both islands and reads every link's result, never a stand-in.
 *
 *   N1  RED: one change of the wire's source in `forge` lands the msg in `default` (carrying `from-space=forge`, `answered`), the
 *       answer home lands its receipt (`<msg>/crossed`) in `forge`, and forge's own msg reads `crossed` at the head it fired while
 *       keeping every field it laid. Red at 894aa42f2 twice over: the daemon's fence refused the content-origin put
 *       (`content-mounted-only`), and the node vessel never heard the daemon island's own verse events (the answer home).
 *   N2  RED: the road back. A one-shot `msg` written in `default` to a forge place (`to=lar://forge/…`, its `note` carried) lands
 *       its msg in `forge`, forge's answer lays the receipt in `default`, and default's msg reads `crossed`. Red at 0f50f6881: the
 *       daemon island fired (default read `fired`) and its out-path dropped the ask silently, since the carried `note` stood past
 *       `noiAsk`'s shape (noi.asks.from-the-daemon), the live `lares msg` the familiar sent.
 */
import { afterEach, describe, expect, test } from "vitest";
import { EventEmitter } from "node:events";
import { createConnection } from "node:net";
import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withLarRoot } from "../../../../tests/harness/with-lar-root.js";
import { direct } from "../direct-store.js";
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

const STREAM = "lar:///ha.ka.ba/shrine/spirit/noi-witness/papalohe.flows.live";
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/noi-witness";
const CARRIER = "lar:///ha.ka.ba/lararium/wires/noi-witness-moves-its-shrine";
const WIRE = `<<~ papalohe from=\`${STREAM}\` to=\`lar://default/ha.ka.ba/shrine/spirit/noi-witness\` listenable=\`moved\` subscribable=\`fold\`>>`;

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
  const root = mkdtempSync(join(tmpdir(), "noi-far-record-"));
  const genesisDir = join(root, "genesis");
  const storageDir = join(root, "hearth", "vessel");
  cpSync(join(import.meta.dirname, "..", "..", "..", "..", "genesis"), genesisDir, { recursive: true });
  leaving.push(async () => { rmSync(root, { recursive: true, force: true }); });
  await withLarRoot(root, () => direct(runInit)({ storageDir, genesisDir, custody: TEST_CUSTODY, placeFoundingCard: { readBack: async () => {} } }));
  await withLarRoot(root, () => foundSeedCharter({ name: "noi far record founder", readBack: async () => {} }));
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
    vessel = await openNodeVessel({ hostId: "noi-far-record", wikiId, storageDir: at.storageDir, genesisDir: at.genesisDir, wss: new EventEmitter() as never });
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
    floorVerbs: floorVerbsFor(vessel.floorKey === "stands"),
  }));
  try { return await askOverChannel(vessel.storeClaim.socketPath, { verb, args, requestedBy, requestId: `${verb}-noi-${++asks}` }); }
  finally { await front.close(); }
}

/** A verb's output, wherever the outcome line carries it. */
const outputOf = (answer: Record<string, unknown>): Record<string, unknown> =>
  ((answer["results"] as { summary?: { output?: Record<string, unknown> } } | undefined)?.summary?.output
    ?? (answer["output"] as Record<string, unknown> | undefined) ?? {});

/** The record's fields in `recipe`, or null where none stands. */
async function fieldsIn(at: Staged, vessel: NodeVesselResult, recipe: string, title: string): Promise<Record<string, unknown> | null> {
  const got = outputOf(await askVerb(at, vessel, "tiddler-get", { recipe, title }));
  const tiddler = got["tiddler"] as { fields?: Record<string, unknown> } | null | undefined;
  return tiddler?.fields ?? null;
}

async function put(at: Staged, vessel: NodeVesselResult, recipe: string, title: string, args: Record<string, unknown>): Promise<void> {
  const answer = await askVerb(at, vessel, "tiddler-put", { recipe, title, ...args });
  expect(answer["status"], `the put of ${title} into ${recipe} lands: ${JSON.stringify(answer).slice(0, 600)}`).toBe("done");
}

/** Read until `pred` holds, or answer the last read at the deadline. */
async function until<T>(read: () => Promise<T>, pred: (v: T) => boolean, ms: number): Promise<T> {
  const deadline = Date.now() + ms;
  let last = await read();
  while (!pred(last) && Date.now() < deadline) { await new Promise((r) => setTimeout(r, 500)); last = await read(); }
  return last;
}

describe("noi lands the far record: the ask on a real vessel", () => {
  test("N1 RED: a wire in forge lands its msg in default, and default's answer lays crossed home", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    const minted = await askVerb(at, first.vessel, "init-wiki", { slug: "forge" });
    expect(minted["status"], `the face mints forge: ${JSON.stringify(minted).slice(0, 400)}`).toBe("done");
    await first.down();

    const { vessel } = await composeLit(at, "forge");
    await vessel.homeWikiSettled();
    await put(at, vessel, "forge", CARRIER, { text: WIRE });
    await put(at, vessel, "forge", STREAM, { text: "om", fields: { breath: "om" } });
    await put(at, vessel, "forge", STREAM, { text: "om\na line moves the stream" });

    const msgs = async (recipe: string) => {
      const listed = outputOf(await askVerb(at, vessel, "wiki-filter", { recipe, filter: `[prefix[${SHRINE}/msg/]]` }));
      return ((listed["titles"] as string[] | undefined) ?? []).filter((t) => !t.endsWith("/crossed"));
    };
    const forgeMsgs = await until(() => msgs("forge"), (t) => t.length > 0, 60_000);
    expect(forgeMsgs, "the wire pass lands one msg at home").toHaveLength(1);
    const title = forgeMsgs[0]!;
    const fired = await until(() => fieldsIn(at, vessel, "forge", title), (f) => typeof f?.["fired"] === "string", 30_000);
    expect(fired, `the crossing fires: ${JSON.stringify(fired)}`).toMatchObject({ place: "default" });

    // THE SOURCE MOVED TWICE (the `om`, then the append), so forge's msg may fire twice, its second head over the first. The far
    // record can stand at the second while this door still reads forge at the first, and a head held from one early read never
    // comes again. So each round reads both ends, and the crossing settles where they name one head.
    const { home, far } = await until(
      async () => ({ home: await fieldsIn(at, vessel, "forge", title), far: await fieldsIn(at, vessel, "default", title) }),
      (r) => typeof r.home?.["fired"] === "string" && r.home["crossed"] === r.home["fired"] && r.far?.["answered"] === r.home["fired"], 120_000);
    const head = String(home?.["fired"]);
    expect(far, "default holds the arrived msg, answered").toMatchObject({ "from-space": "forge", "caused-by": head, answered: head });
    expect(home, "forge's msg reads crossed at the head it fired, and keeps every field it laid").toMatchObject({ place: "default", fired: head, crossed: head, "caused-by": head });
    expect(await fieldsIn(at, vessel, "forge", `${title}/crossed`), "the receipt crossed home as its own record").toMatchObject({ crossed: head });
  });

  test("N2 RED: a msg written in default to a forge place lands in forge, and forge's answer lays crossed home", async () => {
    const at = await stageFounded();
    const first = await composeLit(at, "lararium");
    const minted = await askVerb(at, first.vessel, "init-wiki", { slug: "forge" });
    expect(minted["status"], `the face mints forge: ${JSON.stringify(minted).slice(0, 400)}`).toBe("done");
    await first.down();

    const { vessel } = await composeLit(at, "forge");
    await vessel.homeWikiSettled();
    const note = "develop reads green from the daemon";
    const sent = await askVerb(at, vessel, "msg", { recipe: "default", stream: "noi-witness", to: `lar://forge/ha.ka.ba/shrine/spirit/noi-witness/develop.reads.green`, note });
    expect(sent["status"], `the msg lands in default: ${JSON.stringify(sent).slice(0, 600)}`).toBe("done");
    const answered = outputOf(sent);
    expect(answered, "the msg names the forge place it crosses to").toMatchObject({ place: "forge" });
    const title = String(answered["delivers"]);
    expect(title).toContain("/msg/");

    const fired = await until(() => fieldsIn(at, vessel, "default", title), (f) => typeof f?.["fired"] === "string", 60_000);
    expect(fired, `the daemon's wire pass fires the crossing: ${JSON.stringify(fired)}`).toMatchObject({ place: "forge", note });
    const head = String(fired!["fired"]);

    const far = await until(() => fieldsIn(at, vessel, "forge", title), (f) => f !== null && f["answered"] === head, 60_000);
    expect(far, "forge holds the arrived msg, its note carried, answered").toMatchObject({ "from-space": "default", "caused-by": head, note, answered: head });
    const home = await until(() => fieldsIn(at, vessel, "default", title), (f) => f?.["crossed"] === head, 60_000);
    expect(home, "default's msg reads crossed at the head it fired, and keeps every field it laid").toMatchObject({ place: "forge", fired: head, crossed: head, note });
    expect(await fieldsIn(at, vessel, "default", `${title}/crossed`), "the receipt crossed home as its own record").toMatchObject({ crossed: head });
  });
});
