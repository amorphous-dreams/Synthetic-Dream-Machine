/**
 * e2e/a-joiner-keeps-its-seat-on-every-device — one person joins another's shared book, and each of their devices reads it.
 *
 * A keeps a book on her realm. B founds a house of his own and joins his phone to it. B accepts A's Nexus on the laptop alone and
 * takes her admit there. Nobody types anything on the phone: it reads A's book, and stands again
 * on the same seat after a restart.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { crossingOpens } from "../harness/crossing.js";
import { awaitRendezvous, foundStagedHearth, joinAnotherDevice, openStaged, type CliResult, type LarInstance } from "../harness/instance.js";
import { seedUserBag } from "../harness/promote.js";

const BAG = "lar:///ha.ka.ba/bags/ford", SHORE = "ford-shore", PATH = "t.second.device/ledger", URI = `lar:///${PATH}`;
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
const READ = ["get", `title=${wikiTitle(SHORE, URI)}`, "bag=ford", "meme=true", "mu=!0"];
const stackFord = async (lar: LarInstance): Promise<void> => { await did(lar, ["wiki", "init", SHORE]); await did(lar, ["wiki", "add-bag", SHORE, BAG]); };

describe.skipIf(process.env["LAR_TARGET"] === "live")("a joiner keeps the seat on every device", () => {
  let A: LarInstance, laptop: LarInstance, phone: LarInstance;
  const stood: LarInstance[] = [];
  const step = (word: string): void => { console.error(`a-joiner-keeps-its-seat: ${word}`); };
  const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((l) => /\[realm\]|nexus-join|abroad|lar-gate/.test(l)).slice(-14).join("\n");

  beforeAll(async () => {
    A = await openStaged({ tag: "seat-A", found: async (cli, root) => { await foundStagedHearth(cli, root, "ford-keeper"); } }); stood.push(A); step("the keeper stands");
    laptop = await openStaged({ tag: "seat-B", found: async (cli, root) => { await foundStagedHearth(cli, root, "highland"); } }); stood.push(laptop); step("the joiner's laptop stands");
    for (const lar of stood) if (!(await awaitRendezvous(lar))) throw new Error(`no rendezvous:\n${lar.bootLog().slice(-900)}`);
    phone = await joinAnotherDevice(laptop, "seat-phone"); stood.push(phone);
    if (!(await awaitRendezvous(phone))) throw new Error(`the phone bound no rendezvous:\n${phone.bootLog().slice(-900)}`);
    await crossingOpens(phone); step("the joiner's phone stands");

    await did(A, ["lar:///carriage.bag.creates", `bag=${BAG}`, "yes=true"]);
    await stackFord(A);
    const first = join(A.root, "ledger.mem"); writeFileSync(first, page("count"));
    await seedUserBag(A, first, BAG);
    await did(A, ["nexus", "realm-bag", "ford"]); step("the book stands on the realm");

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
    const r = await until(laptop, READ, ok);
    expect(ok(r), `${said(r).slice(0, 400)}\n${tail(laptop)}`).toBe(true);
  });

  test("★ the phone reads it too, and nobody typed anything there ★", async () => {
    const shore = await phone.cli(["wiki", "add-bag", SHORE, BAG, "json=true"]);
    if (!ok(shore)) await stackFord(phone);
    const r = await until(phone, READ, ok);
    expect(ok(r), `${said(r).slice(0, 400)}\nPHONE\n${tail(phone)}\nLAPTOP\n${tail(laptop)}\nA\n${tail(A)}`).toBe(true);
    expect(said(r)).toContain("#/count");
    expect(ok(await until(laptop, READ, ok)), "the laptop reads on").toBe(true);
  });

  test("the phone stands again on the same seat", async () => {
    const { root, port } = phone;
    await phone.stopDaemonOnly();
    phone = await openStaged({ tag: "seat-phone-again", root, port, found: async () => {} });
    stood[2] = phone;
    if (!(await awaitRendezvous(phone))) throw new Error(`the phone woke and served no door:\n${phone.bootLog().slice(-900)}`);
    const r = await until(phone, READ, ok);
    expect(ok(r), `${said(r).slice(0, 400)}\n${tail(phone)}`).toBe(true);
  });
});
