/**
 * watch-outlives-restart — a held `lares watch` whose house closes mid-ask takes the ask up again once the house answers.
 * A real verb door stands on the scratch house's own rendezvous, closes under the held call, and a second one stands there
 * with the word already landed.
 */
import { describe, expect, test, vi } from "vitest";
import { mkdirSync } from "node:fs";
import { openRepo } from "@lararium/mesh/automerge-repo";
import { MemoryBackend } from "@lararium/mesh/document-backend";
import { AutomergeDocStore } from "@lararium/mesh/automerge-doc-store";
import { CompositeStore } from "@lararium/mesh/composite-store";
import { DAEMON_BAG_ID } from "@lararium/mesh/lar-uris";
import { emptyLarDoc, type LarDoc } from "@lararium/mesh/base-doc";
import { concludeVerb } from "@lararium/mesh/verb-tiddler";
import { wikiSlotUri } from "@lararium/mesh/wiki-recipe";
import type { SessionFace } from "@lararium/mesh/session-contract";
import { claimStore } from "@lararium/node";
import { makeUdsSeat, serveUdsFront } from "../../lararium-node/src/uds-channel.js";
import { answersFor, landAnswer } from "../../lararium-node/tests/answer-fixture.js";
import { cmdWatchLine } from "../src/commands/watch-line.js";
import { larDataDir } from "../src/env.js";
import type { ParsedArgs } from "../src/parse-args.js";

const face: SessionFace = { personaGroup: "group-a", proofSubject: "proof-a", admitRef: "admit-a",
  causalRevision: "revision-a", planes: { persona: "persona-a",
    identities: "identities-a", sessions: "sessions-a", intents: "intents-a" } };

/** One standing house on the rendezvous. `answer` null holds every call; `asked` hears each call's args. */
async function raise(answer: Record<string, unknown> | null, asked: (args: unknown) => void, refuse?: string) {
  const repo = openRepo({ backend: new MemoryBackend() });
  const daemonHandle = await repo.create<LarDoc>(emptyLarDoc());
  const composite = new CompositeStore();
  composite.addLayer({ bagId: DAEMON_BAG_ID, store: new AutomergeDocStore(daemonHandle as never, DAEMON_BAG_ID), writable: true, defaultWritable: false });
  composite.addLayer({ bagId: wikiSlotUri("daemon", "personal"), store: new AutomergeDocStore(await repo.create<LarDoc>(emptyLarDoc()), wikiSlotUri("daemon", "personal")), writable: true });
  const claim = await claimStore(larDataDir(), { holder: "vessel" });
  const front = serveUdsFront({ claim });
  front.attach(makeUdsSeat({ standing: null, answers: answersFor(daemonHandle), claim, repo, switchActs: { write: async () => {} }, composedOrdinals: () => [0], wornOrdinal: () => 0,
    sessions: { anchorNow: async () => ({ kind: "place" as const, aid: "place-fixture", head: "place-head" }), open: async () => refuse !== undefined
      ? { ok: false as const, refusal: refuse }
      : { ok: true as const, supply: { face, ordinal: 0, profile: "seat", presenter: "verified-a", anchor: { kind: "place" as const, aid: "place-fixture", head: "place-head" },
          mint: (async () => ({ ok: true as const, signer: { dropped: false, drop() {} } })) as never } } },
    placeVerb: (o) => {
      asked(o.args);
      if (answer === null) return;
      landAnswer(daemonHandle, concludeVerb({ requestId: o.requestId, verb: o.verb, status: "done",
        ...(o.face !== undefined && { face: o.face }), cause: "worker", batchMode: "best-effort",
        results: { summary: { ok: true, output: answer } } }));
    } }));
  return async () => { await front.close(); await claim.release(); };
}

const args: ParsedArgs = { command: "watch", positional: [], options: {}, flags: { json: true } };
const plan = { verb: "call", args: { verb: "watch", params: { filter: "[tag[memory]]", until: "[tag[memory]]" }, surface: "cli" } };

/** Stand the line and collect what it prints. */
function listen() {
  const out: string[] = [], err: string[] = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => { out.push(String(chunk)); return true; });
  vi.spyOn(console, "error").mockImplementation((line: unknown) => { err.push(String(line)); });
  return { out, err };
}

describe("a held watch outlives a restart of the house", () => {
  test("RED: a house that closes mid-ask and comes back with the word already landed answers the watch, once", async () => {
    mkdirSync(larDataDir(), { recursive: true });
    const { out, err } = listen();
    let held!: () => void;
    const holding = new Promise<void>((resolve) => { held = resolve; });
    const down = await raise(null, () => held());
    const line = cmdWatchLine(args, plan);
    await Promise.race([holding, line.then((end) => { throw new Error(`the line ended before its house held the ask: ${String(end)}`); })]);
    await down();
    let calls = 0;
    const downAgain = await raise({ band: "ended", id: "w1", asOf: "d2" }, () => { calls++; });
    try {
      expect(await line).toBe(0);
      expect(calls).toBe(1);
      expect(out).toHaveLength(1);
      expect((JSON.parse(out[0]!) as { data: { band: string } }).data.band).toBe("ended");
      expect(err.filter((l) => l.includes("taking the ask up again"))).toHaveLength(1);
    } finally { await downAgain(); vi.restoreAllMocks(); }
  });

  test("CONTROL: a house that comes back refusing the face by its own word ends the line", async () => {
    mkdirSync(larDataDir(), { recursive: true });
    listen();
    let held!: () => void;
    const holding = new Promise<void>((resolve) => { held = resolve; });
    const down = await raise(null, () => held());
    const line = cmdWatchLine(args, plan).then(() => null, (error: unknown) => error);
    await Promise.race([holding, line.then((end) => { throw new Error(`the line ended before its house held the ask: ${String(end)}`); })]);
    await down();
    const downAgain = await raise(null, () => {}, "face-unverified");
    try { expect(await line).toMatchObject({ name: "SessionRefused", refusal: "face-unverified" }); }
    finally { await downAgain(); vi.restoreAllMocks(); }
  });
});
