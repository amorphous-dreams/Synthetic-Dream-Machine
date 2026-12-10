/**
 * pulama-face-lights — ONE FACE WORD, LIT: a face the pūlama holds lit serves the vessels it serves; the hand narrows reach by
 * locking a face and widens it by lighting one. Admission trusts an image and reaches no face.
 *
 *   F1  `lock <face…>` darkens the named face live: every vessel serving it hears `closing`, answers once its face closed, and the
 *       key locks; the vessel's standing then holds the face dark (waiting), and the other face keeps serving
 *   F2  `light <face…>` relights the named face alone from the human route, and the session serves it again with no restart; a
 *       face the hand locked and never named stays dark
 *   F3  `light admit=true` admits the reported image under the one route; the old `--admit` spelling and a face-form `admit` refuse
 *   F4  `status` names one line per face (`h<N> sealed · lit · worn`) and one image line (admitted / unadmitted)
 *   F5  a late face founded after the founding serves once lit, with no admission widened: the session spans every face founded
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { kukuluGate, pulamaSignerOf } from "../src/kukulu-gate.js";
import { kukuluRiteOver } from "../src/kukulu-lei-seat.js";
import { pulamaAdmissions } from "../src/pulama-admit.js";
import { pulamaHandDoor } from "../src/pulama-hand.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { PulamaVerbUsage, runHandVerb, statusLines } from "../src/pulama-verbs.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { FIXTURE_PASSPHRASE } from "./custody-seat-fixture.js";
import { fixtureRoute, fixtureSlots, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

let fx: PulamaFixture | null = null;
const dirs: string[] = [];
afterEach(async () => { await fx?.drop(); fx = null; for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

const IMAGE = "sha256:" + "ef".repeat(32);

async function stand(faces: number) {
  const dir = mkdtempSync(join(tmpdir(), "lar-pulama-face-lights-"));
  dirs.push(dir);
  const records = pulamaRecords(dir), image = pulamaImage(dir), admissions = pulamaAdmissions(records);
  fx = await standPulama("pulama-face-lights", (kept) => kukuluGate({ holder: kept, hand: async () => null, rite: kukuluRiteOver(records), image: () => image.raised(), admissions }));
  const founded = [];
  for (let n = 0; n < faces; n++) founded.push(await fx.kept.foundFace({ group: personaGroupDigest(`group-lights-${n}`), ordinal: n, slots: fixtureSlots }));
  const door = pulamaHandDoor({ holder: fx.kept, server: fx.server, image, records, admissions, worn: () => fx!.server.worn?.() });
  await door({ op: "image", digest: IMAGE });
  const verb = (name: string, arg?: string | readonly string[]) => runHandVerb(name, arg, { ask: door, route: async () => FIXTURE_PASSPHRASE });
  return { fx, door, verb, founded, admissions };
}

/** A vessel session that answers every close the pūlama asks once its face closed, as the vessel's lend watch does. */
async function servedVessel(f: PulamaFixture) {
  const vessel = f.vessel({});
  const heard: string[] = [];
  vessel.onClosing?.((fcid, opening) => { heard.push(fcid); void vessel.faceClosed?.(fcid, opening); });
  expect((await vessel.unlock([])).reading).toBe("opens");
  return { vessel, heard };
}

test("F1 RED lock <face> darkens one face live: the vessel hears its close, answers, the key locks, and the other face keeps serving", async () => {
  const s = await stand(2);
  expect(await s.verb("light", ["admit=true"])).toMatchObject({ op: "light", admit: "admitted" });
  const { vessel, heard } = await servedVessel(s.fx);
  expect(vessel.unlockedFaces()).toEqual([s.founded[0]!.fcid, s.founded[1]!.fcid]);
  const locked = await s.verb("lock", ["1"]);
  expect(locked).toMatchObject({ op: "lock", reading: "darkened" });
  await vi.waitFor(() => expect(s.fx.kept.unlockedFaces()).toEqual([s.founded[0]!.fcid]));
  // THE VESSEL HEARD IT ON THAT EVENT, no clock and no restart: its close asked, its standing then holds h1 dark.
  expect(heard).toEqual([s.founded[1]!.fcid]);
  await vi.waitFor(() => expect(vessel.unlockedFaces()).toEqual([s.founded[0]!.fcid]));
  expect(vessel.waiting()).toEqual([1]);
  expect(vessel.isUnlocked()).toBe(true);
  // A lock naming a face twice, or no ordinal, refuses as usage; a bare lock darkens the whole keeper as before.
  await expect(s.verb("lock", ["1", "1"])).rejects.toBeInstanceOf(PulamaVerbUsage);
  await expect(s.verb("lock", ["h1"])).rejects.toBeInstanceOf(PulamaVerbUsage);
});

test("F2 RED light <face> relights the named face alone, and the live session serves it again; an unnamed locked face stays dark", async () => {
  const s = await stand(3);
  await s.verb("light", ["admit=true"]);
  const { vessel } = await servedVessel(s.fx);
  expect(await s.verb("lock", ["1", "2"])).toMatchObject({ reading: "darkened" });
  await vi.waitFor(() => expect(s.fx.kept.unlockedFaces()).toEqual([s.founded[0]!.fcid]));
  const lit = await s.verb("light", ["2"]);
  expect(lit).toMatchObject({ op: "light", reading: "already-unlocked", faceReadings: ["opens"] });
  expect(s.fx.kept.unlockedFaces().sort()).toEqual([s.founded[0]!.fcid, s.founded[2]!.fcid].sort());
  await vi.waitFor(() => expect([...vessel.unlockedFaces()].sort()).toEqual([s.founded[0]!.fcid, s.founded[2]!.fcid].sort()));
  expect(vessel.waiting()).toEqual([1]);
  expect(JSON.stringify(lit)).not.toContain(FIXTURE_PASSPHRASE);
});

test("F3 RED light admit=true admits the image under the one route; `--admit` and a face-form admit refuse", async () => {
  const s = await stand(1);
  await expect(s.verb("light", ["--admit"])).rejects.toBeInstanceOf(PulamaVerbUsage);
  expect(await s.verb("light", ["admit=true"])).toMatchObject({ op: "light", reading: "already-unlocked", admit: "admitted", admitted: IMAGE });
  expect(await s.verb("light", ["admit=true"])).toMatchObject({ admit: "already-admitted" });
  await expect(s.verb("admit", ["0"])).rejects.toBeInstanceOf(PulamaVerbUsage);
  expect(await s.door({ op: "admit", faces: [0], credentials: fixtureRoute })).toMatchObject({ reading: "admit-names-no-face" });
});

test("F4 RED status names one line per face (sealed · lit · worn) and one image line", async () => {
  const s = await stand(2);
  // The fixture's keeper founds each face lit; the hand darkens h1, then reads the lines.
  expect(await s.verb("lock", ["1"])).toMatchObject({ reading: "darkened" });
  let status = await s.door({ op: "status" });
  expect(status["faceLines"]).toEqual(["h0 sealed · lit", "h1 sealed"]);
  expect(statusLines(status)).toEqual([`image ${IMAGE} unadmitted`, "h0 sealed · lit", "h1 sealed"]);
  await s.verb("light", ["1", "admit=true"]);
  const { vessel } = await servedVessel(s.fx);
  await vessel.tellWorn(1);
  status = await s.door({ op: "status" });
  expect(statusLines(status)).toEqual([`image ${IMAGE} admitted`, "h0 sealed · lit", "h1 sealed · lit · worn"]);
  expect(JSON.stringify(status)).not.toMatch(/\blent\b/);
});

test("F5 a late face serves once lit, with no admission widened: the session spans every face founded", async () => {
  const s = await stand(1);
  await s.verb("light", ["admit=true"]);
  const { vessel } = await servedVessel(s.fx);
  const late = await s.fx.kept.foundFace({ group: personaGroupDigest("group-lights-late"), ordinal: 1, slots: fixtureSlots });
  const again = s.fx.vessel({});
  expect((await again.unlock([])).reading).toBe("opens");
  expect(again.lends()).toEqual([0, 1]);
  await s.verb("light", ["1"]);
  await vi.waitFor(() => expect(again.unlockedFaces()).toContain(late.fcid));
  // The admission row stays as it rested: admission reaches no face.
  const row = await s.admissions.list(await pulamaSignerOf(s.fx.kept));
  expect(row.map((r) => r.faces.map((f) => f.ordinal))).toEqual([[0]]);
  expect(vessel.isUnlocked()).toBe(true);
});
