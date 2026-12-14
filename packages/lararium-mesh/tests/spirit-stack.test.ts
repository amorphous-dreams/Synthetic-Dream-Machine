/**
 * spirit-stack.test.ts — one spirit record and the stack of what it holds: the caps a record's tags and fields stand, the
 * profiles they sign, the `#/has` slot's lines, the write a body of lines asks, and the stack line in the seed's shape.
 */
import { describe, expect, test } from "vitest";
import * as K from "../src/spirit-stack.js";
import * as U from "../src/spirit-unfold.js";

const ONE = K.spiritOf("cold-reader");
const LANE = "lar:///spirit.lane.holds";
const FACE = "lar:///spirit.face.serves";
const CANON = "lar:///spirit.canon.transcludes";

describe("the one address", () => {
  test("a pet name answers at shrine/spirit/<pet>, a three-segment path under the stable root", () => {
    expect(ONE).toBe("lar:///ha.ka.ba/shrine/spirit/cold-reader");
  });
  test("every cap the house names reads as a three-term address", () => {
    for (const k of K.SPIRIT_CAPS) expect(k.cap).toMatch(K.CAP_ADDRESS);
    expect("lar:///spirit.lane").not.toMatch(K.CAP_ADDRESS);
    expect("lar:///spirit.lane.holds/x").not.toMatch(K.CAP_ADDRESS);
  });
});

describe("the stack reads off the record", () => {
  test("a tagged cap stands with its field's value, and a foreign address rides as a bare cap", () => {
    const stack = K.stackOf({ tags: `stage/x ${LANE} lar:///custody.hand.admits [[a title]]`, lane: "read a PR cold" });
    expect(stack.map((h) => [h.cap, h.value, h.tagged, h.field])).toEqual([[LANE, "read a PR cold", true, "lane"], ["lar:///custody.hand.admits", "", true, null]]);
    expect(K.profilesOf(stack)).toEqual(["tasked"]);
  });
  test("a spirit holds several profiles at once, in the house's order", () => {
    expect(K.profilesOf(K.stackOf({ tags: `${LANE} ${FACE}`, face: "1", lane: "an errand" }))).toEqual(["familiar", "tasked"]);
  });
  test("RED: no address signs a cap: the stack reads off a record's fields and tags alone, and the lone-card seats burned", () => {
    expect(K.stackOf({})).toEqual([]);
    expect(K.stackOf({ pet: "cold-reader", lane: "read a PR cold" })).toEqual([{ cap: LANE, field: "lane", value: "read a PR cold", sealed: false, tagged: false, held: "instance", profile: "tasked" }]);
    expect(K.profilesOf(K.stackOf({ canon: "lar:///ha.ka.ba/elyncia/lindwyrm" }))).toEqual(["masked"]);
    for (const gone of ["CARD_SEATS", "seatedCap", "maskCardOf"]) expect(Object.keys(K)).not.toContain(gone);
    for (const gone of ["SPIRIT_CARD_PREFIX", "spiritCardOf", "spiritCardsOf"]) expect(Object.keys(U)).not.toContain(gone);
  });
});

describe("the #/has slot", () => {
  test("the body reads one cap per line, a value folded onto its line", () => {
    expect(K.stackBody(K.stackOf({ tags: `${LANE} lar:///render.road.projects`, lane: "read\n  cold" }))).toBe(`${LANE} read cold\nlar:///render.road.projects`);
  });
  test("a line names its cap with or without the scheme", () => {
    expect(K.capLine("spirit.lane.holds read cold")).toEqual({ cap: LANE, value: "read cold" });
    expect(K.capLine(`${LANE}`)).toEqual({ cap: LANE, value: "" });
    expect(K.capLine("not a cap")).toBeNull();
  });
  test("a line added strings the cap: its tag joins the tags and its field takes the value, in one write", () => {
    const fields = { tags: "stage/x", model: "opus" };
    expect(K.stackWrite(fields, `${LANE} read a PR cold`)).toEqual({ patch: { lane: "read a PR cold", tags: `stage/x ${LANE}` }, unset: [] });
  });
  test("a later line for one cap trues its value; a body that asks nothing new writes nothing", () => {
    const fields = { tags: LANE, lane: "old" };
    expect(K.stackWrite(fields, `${LANE} old\n${LANE} new`)).toEqual({ patch: { lane: "new" }, unset: [] });
    expect(K.stackWrite(fields, `${LANE} old`)).toBeNull();
    expect(K.stackWrite({ tags: LANE, lane: "two\nlines" }, `${LANE} two lines`)).toBeNull();
  });
  test("a line left out unstrings the cap: its tag and its field both leave, and other tags stay", () => {
    expect(K.stackWrite({ tags: `stage/x ${LANE} ${FACE}`, lane: "l", face: "1" }, `${FACE} 1`)).toEqual({ patch: { tags: `stage/x ${FACE}` }, unset: ["lane"] });
    expect(K.stackWrite({ tags: LANE, lane: "l" }, "")).toEqual({ patch: {}, unset: ["lane", "tags"] });
  });
  test("a malformed line and a bare cap carrying a value each refuse by name", () => {
    expect(K.stackWrite({}, "no cap here")).toMatchObject({ code: "spirit-cap-malformed" });
    expect(K.stackWrite({}, "custody.hand.admits yes")).toMatchObject({ code: "spirit-cap-malformed" });
  });
  test("RED: a body dropping a cap unstrings it wherever it stands: no seat holds a cap past its record", () => {
    expect(K.stackWrite({ lane: "l" }, "")).toEqual({ patch: {}, unset: ["lane"] });
    expect(K.stackWrite({}, `${FACE}\nlar:///custody.hand.admits`)).toEqual({ patch: { tags: `${FACE} lar:///custody.hand.admits` }, unset: [] });
  });
});

describe("a sealed hold names itself and nothing more", () => {
  const fields = { tags: `${LANE} lar:///spirit.grant.attenuates`, lane: "l", grant: "the true name", sealed: "grant" };
  test("the stack and its slot body name a sealed cap and never carry its value", () => {
    const stack = K.stackOf(fields);
    expect(stack.find((h) => h.field === "grant")).toMatchObject({ value: "", sealed: true });
    expect(K.stackBody(stack)).toBe(`${LANE} l\nlar:///spirit.grant.attenuates`);
    expect(JSON.stringify(stack)).not.toContain("the true name");
  });
  test("a stack write leaves a sealed value home, and a line carrying a value for it refuses", () => {
    expect(K.stackWrite(fields, `${LANE} l\nlar:///spirit.grant.attenuates\nlar:///render.road.projects`)).toEqual({ patch: { tags: `${LANE} lar:///spirit.grant.attenuates lar:///render.road.projects` }, unset: [] });
    expect(K.stackWrite(fields, `${LANE} l\nlar:///spirit.grant.attenuates a new value`)).toMatchObject({ code: "spirit-cap-sealed" });
  });
});

describe("the stack line", () => {
  test("the whole stack rides one has line in the seed's shape: profiles, caps, then the record's other fields", () => {
    const line = K.stackLine("cold-reader", { title: ONE, pet: "cold-reader", tags: `stage/x ${LANE}`, lane: "read a PR cold", model: "sonnet", instances: "one\ntwo", description: "a cold reader", text: "{{||t}}" });
    expect(line).toBe("<<~ has entity=`spirit` name=`cold-reader` params=`kind/tasked lane.holds/[[read a PR cold]] instances/[[one two]] model/sonnet ~ a cold reader`>>");
  });
  test("a sealed field rides as its name alone, and a long value cuts", () => {
    const line = K.stackLine("lindwyrm", { tags: CANON, canon: "lar:///ha.ka.ba/elyncia/lindwyrm", hoard: "the true name", sealed: "hoard", look: "x".repeat(200) });
    expect(line).not.toContain("the true name");
    expect(line).toContain("hoard/sealed");
    expect(line).toContain(`look/${"x".repeat(K.STACK_VALUE_CHARS - 1)}…`);
    expect(line).toContain("kind/masked canon.transcludes/lar:///ha.ka.ba/elyncia/lindwyrm");
  });
});

describe("the work slot's acts (the-wake.names.its-act)", () => {
  const SLOT = [
    "!! The course entries this Spirit carries", "",
    "# ''Founding night frictions.'' The first car. · forge-boot", "",
    "# ''The wake names its act.'' The narrow cut of S7. · forge-boot", "",
    "# landed 0123abc · ''Shims quote by gate.'' Three cars. · forge-boot", "",
    "# A bare line. With a second sentence.",
  ].join("\n");
  test("an act's heading reads from its bold words, else its first sentence; the landed mark never rides in it", () => {
    expect(K.actHeadingOf("''The wake names its act.'' The narrow cut")).toBe("The wake names its act");
    expect(K.actHeadingOf("landed 0123abc · ''Shims quote by gate.'' Three cars.")).toBe("Shims quote by gate");
    expect(K.actHeadingOf("A bare line. With a second sentence.")).toBe("A bare line");
    expect(K.actSlugOf("The wake names its act")).toBe("the-wake-names-its-act");
    expect(K.actSlugOf("!!!")).toBe("");
  });
  test("the slot's `# ` lines are its acts, the landed one read closed", () => {
    expect(K.workSlotActs(SLOT).map((a) => [a.n, a.slug, a.landed])).toEqual([
      [1, "founding-night-frictions", false], [2, "the-wake-names-its-act", false], [3, "shims-quote-by-gate", true], [4, "a-bare-line", false],
    ]);
  });
  test("a word names an act by slug, by heading, or by a unique slug prefix; none or several name nothing", () => {
    expect(K.findWorkAct(SLOT, "the-wake-names-its-act")?.n).toBe(2);
    expect(K.findWorkAct(SLOT, "The wake names its act.")?.n).toBe(2);
    expect(K.findWorkAct(SLOT, "founding")?.n).toBe(1);
    expect(K.findWorkAct(SLOT, "the")?.n).toBe(2);
    expect(K.findWorkAct(SLOT, "zzz")).toBeNull();
    expect(K.findWorkAct(SLOT, "")).toBeNull();
    expect(K.findWorkAct(`${SLOT}\n# ''The other.'' x`, "the")).toBeNull();
  });
  test("a landing marks the one open act's line and leaves every other byte; a landed, absent or ill-headed act marks nothing", () => {
    const next = K.landWorkAct(SLOT, "the-wake-names-its-act", "2061ada51ffe")!;
    expect(next).toBe(SLOT.replace("# ''The wake names its act.''", "# landed 2061ada51ffe · ''The wake names its act.''"));
    expect(K.workSlotActs(next).find((a) => a.n === 2)).toMatchObject({ landed: true, slug: "the-wake-names-its-act" });
    expect(K.landWorkAct(next, "the-wake-names-its-act", "2061ada51")).toBeNull();
    expect(K.landWorkAct(SLOT, "shims-quote-by-gate", "2061ada51")).toBeNull();
    expect(K.landWorkAct(SLOT, "nothing-here", "2061ada51")).toBeNull();
    expect(K.landWorkAct(SLOT, "the-wake-names-its-act", "not-a-sha")).toBeNull();
  });
  test("a wake-line slug holds the one-word law", () => {
    expect(K.ACT_SLUG.test("the-wake-names-its-act")).toBe(true);
    for (const bad of ["The-Wake", "two words", "-lead", "trail-", ""]) expect(K.ACT_SLUG.test(bad), bad).toBe(false);
  });
});
