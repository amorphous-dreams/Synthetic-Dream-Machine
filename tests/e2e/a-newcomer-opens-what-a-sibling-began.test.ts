/**
 * e2e/a-newcomer-opens-what-a-sibling-began — three devices of one face, two acts done apart.
 *
 * B makes a wiki and writes in it while A sleeps. A seats a third device, C, while B sleeps. Then all three wake: C reads B's page,
 * writes one beside it, and still holds both after a restart.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { crossingOpens } from "../harness/crossing.js";
import { awaitRendezvous, joinAnotherDevice, openStaged, openStagedJoinee, stagedTarget, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";

const SLUG = "garden", at = (word: string): string => wikiTitle(SLUG, `lar:///t.newcomer/${word}`);
const said = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;

describe.skipIf(!stagedTarget)("a newcomer opens what a sibling began while it took its seat", () => {
  let pair: StagedJoinee | null = null, A: LarInstance, B: LarInstance, C: LarInstance;
  const stood = new Set<LarInstance>();
  const step = (word: string): void => { console.error(`a-newcomer: ${word}`); };
  const tail = (lar: LarInstance): string => lar.bootLog().split("\n").filter((line) => !/^\s+at /.test(line)).slice(-25).join("\n");
  const stop = async (lar: LarInstance): Promise<void> => { await lar.stopDaemonOnly(); stood.delete(lar); };
  const wake = async ({ root, port }: LarInstance, tag: string): Promise<LarInstance> => {
    const lar = await openStaged({ tag, root, port, found: async () => {} });
    stood.add(lar);
    if (!(await awaitRendezvous(lar))) throw new Error(`${tag} woke and served no door:\n${tail(lar)}`);
    return lar;
  };
  const did = async (lar: LarInstance, args: readonly string[]): Promise<void> => { const r = await lar.cli([...args, "json=true"]); if (r.json?.["ok"] !== true) throw new Error(`${args.slice(0, 2).join(" ")} refused: ${said(r).slice(-1200)}\n${tail(lar)}`); };
  const put = (lar: LarInstance, word: string): Promise<void> => did(lar, ["put", `title=${at(word)}`, `text=the ${word}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`]);
  const reads = async (lar: LarInstance, word: string): Promise<string> => {
    const deadline = performance.now() + 120_000;
    for (;;) {
      const text = said(await lar.cli(["get", `title=${at(word)}`, "mu=!0", "json=true"]));
      if (text.includes(`the ${word}`)) return "reads";
      if (performance.now() > deadline) return `${text.slice(0, 400)}\n${tail(lar)}`;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  };

  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "newcomer", dial: "pin" });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    A = pair.A; B = pair.B; stood.add(A).add(B);
    await crossingOpens(B); step("A and B stand");
    await stop(A);
    await did(B, ["put", `title=${SLUG}:lar:///`, "create=true"]); await put(B, "salt"); step("B wrote while A slept");
    await stop(B);
    A = await wake(A, "newcomer-A");
    C = await joinAnotherDevice(A, "newcomer-C"); stood.add(C);
    if (!(await awaitRendezvous(C))) throw new Error(`C bound no rendezvous:\n${tail(C)}`);
    await crossingOpens(C); step("A seated C while B slept");
    B = await wake(B, "newcomer-B"); await crossingOpens(B); step("all three stand");
  });
  // The pair clears its own two houses; C's goes here, asleep or awake.
  afterAll(async () => { for (const lar of [...stood].reverse()) await lar.stopDaemonOnly(); await (C as LarInstance | undefined)?.stop(); await pair?.stop(); });

  test("CONTROL: A reads the page B wrote alone", async () => { expect(await reads(A, "salt")).toBe("reads"); });
  test("C reads it", async () => { expect(await reads(C, "salt")).toBe("reads"); });
  test("C writes beside it: A and B read that page, and C still holds both after a restart", async () => {
    await put(C, "rope");
    for (const lar of [A, B]) expect(await reads(lar, "rope"), lar.root).toBe("reads");
    await stop(C); C = await wake(C, "newcomer-C-again");
    for (const word of ["salt", "rope"]) expect(await reads(C, word), word).toBe("reads");
  });
});
