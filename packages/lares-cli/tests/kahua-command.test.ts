/**
 * `lares kahua` — the operator's door onto a face's kahua stage: propose, lift and withdraw by hand, read. The pin
 * rides the founding act alone, so no `mint` act stands, and an entry stages through the wiki's put, so no `stage` act stands.
 *
 * Each act reaches the store door's matching entry (`kahua-propose`, `kahua-lift`,
 * `kahua-withdraw`, `kahua-read`) with the arguments the entry reads, and prints the entry's answer as JSON. A malformed ask
 * refuses before the door. A LIFT HAS EYES: it reads the staged entry's preview first and lifts only on its digest, typed
 * back at a terminal or named by `--digest`; a bare `yes=true` lifts nothing. Meme: lar:///ha.ka.ba/lares/docs/pono/kahua-memory-stage
 */
import { beforeEach, describe, expect, test, vi } from "vitest";

const seam = vi.hoisted(() => ({ calls: [] as Array<[string, Record<string, unknown>]>, output: {} as Record<string, unknown>, preview: {} as Record<string, unknown>, refuse: null as string | null }));
vi.mock("../src/store-door.js", () => ({
  storeVerb: async (verb: string, args: Record<string, unknown>) => {
    seam.calls.push([verb, args]);
    if (seam.refuse && verb === "kahua-lift") throw new Error(seam.refuse);
    return { output: verb === "kahua-read" && args["action"] === "staged" ? seam.preview : seam.output };
  },
  StoreDoorRefusal: class extends Error {},
}));

import { cmdKahua, kahuaLanding, KAHUA_VERBS } from "../src/commands/kahua.js";
import { parseArgs } from "../src/parse-args.js";

const run = (...argv: string[]) => cmdKahua(parseArgs(["kahua", ...argv]), null);
const CID = "c".repeat(64);
const DIGEST = "abcd1234" + "e".repeat(56);
const SOURCES = JSON.stringify([{ title: "daemon/T", revision: "r1" }]);
const STAGED_READ = ["kahua-read", { action: "staged", title: "T" }] as const;

describe("lares kahua", () => {
  let lines: string[];
  beforeEach(() => {
    seam.calls = []; seam.output = { cid: CID, parent: null }; lines = [];
    seam.preview = { title: "T", digest: DIGEST, relation: "6f1c2b9e-4d3a-4e5f-8a7b-0c1d2e3f4a5b", text: "body", fields: {}, heads: [] };
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test("RED: a lift reads the staged entry's preview, then reaches the lift entry with the digest it names, its taint list and sources, and prints the entry's answer as JSON", async () => {
    expect(await run("lift", "T", `digest=${DIGEST}`, "taint=web:example,tool:search", `sources=${SOURCES}`)).toBe(0);
    expect(seam.calls).toEqual([["kahua-read", { action: "staged", title: "T" }], ["kahua-lift", { title: "T", digest: DIGEST, taint: ["web:example", "tool:search"], sources: [{ title: "daemon/T", revision: "r1" }] }]]);
    expect(JSON.parse(lines.join("\n"))).toEqual({ cid: CID, parent: null });
  });

  test("RED: lift with eyes: no digest named and no terminal lifts nothing, a bare yes=true lifts nothing, and a digest other than the preview's refuses moved; CONTROL: the preview's digest lifts", async () => {
    expect(await run("lift", "T", "taint=none")).toBe(1);
    expect(await run("lift", "T", "taint=none", "yes=true")).toBe(1);
    expect(await run("lift", "T", "taint=none", `digest=${"f".repeat(64)}`)).toBe(1);
    expect(seam.calls).toEqual([STAGED_READ, STAGED_READ, STAGED_READ]);
    expect(await run("lift", "T", "taint=none", `digest=${DIGEST}`)).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["kahua-lift", { title: "T", digest: DIGEST, taint: [] }]);
  });


  test("RED: at a terminal the person types the digest back: a wrong prefix lifts nothing; CONTROL: the first eight hex lift", async () => {
    expect(await cmdKahua(parseArgs(["kahua", "lift", "T", "taint=none"]), async () => "00000000")).toBe(1);
    expect(seam.calls).toEqual([STAGED_READ]);
    expect(await cmdKahua(parseArgs(["kahua", "lift", "T", "taint=none"]), async () => "abcd1234")).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["kahua-lift", { title: "T", digest: DIGEST, taint: [] }]);
  });

  test("RED: a lift carries no body or fields from the hand (stage them first); `--taint none` names an empty taint list, `--parent none` a first lift, and a proposal rides by id; CONTROL: a lift naming no taint refuses before the door", async () => {
    expect(await run("lift", "T", `digest=${DIGEST}`)).toBe(1);
    expect(await run("lift", "T", "text=body", "taint=none", `digest=${DIGEST}`)).toBe(1);
    expect(await run("lift", "T", "taint=none", `digest=${DIGEST}`, "fields={\"tags\":\"a b\"}")).toBe(1);
    expect(seam.calls).toEqual([]);
    expect(await run("lift", "T", `digest=${DIGEST}`, "taint=none", "parent=none", `proposal=${"p".repeat(8)}`)).toBe(0);
    expect(seam.calls[1]).toEqual(["kahua-lift", { title: "T", digest: DIGEST, taint: [], parent: null, proposal: "p".repeat(8) }]);
  });

  test("RED: the burned `stage` reaches no entry and names the put that stages now; CONTROL: the verb list carries no stage", async () => {
    expect(await run("stage", "T", "text=body")).toBe(1);
    expect(vi.mocked(console.error).mock.calls.flat().join("\n")).toMatch(/kahua stage moved: stage through put: `lares put title=<T> recipe=default bag=daemon-<F> because=canon-copy-up/);
    expect(seam.calls).toEqual([]);
    expect(KAHUA_VERBS).not.toContain("stage");
  });

  test("RED: propose, withdraw, list and get reach their entries, and the burned `mint` answers the usage refusal; CONTROL: malformed JSON and a bare act refuse before the door", async () => {
    expect(await run("mint")).toBe(2);
    const proposals = [{ title: "T", revision: "r1", text: "body", taint: [] }];
    expect(await run("propose", `proposals=${JSON.stringify(proposals)}`)).toBe(0);
    expect(await run("withdraw", CID)).toBe(0);
    expect(await run("get")).toBe(0);
    expect(await run("get", "T", "history=true")).toBe(0);
    expect(seam.calls).toEqual([
      ["kahua-propose", { proposals }],
      ["kahua-withdraw", { target: CID }],
      ["kahua-read", { action: "list" }],
      ["kahua-read", { action: "get", title: "T", history: true }],
    ]);
    seam.calls = [];
    expect(await run("propose", "proposals={not json")).toBe(1);
    expect(await run("withdraw")).toBe(1);
    expect(await run("get", "history=true")).toBe(1);
    expect(await run("burn")).toBe(2);   // an unknown act answers the usage refusal
    expect(await run("lift", "T", "taint=none", "sources=[oops")).toBe(1);
    expect(seam.calls).toEqual([]);
  });

  test("RED: a kahua line names no face, so each kahua entry rides the worn face's session at the store door, never the refusal for several faces open; CONTROL: a plain receipts read still resolves its one face", async () => {
    const { storeVerbRidesWorn } = await vi.importActual<typeof import("../src/store-door.js")>("../src/store-door.js");
    for (const verb of ["kahua-propose", "kahua-lift", "kahua-withdraw", "kahua-carry", "kahua-read"] as const) expect(storeVerbRidesWorn(verb, {}), verb).toBe(true);
    expect(storeVerbRidesWorn("rite-receipts", {})).toBe(false);
  });

  test("plane read folds list and item through get, while history needs a title", async () => {
    expect(await run("get")).toBe(0);
    expect(await run("get", "T", "history=true")).toBe(0);
    expect(await run("get", "history=true")).toBe(1);
    expect(seam.calls).toEqual([
      ["kahua-read", { action: "list" }],
      ["kahua-read", { action: "get", title: "T", history: true }],
    ]);
  });

  test("RED: `carry` reaches the carry entry with the cids it names, or `--all` for every earlier head; CONTROL: a carry naming neither, or both, refuses before the door", async () => {
    const CID2 = "d".repeat(64);
    expect(await run("carry", CID, CID2)).toBe(0);
    expect(await run("carry", "all=true")).toBe(0);
    expect(seam.calls).toEqual([["kahua-carry", { cids: [CID, CID2] }], ["kahua-carry", { all: true }]]);
    seam.calls = [];
    expect(await run("carry")).toBe(1);
    expect(await run("carry", CID, "all=true")).toBe(1);
    expect(seam.calls).toEqual([]);
  });
});

describe("lares kahua under a pūlama: terms -> the pūlama's sign -> land", () => {
  let lines: string[];
  const RECORD = { kind: "lar:kahua-act", act: "lift", title: "T" };
  beforeEach(() => {
    seam.calls = []; lines = [];
    seam.preview = { title: "T", digest: DIGEST, relation: "6f1c2b9e-4d3a-4e5f-8a7b-0c1d2e3f4a5b", text: "body", fields: {}, heads: [] };
    vi.spyOn(console, "log").mockImplementation((line: unknown) => { lines.push(String(line)); });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  test("RED: `lift --terms` reaches the lift entry with `terms` (so the ward door asks no passphrase) and prints exactly ONE line the pūlama's sign takes", async () => {
    seam.output = { terms: { hand: "terms", kind: "kahua-act", key: "k", record: RECORD }, face: 1 };
    expect(await run("lift", "T", `digest=${DIGEST}`, "taint=none", "terms=true")).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["kahua-lift", { title: "T", digest: DIGEST, taint: [], terms: true }]);
    expect(lines).toEqual([JSON.stringify({ face: 1, kind: "kahua-act", record: RECORD })]);
  });

  test("RED: `--land '<answer>'` lands the pūlama's signed record on the face it signed for, naming the preview's digest with no prompt; CONTROL: a refusal or another kind lands nothing, and a line naming face= refuses at the binder", async () => {
    seam.output = { cid: CID, parent: null, landed: true };
    const answer = JSON.stringify({ op: "sign", reading: "signed", face: 1, kind: "kahua-act", record: { body: RECORD, signer: "s", sig: "x" } });
    expect(await run("lift", "T", "taint=none", `land=${answer}`)).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["kahua-lift", { face: 1, title: "T", digest: DIGEST, taint: [], signed: { body: RECORD, signer: "s", sig: "x" } }]);
    expect(await run("withdraw", CID, `land=${answer}`)).toBe(0);
    expect(seam.calls.at(-1)).toEqual(["kahua-withdraw", { face: 1, target: CID, signed: { body: RECORD, signer: "s", sig: "x" } }]);
    const before = seam.calls.length;
    for (const bad of [
      JSON.stringify({ op: "sign", reading: "ward-no-slot-opens", face: 1 }),
      JSON.stringify({ op: "sign", reading: "signed", face: 1, kind: "plugin-offering", record: {} }),
      JSON.stringify({ op: "publish", reading: "signed", face: 1, kind: "kahua-act", record: {} }),
      "not json",
    ]) expect(await run("lift", "T", "taint=none", `land=${bad}`), bad).toBe(1);
    expect(() => parseArgs(["kahua", "lift", "T", "face=2", "taint=none", `land=${answer}`])).toThrow(/face-refused: lares kahua/);
    expect(await run("stage", "T", "text=x", "terms=true")).toBe(1);
    expect(await run("lift", "T", "taint=none", "terms=true", `land=${answer}`)).toBe(1);
    expect(seam.calls.length).toBe(before);
    expect(kahuaLanding(answer).face).toBe(1);
  });

  test("CONTROL: a terms read whose act signs nothing (a replay) prints no terms line", async () => {
    seam.output = { cid: CID, parent: null, landed: false };
    expect(await run("lift", "T", `digest=${DIGEST}`, "taint=none", "terms=true")).toBe(0);
    expect(lines).toEqual([]);
  });
});
