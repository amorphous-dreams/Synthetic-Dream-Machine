/**
 * bare-door.test.ts — THE BARE `lares` SPEAKS THE HOUSE (the keyword head; carrier lar:///lares.lararium.status): bare `lares`
 * reads `lares mu=00 aperture=beat`, the status line, the pins layered house → face, the keys; read-only; a dark
 * house answers as a report; each lens names the doors its view runs, and the Sword's verdict rides the exit code.
 *
 * The door reads the world through `HouseReaders`; each test seats its own, so nothing here reaches a vessel or git.
 */
import { afterEach, describe, test, expect, vi } from "vitest";
import { speakFacesBy } from "@lararium/mesh/face-who";
import { MU_CARRY_ORDER, APERTURE_RANKS } from "@lararium/tw5";
import { readRaiseStanding } from "../src/standing-report.js";
import { FACE_PINS, HOUSE_PINS, bareAsk, cmdBare, keysLine, pinsOf, viewDoors, type HouseReaders } from "../src/commands/bare.js";
import { BARE_ADDRESS, statusHostDoor } from "../src/host-doors.js";
import { actHostDoor } from "../src/commands/act.js";
import { seatHostDoor } from "../src/host-doors.js";

afterEach(() => speakFacesBy(() => null));

const DOORS = ["rite", "bag", "wiki", "vessel", "shore"];
const PIN_TEXT = "!! pins\n\n```memetic-wikitext\n<<~ lares get=`lar:///h` aperture=`measure`>>\n<<~ lares act=`lar:///engine.status.follows`>>\n```\n<<~ ahu slot=`#/x`>>\n<<has entity=`x` name=`y`>>";

interface Rig { readonly readers: HouseReaders; readonly said: string[]; readonly ran: string[][]; readonly calls: Array<{ verb: string; params: Readonly<Record<string, string>> }> }

/** A house: lit or dark, the pin records it holds. */
function rig(opts: { lit?: boolean; face?: string | null; facePins?: string; wikiAnswers?: boolean } = {}): Rig {
  const said: string[] = [];
  const ran: string[][] = [];
  const calls: Array<{ verb: string; params: Readonly<Record<string, string>> }> = [];
  const lit = opts.lit ?? true;
  const readers: HouseReaders = {
    revision: () => ({ sha: "abc1234", behind: 3 }),
    lit: async () => lit,
    marker: () => (lit ? "attach" : null),
    call: async (verb, params) => {
      calls.push({ verb, params });
      if (!lit || opts.wikiAnswers === false) return null;
      // One filter reads both layers' `#/pins` slots, each entry carrying its text.
      if (params["filter"] === `[[${HOUSE_PINS}#/pins]] [[${FACE_PINS}#/pins]]`) {
        return { entries: [{ title: `${HOUSE_PINS}#/pins`, fields: { text: PIN_TEXT } }, ...(opts.facePins === undefined ? [] : [{ title: `${FACE_PINS}#/pins`, fields: { text: opts.facePins } }])] };
      }
      if (params["title"] === HOUSE_PINS) return { has: "<<~ has name=`pins`>>" };
      return null;
    },
    run: async (argv) => { ran.push([...argv]); return 0; },
    say: (line) => { said.push(line); },
  };
  return { readers, said, ran, calls };
}

test("status host emits its readings in one JSON envelope", async () => {
  const r = rig();
  let output = "";
  const write = vi.spyOn(process.stdout, "write").mockImplementation((chunk) => { output += String(chunk); return true; });
  try {
    const door = statusHostDoor((params, args) => cmdBare(params, r.readers, DOORS, undefined, args));
    expect(await door.run({ command: "call", positional: [], options: {}, flags: { json: true } }, {}, null)).toBe(0);
    expect(JSON.parse(output)).toMatchObject({ ok: true, data: { has: expect.stringContaining(BARE_ADDRESS), revision: expect.stringContaining("abc1234"), dark: false, lines: expect.any(Array) } });
    expect(r.said).toEqual([]);
  } finally { write.mockRestore(); }
});

describe("bare `lares` reads mu=00 aperture=beat", () => {
  test("RED: the dials default to Rest and beat, and read every seed carry and every rank", () => {
    expect(bareAsk({})).toEqual({ carry: "00", rank: "beat", n: 6, face: null });
    for (const carry of MU_CARRY_ORDER) for (const rank of APERTURE_RANKS) expect(bareAsk({ mu: carry, aperture: rank }), `${carry} ${rank}`).toMatchObject({ carry, rank });
    expect(bareAsk({ mu: "*" })).toMatchObject({ carry: "*0" });
    expect(bareAsk({ mu: "relate" })).toMatchObject({ fault: expect.stringContaining("lares mu=cup") });
    expect(bareAsk({ aperture: "3/measure" })).toMatchObject({ fault: expect.stringContaining("lares aperture=3/pulse") });
  });

  test("RED: the ground answers its has line, the one status line, the pins house → face as runnable sigils, then the keys", async () => {
    const r = rig({ facePins: "<<~ lares get=`lar:///face/own`>>" });
    expect(await cmdBare({}, r.readers, DOORS)).toBe(0);
    expect(r.said[0]).toBe(`<<~ has name=\`${BARE_ADDRESS}\` params=\`mu/00 aperture/6/beat ~ rest at beat\`>>`);
    expect(r.said[1]).toMatch(/^the house stands lit \(attach\) · checkout abc1234 · 3 behind develop · lit by: unread · faces: /);
    expect(r.said.slice(2)).toEqual([
      "pins (house):", "  <<~ lares get=`lar:///h` aperture=`measure`>>", "  <<~ lares act=`lar:///engine.status.follows`>>",
      "pins (face):", "  <<~ lares get=`lar:///face/own`>>",
      keysLine(DOORS),
    ]);
    expect(r.ran, "the ground runs no other door").toEqual([]);
  });

  test("RED: the ground costs one call (both pin layers in one filter), and the Sword's verdict reuses it", async () => {
    const ground = rig();
    await cmdBare({}, ground.readers, DOORS);
    expect(ground.calls).toHaveLength(1);
    const sword = rig();
    await cmdBare({ mu: "!0" }, sword.readers, DOORS);
    expect(sword.calls, "the verdict reads the pins answer, never a second call").toHaveLength(1);
    const pulse = rig();
    await cmdBare({ mu: "!0", aperture: "pulse" }, pulse.readers, DOORS);
    expect(pulse.calls, "at pulse no pins read, so the verdict asks once").toHaveLength(1);
  });

  test("RED: read-only: every call the bare door sends is a get", async () => {
    const r = rig();
    for (const carry of MU_CARRY_ORDER) await cmdBare({ mu: carry }, r.readers, DOORS);
    expect(r.calls.every((c) => c.verb === "get")).toBe(true);
    const doors = r.ran.map((a) => a.join(" "));
    for (const line of doors) expect(["wiki status", "vessel roster", "shore", "rite receipts"], line).toContain(line);
  });

  test("RED: a dark house answers as a report, exit 0, its pins waiting on the raise; only the Sword's verdict exits 1", async () => {
    const dark = rig({ lit: false });
    expect(await cmdBare({}, dark.readers, DOORS)).toBe(0);
    expect(dark.said[1]).toMatch(/^the house stands dark · checkout abc1234/);
    expect(dark.said.join("\n")).toContain("pins: unread while the house stands dark");
    expect(dark.calls, "a dark house reads no pin").toEqual([]);
    const sword = rig({ lit: false });
    expect(await cmdBare({ mu: "!0" }, sword.readers, DOORS)).toBe(1);
    expect(sword.said.join("\n")).toContain("verdict: dark · hearth dark · daemon wiki dark · your face dark");
  });

  test("RED: the Sword's verdict reads three: the hearth, the worn daemon wiki, the asker's face; a wiki that answers no read reads dark", async () => {
    const lit = rig();
    expect(await cmdBare({ mu: "sword" }, lit.readers, DOORS)).toBe(0);
    expect(lit.said.join("\n")).toContain("verdict: lit · hearth lit · daemon wiki lit · your face lit");
    const faced = rig();
    speakFacesBy((n) => (n === 1 ? "engineer" : null));
    expect(await cmdBare({ mu: "!", face: "h1" }, faced.readers, DOORS)).toBe(0);
    expect(faced.said.join("\n")).toContain("engineer@daemon lit");
    expect(faced.calls.some((c) => c.params["face"] === "h1")).toBe(true);
    const dark = rig({ wikiAnswers: false });
    expect(await cmdBare({ mu: "!0" }, dark.readers, DOORS)).toBe(1);
    expect(dark.said.join("\n")).toContain("verdict: dark · hearth lit · daemon wiki dark");
  });

  test("RED: each lens runs its view's doors in order: wand the wikis, cup the roster, pentacle the residue, and the carries combine them", async () => {
    const expected: Readonly<Record<string, readonly string[]>> = {
      "00": [], "*0": ["wiki status"], "?0": ["vessel roster"], "!0": [], "_0": ["shore", "rite receipts"],
      "*!": ["wiki status"], "*?": ["wiki status", "vessel roster"], "_!": ["shore", "rite receipts"], "_?": ["shore", "rite receipts"],
      "*_": ["wiki status", "shore", "rite receipts"], "?!": ["vessel roster"],
    };
    for (const carry of MU_CARRY_ORDER) {
      const r = rig();
      await cmdBare({ mu: carry }, r.readers, DOORS);
      expect(r.ran.map((a) => a.join(" ")), carry).toEqual(expected[carry]);
      expect(viewDoors(carry), carry).toEqual(expected[carry]!.map((d) => `lares ${d}`));
    }
    const jam = rig();
    await cmdBare({ mu: "?!" }, jam.readers, DOORS);
    expect(jam.said.join("\n")).toContain("relations read on trust");
    const checklist = rig({ lit: false });
    expect(await cmdBare({ mu: "precision", aperture: "arc" }, checklist.readers, DOORS), "the pre-restand checklist's verdict rides its exit").toBe(1);
  });

  test("RED: the range: pulse the status line alone, beat one line with pins and keys, measure one field per line, theme the full door list too", async () => {
    const pulse = rig();
    await cmdBare({ aperture: "pulse" }, pulse.readers, DOORS);
    expect(pulse.said).toHaveLength(2);
    expect(pulse.said[0]).toContain("aperture/2/pulse");
    const measure = rig();
    await cmdBare({ aperture: "measure" }, measure.readers, DOORS);
    expect(measure.said.filter((l) => l.startsWith("  ") && !l.startsWith("  <<~")).length, "one indented line per field, the porch beside the rest").toBe(6);
    expect(measure.said.join("\n")).toContain("`lares shore` names the lag");
    let helped = 0;
    const theme = rig();
    await cmdBare({ aperture: "theme" }, theme.readers, DOORS, async () => { helped++; return 0; });
    expect(helped).toBe(1);
    const beat = rig();
    await cmdBare({}, beat.readers, DOORS, async () => { helped++; return 0; });
    expect(helped, "beat prints no door list").toBe(1);
  });

  test("RED: the dials cross on the bare door: every carry at every rank answers its has line naming both", async () => {
    for (const carry of MU_CARRY_ORDER) {
      for (const rank of APERTURE_RANKS) {
        const r = rig();
        const exit = await cmdBare({ mu: carry, aperture: rank }, r.readers, DOORS, async () => 0);
        expect(r.said[0], `${carry} ${rank}`).toContain(`mu/${carry} aperture/`);
        expect(r.said[0], `${carry} ${rank}`).toContain(`/${rank} ~`);
        expect(exit, `${carry} ${rank}`).toBe(0);
      }
    }
  });

  test("the pins reader takes call sigils alone: never a has line, a slot frame or a kahea", () => {
    expect(pinsOf(PIN_TEXT)).toEqual(["<<~ lares get=`lar:///h` aperture=`measure`>>", "<<~ lares act=`lar:///engine.status.follows`>>"]);
    expect(pinsOf("<<~ lares emote=`sets down the cup`>>\n<<~ lares>>\n<<~ get title=`retired`>>")).toEqual([]);   // prose, the status door and a bare verb head pin nothing
    expect(pinsOf(undefined)).toEqual([]);
  });

  test("the keys line names the call door's act keywords, then every door word, and points at lares help", () => {
    expect(keysLine(["rite", "get", "bag"])).toBe("keys: get= put= delete= rename= filter= rite= bag=  (lares help: every door · lares help mu=?0)");
  });
});

describe("status, one call road: a call reaching the status address runs the bare door at the terminal", () => {
  const line = (options: Record<string, string> = {}) => ({ command: "-", positional: [], options, flags: {} });

  test("the status door walks dry and runs the bare door over the bound params, the plan's carry as its mu", async () => {
    const asked: Array<Readonly<Record<string, string>>> = [];
    const door = statusHostDoor(async (params) => { asked.push(params); return 0; });
    expect(door.dry).toBe(true);
    expect(await door.run(line(), { mu: "pentacle", aperture: "arc" }, "_0")).toBe(0);
    // The terminal line's own face= reaches nothing (the worn face reads); a face the call bound rides beside the aperture.
    expect(await door.run(line({ face: "2" }), { aperture: "beat" }, null)).toBe(0);
    expect(await door.run(line(), { aperture: "beat", face: "1" }, null)).toBe(0);
    expect(asked).toEqual([{ aperture: "arc", mu: "_0" }, { aperture: "beat" }, { aperture: "beat", face: "1" }]);
  });

  test("the bare door's exit rides back as the call's exit (the Sword's dark verdict answers 1)", async () => {
    const r = rig({ lit: false });
    const door = statusHostDoor(async (params) => await cmdBare(params, r.readers, DOORS));
    expect(await door.run(line(), {}, "!0")).toBe(1);
    expect(r.said.some((l) => l.startsWith("verdict: dark"))).toBe(true);
  });

  test("a seated host door answers its address through actHostDoor", () => {
    const door = statusHostDoor(async () => 0);
    seatHostDoor(BARE_ADDRESS, door);
    expect(actHostDoor(BARE_ADDRESS)).toBe(door);
    expect(actHostDoor("lar:///no.such.door")).toBeNull();
  });
});

describe("the porch stands beside the hearth (porch.stands.beside-each-raise)", () => {
  test("RED: the status names the porch at beat and measure, from the reader the host holds", async () => {
    const r = rig();
    const readers: HouseReaders = { ...r.readers, porch: () => "raises: standing (keeper 42)" };
    await cmdBare({}, readers, DOORS);
    expect(r.said.join("\n")).toContain("raises: standing");
    const wide = rig({ lit: false });
    await cmdBare({ aperture: "measure" }, { ...wide.readers, porch: () => "raises: dark (keeper 42 gone; the next raise stands one)" }, DOORS);
    expect(wide.said.join("\n"), "a dark hearth still reads its porch").toContain("  raises: dark (keeper 42 gone");
    const none = rig();
    await cmdBare({ aperture: "measure" }, none.readers, DOORS);
    expect(none.said.join("\n")).toContain("raises: unread");
  });

  test("RED: the porch reads by the kernel's word on its owner record: standing, gone, foreign, unread", () => {
    const rec = JSON.stringify({ pid: 42, start: "7", host: "h" });
    const room = () => true;
    expect(readRaiseStanding("/house", () => rec, () => true, "h", room)).toBe("raises: standing (keeper 42)");
    expect(readRaiseStanding("/house", () => rec, () => false, "h", room)).toMatch(/^raises: dark \(keeper 42 gone/);
    expect(readRaiseStanding("/house", () => rec, () => true, "other", room)).toMatch(/^raises: dark \(its owner record names host h/);
    expect(readRaiseStanding("/house", () => { throw new Error("ENOENT"); }, () => true, "h", room)).toMatch(/^raises: dark \(no keeper stood/);
    expect(readRaiseStanding("/house", () => "{", () => true, "h", room)).toMatch(/unreadable/);
    expect(readRaiseStanding("/house", () => rec, () => true, "h", () => false)).toMatch(/^raises: unread \(no run room here/);
    expect(readRaiseStanding(null)).toBe("raises: unread (no house root named)");
  });
});
