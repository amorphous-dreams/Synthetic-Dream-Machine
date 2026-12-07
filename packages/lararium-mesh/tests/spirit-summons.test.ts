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
const TAG = S.instanceTagOf("cold-reader#00002")!;
const launch = (words: Record<string, string> = {}, face: number | null = 1) => S.launchOf(TAG, PIN, { model: "claude-fable-5-2", ...words }, "lares-alpha#00001", face);

describe("the shrine pin", () => {
  test("reads only a spirit shrine with 64 hex", () => {
    expect(PIN).toEqual({ uri: SHRINE, hash: H, pet: "charter-fold" });
    for (const bad of [SHRINE, `${SHRINE}@abc`, `lar:///ha.ka.ba/memory/forge/x@${H}`, `${SHRINE}/two@${H}`, ""]) expect(S.shrinePinOf(bad), bad).toBeNull();
    expect(S.pinLine(PIN)).toBe(`${SHRINE}@${H}`);
  });
  test("holds only the exact live canonical hash; a missing or moved shrine refuses", () => {
    expect(S.shrineHolds(PIN, H, "lares spirit summon x")).toBeNull();
    expect(S.shrineHolds(PIN, null, "lares spirit summon x")?.code).toBe("shrine-unknown");
    const moved = S.shrineHolds(PIN, "b".repeat(64), `lares spirit summon cold-reader#00002 shrine=${SHRINE}@${H}`)!;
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
    const l = launch({ workdir: " /srv/bench ", log: "", craft: "node" });
    expect(l.launchCap).toBe(S.DEFAULT_LAUNCH_CAP);
    expect(l.params).toEqual({ "launch-cap": "claude-cli", model: "claude-fable-5-2", workdir: "/srv/bench", craft: "node" });
    const fields = S.launchFields(l);
    expect(fields).toMatchObject({ shrine: `${SHRINE}@${H}`, offerer: "lares-alpha#00001", face: "1", workdir: "/srv/bench" });
    expect(S.launchRead(TAG, fields)).toEqual(l);
    expect(S.launchRead(TAG, { model: "x" })).toBeNull();
  });
  test("the same pin and params key the same edge; another param keys another edge, never another pin", () => {
    const a = S.edgeWrite(launch());
    expect(S.edgeWrite(launch()).uri).toBe(a.uri);
    const b = S.edgeWrite(launch({ model: "claude-sonnet-5" }));
    expect(b.uri).not.toBe(a.uri);
    expect(b.fields["shrine"]).toBe(a.fields["shrine"]);
    expect(S.edgeRead(a.uri, a.fields)).toMatchObject({ launchHash: a.hash, shrine: `${SHRINE}@${H}`, instance: TAG.tag, launched: null, handback: null });
    expect(S.edgeRead(a.uri, {})).toBeNull();
  });
  test("the guest's reach stands where none names one; a bare list narrows, a + list widens", () => {
    expect(S.launchReach(launch())).toBe(S.GUEST_REACH.join(","));
    expect(S.launchReach(launch({ "allowed-tools": "Bash(lares:*),Read" }))).toBe("Bash(lares:*),Read");
    const wide = S.launchReach(launch({ "allowed-tools": "+WebFetch,Read" }));
    expect(wide).toBe(`${S.GUEST_REACH.join(",")},WebFetch`);
    expect(S.ALLOWED_TOOLS.test(wide)).toBe(true);
  });
  test("an unknown cap, a flag-shaped model or reach, and a relative or blank path each refuse", () => {
    expect(S.launchHolds(launch({ workdir: "/srv/bench", log: "/srv/logs/a.log" }))).toBeNull();
    expect(S.launchHolds(launch({ "launch-cap": "gemini-cli" }))?.code).toBe("launch-cap-unknown");
    expect(S.launchHolds(launch({ model: "--yolo" }))?.code).toBe("launch-model-malformed");
    expect(S.launchHolds(launch({ "allowed-tools": "--dangerously-skip-permissions" }))?.code).toBe("launch-allowed-tools-malformed");
    expect(S.launchHolds(launch({ workdir: "bench/here" }))?.code).toBe("launch-path-malformed");
    expect(S.launchHolds(launch({ log: "/srv/logs/two words.log" }))?.code).toBe("launch-path-malformed");
  });
  test("the wake lines read the shrine's slots and the launch, never a mandate record", () => {
    const text = S.shrineWakeLines(TAG, PIN, launch({ workdir: "/srv/bench" }), 1);
    expect(text).toContain(`shrine: ${SHRINE}@${H}`);
    expect(text).toContain(`lares get title='${SHRINE}' recipe=default face=1 slot='#/orders' aperture=arc`);
    expect(text).toContain("workdir: /srv/bench");
    expect(text).not.toContain("mandate");
    expect(text).toContain(`lares spirit ah ${TAG.pet} slot='#/open' add=<line> face=1`);
    expect(S.shrineWakeLines(TAG, PIN, null, null)).toContain("no summoned entry stands");
    expect(S.shrineWakeLines(TAG, PIN, null, null)).toContain("close (the hum)");
  });
});

describe("every refusal names its cure and carries no copula", () => {
  test("each message leads with its code, holds a backticked command, and no form of the copula", () => {
    const all = [
      S.shrineHolds(PIN, null, "lares spirit summon x")!, S.shrineHolds(PIN, "b".repeat(64), "lares spirit summon x")!,
      S.launchHolds(launch({ "launch-cap": "x" }))!, S.launchHolds(launch({ model: "-x" }))!,
      S.launchHolds(launch({ "allowed-tools": "--dangerously-skip-permissions" }))!, S.launchHolds(launch({ workdir: "relative/dir" }))!,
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
  const tool = async (): Promise<{ WAKE_LINE: RegExp; ALLOWED_TOOLS: RegExp; launchPlan: (ask: { cap: string; prompt: string; model?: string | null }) => { instance: string; shrine: string; argv: string[] } }> =>
    await import(/* @vite-ignore */ pathToFileURL(TOOL).href);
  test("the pattern matches every line wakeLine writes, with and without a face", () => {
    for (const l of [launch(), launch({}, null)]) {
      const hit = S.WAKE_LINE.exec(S.wakeLine(l))!;
      expect(hit, S.wakeLine(l)).not.toBeNull();
      expect(`${hit[1]}#${hit[2]}`).toBe(l.tag);
      expect(hit[3]).toBe(l.pet);
      expect(`${hit[4]}@${hit[5]}`).toBe(S.pinLine(PIN));
      expect(hit[6]).toBe(l.instance);
    }
    expect(S.WAKE_LINE.test(`${S.wakeLine(launch())}\nand a brief`)).toBe(false);
  });
  test("the host tool carries the same patterns, and its launchPlan takes the line the core writes", async () => {
    const t = await tool();
    expect(t.WAKE_LINE.source).toBe(S.WAKE_LINE.source);
    expect(t.ALLOWED_TOOLS.source).toBe(S.ALLOWED_TOOLS.source);
    const l = launch();
    const plan = t.launchPlan({ cap: S.DEFAULT_LAUNCH_CAP, prompt: S.wakeLine(l), model: S.launchModel(l) });
    expect(plan.instance).toBe(l.tag);
    expect(plan.shrine).toBe(S.pinLine(PIN));
    expect(plan.argv[plan.argv.indexOf("-p") + 1]).toContain(`lares spirit om ${l.pet} shrine=${S.pinLine(PIN)} instance=${l.instance} face=1`);
  });
});
