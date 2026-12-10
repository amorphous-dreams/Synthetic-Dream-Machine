/**
 * pulama-rekey — the pūlama's hand door moves ONE slot to a new passphrase, and no other (operator ruling 2026-12-09: one route
 * founds every slot; each slot stays independently re-keyable under the pūlama's custody).
 *
 *   K1  an unlit pūlama refuses `pulama-locked` before the route reads; a malformed frame, a face no index names and a new
 *       passphrase equal to the current one each refuse; nothing moves.
 *   K2  a current route that opens nothing refuses and moves nothing.
 *   K3  `slot: "vessel"` moves the vessel's tree alone: the new passphrase opens the node key and the old one no more, while each
 *       face's tree still opens under the old route. No answer or log line carries a route.
 *   K4  `slot: N` moves face N's tree alone: the vessel's tree and every other face keep the old route.
 *   K5  the hand verb's exit: a rekey that landed exits 0, any other reading 1.
 *   K6  EVERY TREE A SLOT OWNS MOVES: the vessel's serving tree moves with its node tree, and a face's ward tree with its face
 *       tree; the other face's ward and the untouched slot's companion keep the old route.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { FsCustodyIo } from "../src/custody-io.js";
import { openCustodyNodeKey, openServingTree } from "../src/custody-session.js";
import { readFileSync } from "node:fs";
import { decodeSlotTree } from "@lararium/mesh/keyslot-door";
import { openWardKey } from "@lararium/mesh/ward-slots";
import { nativeKdf } from "@lararium/mesh/node";
import { wardTreePath } from "../src/face-index.js";
import { openFaceTree } from "../src/face-custody.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { pulamaHandDoor } from "../src/pulama-hand.js";
import { handVerbExit } from "../src/pulama-verbs.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { FIXTURE_PASSPHRASE } from "./custody-seat-fixture.js";
import { fixtureSlots, litSet, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

let fx: PulamaFixture | null = null;
const dirs: string[] = [];
afterEach(async () => {
  await fx?.drop(); fx = null;
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const GROUPS = ["group-rekey-steward", "group-rekey-engineer"] as const;
const OLD = [{ kind: "passphrase" as const, passphrase: FIXTURE_PASSPHRASE }];
const NEXT = "a-new-route-for-one-slot";
const NEW = [{ kind: "passphrase" as const, passphrase: NEXT }];

/** A lit pūlama holding two faces, each founded under the same route as the vessel's tree, and its hand door. */
async function twoFaces() {
  fx = await standPulama("pulama-rekey", () => openGate({ faces: litSet(0), coldReads: [] }));
  const faces = [];
  for (const [ordinal, group] of GROUPS.entries()) {
    faces.push(await fx.kept.foundFace({ group: personaGroupDigest(group), ordinal, slots: fixtureSlots }));
    await fx.kept.writeRecord("identity", `anchors-h${ordinal}.json`, new TextEncoder().encode(JSON.stringify({ personaGroupId: group, meshCabalDocIdHex: "ab" })));
  }
  const dir = mkdtempSync(join(tmpdir(), "lar-pulama-rekey-")); dirs.push(dir);
  const lines: string[] = [];
  const door = pulamaHandDoor({ holder: fx.kept, server: fx.server, image: pulamaImage(dir), records: pulamaRecords(dir), onLog: (l) => lines.push(l) });
  const homes = fx.kept.homes, io = new FsCustodyIo(homes);
  const opensNode = async (route: typeof OLD) => { const o = await openCustodyNodeKey({ io, homes, credentials: route }); if (o.reading === "opens") o.treeKey.fill(0); return o.reading; };
  const opensFace = async (i: number, route: typeof OLD) => { const o = await openFaceTree({ io, homes, fcid: faces[i]!.fcid, credentials: route }); if (o.reading === "opens") o.fck.fill(0); return o.reading; };
  const opensServing = async (route: typeof OLD) => { const o = await openServingTree({ io, homes, credentials: route }); if (o.reading === "opens") o.sk.fill(0); return o.reading; };
  const opensWard = async (i: number, route: typeof OLD) => {
    const read = decodeSlotTree(new Uint8Array(readFileSync(wardTreePath(homes.identity, faces[i]!.fcid))));
    if (read.reading !== "readable") return read.reading;
    const o = await openWardKey(read.tree, route, nativeKdf); if (o.reading === "opens") o.treeKey.fill(0); return o.reading;
  };
  return { door, lines, opensNode, opensFace, opensServing, opensWard };
}

describe("the pūlama's hand door rekeys one slot and no other", () => {
  test("K1 unlit, malformed, absent and same-route asks refuse, and nothing moves", async () => {
    const p = await twoFaces();
    expect(await p.door({ op: "rekey", slot: "all", credentials: OLD, next: NEXT })).toMatchObject({ op: "rekey", reading: "malformed" });
    expect(await p.door({ op: "rekey", slot: "vessel", credentials: OLD })).toMatchObject({ op: "rekey", reading: "malformed" });
    expect(await p.door({ op: "rekey", slot: 7, credentials: OLD, next: NEXT })).toMatchObject({ op: "rekey", reading: "face-not-standing" });
    expect(await p.door({ op: "rekey", slot: "vessel", credentials: OLD, next: FIXTURE_PASSPHRASE })).toMatchObject({ op: "rekey", reading: "rekey-same-route" });
    await p.door({ op: "lock" });
    expect(await p.door({ op: "rekey", slot: "vessel", credentials: OLD, next: NEXT })).toMatchObject({ op: "rekey", reading: "pulama-locked" });
    expect(await p.opensNode(OLD)).toBe("opens");
    expect(await p.opensNode(NEW)).toBe("no-slot-opens");
  });

  test("K2 a current route that opens nothing moves nothing", async () => {
    const p = await twoFaces();
    const a = await p.door({ op: "rekey", slot: "vessel", credentials: [{ kind: "passphrase", passphrase: "not-the-route" }], next: NEXT });
    expect(a["reading"]).not.toBe("rekeyed");
    const b = await p.door({ op: "rekey", slot: 1, credentials: [{ kind: "passphrase", passphrase: "not-the-route" }], next: NEXT });
    expect(b["reading"]).not.toBe("rekeyed");
    expect(await p.opensNode(NEW)).toBe("no-slot-opens");
    expect(await p.opensFace(1, NEW)).toBe("no-slot-opens");
    expect(await p.opensFace(1, OLD)).toBe("opens");
  });

  test("K3 the vessel's slot moves alone, and no line carries a route", async () => {
    const p = await twoFaces();
    const a = await p.door({ op: "rekey", slot: "vessel", credentials: OLD, next: NEXT });
    expect(a).toMatchObject({ op: "rekey", reading: "rekeyed", slot: "vessel" });
    expect(a["unbound"]).toHaveLength(1);
    expect(await p.opensNode(NEW)).toBe("opens");
    expect(await p.opensNode(OLD)).toBe("no-slot-opens");
    for (const i of [0, 1]) {
      expect(await p.opensFace(i, OLD), `face h${i} keeps its own route`).toBe("opens");
      expect(await p.opensFace(i, NEW)).toBe("no-slot-opens");
    }
    expect(JSON.stringify([a, p.lines, fx!.lines])).not.toContain(FIXTURE_PASSPHRASE);
    expect(JSON.stringify([a, p.lines, fx!.lines])).not.toContain(NEXT);
  });

  test("K4 one face's slot moves alone: the vessel and the other face keep the route they hold", async () => {
    const p = await twoFaces();
    const a = await p.door({ op: "rekey", slot: 1, credentials: OLD, next: NEXT });
    expect(a).toMatchObject({ op: "rekey", reading: "rekeyed", slot: 1 });
    expect(await p.opensFace(1, NEW)).toBe("opens");
    expect(await p.opensFace(1, OLD)).toBe("no-slot-opens");
    expect(await p.opensFace(0, OLD)).toBe("opens");
    expect(await p.opensNode(OLD)).toBe("opens");
    expect(await p.opensNode(NEW)).toBe("no-slot-opens");
  });

  test("K5 a rekey that landed exits 0, any other reading 1", () => {
    expect(handVerbExit("rekey", { op: "rekey", reading: "rekeyed" })).toBe(0);
    for (const reading of ["pulama-locked", "no-slot-opens", "malformed", "rekey-unconfirmed"]) expect(handVerbExit("rekey", { op: "rekey", reading })).toBe(1);
  });

  test("K6 every tree a slot owns moves: serving beside node, ward beside face", async () => {
    const p = await twoFaces();
    expect(await p.opensServing(OLD)).toBe("opens");
    expect(await p.opensWard(1, OLD)).toBe("opens");
    const f = await p.door({ op: "rekey", slot: 1, credentials: OLD, next: NEXT });
    expect(f).toMatchObject({ op: "rekey", reading: "rekeyed", slot: 1, companion: { reading: "rekeyed", tree: "ward" } });
    expect(await p.opensWard(1, NEW)).toBe("opens");
    expect(await p.opensWard(1, OLD)).toBe("no-slot-opens");
    expect(await p.opensWard(0, OLD), "the other face's ward keeps its route").toBe("opens");
    expect(await p.opensServing(OLD), "the vessel's serving tree stays with the vessel slot").toBe("opens");
    const v = await p.door({ op: "rekey", slot: "vessel", credentials: OLD, next: NEXT });
    expect(v).toMatchObject({ op: "rekey", reading: "rekeyed", slot: "vessel", companion: { reading: "rekeyed", tree: "serving" } });
    expect(await p.opensServing(NEW)).toBe("opens");
    expect(await p.opensServing(OLD)).toBe("no-slot-opens");
    expect(await p.opensWard(0, OLD)).toBe("opens");
    expect(JSON.stringify([f, v, p.lines])).not.toContain(NEXT);
  });
});
