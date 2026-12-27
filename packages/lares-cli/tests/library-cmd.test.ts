/**
 * `lares library` reads and writes the library REALM: acquire → verify → path by pet-name and by cid → list, on a
 * scratch LAR_ROOT.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { dispatch } from "../src/bin/lares.js";
import * as houseDoor from "../src/house-door.js";
import { landLibraryPage } from "../src/commands/library.js";

async function run(argv: string[]): Promise<{ code: number; out: string; err: string }> {
  const out: string[] = []; const err: string[] = [];
  const lo = vi.spyOn(console, "log").mockImplementation((...a) => { out.push(a.map(String).join(" ")); });
  const le = vi.spyOn(console, "error").mockImplementation((...a) => { err.push(a.map(String).join(" ")); });
  const so = vi.spyOn(process.stdout, "write").mockImplementation(((chunk: unknown) => { out.push(String(chunk)); return true; }) as typeof process.stdout.write);
  try { const code = await dispatch(argv); return { code, out: out.join("\n"), err: err.join("\n") }; }
  finally { lo.mockRestore(); le.mockRestore(); so.mockRestore(); }
}

/** The scratch library realm stands as its own git history, as every house's does: git serves each body. */
function realmHistory(house: string): void {
  const dir = join(house, "realms", "library");
  mkdirSync(dir, { recursive: true });
  const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_"))), GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };
  for (const args of [["init", "-q", "-b", "main"], ["config", "--local", "user.name", "library"], ["config", "--local", "user.email", "library@realm.invalid"]]) {
    execFileSync("git", ["-C", dir, ...args], { env });
  }
}

let root: string;
const savedRoot = process.env["LAR_ROOT"];
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "lares-library-cmd-")); process.env["LAR_ROOT"] = root; realmHistory(root);
  const bag = new Map<string, Record<string, string>>(), working = new Map<string, Record<string, string>>();
  vi.spyOn(houseDoor, "houseAsk").mockResolvedValue(async (verb, args) => {
    let output: Record<string, unknown> = {};
    const title = String(args["title"] ?? "");
    if (verb === "tiddler-get" && args["bag"] !== undefined) {
      const value = (String(args["bag"]).endsWith("/working") ? working : bag).get(title);
      output = { tiddler: value === undefined ? null : { fields: value } };
    } else if (verb === "tiddler-put") { working.set(title, { ...(args["fields"] as Record<string, string>), text: String(args["text"]) }); output = { decision: "put" }; }
    else if (verb === "wiki-act") {
      const t = String((args["args"] as Record<string, unknown>)["title"]);
      const value = working.get(t);
      if (value !== undefined) {
        bag.set(t, value); working.delete(t);
        const projected = join(root, "realms", "library", "bags", "library", `${t.slice("lar:///".length)}.mem`);
        mkdirSync(join(projected, ".."), { recursive: true });
        writeFileSync(projected, value["text"] ?? "");
      }
    }
    return { status: "done", requestId: "scratch", results: { summary: { ok: true, output } } };
  });
});
afterEach(() => {
  if (savedRoot === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = savedRoot;
  rmSync(root, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("lares library reads the realm", () => {
  test("★ the door names a sleeping house, a refusal and an unread fault apart, and the source stays ★", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    const refuses = (reason: string) => async () => ({ status: "error", errorMessage: `${reason}: words`, refusal: { reason } }) as never;
    const throws = (name: string) => async () => { throw Object.assign(new Error("words"), { name }); };
    for (const [ask, code] of [
      [refuses("vessel-waking"), "library-house-down"], [throws("DaemonUnreachable"), "library-house-down"],
      [refuses("vessel-locked"), "vessel-locked"], [refuses("cap-denied"), "cap-denied"], [throws("Odd"), "library-house-unread"],
    ] as const) {
      vi.mocked(houseDoor.houseAsk).mockResolvedValue(ask);
      const out = await run(["library", "acquire", source, "to=x/c", "json=true"]);
      expect(out.code).not.toBe(0);
      expect(JSON.parse(out.out).error.code).toBe(code);
      expect(existsSync(source)).toBe(true);
    }
  });

  test("a dark library refuses before the source or shelf moves", async () => {
    vi.mocked(houseDoor.houseAsk).mockResolvedValue(null);
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    const out = await run(["library", "acquire", source, "to=x/c", "json=true"]);
    expect(out.code).not.toBe(0);
    expect(JSON.parse(out.out).error.code).toBe("library-house-down");
    expect(readFileSync(source, "utf8")).toBe("body");
    expect(existsSync(join(root, "realms", "library", "shelves"))).toBe(false);
  });

  test("★ acquire → verify → path by name and by cid → list ★", async () => {
    mkdirSync(join(root, "in"));
    const file = join(root, "in", "kumulipo-beckwith.mem");
    writeFileSync(file, "the chant", "utf8");
    const cid = createHash("sha256").update("the chant").digest("hex");
    const body = join(root, "realms", "library", "shelves", "chants", "kumulipo", "kumulipo-beckwith.mem");

    const acq = await run(["library", "acquire", file, "to=chants/kumulipo", "origin=Beckwith"]);
    expect(acq.code, acq.err).toBe(0);
    expect(acq.out).toContain("library:chants/kumulipo/kumulipo-beckwith.mem");
    expect(existsSync(body)).toBe(true);
    expect(existsSync(file)).toBe(false);

    expect((await run(["library", "verify"])).code).toBe(0);
    expect((await run(["library", "path", "chants/kumulipo/kumulipo-beckwith.mem"])).out).toBe(body);
    expect((await run(["library", "path", `library:chants/kumulipo/${cid}`])).out).toBe(body);
    expect((await run(["library", "path", "chants/kumulipo"])).out).toBe(join(root, "realms", "library", "shelves", "chants", "kumulipo"));
    expect((await run(["library", "list"])).out).toContain("library:chants/kumulipo");
  });

  test("an acquire keeps its source when the page put refuses", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    vi.mocked(houseDoor.houseAsk).mockResolvedValue(async (verb) => verb === "tiddler-put"
      ? { status: "error", requestId: "scratch", errorMessage: "door-refused: no page landed" }
      : { status: "done", requestId: "scratch", results: { summary: { ok: true, output: { tiddler: null } } } });
    const answer = await run(["library", "acquire", source, "to=x/c", "json=true"]);
    expect(answer.code).not.toBe(0);
    expect(readFileSync(source, "utf8")).toBe("body");
    expect(existsSync(join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "x", "c.mem"))).toBe(false);
  });

  test("an acquire waits for the projected page before removing its source", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    let bag: Record<string, string> | null = null, working: Record<string, string> | null = null, sourceAtProjection = false, commitsAtProjection = "";
    let projectionDone = (): void => {};
    const projected = new Promise<void>((resolve) => { projectionDone = resolve; });
    vi.mocked(houseDoor.houseAsk).mockResolvedValue(async (verb, args) => {
      let output: Record<string, unknown> = {};
      if (verb === "tiddler-get" && args["bag"] !== undefined) {
        const fields = String(args["bag"]).endsWith("/working") ? working : bag;
        output = { tiddler: fields === null ? null : { fields } };
      } else if (verb === "tiddler-get" && args["meme"] === true) { output = { meme: { canonicalHash: "sha256:fixture" } }; }
      else if (verb === "tiddler-put") { working = { ...(args["fields"] as Record<string, string>), text: String(args["text"]) }; output = { decision: "put" }; }
      else if (verb === "wiki-act" && args["verb"] === "shore") {
        await projected;
        output = { ok: true, mirrored: true, settledCount: 1 };
      } else if (verb === "wiki-act" && working !== null) {
        bag = working; working = null;
        const text = bag["text"] ?? "";
        setTimeout(() => {
          sourceAtProjection = existsSync(source);
          commitsAtProjection = execFileSync("git", ["-C", join(root, "realms", "library"), "rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim();
          const page = join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "x", "c.mem");
          mkdirSync(join(page, ".."), { recursive: true });
          writeFileSync(page, text);
          projectionDone();
        }, 75);
      }
      return { status: "done", requestId: "scratch", results: { summary: { ok: true, output } } };
    });
    const answer = await run(["library", "acquire", source, "to=x/c", "json=true"]);
    expect(answer.code, answer.err).toBe(0);
    expect(sourceAtProjection).toBe(true);
    expect(commitsAtProjection).toBe("1");
    expect(execFileSync("git", ["-C", join(root, "realms", "library"), "rev-list", "--count", "HEAD"], { encoding: "utf8" }).trim()).toBe("2");
    expect(existsSync(source)).toBe(false);
  });

  test("a repeated acquire holds the page and keeps the same body commit", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    const args = ["library", "acquire", source, "to=x/c", "keep=true", "json=true"];
    const first = await run(args);
    const realm = join(root, "realms", "library");
    const firstHead = execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim();
    const second = await run(args);
    expect(first.code, first.err).toBe(0);
    expect(second.code, second.err).toBe(0);
    expect(execFileSync("git", ["-C", realm, "rev-parse", "HEAD"], { encoding: "utf8" }).trim()).toBe(firstHead);
    const a = JSON.parse(first.out).data, b = JSON.parse(second.out).data;
    expect(a.page).toBe("moved");
    expect(b.page).toBe("held");
    expect(b.meta.rests.commit).toBe(a.meta.rests.commit);
    expect(readFileSync(source, "utf8")).toBe("body");
  });

  test("a named index sends its page through the door and holds on a second run", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    expect((await run(["library", "acquire", source, "to=x/c"])).code).toBe(0);
    const page = join(root, "realms", "library", "bags", "library", "ha.ka.ba", "lares", "library", "x", "c.mem");
    const before = readFileSync(page, "utf8");
    const manifest = join(root, "manifest.json");
    writeFileSync(manifest, JSON.stringify([{ name: "b.txt", licence: "CC0" }]));
    const first = await run(["library", "index", "x/c", `manifest=${manifest}`, "json=true"]);
    expect(first.code, first.err).toBe(0);
    expect(JSON.parse(first.out).data.page).toBe("moved");
    expect(readFileSync(page, "utf8")).not.toBe(before);
    const second = await run(["library", "index", "x/c", `manifest=${manifest}`, "json=true"]);
    expect(second.code, second.err).toBe(0);
    expect(JSON.parse(second.out).data.page).toBe("held");
  });

  test("a page conflict leaves the catalogue and hand's bag words untouched", async () => {
    mkdirSync(join(root, "in"));
    const source = join(root, "in", "b.txt");
    writeFileSync(source, "body");
    expect((await run(["library", "acquire", source, "to=x/c"])).code).toBe(0);
    const catalogue = join(root, "realms", "library", "catalogues", "x", "c.json");
    const before = readFileSync(catalogue, "utf8");
    const manifest = join(root, "manifest.json");
    writeFileSync(manifest, JSON.stringify([{ name: "b.txt", licence: "CC0" }]));
    const writes: string[] = [];
    vi.mocked(houseDoor.houseAsk).mockResolvedValue(async (verb, args) => {
      if (verb !== "tiddler-get") writes.push(verb);
      const text = args["bag"] === undefined || String(args["bag"]).endsWith("/working") ? null : "the hand's words";
      return { status: "done", requestId: "scratch", results: { summary: { ok: true, output: { tiddler: text === null ? null : { fields: { text } } } } } };
    });
    const result = await run(["library", "index", "x/c", `manifest=${manifest}`, "json=true"]);
    expect(JSON.parse(result.out).error.code).toBe("library-page-conflict");
    expect(readFileSync(catalogue, "utf8")).toBe(before);
    expect(writes).toEqual([]);
  });

  test("★ a tampered body fails verify and path refuses it ★", async () => {
    mkdirSync(join(root, "in"));
    writeFileSync(join(root, "in", "b.txt"), "good", "utf8");
    await run(["library", "acquire", join(root, "in", "b.txt"), "to=x/c"]);
    writeFileSync(join(root, "realms", "library", "shelves", "x", "c", "b.txt"), "tampered", "utf8");
    expect((await run(["library", "verify", "x/c"])).code).not.toBe(0);
    const path = await run(["library", "path", "x/c/b.txt"]);
    expect(path.code).not.toBe(0);
    expect(path.err).toMatch(/digest/);
  });

  test("★ `index` with no kind tends every shelf the realm holds: each unpinned line pins to the commit carrying its bytes ★", async () => {
    const catalogue = (kind: string): string => join(root, "realms", "library", "catalogues", `${kind}.json`);
    mkdirSync(join(root, "in"));
    for (const [kind, name] of [["k/k1", "one.txt"], ["j/k2", "two.txt"]] as const) {
      writeFileSync(join(root, "in", name), name, "utf8");
      expect((await run(["library", "acquire", join(root, "in", name), `to=${kind}`])).code).toBe(0);
      const plugin = JSON.parse(readFileSync(catalogue(kind), "utf8")) as { commit?: string; tiddlers: Record<string, Record<string, string>> };
      delete plugin.commit;
      for (const entry of Object.values(plugin.tiddlers)) { delete entry["rests"]; entry["name"] = name; }
      writeFileSync(catalogue(kind), JSON.stringify(plugin), "utf8");
    }
    const tend = await run(["library", "index"]);
    expect(tend.code, tend.err).toBe(0);
    expect(tend.out).toContain("library:k/k1: pinned one.txt");
    expect(tend.out).toContain("library:j/k2: pinned two.txt");
    for (const kind of ["k/k1", "j/k2"]) {
      expect(readFileSync(catalogue(kind), "utf8")).toMatch(/"commit": "[0-9a-f]{40}"/);
    }
  });

  test("★ `acquire <folder>` lands a manifest's bodies in one wave; `move` carries one named body, then the shelf, to another custody ★", async () => {
    mkdirSync(join(root, "in", "lorc"), { recursive: true });
    writeFileSync(join(root, "in", "lorc", "anvil.svg"), "<svg/>", "utf8");
    writeFileSync(join(root, "in", "lorc", "bow.svg"), "<svg>b</svg>", "utf8");
    writeFileSync(join(root, "in", "README.md"), "words", "utf8");
    const manifest = join(root, "manifest.json");
    writeFileSync(manifest, JSON.stringify(["anvil", "bow"].map((n) => ({ name: `lorc-${n}.svg`, artist: "lorc", licence: "CC-BY-3.0", origin: `https://example.org/${n}.svg` }))), "utf8");
    const acq = await run(["library", "acquire", join(root, "in"), "to=glyphs/game-icons", `manifest=${manifest}`, "keep=true", "json=true"]);
    expect(acq.code, acq.err).toBe(0);
    expect(JSON.parse(acq.out).data).toMatchObject({ ref: "library:glyphs/game-icons", acquired: 2, held: 0, unnamed: ["README.md"] });
    expect((await run(["library", "show", "glyphs/game-icons"])).out).toContain("licence: CC-BY-3.0");
    // `index <shelf> manifest=` folds a manifest's own words into the entries that already stand.
    const told = await run(["library", "index", "glyphs/game-icons", `manifest=${manifest}`]);
    expect(told.code, told.err).toBe(0);
    expect(readFileSync(join(root, "realms", "library", "catalogues", "glyphs", "game-icons.json"), "utf8")).toContain('"lar:///game-icons.lorc.anvil"');
    const one = await run(["library", "move", "glyphs/game-icons", "to=lorc/bows", "body=lorc-bow.svg"]);
    expect(one.code, one.err).toBe(0);
    const rest = await run(["library", "move", "glyphs/game-icons", "to=art/icons"]);
    expect(rest.code, rest.err).toBe(0);
    const list = (await run(["library", "list"])).out;
    for (const ref of ["library:art/icons", "library:lorc/bows"]) expect(list).toContain(ref);
    expect(list).not.toContain("game-icons");
    expect((await run(["library", "verify"])).code).toBe(0);
  });

  test("move renames one body in place and while changing shelves", async () => {
    mkdirSync(join(root, "in"));
    writeFileSync(join(root, "in", "old.txt"), "body", "utf8");
    expect((await run(["library", "acquire", join(root, "in", "old.txt"), "to=x/c"])).code).toBe(0);
    const rename = await run(["library", "move", "x/c", "body=old.txt", "as=new.txt", "json=true"]);
    expect(rename.code, rename.err).toBe(0);
    expect(JSON.parse(rename.out).data.bodies).toEqual(["new.txt"]);
    const moved = await run(["library", "move", "x/c", "body=new.txt", "as=last.txt", "to=y/d"]);
    expect(moved.code, moved.err).toBe(0);
    expect((await run(["library", "verify"])).code).toBe(0);
  });

  test("a refusal keeps its own code on the json face: a one-folder shelf, a manifest over one file, a manifest that reads as no list", async () => {
    mkdirSync(join(root, "in"));
    writeFileSync(join(root, "in", "a.txt"), "a", "utf8");
    writeFileSync(join(root, "bad.json"), "{}", "utf8");
    const codeOf = async (argv: string[]): Promise<string> => JSON.parse((await run([...argv, "json=true"])).out).error.code as string;
    expect(await codeOf(["library", "acquire", join(root, "in", "a.txt"), "to=e-jing"])).toBe("library-kind-malformed");
    expect(await codeOf(["library", "acquire", join(root, "in", "a.txt"), "to=x/y", `manifest=${join(root, "bad.json")}`])).toBe("usage");
    expect(await codeOf(["library", "acquire", join(root, "in"), "to=x/y", `manifest=${join(root, "bad.json")}`])).toBe("library-manifest-malformed");
    expect(await codeOf(["library", "move", "nope", "to=x/y"])).toBe("library-shelf-absent");
  });

  test("an empty realm lists no shelf", async () => {
    const list = await run(["library", "list"]);
    expect(list.code).toBe(0);
    expect(list.out).toContain("holds no shelf");
  });
});

describe("the library page crosses the door", () => {
  test("a put moves from working to the bag and a second call writes nothing", async () => {
    const calls: string[] = [];
    let bag: Record<string, string> | null = null, working: Record<string, string> | null = null;
    const ask: houseDoor.HouseAsk = async (verb, args) => {
      calls.push(verb);
      let output: Record<string, unknown> = {};
      if (verb === "tiddler-get") {
        const text = String(args["bag"]).endsWith("/working") ? working : bag;
        output = { tiddler: text === null ? null : { fields: text } };
      } else if (verb === "tiddler-put") { expect(args["fields"]).toMatchObject({ kind: "x/c", entries: "1", bytes: "4", type: "text/memetic-wikitext+tiddlywiki" }); working = { ...(args["fields"] as Record<string, string>), text: String(args["text"]) }; output = { decision: "put" }; }
      else if (verb === "wiki-act") {
        expect(args).toMatchObject({ wiki: "library", verb: "MOVE", args: { "from-bag": "lar:///ha.ka.ba/wikis/library/working", "to-bag": "lar:///ha.ka.ba/bags/library" } });
        bag = working; working = null;
      }
      return { status: "done", requestId: "scratch", results: { summary: { ok: true, output } } };
    };
    expect(await landLibraryPage(ask, "x/c", "new words", null, { kind: "x/c", entries: "1", bytes: "4" })).toBe("moved");
    expect(bag).toMatchObject({ text: "new words", kind: "x/c", entries: "1", bytes: "4" });
    calls.length = 0;
    expect(await landLibraryPage(ask, "x/c", "new words", "new words")).toBe("held");
    expect(calls).toEqual(["tiddler-get", "tiddler-get"]);
  });

  test("a retry recognizes the last page written after its catalogue advanced", async () => {
    const old = "the prior page", digest = createHash("sha256").update(old).digest("hex");
    let bag: Record<string, string> = { text: old, "lar-library-page-digest": digest }, working: Record<string, string> | null = null;
    const ask: houseDoor.HouseAsk = async (verb, args) => {
      let output: Record<string, unknown> = {};
      if (verb === "tiddler-get") {
        const fields = String(args["bag"]).endsWith("/working") ? working : bag;
        output = { tiddler: fields === null ? null : { fields } };
      } else if (verb === "tiddler-put") {
        working = { ...(args["fields"] as Record<string, string>), text: String(args["text"]) };
        output = { decision: "put" };
      } else if (verb === "wiki-act" && working !== null) { bag = working; working = null; }
      return { status: "done", requestId: "scratch", results: { summary: { ok: true, output } } };
    };
    expect(await landLibraryPage(ask, "x/c", "new page", "already advanced catalogue")).toBe("moved");
    expect(bag.text).toBe("new page");
  });

  test("a bag with another hand's words refuses before either write", async () => {
    const calls: string[] = [];
    const ask: houseDoor.HouseAsk = async (verb, args) => {
      calls.push(verb);
      const text = String(args["bag"]).endsWith("/working") ? null : "hand words";
      return { status: "done", requestId: "scratch", results: { summary: { ok: true, output: { tiddler: text === null ? null : { fields: { text } } } } } };
    };
    await expect(landLibraryPage(ask, "x/c", "new words", "old words")).rejects.toMatchObject({ code: "library-page-conflict" });
    expect(calls).toEqual(["tiddler-get", "tiddler-get"]);
  });
});
