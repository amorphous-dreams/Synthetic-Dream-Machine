/**
 * e2e/a-joiner-keeps-its-seat-on-every-device — one person joins another's shared book, and each of their devices reads it.
 *
 * A keeps a book on her realm. B founds a house of his own and joins his phone to it. B accepts A's Nexus on the laptop alone and
 * takes her admit there. Nobody types anything on the phone: it reads A's book, and stands again on the same seat after a restart.
 * The phone then says what it waits for, B gives it a pass, and it reads A's new pages while the laptop sleeps.
 * Then the phone gets lost, and B's card ends its seat at A's Nexus too.
 *
 * The card belongs in a person's hand. Under an AI launcher that leg skips by name; CI runs it.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { crossingOpens } from "../harness/crossing.js";
import { awaitRendezvous, foundStagedHearth, joinAnotherDevice, openStaged, vesselStorageDir, type CliResult, type LarInstance } from "../harness/instance.js";
import { openLocalSession } from "../../packages/lares-cli/src/session-connector.js";
import { seedUserBag } from "../harness/promote.js";
import { nameSeatSkip, seatLaunched } from "../harness/seat-launch.js";

const SHORE = "ford-shore", PATH = "t.second.device/ledger", URI = `lar:///${PATH}`;
const page = (slot: string): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`${URI}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${PATH}"\n\`\`\`\n\n<<~ ahu slot=\`#/${slot}\`>>\n\n! ${slot}\n\n<<~/ahu>>\n\n<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;
const dataOf = (r: CliResult): Record<string, unknown> => (r.json?.["data"] ?? {}) as Record<string, unknown>;
const did = async (lar: LarInstance, args: readonly string[]): Promise<Record<string, unknown>> => {
  const r = await lar.cli([...args, "json=true"]);
  if (r.json?.["ok"] !== true) throw new Error(`${args.slice(0, 3).join(" ")} refused: ${said(r).slice(-1200)}`);
  return dataOf(r);
};
const until = async (lar: LarInstance, args: readonly string[], holds: (r: CliResult) => boolean, boundMs = 90_000): Promise<CliResult> => {
  const deadline = performance.now() + boundMs;
  for (;;) {
    const r = await lar.cli([...args, "json=true"]);
    if (holds(r) || performance.now() > deadline) return r;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
};
const ok = (r: CliResult): boolean => r.json?.["ok"] === true;
/** The book's address, as its making answers it: the word "ford" stays in its maker's own names, so another person's house reads the address. */
let BAG = "";
const read = (): string[] => ["get", `title=${wikiTitle(SHORE, URI)}`, `bag=${BAG}`, "meme=true", "mu=!0"];
const stackFord = async (lar: LarInstance): Promise<void> => { await did(lar, ["put", `title=${SHORE}:lar:///`, "create=true"]); await did(lar, ["wiki", "add-bag", SHORE, BAG]); };

describe.skipIf(process.env["LAR_TARGET"] === "live")("a joiner keeps the seat on every device", () => {
  let A: LarInstance, laptop: LarInstance, phone: LarInstance;
  const stood: LarInstance[] = [];
  const step = (word: string): void => { console.error(`a-joiner-keeps-its-seat: ${word}`); };
  const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((l) => /\[realm\]|nexus-join|abroad|lar-gate/.test(l)).slice(-14).join("\n");

  /** A writes the page anew under another section's name. */
  const writes = async (slot: string): Promise<void> => { const file = join(A.root, "ledger.mem"); writeFileSync(file, page(slot)); await seedUserBag(A, file, BAG); };
  const holds = (slot: string) => (r: CliResult): boolean => ok(r) && said(r).includes(`#/${slot}`);

  beforeAll(async () => {
    nameSeatSkip("a-joiner-keeps-its-seat", ["the card ends the lost phone's seat"]);
    A = await openStaged({ tag: "seat-A", found: async (cli, root) => { await foundStagedHearth(cli, root, "ford-keeper"); } }); stood.push(A); step("the keeper stands");
    laptop = await openStaged({ tag: "seat-B", found: async (cli, root) => { await foundStagedHearth(cli, root, "highland"); } }); stood.push(laptop); step("the joiner's laptop stands");
    for (const lar of stood) if (!(await awaitRendezvous(lar))) throw new Error(`no rendezvous:\n${lar.bootLog().slice(-900)}`);
    phone = await joinAnotherDevice(laptop, "seat-phone"); stood.push(phone);
    if (!(await awaitRendezvous(phone))) throw new Error(`the phone bound no rendezvous:\n${phone.bootLog().slice(-900)}`);
    await crossingOpens(phone); step("the joiner's phone stands");

    BAG = String((await did(A, ["lar:///carriage.bag.creates", "bag=lar:///ha.ka.ba/bags/ford", "yes=true"]))["bag"]);
    await stackFord(A);
    await writes("count");
    await did(A, ["nexus", "realm-bag", BAG]); step("the book stands on the realm");

    const charter = join(laptop.root, "charter.mem");
    writeFileSync(charter, (await A.cli(["nexus", "seal", "export", "json=false"])).stdout);
    const nexus = String((await did(laptop, ["nexus", "seal", "import", `carry=${charter}`]))["aid"]);
    const accepted = await did(laptop, ["nexus", "accept-carriage", `nexus=${nexus}`]);
    const contract = await did(A, ["nexus", "contract", String(accepted["nym"]), `sig=${String(accepted["contractSig"])}`, `sync-url=ws://127.0.0.1:${A.port}/ws`]);
    const bundle = join(laptop.root, "bundle.json");
    writeFileSync(bundle, JSON.stringify(contract["bundle"]));
    await did(laptop, ["nexus", "admit-take", bundle]);
    await stackFord(laptop); step("the laptop took the admit");
  });
  afterAll(async () => { for (const lar of stood.reverse()) await lar.stop(); });

  test("CONTROL: the laptop that joined reads the book", async () => {
    const r = await until(laptop, read(), ok);
    expect(ok(r), `${said(r).slice(0, 400)}\n${tail(laptop)}`).toBe(true);
  });

  test("the laptop lists the Nexus it went to, as a page's own vessel does: the call that carries it, the book, and a pen nobody gave", async () => {
    const session = await openLocalSession({ faceRef: "h0", hand: "cli", dataDir: vesselStorageDir(laptop) });
    const { answer } = await session.act("nexus-ways", {}).finally(() => session.close()), { ways } = (answer as { output: { ways: unknown } }).output;
    expect(ways, tail(laptop)).toEqual([expect.objectContaining({ stands: "open", link: "connected", answer: null, nym: expect.stringMatching(/^[0-9a-f]{64}$/), books: [expect.objectContaining({ bag: BAG, pen: "no" })] })]);
  });

  test("★ the phone reads it too, and nobody typed anything there ★", async () => {
    const shore = await phone.cli(["wiki", "add-bag", SHORE, BAG, "json=true"]);
    if (!ok(shore)) await stackFord(phone);
    const r = await until(phone, read(), ok);
    expect(ok(r), `${said(r).slice(0, 400)}\nPHONE\n${tail(phone)}\nLAPTOP\n${tail(laptop)}\nA\n${tail(A)}`).toBe(true);
    expect(said(r)).toContain("#/count");
    expect(ok(await until(laptop, read(), ok)), "the laptop reads on").toBe(true);
  });

  test("the phone stands again on the same seat", async () => {
    const { root, port } = phone;
    await phone.stopDaemonOnly();
    phone = await openStaged({ tag: "seat-phone-again", root, port, found: async () => {} });
    stood[2] = phone;
    if (!(await awaitRendezvous(phone))) throw new Error(`the phone woke and served no door:\n${phone.bootLog().slice(-900)}`);
    const r = await until(phone, read(), ok);
    expect(ok(r), `${said(r).slice(0, 400)}\n${tail(phone)}`).toBe(true);
  });

  test("A writes on, and both devices read the new page", async () => {
    await writes("tally");
    for (const lar of [laptop, phone]) { const r = await until(lar, read(), holds("tally")); expect(holds("tally")(r), `${said(r).slice(0, 400)}\n${tail(lar)}`).toBe(true); }
  });

  test("the phone says it waits for a pass, and names the act that gives one", async () => {
    const r = await until(phone, ["edge", "devices"], (it) => it.stdout.includes("pass=true"), 30_000);
    expect(r.stdout, `${said(r)}\n${tail(phone)}`).toContain("run `lares edge devices pass=true` once on the device where you joined that Nexus");
    expect((await phone.cli(read())).stderr, "a plain read says it too").toContain("lares edge devices pass=true");
  });

  test("★ with a pass of its own the phone reads A's new pages while the laptop sleeps, after a restart too ★", async () => {
    const passed = await laptop.cli(["edge", "devices", "pass=true"]); step(`the laptop answered: ${passed.stdout.trim().slice(0, 200)}`);
    const calls = `crossing open → ws://127.0.0.1:${A.port}/ws`, deadline = performance.now() + 60_000;
    while (!phone.bootLog().includes(calls) && performance.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 500));
    await laptop.stopDaemonOnly(); step("the laptop sleeps");
    await writes("solo");
    const alone = await until(phone, read(), holds("solo"), 60_000);
    expect(holds("solo")(alone), `${passed.stdout}${passed.stderr}\n${said(alone).slice(0, 400)}\nPHONE\n${tail(phone)}\nA\n${tail(A)}`).toBe(true);
    const { root, port } = phone;
    await phone.stopDaemonOnly();
    phone = stood[2] = await openStaged({ tag: "seat-phone-alone", root, port, found: async () => {} });
    if (!(await awaitRendezvous(phone))) throw new Error(`the phone woke and served no door:\n${phone.bootLog().slice(-900)}`);
    await writes("dusk");
    const later = await until(phone, read(), holds("dusk"));
    expect(holds("dusk")(later), `${said(later).slice(0, 400)}\n${tail(phone)}`).toBe(true);
    expect(later.stderr, "and falls quiet once the pass stands").not.toContain("pass=true");
    const devices = await phone.cli(["edge", "devices"]);
    expect(devices.stdout).not.toContain("pass=true");
    laptop = stood[1] = await openStaged({ tag: "seat-B-again", root: laptop.root, port: laptop.port, found: async () => {} });
    if (!(await awaitRendezvous(laptop))) throw new Error(`the laptop woke and served no door:\n${laptop.bootLog().slice(-900)}`);
    expect(holds("dusk")(await until(laptop, read(), holds("dusk"))), tail(laptop)).toBe(true);
  });

  test.skipIf(seatLaunched)("the phone gets lost: the card ends its seat at A's Nexus, and A's next page reaches the laptop alone", async () => {
    const named = await phone.cli(["edge", "devices", "name=blue phone"]);
    expect(named.stdout, said(named)).toContain('goes by "blue phone" now');
    await until(laptop, ["edge", "devices"], (r) => said(r).includes("blue phone"));
    const ended = await laptop.cli(["edge", "kapae", "device=blue phone", "for-good=true"]);
    expect(ended.stdout, said(ended)).toContain('Done. "blue phone" lost its seat for good.');
    await writes("winter");
    const r = await until(laptop, read(), holds("winter"));
    expect(holds("winter")(r), `${said(r).slice(0, 400)}\n${tail(laptop)}`).toBe(true);
    expect(holds("winter")(await until(phone, read(), holds("winter"), 20_000))).toBe(false);
  });
});
