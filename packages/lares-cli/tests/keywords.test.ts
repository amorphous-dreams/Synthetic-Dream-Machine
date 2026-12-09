/**
 * keywords.test.ts — ONE DOOR, KEYWORD PARAMS (lar:///ha.ka.ba/kahua/memory/course/comms-ux-enacts, its "One door"
 * section, as the operator meant it; the keyword head): `lares` plus key=value keywords in any order, exactly one act keyword, the
 * shaping keywords sharing the `set` panel's params, and a dash flag refusing `dash-flag-refused`.
 *
 * The keyword line reads in `src/keywords.ts` (pure); `bin/lares.ts` runs the line it reads. The call door half rides the same
 * vessel mock as `tiddler-door.test.ts`, so a keyword call and its call-shape spelling send one plan.
 */
import { afterEach, describe, test, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ calls: [] as Array<{ verb: string; args: Record<string, unknown> }>, reply: {} as Record<string, unknown> }));
vi.mock("../src/verb-call.js", () => ({
  DaemonUnreachable: class extends Error {},
  verbFailure: (err: unknown) => ({ code: "error", message: err instanceof Error ? err.message : String(err) }),
  runVerb: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: h.reply } } };
  },
  runVerbAsFace: async (verb: string, args: Record<string, unknown>) => {
    h.calls.push({ verb, args });
    return { status: "done", requestId: "r", results: { summary: { ok: true, output: h.reply } } };
  },
}));
vi.mock("../src/local-connector.js", async (orig) => ({ ...(await orig<typeof import("../src/local-connector.js")>()), udsSocketPresent: () => true }));
vi.mock("../src/env.js", async (orig) => ({
  ...(await orig<typeof import("../src/env.js")>()),
  vesselDid: async () => "0x" + "ab".repeat(32),
}));

import { KeywordUsage, isKeywordLine, readKeywords, type KeywordLine } from "../src/keywords.js";
import { COMMANDS, dispatch, keywordArgv } from "../src/bin/lares.js";
import { MU_CARRY_ORDER, MU_CARRIES, APERTURE_RANKS } from "@lararium/tw5";

const DOORS = { names: COMMANDS.map((c) => c.name) };
const read = (...tokens: string[]): KeywordLine => readKeywords(tokens, DOORS);
const refusal = (...tokens: string[]): KeywordUsage => {
  try { read(...tokens); } catch (err) { if (err instanceof KeywordUsage) return err; throw err; }
  throw new Error(`${tokens.join(" ")} read without a refusal`);
};

afterEach(() => { h.calls.length = 0; h.reply = {}; });

describe("one door, keyword params: key=value keywords in any order, exactly one act keyword", () => {
  test("RED: a line whose first token names a keyword is a keyword line; a door word or an address is not", () => {
    expect(isKeywordLine(["rite=kukulu"])).toBe(true);
    expect(isKeywordLine(["mu=_0"])).toBe(true);
    expect(isKeywordLine(["rite", "kukulu"])).toBe(false);
    expect(isKeywordLine(["lar:///engine.record.reads", "title=x"])).toBe(false);
    expect(isKeywordLine([])).toBe(false);
  });

  test("RED: the call door's act keywords route as the call shape: get= put= delete= rename= filter=, in any order beside their shaping keywords", () => {
    expect(read("get=Room 4", "aperture=arc")).toEqual({ kind: "call", verb: "get", params: { title: "Room 4", aperture: "arc" }, set: {} });
    expect(read("aperture=measure", "mu=?0", "get=lar:///t/x")).toEqual({ kind: "call", verb: "get", params: { aperture: "measure", mu: "?0", title: "lar:///t/x" }, set: {} });
    expect(read("put=T", "text=new words", "mu=_!")).toMatchObject({ kind: "call", verb: "put", params: { title: "T", text: "new words", mu: "_!" } });
    expect(read("rename=Old", "to=New")).toMatchObject({ kind: "call", verb: "rename", params: { title: "Old", to: "New" } });
    expect(read("filter=[tag[x]]", "aperture=measure")).toMatchObject({ kind: "call", verb: "get", params: { filter: "[tag[x]]", aperture: "measure" } });
    // An address rides its own line (`lares lar:///…`), so `act=` names no act keyword.
    expect(refusal("act=lar:///engine.law.indexes").code).toBe("act-keyword-unnamed");
    // A container word beside an act keyword reads as the container, never a second act.
    expect(read("get=Room 4", "bag=lares", "realm=r1")).toMatchObject({ kind: "call", params: { title: "Room 4", bag: "lares", realm: "r1" } });
  });

  test("RED: the set panel's keywords ride every line as testimony, a delete's included; its own choice rides way=", () => {
    expect(read("get=T", "stance=poet", "mood=wry", "note=chasing an adjacency")).toMatchObject({ kind: "call", params: { title: "T" }, set: { stance: "poet", mood: "wry", note: "chasing an adjacency" } });
    expect(read("get=T", "mode=sketch")).toMatchObject({ params: { title: "T" }, set: { mode: "sketch" } });
    expect(read("delete=T", "mode=sketch")).toEqual({ kind: "call", verb: "delete", params: { title: "T" }, set: { mode: "sketch" } });
    expect(read("delete=T", "way=kapae")).toEqual({ kind: "call", verb: "delete", params: { title: "T", way: "kapae" }, set: {} });
  });

  test("RED: two act keywords refuse, naming both lines", () => {
    const both = refusal("get=x", "rite=kukulu");
    expect(both.code).toBe("act-keywords-doubled");
    expect(both.message).toContain("lares get=x");
    expect(both.message).toContain("lares rite=kukulu");
    expect(refusal("put=a", "delete=b").code).toBe("act-keywords-doubled");
  });

  test("RED: a door the command table runs takes its act keyword's value as its sub-verb words, its shaping keys as its flags, with= whole", () => {
    expect(read("rite=kukulu")).toEqual({ kind: "door", door: "rite", argv: ["rite", "kukulu"], set: {}, notes: [] });
    expect(read("lei=show", "rite=kukulu", "branch=develop")).toMatchObject({ kind: "door", door: "lei", argv: ["lei", "show", "rite=kukulu", "branch=develop"] });
    expect(read("bag=show")).toMatchObject({ kind: "door", door: "bag", argv: ["bag", "show"] });
    expect(read("vessel=stand", "restart=true", "with=req-1 x")).toMatchObject({ argv: ["vessel", "stand", "restart=true", "req-1", "x"] });
    expect(read("meme=offer show")).toMatchObject({ argv: ["meme", "offer", "show"] });
  });

  test("RED: a door line folds the Sword alone (json=true) and Rest (nothing); a Pentacle carry refuses, naming the door's own dry param its carrier names; any other carry refuses until its carrier lands", () => {
    expect(read("bag=show", "mu=!")).toMatchObject({ argv: ["bag", "show", "json=true"] });
    expect(read("bag=show", "mu=00")).toMatchObject({ argv: ["bag", "show"] });
    for (const carry of ["_0", "_!", "overview"]) expect(refusal("bag=sweep", `mu=${carry}`).code, carry).toBe("mu-cell-empty");
    expect(refusal("bag=sweep", "mu=_0").message).toContain("lares help bag");
    expect(refusal("rite=kukulu", "mu=_!").code).toBe("mu-cell-empty");
    expect(refusal("bag=show", "mu=*?").code).toBe("mu-cell-empty");
    expect(refusal("bag=show", "mu=relate")).toMatchObject({ code: "mu-malformed", cure: "lares bag=show mu=cup" });
  });

  test("RED: aperture on a door line rides as testimony: the door reads its own range params, which its carrier names", () => {
    for (const [d, v] of [["vessel", "read"], ["rite", "kukulu"]] as const) {
      const line = read(`${d}=${v}`, "aperture=arc");
      expect(line).toMatchObject({ argv: [d, v] });
      expect(line.kind === "door" ? line.notes.join(" ") : "").toContain("aperture=16/arc rides as testimony");
    }
    expect(refusal("rite=kukulu", "aperture=3/measure").code).toBe("aperture-malformed");
  });

  test("RED: a door line whose carrier takes aperture hands the range to the door, never testimony", () => {
    for (const [d, v] of [["spirit", "om"], ["spirit", "hum"], ["msg", ""]] as const) {
      const line = read(`${d}=${v}`, "aperture=arc");
      expect(line, `${d} ${v}`).toMatchObject({ argv: [d, ...(v ? [v] : []), "aperture=arc"], notes: [] });
    }
    // CONTROL: the sibling sub-act whose carrier names no range keeps it as testimony.
    expect(read("spirit=ah", "aperture=arc")).toMatchObject({ argv: ["spirit", "ah"] });
  });


  test("RED: no act keyword reads the house (the bare door), its dials and face beside it; any other keyword refuses naming the act keywords", () => {
    expect(read("mu=00", "aperture=beat")).toEqual({ kind: "bare", params: { mu: "00", aperture: "beat" }, set: {} });
    expect(read("mu=*", "face=h1", "stance=philosopher")).toEqual({ kind: "bare", params: { mu: "*", face: "h1" }, set: { stance: "philosopher" } });
    expect(refusal("title=x").code).toBe("act-keyword-unnamed");
  });

  test("RED: every seed carry and every aperture rank reads on a keyword line, the two dials crossing", () => {
    for (const carry of MU_CARRY_ORDER) {
      for (const rank of APERTURE_RANKS) {
        expect(read("get=T", `mu=${carry}`, `aperture=${rank}`), `${carry} ${rank}`).toMatchObject({ kind: "call", params: { title: "T", mu: carry, aperture: rank } });
        expect(read(`mu=${MU_CARRIES[carry]!.name}`, `aperture=${rank}`), `${carry} ${rank} bare`).toMatchObject({ kind: "bare", params: { mu: MU_CARRIES[carry]!.name, aperture: rank } });
      }
    }
  });
});

describe("a keyword line carries no dash flag", () => {
  test("RED: a dash flag refuses `dash-flag-refused`, naming the help, with no per-flag reading", () => {
    for (const flag of ["--dry-run", "--json", "--meme", "--aperture=arc", "--rollback"]) {
      const said = refusal("get=T", flag);
      expect(said.code, flag).toBe("dash-flag-refused");
      expect(said.message, flag).toBe("dash-flag-refused: dash flags refused; params ride as name=value (lares help)");
    }
  });

  test("RED: a bare word on a keyword line refuses, naming the act keyword whose value carries it", () => {
    const said = refusal("rite=kukulu", "now");
    expect(said.code).toBe("keyword-positional");
    expect(said.cure).toBe("lares rite='kukulu now'");
  });
});

describe("the keyword line runs the line it reads", () => {
  test("RED: `lares get=<title> aperture=arc` sends the plan `lares get title=<title> aperture=arc` sends", async () => {
    const keyed = keywordArgv(["get=lar:///t/x", "aperture=arc", "mu=!0"]);
    expect(keyed).toMatchObject({ argv: ["get", "title=lar:///t/x", "aperture=arc", "mu=!0"] });
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    try {
      h.reply = { has: "<<~ has name=`lar:///t/x`>>" };
      await dispatch(["get=lar:///t/x", "aperture=arc", "mu=!0"]);
      await dispatch(["get", "title=lar:///t/x", "aperture=arc", "mu=!0"]);
    } finally { out.mockRestore(); }
    expect(h.calls).toHaveLength(2);
    expect(h.calls[0]).toEqual(h.calls[1]);
    expect(h.calls[0]!.args).toMatchObject({ verb: "get", params: { title: "lar:///t/x", aperture: "arc", mu: "!0" }, surface: "cli" });
  });

  test("RED: a keyword refusal exits 2 before anything runs", async () => {
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await dispatch(["get=x", "rite=kukulu"])).toBe(2);
      expect(await dispatch(["get=x", "--json"])).toBe(2);
      expect(err.mock.calls.flat().join(" ")).toContain("dash-flag-refused");
      expect(h.calls).toEqual([]);
    } finally { err.mockRestore(); }
  });
});
