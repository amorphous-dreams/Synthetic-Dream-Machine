/**
 * household-ingest-lands-canon.test — A HOUSEHOLD'S DISK WAVE LANDS IN ITS CANON FROM THE FACE IT WEARS (work/canon-live).
 *
 * The operator's ruling (2026-11-28, disk as replica, fork 1) lets a household's checkout wave (INGEST) land in house canon from
 * whichever face the one operator wears; `requireKahuReach` already answers so. Yet the action door then asks the destination's
 * `admin` cap, and the vessel's verifier (`withKahuReach`) refuses `admin` on house canon to any hand outside the Kahu cabal, so
 * under h1 (joined without admission) every new carrier the checkout held refused `cap-denied` and the worn face's live canon
 * never took it: the weave answered not-found.
 *
 * RED: a household's INGEST into house canon lands from a face outside the cabal, under a verifier that refuses that face's admin.
 * CONTROL: a shared tier refuses the same wave (`kahu-reach`); a household's LOAD into house canon still refuses by name.
 */
import { describe, test, expect } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { bagUri } from "@lararium/mesh/lar-uris";
import { isVerbRefusal } from "@lararium/mesh/verb-refusal";
import { isHouseCanonBag, seatHouseCanon, houseCanonSlugsSeated, houseCanonSource } from "@lararium/mesh/kahu-canon-reach";
import { type Verb } from "@lararium/mesh/verb-tiddler";
import { makeActionReactorFor } from "../src/action-handler.js";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import { householdHand, strangerHand } from "../../lararium-mesh/tests/kahu-reach-fixture.js";

const LARES = bagUri("lares");
const URI = "lar:///ha.ka.ba/lares/api/pono/weave-red";
const meme = `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n` +
  `\`\`\`toml meta\nuri-path = "ha.ka.ba/lares/api/pono/weave-red"\n\`\`\`\n\nthe weave\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

/** The verifier a face outside the cabal meets: `admin` on house canon refuses, as `withKahuReach` answers it. */
const capOutsideCabal = async (access: string, bag: string) =>
  access === "admin" && isHouseCanonBag(bag) ? { ok: false, reason: "kahu-reach: house canon takes a hand in the Kahu cabal (joined-without-admission)" } : { ok: true };
/** The verifier a face this vessel lit meets (work/edit-not-publish): `admin` on house canon answers the household edit cap. */
const capHousehold = async (access: string, bag: string) =>
  access === "admin" && isHouseCanonBag(bag) ? { ok: true, reason: "household-edit" } : { ok: true };

const GRANT = [{ bagId: LARES, mirrorRoot: "/workspace/bags/lares", scope: "canon" }];

async function wave(verb: "INGEST" | "LOAD", diskMirrors?: { bagId: string; mirrorRoot: string; scope: string }[], sourceUri = "/workspace/bags/lares/ha.ka.ba/lares/api/pono/weave-red.mem", household = false) {
  const composite = new CompositeStore();
  const store = new MemoryTiddlerStore();
  composite.addLayer({ bagId: LARES, store, writable: true, defaultWritable: true });
  const invocation = { requestId: "r", title: "t", action: verb, args: {}, targets: [], batchMode: "best-effort", status: "pending", requestedBy: "h1", requestedAt: "" } as unknown as Verb;
  const ctx = { daemon: composite, invocation, cap: household ? capHousehold : capOutsideCabal } as unknown as VerbContext;
  const args = verb === "INGEST"
    ? { "source-uri": sourceUri, "to-bag": LARES, "change-id": "c1", writer: "disk", carriers: [{ uri: URI, text: meme, diskHash: "sha256:00", syncedHash: null }] }
    : { title: URI, "to-bag": LARES, "change-id": "c1" };
  const run = makeActionReactorFor(verb, { composite, kahuReach: household ? await householdHand() : await strangerHand("joined-without-admission"), ...(diskMirrors ? { diskMirrors } : {}) });
  try { await run(args, ctx); return { store, refusal: null as string | null }; }
  catch (e) { return { store, refusal: isVerbRefusal(e) ? e.reason : `(${e instanceof Error ? e.message : String(e)})` }; }
}

describe("a household's disk wave lands in its canon from the face it wears (work/canon-live)", () => {
  const seated = houseCanonSlugsSeated();

  // EDIT PARTS FROM PUBLISH (work/edit-not-publish): the household edit cap carries the wave a grant list once carried alone.
  test("RED: canon-live's grant-list bridge burns: a face outside the household refuses, a granted mirror notwithstanding", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true });
      const { store, refusal } = await wave("INGEST", GRANT);
      expect(refusal).toBe("kahu-reach");
      expect(await store.get(URI)).toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  test("a household face's INGEST into house canon lands under a grant list, past a verifier answering the household edit cap", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true });
      const { store, refusal } = await wave("INGEST", GRANT, undefined, true);
      expect(refusal).toBeNull();
      expect(await store.get(URI)).not.toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  test("a stranger's INGEST with no disk grant and no seated source refuses, and lands nothing", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true });
      const { store, refusal } = await wave("INGEST");
      expect(refusal).toBe("kahu-reach");
      expect(await store.get(URI)).toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  // THE DAEMON ISLAND'S ROAD (the checkout watch and `vessel lay` both submit there): its action reactors carry no disk grant list,
  // so the household's own seated checkout (`seatHouseCanon` `source`, handed to every island) grants the wave instead.
  test("RED: the seat records the household's checkout source, and a shared tier records none", () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true, source: "/workspace/bags" });
      expect(houseCanonSource()).toBe("/workspace/bags");
      seatHouseCanon([...seated, "lares"], { source: "/workspace/bags" });
      expect(houseCanonSource()).toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  test("RED: with no grant list, a household's INGEST lands where its source rests under the seated checkout's own holding", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true, source: "/workspace/bags" });
      const { store, refusal } = await wave("INGEST");
      expect(refusal).toBeNull();
      expect(await store.get(URI)).not.toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  test("RED: with no grant list, a source outside the seated holding meets the gate and lands nothing", async () => {
    try {
      seatHouseCanon([...seated, "lares", "sdm"], { household: true, source: "/workspace/bags" });
      for (const source of ["/workspace/bags/sdm/ha.ka.ba/x.mem", "/elsewhere/bags/lares/x.mem", "/workspace/bags/lares/../../x.mem", "/workspace/bags/lares-twin/x.mem"]) {
        const { store, refusal } = await wave("INGEST", undefined, source);
        expect(refusal, source).toBe("kahu-reach");
        expect(await store.get(URI)).toBeNull();
      }
    } finally { seatHouseCanon(seated); }
  });

  test("CONTROL: a shared tier refuses the same wave by the Kahu predicate, and lands nothing", async () => {
    try {
      seatHouseCanon([...seated, "lares"]);
      const { store, refusal } = await wave("INGEST");
      expect(refusal).toBe("kahu-reach");
      expect(await store.get(URI)).toBeNull();
    } finally { seatHouseCanon(seated); }
  });

  test("CONTROL: a household's LOAD into house canon still refuses, and lands nothing", async () => {
    try {
      seatHouseCanon([...seated, "lares"], { household: true });
      const { store, refusal } = await wave("LOAD");
      expect(refusal).not.toBeNull();
      expect(await store.get(URI)).toBeNull();
    } finally { seatHouseCanon(seated); }
  });
});
