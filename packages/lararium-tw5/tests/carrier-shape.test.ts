/**
 * carrier-shape — the reading that names how far down the ingest gradient a file sits.
 *
 * `bcc-witness` reads the check, `meme-coordinates` reads the coordinates, `round-trip` reads the
 * render. Each of them walks the corpus by `uri-path` and skips anything that declares none, so a file
 * that lost its address was invisible to all three at once: seventeen carriers sat outside every gate
 * while each gate called itself corpus-wide.
 *
 * The gradient reading is the one that opens those. Every input reads as a carrier; its marks and
 * faults state how completely it arrives. A bag declaration and its prose live inside its checked body.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/memetic-wikitext
 */

import { describe, expect, test } from "vitest";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { readCarrierShape } from "../src/carrier-shape.js";
// The fence-mask law surfaces through the SHORE, never through meme-ast internals — the boundary
// this package holds (vm-grammar-boundary.test.ts). The walk below shares the mask with the reader
// it measures on purpose: a lesson that quotes a frame writes no frame on either side of the
// comparison, and the CODE SET is the one thing being held apart.
import { fencedSpans, maskedExecAll } from "@lararium/memetic-frame";
import { frameMark } from "@lararium/memetic-frame";
import { carrierFiles } from "../src/carrier-files.js";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { REPO } from "./test-wiki.js";

const DECL = "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>";
/** The head sigil as the CORPUS writes it — the far side is a named `to=` field, and corpus carriers
 *  name it (the test below asks the corpus rather than carrying a stale count).
 *  A fixture in the bare form is legal grammar and measures a shape no file has. */
const head = (uri: string, ns = "") =>
  `<<^ code=\`&#x0001;\`${ns ? ` namespace=\`${ns}\`` : ""} from=\`?\` to=\`${uri}\`>>`;

describe("carrier-shape — every source reads as a carrier, with its marks and faults", () => {
  /**
   * THE ARROW CARRIES A `>`, and a head scan that forgets it lowers every carrier below its frame floor. Measured:
   * a first cut of this reader reported all 617 corpus files headless and faulted 610 of them.
   */
  test("a head sigil is found through its own bearing arrow", () => {
    const shape = readCarrierShape(`${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n`);
    expect(shape.marks.head).toBe(true);
    expect(shape.marks.headUri).toBe("lar:///ha.ka.ba/x/y");
  });

  /**
   * THE CORPUS IS THE SPEC. A reader green against a hand-built fixture said nothing about the files:
   * this one asks every carrier and refuses an address carrying a field name into itself.
   */
  test("no carrier's head address carries a field name into it", () => {
    const files = carrierFiles(REPO);
    const mangled = files
      .map((f) => [f, readCarrierShape(readFileSync(path.join(REPO, f), "utf8")).marks.headUri] as const)
      .filter(([, u]) => u !== null && !u.startsWith("lar:"))
      .map(([f, u]) => `${f} — ${u}`);
    expect(files.length).toBeGreaterThan(500);
    expect(mangled).toEqual([]);
  }, 60_000);   // the whole corpus reads in this one test: a loaded floor slot runs it past the 5 s default

  /**
   * THE OPENER LAW: spelling is judged on the opener's own bytes alone, independent of whether the
   * fence ever closes. A non-canonical opener with no closer still names a carrier mid-write — the
   * spelling fault owes nothing to the close, which `metaBlock`'s closed-fence locator owns instead.
   */
  test("a non-canonical opener with no closer still carries the spelling fault", () => {
    const open = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml  meta\nuri-path = "ha.ka.ba/x/y"\n`;
    expect(readCarrierShape(open).faults.join(" | ")).toMatch(/meta fence/i);
  });

  /** CONTROL — a canonical opener with no closer carries no spelling fault. */
  test("CONTROL — a canonical opener with no closer carries no spelling fault", () => {
    const open = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\n`;
    expect(readCarrierShape(open).faults.filter((f) => /meta fence/i.test(f))).toEqual([]);
  });

  /** CONTROL — a non-canonical opener WITH a closer still carries the fault (the close never excuses it). */
  test("CONTROL — a non-canonical opener with a closer still carries the spelling fault", () => {
    const closed = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml  meta\nuri-path = "ha.ka.ba/x/y"\n\`\`\`\n`;
    expect(readCarrierShape(closed).faults.join(" | ")).toMatch(/meta fence/i);
  });

  /**
   * A DECLARATION OPENS A FENCE, so its opener sits at a mask span's start and a plain masked read
   * rejects it — while a declaration quoted INSIDE a lesson must still not count.
   */
  test("the declaration is read at its own fence, and a quoted one is not", () => {
    const real = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\ntype = "${CARRIER_TYPE}"\n\`\`\`\n`;
    expect(readCarrierShape(real).marks.meta).toBe(true);
    expect(readCarrierShape(real).marks.uriPath).toBe("ha.ka.ba/x/y");

    const taught = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\n\`\`\`\`\nA lesson shows one:\n\`\`\`toml meta\nuri-path = "ha.ka.ba/not/this"\n\`\`\`\n\`\`\`\`\n`;
    expect(readCarrierShape(taught).marks.meta, "a quoted declaration counted as the file's own").toBe(false);
  });

  test("every source remains a carrier while its declaration fields vary", () => {
    const of = (meta: string) => readCarrierShape(`${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\n${meta}\n\`\`\`\n`).marks;
    expect(of('uri-path = "ha.ka.ba/x/y"').uriPath).toBe("ha.ka.ba/x/y");
    expect(of('bag = "lararium"').bag).toBe("lararium");
    expect(of('collection = "kumulipo"').uriPath).toBeNull();
    expect(readCarrierShape(`${DECL}\n\nbare prose\n`).faults.length).toBeGreaterThan(0);
  });

  test("a carrier may state an address in its head and distinct indexing fields in its TOML", () => {
    const shape = readCarrierShape(`${DECL}\n\n${head("lar:///ha.ka.ba/library/x")}\n\`\`\`toml meta\ncollection = "x"\n\`\`\`\n`);
    expect(shape.marks).toMatchObject({ headUri: "lar:///ha.ka.ba/library/x", uriPath: null });
  });

  test("a bag-declaring carrier carries the complete frame that seals its declaration and prose", () => {
    const d = readCarrierShape(
      `${DECL}\n\n${head("lar:///ha.ka.ba/bags/lararium")}\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nbag = "lararium"\n\`\`\`\n\nprose\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`,
    );
    expect(d.marks).toMatchObject({ stx: true, etx: true, eot: true });
    expect(d.faults).toEqual([]);
  });

  /** THE ADVISORIES THE CARRIER CHECK NAMES, the gradient names too — one fault per authored drift. */
  describe("★ the gradient names what the carrier check refuses ★", () => {
    const framed = (meta: string, tail = "") =>
      `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\n${meta}\n\`\`\`\n\nprose\n\n<<^ code=\`&#x0003;\`>>${tail}\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
    const faultsOf = (text: string) => readCarrierShape(text).faults.join("\n");

    test("CONTROL: a carrier whose meta agrees with its head carries none of these faults", () => {
      expect(faultsOf(framed('title    = "lar:///ha.ka.ba/x/y"\nuri-path = "ha.ka.ba/x/y"'))).not.toMatch(/title|uri-path|`text`|between ETX|both sides/);
    });
    test("a root title naming another address", () => {
      expect(faultsOf(framed('title = "lar:///ha.ka.ba/other"'))).toMatch(/root meta title .* names another address than the head/);
    });
    test("a root uri-path naming another path", () => {
      expect(faultsOf(framed('uri-path = "ha.ka.ba/other"'))).toMatch(/root meta uri-path .* names another path than the head/);
    });
    test("a root `text` key", () => {
      expect(faultsOf(framed('text = "x"'))).toMatch(/root meta carries a `text` key/);
    });
    test("root meta on both sides of STX", () => {
      const both = framed('uri-path = "ha.ka.ba/x/y"').replace(`<<^ code=\`&#x0002;\`>>`, "```toml meta\ncustom = 1\n```\n<<^ code=`&#x0002;`>>");
      expect(faultsOf(both)).toMatch(/root meta stands on both sides of STX/);
    });
    test("a byte-order mark and CR line endings — the tolerant read folds them, the gradient names them", () => {
      const canon = framed('uri-path = "ha.ka.ba/x/y"');
      expect(faultsOf(`\uFEFF${canon}`)).toMatch(/byte-order mark/);
      expect(faultsOf(canon.replace(/\n/g, "\r\n"))).toMatch(/CR line endings/);
      expect(faultsOf(canon)).not.toMatch(/byte-order mark|CR line endings/);
    });
    test("content between ETX and EOT", () => {
      expect(faultsOf(framed('uri-path = "ha.ka.ba/x/y"', "\nstranded prose"))).toMatch(/content stands between ETX and EOT/);
    });
  });

  /** The corpus itself: every carrier stands at its full floor. */
  test("every carrier in the corpus stands at its full floor", () => {
    const files = carrierFiles(REPO);
    const below = files
      .map((f) => [f, readCarrierShape(readFileSync(path.join(REPO, f), "utf8"))] as const)
      .filter(([, s]) => s.faults.length > 0)
      .map(([f, s]) => `${f} — ${s.faults.join("; ")}`);
    expect(files.length).toBeGreaterThan(500);
    expect(below).toEqual([]);
  });

  /**
   * THE FILES NO GATE WALKS. Every instrument in this tree lists `bags/**\/*.mem`, so a file under a
   * bag with any other extension is read by nothing — not the check, not the coordinates, not the
   * round-trip, and not the gradient above, which classifies whatever it is handed and was never
   * handed these.
   *
   * Thirty-nine stand: 36 `.md` from before the corpus poured, two `.tid`, one `.py`. Two of the `.md` carry
   * a head sigil and are the glyph-definition drafts `period-forms` keeps verbatim. Their file
   * extension leaves them outside this carrier walk.
   *
   * A CEILING, not a floor: converting one lowers it, and a new uncarried file raises it. ''Lower it
   * whenever it can go lower'' — a ceiling left slack absorbs the next gap silently, which is what the
   * unnamed-carrier count did for a corpus that had shrunk from seventeen to seven beneath it. The sidecar
   * pair is excluded the way `lares meme check gradient=true` excludes it — a content file declaring
   * itself in a `.meta` beside it carries no frame of its own and never should.
   */
  test("no more files stand under a bag uncarried than already did", () => {
    const tracked = execSync("git ls-files bags", { encoding: "utf8", cwd: REPO })
      .split("\n").filter(Boolean).filter((f) => !f.endsWith(".gitkeep"));
    const declared = new Set(tracked.filter((f) => f.endsWith(".meta")).map((f) => f.slice(0, -5)));
    const uncarried = tracked.filter((f) =>
      !f.endsWith(".mem") && !f.endsWith(".meta") && !declared.has(f));
    expect(tracked.length).toBeGreaterThan(600);
    expect(uncarried.length, `an uncarried file appeared — run \`lares meme check gradient=true $(git ls-files bags)\``)
      .toBeLessThanOrEqual(39);
  });

  /**
   * TORN NEVER READS AS UNCHECKED. A file cut ahead of its closer loses its ETX and its check with it —
   * and a reader that files that under "no check present" hands an adversary the cheapest strip there
   * is. The frame's standing distinguishes a transmission that never carried a check from one that lost
   * its tail, and the gradient faults the second.
   */
  test("a torn frame reads as truncated, never as unchecked", () => {
    const torn = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\ntype = "${CARRIER_TYPE}"\n\`\`\`\n\n<<^ code=\`&#x0002;\`>>\n\nbody cut mid-transmissi`;
    const shape = readCarrierShape(torn);
    expect(shape.marks.check).toBe("torn");
    expect(shape.faults.join(" ")).toContain("torn reads as truncated");
  });

  /**
   * ONE TEXT FRAME PER CARRIER. The check covers the first STX..ETX span only, so a second frame would
   * ride beneath a verdict computed over the first — the smuggling shape, surfaced as a fault rather
   * than blessed by the first frame's `ok`.
   */
  test("a second text frame surfaces as a fault rather than riding beneath the first frame's verdict", () => {
    const two = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\ntype = "${CARRIER_TYPE}"\n\`\`\`\n\n<<^ code=\`&#x0002;\`>>\n\nfirst body\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0002;\`>>\n\nsmuggled body\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
    const shape = readCarrierShape(two);
    expect(shape.faults.join(" ")).toContain("2 text frames");
  });

  /** SEATED, EXACTLY. A check shifted off its seat in the ETX mark by even one space does not verify —
   *  slack there would let two byte-different files share one verdict, the class the span law exists to close. */
  test("a shifted check does not verify", () => {
    const base = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\ntype = "${CARRIER_TYPE}"\n\`\`\`\n\n<<^ code=\`&#x0002;\`>>\n\nbody\n\n`;
    const foot = "\n\n<<^ code=`&#x0004;` to=`?`>>\n";
    const good = readCarrierShape(`${base}<<^ code=\`&#x0003;\` bcc=\`ni:///sha-256;AAAA\`>>${foot}`);
    expect(good.marks.check).toBe("mismatch");   // seated but wrong digest — SEEN, judged
    const shifted = readCarrierShape(`${base}<<^ code=\`&#x0003;\`  bcc=\`ni:///sha-256;AAAA\`>>${foot}`);
    expect(shifted.marks.check).toBe("torn");     // one space off — the ETX spelling tears before any digest runs
  });



});


// ── THE CODE SET, COLLIDED AGAINST THE CORPUS ───────────────────────────────────────────────────
//
// `carrier-shape` reads its STX · ETX · EOT scans off `frameAlt`, so the SET travels from the one
// declaration while each scan keeps the shape its own context earned. The probe walk in
// `carrier-head.test.ts` proves the set REACHES this reader — push a mark into the declaration and
// this reader sees it. That walk drives fixtures, and a fixture pins the GRAMMAR, never the READER.
//
// So this walk asks the files. For every carrier the corpus stands, it reads the frame entities the
// file actually WRITES — independently, off the sigil spans, with no alternation anywhere near it —
// and asks whether the reader answers the same on all three marks. An alternation that reads MORE
// forms than the corpus writes, or FEWER, surfaces here as a disagreement naming the file.
//
// THE FLOORS ARE THE POINT. A gate that stops seeing its subject reports the cleanest run it ever
// produced, so each mark carries a floor on how many corpus files carry it. Raise a floor whenever
// the corpus lets it rise; never lower one to make a run green.
describe("the frame codes the reader takes are the frame codes the corpus writes", () => {
  /** Every frame sigil in a text, outside any quote fence. */
  const SIGIL = /<<\^(?:[^>\n]|>(?!>))*>>/g;

  /**
   * Which mark FAMILIES a file writes — read off the sigils themselves, never off an alternation.
   *
   * The reading is deliberately naive: find the control sigils, collect every `&#xNNNN;` entity
   * standing inside one, and ask the DECLARATION which family each names. It shares the fence mask
   * with the reader under test (a lesson that quotes a frame writes no frame), and shares nothing
   * else — which is what lets a disagreement mean something.
   */
  function familiesWritten(text: string): { stx: boolean; etx: boolean; eot: boolean } {
    const spans = fencedSpans(text);
    const names = new Set<string>();
    for (const sig of maskedExecAll(text, SIGIL, spans)) {
      for (const ent of sig[0].matchAll(/&#x[0-9A-Fa-f]{4};/g)) {
        const mark = frameMark(ent[0]);
        if (mark) names.add(mark.name);
      }
    }
    const has = (family: string): boolean => [...names].some((n) => n.startsWith(family));
    return { stx: has("STX"), etx: has("ETX"), eot: has("EOT") };
  }

  test("★ every corpus carrier's marks read exactly as that carrier spells them ★", () => {
    const files = carrierFiles(REPO);
    const carried = { stx: 0, etx: 0, eot: 0 };
    const disagreed: string[] = [];
    for (const f of files) {
      const text = readFileSync(path.join(REPO, f), "utf8");
      const written = familiesWritten(text);
      const { stx, etx, eot } = readCarrierShape(text).marks;
      if (written.stx) carried.stx++;
      if (written.etx) carried.etx++;
      if (written.eot) carried.eot++;
      if (stx !== written.stx || etx !== written.etx || eot !== written.eot) {
        disagreed.push(`${f} — writes ${JSON.stringify(written)}, reads ${JSON.stringify({ stx, etx, eot })}`);
      }
    }
    // THE FLOOR ON THE WALK ITSELF. Zero files walked and zero disagreements reads identical to a
    // clean corpus, and the second one is the answer this test exists to earn. Measured: 694 · 694 · 700
    // of 724 — raise these whenever the corpus lets them rise.
    expect(files.length).toBeGreaterThan(500);
    expect(carried.stx).toBeGreaterThanOrEqual(690);
    expect(carried.etx).toBeGreaterThanOrEqual(690);
    expect(carried.eot).toBeGreaterThanOrEqual(695);
    expect(disagreed, `the reader's code set drifted from the corpus:\n${disagreed.join("\n")}`).toEqual([]);
  });

  /**
   * THE THIN CODES ARE WHERE A FAMILY DIES QUIETLY.
   *
   * MEASURED over 724 carriers: `&#x0001;` 699 · `&#x0002;` 694 · `&#x0003;` 694 · `&#x0004;` 700 —
   * and `&#x0011;` (SOH2) in ONE file, `&#x0014;` (EOT2) in ONE file. A family floor of 690 stays
   * green while a reader silently drops the second code of a family, because dropping it costs at
   * most one carrier. So the tally runs per CODE.
   *
   * EOT2 does not stand in the corpus at rest — an at-rest close reads a plain EOT like every other
   * carrier, while EOT2's office stays open for the relay-stream layer only, so no corpus file carries
   * the floor. The SOH2 floor still reads off the corpus (several carriers write it); EOT2 reads off
   * its OWN fixture below instead, so a reader that drops the second code of a family still goes red
   * without asking the corpus to host a mark it has no reason to write.
   *
   * ETB (`&#x0017;`) is not declared, so it carries no floor here and its appearance anywhere in the
   * corpus lands in `undeclared` below and goes red on its own.
   */
  test("★ the thin codes still stand — SOH2 in the corpus, EOT2 in its own fixture ★", () => {
    const tally = new Map<string, number>();
    for (const f of carrierFiles(REPO)) {
      const text = readFileSync(path.join(REPO, f), "utf8");
      const seen = new Set<string>();
      for (const sig of maskedExecAll(text, SIGIL, fencedSpans(text))) {
        for (const ent of sig[0].matchAll(/&#x[0-9A-Fa-f]{4};/g)) seen.add(ent[0]);
      }
      for (const c of seen) tally.set(c, (tally.get(c) ?? 0) + 1);
    }
    const undeclared = [...tally.keys()].filter((c) => frameMark(c) === undefined);
    expect(undeclared, "a corpus carrier writes a control code the declaration stands nowhere").toEqual([]);
    // The second code of the SOH family. Losing it would cost at least one real corpus file.
    expect(tally.get("&#x0011;") ?? 0, "no carrier writes SOH2 — the SOH family reads as one code").toBeGreaterThanOrEqual(1);

    // EOT2's own fixture — no at-rest carrier is ruled to carry this mark, so the floor stands here.
    const eot2Fixture = '<<^ code=`&#x0003;` bcc=`ni:///sha-256;x`>>\n\n<<^ code=`&#x0014;` to=`?`>>';
    const eot2Seen = new Set<string>();
    for (const sig of maskedExecAll(eot2Fixture, SIGIL, fencedSpans(eot2Fixture))) {
      for (const ent of sig[0].matchAll(/&#x[0-9A-Fa-f]{4};/g)) eot2Seen.add(ent[0]);
    }
    expect(eot2Seen.has("&#x0014;"), "the EOT2 fixture itself lost the mark it exists to carry").toBe(true);
  });

  /**
   * THE SECOND CODE OF A FAMILY, READ OVER REAL CARRIERS.
   *
   * A fixture pins the GRAMMAR; only the CORPUS pins the READER. SOH2 (`&#x0011;`) is the only
   * same-family alias this grammar declares; `&#x0014;` is no frame mark, so re-spelling EOT as
   * `&#x0014;` is not a same-family substitution and stays out of this map. This takes the corpus AS
   * IT IS and moves one thing: every declared SOH is rewritten to SOH2. The
   * bytes stay a real carrier's, the reading must not move, and a scan that spells SOH by hand alone
   * goes red on every carrier this reaches.
   */
  // THE CORPUS READS IN QUARTERS. The law reads every carrier twice (as it stands, and re-spelled), which costs the
  // whole reader over the whole corpus twice inside one test; each quarter carries a quarter of that, and holds its
  // own share of the floor, so a quarter the substitution never reached reads red by its own number.
  const QUARTERS = 4, RESPELLED_FLOOR = 695;
  test.each(Array.from({ length: QUARTERS }, (_, q) => q))("★ every corpus carrier re-spelled in its family's OTHER code reads the same marks ★ (quarter %i)", (quarter) => {
    const sibling = new Map<string, string>([["&#x0001;", "&#x0011;"]]);
    const files = carrierFiles(REPO).filter((_, i) => i % QUARTERS === quarter);
    let moved = 0;
    const drifted: string[] = [];
    for (const f of files) {
      const text = readFileSync(path.join(REPO, f), "utf8");
      // Only the FRAME SIGILS are re-spelled; prose that teaches a code stays as it stands.
      let after = text;
      for (const [from, to] of sibling) {
        after = after.replace(new RegExp(`(<<\\^(?:[^>\\n]|>(?!>))*?)${from}`, "g"), `$1${to}`);
      }
      if (after === text) continue;
      moved++;
      // The reader runs for a carrier the re-spelling reached, on both spellings; one it left alone has nothing to compare.
      const before = readCarrierShape(text);
      const afterShape = readCarrierShape(after);
      if (afterShape.marks.eot !== before.marks.eot || afterShape.marks.head !== before.marks.head) {
        drifted.push(`${f} — eot ${before.marks.eot}→${afterShape.marks.eot}, head ${before.marks.head}→${afterShape.marks.head}`);
      }
    }
    // A substitution that reached nothing would report a perfectly clean run.
    expect(moved, "no corpus carrier of this quarter carried a code to re-spell — this walk saw nothing").toBeGreaterThanOrEqual(Math.floor(RESPELLED_FLOOR / QUARTERS));
    expect(drifted, `a family's second code does not reach this reader:\n${drifted.join("\n")}`).toEqual([]);
  });

  /**
   * CONTROL — the walk reads FALSE where the marks are not the grammar's.
   *
   * Without this, a reader that answered `true` for any four-hex entity would pass every reading
   * above, and so would one that answered `true` unconditionally.
   */
  test("CONTROL — a carrier spelled in undeclared codes reads no marks at all", () => {
    const real = `${DECL}\n\n${head("lar:///ha.ka.ba/x/y")}\n\`\`\`toml meta\nuri-path = "ha.ka.ba/x/y"\ntype = "${CARRIER_TYPE}"\n\`\`\`\n\n<<^ code=\`&#x0002;\`>>\n\nbody\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
    expect(familiesWritten(real)).toEqual({ stx: true, etx: true, eot: true });
    expect(readCarrierShape(real).marks).toMatchObject({ stx: true, etx: true, eot: true });

    const stranger = real.replace('&#x0002;', '&#x0099;').replace('&#x0003;', '&#x009a;').replace('&#x0004;', '&#x009b;');
    expect(familiesWritten(stranger)).toEqual({ stx: false, etx: false, eot: false });
    expect(readCarrierShape(stranger).marks).toMatchObject({ stx: false, etx: false, eot: false });
  });

  /** CONTROL — a frame quoted in a lesson writes no frame, on BOTH sides of the comparison. */
  test("CONTROL — a fenced frame counts for neither reading", () => {
    const lesson = "```\n<<^ code=`&#x0002;`>>\n<<^ code=`&#x0003;`>>\n<<^ code=`&#x0004;` to=`?`>>\n```\n";
    expect(familiesWritten(lesson)).toEqual({ stx: false, etx: false, eot: false });
    expect(readCarrierShape(lesson).marks).toMatchObject({ stx: false, etx: false, eot: false });
  });
});

describe("★ a two-frame smuggle reads as two frames, never as a frame that never closes ★", () => {
  const HEAD = "<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>\n\n<<^ code=`&#x0001;` from=`?` to=`lar:///t/two`>>\n";
  const META = "```toml meta\nuri-path = \"t/two\"\n```\n\nbody\n\n";
  const TWO = `${HEAD}<<^ code=\`&#x0002;\`>>\n\n${META}<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0002;\`>>\n\nsmuggled\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
  const TORN = `${HEAD}<<^ code=\`&#x0002;\`>>\n\n${META}`;

  test("RED: the smuggle's faults name the second frame, and never 'opens and never closes'", () => {
    const f = readCarrierShape(TWO).faults.join(" | ");
    expect(f).toMatch(/2 text frames/);
    expect(f).not.toMatch(/opens and never closes/);
  });

  test("CONTROL: a frame cut ahead of its ETX still reads 'opens and never closes'", () => {
    expect(readCarrierShape(TORN).faults.join(" | ")).toMatch(/opens and never closes/);
  });
});
