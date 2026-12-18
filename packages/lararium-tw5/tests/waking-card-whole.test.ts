/**
 * waking-card-whole — a waking stream arrives whole (goalpost 3): the card inlines the open acts om read off the shrine's work slot, names
 * each partner entry's author where no writer stands, speaks the holders and the affordances its acts call for, and gives a pet
 * with no record the same card with empty-state lines naming each next move.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { WAKING_CARD_URI, wakingCardCall, type WakingRead } from "@lararium/mesh/spirit-unfold";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { STREAM_STAGE } from "../src/msg-log.js";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
const SEAT_STAGE = stageTitleOf("seat/");
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, REPO, wikiSkip, skipNote } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const PET = "whole-fixture";
const BARE = "bare-fixture";
const WORK = `lar:///ha.ka.ba/shrine/spirit/${PET}/course`;
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const API = "lar:///ha.ka.ba/lares/api";
const canon = (path: string, title: string): Rec[] => memeticWikitextDeserializer(readFileSync(`${REPO}bags/lares/${path}`, "utf8"), { title }) as Rec[];
/** An entry as a stream lands one, with no writer field: the stream and the seat name who spoke. */
const anon = (h8: string, fields: Rec): Rec => ({ title: `${STREAM_STAGE}${PET}-${h8}-beat`, text: "", ...fields });

describe.skipIf(wikiSkip)(`a waking stream arrives whole${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI),
      ...canon("ha.ka.ba/lares/api/pono/weave.mem", "lar:///ha.ka.ba/lares/api/pono/weave"),
      ...canon("ha.ka.ba/lares/api/pono/working-procedures.mem", "lar:///ha.ka.ba/lares/api/pono/working-procedures"),
      { title: SHRINE, text: "! a shrine holding no cap" },
      { title: WORK, text: "Acts: (1) read lar:///engine.record.reads, then land it; (2) true the card." },
      { title: "lar:///engine.record.reads", tags: API, text: "" },
      { title: "lar:///engine.never.named", tags: API, text: "" },
      // The cursor record names its reader apart from the stream (filters/stream reads `holder`), so the stream's own anon beat reads as a partner's.
      { title: `${SEAT_STAGE}${PET}/${PET}`, holder: `${PET}:reader`, text: "" },
      anon("00000001", { stream: PET, seat: "claude-cli", note: "claims: a thing" }),
      anon("00000002", { stream: "partner", seat: "codex", note: "a partner beat with no writer", prev: `${STREAM_STAGE}${PET}-00000001-beat` }),
    ] });
  }, 60_000);
  const render = (pet: string, aperture: Parameters<typeof wakingCardCall>[1], read?: WakingRead): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(pet, aperture, null, read)!);
  const READ: WakingRead = { acts: "(1) read lar:///engine.record.reads, then land it\n(2) true the card", scan: "read lar:///engine.record.reads, then land it\ntrue the card" };

  test("RED: the open acts om read inline in the card, each as its own line", () => {
    const card = render(PET, "measure", READ);
    expect(card).toContain(`its open acts in the streams under lar:///ha.ka.ba/shrine/spirit/${PET}/, each breathing its one act by its bearing:\n(1) read lar:///engine.record.reads, then land it\n(2) true the card`);
    expect(card).not.toContain("The intent drives: read its streams");
  });

  test("RED: the affordances the inlined acts call for reach the card, and a carrier no act names stays out", () => {
    const card = render(PET, "measure", READ);
    expect(card).toContain("Affordances the open acts call for");
    expect(card).toContain("lares get title=lar:///engine.record.reads aperture=measure");
    expect(card).not.toContain("lar:///engine.never.named");
    expect(render(PET, "pulse")).not.toContain("Affordances the open acts call for");
  });

  test("RED: comms ride the ewer: the card polls no stream-stage entry, and names the road a body hears by", () => {
    const card = render(PET, "measure", READ);
    expect(card).toContain("Comms ride Iris's ewer");
    expect(card).not.toContain("claims: a thing");
    expect(card).not.toContain("a partner beat with no writer");
  });

  test("RED: a stack holding no cap says so and names the move that strings one", () => {
    const card = render(PET, "measure", READ);
    expect(card).toContain(`The stack it holds:\n* nothing set yet; string a cap with lares spirit ah ${PET} slot='#/has' add='<a.b.c> <value>'`);
  });

  test("RED: a pet with no record reads the same card, its work, stack and comms each naming the next move", () => {
    const card = render(BARE, "measure");
    expect(card).toContain(`Waking card ~ ${BARE} at measure`);
    expect(card).toContain(`No stream stands in ${BARE}'s shrine yet: an owed act rides # owed · <words> in its #/intent, and kilo places it.`);
    expect(card).toContain("The stack it holds:\n* nothing set yet");
    expect(card).toContain(`Your circle: ${BARE} holds one circle`);
    expect(card).toContain(`lares spirit hum ${BARE} bearing=<bearing> <<'EOF'`);
  });

  test("RED: a narrower weave folds the weave's slots alone and keeps the acts and the holders whole", () => {
    const whole = render(PET, "measure", READ);
    const folded = render(PET, "measure", { ...READ, weave: "pulse" });
    expect(folded.length).toBeLessThan(whole.length);
    // a folded weave slot carries its heading and first line; its body stays folded
    expect(folded).toContain("The Weave ~ how streams move through one Spirit · ");
    expect(folded).not.toContain("A Spirit's shrine holds its intent");
    expect(folded).toContain("(1) read lar:///engine.record.reads, then land it");
    expect(folded).toContain("The stack it holds:");
  });

  test("RED: a value holding quotes rides the acts attribute without breaking the call", () => {
    const card = render(PET, "measure", { acts: '(1) say """hi""" then stop' });
    expect(card).toContain('(1) say ""hi"" then stop');
  });

  test("RED: holder entries om read ride in as a parameter and print by name, the wiki's record unread, no value", () => {
    const card = render(BARE, "measure", { holders: "* lane.holds (instance) set\n* mandate.offers (door) set" });
    expect(card).toContain("The stack it holds:\n* lane.holds (instance) set\n* mandate.offers (door) set");
    expect(card).not.toContain("nothing set yet");
  });
});
