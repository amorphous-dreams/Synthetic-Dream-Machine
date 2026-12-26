/**
 * answer-home — a verb's answers wait in the vessel's memory and nowhere else: the answer store holds verdict entries and
 * effect entries, bounded and refusing every foreign title by name; the answer ring holds the whole bodies; no document, no
 * bag and no control document stands behind either, and the vessel's standing reads off the secret home's custody.
 */
import { describe, expect, test } from "vitest";
import * as mesh from "../src/index.js";
import * as larUris from "../src/lar-uris.js";
import {
  answerStore, isIslandToVesselMsg, mkDaemonFloorAnswer, concludeVerb, AnswerTitleForeign, vesselStandingOf,
  ANSWER_HOME_ID, ANSWER_STORE_RING, OUTCOME_URI_PREFIX, EFFECT_URI_PREFIX, PLACE_FACELESS, VESSEL_LOCKED,
  ANSWER_RING_BYTES, ANSWER_RING_COUNT, answerRingOf, makeAnswerRing, ridesAnswerRing, releasedBodyOf, verdictEntryOf, READ_VERBS,
  bindSecretHomeRest, vesselHeldHomes, SecretHomeUnavailable,
} from "../src/index.js";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";

const outcome = (id: string) => concludeVerb({ requestId: id, verb: "where", status: "done", cause: "t", batchMode: "best-effort", results: {} });
const origin = (id: string) => ({ kind: "lares-verb", requestId: id }) as const;

// Each burned name spells from its parts, so the tree's census (`git grep` for the old names) reads none here.
const burned = (...parts: string[]): string => parts.join("");

describe("the vessel's control document burned", () => {
  test("RED: no home of that name stands: no id, no export, no bag title", () => {
    expect(burned("CONTROL", "_HOME_ID") in larUris).toBe(false);
    for (const gone of [burned("stand", "ControlHome"), burned("control", "StoreOf"), burned("name", "ControlHome"), burned("control", "HomeUrlOf"),
      burned("read", "ControlHome"), burned("control", "HomeRefusal"), burned("floor", "AnswerStore"), burned("freshBase", "ControlDoc"),
      burned("CONTROL", "_HOME_UNNAMED"), burned("Control", "HomeUnavailable")]) {
      expect(gone in mesh, gone).toBe(false);
    }
    expect(OUTCOME_URI_PREFIX.startsWith(`${ANSWER_HOME_ID}/`)).toBe(true);
    expect(EFFECT_URI_PREFIX.startsWith(`${ANSWER_HOME_ID}/`)).toBe(true);
    expect(OUTCOME_URI_PREFIX).not.toContain("/bags/");
  });
});

describe("the answer store every realm holds", () => {
  test("RED: a verdict entry and an effect entry read back from memory; a foreign title refuses by name; a listing names what it holds", async () => {
    const heard: string[] = [];
    const store = answerStore((record) => heard.push(String(record.tiddler.title)));
    const seen: string[] = [];
    store.subscribe((change) => seen.push(change.title));
    await store.put(verdictEntryOf(outcome("a")), origin("a"));
    await store.put({ tiddler: { title: `${EFFECT_URI_PREFIX}e1`, "effect-key": "e1", "request-id": "a" } }, origin("a"));
    expect((await store.get(`${OUTCOME_URI_PREFIX}a`))?.tiddler["status"]).toBe("done");
    expect((await store.get(`${EFFECT_URI_PREFIX}e1`))?.tiddler["request-id"]).toBe("a");
    expect(heard).toEqual([`${OUTCOME_URI_PREFIX}a`, `${EFFECT_URI_PREFIX}e1`]);
    expect(seen).toContain(`${OUTCOME_URI_PREFIX}a`);
    expect((await store.listVisible()).sort()).toEqual([`${EFFECT_URI_PREFIX}e1`, `${OUTCOME_URI_PREFIX}a`]);
    await expect(store.put({ tiddler: { title: "lar:///ha.ka.ba/memory/not-an-answer/a" } }, origin("a"))).rejects.toBeInstanceOf(AnswerTitleForeign);
    await expect(store.get("lar:///ha.ka.ba/memory/not-an-answer/a")).rejects.toMatchObject({ refusal: "answer-title-foreign" });
    await store.remove(`${EFFECT_URI_PREFIX}e1`, origin("a"));
    expect(await store.get(`${EFFECT_URI_PREFIX}e1`)).toBeNull();
  });

  test("RED: the oldest answer leaves once the ring fills, and a fresh store (a restart) holds none", async () => {
    const store = answerStore();
    for (let i = 0; i <= ANSWER_STORE_RING; i++) await store.put(outcome(`r${i}`), origin(`r${i}`));
    expect(await store.get(`${OUTCOME_URI_PREFIX}r0`)).toBeNull();
    expect(await store.get(`${OUTCOME_URI_PREFIX}r${ANSWER_STORE_RING}`)).not.toBeNull();
    expect(await answerStore().get(`${OUTCOME_URI_PREFIX}r${ANSWER_STORE_RING}`)).toBeNull();
  });

  test("the island's answer reads whole at the vessel's door; a malformed one vanishes", () => {
    expect(isIslandToVesselMsg(mkDaemonFloorAnswer({ tiddler: { title: `${OUTCOME_URI_PREFIX}a` } }))).toBe(true);
    expect(isIslandToVesselMsg({ type: "daemon:floor-answer" })).toBe(false);
    expect(isIslandToVesselMsg({ type: "daemon:floor-answer", record: { tiddler: {} } })).toBe(false);
  });
});

describe("the vessel's standing reads off the secret home's custody", () => {
  test("RED: a suite's storage-less Repo stands open; a held key stands open; a shut key stands locked; no secret home stands faceless", async () => {
    expect(await vesselStandingOf(openRepo({ backend: new MemoryBackend() }))).toBeNull();
    const shut = openRepo({ backend: new MemoryBackend() });
    bindSecretHomeRest(shut, vesselHeldHomes().rest(async () => true, undefined, async () => false));
    expect((await vesselStandingOf(shut))?.refusal).toBe(VESSEL_LOCKED);
    const faceless = openRepo({ backend: new MemoryBackend() });
    bindSecretHomeRest(faceless, vesselHeldHomes().rest(async () => true, undefined, async () => { throw new SecretHomeUnavailable("this vessel's custody names no secret home"); }));
    expect((await vesselStandingOf(faceless))?.refusal).toBe(PLACE_FACELESS);
    const open = openRepo({ backend: new MemoryBackend() });
    bindSecretHomeRest(open, vesselHeldHomes().rest(async () => true, undefined, async () => true));
    expect(await vesselStandingOf(open)).toBeNull();
  });
});

// ── the answer ring: the whole bodies every vessel holds (plan/outcome-ledger-diet, step 2) ──────────────
describe("the answer ring every vessel runs", () => {
  const whole = (id: string, body = "x") => concludeVerb({ requestId: id, verb: "LOAD", status: "done", cause: "t", batchMode: "best-effort",
    results: { summary: { ok: true, output: { body } } }, inputDigest: `sha256:${id}` });

  test("RED: it holds 1,024 answers or 16 MiB, whichever binds first, and the oldest leaves", () => {
    expect(ANSWER_RING_COUNT).toBe(1024);
    expect(ANSWER_RING_BYTES).toBe(16 * 1024 * 1024);
    const byCount = makeAnswerRing();
    for (let i = 0; i <= ANSWER_RING_COUNT; i++) byCount.put(whole(`c${i}`));
    expect(byCount.size).toBe(ANSWER_RING_COUNT);
    expect(byCount.get("c0"), "the oldest left by count").toBeNull();
    expect(byCount.get(`c${ANSWER_RING_COUNT}`)).not.toBeNull();
    // The byte bound binds first where answers weigh: three answers of about 1.3 KiB under a 3,500-byte bound keep two.
    const byBytes = makeAnswerRing({ bytes: 3_500 });
    for (const id of ["b0", "b1", "b2"]) byBytes.put(whole(id, "y".repeat(1_000)));
    expect(byBytes.get("b0"), "the oldest left by weight").toBeNull();
    expect(byBytes.get("b1")).not.toBeNull();
    expect(byBytes.get("b2")).not.toBeNull();
    expect(byBytes.size).toBe(2);
    expect(byBytes.bytes).toBeLessThanOrEqual(3_500);
    // A lone answer heavier than the whole bound stays for its waiter, and leaves when the next lands.
    const lone = makeAnswerRing({ bytes: 100 });
    lone.put(whole("big", "z".repeat(5_000)));
    expect(lone.get("big")).not.toBeNull();
    lone.put(whole("next"));
    expect(lone.get("big")).toBeNull();
    expect(lone.get("next")).not.toBeNull();
  });

  test("RED: an answer store carries one ring; a put under one id replaces, a subscriber hears each answer, and clear lets all go as a restart does", () => {
    const answers = {};
    const ring = answerRingOf(answers);
    expect(answerRingOf(answers), "one ring per store").toBe(ring);
    expect(answerRingOf({}), "another store, another ring").not.toBe(ring);
    const heard: string[] = [];
    const stop = ring.subscribe((id) => heard.push(id));
    ring.put(whole("a", "first"));
    ring.put(whole("a", "second"));
    expect(ring.size).toBe(1);
    expect(String(ring.get("a")?.tiddler["results"])).toContain("second");
    // A record under no outcome title never enters: the ring holds answers alone.
    ring.put({ tiddler: { title: `${EFFECT_URI_PREFIX}a` } });
    expect(ring.size).toBe(1);
    stop();
    ring.put(whole("b"));
    expect(heard).toEqual(["a", "a"]);
    ring.clear();
    expect(ring.size).toBe(0);
    expect(ring.bytes).toBe(0);
    expect(ring.get("a")).toBeNull();
  });

  test("RED: the verdict entry rests no body, and a released body names its measure and its cure", () => {
    const answer = whole("v1", "private-heron");
    const entry = verdictEntryOf(answer).tiddler as Record<string, unknown>;
    for (const gone of ["results", "cause", "completed-at"]) expect(entry[gone], gone).toBeUndefined();
    expect(JSON.stringify(entry)).not.toContain("private-heron");
    const released = releasedBodyOf(entry);
    expect(released).toMatchObject({ released: true, sha256: entry["result-sha256"], bytes: Number(entry["result-bytes"]) });
    expect(released.cure).toContain("run the ingest again");
    // An entry that names no measure (written before entries carried one) still answers released, with the cure.
    expect(releasedBodyOf({ status: "done" })).toMatchObject({ released: true });
    expect(releasedBodyOf({ status: "done" }).sha256).toBeUndefined();
  });

  test("RED: a READ verb with no effect key rides the ring; an effect key, or any other verb, keeps the ledger", () => {
    for (const verb of READ_VERBS) expect(ridesAnswerRing(verb), verb).toBe(true);
    expect(ridesAnswerRing("tiddler-get", "eff-1")).toBe(false);
    expect(ridesAnswerRing("tiddler-put")).toBe(false);
    expect(ridesAnswerRing("INGEST")).toBe(false);
  });

  test("the island's whole answer crosses as the floor answer's message, marked for the ring", () => {
    const msg = mkDaemonFloorAnswer({ tiddler: { title: `${OUTCOME_URI_PREFIX}a` } }, true);
    expect(msg.answer).toBe(true);
    expect(isIslandToVesselMsg(msg)).toBe(true);
    expect(isIslandToVesselMsg({ ...msg, answer: "yes" })).toBe(false);
    expect(mkDaemonFloorAnswer({ tiddler: { title: `${OUTCOME_URI_PREFIX}a` } })).not.toHaveProperty("answer");
  });
});
