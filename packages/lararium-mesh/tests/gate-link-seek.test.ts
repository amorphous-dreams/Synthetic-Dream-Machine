/** A caller says whom it seeks; a vessel with several homes answers with one key and never lists the rest. */
import { describe, expect, test } from "vitest";
import { utf8Bytes } from "../src/crypto.js";
import { HIVE_KEY_SESSION_KIND, HIVE_SEEK_SESSION_KIND, linkOverGate, type LinkHome } from "../src/gate-link.js";
import type { GateSessionChannel } from "../src/gate-session-channel.js";
import { mkLarSessionMsg, type LarSessionMsg } from "../src/leaf-presentation.js";
import { wireKey } from "../src/proven-wire.js";
import { heardBackend } from "./gate-dial-fixture.js";

type Said = Awaited<ReturnType<GateSessionChannel["recv"]>>;
/** The two ends of an open channel, and every session message the second end put on it. */
function channels(): { ends: [GateSessionChannel, GateSessionChannel]; answered: LarSessionMsg[] } {
  const sides = [0, 1].map(() => ({ held: [] as Said[], waits: [] as ((said: Said) => void)[], shut: false }));
  const answered: LarSessionMsg[] = [];
  const give = (at: number, said: Said): void => { const wait = sides[at]!.waits.shift(); if (wait) wait(said); else sides[at]!.held.push(said); };
  const close = (): void => { for (const at of [0, 1]) if (!sides[at]!.shut) { sides[at]!.shut = true; give(at, null); } };
  const end = (at: number): GateSessionChannel => ({
    get state() { return sides[at]!.shut ? "closed" as const : "open" as const; }, closedBy: null, close,
    send: (kind, bytes) => {
      if (at === 1 && kind === "session") answered.push(JSON.parse(new TextDecoder().decode(bytes)) as LarSessionMsg);
      give(1 - at, { kind, messageId: 0, bytes: Uint8Array.from(bytes) });
    },
    recv: () => sides[at]!.held.length > 0 ? Promise.resolve(sides[at]!.held.shift()!) : new Promise((resolve) => { sides[at]!.waits.push(resolve); }),
  });
  return { ends: [end(0), end(1)], answered };
}

const key = (seed: number) => wireKey(new Uint8Array(32).fill(seed));
const home = (seed: number): LinkHome & { backend: ReturnType<typeof heardBackend> } => ({ key: key(seed), backend: heardBackend() });
const fault = (where: string, error: unknown): void => { throw new Error(where, { cause: error }); };
const PLACE = 81, ONE = 82, TWO = 83, CALLER = 84;

/** Link one caller to an answering end of three homes; answers what the answering end said and which home took the link. */
async function meet(seeks: readonly string[] | null, raw?: unknown) {
  const { ends, answered } = channels(), homes = [home(PLACE), home(ONE), home(TWO)];
  const answerer = linkOverGate(ends[1], "answerer", { homes: () => homes, fault });
  let caller;
  if (seeks !== null) caller = linkOverGate(ends[0], "caller", { ...home(CALLER), seeks: () => seeks, fault });
  else ends[0].send("session", utf8Bytes(JSON.stringify(mkLarSessionMsg(HIVE_SEEK_SESSION_KIND, raw))));
  await expect.poll(() => answered.length).toBe(1);
  if (caller) await expect.poll(() => answerer.peer && caller.peer).toBeTruthy();
  ends[0].close();
  await answerer.ended;
  return { answered, homes, callerPeer: caller?.peer ?? null };
}

describe("a caller seeks one home", () => {
  const cases: [string, readonly string[], number][] = [
    ["a sought face home answers with its key", [key(TWO).id], TWO],
    ["a sought key among strangers answers with its home", [key(99).id, key(ONE).id], ONE],
    ["an unknown seeker gets the place", [key(99).id], PLACE],
    ["a caller that seeks nobody gets the place", [], PLACE],
  ];
  test.each(cases)("%s", async (_name, seeks, seed) => {
    const met = await meet(seeks);
    expect(met.callerPeer).toBe(key(seed).id);
    // One message, one key: no other home's key crosses in any form.
    expect(met.answered.map(({ kind, body }) => ({ kind, body }))).toEqual([{ kind: HIVE_KEY_SESSION_KIND, body: { key: key(seed).id } }]);
    expect(met.homes.map((h) => h.backend.links.length)).toEqual([PLACE, ONE, TWO].map((at) => at === seed ? 1 : 0));
    expect(met.homes.map((h) => h.backend.let.length)).toEqual([PLACE, ONE, TWO].map((at) => at === seed ? 1 : 0));
  });

  test.each([
    ["no body", null],
    ["a short nonce", { nonce: "ab", seeks: [] }],
    ["seeks that name no list", { nonce: "ab".repeat(32), seeks: key(ONE).id }],
    ["a digest that reads as none", { nonce: "ab".repeat(32), seeks: ["zz"] }],
    ["a bare key in place of its digest", { nonce: "ab".repeat(32), seeks: [key(ONE).id] }],
  ])("a seek with %s gets the place", async (_name, raw) => {
    const met = await meet(null, raw);
    expect(met.answered.map(({ body }) => body)).toEqual([{ key: key(PLACE).id }]);
  });
});
