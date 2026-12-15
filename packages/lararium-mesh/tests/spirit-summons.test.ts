/**
 * spirit-summons.test.ts — the summons' pure core: a shrine pinned by its canonical hash, the launch envelope its first stream
 * entry carries, the edge keyed by the launch hash, the one wake line, and the reach and host paths a launch names. The wake
 * line welds to the host launch tool: this suite runs `wakeLine` through the tool's own `launchPlan`.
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
  test("holds only the exact live canonical hash; a missing or moved shrine refuses", () => {
    expect(S.shrineHolds(PIN, H, "lares msg to=x")).toBeNull();
    expect(S.shrineHolds(PIN, null, "lares msg to=x")?.code).toBe("shrine-unknown");
    const moved = S.shrineHolds(PIN, "b".repeat(64), `lares msg to=cold-reader shrine=${SHRINE}@${H} bearing=reader.cold.reads`)!;
    expect(moved.code).toBe("shrine-moved");
    expect(moved.message).toContain(`shrine=${SHRINE}@${"b".repeat(64)}`);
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
    expect(fields).toMatchObject({ shrine: `${SHRINE}@${H}`, offerer: "lares-alpha", face: "1", workdir: "/srv/bench" });
    expect(S.launchRead(TAG, fields)).toEqual(l);
    expect(S.launchRead(TAG, { model: "x" })).toBeNull();
  });
  test("place rides the summon entry and wake without inventing a default field", () => {
    const ordinary = launch();
    const placed = launch({ place: "forge-node" });
    expect(S.launchFields(ordinary)).not.toHaveProperty("place");
    expect(S.launchFields(placed)).toHaveProperty("place", "forge-node");
    expect(S.launchRead(TAG, S.launchFields(placed))?.params.place).toBe("forge-node");
    expect(S.wakeWrite(placed).fields).toHaveProperty("place", "forge-node");
    expect(S.wakeWrite(placed).uri).not.toBe(S.wakeWrite(ordinary).uri);
  });
  test("the same pin, bearing and params name the same wake; another param or bearing names another wake, never another pin", () => {
    const a = S.wakeWrite(launch());
    expect(S.wakeWrite(launch()).uri).toBe(a.uri);
    const b = S.wakeWrite(launch({ model: "claude-sonnet-5" }));
    expect(b.uri).not.toBe(a.uri);
    expect(b.fields["shrine"]).toBe(a.fields["shrine"]);
    expect(S.wakeWrite(S.launchOf(S.streamTagOf("cold-reader", "reader.warm.reads")!, PIN, { model: "claude-fable-5-2" }, "lares-alpha", 1)).uri).not.toBe(a.uri);
    expect(a.fields).not.toHaveProperty("tag");
    expect(JSON.stringify(a.fields)).not.toContain("#");
    expect(a.uri.startsWith("lar:///ha.ka.ba/memory/wake/")).toBe(true);
    expect(a.fields).toMatchObject({ tags: "wake", to: "cold-reader", bearing: "reader.cold.reads" });
    // THE SUMMONS RECORD'S YANG RESIDUE BURNS: no number, no launch hash, no ask/answer/launched fields, no `launch-cap`.
    for (const gone of ["instance", "pet", "launch-hash", "launch-cap", "forked", "launched", "ask-round", "answered-round"]) expect(a.fields).not.toHaveProperty(gone);
    expect(S.wakeRead(a.uri, a.fields)).toMatchObject({ shrine: `${SHRINE}@${H}`, pet: "cold-reader", bearing: "reader.cold.reads", address: "cold-reader:writer/reader.cold.reads", breath: null, returned: null });
    expect(S.wakeRead(a.uri, { ...a.fields, breath: "om" })?.breath).toBe("om");
    expect(S.wakeRead(a.uri, {})).toBeNull();
  });
  test("no reach rides a summons: the launch keys name no allowed-tools, and the hash never reads one (hospitality, never fetters)", () => {
    expect(S.LAUNCH_KEYS as readonly string[]).not.toContain("allowed-tools");
    expect(S.wakeWrite(launch({ "allowed-tools": "Bash(lares:*)" })).hash).toBe(S.wakeWrite(launch()).hash);
    expect(S.wakeWrite(launch({ "allowed-tools": "Read" })).fields).not.toHaveProperty("allowed-tools");
    expect(S.shrineWakeLines(TAG, PIN, launch(), 1)).not.toMatch(/^reach:/m);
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
  test("the wake lines read the shrine's slots and the launch, never a mandate record", () => {
    const text = S.shrineWakeLines(TAG, PIN, launch({ workdir: "/srv/bench" }), 1);
    expect(text).toContain(`shrine: ${SHRINE}@${H}`);
    // The shrine reads as one sentence: the intent, the kulana, then the streams view by its filter; no slot of the old shape stands.
    const slots = text.split("\n").filter((l) => l.includes("slot='#/")).map((l) => /slot='(#\/[a-z-]+)'/.exec(l)![1]);
    expect(slots).toEqual(["#/intent", "#/kulana"]);
    expect(text).toContain(`streams: lares get filter='[prefix[${SHRINE}/]sort[title]]' recipe=default face=1`);
    for (const old of ["#/work-drives", "#/open", "#/attention", "#/grant", "#/entry"]) expect(text).not.toContain(old);
    expect(text).not.toContain("#/orders");
    expect(text).not.toContain("#/carry-shape");
    expect(text).toContain("workdir: /srv/bench");
    expect(text).not.toContain("mandate");
    expect(text).toContain(`lares spirit ah ${TAG.pet} add=<words> face=1 (it lands in ${SHRINE}/${TAG.bearing}, never in the view)`);
    expect(text).toContain("you wake as cold-reader (cold-reader:writer/reader.cold.reads)");
    expect(text).toContain("lares spirit hum cold-reader bearing=reader.cold.reads file=- face=1");
    expect(text).not.toMatch(/cold-reader#/);
    expect(S.shrineWakeLines(TAG, PIN, null, null)).toContain("no summoned entry stands");
    expect(S.shrineWakeLines(TAG, PIN, null, null)).toContain("hum (the stream's end)");
  });
});

describe("every refusal names its cure and carries no copula", () => {
  test("each message leads with its code, holds a backticked command, and no form of the copula", () => {
    const all = [
      S.shrineHolds(PIN, null, "lares msg to=x")!, S.shrineHolds(PIN, "b".repeat(64), "lares msg to=x")!,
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
  test("the pattern matches every line wakeLine writes, with and without a face: the pet and its own stream, spoken from the wake's nouns", () => {
    for (const l of [launch(), launch({}, null), launch({ kind: "thought" })]) {
      const hit = S.WAKE_LINE.exec(S.wakeLine(l))!;
      expect(hit, S.wakeLine(l)).not.toBeNull();
      expect([hit[1], hit[3]]).toEqual([l.pet, l.pet]);
      expect(hit[2]).toBe(OWN);
      expect(S.wakeLineOfRecord(S.wakeWrite(l).fields)).toBe(S.wakeLine(l));
    }
    expect(S.wakeLine(launch())).toBe(`lares spirit om cold-reader stream=${OWN} face=1`);
    expect(S.wakeWrite(launch()).fields).toMatchObject({ to: "cold-reader", stream: OWN });
    expect(S.WAKE_LINE.test(`${S.wakeLine(launch())}\nand a brief`)).toBe(false);
    expect(S.WAKE_LINE.test(`wake as cold-reader (cold-reader:writer/reader.cold.reads): lares spirit om cold-reader shrine=${S.pinLine(PIN)} bearing=reader.cold.reads face=1`)).toBe(false);
    expect(S.WAKE_LINE.test(`lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader/reader.cold.reads act=x`)).toBe(false);
  });
  test("a stream title reads apart into its pet, its shrine and its name; the record's nouns speak the line or nothing", () => {
    expect(S.streamPartsOf(OWN)).toEqual({ pet: "cold-reader", shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader", name: "reader.cold.reads", title: OWN });
    expect(S.streamPartsOf("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")?.name).toBe("#/intent");
    for (const bad of ["lar:///ha.ka.ba/shrine/spirit/cold-reader", "lar:///ha.ka.ba/shrine/spirit/cold-reader#/kulana", "lar:///ha.ka.ba/memory/x/y"]) expect(S.streamPartsOf(bad), bad).toBeNull();
    expect(S.wakeLineOfRecord({ to: "cold-reader", stream: "reader.cold.reads" })).toBe(`lares spirit om cold-reader stream=${OWN}`);
    expect(S.wakeLineOfRecord({ to: "cold-reader", stream: "#/intent", face: "2" })).toBe("lares spirit om cold-reader stream=lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent face=2");
    expect(S.wakeLineOfRecord({ to: "cold-reader", stream: "lar:///ha.ka.ba/shrine/spirit/other/reader.cold.reads" })).toBeNull();
    expect(S.wakeLineOfRecord({ to: "cold-reader" })).toBeNull();
  });
  test("the host tool carries the same wake pattern, and its launchPlan takes the line the core writes", async () => {
    const t = await tool();
    expect(t.WAKE_LINE.source).toBe(S.WAKE_LINE.source);
    const l = launch();
    const plan = t.launchPlan({ cap: S.DEFAULT_LAUNCH_CAP, prompt: S.wakeLine(l), model: S.launchModel(l) });
    expect(plan).toMatchObject({ pet: l.pet, bearing: l.bearing, shrine: "lar:///ha.ka.ba/shrine/spirit/cold-reader" });
    expect(plan.argv[plan.argv.indexOf("-p") + 1]).toContain(`lares spirit om ${l.pet} stream=${OWN} face=1`);
  });
  test("a wake on a stream leads with the stream, read live, its act and errand off the wake record, and the close that lands there", () => {
    const lead = S.streamWakeLines(S.streamPartsOf(OWN)!, 1, { act: "read-the-far-bank", "errand-note": "carry it" });
    expect(lead.split("\n")[0]).toMatch(/^stream: lar:\/\/\/ha\.ka\.ba\/shrine\/spirit\/cold-reader\/reader\.cold\.reads · .*never pinned · face h1$/);
    expect(lead).toContain("your act: read-the-far-bank");
    expect(lead).toContain("errand note (the summoner's task for you): carry it");
    expect(lead).toContain(`(it lands in ${OWN}, never in the view)`);
    expect(lead).toContain("lares spirit hum cold-reader bearing=reader.cold.reads file=- face=1");
    const intent = S.streamWakeLines(S.streamPartsOf("lar:///ha.ka.ba/shrine/spirit/cold-reader#/intent")!, null, { act: "ship-crates" });
    expect(intent).toContain("(it lands in lar:///ha.ka.ba/shrine/spirit/cold-reader/ship-crates, never in the view)");
    expect(intent).toContain("lares spirit hum cold-reader file=-");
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
    const lead = S.shrineWakeLines(TAG, PIN, errand, 1);
    expect(lead).toContain("read PR 412 cold");
    expect(lead).toContain("lar:///ha.ka.ba/memory/state/course");
    expect(S.launchHolds(errand)).toBeNull();
    expect(S.launchHolds(launch({ note: "x".repeat(301) }))?.code).toBe("launch-note-malformed");
    expect(S.launchHolds(launch({ note: "two\nlines" }))?.code).toBe("launch-note-malformed");
    expect(S.launchHolds(launch({ about: "no-record" }))?.code).toBe("launch-about-malformed");
  });
});

describe("the wake names its act (the-wake.names.its-act)", () => {
  const SERVED = { slug: "the-wake-names-its-act", heading: "The wake names its act", text: "''The wake names its act.'' The narrow cut of S7.", landed: false };
  test("act rides the launch as a slug (a heading names the same act), and the one wake line carries it after the face", () => {
    const byHeading = launch({ act: "The wake names its act." });
    expect(S.paramOf(byHeading, "act")).toBe("the-wake-names-its-act");
    expect(S.launchHashOf(byHeading)).toBe(S.launchHashOf(launch({ act: "the-wake-names-its-act" })));
    expect(S.launchHashOf(byHeading)).not.toBe(S.launchHashOf(launch()));
    // The act rides the wake record, never the line: the line speaks the stream alone.
    expect(S.wakeLine(byHeading)).toBe(S.wakeLine(launch()));
    expect(S.wakeWrite(byHeading).fields["act"]).toBe("the-wake-names-its-act");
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
  test("the act leads the wake lines, ahead of the shrine line and every stale slot", () => {
    const l = launch({ act: "the-wake-names-its-act" });
    const lines = S.shrineWakeLines(TAG, PIN, l, 1, SERVED).split("\n");
    expect(lines[0]).toBe(`your act: The wake names its act · this act in the streams is your task: ${SERVED.text}`);
    expect(lines[1]).toContain(`shrine: ${SHRINE}@${H}`);
    expect(lines.join("\n")).not.toMatch(/^act: /m);
    expect(lines.join("\n")).toContain("landed=<head sha>");
  });
  test("a landed act says so, an act the slot lost names the slot, and no act adds no line", () => {
    const l = launch({ act: "the-wake-names-its-act" });
    expect(S.shrineWakeLines(TAG, PIN, l, 1, { ...SERVED, landed: true })).toMatch(/^your act: The wake names its act · it reads LANDED/);
    expect(S.shrineWakeLines(TAG, PIN, l, 1, null)).toMatch(/^your act: the-wake-names-its-act \(the summons names it; no act in the streams answers/);
    expect(S.shrineWakeLines(TAG, PIN, launch(), 1)).not.toContain("your act:");
    expect(S.shrineWakeLines(TAG, PIN, launch(), 1)).not.toContain("landed=<head sha>");
  });
});

describe("one pet holds one circle until its wave crest lands", () => {
  test("a wake short of cut holds its pet's one circle; hum frees nothing, refused holds none, and cut alone frees it", () => {
    const w = (pet: string, breath: S.WakeBreath | null) => ({ pet, breath });
    expect(S.circlesHeld([w("ahi", "om"), w("ahi", "hum"), w("kai", "ask")])).toEqual(["ahi", "kai"]);
    expect(S.circlesHeld([w("ahi", "hum")])).toEqual(["ahi"]);
    expect(S.circlesHeld([w("ahi", null)])).toEqual(["ahi"]);
    expect(S.circlesHeld([w("ahi", "refused")])).toEqual([]);
    expect(S.circlesHeld([w("ahi", "cut"), w("ahi", "cut")])).toEqual([]);
    expect(S.circlesHeld([w("ahi", "cut"), w("ahi", "om")])).toEqual(["ahi"]);
    expect(S.circlesHeld([w("", "om")])).toEqual([]);
  });
});
