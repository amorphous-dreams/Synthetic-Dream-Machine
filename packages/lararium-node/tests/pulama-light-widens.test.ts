/**
 * pulama-light-widens — A FACE FOUNDED AFTER THE FOUNDING LIGHTS AND STANDS ADMITTED BY ONE PROOF at the hand door.
 *
 *   W1  a keeper lit and admitted for h0 hears a second `light` with `admit: true` once h1 founds on its hearth (another process,
 *       the founding's `face=1`, wrote it): the route opens h1 there, and the admission rests again over h0 and h1, so the lend
 *       names the late face; a third light over the same faces answers `already-admitted` and rests nothing new.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { FsCustodyIo } from "../src/custody-io.js";
import { makeCustodyHolder } from "../src/custody-holder.js";
import { pulamaHandDoor } from "../src/pulama-hand.js";
import { pulamaAdmissions } from "../src/pulama-admit.js";
import { pulamaSignerOf } from "../src/kukulu-gate.js";
import { servePulama } from "../src/pulama-server.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { FIXTURE_PASSPHRASE } from "./custody-seat-fixture.js";
import { SESSION_DERIVES, fixtureSlots, lend, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

let fx: PulamaFixture | null = null;
let dir = "";
afterEach(async () => { await fx?.drop(); fx = null; if (dir) rmSync(dir, { recursive: true, force: true }); dir = ""; });

const ROUTE = [{ kind: "passphrase" as const, passphrase: FIXTURE_PASSPHRASE }];
const IMAGE = "sha256:" + "ef".repeat(32);

test("W1 a late face lights and widens the standing admission under one proof", async () => {
  fx = await standPulama("pulama-light-widens", () => openGate({ faces: lend(0), coldReads: [] }));
  await fx.kept.foundFace({ group: personaGroupDigest("group-widen-0"), ordinal: 0, slots: fixtureSlots });
  const holder = makeCustodyHolder({ io: new FsCustodyIo(fx.seat.homes), homes: fx.seat.homes });
  const server = servePulama({ holder, gate: openGate({ faces: lend(0), coldReads: [] }), derives: SESSION_DERIVES });
  dir = mkdtempSync(join(tmpdir(), "lar-pulama-widen-"));
  const records = pulamaRecords(dir), admissions = pulamaAdmissions(records);
  const door = pulamaHandDoor({ holder, server, image: pulamaImage(dir), records, admissions });
  await door({ op: "image", digest: IMAGE });
  expect(await door({ op: "light", credentials: ROUTE, admit: true })).toMatchObject({ reading: "opens", admit: "admitted" });
  const ordinals = async () => {
    const a = await admissions.admitted(IMAGE, await pulamaSignerOf(holder));
    return a !== null && !("refusal" in a) ? a.faces.map((f) => f.ordinal) : null;
  };
  expect(await ordinals()).toEqual([0]);
  // The late face founds on the same hearth (the founding's `face=1`, in its own process), under the same route.
  await fx.kept.foundFace({ group: personaGroupDigest("group-widen-1"), ordinal: 1, slots: fixtureSlots });
  const widened = await door({ op: "light", credentials: ROUTE, admit: true });
  expect(widened).toMatchObject({ reading: "already-unlocked", admit: "admitted", faces: 2 });
  expect(await ordinals()).toEqual([0, 1]);
  expect(await door({ op: "light", credentials: ROUTE, admit: true })).toMatchObject({ admit: "already-admitted" });
  expect(JSON.stringify(widened)).not.toContain(FIXTURE_PASSPHRASE);
});
