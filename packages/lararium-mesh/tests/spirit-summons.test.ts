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
  test("place rides the launch without inventing a default field; the stream lives where its place listens, the herm by default and the forge where a word asks a bench", () => {
    const ordinary = launch();
    const placed = launch({ place: "herm-lanai" });
    expect(S.launchFields(ordinary)).not.toHaveProperty("place");
    expect(S.launchFields(placed)).toHaveProperty("place", "herm-lanai");
    expect(S.launchRead(TAG, S.launchFields(placed))?.params.place).toBe("herm-lanai");
    expect(S.summonsFields(ordinary)).toHaveProperty("place", "herm-lanai");
    expect(S.summonsFields(placed)).toHaveProperty("place", "herm-lanai");
    const doors = launch({ "doors-only": "true" }), atForge = launch({ "doors-only": "true", place: "forge-node" });
    const craft = [launch({ kind: "worker" }), launch({ branch: "bench/a/b" }), launch({ "doors-only": "false" })];
    expect(craft.map(S.summonsPlace)).toEqual(["forge-node", "forge-node", "forge-node"]);
    expect([S.summonsDoorsOnly(ordinary), S.summonsDoorsOnly(craft[0]!), S.summonsFields(ordinary)["doors-only"]]).toEqual([true, false, "true"]);
    expect([ordinary, placed, doors, atForge].map((l) => [S.summonsPlace(l), S.launchStreamAddress(l).slice(0, 11)])).toEqual([
      ["herm-lanai", "lar://herm/"], ["herm-lanai", "lar://herm/"], ["herm-lanai", "lar://herm/"], ["forge-node", "lar://forge"],
    ]);
    expect(S.summonsFields(doors)).toMatchObject({ place: "herm-lanai", "msg-to": S.launchStreamAddress(doors) });
    expect(S.wakeLine(doors)).toContain("lar://herm/");
  });
  test("THE SUMMONS IS THE STREAM: the msg fields land on `<shrine>/<bearing>`, its address crossing into the herm; the cause keys the launch, whatever hash the shrine reads", () => {
    const own = "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
    const a = S.summonsFields(launch());
    expect(S.launchStream(launch())).toBe(own);
    expect(S.launchStreamAddress(launch())).toBe("lar://herm/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads");
    expect(a).toMatchObject({ "msg-to": "lar://herm/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads", "msg-from": "lares-alpha", listenable: "summons", subscribable: "om", place: "herm-lanai", shrine: SHRINE, face: "1" });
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
    expect(Object.keys(S.streamWaking(S.streamPartsOf(`${SHRINE}/reader.cold.reads`)!, S.summonsFields(launch())))).not.toContain("reach");
    for (const gone of ["GUEST_REACH", "REACH_WIDENS", "ALLOWED_TOOLS", "launchReach"]) expect(S, gone).not.toHaveProperty(gone);
  });
  test("an unknown cap, a flag-shaped model, and a relative or blank path each refuse", () => {
    expect(S.launchHolds(launch({ workdir: "/srv/bench", log: "/srv/logs/a.log" }))).toBeNull();
    expect(S.launchHolds(launch({ cap: "gemini-cli" }))?.code).toBe("launch-cap-unknown");
    expect(S.launchHolds(launch({ model: "--yolo" }))?.code).toBe("launch-model-malformed");
    expect(S.launchHolds(launch({ workdir: "bench/here" }))?.code).toBe("launch-path-malformed");
    expect(S.launchHolds(launch({ log: "/srv/logs/two words.log" }))?.code).toBe("launch-path-malformed");
    expect(S.launchHolds(launch({ "doors-only": "yes" }))?.code).toBe("launch-doors-only-malformed");
    expect(S.launchHolds(launch({ cap: "copilot-cli", place: "forge-node" }))?.code).toBe("launch-copilot-doors-only");
    expect(S.launchHolds(launch({ cap: "copilot-cli" })), "the lanai holds the doors alone").toBeNull();
    expect(S.launchHolds(launch({ cap: "copilot-cli", "doors-only": "true" }))).toBeNull();
    expect(S.launchDoorsOnly(launch({ "doors-only": "true" }))).toBe(true);
    expect(S.launchDoorsOnly(launch())).toBe(false);
  });
  test("ONE CARD: a wake on a stream hands its card fields alone (the template composes every line), never a line of prose", () => {
    const own = "lar:///ha.ka.ba/shrine/spirit/cold-reader";
    const fields = S.streamWaking(S.streamPartsOf(`${own}/reader.cold.reads`)!, { ...S.summonsFields(launch({ workdir: "/srv/bench" })), text: " carry it \n" });
    expect(fields).toEqual({ at: `${own}/reader.cold.reads`, model: "claude-fable-5-2", words: "carry it", setter: "lares-alpha" });
    expect(S, "streamWakeLines").not.toHaveProperty("streamWakeLines");
    expect(S.streamWaking(S.streamPartsOf(`${own}/reader.cold.reads`)!, null)).toEqual({ at: `${own}/reader.cold.reads`, model: "", words: "", setter: "" });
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
  const tool = async (): Promise<{ WAKE_LINE: RegExp; launchPlan: (ask: { cap: string; prompt: string; model?: string | null }) => { pet: string; bearing: string; address: string; shrine: string; turn: string } }> =>
    await import(/* @vite-ignore */ pathToFileURL(TOOL).href);
  const OWN = "lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  const FORGE_OWN = "lar://forge/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  const HERM_OWN = "lar://herm/ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads";
  test("the pattern matches every line wakeLine writes, whatever face the summoner wore: the pet and its own stream's address, the island leading it", () => {
    for (const [l, island, own] of [[launch(), "herm", HERM_OWN], [launch({}, null), "herm", HERM_OWN], [launch({ kind: "thought" }), "herm", HERM_OWN], [launch({ place: "forge-node" }), "forge", FORGE_OWN]] as const) {
      const hit = S.WAKE_LINE.exec(S.wakeLine(l))!;
      expect(hit, S.wakeLine(l)).not.toBeNull();
      expect([hit[1], hit[3], hit[4]]).toEqual([l.pet, island, l.pet]);
      expect(hit[2]).toBe(own);
      expect(S.wakeLineOfStream(S.launchStream(l), S.summonsIsland(l))).toBe(S.wakeLine(l));
    }
    expect(S.wakeLine(launch())).toBe(`lares spirit om cold-reader stream=${HERM_OWN}`);
    expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=${OWN} face=1`)).toBe(false);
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
    // THE CARRIAGE ACT absolutizes here to there; a stream's address names its island.
    expect(S.carriedAddress(OWN, "forge")).toBe(FORGE_OWN);
    expect(S.carriedAddress(FORGE_OWN, "herm")).toBe(FORGE_OWN);
    expect([S.streamRefOf(FORGE_OWN)?.island, S.streamRefOf(OWN)?.island]).toEqual(["forge", null]);
    expect(S.wakeLineOfStream(OWN)).toBe(`lares spirit om cold-reader stream=${OWN}`);
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")).toBe("lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent");
    expect(S.wakeLineOfStream("lar:///ha.ka.ba/memory/wake/0123456789abcdef")).toBeNull();
  });
  test("the host tool carries the same wake pattern, and its launchPlan takes the line the core writes", async () => {
    const t = await tool();
    expect(t.WAKE_LINE.source).toBe(S.WAKE_LINE.source);
    const l = launch();
    const plan = t.launchPlan({ cap: S.DEFAULT_LAUNCH_CAP, prompt: S.wakeLine(l), model: S.launchModel(l) });
    expect(plan).toMatchObject({ pet: l.pet, bearing: l.bearing, shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader" });
    expect(plan.turn).toContain(`lares spirit om ${l.pet} stream=${HERM_OWN}`);
  });
  test("a wake on a stream hands its address as it rests (absolute where it crosses), and its words off the stream's own fields", () => {
    const crossed = S.streamWaking(S.streamPartsOf(OWN)!, { act: "read-the-far-bank", text: "carry it" }, "forge");
    expect(crossed).toEqual({ at: FORGE_OWN, model: "", words: "carry it", setter: "" });
    expect(S.streamWaking(S.streamPartsOf(OWN)!, null).at).toBe(OWN);
  });
});

describe("the summons door trues: the pin's hash forms, and the task rests in the shrine", () => {
  test("a pin takes the hash forms the get door hands, and stores bare hex", () => {
    for (const word of [H, `sha256:${H}`, `card:sha256:${H}`]) expect(S.shrinePinOf(`${SHRINE}@${word}`)?.hash, word).toBe(H);
    expect(S.pinHexOf(`card:${H}`)).toBe(H);
    expect(S.pinHexOf(`sha256:${H.slice(1)}`)).toBeNull();
  });
  test("a summons carries no errand: note and about name no launch param, and its stream lays no errand field", () => {
    expect(S.LAUNCH_KEYS).not.toContain("note");
    expect(S.LAUNCH_KEYS).not.toContain("about");
    expect(S.LAUNCH_FIELDS.filter((f) => f.startsWith("errand"))).toEqual([]);
    const l = launch({ note: "read PR 412 cold", about: "lar:///ha.ka.ba/memory/state/course" });
    expect(Object.keys(S.summonsFields(l)).filter((f) => /errand|^note$|^about$/.test(f))).toEqual([]);
    expect(S.launchHashOf(l)).toBe(S.launchHashOf(launch()));
  });
});

describe("the summons wakes the stream its title names (an-owed-act-is-a-stream-tiddler)", () => {
  test("act names no launch param: the line, the hash and the stream's fields read the same with it or without", () => {
    expect(S.LAUNCH_KEYS).not.toContain("act");
    const l = launch({ act: "the-wake-names-its-act" });
    expect(S.paramOf(l, "act" as never)).toBeNull();
    expect(S.launchHashOf(l)).toBe(S.launchHashOf(launch()));
    expect(S.wakeLine(l)).toBe(S.wakeLine(launch()));
    expect(S.summonsFields(l)["act"]).toBeUndefined();
    expect(S.launchHolds(l)).toBeNull();
  });
});
