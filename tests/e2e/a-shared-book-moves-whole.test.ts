/**
 * e2e/a-shared-book-moves-whole — a person shares a book they began at home, and every word of it reaches the other person's Nexus.
 *
 * Kai keeps a ledger on a laptop and a phone, and joins Mara's Nexus. The one copy moves to his home there as he shares it.
 *
 *   · ahead of the move: a phone with no home there gets named at the terminal, and nothing gets shared
 *   · a power cut halfway: the ledger still reads at home, and the next start ends the move
 *   · Mara reads it whole
 *   · a word the phone wrote before it heard of the move still reaches her
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, foundStagedHearth, joinAnotherDevice, openStaged, type CliResult, type LarInstance } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";
import { seedUserBag } from "../harness/promote.js";

/** Each book's address, as its making answers it: another person's house reads the address, never the word its maker typed. */
let FORD = "", LEDGER = "";
const CUT = join(import.meta.dirname, "..", "harness", "cut-move.mjs");
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`, ok = (r: CliResult): boolean => r.json?.["ok"] === true;
const step = (word: string): void => { console.error(`a-shared-book-moves: ${word}`); };
const did = async (lar: LarInstance, args: readonly string[]): Promise<Record<string, unknown>> => {
  const r = await lar.cli([...args, "json=true"]);
  if (!ok(r)) throw new Error(`${args.slice(0, 3).join(" ")} refused: ${said(r).slice(-1200)}\n${tail(lar)}`);
  return (r.json?.["data"] ?? {}) as Record<string, unknown>;
};
const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((l) => /\[realm\]|nexus-join|abroad|lar-gate|fault|hive|refus|seats/.test(l) && !l.includes("still awaits")).slice(-30).join("\n");
const until = async (what: string, act: () => Promise<CliResult>, holds: (r: CliResult) => boolean, logs: () => string): Promise<CliResult> => {
  for (const deadline = performance.now() + 90_000; ;) {
    const r = await act();
    if (holds(r)) return r;
    if (performance.now() > deadline) throw new Error(`${what} never came: ${said(r).slice(-900)}\n${logs()}`);
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
};

describe.skipIf(process.env["LAR_TARGET"] === "live")("a shared book moves whole", () => {
  let mara: LarInstance, laptop: LarInstance, phone: LarInstance, nexus = "", cutAt = "";
  const stood = new Set<LarInstance>(), logs = (): string => `MARA\n${tail(mara)}\nLAPTOP\n${tail(laptop)}\nPHONE\n${tail(phone)}`;
  const serves = async (lar: LarInstance): Promise<LarInstance> => { stood.add(lar); if (!(await awaitRendezvous(lar))) throw new Error(`no rendezvous:\n${lar.bootLog().slice(-900)}`); return lar; };
  const again = async (lar: LarInstance, tag: string, daemonEnv: Record<string, string> = {}): Promise<LarInstance> => { stood.delete(lar); return serves(await openStaged({ tag, root: lar.root, port: lar.port, daemonEnv, found: async () => {} })); };
  const shelve = async (lar: LarInstance, bag: "ford" | "ledger"): Promise<void> => { await did(lar, ["put", `title=${bag}-shore:lar:///`, "create=true"]); await did(lar, ["wiki", "add-bag", `${bag}-shore`, bag === "ford" ? FORD : LEDGER]); };
  const title = (word: string): string => `lar:///t.ledger.holds/${word}`;
  /** A page typed in the wiki, then laid in the ledger by its bag's own act. */
  const writes = async (lar: LarInstance, word: string): Promise<void> => {
    await did(lar, ["put", `title=${wikiTitle("ledger-shore", title(word))}`, "create=true", `text=${word} in the ledger`]);
    await did(lar, ["lar:///carriage.bag.copies", `title=${title(word)}`, "from=lar:///ha.ka.ba/wikis/ledger-shore/working", `to=${LEDGER}`, "yes=true"]);
  };
  const reads = (lar: LarInstance, word: string): Promise<CliResult> => until(`"${word}" at ${lar === mara ? "Mara's" : lar === laptop ? "the laptop" : "the phone"}`, () => lar.cli(["get", `title=${wikiTitle("ledger-shore", title(word))}`, `bag=${LEDGER}`, "json=true"]), (r) => said(r).includes(`${word} in the ledger`), logs);
  const shares = (): Promise<CliResult> => laptop.cli(["nexus", "realm-bag", LEDGER, `realm=${nexus}`, "json=true"]);

  beforeAll(async () => {
    mara = await serves(await openStaged({ tag: "move-mara", found: async (cli, root) => { await foundStagedHearth(cli, root, "ford-keeper"); } }));
    laptop = await serves(await openStaged({ tag: "move-laptop", found: async (cli, root) => { await foundStagedHearth(cli, root, "steward"); } }));
    phone = await serves(await joinAnotherDevice(laptop, "move-phone")); await crossingOpens(phone); step("Mara's house stands, and Kai's laptop and phone");
    FORD = String((await did(mara, ["lar:///carriage.bag.creates", "bag=lar:///ha.ka.ba/bags/ford", "yes=true"]))["bag"]); await shelve(mara, "ford");
    const page = join(mara.root, "first.mem");
    writeFileSync(page, "<<^ code=`&#x0001;` from=`?` to=`lar:///t.mara.writes/first`>>\n<<^ code=`&#x0002;`>>\n\n```toml meta\nuri-path = \"t.mara.writes/first\"\n```\n\n<<~ ahu slot=`#/count`>>\n\n! count\n\n<<~/ahu>>\n\n<<^ code=`&#x0003;`>>\n\n<<^ code=`&#x0004;` to=`?`>>\n");
    await seedUserBag(mara, page, FORD); await did(mara, ["nexus", "realm-bag", FORD]);

    LEDGER = String((await did(laptop, ["lar:///carriage.bag.creates", "bag=lar:///ha.ka.ba/bags/ledger", "yes=true"]))["bag"]); await shelve(laptop, "ledger");
    for (const word of ["salt", "rope", "peat"]) await writes(laptop, word);
    const shelf = await phone.cli(["wiki", "add-bag", "ledger-shore", LEDGER, "json=true"]); if (!ok(shelf)) await shelve(phone, "ledger");
    await reads(phone, "peat"); step("both devices read the ledger at home");
    await phone.stopDaemonOnly();

    const charter = join(laptop.root, "charter.mem"); writeFileSync(charter, (await mara.cli(["nexus", "seal", "export", "json=false"])).stdout);
    nexus = String((await did(laptop, ["nexus", "seal", "import", `carry=${charter}`]))["aid"]);
    const accepted = await did(laptop, ["nexus", "accept-carriage", `nexus=${nexus}`]);
    const contract = await did(mara, ["nexus", "contract", String(accepted["nym"]), `sig=${String(accepted["contractSig"])}`, `sync-url=ws://127.0.0.1:${mara.port}/ws`]);
    const bundle = join(laptop.root, "bundle.json"); writeFileSync(bundle, JSON.stringify(contract["bundle"]));
    await did(laptop, ["nexus", "admit-take", bundle]); await shelve(laptop, "ford"); step("the laptop took the admit");
  });
  afterAll(async () => { for (const lar of [...stood].reverse()) await lar.stop(); });

  test("ahead of the move the terminal names the phone that keeps no home there, and nothing gets shared", async () => {
    const r = await until("the refusal", shares, (it) => said(it).includes("book-misses-a-device"), logs);
    expect(ok(r)).toBe(false);
    expect(said(r)).toMatch(/lares edge kapae device=\S+ for-good=true/);
    expect(said(await laptop.cli(["nexus", "realm-bags", `realm=${nexus}`, "json=true"]))).not.toContain(LEDGER);
    step("the laptop heard why the ledger stays home");
  });

  test("a power cut halfway leaves the ledger readable, and the next start ends the move: Mara reads it whole", async () => {
    // The phone takes its own seat at Mara's Nexus; reading her book there shows it.
    phone = await again(phone, "move-phone-2");
    const shelf = await phone.cli(["wiki", "add-bag", "ford-shore", FORD, "json=true"]); if (!ok(shelf)) await shelve(phone, "ford");
    await until("the phone reads Mara's book", () => phone.cli(["get", `title=${wikiTitle("ford-shore", "lar:///t.mara.writes/first")}`, `bag=${FORD}`, "meme=true", "mu=!0", "json=true"]), ok, logs); step("the phone sits at Mara's Nexus too");
    // It writes one more page alone, and sleeps before anybody hears of it.
    await laptop.stopDaemonOnly(); await writes(phone, "late"); await phone.stopDaemonOnly(); step("the phone wrote alone");

    cutAt = join(laptop.root, "cut-move");
    const env = { LAR_CUT_MOVE: cutAt, NODE_OPTIONS: `--import=${pathToFileURL(CUT).href} ${process.env["NODE_OPTIONS"] ?? ""}` };
    laptop = await again(laptop, "move-laptop-cut", env);
    await until("the cut", async () => existsSync(cutAt) ? { code: 0, stdout: "cut", stderr: "", json: null } : shares(), () => existsSync(cutAt), logs);
    expect(Number(readFileSync(cutAt, "utf8")), "more than one record stood to go").toBeGreaterThan(1); step("the power went");
    await laptop.cutDaemon();
    laptop = await again(laptop, "move-laptop-3");
    for (const word of ["salt", "rope", "peat"]) await reads(laptop, word);
    await until("the laptop shares the ledger", shares, ok, logs); step("the laptop shares the ledger");
    await shelve(mara, "ledger");
    for (const word of ["salt", "rope", "peat"]) await reads(mara, word);
    expect(said(await mara.cli(["get", `title=${wikiTitle("ledger-shore", title("late"))}`, `bag=${LEDGER}`, "json=true"])), "CONTROL: nobody heard the phone yet").not.toContain("late in the ledger"); step("Mara reads it whole");
  });

  test("the page the phone wrote before it heard of the move reaches Mara", async () => {
    phone = await again(phone, "move-phone-3");
    await reads(mara, "late"); await reads(laptop, "late"); step("Mara reads the late page");
    await writes(laptop, "after"); await reads(mara, "after"); await reads(phone, "after");
  });
});
