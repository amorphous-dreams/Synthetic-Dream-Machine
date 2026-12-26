/**
 * recipe-parity — the same meme, placed and read through a RECIPE on both doors, answers the same
 * canonical bytes and the same `canonicalHash`.
 *
 *   server:  PUT /recipes/default/memes/… · GET /recipes/default/memes/…   (a live fork `--listen`)
 *   island:  lares put title=lar://lararium/… · lares get title=lar://lararium/… mu=!0 (a staged vessel)
 *
 * On the server the wiki IS the stack; on the island the recipe is a stack of bags and the verb
 * pair writes its designated bag and reads it back (routes/get-meme.ts states the law). The bytes a
 * reader gets MUST NOT depend on which door it came through: the canonical carrier is one text, and
 * its hash is the merge base every writer hands back.
 *
 * Both doors are real. The witness skips LOUDLY when either cannot open.
 */

import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { describe, test, expect, beforeAll, afterAll } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { targetInstance, awaitRendezvous, stageDir, type LarInstance } from "../harness/instance.js";
import { bootForkServer, forkMissing, layWikiFolder, REPO_ROOT, type ForkServer } from "./parity-fork-server.js";

const CLI_BIN   = join(REPO_ROOT, "packages/lares-cli/dist/src/bin/lares.js");
const NODE_MAIN = join(REPO_ROOT, "packages/lararium-node/dist/src/main.js");

const PATH = "t/parity/recipe";
const URI  = `lar:///${PATH}`;
const SERVER_PATH = `/recipes/default/memes/lar/${PATH}`;

// The meme names its own dates: a date the writer names stands at both doors, where the house would date an unnamed one itself.
const DATE = "20260101000000000";
const meme = (slots: readonly string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\ncreated = "${DATE}"\nmodified = "${DATE}"\nuri-path = "${PATH}"\n\`\`\`\n\n` +
  slots.map((s) => `<<~ ahu slot=\`#/${s}\`>>\n\n! ${s}\n\n<<~/ahu>>\n`).join("\n") +
  `\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;

function missing(): string[] {
  const out: string[] = [...forkMissing()];
  if (!existsSync(CLI_BIN))   out.push(`built CLI at ${CLI_BIN} (pnpm --filter @lares/cli build)`);
  if (!existsSync(NODE_MAIN)) out.push(`built node vessel at ${NODE_MAIN} (pnpm --filter @lararium/node build)`);
  if (process.env["LAR_TARGET"] === "live") out.push("a STAGED target — this witness writes, and never writes to a live hearth");
  return out;
}

const gaps = missing();
if (gaps.length > 0) console.error(`recipe-parity: SKIPPED — missing ${gaps.join("; ")}`);

const said = (r: { stdout: string; stderr: string }): string => `${r.stdout}\n${r.stderr}`;

let lar: LarInstance;
let fork: ForkServer;
let scratch = "";

describe.skipIf(gaps.length > 0)("★ RECIPE PARITY — one meme, two doors, one canonical text ★", () => {
  beforeAll(async () => {
    const forkRoot = mkdtempSync(join(stageDir(), "recipe-parity-fork-"));
    fork = await bootForkServer(forkRoot, layWikiFolder(forkRoot));
    lar = await targetInstance();
    scratch = join(lar.root, "witness");
    mkdirSync(scratch, { recursive: true });
    writeFileSync(join(scratch, "ab.mem"), meme(["a", "b"]));
    const bound = await awaitRendezvous(lar);
    if (!bound) throw new Error(`the staged daemon reached live but bound no rendezvous:\n${lar.bootLog().slice(-800)}`);
  });
  afterAll(async () => {
    if (fork) { await fork.stop(); fork.remove(); }
    if (lar) await lar.stop();
  });

  let serverText = "";
  let serverHash = "";
  let islandText = "";
  let islandHash = "";

  test("the server: PUT then GET on recipes/default hands back the canonical carrier under its hash", async () => {
    const put = await fork.http("PUT", SERVER_PATH, { body: meme(["a", "b"]) });
    expect(put.status, put.body).toBe(200);
    const get = await fork.http("GET", SERVER_PATH);
    expect(get.status).toBe(200);
    serverText = get.body;
    serverHash = (get.headers.get("etag") ?? "").replace(/^"|"$/g, "");
    expect(serverHash).toMatch(/^sha256:/);
  });

  test("the island: put then get by address meme=true mu=!0 hands back the canonical carrier under its hash", async () => {
    const put = await lar.cli(["put", `title=${wikiTitle("lararium", URI)}`, `file=${join(scratch, "ab.mem")}`, "json=true"]);
    expect(put.json?.["ok"], said(put)).toBe(true);
    const get = await lar.cli(["get", `title=${wikiTitle("lararium", URI)}`, "meme=true", "mu=!0", "json=true"]);
    expect(get.json?.["ok"], said(get)).toBe(true);
    const d = (get.json?.["data"] as Record<string, unknown>)["meme"] as Record<string, unknown>;
    islandText = String(d["text"]);
    islandHash = String(d["canonicalHash"]);
    expect(islandHash).toMatch(/^sha256:/);
  });

  test("a put that speaks recipe= lands nothing and prints the whole call back; run as printed, it lands the words it carried", async () => {
    // Commands come from the herm, whose founded floor trails the checkout; this seats the checkout's own card there.
    const card = await lar.cli(["put", "title=herm:lar:///engine.record.puts", `file=${join(REPO_ROOT, "bags/lararium/engine.record.puts.mem")}`, "json=true"]);
    expect(card.json?.["ok"], said(card)).toBe(true);
    const words = `it's "kept"\n\`\`\`\n$HOME\n\`\`\`\n${"a long line of words\n".repeat(1500)}`;
    const file = join(scratch, "kept.txt");
    writeFileSync(file, words);
    const refused = await lar.cli(["put", "title=Kept page", "recipe=lararium", `file=${file}`]);
    expect(refused.code, said(refused)).not.toBe(0);
    expect(refused.stderr).toContain("recipe-unspoken");
    const gone = await lar.cli(["get", "title=lar://lararium/#Kept%20page", "json=true"]);
    expect(gone.json?.["ok"], said(gone)).not.toBe(true);
    // The printed cure, read by a real shell from its own words to the end of the call.
    const at = refused.stderr.lastIndexOf("lares put title=");
    expect(at, refused.stderr.slice(0, 400)).toBeGreaterThan(-1);
    const argv = execFileSync("sh", ["-s"], { input: `lares() { printf '%s\\0' "$@"; }\n${refused.stderr.slice(at)}`, encoding: "utf8" }).split("\0").slice(0, -1);
    expect(argv).toEqual(["put", "title=lararium:lar:///#Kept%20page", `text=${words}`]);
    const landed = await lar.cli([...argv, "json=true"]);
    expect(landed.json?.["ok"], said(landed)).toBe(true);

    // A file past one shell word's reach: the refusal names the file and changes the title alone, and its line lands every byte.
    const long = join(scratch, "long page.txt");
    writeFileSync(long, "a long line of words\n".repeat(9000));
    const kept = await lar.cli(["put", "title=Long page", "recipe=lararium", `file=${long}`]);
    expect(kept.stderr).toContain("change only title=");
    expect(kept.stderr.length).toBeLessThan(2000);
    const again = execFileSync("sh", ["-s"], { input: `lares() { printf '%s\\0' "$@"; }\n${kept.stderr.slice(kept.stderr.lastIndexOf("lares put title="))}`, encoding: "utf8" }).split("\0").slice(0, -1);
    expect(again).toEqual(["put", "title=lararium:lar:///#Long%20page", `file=${long}`]);
    const whole = await lar.cli([...again, "json=true"]);
    expect(whole.json?.["ok"], said(whole)).toBe(true);
  });

  test("★ the two doors answer IDENTICAL bytes and the SAME canonicalHash ★", () => {
    expect(islandText).toBe(serverText);
    expect(islandHash).toBe(serverHash);
  });
});
