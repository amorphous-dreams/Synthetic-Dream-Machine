/** A private name typed in a page's link rests as the word its wiki runs by, put from a terminal as saved by the pen (`references-turned.ts`). */
import { describe, expect, test } from "vitest";
import { islandLabelTitle } from "@lararium/mesh/island";
import { callRig, everywhere, rig, speaks, type Rig } from "./door-rig.js";
import { makeCarrierActReactor, makeWikiRenderReactor } from "../src/tiddler-verbs.js";
import { houseCarrier } from "./test-wiki.js";

const TITA = "bf7c7adfb525", me = { cap: everywhere, ...speaks("ana") };
/** A house whose `garden` wiki its speaker calls "shed". */
const house = async (left?: Array<Record<string, unknown>>) => {
  const forge: Rig = await rig({ as: "forge" }), garden: Rig = await rig({ as: "garden" });
  const r = await callRig({ wikis: { forge, garden }, ...(left === undefined ? {} : { source: {
    faceRealms: () => ({ ana: "default" }), visits: () => ({ self: "ana", lit: { ben: 1 }, dark: [] }),
    leave: async (input: { args: Record<string, unknown> }) => { left.push(input.args); return { status: "landed", id: "one" }; },
  } }) } as never);
  r.wiki.addTiddler({ title: islandLabelTitle("worn", "garden"), owner: "worn", slug: "garden", petname: "shed", space: "garden" });
  r.wiki.addTiddler({ title: `$:/lares/names/${TITA}`, caption: "Tita" });
  return { r, forge };
};
const WORDS = "[[beds|lar://shed/#Beds]] {{lar://shed/#Beds}} Ask at lar://shed/ and `[[lar://shed/#Beds]]`.";
const RESTS = "[[beds|lar://garden/#Beds]] {{lar://garden/#Beds}} Ask at lar://shed/ and `[[lar://shed/#Beds]]`.";

/** The realm of the garden wiki goes by "yard" here; the wiki itself wears no such word. */
const YARD = { realmLabels: () => [{ owner: "yard", slug: "garden", starts: true as const }] };

describe("a realm's own name, which opens its starting place", () => {
  const renamed = async () => {
    const garden: Rig = await rig({ as: "garden" }), r = await callRig({ wikis: { garden }, source: YARD } as never);
    r.wiki.addTiddler({ title: islandLabelTitle("yard", "garden"), owner: "yard", slug: "garden", petname: "garden", space: "garden" });
    garden.wiki.addTiddler({ title: "lar:///t/bed", text: "Beans here." });
    return r;
  };
  test("a link by that name opens the wiki, and rests with the word the wiki runs by", async () => {
    const r = await renamed();
    expect(JSON.stringify(await r.call("get", { title: "lar://yard/t/bed" }, me))).toContain("Beans here.");
    const put = await r.call("put", { title: "lar:///t/walk", text: "[[beds|lar://yard/t/bed]] by lar://yard/t/bed" }, me) as { turned?: { words: string } };
    expect(r.wiki.getTiddlerText("lar:///t/walk")).toBe("[[beds|lar://garden/t/bed]] by lar://yard/t/bed");
    expect(put.turned?.words).toContain("lar://yard/t/bed → lar://garden/t/bed");
  });
  test("a wiki that wears the word itself comes first, read and put alike", async () => {
    const r = await renamed(); r.wiki.addTiddler({ title: islandLabelTitle("worn", "tools"), owner: "worn", slug: "tools", petname: "yard", space: "tools" });
    expect(JSON.stringify(await r.call("get", { title: "lar://yard/t/bed" }, me).catch((e: Error) => e.message))).not.toContain("Beans here.");
    await r.call("put", { title: "lar:///t/walk", text: "[[beds|lar://yard/t/bed]]" }, me);
    expect(r.wiki.getTiddlerText("lar:///t/walk")).toBe("[[beds|lar://tools/t/bed]]");
  });
});

describe("an act whose card says its words rest as a page", () => {
  const acts = async (...cards: string[]) => {
    const { r, forge } = await house(); await r.seatCanon(r, ...cards);
    r.table.register("carrier-act", makeCarrierActReactor(r.opts)); r.table.register("wiki-render", makeWikiRenderReactor(r.opts));
    return { r, forge };
  };
  const PET = "lar:///ha.ka.ba/shrine/spirit/pueo", STREAM = `${PET}/owl.reads.night`;
  test("a stream's breath rests with the word others can open, once, and the answer says what moved", async () => {
    const { r } = await acts("lar:///face.spirit.breathes");
    r.wiki.addTiddler({ title: PET, text: "the shrine" }); r.wiki.addTiddler({ title: STREAM, breath: "om", text: "the brief" });
    const breathe = () => r.on("cli", "lar:///face.spirit.breathes", { title: STREAM, words: `Tita asks [[Tita]]. ${WORDS}` }, me) as Promise<{ wrote: string[]; turned?: { words: string } }>;
    const first = await breathe();
    expect(r.wiki.getTiddlerText(first.wrote[0]!)).toBe(`Tita asks [[${TITA}]]. ${RESTS}`);
    expect(first.turned?.words).toContain("lar://shed/#Beds → lar://garden/#Beds");
    expect((await breathe()).wrote).toEqual([]);
  });
  test("a wake's orders rest so in the forge's own wiki; a word no reference holds stays as typed", async () => {
    const { r, forge } = await acts("lar:///engine.msg.wakes", "lar:///engine.msg.lands");
    await r.on("cli", "msg", { to: "ferry/crossing.reads.tide", work: "read", model: "claude-opus-5-6", note: WORDS, summoned: `tern@${PET}` }, me);
    expect(forge.text("lar:///ha.ka.ba/shrine/spirit/ferry/crossing.reads.tide")).toBe(RESTS);
  });
  test("an act's param with no such mark stays as typed", async () => {
    const { r } = await acts("lar:///face.spirit.breathes");
    r.wiki.addTiddler({ title: PET, text: "the shrine" }); r.wiki.addTiddler({ title: STREAM, breath: "om", text: "the brief" });
    const out = await r.on("cli", "lar:///face.spirit.breathes", { title: STREAM, words: "beans", "annotate-text": "[[lar://shed/#Beds]]", "note-of": "Room 4" }, me) as { wrote: string[] };
    expect(r.wiki.getTiddler(out.wrote[0]!)!.fields["annotate-text"]).toBe("[[lar://shed/#Beds]]");
  });
});

describe("a put's private names", () => {
  test("a link and an embed rest with the running word; prose and code stay, and the answer says what moved", async () => {
    const { r } = await house();
    const put = await r.call("put", { title: "lar:///t/walk", text: WORDS }, me) as { turned?: { words: string } };
    expect(r.wiki.getTiddlerText("lar:///t/walk")).toBe(RESTS);
    expect(put.turned?.words).toContain("lar://shed/#Beds → lar://garden/#Beds");
  });

  test("the same words put again land nothing", async () => {
    const { r } = await house(); await r.call("put", { title: "lar:///t/walk", text: WORDS }, me);
    expect((await r.call("put", { title: "lar:///t/walk", text: WORDS }, me) as { decision?: string }).decision).toBe("noop");
  });

  test("words that ride in the fields turn too, and a page in another wiki", async () => {
    const { r, forge } = await house();
    await r.call("put", { title: "lar://forge/t/walk", fields: { text: WORDS, caption: "Walk" } }, me);
    expect(forge.wiki.getTiddlerText("lar:///t/walk")).toBe(RESTS);
  });

  test("a person's name turns where no page wears it; elsewhere a bare name stays, since that wiki's pages read from there alone", async () => {
    const { r, forge } = await house();
    await r.call("put", { title: "lar:///t/ask", text: "[[Tita]]" }, me); await r.call("put", { title: "lar://forge/t/ask", text: "[[Tita]]" }, me);
    expect([r.wiki.getTiddlerText("lar:///t/ask"), forge.wiki.getTiddlerText("lar:///t/ask")]).toEqual([`[[${TITA}]]`, "[[Tita]]"]);
  });

  test("another type's words, a system page and plain words stay as typed, and the answer says nothing", async () => {
    const { r } = await house();
    for (const [title, fields] of [["lar:///t/code", { type: "application/javascript" }], ["$:/t/system", {}]] as const) {
      const put = await r.call("put", { title, text: WORDS, fields }, me) as { turned?: unknown };
      expect([r.wiki.getTiddlerText(title), put.turned]).toEqual([WORDS, undefined]);
    }
  });

  test("a realm this house opens rests as the running word; one it opens nowhere stays as typed", async () => {
    const { r } = await house([]);
    await r.call("put", { title: "lar:///t/walk", text: "[[worn:lar://garden/#Beds]] [[ana:lar://shed/#Beds]] [[attic:lar:///t/beds]] [[ben:lar:///t/beds]]" }, me);
    expect(r.wiki.getTiddlerText("lar:///t/walk")).toBe("[[lar://garden/#Beds]] [[ana:lar://shed/#Beds]] [[attic:lar:///t/beds]] [[ben:lar:///t/beds]]");
  });

  test("a page left for another face goes with the running word", async () => {
    const left: Array<Record<string, unknown>> = [], { r } = await house(left);
    await r.call("put", { title: "ben:lar:///t/walk", text: WORDS }, me);
    expect(left.map((args) => args["text"] ?? (args["fields"] as { text?: string } | undefined)?.text)).toEqual([RESTS]);
  });

  test("a word two things wear stays as typed, and the answer says so", async () => {
    const { r } = await house(); r.wiki.addTiddler({ title: `$:/lares/names/81b0e2c8ae58`, caption: "Tita" });
    const put = await r.call("put", { title: "lar:///t/ask", text: "[[Tita]]" }, me) as { turned?: { words: string } };
    expect([r.wiki.getTiddlerText("lar:///t/ask"), put.turned?.words]).toEqual(["[[Tita]]", "Tita names more than one here, so it stays as typed"]);
  });

  test("a whole carrier rests with the very words it was given", async () => {
    const { r } = await house(), carrier = houseCarrier("lar:///engine.record.puts").replace("\n\n", "\n\n[[beds|lar://shed/#Beds]]\n\n");
    const put = await r.call("put", { title: "lar:///engine.record.puts", text: carrier }, me).catch((e: Error) => e) as { turned?: unknown };
    expect(carrier).toContain("lar://shed/"); expect(put.turned).toBeUndefined();
  });
});
