/**
 * AN OUTCOME AND ITS EFFECT INDEX RIDE THE ANSWER STORE.
 *
 * Placement decides residency: a verb's outcome record and the effect index entry that names it wait in the realm's answer
 * store (`answer-home`): memory alone, no document, no recipe and no mirror, so neither reaches a projected layer. The daemon wiki's working slot (mirrored at `wikis/daemon-<F>`) and the daemon document rest neither.
 *
 * Control: the outcome's own content (status, results) stands unchanged.
 */
import { answerRingOf, answerStore } from "@lararium/mesh/answer-home";
import { describe, expect, test } from "vitest";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { ANSWER_HOME_ID, DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { OUTCOME_URI_PREFIX, concludeVerb, type Verb } from "@lararium/mesh/verb-tiddler";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import { MemoryTiddlerStore } from "../src/memory-store.js";
import { writeOutcome, EFFECT_URI_PREFIX } from "../src/verb-vm.js";

describe("an outcome and its effect index ride the answer store", () => {
  test("the outcome builder titles the outcome under the answer home", () => {
    const record = concludeVerb({ requestId: "r1", verb: "LOAD", status: "done", cause: "", batchMode: "best-effort", results: { a: { ok: true } as never } });
    expect(record.tiddler.title).toBe(`${OUTCOME_URI_PREFIX}r1`);
    expect(record.tiddler.title.startsWith(`${ANSWER_HOME_ID}/outcomes/`)).toBe(true);
    expect(record.tiddler["status"], "CONTROL: the outcome's content stands").toBe("done");
    expect(JSON.parse(String(record.tiddler["results"]))).toEqual({ a: { ok: true } });
  });

  test("a written outcome and its effect index entry land in the answer store alone; the working slot and the daemon bag hold neither", async () => {
    const working = wikiSlotUri("daemon", "working");
    const daemonBag = new MemoryTiddlerStore(DAEMON_BAG_ID);
    const slot = new MemoryTiddlerStore(working);
    const daemon = new CompositeStore();
    daemon.addLayer({ bagId: DAEMON_BAG_ID, store: daemonBag, writable: true });
    daemon.addLayer({ bagId: working, store: slot, writable: true, defaultWritable: true });
    const control = answerStore();
    const invocation = {
      requestId: "r3", title: "lar:///lararium.local.vm/verbs/r3", action: "LOAD", args: {}, targets: [], batchMode: "best-effort",
      status: "pending", requestedBy: "operator", requestedAt: "2026-10-12T00:00:00Z", effectKey: "effect-key-3",
    } as unknown as Verb;
    await writeOutcome(control, { invocation, status: "done", result: { body: "private-heron" } });
    expect(await control.get(`${OUTCOME_URI_PREFIX}r3`), "the outcome rides the answer store").not.toBeNull();
    const index = await control.get(`${EFFECT_URI_PREFIX}effect-key-3`);
    expect(index, "the effect index rides the answer store").not.toBeNull();
    expect(index?.tiddler["request-id"], "CONTROL: the entry still names its attempt").toBe("r3");
    expect(await slot.listVisible(), "the mirrored working slot rests neither").toEqual([]);
    expect(await daemonBag.listVisible(), "the daemon document rests neither").toEqual([]);
    // THE ENTRY HOLDS THE VERDICT ALONE (the ledger diet): no body in the answer store, the whole answer in the ring.
    const entry = (await control.get(`${OUTCOME_URI_PREFIX}r3`))?.tiddler as Record<string, unknown>;
    expect(entry["results"]).toBeUndefined();
    expect(JSON.stringify(entry)).not.toContain("private-heron");
    expect(typeof entry["result-sha256"]).toBe("string");
    expect(JSON.parse(String(answerRingOf(control).get("r3")?.tiddler["results"]))).toEqual({ summary: { ok: true, output: { body: "private-heron" } } });
  });
});
