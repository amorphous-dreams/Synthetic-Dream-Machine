/**
 * intent-page — `lar:///face.intent.reads` and `lar:///face.delegation.reads` DRAW ONE `intent-view` ANSWER.
 *
 *   I1  cli · mcp · tw5 · console print the same page: each intent, the standing line and the delegations
 *   I2  `target=` narrows to one intent and prints what it holds
 *   I3  the delegations card keeps the grants alone
 *   I4  `face=` naming another face refuses by code, and a face with no read cap refuses
 */
import { beforeAll, describe, expect, test } from "vitest";
import { buildIntent } from "@lararium/mesh/intent-issue";
import { ed25519SignerFromSeed, ed25519VerifyingKeyFromSeed } from "@lararium/mesh/ed25519-door";
import { faceIntentVerbs } from "@lararium/mesh/intent-verbs";
import { intentId } from "@lararium/mesh/intent-entry";
import { intentPaneModel, intentShowModel } from "@lararium/mesh/intent-view";
import { readIntentPlane } from "@lararium/mesh/intent-read";
import { makeHandLineage } from "@lararium/mesh/hand-lineage";
import { makeIntentViewReactor } from "../src/daemon-intent-tiddlers.js";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { callRig, refusalOf, stranger, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const INTENTS = "lar:///face.intent.reads";
const GRANTS = "lar:///face.delegation.reads";
const signer = async (n: number) => ({ key: await ed25519VerifyingKeyFromSeed(new Uint8Array(32).fill(n)), sign: ed25519SignerFromSeed(new Uint8Array(32).fill(n)) });
const GRANT = { cid: "grant-1", status: "standing", agent: "a".repeat(64), prefix: "tiddler-", revokedBy: null };

describe.skipIf(wikiSkip)(`the intent pages${skipNote}`, () => {
  let r: CallRig;
  let id = "";
  const page = async (card: string, params: Record<string, unknown> = {}, surface = "cli"): Promise<string> => String((await r.on(surface, card, params))["human"]);
  beforeAll(async () => {
    const group = "synthetic-face", root = await signer(9), issuer = await signer(1), executor = await signer(2), verbs = faceIntentVerbs();
    const entry = await buildIntent({ group, signer: issuer, verb: "MOVE", args: { title: "words nobody landed" }, nonce: "", audience: { mode: "pinned", atom: executor.key }, verbs });
    id = intentId(entry.body as unknown as { issuer: string; verb: string; args: unknown; nonce: string });
    const view = readIntentPlane({ group, records: [entry], verbs, standing: () => "stands",
      face: { devices: [issuer.key, executor.key], rosterCids: [], admittedAt: new Map(), lineage: makeHandLineage([{ epoch: 0, signers: [root.key], threshold: 1 }])! } });
    const show = async (target?: string) => ({ ...intentShowModel({ view, records: [entry], group, standing: "stands", devices: 2, ...(target ? { target } : {}) }), delegations: [GRANT] });
    r = await callRig({ cards: [INTENTS, GRANTS] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    r.table.register("intent-view", makeIntentViewReactor(r.engine, "intent-bag", async () => intentPaneModel(view), { show, face: () => 0 }));
    r.table.answer(INTENTS, "intent-view");
    r.table.answer(GRANTS, "intent-view");
  });

  test("I1 — every surface prints the same page", async () => {
    const said = await page(INTENTS);
    expect(said).toContain(`${id} open verb=MOVE winner=none duplicates=[] void-after-act=[] outcomes=0`);
    expect(said).toContain("standing=stands stray-answers=[] refused=[]");
    expect(said).toContain(`delegation grant-1 standing agent=${GRANT.agent} prefix=tiddler-`);
    expect(said).not.toContain("words nobody landed");
    for (const surface of ["mcp", "tw5", "console"]) expect(await page(INTENTS, {}, surface), surface).toBe(said);
  });

  test("I2 — a target narrows and prints what it holds", async () => {
    expect(await page(INTENTS, { target: id })).toContain("words nobody landed");
    expect(await page(INTENTS, { target: "no-such" })).not.toContain(id);
  });

  test("I2b — the terminal's own words bind: `intent show <id>` and `intent delegations`", async () => {
    const words = async (...line: string[]): Promise<string> => String((await r.ask({ verb: line.join(" "), words: line, params: {}, surface: "cli" }))["human"]);
    expect(await words("intent", "show", id)).toContain("words nobody landed");
    expect(await words("intent", "show")).toContain(id);
    expect(await words("intent", "delegations")).toContain("grant-1 standing");
  });

  test("I3 — the delegations card keeps the grants alone", async () => {
    expect((await page(GRANTS)).trim()).toBe(`grant-1 standing agent=${GRANT.agent} prefix=tiddler- revoked-by=none`);
  });

  test("I4 — another face refuses, and so does a face with no read", async () => {
    expect((await refusalOf(page(INTENTS, { face: "1" }))).reason).toBe("face-not-worn");
    expect(await page(INTENTS, { face: "0" })).toContain(id);
    await expect(r.on("cli", INTENTS, {}, stranger)).rejects.toThrow("cap-denied");
  });
});
