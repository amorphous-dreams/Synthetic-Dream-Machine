/**
 * e2e/one-face-two-vessels — one face on two vessels holds one document per layer, so a word written on either reads on the other.
 *
 * A founds and answers B's join; the answer seats B's hive in the face's circle, and B boots dialing A by the pin the answer carried.
 * No second ask, and no hand on B: the seat crossed with the edge.
 *
 * THE DAEMON WIKI STAYS ON ITS DEVICE (kahua-memory-stage#/the-four-organs, the operator's ruling of 2026-11-01): each device keeps
 * its own private working memory, and the kahua stage carries what a person lifts. So its words get read last, once a word of
 * another wiki proved the road open both ways.
 */
import { describe, test, expect, beforeAll, afterAll, vi } from "vitest";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { wikiTitle } from "../../packages/lararium-mesh/src/wiki-title.js";
import { faceDeviceEdge, openStagedJoinee, type LarInstance, type StagedJoinee } from "../harness/instance.js";
import { CROSSING_REFUSED, crossingOpens } from "../harness/crossing.js";
import { faceJoinOutcome, requestFaceJoin } from "../harness/face-join-intent.js";

const live = process.env["LAR_TARGET"] === "live";
let pair: StagedJoinee | null = null;
let A: LarInstance, B: LarInstance;

const put = async (lar: LarInstance, title: string, text: string): Promise<void> => {
  const file = join(lar.root, "word.txt");
  writeFileSync(file, text);
  const said = await lar.cli(["put", `title=${title}`, "create=true", `fields=${JSON.stringify({ type: "text/plain" })}`, `file=${file}`, "json=true"]);
  if (said.json?.["ok"] !== true) throw new Error(`put refused: ${said.stdout.slice(-600)} ${said.stderr.slice(-600)}`);
};
const reads = async (lar: LarInstance, title: string, word: string, boundMs = 60_000): Promise<string> => {
  const deadline = performance.now() + boundMs;
  let last = "";
  while (performance.now() < deadline) {
    const got = await lar.cli(["get", `title=${title}`, "mu=!0", "json=true"]);
    last = `${got.stdout}${got.stderr}`;
    if (got.code === 0 && last.includes(word)) return word;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return last.slice(-600);
};

describe.skipIf(live)("one face on two vessels", () => {
  const lararium = (word: string): string => wikiTitle("lararium", `lar:///t.pair.word/${word}`);
  beforeAll(async () => {
    pair = await openStagedJoinee({ tag: "pair", dial: "pin", beforeB: (a) => put(a, lararium("before"), "written before B stood") });
    if (!pair.B) throw new Error(`B never stood: ${pair.joinGate ?? ""}`);
    A = pair.A; B = pair.B;
    await crossingOpens(B);
  });
  afterAll(async () => { await pair?.stop(); });

  test("B stands seated from its first unlock, and no gate refused it", () => {
    expect(B.bootLog()).not.toContain(CROSSING_REFUSED);
    expect(B.bootLog()).not.toContain("pinned, not yet seated");
  });
  test("a word A wrote before B stood reads on B", async () => {
    expect(await reads(B, lararium("before"), "written before B stood")).toBe("written before B stood");
  });
  test("a word A writes now reads on B, and B's on A", async () => {
    await put(A, lararium("from-a"), "spoken on A");
    await put(B, lararium("from-b"), "spoken on B");
    expect(await reads(B, lararium("from-a"), "spoken on A")).toBe("spoken on A");
    expect(await reads(A, lararium("from-b"), "spoken on B")).toBe("spoken on B");
  });
  test("each vessel's daemon wiki keeps its words at home, while another wiki's word crosses after them", async () => {
    const home = "lar:///t.pair.word/at-home";
    await put(A, home, "A's own memory");
    await put(A, lararium("after"), "spoken after it");
    expect(await reads(B, lararium("after"), "spoken after it")).toBe("spoken after it");
    const got = await B.cli(["get", `title=${home}`, "mu=!0", "json=true"]);
    expect((got.json?.["error"] as { code?: string } | undefined)?.code, got.stdout.slice(-400)).toBe("not-found");
  });
  test("B's own later ask answers admitted, and seats it no second time", async () => {
    const answered = await faceJoinOutcome(B, await requestFaceJoin(B));
    expect(answered["admitted"], JSON.stringify(answered).slice(0, 400)).toBe(true);
  });
  test("A sets B aside at once: the act stands on the face's own board, and a word A writes afterwards never reads on B", async () => {
    const key = (await faceDeviceEdge(B)).deviceVerifyingKey!;
    const said = await A.cli(["edge", "kapae", `device=${key}`]);
    expect(said.stdout, said.stderr.slice(-600)).toContain("RAISED — the relationship stands aside");
    await put(A, lararium("after-kapae"), "for my own devices");
    expect(await reads(A, lararium("after-kapae"), "for my own devices")).toBe("for my own devices");
    // barrier: A's own log names the close of B's session, so every later word leaves A with B set aside
    await vi.waitFor(() => expect(A.bootLog()).toContain("same-operator session(s) closed"), { timeout: 60_000, interval: 500 });
    expect(await reads(B, lararium("after-kapae"), "for my own devices", 20_000)).not.toBe("for my own devices");
  });
});
