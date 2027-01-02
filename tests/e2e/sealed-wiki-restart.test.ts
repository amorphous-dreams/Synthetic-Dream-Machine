/**
 * e2e/sealed-wiki-restart — a write to a face's wiki bag survives a stand-down at once and a restart, and rests SEALED in
 * one document alone (lar:///ha.ka.ba/lararium/mesh/sealed-store).
 *
 * THE STAND: A founds its hearth and a Nexus key; B, a vessel of the same face, lands A's
 * fleet-join answer and dials A's Nexus, so B's worn face stands lit while that chain stands, and the dial's own session
 * stands seated in B's book (V6).
 *
 *   R2 — B puts a marker into its face's working bag through the meme door (`lar://lararium/…` lands `layer: working`), and B
 *        stands down at once
 *   R3 — at rest, no file of B's root outside the disk projection (`bags/`, `wikis/`, the operator's cleartext) holds the
 *        marker's bytes (POSITIVE: the same scan finds a planted file), and exactly ONE document of the store's holds it,
 *        read through a copy of the store with the face's hive lit
 *   R4 — B restarts over the same root and unlocks (R4b holds that its dial crosses A's gate again): the restart's hydration rests the marker in no
 *        second document, and the marker reads back whole
 *   R5 — after the read-back the marker still rests in that one document, and it is never the daemon's: the verb outcome
 *        that carries the read's answer to the CLI waits in memory
 *
 * The suite runs only in a STAGED target: it founds two vessels and never touches a live hearth.
 */
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { documentIdAt } from "../../packages/lararium-mesh/src/automerge-repo.js";
import { restedAddresses } from "../../tools/opened-store.mjs";
import { bootDocUrl, openStaged, openStagedJoinee, readStagedAtRest, vesselStorageDir, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";
import { mintStagedNexusKey } from "../harness/vessel-key.js";

const staged = process.env["LAR_TARGET"] !== "live";
const SEALED_MARK = `sealed-heron-${process.pid}-${Date.now()}`;
const SEALED_URI = `lar:///ha.ka.ba/lares/scratch/sealed-restart-${process.pid}`;

let pair: StagedJoinee | null = null;
let B2: LarInstance | null = null;
const scratch = mkdtempSync(join(tmpdir(), "sealed-wiki-restart-"));

function memeFile(uri: string, text: string): string {
  const path = join(scratch, `${uri.split("/").at(-1)}.mem`);
  writeFileSync(path, `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n${text}\n`);
  return path;
}
/** Every file under `dir` whose raw bytes hold `needle`, its path relative to `dir`. */
function filesHolding(dir: string, needle: string): string[] {
  const want = Buffer.from(needle);
  const out: string[] = [];
  const walk = (d: string): void => {
    for (const name of readdirSync(d)) {
      const path = join(d, name);
      const st = statSync(path, { throwIfNoEntry: false });
      if (st?.isDirectory()) walk(path);
      else if (st?.isFile() && readFileSync(path).includes(want)) out.push(path.slice(dir.length + 1));
    }
  };
  walk(dir);
  return out.sort();
}
/** The operator's own cleartext: the bare disk projection, whose classes stand at the house root. */
const projected = (rel: string): boolean => /^(bags|wikis|faces|realms)\//.test(rel);
/** One reading over a copy of the store: the documents that hold the marker, and those that opened for neither hive, each with its reason. */
async function oneReading(vessel: Pick<LarInstance, "mode" | "root">): Promise<{ held: string[]; shut: Map<string, unknown> }> {
  const addresses = restedAddresses(join(vessel.root, "hearth", "vessel")) as string[];
  expect(addresses.length, "a search over nothing proves nothing: the store rests documents").toBeGreaterThan(0);
  return readStagedAtRest(vessel, async (repo) => {
    const held: string[] = [], shut = new Map<string, unknown>();
    for (const address of addresses) {
      const id = documentIdAt(address);
      let timer: NodeJS.Timeout | undefined;
      try {
        const doc = await Promise.race([
          repo.find(`automerge:${id}` as never).then((h) => h.doc()),
          new Promise<never>((_, refuse) => { timer = setTimeout(() => refuse(new Error("no answer")), 15_000); }),
        ]);
        if (JSON.stringify(doc ?? {}).includes(SEALED_MARK)) held.push(id);
      } catch (error) { shut.set(id, error); } finally { clearTimeout(timer); }
    }
    return { held, shut };
  }, 0);
}
/**
 * Every document of B's store that holds the marker, read with the face's hive lit; every rested document must open. A
 * standing vessel writes while the copy runs, so a copy may catch a document between its pieces and the note that names
 * their lock. Such a document opens in the next copy; one that stays shut in two copies running fails by name.
 */
async function documentsHolding(vessel: Pick<LarInstance, "mode" | "root">): Promise<string[]> {
  for (let before = new Map<string, unknown>();;) {
    const { held, shut } = await oneReading(vessel);
    const still = [...shut].filter(([id]) => before.has(id)).map(([id, error]) => `${id}: ${String(error)}`);
    expect(still, "a rested document opens for neither hive, in two copies running").toEqual([]);
    if (shut.size === 0) return held;
    console.log(`[sealed-wiki-restart] a copy caught ${[...shut.keys()].join(", ")} under way; reading again`);
    before = shut;
  }
}
/** The one document that holds the marker, its raw bytes resting clear nowhere outside the projection. */
async function restsSealedInOneDocument(vessel: Pick<LarInstance, "mode" | "root">): Promise<string> {
  expect(filesHolding(vessel.root, SEALED_MARK).filter((rel) => !projected(rel)), "no byte of the marker rests clear outside the projection").toEqual([]);
  const held = await documentsHolding(vessel);
  expect(held, "one document alone holds the marker").toHaveLength(1);
  return held[0]!;
}
let markerDoc = "";
const rootB = (): Pick<LarInstance, "mode" | "root"> => ({ mode: "staged", root: pair!.rootB });

beforeAll(async () => {
  if (!staged) return;
  pair = await openStagedJoinee({ tag: "sealed-restart", riteA: async (_cli, rootA) => { await mintStagedNexusKey(rootA); } });
  if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
});

afterAll(async () => { await B2?.stopDaemonOnly(); await pair?.stop(); });

describe.runIf(staged)("a face's wiki write survives a stand-down at once and a restart", () => {
  test("R2-R3 — the working bag's marker rests sealed in one document after a stand-down at once", async () => {
    const B = pair!.B!;
    const put = await B.cli(["put", `title=${wikiTitle("lararium", SEALED_URI)}`, `file=${memeFile(SEALED_URI, SEALED_MARK)}`, "json=true"]);
    expect(put.code, put.stderr + put.stdout).toBe(0);
    expect(put.stdout, "the put lands in the face's working layer").toContain(`"layer":"working"`);
    // THE STAND-DOWN AT ONCE: no wait past the put's own answer.
    await B.stopDaemonOnly();
    // barrier: the stand-down's own exit (stopDaemonOnly resolves once the daemon process left).
    const planted = join(vesselStorageDir(B), "known-positive-probe");
    writeFileSync(planted, SEALED_MARK);
    expect(filesHolding(pair!.rootB, SEALED_MARK), "POSITIVE: the scan reads a clear marker under the root").toContain("hearth/vessel/known-positive-probe");
    rmSync(planted);
    markerDoc = await restsSealedInOneDocument(rootB());
  });

  test("R4 — B restarts and unlocks: the restart's hydration rests the marker in no second document, and it reads back whole", async () => {
    B2 = await openStaged({ tag: "sealed-restart-B2", root: pair!.rootB, port: pair!.portB, found: async () => {} });
    // THE HYDRATION COPIES NOTHING: no second document rests the marker before any read.
    expect(await restsSealedInOneDocument(rootB())).toBe(markerDoc);
    let text = "";
    const deadline = performance.now() + 120_000;
    while (performance.now() < deadline) {
      const got = await B2.cli(["get", `title=${wikiTitle("lararium", SEALED_URI)}`, "mu=!0", "json=true"]);
      text = got.stdout + got.stderr;
      if (got.code === 0 && text.includes(SEALED_MARK)) break;
      await new Promise((r) => setTimeout(r, 2_000));
    }
    expect(text, B2.bootLog().slice(-3000)).toContain(SEALED_MARK);
  });

  // RED while no dialing vessel says it crossed: the line this waits on left src with the single link (be203ccfa6).
  // Its own vector, so the at-rest claims beside it still read.
  test("R4b — B's restarted dial crosses A's gate again", async () => {
    await crossingOpens(B2!);
  });

  test("R5 — after the read-back, the marker rests in that one document alone, never the daemon's", async () => {
    const daemonUrl = bootDocUrl(B2!, "daemon");
    expect(daemonUrl, "the boot names its daemon document").not.toBeNull();
    await B2!.stopDaemonOnly();
    // barrier: the stand-down's own exit (stopDaemonOnly resolves once the daemon process left).
    expect(await restsSealedInOneDocument(rootB())).toBe(markerDoc);
    expect(markerDoc, "the daemon document rests no outcome body").not.toBe(daemonUrl!.replace(/^automerge:/, ""));
  });
});
