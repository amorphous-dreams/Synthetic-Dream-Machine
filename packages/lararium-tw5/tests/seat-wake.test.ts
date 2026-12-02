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
