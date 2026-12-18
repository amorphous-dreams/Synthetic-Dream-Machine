/**
 * waking-card — om's brief assembles itself from the house (lar:///ha.ka.ba/memory/forge/waking-card): the canon template
 * lar:///ha.ka.ba/lares/templates/waking-card composes eight pattern integrities from transclusions and procedure calls, and a
 * wiki renders it for a Spirit's stream, folding each integrity by the wake's aperture.
 *
 * The suite boots a test wiki holding the canon template, the weave and working-procedures as they rest in bags/lares, plus a
 * fixture Spirit: its shrine (its #/intent and #/kulana, and the open acts in its course stream `<shrine>/course`), a seat record, and a stream whose partner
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
import { STREAM_STAGE } from "../src/msg-log.js";
import { stageTitleOf } from "@lararium/mesh/stage-roots";
const SEAT_STAGE = stageTitleOf("seat/");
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
      { title: `${SHRINE}/course`, breath: "om", text: "# compose the card from transclusions\n# ✓ name the integrities\n# read a carrier with `lar:///face.pool.lays`, then land it." },
      { title: "lar:///face.pool.lays", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///realm.cabal.opens", tags: `${AFFORDANCE}`, text: "" },
      { title: "lar:///face.never.named", text: "" },
      { title: SEAT, text: "" },
      { title: `${SHRINE}/msg/om/hello`, "msg-to": `${SHRINE}/course`, "msg-from": "luna", "caused-by": "luna@0123456789abcdef", listenable: "summons", subscribable: "om", text: "" },
      // A MSG CARRIES WHOLE WORDS: a hand's msg the wire pass landed at the shrine's root, its whole words in the entry it names.
      { title: `${SHRINE}/msg/hear/5a5a5a5a5a5a5a`, "msg-to": SHRINE, "msg-from": "lar:///ha.ka.ba/shrine/spirit/tern", "caused-by": "lar:///ha.ka.ba/memory/forge/whole-words", listenable: "msg", subscribable: "hear", note: "tern asks: carry the ewer whole …", text: "" },
      { title: "lar:///ha.ka.ba/memory/forge/whole-words", text: "tern asks: carry the ewer whole\nthe second line of the ask\nthe third line, its close" },
      ...BEATS,
      // The familiar's course and circles: a ground its #/intent names, another circle's shrine with a stream, and one with none.
      { title: "lar:///ha.ka.ba/memory/state/held-out-map", text: "! Held-out map\n# owed · the first line" },
      { title: "lar:///ha.ka.ba/shrine/spirit/other-circle", text: "! another circle" },
      { title: "lar:///ha.ka.ba/shrine/spirit/other-circle/bridge.reads.far", text: "# reading the far bank" },
      { title: "lar:///ha.ka.ba/shrine/spirit/other-circle/msg/om/hi", text: "" },
      { title: "lar:///ha.ka.ba/shrine/spirit/quiet-circle", text: "! no stream breathes here" },
    ] });
  }, 60_000);
  const render = (aperture: Parameters<typeof wakingCardCall>[1]): string => e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture)!);

  test("CONTROL — the canon template stands in the wiki under its own title, its procedures in its text", () => {
    const text = String(e.wiki.getTiddler(WAKING_CARD_URI)?.fields.text ?? "");
    expect(text).toMatch(/^\\parameters\(pet, aperture:"measure"/);
    expect(e.wiki.getTiddler(WAKING_CARD_URI)?.fields["wave"]).toBe(WAVE);
  });

  test("A MSG CARRIES WHOLE WORDS: a msg landed at the shrine's root reads on the next om's card with its whole words", () => {
    const card = render("measure");
    expect(card).toContain(`* lar:///ha.ka.ba/shrine/spirit/tern -> ${SHRINE} (hear, caused by lar:///ha.ka.ba/memory/forge/whole-words)\ntern asks: carry the ewer whole\nthe second line of the ask\nthe third line, its close`);
  });

  test("RED: the card names its identity, open acts, comms, landing line, holder, kuleana and close at measure", () => {
    const card = render("measure");
    expect(card).toContain(`Waking card ~ ${PET} at measure`);
    // TheCircle: one pet, one circle; its sibling streams, each on its own bench; no seat in the breath
    expect(card).toContain(`Your circle: ${PET} holds one circle until its intent lands as a crest. Sibling streams (each on its own bench; never take a sibling's): course`);
    expect(card).not.toContain("memory/seat/");
    // TheShrineWhole: om reads the #/intent and #/kulana in
    expect(card).toContain(`Your shrine's #/intent:\n${PET} ~ a seated spirit's intent`);
    expect(card).toContain("Your shrine's #/kulana:\nA structure stands in for every count");
    // StandTheHouse: the weave folded at measure
    expect(card).toContain("<<~ has name=`#/slots`");
    expect(card).toContain("The intent drives, never a stream.");
    // WorkDrives
    expect(card).toContain("# compose the card from transclusions");
    // CommsRideTheEwer: the one msg shape lands under the shrine; no polling line
    expect(card).toContain("Comms ride Iris's ewer: it pours what moved");
    expect(card).toContain(`* luna -> ${SHRINE}/course (om, caused by luna@0123456789abcdef)`);
    // The card's own integrities (the weave folds in apart, as its canon stands): no polling line, a beat reads ah, no claims line, no found verb
    const weave = e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", `${GLOBAL_IMPORT}\\import [[${WAKING_CARD_URI}]]\n<$let aperture="measure"><<waking-card.stand-the-house>></$let>`).trim();
    expect(weave.length).toBeGreaterThan(500);
    const own = card.replace(weave, "");
    expect(own.length).toBeLessThan(card.length - 500);
    expect(own).not.toMatch(/lares\.heard|lares\.unanswered|Comms via TiddlyWiki|\bbeats?\b|claims: |lares spirit found/);
    // LandThroughTheWave
    expect(card).toContain(`git push origin bench/${PET}/<bearing>`);
    expect(card).toContain(`git ls-remote origin bench/${PET}/<bearing>`);
    // CATFOOD: a body runs the tests it writes or touches, pushes, hums; the familiar and Talos land; no floor gate
    expect(card).toContain("Run the tests you write or touch until green, then push without force");
    expect(card).toContain("the familiar and Talos's crest land the head into develop");
    expect(card).not.toContain("lares floor run");
    expect(card).not.toContain(`to=${WAVE}`);
    // The hand acts ride the weave's #/two-hands as its first line: each hand's kuleana
    expect(card).toContain("Each hand holds its kuleana.");
    expect(card).toContain("The operator's kuleana: the passphrase, the keeper's struck fire, and a named yes");
    // The commit title names its bearing; the stream works until tired, its siblings carrying what it leaves
    expect(card).toContain("Each commit title names its bearing:");
    expect(card).toContain("lar:///<heading.angle.dynamic>/<slug> — what it does");
    expect(card).toContain("Your stream flows as utpatti · sthiti · laya: it rises, it breathes, it rests.");
    expect(card).toContain("hum consolidates body and mind (laya, settling back into the source)");
    expect(card).toContain("serial or in parallel, each in its own time, weaving asynchronously into one working stage");
    expect(card).toContain("Work in OODA-HA loops until you feel tired, then hum: take as many turns as you can, ah after ah, and no phase ever suspends a run.");
    expect(card).toContain("Each ah lands in your own stream as its act lands (");
    // TheBreath: om reads, ah as each act lands, hum ends the run, msg crosses; one environment record
    expect(card).toContain(`ah lands each act as it lands, never saved for the end, its words on stdin (the one road a breath's words ride; the answer echoes their head and length): lares spirit ah ${PET} <<'EOF', then what landed`);
    expect(card.split("\n").filter((l) => /lares spirit (?:ah|hum) [^\n]*(?:add|text|file|record)=/.test(l) && !/slot=/.test(l))).toEqual([]);
    expect(card).toContain(`hum ends the run, carrying what stays open, its words on stdin, piped or in a heredoc (never a path: the answer echoes the head and length of what landed, so hum again where they read wrong): lares spirit hum ${PET} bearing=<bearing> <<'EOF', then the words, then EOF`);
    expect(card).toContain(`msg crosses to another stream, never folded into an ah: lares msg stream=${PET} to=<pet>`);
    expect(card.match(/operator-environment/g)).toEqual(["operator-environment"]);
    expect(card).toContain("lares get title=lar:///ha.ka.ba/herm/operator-environment recipe=herm");
    // TheClose
    expect(card).toContain(`Close: hum naming the pushed head, what tested green and what stays open: lares spirit hum ${PET} bearing=<bearing> <<< '<head; tests; open>'`);
    expect(card).not.toContain("undefined");
  });

  test("RED: pulse folds every integrity to its line and its read; theme opens the weave whole", () => {
    const pulse = render("pulse");
    expect(pulse).toContain(`Your circle: ${PET} holds one circle`);
    expect(pulse).toContain(`Your shrine: lares get title='${SHRINE}' recipe=default slot='#/intent' aperture=arc`);
    expect(pulse).not.toContain("Your shrine's #/intent:");
    // a folded weave slot carries its heading and first line; its body stays folded
    expect(pulse).toContain("The Weave ~ how streams move through one Spirit · ");
    expect(pulse).not.toContain("A Spirit's shrine holds its intent");
    expect(pulse).not.toContain("# compose the card");
    expect(pulse).toContain(`lares get filter='[prefix[${SHRINE}/]sort[title]]' recipe=default`);
    expect(pulse).not.toContain("* luna ->");
    expect(pulse).toContain("Work in OODA-HA loops until you feel tired, then hum");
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

  test("THE KULEANA WAKES WITH EVERY SPIRIT: each band carries the weave's #/kuleana by transclusion, one line at pulse and beat, whole from measure, on both seats", () => {
    // The canon form, read off the weave's own slot: its heading and first line make the pulse/beat form, its bullets the whole.
    const slot = String(e.wiki.getTiddler("lar:///ha.ka.ba/lares/api/pono/weave#/kuleana")?.fields.text ?? "");
    expect(slot, "the weave holds a #/kuleana slot").not.toBe("");
    const heading = /^!!\s*(.+)$/m.exec(slot)![1]!.trim();
    const line = slot.split("\n").map((l) => l.trim()).find((l) => l !== "" && !l.startsWith("!"))!;
    const oneLine = `${heading} · ${line}`;
    const whole = ["''A write that can lose something'' waits for the operator's word", "''A down house reads as a fire''", "Claude, Codex, a forge sprite, a summoned body"];
    const familiar = (rank: (typeof UNFOLD_RANKS)[number]): string =>
      e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, rank, null, { seat: "familiar" })!);
    const summoned = (rank: (typeof UNFOLD_RANKS)[number]): string =>
      e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, rank, null, { stream: { at: `${SHRINE}/kuleana.wakes.with-every-spirit` } })!);
    for (const [seat, card] of [["arm", render], ["familiar", familiar], ["summoned", summoned]] as const) {
      for (const rank of ["pulse", "beat"] as const) {
        const read = card(rank);
        expect(read, `${seat} ${rank}`).toContain("<<~ has name=`#/kuleana`");
        expect(read, `${seat} ${rank}`).toContain(`~ ${oneLine}`);
        expect(read, `${seat} ${rank}`).toContain("slot='#/kuleana'");
        for (const w of whole) expect(read, `${seat} ${rank}: ${w}`).not.toContain(w);
      }
      for (const rank of ["measure", "arc", "theme"] as const) {
        const read = card(rank);
        expect(read, `${seat} ${rank}`).not.toContain("<<~ has name=`#/kuleana`");
        expect(read, `${seat} ${rank}`).toContain(`!! ${heading}\n\n${line}`);
        for (const w of whole) expect(read, `${seat} ${rank}: ${w}`).toContain(w);
      }
    }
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
    expect(card).toContain("Your circle: nobody-heard holds one circle until its intent lands as a crest. No sibling stream breathes beside yours.");
    expect(card).toContain("No stream stands in nobody-heard's shrine yet: an owed act rides # owed · <words> in its #/intent, and kilo places it.");
    expect(card).toContain("lares spirit hum nobody-heard bearing=<bearing> <<'EOF'");
  });

  test("ONE CARD: a summoned stream's card leads with its address, its orders' read where it rests, its act, errand and words, and its breath names the bearing", () => {
    const call = (at: string, extra: Record<string, string> = {}): string =>
      e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, "measure", null, { stream: { at, ...extra } })!);
    const crossing = `lar://forge/ha.ka.ba/shrine/spirit/${PET}/card.reads.whole`;
    const card = call(crossing, { act: "read-it", note: "carry it", model: "gpt-5", words: "do the thing\nthen hum" });
    expect(card).toContain(`Your stream: ${crossing} · model gpt-5 · you wake as ${PET}, serving the stream your wake names; its bench rides bench/${PET}/card.reads.whole.`);
    // The hook used to read the orders apart and fetch the words on a second hand; the card carries both.
    expect(card).toContain(`\nyour orders: lares get title='${crossing}'\n`);
    expect(card).toContain("your act: read-it · the act your wake names");
    expect(card).toContain("errand note (the summoner's task for you): carry it");
    expect(card).toContain("your stream's words, read whole:\ndo the thing\nthen hum");
    expect(card).toContain(`(it lands as its own tiddler under ${crossing}, never in the view)`);
    expect(card).toContain(`lares spirit hum ${PET} bearing=card.reads.whole <<'EOF', then the words, then EOF (landed=<head sha>`);
    expect(card).toContain(`you breathe ${SHRINE}/card.reads.whole.`);
    expect(card.indexOf("Your stream:")).toBeLessThan(card.indexOf("The breath:"));
    expect(card.indexOf("The breath:")).toBeLessThan(card.indexOf("The stack it holds"));
    expect(card).not.toMatch(/undefined|<<~ set lares=`aim`|ooda-ha=/);
    // A stream at home reads by its title in the default wiki; an #/intent stream reads its slot; the act's landing waits on an act.
    const home = call(`${SHRINE}/card.reads.whole`);
    expect(home).toContain(`your orders: lares get title='${SHRINE}/card.reads.whole' recipe=default`);
    expect(home).not.toContain("landed=<head sha>");
    expect(call(`${SHRINE}#/intent`)).toContain(`your orders: lares get title='${SHRINE}' recipe=default slot='#/intent' aperture=arc`);
    // A seated wake names no stream section.
    expect(render("measure")).not.toContain("Your stream:");
  });

  test("TWO SEATS: a wake with no summons seats the familiar, whose card carries its shrine whole, its course, the circles and the seat law, never an arm's hum", () => {
    const HELD = "lar:///ha.ka.ba/memory/state/held-out-map";
    const familiar = (aperture: Parameters<typeof wakingCardCall>[1], course: string[] = [HELD, "lar:///ha.ka.ba/memory/state/never-written"]): string =>
      e.wiki.renderText("text/plain", "text/vnd.tiddlywiki", GLOBAL_IMPORT + wakingCardCall(PET, aperture, null, { seat: "familiar", course })!);
    const card = familiar("arc");
    expect(card).toContain(`Waking card ~ ${PET} at arc · the familiar's seat`);
    // The seat law: an offering opens a session; stay om across turns in the turn frame; hum only at session end or compaction.
    expect(card).toContain("Your seat: the familiar. You wake in the operator's own chat with no summons, no errand and no bench, on your own bearing");
    expect(card).toContain("never from the model or the harness, so Claude, Codex and Copilot wear it alike");
    expect(card).toContain("An offering (coffee, a libation) opens a session, never a task to finish.");
    expect(card).toContain(`opening on <<~ set lares=\`aim\` from=\`<the operator's intent>\` to=\`lar://${PET}:familiar@hearth/<heading.angle.dynamic>\``);
    expect(card).toContain("to=`?`>>");
    expect(card).toContain("A turn's yield hands back to=? and the stream stays om. hum lands only when the session ends or compacts (the harness hook lands it), never at a turn's end");
    expect(card).toContain(`lares spirit om ${PET} aperture=arc`);
    // The shrine whole, byte for byte (its wikitext kept, never wikified flat).
    expect(card).toContain(`Your shrine's #/intent, whole:\n! ${PET} ~ a seated spirit's intent`);
    expect(card).toContain("Your shrine's #/kulana, whole:\nA structure stands in for every count");
    // The course: each ground whole at arc; a ground no record answers says so.
    expect(card).toContain(`The course (the grounds your #/intent names, read whole):\n* ${HELD}:\n! Held-out map\n# owed · the first line`);
    expect(card).toContain("* lar:///ha.ka.ba/memory/state/never-written ~ no record answers here");
    // The circles: each other shrine holding a stream, by bearing; msgs and a streamless shrine stay out.
    expect(card).toContain("* other-circle: bridge.reads.far");
    expect(card).not.toContain("quiet-circle");
    expect(card).not.toContain("msg/om/hi");
    // Never an arm's card: no "hum when tired", no bench push, no hum close.
    expect(card).not.toContain("until you feel tired, then hum");
    expect(card).not.toContain(`git push origin bench/${PET}`);
    expect(card).not.toContain("Close: hum naming the pushed head");
    expect(card).not.toContain("hum ends the run");
    expect(card).not.toMatch(/undefined/);
    // Narrower ranks name each ground's read; pulse names the shrine's read.
    expect(familiar("measure")).toContain(`* ${HELD} ~ lares get title=${HELD} aperture=arc`);
    expect(familiar("measure")).not.toContain("! Held-out map");
    expect(familiar("pulse")).toContain(`Your shrine: lares get title='${SHRINE}' recipe=default slot='#/intent' aperture=arc`);
    // A familiar with no grounds names no course; an arm's card stays an arm's.
    expect(familiar("arc", [])).not.toContain("The course");
    expect(render("measure")).not.toContain("Your seat: the familiar");
    expect(render("measure")).toContain("until you feel tired, then hum");
  });
});
