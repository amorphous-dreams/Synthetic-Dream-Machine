/**
 * device-admit must carry the persona-KEL chain onto the CLIMBED island itself — the door never boots.
 *
 * ── THE GAP `carryPersonaKelUpTheGradient` LEFT, MEASURED AT THE DOOR THAT ACTUALLY THROWS ─────────
 * `device-admit-reads-the-resolved-island.test.ts` pins that `admitBoardIsland` resolves the RIGHT
 * KEY once a founder climbs — `91ce09afb`'s cure. But resolving the right key only helps if that
 * island's BOARD carries the chain, and the ONLY place anything carries it sits at `open-node-vessel.ts`'s
 * boot, which the fleet-join answer's edge mint never runs: `device-admit.ts`'s own docblock says it opens the
 * store directly and exits (Node adapter, no daemon boot). So the ordinary walk —
 *
 *     lares found → lares persona new 0 → lares nexus rite quorum → lares fleet join answer
 *
 * — with NO daemon ever booted in between (nothing here starts one; `nexus rite quorum` and
 * `device-admit` both run as store-direct doors, exactly like the fleet harness's `found:` callback in
 * `tests/harness/instance.ts:478-495`) reaches the charter board with nothing ever carried onto it,
 * and `device-admit` throws "persona-KEL chain … absent from the local board — run
 * `lares found force=true`" over a founding that never tore.
 *
 * DIAGNOSIS: this names a PRODUCT gap, not a harness artifact. `device-admit` runs store-direct in
 * every environment — the harness's shortcut carries no shortcut here; it matches this door's real shape.
 *
 * ── THE CURE, HONORING THE RULING ────────────────────────────────────────────────────────────────
 * `project_nexus_gradient_stand_then_connect.md` forbids a rite-time hook ("the path nobody
 * enumerates is the one that bricks a vessel") and wants the climb DERIVED from state. The boot
 * already derives it by calling `carryPersonaKelUpTheGradient` right before its own board read. This
 * cure composes the IDENTICAL call at device-admit's board read — the one seam this door already
 * names (`admitBoardIsland` / `nexus-standing.ts`) — so the carry runs "on read," not "on rite." A
 * second call site of the SAME function forms no second cure; `nodeNexusIslandsBelow` (added beside
 * `nodeNexusIsland`) keeps it a re-derivation of the one stated ranking, never a restated copy.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/device-admit
 */
import { homeOnRepo } from "../../lararium-keyhive/tests/face-home-fixture.js";
import { mkdtempSync, rmSync } from "node:fs";
import { createPrivateKey, createPublicKey } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, test, expect, beforeEach, afterEach } from "vitest";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { runFoundingCeremony } from "@lararium/keyhive";
import { hex } from "@lararium/mesh/crypto";
import { materializeSharedLarDoc, personaKelBoardDocUrl } from "@lararium/mesh/deterministic-doc";
import { personaKelChainForPrefix } from "@lararium/mesh/persona-kel-board";
import { nexusIdentity, nexusScopeOrThrow } from "@lararium/mesh/nexus-identity";
import * as ed25519 from "@noble/ed25519";

import { carryPersonaKelUpTheGradient } from "../src/persona-kel-ring.js";
import { writeNexusDoc } from "../src/nexus-doc.js";
import { heldCharter } from "../../lararium-mesh/tests/charter-fixture.js";
import { admitBoardIsland } from "../src/commands/device-admit.js";
import { nodeNexusIslandsBelow } from "../src/nexus-standing.js";
import { larSealHome } from "../src/vessel-paths.js";
import { testVesselTagDoor } from "../../lararium-mesh/tests/vessel-tag-fixture.js";
import { memorySecretHome } from "../../lararium-mesh/tests/secret-home-fixture.js";
import { testFaceCard } from "./support/test-face-card.js";

/** The next key the test face's inception commits, off a card no test signs with. */
const RECOVERY_KEY = (await testFaceCard(200)).recovery.verifyingKey;

const pubOf = async (s: Uint8Array): Promise<string> => hex(await ed25519.getPublicKeyAsync(s));
const seed  = (n: number): Uint8Array => new Uint8Array(32).fill(n);

const saved: Record<string, string | undefined> = {};
function setEnv(k: string, v: string | undefined): void {
  if (!(k in saved)) saved[k] = process.env[k];
  if (v === undefined) delete process.env[k]; else process.env[k] = v;
}

/** Stand a vessel the way a founding does: the board resolved AT THAT moment, which holds no charter. */
async function foundAtOwnIsland(vesselSeed: Uint8Array) {
  const repo     = openRepo({ backend: new MemoryBackend() });
  const ownKey   = await pubOf(vesselSeed);
  const founding = nexusIdentity({ ownVesselKey: ownKey });
  expect(founding.kind, "a fresh founding stands a PRIVATE NEXUS OF ONE").toBe("own");
  const cer = await runFoundingCeremony({ lightHome: homeOnRepo(repo), vesselTag: testVesselTagDoor(1), ...await memorySecretHome(repo), repo, placeVerifyingKey: ownKey, vesselDisplayName: "A",
    binding: { mode: "self-stood", signerSeed: vesselSeed, recoveryVerifyingKey: RECOVERY_KEY, circleSeed: new Uint8Array(32).fill(0xc1) }, hearthTrueName: "",
    nexusPubkey: nexusScopeOrThrow(founding),
  });
  return { repo, ownKey, cer };
}

/** `nexus rite quorum`'s own effect on disk — a charter seated at the seal home, with a real
 *  verified genesis lineage (the retired bare-`sealEpochCid` legacy path carries none). Returns
 *  the minted epoch's cid — distinct `salt` values distinguish tests, not any crypto meaning. */
function climb(salt: number): string {
  // A charter seats only a key the Ed25519 door reads lawful, so the stand-in derives a REAL key from the salt.
  const pkcs8 = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.alloc(32, salt)]);
  const key = Buffer.from(createPublicKey(createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" })).export({ format: "jwk" }).x!, "base64url").toString("hex");
  const charter = heldCharter({ keys: [key], threshold: 1 });
  writeNexusDoc(larSealHome(), charter.doc({ labels: ["steward"] }));
  return charter.aid;
}

describe("device-admit carries persona-KEL in-session, with no daemon boot between the climb and the admit", () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "lares-admit-carry-session-"));
    setEnv("LAR_ROOT", root);
  });

  afterEach(() => {
    for (const [k, v] of Object.entries(saved)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
    for (const k of Object.keys(saved)) delete saved[k];
    rmSync(root, { recursive: true, force: true });
  });

  // ── RED ─────────────────────────────────────────────────────────────────────────────────────────
  test("RED — the charter board reads NO chain when nothing ever carried it (the fault, isolated)", async () => {
    const { repo, ownKey, cer } = await foundAtOwnIsland(seed(21));
    const charter = climb(0x9a);

    const boardIsland = admitBoardIsland(ownKey);
    expect(boardIsland, "the climb did not move the door's resolution — the rig is vacuous").toBe(charter);

    // THE FAULT, reproduced exactly as `device-admit.ts` hits it: nothing has EVER carried the chain
    // onto this island (no daemon boot ran between the climb and this read).
    const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(boardIsland), "board:persona-kel");
    const chain = personaKelChainForPrefix(board.doc(), cer.personaKelPrefix);
    expect(chain, "the charter board must be empty here — this IS the halt device-admit throws on").toBeNull();

    // And nothing actually loses the chain — it stands on the island below, exactly as the ruling notes
    // ("a carry copies … the board below keeps its chain").
    const ownBoard = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(ownKey), "board:persona-kel");
    expect(personaKelChainForPrefix(ownBoard.doc(), cer.personaKelPrefix), "the founding board still holds it").not.toBeNull();
  });

  // ── THE CURE, exercised directly at the seam device-admit composes ───────────────────────────────
  test("GREEN — carrying on read (nodeNexusIslandsBelow + carryPersonaKelUpTheGradient) reaches the chain, no boot required", async () => {
    const { repo, ownKey, cer } = await foundAtOwnIsland(seed(22));
    const charter = climb(0x9b);

    const boardIsland = admitBoardIsland(ownKey);
    expect(boardIsland).toBe(charter);

    // THE CURE: the exact call `device-admit.ts` now makes before it reads the board.
    const carried = await carryPersonaKelUpTheGradient({
      repo, nexusPubkey: boardIsland, prefix: cer.personaKelPrefix,
      priorIslands: nodeNexusIslandsBelow({ ownVesselKey: ownKey }),
    });
    expect(carried.carried, "the carry must move the inception onto the charter board").toBeGreaterThan(0);

    const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(boardIsland), "board:persona-kel");
    const chain = personaKelChainForPrefix(board.doc(), cer.personaKelPrefix);
    expect(chain, "device-admit can now read the chain with no daemon ever having booted").not.toBeNull();
    expect(chain![0]!.prefix).toBe(cer.personaKelPrefix);
  });

  // ── CONTROL — an un-climbed vessel's admit stays byte-for-byte unchanged ─────────────────────────
  test("CONTROL — an un-climbed vessel needs no carry: priorIslands holds nothing and the board already carries it", async () => {
    const { repo, ownKey, cer } = await foundAtOwnIsland(seed(23));
    const boardIsland = admitBoardIsland(ownKey);
    expect(boardIsland).toBe(ownKey);

    const priorIslands = nodeNexusIslandsBelow({ ownVesselKey: ownKey });
    expect(priorIslands, "standing at the bottom of the gradient carries no sources").toEqual([]);

    const carried = await carryPersonaKelUpTheGradient({
      repo, nexusPubkey: boardIsland, prefix: cer.personaKelPrefix, priorIslands,
    });
    expect(carried).toEqual({ carried: 0, from: null });

    const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(boardIsland), "board:persona-kel");
    expect(personaKelChainForPrefix(board.doc(), cer.personaKelPrefix)).not.toBeNull();
  });

  // ── CONTROL — a genuinely-absent chain still refuses, carry or no carry ──────────────────────────
  test("CONTROL — a chain nobody ever seated stays absent after the carry runs — the refusal survives", async () => {
    const { repo, ownKey } = await foundAtOwnIsland(seed(24));
    const boardIsland = admitBoardIsland(ownKey);
    const absentPrefix = "persona-nobodyeverseatedthisidentifier";

    const carried = await carryPersonaKelUpTheGradient({
      repo, nexusPubkey: boardIsland, prefix: absentPrefix,
      priorIslands: nodeNexusIslandsBelow({ ownVesselKey: ownKey }),
    });
    expect(carried, "no lower board carries an identifier nobody ever seated").toEqual({ carried: 0, from: null });

    const board = await materializeSharedLarDoc(repo, personaKelBoardDocUrl(boardIsland), "board:persona-kel");
    expect(personaKelChainForPrefix(board.doc(), absentPrefix), "a genuinely torn/absent chain must still refuse").toBeNull();
  });

  // ── THE WELD · device-admit.ts must COMPOSE the carry at its own board read, not merely resolve the key ──
  test("WELD — device-admit.ts carries on read (nodeNexusIslandsBelow + carryPersonaKelUpTheGradient) before reading the chain", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../src/commands/device-admit.ts", import.meta.url), "utf8");
    const standingSrc = readFileSync(new URL("../src/nexus-standing.ts", import.meta.url), "utf8");
    expect(standingSrc, "the shared islands-below re-derivation stands beside nodeNexusIsland")
      .toMatch(/export function nodeNexusIslandsBelow\(/);
    expect(src, "device-admit composes the shared islands-below re-derivation").toMatch(/nodeNexusIslandsBelow\(/);
    expect(src, "device-admit composes the SAME carry the boot runs").toMatch(/carryPersonaKelUpTheGradient\(/);

    const code = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const carryAt = code.indexOf("carryPersonaKelUpTheGradient(");
    const readAt  = code.indexOf("personaKelChainForPrefix(");
    expect(carryAt, "the carry call must exist in code, not only in a comment").toBeGreaterThan(-1);
    expect(readAt, "the chain read must exist in code").toBeGreaterThan(-1);
    expect(carryAt, "the carry must run BEFORE the chain read it feeds").toBeLessThan(readAt);
  });
});
