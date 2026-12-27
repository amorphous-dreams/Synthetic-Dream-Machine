/**
 * pulama-sign-hand — ONE SIGNING DOOR FOR EVERY WARD ACT UNDER A PŪLAMA.
 *
 * Under a pūlama the vessel holds no face root, so a ward act that signs as the face found no door. The hand door's `sign` act
 * carries them all in the lei pattern: the vessel reads the terms (the face, the record's KIND, the one unsigned record), the face
 * root opens fresh under the operator's route in the pūlama, signs that ONE record and zeroes, and the vessel lands it. CUSTODY:
 * the root signs only a registered kind's own domain-tagged preimage of a record that passed that kind's closed shape, never bytes
 * a frame names; every check the door holds refuses BEFORE the route reads, and `check` answers `ready` there with no route.
 *
 * Every red pairs with a CONTROL. Meme: lar:///ha.ka.ba/lares/docs/pono/the-worn-house#/the-pulama
 */
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { PLUGIN_OFFERING_DOMAIN } from "@lararium/mesh/domains";
import { computePluginsCid } from "@lararium/mesh/genesis-doc";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { pluginOfferingBytes, verifyPluginOffering, type OfferedBlob } from "@lararium/mesh/plugin-offering";
import { WardRefused } from "@lararium/mesh/ward-slots";
import { type Credential } from "@lararium/mesh/keyslot-door";
import { FsCustodyIo } from "../src/custody-io.js";
import { makeCustodyHolder } from "../src/custody-holder.js";
import { pulamaHandDoor } from "../src/pulama-hand.js";
import { PULAMA_SIGN_KINDS } from "../src/pulama-sign.js";
import { runHandVerb } from "../src/pulama-verbs.js";
import { servePulama } from "../src/pulama-server.js";
import { pulamaImage, pulamaRecords } from "../src/pulama-state.js";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { FIXTURE_PASSPHRASE } from "./custody-seat-fixture.js";
import { SESSION_DERIVES, fixtureSlots, litSet, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

const route = [{ kind: "passphrase" as const, passphrase: FIXTURE_PASSPHRASE }];
const SEED = new Uint8Array(32).fill(7);
const GROUP = "sign-hand-face";
const PROVENANCE = { source: "https://example.test/relink", commit: "a".repeat(40), path: "plugins/relink", licence: "BSD-3-Clause" };
const BLOBS: readonly OfferedBlob[] = [{ id: "$:/plugins/flibbles/relink", version: "2.5.0", sha256: "b".repeat(64), provenance: PROVENANCE }];

let fx: PulamaFixture | null = null;
const dirs: string[] = [];
afterEach(async () => { await fx?.drop(); fx = null; for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

async function stand(opts: { readonly sign?: boolean } = {}) {
  fx = await standPulama("pulama-sign-hand", () => openGate({ faces: litSet(0), coldReads: [] }));
  await fx.kept.foundFace({ group: personaGroupDigest("group-sign-hand"), ordinal: 0, slots: fixtureSlots });
  const holder = makeCustodyHolder({ io: new FsCustodyIo(fx.seat.homes), homes: fx.seat.homes });
  const server = servePulama({ holder, gate: openGate({ faces: litSet(0), coldReads: [] }), derives: SESSION_DERIVES });
  const dir = mkdtempSync(join(tmpdir(), "lar-pulama-sign-")); dirs.push(dir);
  const key = await ed25519VerifyingKeyFromSeed(SEED);
  const opened: number[] = [], signed: Uint8Array[] = [];
  const sign = {
    key: async (ordinal: number) => (ordinal === 0 ? key : undefined),
    group: async (ordinal: number) => (ordinal === 0 ? GROUP : null),
    signer: async (ordinal: number, credentials: readonly Credential[]) => {
      opened.push(ordinal);
      if (credentials.some((c) => c.kind !== "passphrase" || c.passphrase !== FIXTURE_PASSPHRASE)) throw new WardRefused("ward-no-slot-opens", "the route opens no slot of this face's ward (2 attempt(s) left)");
      return { key, sign: async (bytes: Uint8Array) => { signed.push(bytes); return ed25519SignerFromSeed(SEED)(bytes); } };
    },
  };
  const lines: string[] = [];
  const records = pulamaRecords(dir);
  const door = pulamaHandDoor({ holder, server, image: pulamaImage(dir), records, onLog: (l) => lines.push(l), ...(opts.sign === false ? {} : { sign }) } as Parameters<typeof pulamaHandDoor>[0]);
  const light = () => door({ op: "light", credentials: route });
  const lower = key.toLowerCase();
  const terms = { offeror: lower, pluginsCid: computePluginsCid(BLOBS), blobs: BLOBS };
  return { door, light, opened, signed, lines, records, key: lower, terms };
}

describe("the hand signs ONE record of the closed set at the pūlama's hand door", () => {
  test("RED: a lit pūlama signs a plugin offering under the face's route: the root signs exactly the offering's own bytes, its reader seats it, nothing rests, and no answer carries the route", async () => {
    const s = await stand();
    await s.light();
    const answer = await s.door({ op: "sign", face: 0, kind: "plugin-offering", record: s.terms, credentials: route });
    expect(answer).toMatchObject({ op: "sign", reading: "signed", face: 0, kind: "plugin-offering" });
    expect(await verifyPluginOffering(answer["record"] as Parameters<typeof verifyPluginOffering>[0])).toEqual({ ok: true });
    expect(s.signed).toHaveLength(1);
    expect(Buffer.from(s.signed[0]!).equals(Buffer.from(pluginOfferingBytes(s.terms)))).toBe(true);
    expect(s.opened).toEqual([0]);
    expect(await s.records.list("$:/")).toEqual([]);
    expect(JSON.stringify([answer, s.lines])).not.toContain(FIXTURE_PASSPHRASE);
  });

  test("RED: unlit, an unopened face, a kind outside the closed set, arbitrary bytes, a record outside its kind's shape and an offering naming another root each refuse BEFORE the route reads; CONTROL: the whole record signs", async () => {
    const s = await stand();
    const frame = { op: "sign", face: 0, kind: "plugin-offering", record: s.terms, credentials: route };
    expect(await s.door(frame)).toMatchObject({ op: "sign", reading: "pulama-locked" });
    await s.light();
    const other = (await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(9))).toLowerCase();
    for (const [f, reading] of [
      [{ ...frame, face: 3 }, "face-locked"],
      [{ ...frame, face: "0" }, "sign-malformed"],
      [{ ...frame, kind: "raw-bytes" }, "sign-kind-unknown"],
      [{ ...frame, kind: "__proto__" }, "sign-kind-unknown"],
      [{ ...frame, record: "arbitrary bytes the root must never sign" }, "sign-malformed"],
      [{ ...frame, record: { ...s.terms, pluginsCid: "c".repeat(64) } }, "sign-malformed"],
      [{ ...frame, record: { ...s.terms, offeror: other } }, "sign-key-mismatch"],
      [{ ...frame, credentials: undefined }, "malformed"],
    ] as const) expect(await s.door(f), JSON.stringify(f).slice(0, 160)).toMatchObject({ op: "sign", reading });
    expect(s.opened).toEqual([]);
    expect(s.signed).toEqual([]);
    expect(await s.door(frame)).toMatchObject({ reading: "signed" });
  });

  test("RED: `check` answers `ready` naming what the root would sign, opens no root and asks for no route; CONTROL: a refusal reads the same with or without `check`", async () => {
    const s = await stand();
    await s.light();
    expect(await s.door({ op: "sign", face: 0, kind: "plugin-offering", record: s.terms, check: true })).toMatchObject({ op: "sign", reading: "ready", face: 0, describe: expect.stringContaining("plugin offering") });
    expect(await s.door({ op: "sign", face: 3, kind: "plugin-offering", record: s.terms, check: true })).toMatchObject({ reading: "face-locked" });
    expect(s.opened).toEqual([]);
    expect(s.signed).toEqual([]);
  });

  test("RED: a wrong route signs nothing and answers the ward's reading, and a pūlama seated with no sign hand answers `sign-unavailable`; CONTROL: the closed set names its one kind", async () => {
    const s = await stand();
    await s.light();
    const wrong = await s.door({ op: "sign", face: 0, kind: "plugin-offering", record: s.terms, credentials: [{ kind: "passphrase", passphrase: "a-wrong-route" }] });
    expect(wrong).toMatchObject({ op: "sign", reading: "ward-no-slot-opens", face: 0 });
    expect(wrong["record"]).toBeUndefined();
    expect(JSON.stringify(wrong)).not.toContain("a-wrong-route");
    expect(s.signed).toEqual([]);
    expect(Object.keys(PULAMA_SIGN_KINDS)).toEqual(["plugin-offering"]);
    expect(PULAMA_SIGN_KINDS["plugin-offering"]!.domain).toBe(PLUGIN_OFFERING_DOMAIN);
    await fx!.drop(); fx = null;
    const bare = await stand({ sign: false });
    await bare.light();
    expect(await bare.door({ op: "sign", face: 0, kind: "plugin-offering", record: bare.terms, credentials: route })).toEqual({ op: "sign", reading: "sign-unavailable" });
  });
});

describe("the hand's sign verb at the pūlama checks before it asks", () => {
  const offer = async () => ({ offeror: (await ed25519VerifyingKeyFromSeed(SEED)).toLowerCase(), pluginsCid: computePluginsCid(BLOBS), blobs: BLOBS });
  function ports(ready: Record<string, unknown>) {
    const frames: Array<Record<string, unknown>> = [], asked: string[] = [];
    return {
      frames, asked,
      ask: async (frame: Readonly<Record<string, unknown>>) => { frames.push({ ...frame }); return frame["check"] === true ? { op: String(frame["op"]), ...ready } : { op: String(frame["op"]), reading: "signed" }; },
      route: async (label: string) => { asked.push(label); return "the-route"; },
    };
  }

  test("RED: `sign '<terms>'` asks the door's check first, then the route naming what the root signs, then hands ONE sign frame with the record and the route", async () => {
    const p = ports({ reading: "ready", describe: "the plugin offering abc (1 blob(s))" });
    const body = await offer();
    expect(await runHandVerb("sign", JSON.stringify({ face: 1, kind: "plugin-offering", record: body }), p)).toEqual({ op: "sign", reading: "signed" });
    expect(p.frames).toEqual([
      { op: "sign", face: 1, kind: "plugin-offering", record: body, check: true },
      { op: "sign", face: 1, kind: "plugin-offering", record: body, credentials: [{ kind: "passphrase", passphrase: "the-route" }] },
    ]);
    expect(p.asked).toHaveLength(1);
    expect(p.asked[0]).toContain("the plugin offering abc");
    expect(p.asked[0]).toContain("h1");
  });

  test("RED: any refusal the check reads (unlit, an unopened face, a mismatched root) returns before any route is asked; a line carrying a route or another field refuses by usage", async () => {
    const body = await offer();
    for (const reading of ["pulama-locked", "face-locked", "sign-key-mismatch", "sign-kind-unknown"]) {
      const p = ports({ reading });
      expect(await runHandVerb("sign", JSON.stringify({ face: 1, kind: "plugin-offering", record: body }), p)).toMatchObject({ reading });
      expect(p.asked).toEqual([]);
      expect(p.frames).toHaveLength(1);
    }
    const p = ports({ reading: "ready" });
    for (const line of [JSON.stringify({ face: 1, kind: "plugin-offering", record: body, credentials: route }), JSON.stringify({ face: -1, kind: "plugin-offering", record: body }), JSON.stringify({ face: 1, record: body }), "not json"]) {
      await expect(runHandVerb("sign", line, p), line).rejects.toThrow(/usage/);
    }
    expect(p.asked).toEqual([]);
  });

  test("RED (#576 follow-up): `publish '<terms>'` asks the door's check before the route too, so an unopened face or another offeror refuses before anyone types", async () => {
    const terms = { offeror: (await ed25519VerifyingKeyFromSeed(SEED)).toLowerCase(), pluginsCid: computePluginsCid(BLOBS), blobs: BLOBS };
    const p = ports({ reading: "publish-offeror-mismatch" });
    expect(await runHandVerb("publish", JSON.stringify({ face: 0, offering: terms }), p)).toMatchObject({ reading: "publish-offeror-mismatch" });
    expect(p.asked).toEqual([]);
    expect(p.frames).toEqual([{ op: "publish", face: 0, offering: terms, check: true }]);
  });
});
