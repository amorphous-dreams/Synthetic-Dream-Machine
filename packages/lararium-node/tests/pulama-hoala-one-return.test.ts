/**
 * pulama-hoala-one-return — ONE RETURN PER RAISE, KEYED BY INTENT (operator ruling, 2026-12-03 late): the lei's keeper half spends
 * once per intended raise (the image the head built + the custody root), never once per gate or per attempt. A keeper woken under
 * the lei for one raise then admits that raise's image on the SAME return; a re-run reads it as spent-for-this-intent and passes.
 * Another image reads another intent and spends its own return.
 * Meme: lar:///ha.ka.ba/kahua/memory/work/one-kukulu-lei
 */
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FsCustodyIo } from "../src/custody-io.js";
import { makeCustodyHolder, type CustodyHolder } from "../src/custody-holder.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { pulamaAdmissions } from "../src/pulama-admit.js";
import { pulamaHandDoor, type PulamaHandAnswer } from "../src/pulama-hand.js";
import { hoalaDevice, hoalaDeviceDir, raiseIntent } from "../src/pulama-hoala.js";
import { servePulama } from "../src/pulama-server.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { SESSION_DERIVES, fixtureRoute, fixtureSlots, lend, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

const D = "sha256:" + "d0".repeat(32), IMAGE = "sha256:" + "1a".repeat(32), IMAGE2 = "sha256:" + "2b".repeat(32);
let fx: PulamaFixture | null = null;
const dirs: string[] = [];
afterEach(async () => { await fx?.drop(); fx = null; for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

async function house(label: string) {
  fx = await standPulama(label, () => openGate({ faces: lend(0), coldReads: [] }));
  await fx.kept.foundFace({ group: personaGroupDigest(`group-${label}`), ordinal: 0, slots: fixtureSlots });
  const root = mkdtempSync(join(tmpdir(), "lar-hoala-intent-")); dirs.push(root);
  const state = join(root, "state"), deviceDir = hoalaDeviceDir(state);
  mkdirSync(state, { recursive: true }); mkdirSync(deviceDir, { recursive: true });
  const records = pulamaRecords(state), image = pulamaImage(state);
  const lit = pulamaHandDoor({ holder: fx.kept, server: fx.server, image, records, admissions: pulamaAdmissions(records), hoala: hoalaDevice(deviceDir), worn: () => 0 });
  await lit({ op: "image", digest: IMAGE, closure: D });
  const restart = async (): Promise<{ holder: CustodyHolder; door: (f: unknown) => Promise<PulamaHandAnswer> }> => {
    const holder = makeCustodyHolder({ io: new FsCustodyIo(fx!.seat.homes), homes: fx!.seat.homes });
    const server = servePulama({ holder, gate: openGate({ faces: lend(0), coldReads: [] }), derives: SESSION_DERIVES });
    const door = pulamaHandDoor({ holder, server, image, records, admissions: pulamaAdmissions(records), hoala: hoalaDevice(deviceDir) });
    await door({ op: "closure", digest: D });
    return { holder, door };
  };
  return { lit, restart };
}

describe("RED one return carries the raise: the wake and the admit of one intent spend ONE return", () => {
  test("the intent reads the image and the custody root, and nothing else", () => {
    expect(raiseIntent(IMAGE, "k1")).toMatch(/^[0-9a-f]{64}$/);
    expect(raiseIntent(IMAGE, "k1")).toBe(raiseIntent(IMAGE, "k1"));
    expect(raiseIntent(IMAGE, "k1")).not.toBe(raiseIntent(IMAGE2, "k1"));
    expect(raiseIntent(IMAGE, "k1")).not.toBe(raiseIntent(IMAGE, "k2"));
    expect(raiseIntent(null, "k1")).toBeNull();
  });

  test("a keeper woken for this raise admits its image on the same return; a re-run reads spent-for-this-intent; another image spends its own", async () => {
    const h = await house("intent");
    expect(await h.lit({ op: "hoala-string", returns: 3, credentials: fixtureRoute })).toMatchObject({ reading: "strung", returns: 3 });
    const woken = await h.restart();
    expect(await woken.door({ op: "hoala" })).toMatchObject({ reading: "woke", n: 1, left: 2 });
    const admit = await woken.door({ op: "hoala-admit" });
    expect(admit).toMatchObject({ reading: "admitted", admitted: IMAGE, n: 1, left: 2, intent: "spent-for-this-intent" });
    expect(await woken.door({ op: "status" })).toMatchObject({ hoala: { left: 2 } });
    // ANOTHER IMAGE, ANOTHER INTENT: its admit spends a return of its own.
    await woken.door({ op: "image", digest: IMAGE2, closure: D });
    expect(await woken.door({ op: "hoala-admit" })).toMatchObject({ reading: "admitted", admitted: IMAGE2, n: 2, left: 1 });
  });

  test("a wake that spent the LAST return still carries its own raise's admit", async () => {
    const h = await house("intent-last");
    expect(await h.lit({ op: "hoala-string", returns: 1, credentials: fixtureRoute })).toMatchObject({ reading: "strung", returns: 1 });
    const woken = await h.restart();
    expect(await woken.door({ op: "hoala" })).toMatchObject({ reading: "woke", n: 1, left: 0 });
    expect(await woken.door({ op: "hoala-admit" })).toMatchObject({ reading: "admitted", admitted: IMAGE, n: 1, left: 0, intent: "spent-for-this-intent" });
  });
});
