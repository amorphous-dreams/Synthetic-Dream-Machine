/**
 * seat-hand — THE AI SEAT ACTS INSIDE THE LIT SET (the worn face alone where custody names no set), read off the seat kind its
 * request line carries (never off the absence of a session). A designation, not a proof (F7: authority by designation on one machine, for the catfood).
 *
 *   SH1 — a seat-kind request naming another face refuses `face-hand-refused`; naming the worn face or none passes
 *   SH2 — no seat kind (the CLI's seed, import, share and vault doors) may name any open face
 *   SH3 — a `seat` session opening another face's ref refuses; the worn face's opens; a non-ordinal ref names none
 *   SH4 — the channel wires the rule into both doors: the one-shot verb line and the session opening
 *   SH5 — inside the lit set a seat names any lit face; outside it refuses `face-dark` naming the set; a set that
 *         reads empty or doubled refuses by its own reading; where custody names no set, SH1 rules
 *   SH6 — both doors read the lit set (`litOrdinals`), and main hands it the faces the holder names open
 *   SH7 — A LIT FACE RECEIVES VISITS (operator ruling 2026-11-20): a read naming another LIT face as its `target` (by ordinal or
 *         pet name) passes the door with that face resolved to its ordinal, and the call keeps the worn face; acting AS another
 *         face (`face`, `handleIndex`, a session's ref) still refuses as SH1 rules
 *   SH8 — the door's order: a private bag refuses `cross-face-private` first; a write naming another face refuses
 *         `cross-face-write-refused`; an unknown or doubled pet name refuses by name; a target naming the worn face reads as
 *         none; a verb that reads `target` otherwise passes untouched. Whether a target stands lit, the door does not judge:
 *         its own face actor answers at `gateFor` (one owner of a face's life; chore-face XV4)
 *   SH10 — (Sol M3) a private bag refuses before any name resolves; a pet name spelled as an ordinal (`h1`, `1`) that a face
 *         holds refuses `target-ambiguous`; pet names match case folded, and two faces whose names fold alike refuse
 *   SH9 — both doors resolve the target (the one-shot line against the mount, a session against the face it wears), then
 *         admit a visit on its target's actor (`gateFor`); main hands the door the visit verbs and the faces' pet names
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { crossFaceTargetAtDoor, faceRefOrdinal, namedFaceOf, seatFaceRefusal, seatKindOf, seatRefusalClass } from "../src/seat-hand.js";

/** The verb door's whole source: the barrel and every module under `src/uds-channel/`. */
const doorSource = (): string => {
  const dir = join(import.meta.dirname, "..", "src", "uds-channel");
  return [join(import.meta.dirname, "..", "src", "uds-channel.ts"), ...readdirSync(dir).filter((f) => f.endsWith(".ts")).sort().map((f) => join(dir, f))]
    .map((path) => readFileSync(path, "utf8")).join("\n");
};

describe("the AI seat acts inside the lit set", () => {
  test("SH1 — a seat-kind request naming another face refuses; the worn face or none passes", () => {
    const seat = seatKindOf({ verb: "INGEST", seat: "ai" });
    expect(seat).toBe("ai");
    expect(seatFaceRefusal({ seat, named: namedFaceOf({ face: 1 }), worn: 0 })).toMatch(/^face-hand-refused:/);
    expect(seatFaceRefusal({ seat, named: namedFaceOf({ handleIndex: "h2" }), worn: 0 })).toMatch(/^face-hand-refused:/);
    expect(seatFaceRefusal({ seat, named: namedFaceOf({ face: 0 }), worn: 0 })).toBeNull();
    expect(seatFaceRefusal({ seat, named: namedFaceOf({ query: "x" }), worn: 0 })).toBeNull();
    // With no worn face, a seat names none.
    expect(seatFaceRefusal({ seat, named: 0, worn: null })).toMatch(/^face-hand-refused:/);
  });

  test("SH2 — no seat kind: the operator's hand names any open face", () => {
    expect(seatKindOf({ verb: "INGEST" })).toBeNull();
    expect(seatKindOf({ verb: "INGEST", seat: "operator" })).toBeNull();
    expect(seatFaceRefusal({ seat: seatKindOf({ verb: "INGEST", args: { face: 2 } }), named: 2, worn: 0 })).toBeNull();
  });

  test("SH3 — a seat session opens the worn face's ref alone", () => {
    expect(faceRefOrdinal("h1")).toBe(1);
    expect(faceRefOrdinal("proof-a")).toBeNull();
    expect(seatFaceRefusal({ seat: "ai", named: faceRefOrdinal("h1"), worn: 0 })).toMatch(/^face-hand-refused:/);
    expect(seatFaceRefusal({ seat: "ai", named: faceRefOrdinal("h0"), worn: 0 })).toBeNull();
  });

  test("SH4 — the channel reads the mark at both doors, and main hands it the worn face", () => {
    const src = doorSource();
    // The one-shot door reads the seat off the line (else off the peer), books the asker it read off that same seat (`cli` only
    // where the peer reads a hand, none where it reads nothing), then reads the named face.
    expect(src).toMatch(/const seat = seatKindOf\(parsed\) \?\? \(peer === "ai" \? "ai" : null\);\n(?:\s*\/\/[^\n]*\n)*\s+if \(sessionRequestId === undefined\) \{\n\s+if \(seat !== null\) inv\.asker = "seat";\n[\s\S]{0,400}?\} else inv\.asker = "cli";\n\s+\}\n\s+const named = namedFaceOf\(inv\.args\);/);
    expect(src).toMatch(/seatFaceRefusal\(\{ seat, named, worn: opts\.mountOrdinal\?\.\(\) \?\? null, lit \}\)/);
    expect(src).toMatch(/seatFaceRefusal\(\{ seat: frame\["hand"\] === "seat" \? "ai" : seatKindOf\(frame\), named: faceRefOrdinal\(frame\["faceRef"\]\)/);
    expect(readFileSync(join(import.meta.dirname, "..", "src", "main.ts"), "utf8")).toMatch(/mountOrdinal:\s+\(\) => result\.mountOrdinal\(\)/);
  });

  test("SH5 — inside the lit set a seat names any lit face; outside it refuses face-dark naming the set; an empty or doubled set refuses by its reading; no set, the worn face alone", () => {
    expect(seatFaceRefusal({ seat: "ai", named: 1, worn: 0, lit: [0, 1] })).toBeNull();
    expect(seatFaceRefusal({ seat: "ai", named: 0, worn: 0, lit: [0, 1] })).toBeNull();
    const outside = seatFaceRefusal({ seat: "ai", named: 2, worn: 0, lit: [0, 1] });
    expect(outside).toMatch(/^face-dark:/);
    expect(outside).toContain("h0, h1");
    expect(seatRefusalClass(outside!)).toBe("face-dark");
    // The worn face outside the lit set refuses as well: the set rules where one stands.
    expect(seatFaceRefusal({ seat: "ai", named: 0, worn: 0, lit: [1] })).toMatch(/^face-dark:/);
    // A set that reads empty or doubled refuses by the set's own reading, never by the worn rule.
    expect(seatFaceRefusal({ seat: "ai", named: 0, worn: 0, lit: [] })).toMatch(/^lit-faces-empty:/);
    expect(seatFaceRefusal({ seat: "ai", named: 0, worn: 0, lit: [0, 0] })).toMatch(/^lit-faces-duplicate:/);
    // Custody names no set (shut, or a door handed no reader): the worn face alone, SH1.
    expect(seatFaceRefusal({ seat: "ai", named: 1, worn: 0, lit: null })).toMatch(/^face-hand-refused:/);
    expect(seatFaceRefusal({ seat: "ai", named: 0, worn: 0, lit: null })).toBeNull();
    expect(seatRefusalClass(seatFaceRefusal({ seat: "ai", named: 1, worn: 0, lit: null })!)).toBe("face-hand-refused");
    // CONTROL: the operator's hand, and a seat naming no face, pass whatever the set.
    expect(seatFaceRefusal({ seat: null, named: 2, worn: 0, lit: [0, 1] })).toBeNull();
    expect(seatFaceRefusal({ seat: "ai", named: null, worn: 0, lit: [0, 1] })).toBeNull();
  });

  test("SH6 — both doors read the lit set, and main hands it the faces the holder names open", () => {
    const src = doorSource();
    expect(src).toMatch(/readonly litOrdinals\?: \(\) => Promise<readonly number\[\]>/);
    // The session door reads the set at the opening; the one-shot reads it once, and its chore check rides the same read.
    expect(src.match(/seatFaceRefusal\(\{[^\n]*lit: await litOf\(\) \}\)/g)).toHaveLength(1);
    expect(src).toMatch(/const lit = [^\n]*\? await litOf\(\) : null;/);
    expect(src).toMatch(/choreAtDoor\(\{ verb: inv\.verb, face: named \?\? mount!, mount, lit,/);
    expect(src).toMatch(/sessionRefuse\(sock, seatRefusalClass\(seatRefused\), requestId\)/);
    expect(src).toMatch(/fail\(seatRefused, seatRefusalClass\(seatRefused\)\)/);
    expect(readFileSync(join(import.meta.dirname, "..", "src", "main.ts"), "utf8")).toMatch(/litOrdinals:\s+\(\) => unlockedFaceOrdinals\(\)/);
  });
});

describe("a lit face receives visits: the door resolves a read's target", () => {
  const petnames = async (): Promise<ReadonlyArray<readonly [number, string]>> => [[0, "worn-face"], [1, "sibling-face"], [2, "shut-face"], [3, "twin"], [4, "twin"]];
  const door = (verb: string, args: Record<string, unknown>, worn: number | null = 0) =>
    crossFaceTargetAtDoor({ verb, args, worn, petnames });

  test("SH7 — a read naming a lit face by ordinal or pet name passes, resolved; acting as another face still refuses", async () => {
    for (const target of [1, "1", "h1", "sibling-face"]) {
      expect(await door("tiddler-get", { recipe: "default", title: "T", target }), String(target)).toEqual({ ok: true, args: { recipe: "default", title: "T", target: 1 } });
    }
    for (const verb of ["wiki-filter", "wiki-render", "wiki-status", "meme-list"]) expect((await door(verb, { recipe: "default", target: 1 })).ok, verb).toBe(true);
    // A sibling's own session visits the mount the same way.
    expect(await door("tiddler-get", { recipe: "default", title: "T", target: "worn-face" }, 1)).toEqual({ ok: true, args: { recipe: "default", title: "T", target: 0 } });
    // Acting AS another face rides `face` and stays refused where custody names no set.
    expect(seatFaceRefusal({ seat: "ai", named: namedFaceOf({ face: 1, title: "T" }), worn: 0, lit: null })).toMatch(/^face-hand-refused:/);
    expect(namedFaceOf({ target: 1 }), "a target names no face to act as").toBeNull();
  });

  test("SH8 — private first, then the write wall; pet names refuse by name; the worn face reads as none; the lit set is the actor's", async () => {
    const refusal = async (verb: string, args: Record<string, unknown>) => { const r = await door(verb, args); return r.ok ? null : r.refusal; };
    expect(await refusal("tiddler-get", { bag: "lar:///ha.ka.ba/wikis/daemon/draft", target: 1 })).toBe("cross-face-private");
    expect(await refusal("tiddler-put", { bag: "lar:///ha.ka.ba/wikis/garden/personal", target: 7 })).toBe("cross-face-private");
    for (const verb of ["tiddler-put", "tiddler-delete", "meme-project"]) expect(await refusal(verb, { recipe: "default", target: 1 }), verb).toBe("cross-face-write-refused");
    // A shut target passes the door resolved: its own actor refuses it at the gate (`admitVisit`), never a second lit set here.
    expect(await door("tiddler-get", { recipe: "default", target: "shut-face" })).toEqual({ ok: true, args: { recipe: "default", target: 2 } });
    expect(await refusal("tiddler-get", { recipe: "default", target: "nobody" })).toBe("target-unknown");
    expect(await refusal("tiddler-get", { recipe: "default", target: "twin" })).toBe("target-ambiguous");
    expect(await door("tiddler-put", { recipe: "default", title: "T", target: 0 }), "the worn face as target reads as none").toEqual({ ok: true, args: { recipe: "default", title: "T" } });
    // A verb that reads `target` as something other than a face passes untouched.
    expect(await door("intent-propose", { target: "lar:///x" })).toEqual({ ok: true, args: { target: "lar:///x" } });
    expect(await door("tiddler-get", { recipe: "default", title: "T" })).toEqual({ ok: true, args: { recipe: "default", title: "T" } });
  });

  test("SH8c — THE DOOR READS THE INNER VERB: a `call` names its target among its params; a read resolves there (its ordinal rides as `h<N>`), a write naming another face refuses cross-face-write-refused, the worn face reads as none, and a word no table maps passes untouched", async () => {
    const call = (verb: string, params: Record<string, unknown>) => door("call", { verb, params, surface: "cli" });
    for (const target of ["1", "h1", "sibling-face"]) {
      expect(await call("get", { title: "T", target }), target).toEqual({ ok: true, args: { verb: "get", params: { title: "T", target: "h1" }, surface: "cli" } });
    }
    for (const word of ["put", "delete", "lar:///engine.record.puts"]) {
      const r = await call(word, { recipe: "default", title: "T", text: "x", target: "1" });
      expect(r.ok ? null : r.refusal, word).toBe("cross-face-write-refused");
    }
    const bag = await call("get", { bag: "lar:///ha.ka.ba/wikis/daemon/draft", title: "T", target: "1" });
    expect(bag.ok ? null : bag.refusal).toBe("cross-face-private");
    expect(await call("put", { title: "T", target: "h0" })).toEqual({ ok: true, args: { verb: "put", params: { title: "T" }, surface: "cli" } });
    expect(await call("get", { title: "T" })).toEqual({ ok: true, args: { verb: "get", params: { title: "T" }, surface: "cli" } });
    expect(await call("rename", { title: "T", target: "1" })).toEqual({ ok: true, args: { verb: "rename", params: { title: "T", target: "1" }, surface: "cli" } });
  });

  test("SH9 — both doors resolve the target, then a visit admits on its target's actor; main hands the door the visit verbs and pet names", () => {
    const src = doorSource();
    // The session's pass reads the face worn as the session's own (Sol H1); the one-shot line's as the mount, and its visit takes
    // the same gate a session's does.
    expect(src).toMatch(/resolveTarget\(frame\["verb"\], frame\["args"\] as Record<string, unknown>, state\.supply\.ordinal\)/);
    expect(src).toMatch(/resolveTarget\(inv\.verb, inv\.args, mount\)/);
    // ONE GATE PER ONE-SHOT: the visit gate leads the one decision, and the work gate stands behind it.
    expect(src).toMatch(/gate = mount !== null && visitTargetOf\(mount, inv\.verb, inv\.args\) !== null \? gateFor\(mount, inv\.verb, inv\.args \?\? \{\}\)/);
    const main = readFileSync(join(import.meta.dirname, "..", "src", "main.ts"), "utf8");
    expect(main).toMatch(/visitVerbs:\s+CROSS_FACE_READ_VERBS/);
    expect(main).toMatch(/petnames:\s+async \(\) => \(await makeNodePersonaPetnameStore\(\)\)\.entries\(\)/);
  });
});

describe("a lit face receives visits: privacy before names, and names that cannot pose as ordinals (Sol M3)", () => {
  const door = (args: Record<string, unknown>, names: ReadonlyArray<readonly [number, string]>) =>
    crossFaceTargetAtDoor({ verb: "tiddler-get", args, worn: 0, petnames: async () => names });
  const refusal = async (args: Record<string, unknown>, names: ReadonlyArray<readonly [number, string]> = [[1, "sibling-face"]]) => { const r = await door(args, names); return r.ok ? null : r.refusal; };

  test("SH10 — private first, ordinal-looking pet names refuse, names fold case", async () => {
    expect(await refusal({ bag: "lar:///ha.ka.ba/wikis/daemon/draft", target: "nobody" })).toBe("cross-face-private");
    expect(await refusal({ bag: "LAR:///ha.ka.ba/wikis/daemon/draft/", target: "1" })).toBe("cross-face-private");
    expect(await refusal({ bag: "lar:///ha.ka.ba/wikis/daemon/personal", target: "nobody" }), "the daemon wiki's private layer answers a visit from one's own face, so the name resolves next").toBe("target-unknown");
    expect(await refusal({ recipe: "default", target: "h1" }, [[2, "h1"]])).toBe("target-ambiguous");
    expect(await refusal({ recipe: "default", target: "1" }, [[2, "1"]])).toBe("target-ambiguous");
    expect(await door({ recipe: "default", target: "SIBLING-FACE" }, [[1, "sibling-face"]])).toEqual({ ok: true, args: { recipe: "default", target: 1 } });
    expect(await refusal({ recipe: "default", target: "twin" }, [[1, "Twin"], [2, "twin"]])).toBe("target-ambiguous");
  });
});
