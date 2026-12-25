/**
 * THE WIKI DOOR'S DELETE AT OLDER HEADS (live on f0b9f00086: a delete over a newer edit retracted and the words left). This drives the
 * CLI's own args (`title`, `base=heads:…`, no bag) through the verbs over a real engine, shore and Automerge layers. The base comes
 * from the put's own answer, which names the heads after its write; `covered` names the heads where the newer words last stood, and a
 * get at those heads reads them back.
 */
import { describe, expect, test } from "vitest";
import { shoreRig, workingBag, turns, storeDeleted, storeText } from "./wiki-shore-rig.js";
import { seatShore } from "../src/island-recipe.js";
import type { VerbContext } from "../src/verb-dispatcher.js";
import type { CompositeStore } from "@lararium/mesh/composite-store";
import { makeTiddlerDeleteReactor, makeTiddlerGetReactor, makeTiddlerPutReactor, type CoveredWords, type TiddlerVerbOptions } from "../src/tiddler-verbs.js";
import { coveredMsgOf, makeMsgReactor } from "../src/msg-verbs.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { shrineMsgTitle, shrineOf } from "../src/msg-wire.js";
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
    const get = (args: Record<string, unknown>) => makeTiddlerGetReactor(opts)(args, ctx());
    const title = "lar:///notes/iris-walk-y";
    const read = String((await put({ title, text: "old words", create: true }))["base"]);
    expect(read, "the put's base names the heads after its own write").toBe(`heads:${r.working.headsNow()!.join(",")}`);
    await put({ title, text: "newer words" });
    await r.adaptor.landingIdle();
    expect(storeText(r, workingBag, title)).toBe("newer words");
    const answer = await del({ title, base: read });
    await r.adaptor.landingIdle();
    await turns(2);
    expect(storeDeleted(r, workingBag, title), "the mark rises over the newer words").toBe(true);
    expect(String(r.doc(workingBag).tiddlers[title]?.tiddler.text)).toBe("newer words");
    expect(answer, "the answer names whose edit the mark covered").toMatchObject({ decision: "removed", tombstoned: [title], retracted: [], covered: { named: [{ title }] } });
    const { at, words } = answer["covered"] as { at: string; words: string };
    expect(words).toBe(`set aside over another hand's newer edit; those words stay in history: lares get title="${title}" at=${at}`);
    const back = await get({ title, at, aperture: "arc" });
    expect((back["tiddler"] as { fields: Record<string, string> }).fields["text"], "a get at the covered heads reads the newer words").toBe("newer words");
    await expect(get({ title, at: "heads:00" }), "heads the layer never held refuse").rejects.toThrow(/read-at-unheld/);
    await r.stop();
  });
  test("a put at heads read before the page left says the page stands empty and names the draft that keeps its words", async () => {
    const r = await shoreRig();
    seatShore(r.engine, r.adaptor);
    await r.adaptor.armSeedCheckpoint();
    const opts = { composite: r.composite, tw5: r.engine } as unknown as TiddlerVerbOptions;
    const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)(args, ctx());
    const title = "lar:///notes/iris-swept-ask";
    const read = String((await put({ title, text: "the first ask", create: true }))["base"]);
    await makeTiddlerDeleteReactor(opts)({ title }, ctx());
    await r.adaptor.landingIdle();
    expect(r.engine.wiki.tiddlerExists(title)).toBe(false);
    const answer = await put({ title, text: "the second ask", base: read });
    await r.adaptor.landingIdle();
    const draft = r.engine.wiki.filterTiddlers("[all[tiddlers]has[draft.of]]").find((t) => r.engine.wiki.getTiddler(t)?.fields["draft.of"] === title);
    expect(r.engine.wiki.getTiddler(draft ?? "")?.fields["text"], "the draft keeps the words").toBe("the second ask");
    expect(r.engine.wiki.tiddlerExists(title), "the page stays gone").toBe(false);
    expect(answer).toMatchObject({ decision: "put", created: false, draft });
    expect(answer["note"]).toContain("stands empty");
    await r.stop();
  });
  test("a covering tells its face: the vower's msg lands over kilo's own wire pass at the covered face's shrine, naming the title and the heads, and the heads read the words back", async () => {
    const r = await shoreRig();
    seatShore(r.engine, r.adaptor);
    await r.adaptor.armSeedCheckpoint();
    const opts = { composite: r.composite, tw5: r.engine } as unknown as TiddlerVerbOptions;
    const put = (args: Record<string, unknown>) => makeTiddlerPutReactor(opts)(args, ctx());
    const title = "lar:///notes/iris-covered-tells";
    const read = String((await put({ title, text: "old words", create: true }))["base"]);
    await put({ title, text: "the engineer's newer words" });
    await r.adaptor.landingIdle();
    const covered = (await makeTiddlerDeleteReactor(opts)({ title, base: read }, ctx()))["covered"] as CoveredWords;
    await r.adaptor.landingIdle();
    // THE WIRE STANDS OVER THE REAL WIKI; the msg door writes the entry alone, kilo's pass lands the addressee's msg.
    standKilo(r.engine.wiki as unknown as KiloTw5Wiki, { triad: () => true, wires: () => undefined });
    const sent = await makeMsgReactor(opts)(coveredMsgOf("steward", "engineer", title, covered)!, ctx());
    await r.adaptor.landingIdle();
    await turns(4);
    const at = shrineMsgTitle("engineer", shrineOf("steward"), String(sent["title"]));
    const heard = r.engine.wiki.getTiddler(at)?.getFieldStrings();
    expect(heard, `the msg stands at ${at}`).toMatchObject({ "msg-to": shrineOf("engineer"), listenable: "msg", subscribable: "hear" });
    expect(heard?.["note"]).toContain(title);
    expect(heard?.["note"]).toContain(`at=${covered.at}`);
    const back = await makeTiddlerGetReactor(opts)({ title, at: covered.at, aperture: "arc" }, ctx());
    expect((back["tiddler"] as { fields: Record<string, string> }).fields["text"], "the heads the msg names read the words back").toBe("the engineer's newer words");
    await r.stop();
  });
});
