/**
 * waking-card — om's brief assembles itself from the house (lar:///ha.ka.ba/kahua/memory/work/waking-card): the canon template
 * lar:///ha.ka.ba/lares/templates/waking-card composes eight pattern integrities from transclusions and procedure calls, and a
 * wiki renders it for a Spirit's stream, folding each integrity by the wake's aperture.
 *
 * The suite boots a test wiki holding the canon template, the weave and working-procedures as they rest in bags/lares, plus a
 * fixture Spirit: its shrine (with a #/grant), its work record (with #/open-acts), its seat card, and a stream whose partner
 * beats carry one finding the stream has not answered. It reads the render `wiki-render` gives the call om sends.
 *
 * Meme: lar:///ha.ka.ba/lares/templates/waking-card
 */
import { describe, test, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { stampCarrier } from "@lararium/memetic-frame";
import { WAKING_CARD_URI, WEAVE_OPEN, UNFOLD_RANKS, wakingCardCall } from "@lararium/mesh/spirit-unfold";
import { memeticWikitextDeserializer } from "../src/deserializer.js";
import { normalizeMemeSource } from "../src/meme-normalize.js";
import { STREAM_STAGE } from "../src/stream-entries.js";
import { SEAT_STAGE } from "../src/stream-hearing.js";
import { TW5Engine } from "../src/tw5-vm.js";
import { bootTestWiki, GLOBAL_IMPORT, REPO, wikiSkip, skipNote } from "./test-wiki.js";

type Rec = Record<string, string | string[]>;
const PET = "card-fixture";
const SHRINE = `lar:///ha.ka.ba/shrine/spirit/${PET}`;
const WORK = `lar:///ha.ka.ba/kahua/memory/work/${PET}`;
const SEAT = `${SEAT_STAGE}${PET}/1`;
const AFFORDANCE = "lar:///ha.ka.ba/lares/api/pono/affordance";
const WAVE = "github.com/amorphous-dreams/Synthetic-Dream-Machine@develop";

/** A carrier as the house lands one: the frame, the meta, the slots, normalized and stamped. */
function carrier(title: string, slots: ReadonlyArray<[slot: string, body: string]>): Rec[] {
  const path = title.slice("lar:///".length);
  const body = slots.map(([slot, words]) => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`).join("\n\n");
  const raw = `<<!DOCTYPE type=\`memetic-wikitext+tiddlywiki\` spec=\`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext\`>>\n\n<<^ code=\`&#x0001;\` from=\`?\` to=\`${title}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\ntitle     = "${title}"\ntype      = "text/memetic-wikitext+tiddlywiki"\nuri-path  = "${path}"\n\`\`\`\n\n${body}\n\n<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
  return memeticWikitextDeserializer(stampCarrier(normalizeMemeSource(raw).text), { title }) as Rec[];
}
/** A canon meme as it rests in bags/lares. */
const canon = (path: string, title: string): Rec[] => memeticWikitextDeserializer(readFileSync(`${REPO}bags/lares/${path}`, "utf8"), { title }) as Rec[];

const entry = (h8: string, writer: string, note: string, prev?: string): Rec => ({ title: `${STREAM_STAGE}${PET}-1-${h8}-beat`, stream: `${PET}#1`, writer, note, ...(prev ? { prev } : {}), text: "" });
const BEATS = [
  entry("00000001", `${PET}:writer`, "claims: the waking card"),
  entry("00000002", "luna", "finding: the crest line drops the writer", `${STREAM_STAGE}${PET}-1-00000001-beat`),
  entry("00000003", "luna", "a plain beat beside it", `${STREAM_STAGE}${PET}-1-00000002-beat`),
];

describe.skipIf(wikiSkip)(`the waking card assembles itself${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI),
      ...canon("ha.ka.ba/lares/api/pono/weave.mem", "lar:///ha.ka.ba/lares/api/pono/weave"),
      ...canon("ha.ka.ba/lares/api/pono/working-procedures.mem", "lar:///ha.ka.ba/lares/api/pono/working-procedures"),
      ...carrier(SHRINE, [["#/entry", `! ${PET} ~ a seated spirit's record`], ["#/grant", "!! The grant\n\nThe grant covers edits, commits and pushes on spirit/card-fixture."]])
        .map((t) => ({ ...t, tags: "lar:///spirit.lane.holds lar:///spirit.mandate.offers lar:///feed.mail.moves", lane: "read a PR cold", "mandate-hash": "abc123", inbox: "secret-box", sealed: "inbox" })),
      ...carrier(WORK, [["#/open-acts", "# compose the card from transclusions\n# ✓ name the integrities\n# read a carrier with `lar:///face.pool.lays`, then land it."]]),
      { title: "lar:///face.pool.lays", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///realm.cabal.opens", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///face.never.named", text: "" },
      { title: SEAT, holder: `${PET}:writer`, current: "claude/opus", session: `lar://${PET}:writer@bench99/card.assembles.its-brief`, bench: "/benches/bench99", branch: `spirit/${PET}`, text: "" },
      ...BEATS,
    ] });
  }, 60_000);
  const render = (aperture: string): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture)!);

  test("CONTROL — the canon template stands in the wiki under its own title, its procedures in its text", () => {
    const text = String(e.wiki.getTiddler(WAKING_CARD_URI)?.fields.text ?? "");
    expect(text).toMatch(/^\\parameters\(pet, aperture:"measure"/);
    expect(e.wiki.getTiddler(WAKING_CARD_URI)?.fields["wave"]).toBe(WAVE);
  });

  test("RED: the card names its identity, open acts, comms, landing line, holder, grant and close at measure", () => {
    const card = render("measure");
    expect(card).toContain(`Waking card ~ ${PET} at measure`);
    // CardSpeaks
    expect(card).toContain(`You stream as ${PET}:writer (current claude/opus · at bench99 · bench /benches/bench99 · branch spirit/${PET}) · seat ${SEAT}`);
    // StandTheHouse: the weave folded at measure
    expect(card).toContain("<<~ has name=`#/slots`");
    expect(card).toContain("The work drives, never a stream.");
    // WorkDrives
    expect(card).toContain("# compose the card from transclusions");
    // CommsViaTiddlywiki: two partner beats unread, the finding marked
    expect(card).toContain(`Comms via TiddlyWiki: 2 unread on ${PET}#1, 1 unanswered (⚠)`);
    expect(card).toContain("⚠ luna: finding: the crest line drops the writer");
    // LandThroughTheWave
    expect(card).toContain(`git push origin spirit/${PET}`);
    expect(card).toContain(`git ls-remote origin spirit/${PET}`);
    expect(card).toContain(`lares msg stream=${PET} to=${WAVE} about=spirit/${PET}@<sha> note='crest: <one line>' recipe=default`);
    // FloorRunsTests: working-procedures#/the-floor with the holder filled
    expect(card).toContain(`lares floor run holder=${PET}:writer -- <command>`);
    expect(card).toContain("A spirit checks its own work with the light runs");
    // HandActsStayHuman
    expect(card).toContain("The grant covers edits, commits and pushes on spirit/card-fixture.");
    expect(card).toContain("The hand acts stay the human's: the passphrase, the keeper's fire and a named yes");
    // CloseAnswersAll
    expect(card).toContain("lares spirit ah close=true text='<template; shas; tests>'");
    expect(card).toContain(`[lares.unanswered[${PET}#1]]`);
  });

  test("RED: pulse folds every integrity to its line and its read; theme opens the weave whole", () => {
    const pulse = render("pulse");
    expect(pulse).toContain(`You stream as ${PET}:writer · seat ${SEAT}`);
    expect(pulse).not.toContain("The work drives, never a stream.");
    expect(pulse).not.toContain("# compose the card");
    expect(pulse).toContain(`lares get title=${WORK} recipe=default aperture=arc`);
    expect(pulse).not.toContain("⚠ luna:");
    expect(pulse).toContain(`lares get title=${SHRINE} slot='#/grant' recipe=default aperture=arc`);
    expect(pulse).toContain(`lares floor run holder=${PET}:writer -- <command>`);
    expect(pulse.length).toBeLessThan(render("measure").length);
    expect(render("theme")).toContain("!! Layers stay free");
  });

  test("RED: the card folds the weave's laws and never its envelope, at every rank", () => {
    // each weave slot's heading, as the canon meme writes it
    const heads = ["The Weave ~ how streams move through one Spirit", "Two hands ~ the act chooses the hand", "Slots ~ om | ah | ah", "Layers stay free", "Hearing ~ comms via TiddlyWiki, at the reader's pace", "Close ~ answer your partners"];
    for (const rank of UNFOLD_RANKS) {
      const card = render(rank);
      expect(card, rank).not.toContain("<<!DOCTYPE");
      expect(card, rank).not.toContain("<<^ code=");
      expect(card, rank).not.toContain("toml meta");
      for (const head of heads) expect(card, `${rank}: ${head}`).toContain(head);
    }
    const pulse = render("pulse");
    expect(pulse).toContain("<<~ has name=`#/two-hands`");
    expect(pulse).not.toContain("* CRAFT acts");
    expect(render("measure")).toContain("CRAFT acts");
  });

  test("RED: the template's weave ranks read the code's own (WEAVE_OPEN), rank by rank", () => {
    for (const rank of UNFOLD_RANKS) {
      const open = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `\\import [[${WAKING_CARD_URI}]]\n<$let aperture="${rank}"><$text text=<<waking-card.weave-open>>/></$let>`);
      expect(open, rank).toBe(WEAVE_OPEN[rank].join(" "));
    }
  });

  test("RED: the card lists, at measure, the affordance carriers the open acts name and no other", () => {
    const card = render("measure");
    expect(card).toContain("Affordances the open acts call for");
    expect(card).toContain("lar:///face.pool.lays");
    expect(card).toContain("lares get title=lar:///face.pool.lays aperture=measure");
    expect(card).not.toContain("lar:///realm.cabal.opens");
    expect(card).not.toContain("lar:///face.never.named");
    expect(render("pulse")).not.toContain("Affordances the open acts call for");
  });

  test("RED: the card speaks the cap and stack holders: each cap with its holder and that it stands set, never a value", () => {
    const card = render("measure");
    expect(card).toContain("The stack it holds:\n* lane.holds (instance) set\n* mandate.offers (door) set\n* message.receives (instance) set\n* feed.mail.moves (instance) set");
    for (const value of ["secret-box", "abc123", "read a PR cold"]) expect(card).not.toContain(value);
    expect(card.indexOf("The stack it holds")).toBeLessThan(card.indexOf("The work drives"));
    expect(render("pulse")).toContain("The stack it holds:\n* lane.holds (instance) set");
  });

  test("RED: a stream with no seat card wakes unseated, and the card still names its close", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("nobody-seated", "measure")!);
    expect(card).toContain("this stream wakes unseated");
    expect(card).toContain("lares spirit ah close=true");
  });
});
