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
import { writeFaceLabels } from "../src/face-labels.js";
import { parseArgs } from "../src/parse-args.js";

let house = "";
const TITLE = "lar:///ha.ka.ba/kahua/memory/state/held-thoughts";
const plant = (rel: string): string => { const file = join(house, rel); mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "title: x\n\nbody\n"); return file; };

beforeEach(() => { house = mkdtempSync(join(tmpdir(), "house-down-")); });
afterEach(() => { vi.restoreAllMocks(); rmSync(house, { recursive: true, force: true }); });

describe("a stood-down house answers a title with its projection's bare path", () => {
  it("finds a face wiki's tiddler", () => {
    const file = plant("projections/faces/f1/wikis/daemon/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
    expect(houseDownGet(["get", `title=${TITLE}`], house)).toEqual({ kind: "path", title: TITLE, path: file });
  });
  it("finds a realm wiki's meme, never its .meta sidecar", () => {
    plant("projections/realms/r/wikis/w/ha.ka.ba/kahua/memory/state/held-thoughts.meta");
    const file = plant("projections/realms/r/wikis/w/ha.ka.ba/kahua/memory/state/held-thoughts.mem");
    expect(projectionFileFor(house, TITLE, null).map((h) => h.path)).toEqual([file]);
  });
  it("finds a record under the canon source", () => {
    const canon = join(house, "checkout", "bags");
    const file = join(canon, "lares", "ha.ka.ba", "lares", "api", "x.mem");
    mkdirSync(join(file, ".."), { recursive: true }); writeFileSync(file, "x");
    expect(projectionFileFor(house, "lar:///ha.ka.ba/lares/api/x", canon).map((h) => h.path)).toEqual([file]);
  });
  it("answers the whole-range aperture with the path as well", () => {
    const file = plant("projections/bags/b/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
    expect(houseDownGet(["get", `title=${TITLE}`, "aperture=arc"], house)).toMatchObject({ kind: "path", path: file });
  });
});

describe("more than one holding never prints one guessed path", () => {
  const REL = "ha.ka.ba/kahua/memory/state/held-thoughts.tid";
  it("lists every path, each labeled by its holding, where no face decides", () => {
    const a = plant(`projections/faces/alpha/wikis/daemon/${REL}`);
    const b = plant(`projections/faces/beta/wikis/daemon/${REL}`);
    const answer = houseDownGet(["get", `title=${TITLE}`], house);
    expect(answer).toEqual({ kind: "paths", title: TITLE, holdings: [
      { holding: "projections/faces/alpha/wikis/daemon", path: a }, { holding: "projections/faces/beta/wikis/daemon", path: b }] });
    const said: string[] = [];
    answerHouseDown(["get", `title=${TITLE}`], house, null, (t) => said.push(t));
    expect(said[0]).toBe(`projections/faces/alpha/wikis/daemon: ${a}\nprojections/faces/beta/wikis/daemon: ${b}\n`);
  });
  it("prints the named face's own holding first: face=<pet name>, or face=N by the face labels", () => {
    plant(`projections/faces/alpha/wikis/daemon/${REL}`);
    const b = plant(`projections/faces/beta/wikis/daemon/${REL}`);
    expect(houseDownGet(["get", `title=${TITLE}`, "face=beta"], house)).toEqual({ kind: "path", title: TITLE, path: b });
    writeFaceLabels([{ relation: "11111111-1111-4111-8111-111111111111", petname: "beta", handleIndex: 2 }], join(house, "projections"));
    expect(houseDownGet(["get", `title=${TITLE}`, "face=2"], house)).toEqual({ kind: "path", title: TITLE, path: b });
  });
  it("lists the canon source's copy beside a face's, never choosing between them", () => {
    plant(`projections/faces/alpha/wikis/daemon/${REL}`);
    const canon = join(house, "co", "bags");
    mkdirSync(join(canon, "lares", "ha.ka.ba/kahua/memory/state"), { recursive: true });
    writeFileSync(join(canon, "lares", REL.replace(".tid", ".mem")), "x");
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
    const file = plant("projections/faces/f1/wikis/daemon/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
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

describe("a read the engine alone answers awaits, naming the command", () => {
  it("a filter", () => {
    const answer = houseDownGet(["get", "filter=[tag[x]]"], house);
    expect(answer).toMatchObject({ kind: "await", command: "lares get filter=[tag[x]]" });
  });
  it("a measure card and a slot", () => {
    plant("projections/bags/b/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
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
  it("is the bare path on one line, the envelope under json=true", () => {
    const file = plant("projections/bags/b/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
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
    const file = plant("projections/faces/f1/wikis/daemon/ha.ka.ba/kahua/memory/state/held-thoughts.tid");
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
});
