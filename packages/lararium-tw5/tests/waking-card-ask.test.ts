/**
 * waking-card-ask — AT AN OPEN CHOICE THE EASIEST REACHABLE ACT READS MSG, NEVER END: the arm's card names who set its stream and
 * the whole road that asks and hears.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { wakingCardCall, type WakingRead } from "@lararium/mesh/spirit-unfold";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, wikiSkip, skipNote } from "./test-wiki.js";

const PET = "ask-fixture";
const SPIRITS = "ha.ka.ba/shrine/spirit";

describe.skipIf(wikiSkip)(`an open choice asks its setter${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => { e = await bootTestWiki({ tiddlers: [] }); });
  const render = (read: WakingRead): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, "measure", null, read)!);
  const arm = (setter?: string): string => render({ stream: { at: `lar://forge/${SPIRITS}/${PET}/a.b.c`, ...(setter === undefined ? {} : { setter }) } });

  test("the card names the setter's pet, off a hostless or an island address, with or without its stream, or off the bare name", () => {
    for (const from of [`lar:///${SPIRITS}/hearth-hand`, `lar://forge/${SPIRITS}/hearth-hand/x.y.z`, "hearth-hand"]) {
      const card = arm(from);
      expect(card).toContain("ask hearth-hand, who set this work. Send the question, your lean and why");
      expect(card).toContain("Q=$(lares msg to=hearth-hand note='<question; your lean; why>' < /dev/null | sed -n 's/^title: //p')");
      expect(card).not.toContain("SETTER");
    }
  });

  test("the wait hears a reply to its own question alone, never the delivery record that names the question too", () => {
    expect(arm(`lar:///${SPIRITS}/hearth-hand`)).toContain(`F="[all[tiddlers]has[stream]has[note]contains:caused-by[$Q]]"; lares watch filter="$F" until="$F" < /dev/null`);
    const question = "lar:///question", reply = `lar:///${SPIRITS}/${PET}/msg/hear/reply`;
    e.wiki.addTiddler({ title: "lar:///old-copy", "caused-by": question, note: "copy" });
    e.wiki.addTiddler({ title: reply, stream: "hearth-hand", note: "answer", "caused-by": question });
    expect(e.wiki.filterTiddlers(`[all[tiddlers]has[stream]has[note]contains:caused-by[${question}]]`)).toEqual([reply]);
  });

  test("a stream placement alone signed, or none did, asks the pet its orders name", () => {
    for (const card of [arm(), arm("lar:///ha.ka.ba/lararium/kilo/placement"), arm("hand")]) {
      expect(card).toContain("ask the pet your orders name, SETTER below.");
      expect(card).toContain("lares msg to=SETTER note=");
    }
  });

  test("a bearing whose newest breath reads ah shows those words to whoever opens it; an unbreathed or a rested one says nothing", () => {
    const stream = `lar:///${SPIRITS}/${PET}/held.bearing.speaks`, says = "this bearing already breathes";
    const wake = (): string => render({ stream: { at: stream } });
    const breathe = (h: string, breath: string, created: string, text: string) => e.wiki.addTiddler({ title: `${stream}/ah/${h}`, bearing: "held.bearing.speaks", breath, created, text });
    expect(wake()).not.toContain(says);
    breathe("a1", "ah", "20261224010000000", "the older step");
    breathe("a2", "ah", "20261224020000000", "the newest step\nand its detail");
    expect(wake()).toContain(`${says}; its last ah: the newest step\n`);
    expect(wake()).not.toContain("the older step\nIf you wrote");
    breathe("a3", "hum", "20261224030000000", "the stream rests");
    expect(wake()).not.toContain(says);
  });

  test("the familiar's card leaves the road out: it asks its operator in the chat", () => {
    expect(render({ seat: "familiar" })).not.toContain("A choice your orders leave open");
  });
});
