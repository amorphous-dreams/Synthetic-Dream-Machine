/**
 * spirit-summons.test.ts — the summons' pure core: a shrine pinned by its canonical hash, the launch envelope and the msg fields its
 * stream carries (wake.burns.into-the-stream: the summons IS the stream; no wake record), the one wake line spoken from the stream's
 * address, and the reach and host paths a launch names. The wake line welds to the host launch tool: this suite runs `wakeLine`
 * through the tool's own `launchPlan`.
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, test } from "vitest";
import * as S from "../src/spirit-summons.js";

const H = "a".repeat(64);
const SHRINE = "lar:///ha.ka.ba/shrine/spirit/charter-fold";
const PIN = S.shrinePinOf(`${SHRINE}@${H}`)!;
const TAG = S.streamTagOf("cold-reader", "reader.cold.reads")!;
const launch = (words: Record<string, string> = {}, face: number | null = 1) => S.launchOf(TAG, PIN, { model: "claude-fable-5-2", ...words }, "lares-alpha", face);

describe("a stream names its Spirit's pet and its bearing, never #<n>", () => {
  test("a pet with # or a bearing off the three-term root names no stream; the session key derives from both", () => {
    expect(TAG).toEqual({ pet: "cold-reader", bearing: "reader.cold.reads", instance: S.streamInstanceOf("cold-reader", "reader.cold.reads") });
    expect(TAG.instance).toMatch(/^[0-9a-f]{8}$/);
    expect(S.streamTagOf("cold-reader", "reader.warm.reads")!.instance).not.toBe(TAG.instance);
    for (const [pet, bearing] of [["cold-reader#2", "reader.cold.reads"], ["cold-reader", "reader.cold"], ["cold-reader", "a.b.c.d"], ["Cold", "a.b.c"], ["cold-reader", ""]] as const) {
      expect(S.streamTagOf(pet, bearing), `${pet} ${bearing}`).toBeNull();
    }
  });
  test("the kind alone carries the grant: a worker writes, a thought reads", () => {
    expect(launch().grant).toBe("writer");
    expect(launch().address).toBe("cold-reader:writer/reader.cold.reads");
    expect(launch({ kind: "thought" }).address).toBe("cold-reader:reader/reader.cold.reads");
    expect(S.LAUNCH_KEYS as readonly string[]).not.toContain("craft");
    expect(S.FORGE_CRAFT).toBe("node");
  });
});

describe("the shrine pin", () => {
  test("reads only a spirit shrine with 64 hex", () => {
    expect(PIN).toEqual({ uri: SHRINE, hash: H, pet: "charter-fold" });
    for (const bad of [SHRINE, `${SHRINE}@abc`, `lar:///ha.ka.ba/memory/forge/x@${H}`, `${SHRINE}/two@${H}`, ""]) expect(S.shrinePinOf(bad), bad).toBeNull();
    expect(S.pinLine(PIN)).toBe(`${SHRINE}@${H}`);
  });
  test("a shrine reads named, never pinned (wake.speaks.the-nouns): a bare address names it, a hash it carries rides ignored, the guard burned", () => {
    expect(S.shrineRefOf(SHRINE)).toEqual({ uri: SHRINE, hash: "", pet: "charter-fold" });
    expect(S.shrineRefOf(`${SHRINE}@${H}`)).toEqual({ uri: SHRINE, hash: H, pet: "charter-fold" });
    for (const bad of [`lar:///ha.ka.ba/memory/forge/x`, `${SHRINE}/two`, "", "lar:///ha.ka.ba/shrine/spirit/Bad"]) expect(S.shrineRefOf(bad), bad).toBeNull();
    for (const gone of ["shrineHolds", "omLine", "shrineWakeLines"]) expect(S, gone).not.toHaveProperty(gone);
  });
  test("a ref splits on its last @ whose tail holds no slash; a hand-back's ref takes any hash word", () => {
    expect(S.refSplit("lar://a:b@host/x")).toEqual({ head: "lar://a:b@host/x", hash: null });
    expect(S.recordRefOf(`lar:///ha.ka.ba/memory/x@sha256:${H}`)).toEqual({ uri: "lar:///ha.ka.ba/memory/x", hash: `sha256:${H}` });
    for (const bad of ["lar:///x@", "lar:///x y", "memory/x@ab"]) expect(S.recordRefOf(bad), bad).toBeNull();
  });
  test("reads the hex out of every canonical base the door names", () => {
    expect(S.canonicalHex(`sha256:${H}`)).toBe(H);
    expect(S.canonicalHex(`partial:#/orders:sha256:${H}`)).toBe(H);
    expect(S.canonicalHex("nothing")).toBe("");
  });
});

describe("the launch envelope", () => {
  test("normalizes once: blanks drop, the cap defaults, and the fields round-trip through the entry", () => {
    const l = launch({ workdir: " /srv/bench ", log: "", kind: "worker" });
    expect(l.launchCap).toBe(S.DEFAULT_LAUNCH_CAP);
    expect(l.params).toEqual({ cap: "claude-cli", model: "claude-fable-5-2", workdir: "/srv/bench", kind: "worker" });
    const fields = S.launchFields(l);
    expect(fields).toMatchObject({ shrine: SHRINE, offerer: "lares-alpha", face: "1", workdir: "/srv/bench" });
    // The shrine rides by its address alone: the read-back names it with no hash, and the launch reads the same otherwise.
    expect(S.launchRead(TAG, fields)).toEqual({ ...l, shrine: { ...l.shrine, hash: "" } });
    expect(S.launchRead(TAG, { model: "x" })).toBeNull();
  });
  test("place rides the launch without inventing a default field; the stream's msg names the forge's hands where the summons names none", () => {
    const ordinary = launch();
    const placed = launch({ place: "herm-lanai" });
    expect(S.launchFields(ordinary)).not.toHaveProperty("place");
    expect(S.launchFields(placed)).toHaveProperty("place", "herm-lanai");
    expect(S.launchRead(TAG, S.launchFields(placed))?.params.place).toBe("herm-lanai");
    expect(S.summonsFields(ordinary)).toHaveProperty("place", "forge-node");
    expect(S.summonsFields(placed)).toHaveProperty("place", "herm-lanai");
  });
  test("THE SUMMONS IS THE STREAM: the msg fields land on `<shrine>/<bearing>`, its address crossing into the forge; the cause keys the launch, whatever hash the shrine reads", () => {
    const own = "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
    const a = S.summonsFields(launch());
    expect(S.launchStream(launch())).toBe(own);
    expect(S.launchStreamAddress(launch())).toBe("lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads");
    expect(a).toMatchObject({ "msg-to": "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads", "msg-from": "lares-alpha", listenable: "summons", subscribable: "om", place: "forge-node", shrine: SHRINE, face: "1" });
    expect(a["caused-by"]).toBe(`lares-alpha@${S.launchHashOf(launch()).slice(0, 16)}`);
    expect(S.summonsFields(S.launchOf(TAG, { ...PIN, hash: "b".repeat(64) }, { model: "claude-fable-5-2" }, "lares-alpha", 1))["caused-by"]).toBe(a["caused-by"]);
    expect(S.summonsFields(launch({ model: "claude-sonnet-5" }))["caused-by"]).not.toBe(a["caused-by"]);
    // No wake noun survives: no tag, no to/from field a title already says, no breath the launch seam has not asked.
    for (const gone of ["tags", "to", "from", "stream", "bearing", "breath", "instance", "launch-hash", "launched"]) expect(a).not.toHaveProperty(gone);
    for (const gone of ["wakeWrite", "wakeRead", "wakeOf", "WAKE_TAG", "circlesHeld", "wakeLineOfRecord", "wakeStreamOf"]) expect(S, gone).not.toHaveProperty(gone);
    expect(S.breathOf({ breath: "om" })).toBe("om");
    expect(S.breathOf({ breath: "cut" })).toBe("cut");
    expect(S.breathOf({ breath: "standing" })).toBeNull();
  });
  test("no reach rides a summons: the launch keys name no allowed-tools, and the hash never reads one (hospitality, never fetters)", () => {
    expect(S.LAUNCH_KEYS as readonly string[]).not.toContain("allowed-tools");
    expect(S.launchHashOf(launch({ "allowed-tools": "Bash(lares:*)" }))).toBe(S.launchHashOf(launch()));
    expect(S.summonsFields(launch({ "allowed-tools": "Read" }))).not.toHaveProperty("allowed-tools");
    expect(S.streamWakeLines(S.streamPartsOf(`${SHRINE}/reader.cold.reads`)!, 1, S.summonsFields(launch()))).not.toMatch(/^reach:/m);
    for (const gone of ["GUEST_REACH", "REACH_WIDENS", "ALLOWED_TOOLS", "launchReach"]) expect(S, gone).not.toHaveProperty(gone);
  });
  test("an unknown cap, a flag-shaped model, and a relative or blank path each refuse", () => {
    expect(S.launchHolds(launch({ workdir: "/srv/bench", log: "/srv/logs/a.log" }))).toBeNull();
    expect(S.launchHolds(launch({ cap: "gemini-cli" }))?.code).toBe("launch-cap-unknown");
    expect(S.launchHolds(launch({ model: "--yolo" }))?.code).toBe("launch-model-malformed");
    expect(S.launchHolds(launch({ workdir: "bench/here" }))?.code).toBe("launch-path-malformed");
    expect(S.launchHolds(launch({ log: "/srv/logs/two words.log" }))?.code).toBe("launch-path-malformed");
    expect(S.launchHolds(launch({ "doors-only": "yes" }))?.code).toBe("launch-doors-only-malformed");
    expect(S.launchHolds(launch({ cap: "copilot-cli" }))?.code).toBe("launch-copilot-doors-only");
    expect(S.launchHolds(launch({ cap: "copilot-cli", "doors-only": "true" }))).toBeNull();
    expect(S.launchDoorsOnly(launch({ "doors-only": "true" }))).toBe(true);
    expect(S.launchDoorsOnly(launch())).toBe(false);
  });
  test("the wake lines read the shrine's slots and the stream, never a mandate record", () => {
    const own = "lar:///ha.ka.ba/shrine/spirit/cold-reader";
    const text = S.streamWakeLines(S.streamPartsOf(`${own}/reader.cold.reads`)!, 1, S.summonsFields(launch({ workdir: "/srv/bench" })));
    // The shrine reads as one sentence: the intent, the kulana, then the streams view by its filter; no slot of the old shape stands.
    const slots = text.split("\n").filter((l) => l.includes("slot='#/")).map((l) => /slot='(#\/[a-z-]+)'/.exec(l)![1]);
    expect(slots).toEqual(["#/intent", "#/kulana"]);
    expect(text).toContain(`streams: lares get filter='[prefix[${own}/]sort[title]]' recipe=default face=1`);
    for (const old of ["#/work-drives", "#/open", "#/attention", "#/grant", "#/entry", "#/orders", "#/carry-shape", "mandate"]) expect(text).not.toContain(old);
    expect(text).toContain(`lares spirit ah cold-reader add=<words> face=1 (it lands in ${own}/reader.cold.reads, never in the view)`);
    expect(text).toContain("lares spirit hum cold-reader bearing=reader.cold.reads file=- face=1");
    expect(text).not.toMatch(/cold-reader#/);
    expect(S.streamWakeLines(S.streamPartsOf(`${own}/reader.cold.reads`)!, null, null)).toContain("hum (the stream's end)");
  });
});

describe("every refusal names its cure and carries no copula", () => {
  test("each message leads with its code, holds a backticked command, and no form of the copula", () => {
    const all = [
      S.launchHolds(launch({ cap: "x" }))!, S.launchHolds(launch({ model: "-x" }))!,
      S.launchHolds(launch({ workdir: "relative/dir" }))!,
    ];
    for (const r of all) {
      expect(r.message.startsWith(`${r.code}: `), r.code).toBe(true);
      expect(r.message, r.code).toMatch(/`[^`]*lares [^`]+`/);
      expect(r.message, r.code).not.toMatch(/\b(is|are|was|were|be|been|being|am)\b/);
    }
  });
});

describe("one wake line: the core writes it and the host launch tool takes it", () => {
  const TOOL = fileURLToPath(new URL("../../../tools/summon-launch.mjs", import.meta.url));
  const tool = async (): Promise<{ WAKE_LINE: RegExp; launchPlan: (ask: { cap: string; prompt: string; model?: string | null }) => { pet: string; bearing: string; address: string; shrine: string; argv: string[] } }> =>
    await import(/* @vite-ignore */ pathToFileURL(TOOL).href);
  const OWN = "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  const FORGE_OWN = "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  test("the pattern matches every line wakeLine writes, with and without a face: the pet and its own stream's address, the island leading it", () => {
    for (const l of [launch(), launch({}, null), launch({ kind: "thought" })]) {
      const hit = S.WAKE_LINE.exec(S.wakeLine(l))!;
      expect(hit, S.wakeLine(l)).not.toBeNull();
      expect([hit[1], hit[3], hit[4]]).toEqual([l.pet, "forge", l.pet]);
      expect(hit[2]).toBe(FORGE_OWN);
      expect(S.wakeLineOfStream(S.launchStream(l), S.summonsFields(l), S.SUMMONS_ISLAND)).toBe(S.wakeLine(l));
    }
    expect(S.wakeLine(launch())).toBe(`lares spirit om cold-reader stream=${FORGE_OWN} face=1`);
    expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=${OWN}`)).toBe(true);
    expect(S.WAKE_LINE.test(`${S.wakeLine(launch())}\nand a brief`)).toBe(false);
    expect(S.WAKE_LINE.test(`wake as cold-reader (cold-reader:writer/reader.cold.reads): lares spirit om cold-reader shrine=${S.pinLine(PIN)} bearing=reader.cold.reads face=1`)).toBe(false);
    expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=${OWN} act=x`)).toBe(false);
    for (const bad of ["lar://Forge/", "lar://x@y/", "lar://forge:default/"]) expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=${bad}ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads`), bad).toBe(false);
  });
  test("a stream title reads apart into its pet, its shrine and its name; an address reads its island; the stream itself speaks the line or nothing", () => {
    expect(S.streamPartsOf(OWN)).toEqual({ pet: "cold-reader", shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader", name: "reader.cold.reads", title: OWN });
    expect(S.streamPartsOf("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")?.name).toBe("#/intent");
    for (const bad of ["lar:///ha.ka.ba/shrine/spirit/cold-reader", "lar:///ha.ka.ba/shrine/spirit/cold-reader#/kulana", "lar:///ha.ka.ba/memory/x/y"]) expect(S.streamPartsOf(bad), bad).toBeNull();
    expect(S.streamRefOf(FORGE_OWN)).toMatchObject({ pet: "cold-reader", title: OWN, island: "forge", address: FORGE_OWN });
    expect(S.streamRefOf(OWN)).toMatchObject({ title: OWN, island: null });
    for (const bad of ["forge:" + OWN, "lar://forge/ha.ka.ba/memory/wake/x", "lar://Forge/ha.ka.ba/shrine/spirit/cold-reader/x", ""]) expect(S.streamRefOf(bad), bad).toBeNull();
    expect(S.streamAddressOf(OWN, null)).toBe(OWN);
    expect(S.streamAddressOf(OWN, "forge")).toBe(FORGE_OWN);
    // A reader binds an island to the space it runs through the book its label records hold; an island it binds none for reads out of reach.
    const book = S.islandBookOfRecords([{ title: S.islandLabelTitle("forge", "forge") }]);
    expect([S.spaceOfIsland("forge", "default", book), S.spaceOfIsland(null, "default", book), S.spaceOfIsland("elyncia", "default", book)]).toEqual(["forge", "default", null]);
    expect("recipeOfRealm" in S).toBe(false);
    // THE CARRIAGE ACT absolutizes here to there; a reader strips only its own island.
    expect(S.carriedAddress(OWN, "forge")).toBe(FORGE_OWN);
    expect(S.carriedAddress(FORGE_OWN, "herm")).toBe(FORGE_OWN);
    expect(S.islandOf(FORGE_OWN)).toBe("forge");
    expect(S.islandOf(OWN)).toBeNull();
    expect(S.hereAddressOf(FORGE_OWN, "forge")).toBe(OWN);
    expect(S.hereAddressOf(OWN, "forge")).toBe(OWN);
    expect(S.hereAddressOf(FORGE_OWN, null)).toBeNull();
    expect(S.hereAddressOf(FORGE_OWN, "herm")).toBeNull();
    expect(S.wakeLineOfStream(OWN, {})).toBe(`lares spirit om cold-reader stream=${OWN}`);
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent", { face: "2" })).toBe("lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent face=2");
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/memory/wake/0123456789abcdef", {})).toBeNull();
  });
  test("the host tool carries the same wake pattern, and its launchPlan takes the line the core writes", async () => {
    const t = await tool();
    expect(t.WAKE_LINE.source).toBe(S.WAKE_LINE.source);
    const l = launch();
    const plan = t.launchPlan({ cap: S.DEFAULT_LAUNCH_CAP, prompt: S.wakeLine(l), model: S.launchModel(l) });
    expect(plan).toMatchObject({ pet: l.pet, bearing: l.bearing, shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader" });
    expect(plan.argv[plan.argv.indexOf("-p") + 1]).toContain(`lares spirit om ${l.pet} stream=${FORGE_OWN} face=1`);
  });
  test("a wake on a stream leads with its address, read where it rests, its act and errand off the stream's own fields, and the close that lands there", () => {
    const lead = S.streamWakeLines(S.streamPartsOf(OWN)!, 1, { act: "read-the-far-bank", "errand-note": "carry it" }, "forge");
    expect(lead.split("\n")[0]).toMatch(/^stream: lar:\/\/forge\/ha\.ka\.ba\/shrine\/spirit\/cold-reader\/reader\.cold\.reads · .*breathes at forge, apart from this reader \(the door resolves its address to the wiki holding it: the realm's own wikis, else the island's space forge\) and reads live · face h1$/);
    // The orders hand the address back whole: the door resolves it through the realm's own wikis, never the realm's name as a recipe.
    expect(lead).toContain(`your orders: lares get title='${FORGE_OWN}' face=1`);
    expect(lead).toContain("your act: read-the-far-bank");
    expect(lead).toContain("errand note (the summoner's task for you): carry it");
    expect(lead).toContain(`(it lands in ${FORGE_OWN}, never in the view)`);
    expect(lead).toContain("lares spirit hum cold-reader bearing=reader.cold.reads file=- face=1 (the report on stdin lands as words in the same stream");
    const home = S.streamWakeLines(S.streamPartsOf(OWN)!, null, null);
    expect(home).toContain(`your orders: lares get title='${OWN}' recipe=default`);
    expect(home).toContain("breathes beside its shrine");
  });
});

describe("the summons door trues: the pin's hash forms and the errand a summons carries", () => {
  test("a pin takes the hash forms the get door hands, and stores bare hex", () => {
    for (const word of [H, `sha256:${H}`, `card:sha256:${H}`]) expect(S.shrinePinOf(`${SHRINE}@${word}`)?.hash, word).toBe(H);
    expect(S.pinHexOf(`card:${H}`)).toBe(H);
    expect(S.pinHexOf(`sha256:${H.slice(1)}`)).toBeNull();
  });
  test("a note and an about ride the entry under errand fields, round-trip through launchRead, and change the launch hash", () => {
    const plain = launch();
    const errand = launch({ note: "read PR 412 cold", about: "lar:///ha.ka.ba/memory/state/course" });
    const fields = S.launchFields(errand);
    expect(fields).toMatchObject({ "errand-note": "read PR 412 cold", "errand-about": "lar:///ha.ka.ba/memory/state/course" });
    expect(fields).not.toHaveProperty("note");
    expect(fields).not.toHaveProperty("about");
    expect(S.LAUNCH_FIELDS).toEqual(expect.arrayContaining(["errand-note", "errand-about"]));
    expect(S.launchRead(TAG, fields)?.params).toMatchObject({ note: "read PR 412 cold", about: "lar:///ha.ka.ba/memory/state/course" });
    expect(S.launchHashOf(errand)).not.toBe(S.launchHashOf(plain));
  });
  test("the wake's lead hands the body its errand, and a malformed note or about refuses", () => {
    const errand = launch({ note: "read PR 412 cold", about: "lar:///ha.ka.ba/memory/state/course" });
    const lead = S.streamWakeLines(S.streamPartsOf(S.launchStream(errand))!, 1, S.summonsFields(errand), S.SUMMONS_ISLAND);
    expect(lead).toContain("errand note (the summoner's task for you): read PR 412 cold");
    expect(lead).toContain("errand about (the summoner's task for you): lar:///ha.ka.ba/memory/state/course");
    expect(S.launchHolds(errand)).toBeNull();
    expect(S.launchHolds(launch({ note: "x".repeat(301) }))?.code).toBe("launch-note-malformed");
    expect(S.launchHolds(launch({ note: "two\nlines" }))?.code).toBe("launch-note-malformed");
    expect(S.launchHolds(launch({ about: "no-record" }))?.code).toBe("launch-about-malformed");
  });
});

describe("the wake names its act (the-wake.names.its-act)", () => {
  test("act rides the launch as a slug (a heading names the same act), and the one wake line carries it after the face", () => {
    const byHeading = launch({ act: "The wake names its act." });
    expect(S.paramOf(byHeading, "act")).toBe("the-wake-names-its-act");
    expect(S.launchHashOf(byHeading)).toBe(S.launchHashOf(launch({ act: "the-wake-names-its-act" })));
    expect(S.launchHashOf(byHeading)).not.toBe(S.launchHashOf(launch()));
    // The act rides the stream's fields, never the line: the line speaks the stream alone.
    expect(S.wakeLine(byHeading)).toBe(S.wakeLine(launch()));
    expect(S.summonsFields(byHeading)["act"]).toBe("the-wake-names-its-act");
  });
  test("the launch reads back off its entry's fields with the act, and a malformed act refuses by name", () => {
    const l = launch({ act: "the-wake-names-its-act" });
    const read = S.launchRead(TAG, S.launchFields(l))!;
    expect(S.paramOf(read, "act")).toBe("the-wake-names-its-act");
    const bad = S.launchHolds(launch({ act: "!!!" }));
    expect(bad?.code).toBe("launch-act-malformed");
    expect(bad?.message).not.toMatch(/\b(is|are|was|were|be|been|being|am)\b/);
    expect(S.launchHolds(l)).toBeNull();
  });
  test("the act the stream names leads the lines after its orders, and the hum names the landed head it owes", () => {
    const l = launch({ act: "the-wake-names-its-act" });
    const lines = S.streamWakeLines(S.streamPartsOf(S.launchStream(l))!, 1, S.summonsFields(l), S.SUMMONS_ISLAND).split("\n");
    expect(lines[0]).toMatch(/^stream: lar:\/\/forge\/ha\.ka\.ba\/shrine\/spirit\/cold-reader\/reader\.cold\.reads · /);
    expect(lines[1]).toMatch(/^your orders: /);
    expect(lines[2]).toMatch(/^your act: the-wake-names-its-act · the act your wake names/);
    expect(lines.join("\n")).toContain("landed=<head sha>");
    const plain = S.streamWakeLines(S.streamPartsOf(S.launchStream(launch()))!, 1, S.summonsFields(launch()));
    expect(plain).not.toContain("your act:");
    expect(plain).not.toContain("landed=<head sha>");
  });
});
