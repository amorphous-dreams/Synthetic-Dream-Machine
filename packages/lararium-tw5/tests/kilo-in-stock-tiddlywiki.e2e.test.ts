/**
 * KILO INSIDE A STOCK TIDDLYWIKI — the house plugins drop into a published `tiddlywiki --listen`, and the watcher works there.
 *
 * Stock TiddlyWiki keeps every door: its own routes take the saves, its own plugins write the files. The house adds no route and
 * no syncer. What it brings rides the wiki's own change event: a saved section moves, kilo's `grade` pass hears it, and the
 * grading hand raises or clears the one alert (lar:///ha.ka.ba/lares/docs/pono/spirit-circle/kilo).
 *
 * `LARES_TW5_JS` points the suite at another `tiddlywiki.js`; unset, it meets the published engine this package installs.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { KILO_POINTER } from "../src/kilo-place.js";
import { memeAlertTitle } from "../src/place-meme.js";

const PKG = fileURLToPath(new URL("..", import.meta.url));
const TW5_JS = process.env["LARES_TW5_JS"] ?? createRequire(import.meta.url).resolve("tiddlywiki-pristine/tiddlywiki.js");
const SKINS = ["lares-memetic-wikitext.tid", "lares-lararium.tid"];
const present = existsSync(TW5_JS) && SKINS.every((skin) => existsSync(path.join(PKG, "dist-plugin", skin)));
if (!present) console.error(`kilo-in-stock-tiddlywiki.e2e: SKIPPED — engine or plugins missing (${TW5_JS})`);

const ROOT = "lar:///t/x";
const SECTION = `${ROOT}#/a`;

const freePort = (): Promise<number> => new Promise((resolve, reject) => {
  const s = createServer();
  s.listen(0, "127.0.0.1", () => {
    const at = s.address();
    s.close(() => (typeof at === "object" && at ? resolve(at.port) : reject(new Error("no port"))));
  });
});

describe.skipIf(!present)("kilo stands inside a stock TiddlyWiki server", () => {
  let child: ChildProcess;
  let base = "";
  let home = "";
  const log: string[] = [];

  /** Ask until `want` holds; the test's own ceiling ends a wait that never lands. */
  const until = async <T>(ask: () => Promise<T>, want: (got: T) => boolean): Promise<T> => {
    for (;;) {
      if (child.exitCode !== null) throw new Error(`the server left:\n${log.join("")}`);
      const got = await ask();
      if (want(got)) return got;
      await new Promise((res) => setTimeout(res, 50));
    }
  };
  const at = (title: string): string => `${base}/recipes/default/tiddlers/${encodeURIComponent(title)}`;
  const save = async (title: string, text: string, type = CARRIER_TYPE): Promise<number> =>
    (await fetch(at(title), { method: "PUT", headers: { "x-requested-with": "TiddlyWiki" }, body: JSON.stringify({ title, type, text }) })).status;
  const read = async (title: string): Promise<{ text?: string; fields?: Record<string, string> } | null> => {
    const r = await fetch(at(title));
    return r.status === 404 ? null : (await r.json()) as { text?: string; fields?: Record<string, string> };
  };

  beforeAll(async () => {
    const tmp = process.env["LARES_E2E_TMP"] ?? tmpdir();
    mkdirSync(tmp, { recursive: true });
    home = mkdtempSync(path.join(tmp, "kilo-in-stock-"));
    mkdirSync(path.join(home, "tiddlers"));
    writeFileSync(path.join(home, "tiddlywiki.info"), JSON.stringify({ plugins: ["tiddlywiki/tiddlyweb", "tiddlywiki/filesystem"], themes: ["tiddlywiki/vanilla", "tiddlywiki/snowwhite"] }));
    for (const skin of SKINS) copyFileSync(path.join(PKG, "dist-plugin", skin), path.join(home, "tiddlers", skin));
    writeFileSync(path.join(home, "tiddlers/pointer.tid"), `title: ${KILO_POINTER}\nkumu: kilo\npasses: grade sections\n\n`);
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, [TW5_JS, home, "--listen", `port=${port}`, "host=127.0.0.1"], { stdio: ["ignore", "pipe", "pipe"] });
    for (const out of [child.stdout, child.stderr]) out?.on("data", (d: Buffer) => log.push(String(d)));
    const status = await until(async () => fetch(`${base}/status`).then((r) => r.json() as Promise<{ tiddlywiki_version?: string }>, () => null), (got) => got !== null);
    // The cloud run greps this line, to know which engine the contact met.
    process.stderr.write(`kilo-in-stock-tiddlywiki.e2e: contact with TiddlyWiki ${status!.tiddlywiki_version ?? "?"} at ${TW5_JS}\n`);
  });

  afterAll(async () => {
    if (child && child.exitCode === null) {
      const gone = new Promise<void>((res) => child.once("exit", () => res()));
      child.kill("SIGTERM");
      await gone;
    }
    if (home) rmSync(home, { recursive: true, force: true });
  });

  test("a broken section saved through TiddlyWiki's own door raises the alert, the words stay as typed, and the cure clears it", async () => {
    expect(await save(ROOT, `<<~ kahea ahu slot=\`${SECTION}\`>>`)).toBe(204);
    expect(await save(SECTION, "! a")).toBe(204);
    const torn = "! a\n\n<<~ ahu slot=`#/a/z`>>\n\nno closer\n";
    expect(await save(SECTION, torn)).toBe(204);
    const alert = await until(() => read(memeAlertTitle(ROOT)), (got) => got !== null);
    expect(alert!.fields?.["child"]).toBe(SECTION);
    expect(alert!.fields?.["codes"]).toContain("ahu-unbalanced-open");
    expect((await read(SECTION))!.text, "kilo speaks and changes no words").toBe(torn);
    expect(await save(SECTION, "! a mended")).toBe(204);
    await until(() => read(memeAlertTitle(ROOT)), (got) => got === null);
  });

  const PAGE = "lar:///t/whole", ahu = (slot: string, words: string): string => `<<~ ahu slot=\`${slot}\`>>\n\n${words}\n\n<<~/ahu>>`;
  const words = async (title: string): Promise<string> => String((await read(title))?.text ?? "");

  test.each([
    ["typed text", (body: string) => body],
    ["a whole file's text", (body: string) => `<<^ code=\`&#x0001;\` from=\`?\` to=\`${PAGE}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "t/whole"\n\`\`\`\n\n${body}\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`],
  ])("a whole page saved as one tiddler, %s, lands as a page and one tiddler a section, and a second save moves only what it says", async (_kind, shape) => {
    expect(await save(PAGE, shape(`! Soup\n\n${ahu("#/salt", "Two salts.")}\n\n${ahu("#/pot", `A pot.\n\n${ahu("#/pot/lid", "Its lid.")}`)}`))).toBe(204);
    await until(() => words(PAGE), (text) => text.includes("kahea ahu") && !text.includes("Two salts."));
    expect([await words(`${PAGE}#/salt`), await words(`${PAGE}#/pot/lid`)]).toEqual([expect.stringContaining("Two salts."), expect.stringContaining("Its lid.")]);
    expect(await save(PAGE, shape(`! Soup\n\n${ahu("#/salt", "One salt.")}`))).toBe(204);
    await until(() => words(`${PAGE}#/salt`), (text) => text.includes("One salt."));
    expect(await words(`${PAGE}#/pot/lid`), "a section the new text omits stays").toContain("Its lid.");
  });

  test("CONTROL: a plain tiddler saves as TiddlyWiki saves it, and nothing speaks", async () => {
    expect(await save("Room 4", "plain words", "text/vnd.tiddlywiki")).toBe(204);
    expect((await read("Room 4"))!.text).toBe("plain words");
  });

  test("the house plugins load clean: no module error, no leaked global", () => {
    expect(log.join("")).not.toMatch(/Error executing|Global assignment|is not defined|Cannot find module/);
  });
});
