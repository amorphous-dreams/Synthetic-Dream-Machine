/**
 * waking-card — om's brief assembles itself from the house (lar:///ha.ka.ba/memory/forge/waking-card): the canon template
 * lar:///ha.ka.ba/lares/templates/waking-card composes eight pattern integrities from transclusions and procedure calls, and a
 * wiki renders it for a Spirit's stream, folding each integrity by the wake's aperture.
 *
 * The suite boots a test wiki holding the canon template, the weave and working-procedures as they rest in bags/lares, plus a
 * fixture Spirit: its shrine (its #/intent and #/kulana, and the open acts in its course stream `<shrine>/course`), its heard cursor, and a stream whose partner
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
const SEAT = `${SEAT_STAGE}${PET}/${PET}`;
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

const entry = (h8: string, writer: string, note: string, prev?: string): Rec => ({ title: `${STREAM_STAGE}${PET}-${h8}-beat`, stream: PET, writer, note, ...(prev ? { prev } : {}), text: "" });
const BEATS = [
  entry("00000001", PET, "claims: the waking card"),
  entry("00000002", "luna", "finding: the crest line drops the writer", `${STREAM_STAGE}${PET}-00000001-beat`),
  entry("00000003", "luna", "a plain beat beside it", `${STREAM_STAGE}${PET}-00000002-beat`),
];

describe.skipIf(wikiSkip)(`the waking card assembles itself${skipNote}`, () => {
  let e: TW5Engine;
  beforeAll(async () => {
    e = await bootTestWiki({ tiddlers: [
      ...canon("ha.ka.ba/lares/templates/waking-card.mem", WAKING_CARD_URI),
      ...canon("ha.ka.ba/lares/api/pono/weave.mem", "lar:///ha.ka.ba/lares/api/pono/weave"),
      ...canon("ha.ka.ba/lares/api/pono/working-procedures.mem", "lar:///ha.ka.ba/lares/api/pono/working-procedures"),
      ...carrier(SHRINE, [["#/intent", `! ${PET} ~ a seated spirit's intent`], ["#/kulana", "A structure stands in for every count · wobble: a byte budget that slips back in."], ["#/streams", "<$list/>"]])
        .map((t) => ({ ...t, tags: "lar:///spirit.lane.holds lar:///feed.mail.moves", lane: "read a PR cold", inbox: "secret-box", sealed: "inbox" })),
      { title: `${SHRINE}/course`, text: "# compose the card from transclusions\n# ✓ name the integrities\n# read a carrier with `lar:///face.pool.lays`, then land it." },
      { title: "lar:///face.pool.lays", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///realm.cabal.opens", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///face.never.named", text: "" },
      { title: SEAT, text: "" },
      ...BEATS,
    ] });
  }, 60_000);
  const render = (aperture: string): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture)!);

  test("CONTROL — the canon template stands in the wiki under its own title, its procedures in its text", () => {
    const text = String(e.wiki.getTiddler(WAKING_CARD_URI)?.fields.text ?? "");
    expect(text).toMatch(/^\\parameters\(pet, aperture:"measure"/);
    expect(e.wiki.getTiddler(WAKING_CARD_URI)?.fields["wave"]).toBe(WAVE);
  });

  test("RED: the card names its identity, open acts, comms, landing line, holder, kuleana and close at measure", () => {
    const card = render("measure");
    expect(card).toContain(`Waking card ~ ${PET} at measure`);
    // CardSpeaks
    expect(card).toContain(`You stream as ${PET} (the summons' LARES_SUMMONED; your bench rides bench/${PET}/<bearing>) · heard cursor ${SEAT}`);
    // StandTheHouse: the weave folded at measure
    expect(card).toContain("<<~ has name=`#/slots`");
    expect(card).toContain("The intent drives, never a stream.");
    // WorkDrives
    expect(card).toContain("# compose the card from transclusions");
    // CommsViaTiddlywiki: two partner beats unread, the finding marked
    expect(card).toContain(`Comms via TiddlyWiki: 2 unread on ${PET}, 1 unanswered (⚠)`);
    expect(card).toContain("⚠ luna: finding: the crest line drops the writer");
    // LandThroughTheWave
    expect(card).toContain(`git push origin bench/${PET}/<bearing>`);
    expect(card).toContain(`git ls-remote origin bench/${PET}/<bearing>`);
    expect(card).toContain(`lares msg stream=${PET} to=${WAVE} about=bench/${PET}/<bearing>@<sha> note='crest: <one line>' recipe=default`);
    // FloorRunsTests: working-procedures#/the-floor with the holder filled
    expect(card).toContain(`lares floor run holder=${PET} -- <command>`);
    expect(card).toContain("A spirit checks its own work with the light runs");
    // The hand acts ride the weave's #/two-hands as its first line: each hand's kuleana
    expect(card).toContain("Each hand holds its kuleana.");
    expect(card).toContain("The operator's kuleana: the passphrase, the keeper's struck fire, and a named yes");
    // The commit title names its bearing; the stream works until tired, its siblings carrying what it leaves
    expect(card).toContain("Each commit title names its bearing:");
    expect(card).toContain("lar:///<heading.angle.dynamic>/<slug> — what it does");
    expect(card).toContain("Your stream flows as utpatti · sthiti · laya: it rises, it breathes, it rests.");
    expect(card).toContain("hum consolidates body and mind (laya, settling back into the source)");
    expect(card).toContain("serial or in parallel, each in its own time, weaving asynchronously into one working stage");
    expect(card).toContain("Work in OODA-HA loops until you feel tired, then hum.");
    expect(card).toContain("Before you hum, land that carry in your own stream (");
    // CloseAnswersAll
    expect(card).toContain(`lares spirit hum ${PET} file=- <<< '<template; shas; tests>'`);
    expect(card).toContain(`[lares.unanswered[${PET}]]`);
  });

  test("RED: pulse folds every integrity to its line and its read; theme opens the weave whole", () => {
    const pulse = render("pulse");
    expect(pulse).toContain(`You stream as ${PET} · heard cursor ${SEAT}`);
    // a folded weave slot carries its heading and first line; its body stays folded
    expect(pulse).toContain("The Weave ~ how streams move through one Spirit · ");
    expect(pulse).not.toContain("A Spirit's shrine holds its intent");
    expect(pulse).not.toContain("# compose the card");
    expect(pulse).toContain(`lares get filter='[prefix[${SHRINE}/]sort[title]]' recipe=default`);
    expect(pulse).not.toContain("⚠ luna:");
    expect(pulse).toContain("Work in OODA-HA loops until you feel tired, then hum.");
    expect(pulse).toContain(`lares floor run holder=${PET} -- <command>`);
    expect(pulse.length).toBeLessThan(render("measure").length);
    expect(render("theme")).toContain("!! Layers stay free");
  });

  test("RED: the card folds the weave's laws and never its envelope, at every rank", () => {
    // each weave slot's heading, as the canon meme writes it
    const heads = ["The Weave ~ how streams move through one Spirit", "Two hands ~ the act chooses the hand", "Breath ~ om | ah | ah", "Layers stay free", "Hearing ~ comms via TiddlyWiki, at the reader's pace", "Close ~ answer your partners"];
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
    expect(card).toContain("The stack it holds:\n* lane.holds (instance) set\n* message.receives (instance) set\n* feed.mail.moves (instance) set");
    for (const value of ["secret-box", "abc123", "read a PR cold"]) expect(card).not.toContain(value);
    expect(card.indexOf("The stack it holds")).toBeLessThan(card.indexOf("The intent drives;"));
    expect(render("pulse")).toContain("The stack it holds:\n* lane.holds (instance) set");
  });

  test("RED: a stream with no cursor record still names who it streams as and its return", () => {
    const card = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall("nobody-heard", "measure")!);
    expect(card).toContain("You stream as nobody-heard");
    expect(card).toContain("lares spirit hum nobody-heard file=-");
  });
});
