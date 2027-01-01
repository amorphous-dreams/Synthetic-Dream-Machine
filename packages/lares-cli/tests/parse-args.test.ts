/**
 * THE PARSER KEEPS ONE TOKEN RULE: a line's params ride `name=value`, every dash flag refuses `dash-flag-refused` naming the
 * door's help, and a param the line's carrier takes nowhere refuses by name before the handler runs.
 *
 */
import { describe, test, expect, vi, afterEach } from "vitest";
import { isAddressWord, parseArgs, splitCall, ArgsError, GLOBAL_PARAMS, PARAM_TOKEN, FACE_DOORS } from "../src/parse-args.js";
import { dispatch, COMMANDS } from "../src/bin/lares.js";
import { bindLine, seatLineBinder, wordsPast } from "../src/line-bind.js";
import { verbDepth } from "../src/verb-table.js";

afterEach(() => vi.restoreAllMocks());

describe("parseArgs: a door line's params", () => {
  test("★ `name=value` lands in options, `name=true` and `name=false` in flags ★", () => {
    const a = parseArgs(["found", "skip-build=true", "root=/state", "genesis=/app/genesis", "force=true", "hearth=false"]);
    expect(a.command).toBe("found");
    expect(a.positional).toEqual([]);
    expect(a.options).toEqual({ root: "/state", genesis: "/app/genesis" });
    expect(a.flags).toEqual({ "skip-build": true, force: true, hearth: false });
  });
  test("★ a param before a word leaves the word positional ★", () => {
    const a = parseArgs(["vault", "unbind", "rotate=true", "abc"]);
    expect(a.positional).toEqual(["unbind", "abc"]);
    expect(a.flags).toEqual({ rotate: true });
  });
  test("a spirit line takes the name its session wears: the pet and the bearing come out of it, for every verb; a second bearing refuses", () => {
    const name = "ahi-nalu:familiar/sea-glass.refines.the-house";
    for (const verb of ["om", "ah", "hum"]) expect(parseArgs(["spirit", verb, name])).toEqual(parseArgs(["spirit", verb, "ahi-nalu", "bearing=sea-glass.refines.the-house"]));
    expect(() => parseArgs(["spirit", "om", name, "bearing=house.other.goes"])).toThrow("spirit-bearing-differs");
    expect(parseArgs(["msg", "about", name]).positional).toEqual(["about", name]);
  });
  test("splits at the FIRST `=`; an empty value stays an option; a repeat joins with a space", () => {
    expect(parseArgs(["x", "k=a=b"]).options).toEqual({ k: "a=b" });
    expect(parseArgs(["x", "k="]).options).toEqual({ k: "" });
    expect(parseArgs(["x", "tag=a", "tag=b"]).options).toEqual({ tag: "a b" });
  });
  test("★ a value spelled like a flag rides as a value ★", () => {
    expect(parseArgs(["x", "text=--note"]).options).toEqual({ text: "--note" });
  });
  test("a token after `--` stays positional, a dash spelling and a param alike", () => {
    const a = parseArgs(["mcp", "serve", "--", "--root=/y", "k=v"]);
    expect(a.positional).toEqual(["serve", "--root=/y", "k=v"]);
    expect(a.options).toEqual({});
  });
  test("★ each global param reads as a flag: `name=true`, and `json=false` forces prose ★", () => {
    for (const name of GLOBAL_PARAMS) expect(parseArgs(["x", `${name}=true`]).flags[name], name).toBe(true);
    expect(parseArgs(["x", "json=false"]).flags).toEqual({ json: false });
  });
});

describe("parseArgs: every dash spelling refuses, one generic refusal", () => {
  test("★ a dash flag refuses `dash-flag-refused`, naming the door's help, with no per-flag reading ★", () => {
    for (const tok of ["--dry-run", "--json", "--yes", "--help", "--face=1", "--no-json"]) {
      expect(() => parseArgs(["wiki", "status", tok]), tok).toThrow(ArgsError);
      expect(() => parseArgs(["wiki", "status", tok]), tok).toThrow("dash-flag-refused: dash flags refused; params ride as name=value (lares help wiki)");
    }
  });
  test("★ a leading dash flag names the bare help ★", () => {
    expect(() => parseArgs(["--help"])).toThrow("dash-flag-refused: dash flags refused; params ride as name=value (lares help)");
  });
  test("★ a call line refuses a dash flag the same way ★", () => {
    expect(() => parseArgs(["lar:///carriage.record.adds", "--dry-run"])).toThrow("(lares help lar:///carriage.record.adds)");
    expect(() => parseArgs(["get", "title=x", "--json"])).toThrow(/^dash-flag-refused: /);
  });
  test("★ a call line keeps its params positional, a value spelled `--x` included; its terminal params lift into flags ★", () => {
    const a = parseArgs(["get", "title=--x", "json=true"]);
    expect(a.positional).toEqual(["title=--x"]);
    expect(a.options).toEqual({});
    expect(a.flags).toEqual({ json: true });
  });
  test("★ `yes=true` on a call line rides to the carrier, positional ★", () => {
    const a = parseArgs(["lar:///carriage.record.adds", "title=x", "yes=true"]);
    expect(a.positional).toEqual(["title=x", "yes=true"]);
    expect(a.flags).toEqual({});
  });
});

describe("parseArgs: face= rides `lares wear` alone (rulings/the-worn-face-is-the-default-reach)", () => {
  test("★ a call verb naming face= refuses by name, naming `lares wear N` as the road ★", () => {
    for (const line of [["put", "title=x", "text=y", "face=7"], ["get", "title=x", "face=1"], ["delete", "title=x", "face=0"], ["rename", "from=a", "to=b", "face=2"], ["lar:///engine.record.reads", "face=1"]]) {
      expect(() => parseArgs(line), line.join(" ")).toThrow(ArgsError);
      expect(() => parseArgs(line), line.join(" ")).toThrow(/face-refused: .*lares wear N/);
    }
  });
  test("★ a door verb naming face= refuses by name, its value never read ★", () => {
    for (const line of [["wiki", "list", "face=1"], ["recall", "q", "face=1"], ["watch", "filter=x", "face=1"], ["wiki", "status", "face="], ["surface", "open", "face=1"]]) {
      expect(() => parseArgs(line), line.join(" ")).toThrow(/face-refused: lares \S+ takes no face=/);
    }
  });
  test("`lares wear` keeps its face", () => {
    expect(parseArgs(["wear", "face=2"]).options).toEqual({ face: "2" });
    expect(FACE_DOORS.has("wear")).toBe(true);
  });
  test("CONTROL: a face word past `--` rides whole, and a param named otherwise passes", () => {
    expect(parseArgs(["put", "title=x", "--", "face=7"]).positional).toEqual(["title=x", "face=7"]);
    expect(parseArgs(["get", "title=face=7"]).positional).toEqual(["title=face=7"]);
  });
});

describe("splitCall: the call shape's one token rule", () => {
  test("★ a leading run of words names the verb; every name=value token names a param ★", () => {
    expect(splitCall(["get", "title=lar:///ha.ka.ba/x", "aperture=measure"])).toEqual({ words: ["get"], params: { title: "lar:///ha.ka.ba/x", aperture: "measure" } });
    expect(splitCall(["oracle", "cast", "query=q"])).toEqual({ words: ["oracle", "cast"], params: { query: "q" } });
  });
  test("★ a leading address names the verb ★", () => {
    expect(splitCall(["lar:///engine.record.reads", "title=x"])).toEqual({ words: ["lar:///engine.record.reads"], params: { title: "x" } });
  });
  test("★ a param splits at its FIRST `=`: a title or a filter holding `=` stays a value ★", () => {
    expect(splitCall(["get", "title=a=b"]).params).toEqual({ title: "a=b" });
    expect(splitCall(["get", "filter=[field:x[=y]]"]).params).toEqual({ filter: "[field:x[=y]]" });
    expect(splitCall(["put", "title=T", "text="]).params).toEqual({ title: "T", text: "" });
  });
  test("★ a value that starts like a flag rides whole: `text=--x` ★", () => {
    expect(splitCall(["put", "title=T", "text=--x"]).params).toEqual({ title: "T", text: "--x" });
  });
  test("★ a word after a param refuses by name (ArgsError) ★", () => {
    expect(() => splitCall(["get", "title=x", "stray"])).toThrow(ArgsError);
    expect(() => splitCall(["get", "title=x", "stray"])).toThrow(/"stray" stands after a param/);
  });
  test("★ a repeated comma-list param (unset, fields) joins with a comma, so each name survives the split ★", () => {
    expect(splitCall(["put", "title=X", "unset=alpha", "unset=beta"]).params).toEqual({ title: "X", unset: "alpha,beta" });
    expect(splitCall(["get", "fields=title", "fields=role"]).params).toEqual({ fields: "title,role" });
  });

  test("★ a repeated param joins its values with a space, in the order written ★", () => {
    expect(splitCall(["put", "title=T", "tag-add=a", "tag-add=[[b c]]", "tag-add=d"]).params).toEqual({ title: "T", "tag-add": "a [[b c]] d" });
    // An empty repeat adds nothing, and a value after an empty one stands alone.
    expect(splitCall(["put", "tag-add=", "tag-add=a", "tag-add="]).params).toEqual({ "tag-add": "a" });
  });
  test("the token rule reads a lowercase name before the `=`; anything else stays a word", () => {
    for (const tok of ["title=x", "max-bytes=4", "a1=b"]) expect(PARAM_TOKEN.test(tok), tok).toBe(true);
    for (const tok of ["Title=x", "=x", "-x=y", "1a=b", "lar:///a=b", "--k=v"]) expect(PARAM_TOKEN.test(tok), tok).toBe(false);
    expect(splitCall(["Title=x"])).toEqual({ words: ["Title=x"], params: {} });
  });
  test("CONTROL: a line with no params is words alone", () => {
    expect(splitCall(["-"])).toEqual({ words: ["-"], params: {} });
    expect(splitCall([])).toEqual({ words: [], params: {} });
  });
});

describe("dispatch: a param the carrier takes nowhere refuses by name, before the handler", () => {
  const quiet = () => ({
    err: vi.spyOn(console, "error").mockImplementation(() => {}),
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
  });

  test("★ the vessel's refusal stops the line, its cure printed whole, before the handler ★", async () => {
    const { err } = quiet();
    const was = seatLineBinder(async (words, params) => (params["petnam"] === undefined ? null
      : { code: "param-unknown", message: `param-unknown: ${words.slice(0, 2).join(" ")} takes no param "petnam"; the nearest: petname; cure: lares circle add petname=x` }));
    try { expect(await dispatch(["circle", "add", "n", "petnam=x"])).toBe(2); } finally { seatLineBinder(was); }
    expect(err.mock.calls.map((c) => String(c[0])).join("\n")).toContain("cure: lares circle add petname=x");
  });
  test("RED: a word past the verb asks the vessel before the handler runs, whole; CONTROL: the verb alone asks nobody", async () => {
    quiet();
    const asked: string[] = [];
    const was = seatLineBinder(async (words) => { asked.push(words.join(" ")); return { code: "word-unseated", message: "word-unseated" }; });
    try {
      expect(await dispatch(["sensorium", "name", "a", "b", "one", "two", "three"])).toBe(2);
      expect(asked).toEqual(["sensorium name a b one two three"]);
      const { commands } = await import("./laws/harness.js");
      const nexus = commands().find((c) => c.name === "nexus")!;
      expect([verbDepth(nexus.verbs, ["approve", "sign"]), verbDepth(nexus.verbs, ["approve", "sign", "f"]), verbDepth(null, ["2"])]).toEqual([2, 2, 0]);
    } finally { seatLineBinder(was); }
    expect(await bindLine(["vault", "lock"], {})).toBeNull();
    for (const [door, words] of [["put", ["title=plain note", "text=two words", "create=true"]], ["get", ["lar:///a.b.c/x"]]] as const) expect(wordsPast(door, null, words), `${door} binds in its own ask`).toBe(false);
    expect(wordsPast("wear", null, ["0", "1"])).toBe(true);
  });
  test("★ a dash flag exits 2 from dispatch, naming the door's help, never a stack ★", async () => {
    const { err } = quiet();
    expect(await dispatch(["vessel", "stand", "--foreground"])).toBe(2);
    expect(err.mock.calls.map((c) => String(c[0])).join("\n")).toContain("lares: dash-flag-refused: dash flags refused; params ride as name=value (lares help vessel)");
  });
  test("★ `lares put … face=7` exits 2 from dispatch with the wear road, never landing as the worn face ★", async () => {
    const { err } = quiet();
    expect(await dispatch(["put", "title=x", "text=y", "face=7"])).toBe(2);
    expect(err.mock.calls.map((c) => String(c[0])).join("\n")).toContain("lares wear N");
  });
  test("mempalace hands an unwrapped verb to the vendored parser untouched: its line asks no binder", async () => {
    quiet();
    let asked = 0;
    const was = seatLineBinder(async () => { asked++; return null; });
    const mp = COMMANDS.find((c) => c.name === "mempalace")!;
    try { expect(mp.passesThrough?.(parseArgs(["mempalace", "search", "q", "n-results=3"]))).toBe(true); } finally { seatLineBinder(was); }
    expect(asked).toBe(0);
  });
});

test("RED: a realm typed with a capital heads a call line as its small letters do", () => {
  for (const word of ["kitchen:lar://notes/x.y.z", "Kitchen:lar://Notes/x.y.z", "Kitchen:lar:///x.y.z"]) expect(isAddressWord(word), word).toBe(true);
  for (const word of ["Kitchen", "https://example.org/", "kitchen:notes"]) expect(isAddressWord(word), word).toBe(false);
});
