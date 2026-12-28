/** `lar:///engine.unbound.lists` draws the mints no binding names off the records the daemon wiki holds, on every surface alike. */
import { beforeAll, describe, expect, test } from "vitest";
import { makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { DAEMON, callRig, refusalOf, type CallRig } from "./door-rig.js";
import { skipNote, wikiSkip } from "./test-wiki.js";

const CARD = "lar:///engine.unbound.lists", ROOM = "lar:///ha.ka.ba/bags/persona/draft-bindings";
const mint = (fingerprint: string, doc: string) => ({ title: `${ROOM}-minted/${fingerprint}/${doc}`, text: `automerge:${doc}`, kind: "binding-mint", "binding-kind": "draft-binding", fingerprint });
const bound = (face: string, fingerprint: string, doc: string) => ({ title: `${ROOM}/${face}/${fingerprint}`, text: `automerge:${doc}`, kind: "draft-binding", fingerprint });

describe.skipIf(wikiSkip)(`the unbound page${skipNote}`, () => {
  let r: CallRig;
  const said = async (params: Record<string, unknown> = {}, surface = "mcp"): Promise<string> => String((await r.on(surface, CARD, params))["human"]);
  beforeAll(async () => {
    r = await callRig({ cards: [CARD] });
    r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    await r.seat(DAEMON, mint("fa", "kept"), bound("face-one", "fa", "kept"));
    expect(await said()).toBe("no minted document stands outside a binding");
    // A second mint of the same fingerprint, its binding naming another document; and a mint no binding answers at all.
    await r.seat(DAEMON, mint("fa", "raced"), mint("fb", "lost"));
  });

  test("a mint whose document no binding repeats reads; a bound one stays out", async () => {
    for (const surface of ["cli", "mcp", "console", "tw5"]) {
      expect((await said({}, surface)).split("\n").map((line) => line.trimEnd())).toEqual([
        "2 minted document(s) no binding names:",
        "  draft-binding  fa  automerge:raced",
        "  draft-binding  fb  automerge:lost",
      ]);
    }
  });

  test("a page past its limit says how many it left, and no caller names another wiki", async () => {
    const page = await said({ limit: 1 });
    expect(page).not.toContain("automerge:lost");
    expect(page).toContain("1 more stand unshown");
    expect((await refusalOf(r.on("mcp", CARD, { recipe: "herm" }))).reason).toBe("recipe-unspoken");
  });
});
