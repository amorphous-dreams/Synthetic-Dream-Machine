/**
 * e2e/two-founders-read-each-others-books — two people found one Nexus together, a third joins, and everybody reads every book.
 *
 * A and B hold one seat each, so no act of the Nexus counts by one hand. Each admits the other, each shares a book, and the hearth
 * that made a book keeps its seats. C joins through B alone and never calls A. Then B asks to keep A's book, A consents, and B writes in it.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { cidV1Sha256, seatFingerprint } from "../../packages/lararium-mesh/src/index.js";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, foundStagedHearth, openStaged, type CliResult, type LarInstance } from "../harness/instance.js";
import { seedUserBag } from "../harness/promote.js";

const cid = (text: string): string => cidV1Sha256(new TextEncoder().encode(text));
const RELEASE = { format: "lararium-release-manifest", image: { digest: `sha256:${"ab".repeat(32)}`, platforms: ["linux/amd64"] }, genesis: { seedCid: "5e".repeat(32) }, engine: { cid: cid("engine") }, grammar: { cid: cid("grammar") } };
const bagOf = (slug: string): string => `lar:///ha.ka.ba/bags/${slug}`, pathOf = (slug: string): string => `t.two.founders/${slug}`;
const titleOf = (slug: string): string => wikiTitle(`${slug}-shore`, `lar:///${pathOf(slug)}`);
const page = (slug: string, ...slots: string[]): string =>
  `<<^ code=\`&#x0001;\` from=\`?\` to=\`lar:///${pathOf(slug)}\`>>\n<<^ code=\`&#x0002;\`>>\n\n\`\`\`toml meta\nuri-path = "${pathOf(slug)}"\n\`\`\`\n\n${slots.map((slot) => `<<~ ahu slot=\`#/${slot}\`>>\n\n! ${slot}\n\n<<~/ahu>>\n\n`).join("")}<<^ code=\`&#x0003;\`>>\n\n<<^ code=\`&#x0004;\` to=\`?\`>>\n`;
type Data = Record<string, any>;
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`, ok = (r: CliResult): boolean => r.json?.["ok"] === true;
const dataOf = (r: CliResult): Data => (r.json?.["data"] ?? {}) as Data;
const did = async (lar: LarInstance, args: readonly string[]): Promise<Data> => {
  const r = await lar.cli([...args, "json=true"]);
  if (!ok(r)) throw new Error(`${args.slice(0, 3).join(" ")} refused: ${said(r).slice(-1200)}`);
  return dataOf(r);
};
const until = async (act: () => Promise<CliResult>, holds: (r: CliResult) => boolean, boundMs = 90_000): Promise<CliResult> => {
  const deadline = performance.now() + boundMs;
  for (;;) {
    const r = await act();
    if (holds(r) || performance.now() > deadline) return r;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
};
const reads = (lar: LarInstance, slug: string): Promise<CliResult> => lar.cli(["get", `title=${titleOf(slug)}`, `bag=${slug}`, "meme=true", "mu=!0", "json=true"]);
const holds = (slot: string) => (r: CliResult): boolean => ok(r) && said(r).includes(`#/${slot}`);
const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((l) => /\[realm\]|nexus-join|abroad|lar-gate|fault/.test(l)).slice(-16).join("\n");

describe.skipIf(process.env["LAR_TARGET"] === "live")("two founders of one Nexus", () => {
  let A: LarInstance, B: LarInstance, C: LarInstance, nexus = "";
  const stood: LarInstance[] = [], shared = new Map<string, Data>(), nyms = new Map<LarInstance, string>();
  const step = (word: string): void => { console.error(`two-founders: ${word}`); };
  const stands = async (tag: string, name: string): Promise<LarInstance> => {
    const lar = await openStaged({ tag, found: async (cli, root) => { await foundStagedHearth(cli, root, name); } });
    stood.push(lar);
    if (!(await awaitRendezvous(lar))) throw new Error(`no rendezvous:\n${lar.bootLog().slice(-900)}`);
    return lar;
  };
  const logs = (): string => stood.map((lar, i) => `${"ABC"[i]}\n${tail(lar)}`).join("\n");
  const file = (name: string): string => join(A.root, name);
  const stack = async (lar: LarInstance, slug: string): Promise<void> => { await did(lar, ["wiki", "init", `${slug}-shore`]); await did(lar, ["wiki", "add-bag", `${slug}-shore`, bagOf(slug)]); };
  /** `guest` accepts, `host` opens the admit, the other founder signs it too, and `host` lands it: the guest then calls `host`. */
  const admits = async (host: LarInstance, guest: LarInstance, tag: string): Promise<void> => {
    const other = host === A ? B : A, url = `sync-url=ws://127.0.0.1:${host.port}/ws`;
    const accepted = await did(guest, ["nexus", "accept-carriage", `nexus=${nexus}`]);
    nyms.set(guest, String(accepted["nym"]).toLowerCase());
    await did(host, ["nexus", "contract", String(accepted["nym"]), `sig=${String(accepted["contractSig"])}`, `nexus=${nexus}`, url, `out=${file(`${tag}-1.json`)}`]);
    await did(other, ["nexus", "contract", `from=${file(`${tag}-1.json`)}`, url, `out=${file(`${tag}-2.json`)}`]);
    const landed = await did(host, ["nexus", "contract", `from=${file(`${tag}-2.json`)}`, url]);
    writeFileSync(file(`${tag}-bundle.json`), JSON.stringify(landed["landed"]?.bundle ?? landed["bundle"]));
    await did(guest, ["nexus", "admit-take", file(`${tag}-bundle.json`)]);
  };

  beforeAll(async () => {
    A = await stands("founders-A", "ford-keeper"); B = await stands("founders-B", "highland"); step("two hearths stand");
    writeFileSync(file("release.json"), JSON.stringify(RELEASE));
    const offer = await did(A, ["nexus", "seal", "cofound", "open", `release=${file("release.json")}`, `out=${file("offer.json")}`]);
    const joined = await did(B, ["nexus", "seal", "cofound", "join", file("offer.json"), `heard=${seatFingerprint(offer["seat"])}`, `out=${file("join.json")}`]);
    nexus = String(joined["aid"]);
    await did(A, ["nexus", "seal", "cofound", "seal", file("join.json"), `heard=${seatFingerprint(joined["seat"])}`, `out=${file("inception.json")}`]);
    await did(B, ["nexus", "seal", "cofound", "seal", file("inception.json")]); step("one Nexus stands on two seats");
    await admits(A, B, "b"); await admits(B, A, "a"); step("each founder took the other's admit");
    for (const [lar, slug] of [[A, "ford"], [B, "glen"]] as const) {
      await did(lar, ["lar:///carriage.bag.creates", `bag=${bagOf(slug)}`, "yes=true"]); await stack(lar, slug);
      const text = join(lar.root, "page.mem"); writeFileSync(text, page(slug, slug)); await seedUserBag(lar, text, bagOf(slug));
      shared.set(slug, await did(lar, ["nexus", "realm-bag", slug, `realm=${nexus}`]));
    }
    await stack(A, "glen"); await stack(B, "ford"); step("each shared a book");
  });
  afterAll(async () => { for (const lar of stood.reverse()) await lar.stop(); });

  test("★ each founder reads the other's book ★", async () => {
    for (const [lar, slug] of [[B, "ford"], [A, "glen"]] as const) {
      const r = await until(() => reads(lar, slug), holds(slug));
      expect(holds(slug)(r), `${slug}: ${said(r).slice(0, 500)}\n${logs()}`).toBe(true);
    }
  });

  test("the share's own answer names who reads the book", () => {
    expect(shared.get("ford")?.["readers"]).toEqual({ reads: [{ name: nyms.get(B), writes: false }], waits: [] });
    expect(shared.get("glen")?.["readers"]).toEqual({ reads: [{ name: nyms.get(A), writes: false }], waits: [] });
  });

  test("★ a member who joined through B alone reads both books, and each maker's hearth says so ★", async () => {
    C = await stands("founders-C", "court"); step("a third hearth stands");
    writeFileSync(file("charter.mem"), (await B.cli(["nexus", "seal", "export", `nexus=${nexus}`, "json=false"])).stdout);
    await did(C, ["nexus", "seal", "import", `carry=${file("charter.mem")}`]);
    await admits(B, C, "c"); step("the third took B's admit");
    await stack(C, "ford"); await stack(C, "glen");
    for (const slug of ["glen", "ford"]) { const r = await until(() => reads(C, slug), holds(slug)); expect(holds(slug)(r), `${slug}: ${said(r).slice(0, 500)}\n${logs()}`).toBe(true); }
    const listed = await A.cli(["nexus", "realm-bags", `realm=${nexus}`, "json=true"]), ford = (dataOf(listed)["bags"] as Data[]).find((b) => b["bag"] === bagOf("ford"));
    expect((ford?.["readers"].reads as Data[]).map((one) => one["name"]).sort()).toEqual([nyms.get(B), nyms.get(C)].sort());
  });

  test("★ B asks to keep A's book, A consents, and B writes in it ★", async () => {
    const bag = ["nexus", "realm-bag", "ford", `realm=${nexus}`, "json=true"];
    const asked = await until(() => B.cli([...bag, "join=true"]), ok); expect(ok(asked), said(asked)).toBe(true);
    const consent = await until(() => A.cli([...bag, "cosign=true"]), ok); expect(ok(consent), said(consent)).toBe(true);
    expect((dataOf(consent)["readers"].reads as Data[]).find((one) => one["name"] === nyms.get(B))).toEqual({ name: nyms.get(B), writes: true });
    const text = join(B.root, "ford.mem"); writeFileSync(text, page("ford", "ford", "barley"));
    const put = await until(async () => {
      const base = String(dataOf(await reads(B, "ford"))["meme"]?.canonicalHash ?? "");
      return B.cli(["put", `title=${titleOf("ford")}`, "bag=ford", "because=realm-book", `base=${base}`, `file=${text}`, "json=true"]);
    }, ok);
    expect(ok(put), said(put).slice(0, 700)).toBe(true);
    for (const lar of [A, C]) { const r = await until(() => reads(lar, "ford"), holds("barley")); expect(holds("barley")(r), `${said(r).slice(0, 500)}\n${logs()}`).toBe(true); }
  });

  test("A stands again, still reads both books, and B's next words reach it", async () => {
    const { root, port } = A;
    await A.stopDaemonOnly();
    A = stood[0] = await openStaged({ tag: "founders-A-again", root, port, found: async () => {} });
    if (!(await awaitRendezvous(A))) throw new Error(`A woke and served no door:\n${A.bootLog().slice(-900)}`);
    for (const [slug, slot] of [["ford", "barley"], ["glen", "glen"]] as const) { const r = await until(() => reads(A, slug), holds(slot)); expect(holds(slot)(r), `${slug}: ${said(r).slice(0, 500)}\n${logs()}`).toBe(true); }
    const text = join(B.root, "page.mem"); writeFileSync(text, page("glen", "dusk")); await seedUserBag(B, text, bagOf("glen"));
    const r = await until(() => reads(A, "glen"), holds("dusk"));
    expect(holds("dusk")(r), `${said(r).slice(0, 500)}\n${logs()}`).toBe(true);
  });
});
