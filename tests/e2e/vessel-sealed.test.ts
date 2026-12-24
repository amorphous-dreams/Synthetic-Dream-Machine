/**
 * e2e/vessel-sealed — a vessel whose private records rest sealed under its VESSEL KEY stands end to end, every step
 * through the built CLI and the custody door.
 *
 * A founding seals the face's anchors under the face's custody key, and its veil archive at its island's rest under
 * the key the face's atom seed derives, from their first write. Every boot then rests at the FLOOR (faceless, carrying, every sovereign act waiting) until the key
 * opens on the custody door, and a lock or a restart returns it there. This witness walks that whole life on a
 * staged vessel it owns:
 *
 *   ① stand, locked                    the custody door reads no key held; the records at rest carry the vessel key's
 *                                      seal; a recipe read answers nothing; the herm wiki stands awake
 *   ② unlock                           the door opens the key and the vessel composes again as a hearth; a carrier
 *                                      put through the recipe reads back        (the CONTROL for every floor below)
 *   ③ lock                             the vessel drops the key and stands at the floor; the sealed records keep their
 *                                      bytes; the recipe read answers nothing again
 *   ④ stop · stand                     a restart rests at the floor with every sealed record byte-identical: a floor
 *                                      stand writes no identity
 *   ⑤ unlock                           the same hearth answers: the carrier put in ② reads back by its hash, and
 *                                      the device share never moved
 *   ⑥ one reading of each file         `vault status` reads every hot and cold record sealed, each floor record beside the
 *                                      law it rests bare under, and no private file outside the carrier table
 *   ⑦ a word outside the seven         the vault door answers it as no door, and no byte of the share moves
 *
 * The custody door reads its credential from a terminal alone; this witness opens the staged root through the
 * harness door (`tools/unlock-test-custody.mjs`), which acts only on a root that carries the scratch marker.
 */

import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, cliFor, foundStagedHearth, unlockStaged, type LarInstance, type CliResult } from "../harness/instance.js";
import { unlockTestCustody } from "../harness/test-door.js";
import { readFckCarrier } from "../../packages/lararium-mesh/src/fck-envelope.js";
import { VEIL_REST_MAGIC } from "../../packages/lararium-mesh/src/veil-rest.js";
import { ATTEMPT_BUDGET } from "../../packages/lararium-mesh/src/attempt-budget.js";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";

const REPO_ROOT = new URL("../..", import.meta.url).pathname;
const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");

const PATH = "t.witness.seal/carrier";
const URI  = `lar:///${PATH}`;

const meme = (): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${PATH}"\n\`\`\`\n\n` +
  `<<~ ahu slot=\`#/a\`>>\n\n! a\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

function missing(): string[] {
  const out: string[] = [];
  if (!existsSync(CLI_BIN))   out.push(`built CLI at ${CLI_BIN} (pnpm --filter @lares/cli build)`);
  if (!existsSync(NODE_MAIN)) out.push(`built node vessel at ${NODE_MAIN} (pnpm --filter @lararium/node build)`);
  if (process.env["LAR_TARGET"] === "live") out.push("a STAGED target — this witness locks, stops and re-stands a vessel, never a live hearth");
  return out;
}

const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;
const dataOf = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
const gaps = missing();
if (gaps.length > 0) console.error(`vessel-sealed: SKIPPED — missing ${gaps.join("; ")}`);

let lar: LarInstance | null = null;
/** The CLI under this vessel's pair, plus whatever environment a step adds. */
let cli: (env: Record<string, string>, args: readonly string[]) => Promise<CliResult>;
let carrierHash = "";
const PLAIN: Record<string, string> = {};

const identity = (file: string): string => join(lar!.root, "hearth/identity", file);
/** A face's record rests in that face's own directory: the file, found in whichever face holds it. */
const faceDirs = (): string[] => { try { return readdirSync(identity("faces")); } catch { return []; } };
const faceRecordFile = (file: string): string => {
  const at = faceDirs().map((d) => identity(`faces/${d}/${file}`)).find((p) => { try { readFileSync(p); return true; } catch { return false; } });
  if (!at) throw new Error(`no face holds ${file}`);
  return at;
};
/**
 * The face's veil archive rests in its island's custody (island-protocol#/the-veil-rest, 553f7476ed): an `own` note
 * `veil.<digest>` beneath the island's rest grant (the vessel's storage root, `hearth/vessel/sealed/own/`), sealed under the
 * key the face's atom seed derives; its public card `veil-card.<digest>` rests beside it clear, and this witness watches
 * the archive alone.
 */
const veilShelf = (): string => join(lar!.root, "hearth/vessel/sealed/own");
const veilArchiveRecords = (): string[] => { try { return readdirSync(veilShelf()).filter((f) => /^veil\.[0-9a-f]{32}$/.test(f)); } catch { return []; } };
/** The face's own roster line: its name carries the login hint when the host has one. */
const rosterRecord = (): string => {
  const name = faceDirs().flatMap((d) => readdirSync(identity(`faces/${d}`))).find((f) => /^\.persona-roster-h0\.json$/.test(f));
  if (!name) throw new Error("CONTROL: the founded face holds no roster line at rest");
  return name;
};
const recordsAtRest = (): Record<string, Buffer> => {
  const veil = veilArchiveRecords();
  if (veil.length === 0) throw new Error("CONTROL: the founded face holds no veil archive at rest");
  return Object.fromEntries([
    ["anchors-h0.json", readFileSync(faceRecordFile("anchors-h0.json"))] as const,
    [rosterRecord(), readFileSync(faceRecordFile(rosterRecord()))] as const,
    ...veil.map((f) => [f, readFileSync(join(veilShelf(), f))] as const),
  ]);
};
/** Every watched private record rests sealed: the anchors and the roster under the face custody key, the veil under its
 *  atom-derived seal (its magic leads; `openVeilArchive` alone opens the rest). */
const sealOf = (file: string, bytes: Buffer): string =>
  /^veil\./.test(file) ? (VEIL_REST_MAGIC.every((b, i) => bytes[i] === b) ? "sealed" : "bare") : readFckCarrier(bytes);
const SHARE = (): string => faceRecordFile("recovery-device-share-h0.bin");

/** The custody door's own reading of what stands. Looks are COUNTED while no daemon answers; no clock decides. */
async function custodyReading(): Promise<Record<string, unknown>> {
  for (let look = 0; look < 240; look++) {
    const r = unlockTestCustody(lar!.root, "status");
    if (r.code === 0 && r.answer) return r.answer;
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error("the custody door never answered a status frame");
}

/** A recipe read of the witness carrier, as the vessel answers it right now: `meme=true` seats the carrier lens (meme.canonicalHash), `mu=!0` the machine answer. */
const readCarrier = (): Promise<CliResult> => cli(PLAIN, ["get", `title=${wikiTitle("lararium", URI)}`, "meme=true", "mu=!0", "json=true"]);

/**
 * This suite's rite: the Stable founding act, whose root split (every founding splits each face's root, operator ruling 2026-12-11)
 * rests a device share beside the sealed records, so the passphrase lifecycle has a carrier of its own to seal.
 */
async function foundWithRootSplit(found: (args: readonly string[]) => Promise<CliResult>, root: string): Promise<void> {
  await foundStagedHearth(found, root, "staged");
}

describe.skipIf(gaps.length > 0)("★ a vessel sealed under its vessel key stands end to end ★", () => {
  let afterUnlock: Record<string, Buffer> = {};
  let shareAtFounding: Buffer = Buffer.alloc(0);

  beforeAll(async () => {
    lar = await openStaged({ tag: "sealed", found: foundWithRootSplit, locked: true });
    const base = { LAR_ROOT: lar.root, LAR_PORT: String(lar.port) };
    cli = (env, args) => cliFor({ ...base, ...env })(args);
    shareAtFounding = readFileSync(SHARE());
  }, 240_000);

  afterAll(async () => {
    if (!lar) return;
    // Whatever stood last was spawned DETACHED by `vessel stand`; the port is the handle to it.
    await cli(PLAIN, ["vessel", "stop", "skip-build=true"]);
    await lar.stop();
  });

  test("① the vessel stands at the FLOOR: no key held, every founded record sealed under the vessel key", async () => {
    const reading = await custodyReading();
    expect(reading["unlocked"]).toBe(false);
    expect(reading["slot"]).toBeNull();
    for (const [file, bytes] of Object.entries(recordsAtRest())) {
      expect(sealOf(file, bytes), `${file} carries its key's seal`).toBe("sealed");
    }
    // No sovereign act answers on the floor: the recipe seat reads nothing.
    const r = await readCarrier();
    expect(r.json?.["ok"], said(r)).not.toBe(true);
    // The boot says so once, with the one verb that opens it (the line lands just after the vessel reaches live).
    for (let look = 0; look < 80 && !lar!.bootLog().includes("this vessel stands holding no vessel key"); look++) {
      await new Promise((res) => setTimeout(res, 250));
    }
    expect(lar!.bootLog()).toContain("this vessel stands holding no vessel key");
    // THE HERM WAKES WITHOUT A KEY (lar:///ha.ka.ba/memory/rulings/the-herm-wakes-without-a-key), in its own island.
    const woke = /\[kernel\] herm phase behavior held \d+ms -> ea/;
    for (let look = 0; look < 240 && !woke.test(lar!.bootLog()); look++) await new Promise((res) => setTimeout(res, 250));
    expect(lar!.bootLog()).toMatch(woke);
    expect(lar!.bootLog()).not.toContain("[engine] herm: boots in the daemon");
  }, 120_000);

  test("② unlock: the key opens, the vessel stands as a hearth, and a carrier put reads back", async () => {
    const opened = unlockTestCustody(lar!.root);
    expect(opened.code, JSON.stringify(opened.answer) + opened.stderr).toBe(0);
    expect(opened.answer).toMatchObject({ reading: "opens", standing: "hearth", held: true });
    expect((await custodyReading())["unlocked"]).toBe(true);

    const f = join(lar!.root, "seal-carrier.mem");
    writeFileSync(f, meme());
    const put = await cli(PLAIN, ["put", `title=${wikiTitle("lararium", URI)}`, `file=${f}`, "json=true"]);
    expect(put.json?.["ok"], said(put)).toBe(true);
    carrierHash = String(dataOf(put)["canonicalHash"]);
    const got = await readCarrier();
    expect(got.json?.["ok"], said(got)).toBe(true);
    expect(String((dataOf(got)["meme"] as Record<string, unknown> | undefined)?.["canonicalHash"]), said(got)).toBe(carrierHash);

    // The hearth's own archive export lands through the sealed writer: still the vessel key's seal, never bare.
    for (const [file, bytes] of Object.entries(recordsAtRest())) expect(sealOf(file, bytes), file).toBe("sealed");
    expect(readFileSync(SHARE()).equals(shareAtFounding), "an unlock re-minted the device share").toBe(true);
  }, 300_000);

  test("③ lock: the vessel drops the key and stands at the floor; the sealed records keep their bytes", async () => {
    // The records as the hearth holds them, read after its own verbs answered and before the lock.
    afterUnlock = recordsAtRest();
    const locked = await cli(PLAIN, ["vault", "lock", "json=true"]);
    expect(locked.json?.["ok"], said(locked)).toBe(true);
    expect(dataOf(locked)).toMatchObject({ locked: true, was: "unlocked", standing: "herm" });
    expect((await custodyReading())["unlocked"]).toBe(false);
    for (const [file, bytes] of Object.entries(recordsAtRest())) {
      expect(bytes.equals(afterUnlock[file]!), `the lock moved ${file}`).toBe(true);
    }
    const r = await readCarrier();
    expect(r.json?.["ok"], said(r)).not.toBe(true);
  }, 300_000);

  test("④ stop, then stand: a restart rests at the floor and writes no identity", async () => {
    await lar!.stopDaemonOnly();
    const stop = await cli(PLAIN, ["vessel", "stop", "skip-build=true", "json=true"]);
    expect(stop.code, said(stop)).toBe(0);
    const stand = await cli(PLAIN, ["vessel", "stand", "skip-build=true", "json=true"]);
    console.error(`vessel-sealed MEASURE ④ stand → exit ${stand.code} node=${JSON.stringify(dataOf(stand)["node"])}`);
    const reading = await custodyReading();
    expect(reading["unlocked"]).toBe(false);
    // A fresh boot grants the whole budget its owner names (attempt-budget), never a literal the budget can outgrow.
    expect(reading["attemptsLeft"]).toBe(ATTEMPT_BUDGET);
    // THE FLOOR WRITES NO IDENTITY. A floor stand holds no archive; an export from it landing over the sealed
    // records would replace the vessel's identity with an empty one. Every record stands exactly as the hearth left it.
    for (const [file, bytes] of Object.entries(recordsAtRest())) {
      expect(bytes.equals(afterUnlock[file]!), `the floor stand moved ${file}`).toBe(true);
    }
    const r = await readCarrier();
    expect(r.json?.["ok"], said(r)).not.toBe(true);
  }, 300_000);

  test("⑤ unlock again: the same hearth answers, and the carrier put before the restart reads back", async () => {
    unlockStaged(lar!.root);
    const reading = await custodyReading();
    expect(reading).toMatchObject({ unlocked: true, standing: "hearth" });
    const got = await readCarrier();
    expect(got.json?.["ok"], said(got)).toBe(true);
    expect(String((dataOf(got)["meme"] as Record<string, unknown> | undefined)?.["canonicalHash"]), said(got)).toBe(carrierHash);
    for (const [file, bytes] of Object.entries(recordsAtRest())) expect(sealOf(file, bytes), file).toBe("sealed");
    expect(readFileSync(SHARE()).equals(shareAtFounding), "a stand re-minted the device share").toBe(true);
  }, 300_000);

  test("⑥ `vault status` gives one reading of each file: no record at fault, nothing outside the carrier table", async () => {
    const status = await cli(PLAIN, ["vault", "status", "json=true"]);
    expect(status.json?.["ok"], said(status)).toBe(true);
    const custody = dataOf(status)["custody"] as {
      entries: { record: string; home: string; file: string; custody: string; reading: string; bare: string | null; fault: boolean }[];
      outside: { file: string; why: string }[];
    };
    expect(custody.outside, "a private file no record of the carrier table names").toEqual([]);
    expect(custody.entries.filter((r) => r.fault).map((r) => r.file)).toEqual([]);
    expect(new Set(custody.entries.map((r) => `${r.home}/${r.file}`)).size).toBe(custody.entries.length);
    for (const r of custody.entries) {
      if (r.custody === "hot" || r.custody === "cold" || r.custody === "face-hot" || r.custody === "face-cold" || r.custody === "ward-cold") expect(r.reading, r.file).toBe("sealed");
      else expect(typeof r.bare === "string" && r.bare.length > 0, `${r.file} names the law it rests bare under`).toBe(true);
    }
    // CONTROL: the reading holds records of both kinds, so neither loop above ran over nothing.
    expect(custody.entries.some((r) => r.record === "device-share" && r.reading === "sealed")).toBe(true);
    expect(custody.entries.some((r) => r.record === "s-slots" && r.reading === "bare")).toBe(true);
    // The face root rests warded, under the ward's own frame, beside the ward tree (seat-harness#/the-ward).
    expect(custody.entries.some((r) => r.record === "persona-root" && r.custody === "ward-cold" && r.reading === "sealed")).toBe(true);
    expect(custody.entries.some((r) => r.record === "ward-slots" && r.reading === "bare")).toBe(true);
    expect(readFckCarrier(readFileSync(SHARE()))).toBe("sealed");
  }, 120_000);

  test("⑦ a word outside the vault door's seven verbs answers as no door, and the share keeps its bytes", async () => {
    const share = readFileSync(SHARE());
    for (const word of ["seal", "rotate", "repair", "passphrase", "export"]) {
      const r = await cli(PLAIN, ["vault", word, "json=true"]);
      expect(r.code, word).not.toBe(0);
      expect(said(r), word).toContain(`unknown sub-verb "${word}"`);
    }
    expect(readFileSync(SHARE()).equals(share)).toBe(true);
    expect(existsSync(join(lar!.root, "backup"))).toBe(false);
  });
});
