/**
 * e2e/a-device-reaches-a-face-beside-the-seat — another device of a face keeps its place while the house wears a different face.
 *
 * A founds with two faces, and B joins the first. A then wears its second face. B's words still
 * land at A, A's words still reach B, and B's fresh dial meets A's gate as a device of its own face.
 */
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { awaitRendezvous, openStaged, openStagedJoinee, type CliResult, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { crossingOpens } from "../harness/crossing.js";

const at = (word: string): string => wikiTitle("daemon", `lar:///t.beside.seat/${word}`);
const spoken = (r: CliResult): string => `${r.stdout}\n${r.stderr}`;
const did = async (lar: LarInstance, ...args: string[]): Promise<string> => {
  const r = await lar.cli(args);
  if (r.code !== 0) throw new Error(`${args[0]} answered ${r.code}:\n${spoken(r).slice(-1500)}`);
  return spoken(r);
};
const put = async (lar: LarInstance, title: string, text: string): Promise<void> => {
  const file = join(lar.root, "word.txt");
  writeFileSync(file, text);
  await did(lar, "put", `title=${title}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`, `file=${file}`, "json=true");
};
const reads = async (lar: LarInstance, title: string, word: string): Promise<boolean> => {
  const deadline = performance.now() + 90_000;
  for (;;) {
    if (spoken(await lar.cli(["get", `title=${title}`, "mu=!0", "json=true"])).includes(word)) return true;
    if (performance.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
};
/** The face each session of an own device met A's gate under, in order. */
const metAs = (lar: LarInstance): string[] => [...lar.bootLog().matchAll(/\[lar-gate\] session \S+: same-operator, face (\S+)…/g)].map((m) => m[1]!);

describe.skipIf(process.env["LAR_TARGET"] === "live")("a device reaches a face the house does not wear", () => {
  let pair: StagedJoinee | null = null, A: LarInstance, B: LarInstance, woken: LarInstance | null = null;

  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "beside", dial: "pin", facesA: ["second"] });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    A = pair.A; B = pair.B;
    await crossingOpens(B);
  });
  afterAll(async () => { await woken?.stopDaemonOnly(); await pair?.stop(); });

  test("RED: B's words and A's cross while A wears its other face, and a fresh dial meets the gate as the same face", async () => {
    await put(A, at("before"), "written before the turn");
    expect(await reads(B, at("before"), "written before the turn"), "CONTROL: they meet while A wears the face").toBe(true);
    const own = metAs(A).at(-1);
    expect(own).toBeDefined();
    // A wears the second face, and the first stays lit.
    await did(A, "wear", "1");
    await did(A, "circle", "list");
    await put(B, at("while-turned"), "written on the other device");
    // B dials afresh against a house that wears the other face.
    const met = metAs(A).length, seat = { root: B.root, port: B.port };
    await B.stopDaemonOnly();
    woken = await openStaged({ ...seat, tag: "beside-B-again", found: async () => {} });
    if (!(await awaitRendezvous(woken))) throw new Error(`B woke and served no door:\n${woken.bootLog().slice(-900)}`);
    await crossingOpens(woken);
    await put(woken, at("after-the-dial"), "written past a fresh dial");
    await did(A, "wear", "0");
    expect(A.bootLog().split("\n").filter((line) => line.startsWith("[wear]")).at(-1), "the first face wears again, and no wiki closed").toMatch(/^\[wear\] alpha@daemon worn: no wiki closed/);
    expect(await reads(A, at("while-turned"), "written on the other device")).toBe(true);
    expect(await reads(A, at("after-the-dial"), "written past a fresh dial")).toBe(true);
    await put(A, at("beside"), "written past the turns");
    expect(await reads(woken, at("beside"), "written past the turns")).toBe(true);
    expect(metAs(A).slice(met), "the gate named B's own face").toContain(own);
    // The other face reads none of it.
    await did(A, "wear", "1");
    expect(spoken(await A.cli(["get", `title=${at("beside")}`, "mu=!0", "json=true"]))).not.toContain("written past the turns");
  });
});
