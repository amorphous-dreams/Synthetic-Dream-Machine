import { describe, expect, test } from "vitest";
import { renderSeatWake, SEAT_WARDS } from "../src/seat-wake.js";

const seat = { pet: "ferry-read", instance: 2, mandate: "lar:///mandate.test.opens", work: "lar:///work.test.opens", bench: "/bench", body: "codex" };
describe("seat wake render", () => {
  test("reads the current wards and the spirit's own lenses beside the work pointer", () => {
    const slots: Record<string, string> = { [SEAT_WARDS]: "!! Wards\n* Keep this ward.", "lar:///ha.ka.ba/shrine/spirit/ferry-read#/lenses": "!! Lenses\n* Look twice." };
    const wiki = { getTiddlerText: (title: string) => slots[title] };
    const first = renderSeatWake(wiki, seat);
    expect(first).toContain("lares get title=lar:///work.test.opens aperture=arc");
    expect(first).toContain("* Keep this ward.");
    expect(first).toContain("* Look twice.");
    expect(first).toContain("lares spirit handback ferry-read#2 file=-");
    slots[SEAT_WARDS] = "!! Changed ward";
    expect(renderSeatWake(wiki, seat)).toContain("!! Changed ward");
  });
  test("refuses missing or blank wards, and permits a shrine without lenses", () => {
    expect(() => renderSeatWake({ getTiddlerText: () => undefined }, seat)).toThrow("seat-wake-wards-missing");
    expect(() => renderSeatWake({ getTiddlerText: () => "  " }, seat)).toThrow("seat-wake-wards-missing");
    expect(renderSeatWake({ getTiddlerText: title => title === SEAT_WARDS ? "ward" : undefined }, seat)).toContain("ward");
  });
});

import { appendCurrent, currentLine, launchOfCurrent, qualifyCurrent, wakeLineOf } from "../src/seat-wake.js";
describe("the summons laws", () => {
  test("a current qualifies by family, and each current names its cap and model", () => {
    expect(qualifyCurrent("sonnet")).toBe("claude/sonnet");
    expect(qualifyCurrent("gpt-6.1-terra")).toBe("codex/gpt-6.1-terra");
    expect(qualifyCurrent("codex/gpt-6.1-luna")).toBe("codex/gpt-6.1-luna");
    expect(qualifyCurrent("auto")).toBe("auto");
    expect(qualifyCurrent("-x")).toBeNull();
    expect(launchOfCurrent("claude/sonnet", "codex-cli")).toEqual({ cap: "claude-cli", model: "sonnet" });
    expect(launchOfCurrent("auto", "codex-cli")).toEqual({ cap: "codex-cli", model: null });
  });
  test("the wake line and the mirror's currents record read as the launch cap and the record expect", () => {
    const line = wakeLineOf({ pet: "ferry", n: "1", mandate: `lar:///m/x@${"0".repeat(64)}`, work: "lar:///w/ferry" });
    expect(line).toMatch(/^wake as ferry#1: lares spirit om ferry mandate=lar:\/\/\/m\/x@0{64} work=lar:\/\/\/w\/ferry$/);
    const a = currentLine("T1", "writer", "claude/sonnet", { ok: true, pid: 7 });
    const b = currentLine("T2", "reader", "codex/gpt-6.1-luna", { ok: false, code: "launch-cap-failed" });
    expect(appendCurrent(appendCurrent("", a), b)).toBe("T1 writer claude/sonnet started pid=7\nT2 reader codex/gpt-6.1-luna refused launch-cap-failed");
  });
});
