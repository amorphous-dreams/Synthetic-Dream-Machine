/**
 * THE WIKI DOOR'S DELETE AT OLDER HEADS (live on f0b9f00086: a delete over a newer edit retracted and the words left). This drives the
 * CLI's own args (`title`, `base=heads:…`, no bag) through the verbs over a real engine, shore and Automerge layers.
 */
import { describe, expect, test } from "vitest";
import { shoreRig, workingBag, turns, storeDeleted, storeText } from "./wiki-shore-rig.js";
import { seatShore } from "../src/island-recipe.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { makeTiddlerDeleteReactor, makeTiddlerPutReactor, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { wikiSkip, skipNote } from "./test-wiki.js";

const ctx = (): VerbContext => ({ daemon: {} as CompositeStore, invocation: { requestId: "r1" } as VerbContext["invocation"], cap: async () => ({ ok: true }) });

describe.skipIf(wikiSkip)(`the wiki door's delete at older heads${skipNote}`, () => {
  test("a delete naming the heads a meme/tiddler was read at raises the kāpae over the newer words and says whose edit it covered", async () => {
    const r = await shoreRig();
    seatShore(r.engine, r.adaptor);
    await r.adaptor.armSeedCheckpoint();
    const opts = { composite: r.composite, tw5: r.engine } as unknown as TiddlerVerbOptions;
    const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)(args, ctx());
    const del = (args: Record<string, unknown>) => makeTiddlerDeleteReactor(opts)(args, ctx());
    const title = "lar:///notes/iris-walk-y";
    await put({ title, text: "old words", create: true });
    await r.adaptor.landingIdle();
    // The base a `get` hands back once the write has landed.
    const read = `heads:${r.working.headsNow()!.join(",")}`;
    await put({ title, text: "newer words" });
    await r.adaptor.landingIdle();
    expect(storeText(r, workingBag, title)).toBe("newer words");
    const answer = await del({ title, base: read });
    await r.adaptor.landingIdle();
    await turns(2);
    expect(storeDeleted(r, workingBag, title), "the mark rises over the newer words").toBe(true);
    expect(String(r.doc(workingBag).tiddlers[title]?.tiddler.text)).toBe("newer words");
    expect(answer, "the answer names whose edit the mark covered").toMatchObject({ decision: "removed", tombstoned: [title], retracted: [], covered: { named: [{ title }] } });
    await r.stop();
  }, 60_000);
});
