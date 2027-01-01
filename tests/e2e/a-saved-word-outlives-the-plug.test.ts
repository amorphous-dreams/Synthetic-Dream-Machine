/**
 * e2e/a-saved-word-outlives-the-plug — the house answers "saved", and dies that instant. Every word it answered for reads back.
 *
 * Each round writes a new page and changes an old one, in the daemon wiki and in a wiki of the face's own, sends one more write that
 * nobody waits for, and kills the process the moment the last answer lands. The unanswered write may stand whole or not at all.
 * The words read back twice: off the store itself while the house lies dead, since a waking house also reads its page files and
 * could cover a hole from them; then through the house once it wakes.
 *
 * BOUND: the process dies and the machine lives on, so this reads what the house handed to the system. A machine that loses power can
 * lose more, and only a real one shows it.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { documentIdAt } from "../../packages/lararium-mesh/src/automerge-repo.js";
import { restedAddresses } from "../../tools/opened-store.mjs";
import { awaitRendezvous, openStaged, readStagedAtRest, stagedTarget, stageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { withLarRoot } from "../harness/with-lar-root.js";

const CLI_BIN = join(import.meta.dirname, "../../packages/lares-cli/dist/src/bin/lares.js");
const SLUG = `lamp-${process.pid}`, ROUNDS = 3;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`.trim();

let lar: LarInstance, root = "", port = 0, priorHome: string | undefined;

/** One ask over the vessel's own socket from this process, so nothing stands between its answer and the next line here. */
const ask = async (...argv: string[]): Promise<{ ok: boolean; said: string }> => withLarRoot(lar.root, async () => {
  const [{ parseArgs }, { callPlan }, { tryDoor }] = await Promise.all([
    import("../../packages/lares-cli/dist/src/parse-args.js"),
    import("../../packages/lares-cli/dist/src/commands/call.js"),
    import("../../packages/lares-cli/dist/src/commands/door-call.js"),
  ]);
  const given = parseArgs(argv), answer = await tryDoor(given, (await callPlan(given)).plan);
  return { ok: answer.ok === true, said: JSON.stringify(answer) };
});

/** Everything the resting store holds, read with the face's hive lit and the house down. */
const restingWords = async (): Promise<string> => {
  const addresses = restedAddresses(join(root, "hearth", "vessel")) as string[];
  expect(addresses.length, "the store rests documents").toBeGreaterThan(0);
  return readStagedAtRest(lar, async (repo) => {
    const docs: string[] = [];
    for (const address of addresses) docs.push(JSON.stringify((await repo.find(`automerge:${documentIdAt(address)}` as never)).doc() ?? {}));
    return docs.join("\n");
  }, 0);
};

describe.skipIf(!stagedTarget || !existsSync(CLI_BIN))("a saved word outlives the plug", () => {
  beforeAll(async () => {
    root = mkdtempSync(join(stageDir(), "lares-plug-"));
    priorHome = process.env["HOME"];
    process.env["HOME"] = join(root, "home");
    mkdirSync(process.env["HOME"], { recursive: true });
    lar = await openStaged({ root, tag: "plug" });
    port = lar.port;
    expect(await awaitRendezvous(lar)).toBe(true);
    const init = await lar.cli(["put", `title=${SLUG}:lar:///`, "create=true", "json=false"]);
    expect(init.code, said(init)).toBe(0);
  });
  afterAll(async () => {
    await lar?.stop();
    if (priorHome === undefined) delete process.env["HOME"]; else process.env["HOME"] = priorHome;
  });

  test("every answered save reads back after the process dies at the answer, three times over", async () => {
    const pages = { own: (n: string) => `lar:///ha.ka.ba/memory/plug/${n}`, wiki: (n: string) => wikiTitle(SLUG, `lar:///plug.pulled.reads/${n}`) };
    const answered = new Map<string, string>();
    const save = async (title: string, text: string): Promise<void> => {
      const r = await ask("put", `title=${title}`, `text=${text}`, "json=true", ...(answered.has(title) ? [] : ["create=true"]));
      expect(r.ok, r.said.slice(0, 600)).toBe(true);
      answered.set(title, text);
    };
    for (let round = 1; round <= ROUNDS; round++) {
      for (const at of Object.values(pages)) { await save(at(`new-${round}`), `first words of round ${round}`); await save(at("kept"), `round ${round} changed this line`); }
      const loose = `${"a long line nobody waits for ".repeat(400)}end`;
      const unheard = ask("put", `title=${pages.own(`loose-${round}`)}`, `text=${loose}`, "create=true", "json=true").catch(() => null);
      await save(pages.wiki("last"), `the last word of round ${round}`);
      await lar.cutDaemon();
      await unheard;
      const resting = await restingWords();
      expect([...answered].filter(([, text]) => !resting.includes(text)).map(([title]) => title), `round ${round}: off the store alone`).toEqual([]);
      expect(resting, "CONTROL: a word nobody wrote reads nowhere").not.toContain(`round ${round + 1} changed this line`);

      lar = await openStaged({ tag: `plug-${round}`, root, port, found: async () => {} });
      expect(await awaitRendezvous(lar), lar.bootLog().slice(-2000)).toBe(true);
      const lost: string[] = [];
      for (const [title, text] of answered) { const r = await ask("get", `title=${title}`, "aperture=arc", "json=true"); if (!r.said.includes(text)) lost.push(`${title}: ${r.said.slice(0, 300)}`); }
      expect(lost, `round ${round}`).toEqual([]);
      const late = await ask("get", `title=${pages.own(`loose-${round}`)}`, "aperture=arc", "json=true");
      const whole = late.said.includes(loose);
      console.log(`[plug] round ${round}: ${answered.size} answered saves read back; the unanswered one ${whole ? "stands whole" : "stands nowhere"}`);
      if (!whole) expect(late.said).not.toContain("a long line nobody waits for");
    }
  });
});
