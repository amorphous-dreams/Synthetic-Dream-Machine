/**
 * house-down-get.test.ts — a `get` while the house stands down answers from the plaintext projection, or awaits.
 *
 * Hermetic: a scratch house root with a planted projection. No vessel, no docker, no socket.
 *   · a title with a projection answers the bare file path (face wiki, realm wiki, canon source);
 *   · a filter, a slot, a measure card (anything the engine alone reads) answers an await naming the exact command;
 *   · a title with no projection answers the await too;
 *   · the CLI's door answers through it when the daemon socket stands absent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { answerHouseDown, houseDownGet, projectionFileFor } from "../src/house-down-get.js";
import { cmdCall } from "../src/commands/call.js";
import { parseArgs } from "../src/parse-args.js";
import { ADDRESSES } from "../../lararium-mesh/tests/address-doors.js";

let house = "";
const TITLE = "lar:///ha.ka.ba/memory/state/held-thoughts";
const plant = (rel: string): string => { const file = join(house, rel); mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "title: x\n\nbody\n"); return file; };

beforeEach(() => { house = mkdtempSync(join(tmpdir(), "house-down-")); });
afterEach(() => { vi.restoreAllMocks(); rmSync(house, { recursive: true, force: true }); });

describe("a stood-down house answers a title with its projection's bare path", () => {
  it("finds a face wiki's tiddler", () => {
    const file = plant("faces/f1/wikis/daemon/ha.ka.ba/memory/state/held-thoughts.tid");
    expect(houseDownGet(["get", `title=${TITLE}`], house)).toEqual({ kind: "path", title: TITLE, path: file });
  });
  it("finds a realm wiki's meme, never its .meta sidecar", () => {
    plant("realms/r/wikis/w/ha.ka.ba/memory/state/held-thoughts.meta");
    const file = plant("realms/r/wikis/w/ha.ka.ba/memory/state/held-thoughts.mem");
    expect(projectionFileFor(house, TITLE, null).map((h) => h.path)).toEqual([file]);
  });
  it("finds a record under the canon source", () => {
    const canon = join(house, "checkout", "bags");
    const file = join(canon, "lares", "ha.ka.ba", "lares", "api", "x.mem");
    mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "x");
    expect(projectionFileFor(house, "lar:///ha.ka.ba/lares/api/x", canon).map((h) => h.path)).toEqual([file]);
  });
  it("answers the whole-range aperture with the path as well", () => {
    const file = plant("realms/b/bags/b/ha.ka.ba/memory/state/held-thoughts.tid");
    expect(houseDownGet(["get", `title=${TITLE}`, "aperture=arc"], house)).toMatchObject({ kind: "path", path: file });
  });
});

describe("more than one holding never prints one guessed path", () => {
  const REL = "ha.ka.ba/memory/state/held-thoughts.tid";
  it("lists every path, each labeled by its holding, where no face decides", () => {
    const a = plant(`faces/alpha/wikis/daemon/${REL}`);
    const b = plant(`faces/beta/wikis/daemon/${REL}`);
    const answer = houseDownGet(["get", `title=${TITLE}`], house);
    expect(answer).toEqual({ kind: "paths", title: TITLE, holdings: [
      { holding: "faces/alpha/wikis/daemon", path: a }, { holding: "faces/beta/wikis/daemon", path: b }] });
    const said: string[] = [];
    answerHouseDown(["get", `title=${TITLE}`], house, null, (t) => said.push(t));
    expect(said[0]).toBe(`faces/alpha/wikis/daemon: ${a}\nfaces/beta/wikis/daemon: ${b}\n`);
  });
  it("a face= line asks the engine: a stood-down house wears no face, so its await names the command and no path", () => {
    plant(`faces/alpha/wikis/daemon/${REL}`);
    plant(`faces/beta/wikis/daemon/${REL}`);
    expect(houseDownGet(["get", `title=${TITLE}`, "face=beta"], house)).toMatchObject({ kind: "await" });
  });
  it("lists the canon source's copy beside a face's, never choosing between them", () => {
    plant(`faces/alpha/wikis/daemon/${REL}`);
    const canon = join(house, "co", "bags");
    mkdirSync(join(canon, "lararium", "ha.ka.ba/memory/state"), { recursive: true });
    writeFileSync(join(canon, "lararium", REL.replace(".tid", ".mem")), "x");
    expect(houseDownGet(["get", `title=${TITLE}`], house, canon)?.kind).toBe("paths");
  });
});

describe("the house root: the host's LARES_HOUSE, the vessel's LAR_ROOT, never a fallback", () => {
  it("an unnamed root answers the await naming the cure, never a throw", () => {
    const answer = houseDownGet(["get", `title=${TITLE}`], null);
    expect(answer).toMatchObject({ kind: "await" });
    expect((answer as { why: string }).why).toContain("LARES_HOUSE");
  });
  it("the CLI door reads LARES_HOUSE with LAR_ROOT unset", async () => {
    const file = plant("faces/f1/wikis/daemon/ha.ka.ba/memory/state/held-thoughts.tid");
    vi.stubEnv("LAR_ROOT", "");
    vi.stubEnv("LARES_HOUSE", house);
    vi.stubEnv("LAR_BAGS", "");
    const said: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
    expect(await cmdCall(parseArgs(["get", `title=${TITLE}`]))).toBe(0);
    expect(said.join("")).toBe(`${file}\n`);
    vi.unstubAllEnvs();
  });
  it("the CLI door with no root named awaits (exit 0), never throws", async () => {
    vi.stubEnv("LAR_ROOT", "");
    vi.stubEnv("LARES_HOUSE", "");
    const said: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
    expect(await cmdCall(parseArgs(["get", `title=${TITLE}`]))).toBe(0);
    expect(said.join("")).toContain("house-down await");
    vi.unstubAllEnvs();
  });
});

describe("a line that names its wiki", () => {
  it("RED: recipe= refuses with the same line spelled as an address, exit 2, which then answers; CONTROL: the line without it answers the path", () => {
    const file = plant("realms/forge/wikis/forge/ha.ka.ba/memory/state/held-thoughts.tid");
    const said: string[] = [];
    const ask = (...words: string[]) => answerHouseDown(["get", ...words], house, null, (t) => said.push(t));
    expect(ask(`title=${TITLE}`, "recipe=forge")).toBe(2);
    expect(said.pop()).toContain("recipe-unspoken");
    expect(ask(`title=${TITLE}`, "recipe=forge", "json=true")).toBe(2);
    const refused = JSON.parse(said.pop()!) as { ok: boolean; error: { message: string } };
    expect(refused.ok).toBe(false);
    const address = "forge:lar:///ha.ka.ba/memory/state/held-thoughts";
    expect(refused.error.message).toContain(`lares get title=${address}`);
    expect(ask(`title=${address}`)).toBe(0);
    expect(said.pop()).toBe(`realms/forge/wikis/forge: ${file}\n`);
    expect(ask(`title=${TITLE}`)).toBe(0);
    expect(said.pop()).toBe(`${file}\n`);
  });
  it("a default wiki and a filter each cure too", () => {
    const said: string[] = [];
    expect(answerHouseDown(["get", `title=${TITLE}`, "recipe=default"], house, null, (t) => said.push(t))).toBe(2);
    expect(said.pop()).toContain(`lares get title=${TITLE}\n`);
    expect(answerHouseDown(["get", "filter=[tag[x]]", "recipe=forge"], house, null, (t) => said.push(t))).toBe(2);
    expect(said.pop()).toContain("title=forge:lar:///");
  });
});

describe("a read the engine alone answers awaits, naming the command", () => {
  it("a filter", () => {
    const answer = houseDownGet(["get", "filter=[tag[x]]"], house);
    expect(answer).toMatchObject({ kind: "await", command: "lares get filter=[tag[x]]" });
  });
  it("a measure card and a slot", () => {
    plant("realms/b/bags/b/ha.ka.ba/memory/state/held-thoughts.tid");
    expect(houseDownGet(["get", `title=${TITLE}`, "aperture=measure"], house)?.kind).toBe("await");
    expect(houseDownGet(["get", `title=${TITLE}`, "slot=#/a"], house)?.kind).toBe("await");
  });
  it("a title with no projection", () => {
    const answer = houseDownGet(["get", `title=${TITLE}`], house);
    expect(answer).toMatchObject({ kind: "await", command: `lares get title=${TITLE}` });
  });
  it("answers nothing for another verb or a bench read", () => {
    expect(houseDownGet(["put", `title=${TITLE}`], house)).toBeNull();
    expect(houseDownGet(["get", "work=seat"], house)).toBeNull();
  });
});

describe("the printed answer", () => {
  it("RED: form=text puts no path and no await on stdout, names the file on stderr, and exits owed; CONTROL: the plain line answers the path", () => {
    const file = plant("realms/b/bags/b/ha.ka.ba/memory/state/held-thoughts.tid");
    const said: string[] = [], beside: string[] = [];
    const ask = (...words: string[]) => answerHouseDown(["get", ...words, "form=text"], house, null, (t) => said.push(t), (t) => beside.push(t));
    expect(ask(`title=${TITLE}`)).toBe(6);
    expect(beside.pop()).toContain(file);
    expect(ask("filter=[tag[x]]")).toBe(6);
    expect(beside.pop()).toContain("house-down await");
    expect(said).toEqual([]);
    expect(answerHouseDown(["get", `title=${TITLE}`], house, null, (t) => said.push(t))).toBe(0);
    expect(said).toEqual([`${file}\n`]);
  });
  it("is the bare path on one line, the envelope under json=true", () => {
    const file = plant("realms/b/bags/b/ha.ka.ba/memory/state/held-thoughts.tid");
    const said: string[] = [];
    expect(answerHouseDown(["get", `title=${TITLE}`], house, null, (t) => said.push(t))).toBe(0);
    expect(said).toEqual([`${file}\n`]);
    const json: string[] = [];
    answerHouseDown(["get", `title=${TITLE}`, "json=true"], house, null, (t) => json.push(t));
    expect(JSON.parse(json[0]!)).toEqual({ ok: true, data: { "house-down": true, title: TITLE, path: file } });
  });
  it("carries the await with its command under json=true", () => {
    const json: string[] = [];
    answerHouseDown(["get", "filter=[all[]]", "json=true"], house, null, (t) => json.push(t));
    expect(JSON.parse(json[0]!).data.await.command).toBe("lares get filter=[all[]] json=true");
  });
});

describe("the CLI's get answers through it when no daemon holds the socket", () => {
  it("prints the bare path under a scratch LAR_ROOT", async () => {
    const file = plant("faces/f1/wikis/daemon/ha.ka.ba/memory/state/held-thoughts.tid");
    vi.stubEnv("LAR_ROOT", house);
    vi.stubEnv("LAR_BAGS", "");
    const said: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
    const err = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const code = await cmdCall(parseArgs(["get", `title=${TITLE}`]));
    expect(err.mock.calls).toEqual([]);
    expect(code).toBe(0);
    expect(said.join("")).toBe(`${file}\n`);
    vi.unstubAllEnvs();
  });
  // The forge's reap and its trunk reader parse each `get … json=true` they run; the parser lifts `json=true` into a flag, so the
  // stood-down door hands the flag back to the answer, which then speaks its envelope and never a bare `lares get:` line.
  it("RED answers the envelope where the line asks json=true, an await included", async () => {
    vi.stubEnv("LAR_ROOT", house);
    vi.stubEnv("LAR_BAGS", "");
    const said: string[] = [];
    vi.spyOn(process.stdout, "write").mockImplementation((chunk: string | Uint8Array) => { said.push(String(chunk)); return true; });
    expect(await cmdCall(parseArgs(["get", "title=lar://forge/", "filter=[prefix[x]]", "all=true", "json=true"]))).toBe(0);
    const answer = JSON.parse(said.join(""));
    expect(answer).toMatchObject({ ok: true, data: { "house-down": true } });
    expect(answer.data.await.command).toContain("json=true");
    vi.unstubAllEnvs();
  });
});

describe("a stood-down house reads the shared address table", () => {
  it("RED: every address reaches its record's file, whatever part names the place and however many terms the root holds", () => {
    for (const title of new Set(ADDRESSES.map((a) => a.title))) plant(`faces/kahu/wikis/daemon/${title.slice("lar:///".length)}.tid`);
    for (const { word, title } of ADDRESSES) {
      const path = join(house, "faces/kahu/wikis/daemon", `${title.slice("lar:///".length)}.tid`);
      const answer = houseDownGet(["get", `title=${word}`], house);
      expect(answer?.kind === "path" ? [answer.path] : answer?.kind === "paths" ? answer.holdings.map((h) => h.path) : answer, word).toEqual([path]);
    }
  });
  it("CONTROL: a folder inside a wiki never reads as a holding, and a longer name never answers for a shorter one", () => {
    plant("faces/kahu/wikis/daemon/config/notes/x.tid");
    plant("faces/kahu/wikis/daemon/notes/x.y.tid");
    expect(projectionFileFor(house, "lar:///notes/x", null)).toEqual([]);
  });
});
