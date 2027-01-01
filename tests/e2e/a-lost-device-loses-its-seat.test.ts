/**
 * e2e/a-lost-device-loses-its-seat — three devices of one face, one lost, on houses that founded and joined for real.
 *
 * A founds; B and C join. C gets lost. The act runs on A while B sleeps; B wakes later. Then A gets lost, and the act runs on B with
 * the card A's founding printed: B keeps no root and founded nothing, so only the closed key A's act left in the face's record,
 * and the card, let it.
 *
 * The card belongs in a person's hand, and the house reads whose hand runs the act. Under an AI launcher those legs skip by name,
 * and the refusal leg runs in their place; CI, where no harness stands in the chain, runs them all but that one.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { coldKeyCode } from "../../packages/lararium-mesh/src/cold-key-card.js";
// @ts-expect-error the harness module ships plain JavaScript, no types
import { houseCardSeed } from "../../tools/test-ward-route.mjs";
import { awaitRendezvous, cliFor, faceDeviceEdge, joinAnotherDevice, openStaged, openStagedJoinee, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";
import { nameSeatSkip, seatLaunched } from "../harness/seat-launch.js";

const at = (word: string): string => wikiTitle("lararium", `lar:///t.lost.device/${word}`);
const spoken = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;
const key = async (lar: LarInstance): Promise<string> => (await faceDeviceEdge(lar)).deviceVerifyingKey!.toLowerCase().replace(/^0x/, "");
const put = async (lar: LarInstance, title: string, text: string): Promise<void> => {
  const file = join(lar.root, "word.txt");
  writeFileSync(file, text);
  const did = await lar.cli(["put", `title=${title}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`, `file=${file}`, "json=true"]);
  if (did.json?.["ok"] !== true) throw new Error(`put refused: ${spoken(did).slice(-900)}`);
};
const until = async (lar: LarInstance, args: readonly string[], holds: (said: string) => boolean, boundMs = 90_000): Promise<string> => {
  const deadline = performance.now() + boundMs;
  for (;;) {
    const said = spoken(await lar.cli(args));
    if (holds(said) || performance.now() > deadline) return said;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
};
const reads = async (lar: LarInstance, title: string, word: string, boundMs?: number): Promise<boolean> =>
  (await until(lar, ["get", `title=${title}`, "mu=!0", "json=true"], (said) => said.includes(word), boundMs)).includes(word);
/** Every file under a house that holds one of `secrets`. */
const holding = (dir: string, secrets: readonly string[]): string[] => !existsSync(dir) ? [] : readdirSync(dir).flatMap((name) => {
  const path = join(dir, name), stat = statSync(path, { throwIfNoEntry: false });
  if (stat?.isDirectory()) return holding(path, secrets);
  return stat?.isFile() && secrets.some((secret) => readFileSync(path).includes(secret)) ? [path] : [];
});

describe.skipIf(process.env["LAR_TARGET"] === "live")("a lost device loses its seat", () => {
  let pair: StagedJoinee | null = null, A: LarInstance, B: LarInstance, C: LarInstance | null = null, woken: LarInstance | null = null;
  const end = (lar: LarInstance, name: string): Promise<CliResult> => lar.cli(["edge", "kapae", `device=${name}`, "for-good=true"]);

  beforeAll(async () => {
    nameSeatSkip("a-lost-device-loses-its-seat", ["B publishes by the card", "the card ends C's seat", "a second run", "no card word rests", "the founder's own device gets lost"]);
    pair = await openStagedJoinee({ tag: "lost", dial: "pin", beforeB: (a) => put(a, at("before"), "written before the loss") });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    A = pair.A; B = pair.B;
    await crossingOpens(B);
    C = await joinAnotherDevice(A, "lost-C");
    if (!(await awaitRendezvous(C))) throw new Error(`C bound no rendezvous:\n${C.bootLog().slice(-900)}`);
    await crossingOpens(C);
  });
  afterAll(async () => { await C?.stop(); await woken?.stopDaemonOnly(); await pair?.stop(); });

  test("each device takes a name on itself, and every other one lists it", async () => {
    for (const lar of [A, B, C!]) expect(await reads(lar, at("before"), "written before the loss"), lar.root).toBe(true);
    for (const [lar, name] of [[A, "kitchen laptop"], [B, "tablet"], [C!, "blue phone"]] as const) {
      const did = await lar.cli(["edge", "devices", `name=${name}`]);
      expect(did.stdout, spoken(did)).toContain(`goes by "${name}" now`);
    }
    for (const lar of [A, B, C!]) {
      const all = (said: string): boolean => ["kitchen laptop", "tablet", "blue phone"].every((name) => said.includes(name));
      const said = await until(lar, ["edge", "devices"], all);
      expect(all(said), said).toBe(true);
    }
  });

  test("a name nobody gave refuses, and lists the devices that stand", async () => {
    const did = await end(A, "red phone");
    expect(did.code).toBe(1);
    expect(did.stderr).toContain('no device of this face goes by "red phone"');
    expect(did.stderr).toContain("blue phone");
  });

  // A JOINED HOUSE KEEPS NO ROOT, so the founder's card signs the face's public name there, and the name comes out the same on both.
  test.runIf(seatLaunched)("an AI at a joined house's keys publishes no name, and gets asked for no card", async () => {
    const did = await B.cli(["handle", "publish", "Walking Guru"]);
    expect(did.code, spoken(did)).toBe(1);
    expect(did.stderr).toContain("refused:");
    expect(did.stderr).not.toContain("recovery card signs this once");
  });

  test.skipIf(seatLaunched)("B publishes the face's public name by the card, and A's own root shows it under the one name", async () => {
    const byCard = cliFor({ LAR_ROOT: B.root, LAR_PORT: String(B.port), LAR_GENESIS: join(B.root, "genesis"), LAR_TEST_CARD_OF: join(A.root, "hearth", "identity") });
    const nym = (said: CliResult): string | undefined => /published "[^"]+" — nym (\S+)/.exec(said.stdout)?.[1];
    const onB = await byCard(["handle", "publish", "Walking Guru"]), onA = await A.cli(["handle", "publish", "Walking Guru"]);
    expect(nym(onB), spoken(onB)).toBeDefined();
    expect(nym(onA), spoken(onA)).toBe(nym(onB));
  });

  test.runIf(seatLaunched)("an AI at the keys ends no seat, and gets asked for no card", async () => {
    const did = await end(A, "blue phone");
    expect(did.code, spoken(did)).toBe(1);
    expect(did.stderr).toContain("refused:");
    expect(did.stdout).not.toContain("recovery card ends it");
    const said = (await A.cli(["edge", "devices"])).stdout;
    expect(said).toMatch(/blue phone\n/);
  });

  test.skipIf(seatLaunched)("the card ends C's seat while B sleeps: C reads no later word, A and B read both, and B hears it when it wakes", async () => {
    const seat = { root: B.root, port: B.port };
    await B.stopDaemonOnly();
    const did = await end(A, "blue phone");
    expect(did.stdout, spoken(did)).toContain('Done. "blue phone" lost its seat for good.');
    expect(did.stdout).toContain("What it already holds stays readable on it");
    await put(A, at("after"), "written past the loss");
    woken = await openStaged({ ...seat, tag: "lost-B-again", found: async () => {} });
    if (!(await awaitRendezvous(woken))) throw new Error(`B woke and served no door:\n${woken.bootLog().slice(-900)}`);
    for (const lar of [A, woken]) {
      expect(await reads(lar, at("before"), "written before the loss"), lar.root).toBe(true);
      expect(await reads(lar, at("after"), "written past the loss"), lar.root).toBe(true);
    }
    await put(woken, at("from-b"), "written by the sleeper");
    expect(await reads(A, at("from-b"), "written by the sleeper")).toBe(true);
    expect(await reads(C!, at("after"), "written past the loss", 20_000)).toBe(false);
    expect(await reads(C!, at("from-b"), "written by the sleeper", 5_000)).toBe(false);
    expect(await reads(C!, at("before"), "written before the loss", 5_000), "an old word stays readable on the lost device").toBe(true);
  });

  test.skipIf(seatLaunched)("a second run finds nothing left to do, and asks for no card", async () => {
    const did = await end(A, "blue phone");
    expect([did.code, did.stdout.trim()], spoken(did)).toEqual([0, '"blue phone" lost its seat already; nothing changed.']);
  });

  test.skipIf(seatLaunched)("no word of the card and no key grown off it rests in the house or its log", async () => {
    const { faceFromCard } = await import("../../packages/lararium-mesh/src/face-card.js"), { hex } = await import("../../packages/lararium-mesh/src/crypto.js");
    const seed = houseCardSeed(join(A.root, "hearth", "identity")), face = await faceFromCard(seed, 0);
    const secrets = [coldKeyCode(seed), hex(seed), hex(face.root.seed), hex(face.circle.seed)];
    expect(holding(A.root, secrets)).toEqual([]);
    expect(secrets.filter((secret) => A.bootLog().includes(secret))).toEqual([]);
  });

  test.skipIf(seatLaunched)("then the founder's own device gets lost: B ends it with the same card, and writes on", async () => {
    const lar = woken!, cli = cliFor({ LAR_ROOT: lar.root, LAR_PORT: String(lar.port), LAR_GENESIS: join(lar.root, "genesis"), LAR_TEST_CARD_OF: join(A.root, "hearth", "identity") });
    const did = await cli(["edge", "kapae", `device=${await key(A)}`, "for-good=true"]);
    expect(did.stdout, spoken(did)).toContain('Done. "kitchen laptop" lost its seat for good.');
    await put(lar, at("alone"), "written without the founder");
    expect(await reads(lar, at("alone"), "written without the founder")).toBe(true);
    expect(await reads(lar, at("before"), "written before the loss")).toBe(true);
    expect(await reads(A, at("alone"), "written without the founder", 20_000)).toBe(false);
  });
});
