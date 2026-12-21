/**
 * rite-command — `lares rite kukulu | begin | land | receipts` (road L45d).
 *
 * `kukulu` (kūkulu: the house raised again around its hearth) runs on the host, the one human restand verb: it fast-forwards
 * the checkout, has the shim make the image and read where the house stands, spends each face's kukulu lei where one stands,
 * then the shim's restand, and the vessel that stands after lands the host half. Every port here answers from a FAKE: no shim
 * runs, no container; git runs only in scratch repos.
 * Meme: lar:///ha.ka.ba/lares/docs/pono/seat-harness
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { repoRoot } from "@lararium/mesh/node";
import { LARES_MEMETIC_WIKITEXT_PLUGIN_URI } from "@lararium/mesh/lar-uris";
import { foundingRecordDigests, type GenesisDigests, type GenesisRecordLike } from "@lararium/mesh/genesis-compare";
import { genesisSeedCid } from "@lararium/node";
import { hostSeedOfferPort } from "../src/seed-offered.js";
import { parseArgs } from "../src/parse-args.js";
import { RiteUsage, hostRefill, leiReading, hostEntryLine, ritePlan, rollbackOf, standingOf, standingEntryLine, syncCheckout } from "../src/commands/rite.js";
import { ADMIT_REFUSED, KUKULU_LEI_RETURNS, LEI_UNREAD_REFUSAL, kukuluHand, kukuluSeedLine, priorImageRef, riteKukulu, standingRoad, syncPlan, type HandFacts, type RitePorts, type RiteVerbAnswer, type StandReading } from "../src/rite-kukulu.js";
import { decideRoute } from "../src/host-bridge.js";
import { COMMAND_NAMES } from "../src/bin/lares.js";

const HEAD = "a".repeat(40), TESSERA = "c".repeat(64), IMAGE = "sha256:" + "ab".repeat(32);
const plan = (...line: string[]) => ritePlan(parseArgs(["rite", ...line]));
/** The shim's reading of a house with no pūlama, the vessel standing on an older image, the image built at HEAD. */
const READING: StandReading = { revision: HEAD, image: IMAGE, how: "built", vessel: "standing", current: false, pulama: "level", lit: true, admitted: true, offer: false };
/** A pūlama lit on a closure that stands, the image neither admitted nor offered. */
const LIT: Partial<StandReading> = { pulama: "closure-level", lit: true, admitted: false };

/** Ports that record every call in order and answer from a script. */
function fakes(over: { begin?: RiteVerbAnswer; land?: RiteVerbAnswer; reading?: Partial<StandReading>; stage?: number; raise?: number; tty?: boolean; keeper?: { to: string; closure: string } | null; leiStands?: boolean | string | null | ReadonlyArray<boolean | string | null>; leiSpend?: boolean; admitByLei?: boolean } = {}) {
  const calls: string[] = [], said: string[] = [], leiReads: string[] = [];
  const ports: RitePorts = {
    checkout: async () => { calls.push("checkout"); return { head: HEAD, branch: "main" }; },
    stage: async (target) => { calls.push(`stage ${JSON.stringify(target)}`); return { code: over.stage ?? 0, reading: { ...READING, ...over.reading } }; },
    raise: async (rev, keeper) => { calls.push(`raise ${rev}${keeper ? ` keeper-to=${keeper.to}` : ""}`); return over.raise ?? 0; },
    ...(over.keeper === undefined ? {} : { keeperStand: async () => { calls.push("keeper-stand"); return over.keeper ?? null; } }),
    // One answer for every lei read, or a list read in order (its last answer repeats): `leiReads` records each read's branch.
    ...(over.leiStands === undefined ? {} : { leiStands: (() => {
      const answers = Array.isArray(over.leiStands) ? [...over.leiStands] as Array<boolean | string | null> : null;
      return async (branch: string) => { leiReads.push(branch); return answers === null ? over.leiStands as boolean | string | null : answers.length > 1 ? answers.shift()! : answers[0]!; };
    })() }),
    ...(over.leiSpend === undefined ? {} : { keeperLeiSpend: async (rev: string, branch: string) => { calls.push(`keeper-lei-spend ${rev} ${branch}`); return over.leiSpend as boolean; } }),
    ...(over.admitByLei === undefined ? {} : { admitByLei: async () => { calls.push("admit-by-lei"); return over.admitByLei as boolean; } }),
    ...(over.tty === undefined ? {} : { tty: () => over.tty as boolean }),
    entry: async (verb, args) => {
      calls.push(`${verb} ${JSON.stringify(args)}`);
      if (verb === "rite-begin") return over.begin ?? { ok: true, output: { rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera: TESSERA, lei: "d".repeat(64), n: 1, begun: "e".repeat(64) }], waits: [] } };
      if (verb === "rite-offer") return { ok: true, output: { lei: 1, faces: ["h0"], waits: [] } };
      return over.land ?? { ok: true, output: { tessera: TESSERA, rite: "kukulu", begun: "e".repeat(64), landed: "f".repeat(64), par: true } };
    },
    say: (line) => { said.push(line); },
  };
  return { ports, calls, said, leiReads };
}
const BEGIN = `rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE })}`;
const OFFER = `rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE })}`;
const LAND = `rite-land ${JSON.stringify({ tessera: TESSERA, head: HEAD, image: IMAGE, face: 0 })}`;
const STAGE = `stage ${JSON.stringify({ at: HEAD })}`;
const ABSENT: RiteVerbAnswer = { ok: false, code: "lei-absent", message: "lei-absent: the kukulu lei for \"main\" does not stand (absent)" };

describe("kukulu-walks-the-whole-restand", () => {
  it("RED: the image comes first, then the rite begins in the standing vessel, the offer rests over the image the host made, the shim's restand raises the house, and the landing reads par", async () => {
    const f = fakes();
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, BEGIN, OFFER, `raise ${HEAD}`, LAND]);
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, tesserae: [{ face: "h0", tessera: TESSERA }], begun: true, landed: true, par: true } });
    expect(f.said.join("\n")).toMatch(/the offer rests for the next vessel \(1 lei, a vouch for each of h0 over sha256:abab/);
  });

  it("RED: an image step that fails spends no lei and moves nothing: no begin, no raise", async () => {
    const f = fakes({ stage: 2 });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE]);
    expect(out).toMatchObject({ code: 1, data: { begun: false, stopped: "image" } });
    expect(f.said.join("\n")).toMatch(/no lei spent a return/);
  });

  it("RED: a `--face` rides the begin and the offer as the face their session acts as; CONTROL: naming none, the entries name none", async () => {
    const f = fakes();
    await riteKukulu(f.ports, { face: 0 });
    expect(f.calls[2]).toBe(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, face: 0 })}`);
    expect(f.calls[3]).toBe(`rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE, face: 0 })}`);
    const bare = fakes();
    await riteKukulu(bare.ports, {});
    expect(bare.calls[2]).toBe(BEGIN);
  });

  it("RED: a restand that fails ends the rite, names the landing the begun half waits on, and that the rite picks up from where the house stands; CONTROL: a `--branch` names the line", async () => {
    const f = fakes({ raise: 9 });
    const out = await riteKukulu(f.ports, { branch: "feature/x" });
    expect(f.calls[2]).toBe(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "feature/x", head: HEAD, image: IMAGE })}`);
    expect(out).toMatchObject({ code: 1, data: { begun: true, landed: false, stopped: "raise" } });
    expect(f.said.join("\n")).toMatch(new RegExp(`picks up from where the house stands; the lei's return stays spent[\\s\\S]*lares rite land tessera=${TESSERA} head=${HEAD} image=${IMAGE} face=0`));
  });

  it("accepts a failed shim exit when the requested image runs and the vessel answers, but not an unread or different image", async () => {
    for (const [image, ok] of [[IMAGE, true], ["sha256:other", false], [null, false]] as const) {
      const f = fakes({ raise: 2 });
      f.ports.ranImage = async () => image;
      f.ports.standing = async () => ({ ok: true, begins: [], pending: [], offer: null, offerBase: null });
      const out = await riteKukulu(f.ports, {});
      expect(out.code).toBe(ok ? 0 : 1);
    }
  });

  it("RED: no kukulu lei on the line runs the restand with no rite (no offer, no landing); CONTROL: any other begin refusal raises nothing", async () => {
    const f = fakes({ begin: ABSENT });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, BEGIN, `raise ${HEAD}`]);
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, begun: false, raised: true } });
    expect(f.said.join("\n")).toMatch(/no kukulu lei stands on main, so the restand goes on with no rite/);
    const g = fakes({ begin: { ok: false, code: "rite-tree-unreadable", message: "rite-tree-unreadable: no checkout" } });
    expect(await riteKukulu(g.ports, {})).toMatchObject({ code: 1, data: { begun: false, refusal: "rite-tree-unreadable" } });
    expect(g.calls.some((c) => c.startsWith("raise"))).toBe(false);
  });
});

describe("kukulu-asks-a-route-only-where-the-day-owes-one", () => {
  it("RED (operator ruling 2026-11-20): with a kukulu lei standing on a lit pūlama's closure, a seat with no terminal flows the whole rite with no prompt and no seat check", async () => {
    const f = fakes({ tty: false, reading: LIT });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, BEGIN, OFFER, `raise ${HEAD}`, LAND]);
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true } });
    expect(out.data).not.toHaveProperty("awaits");
  });

  it("RED: an unlit keeper no restand moves stops before any lei spends, on a terminal or none, and names the one light door; CONTROL: a hoʻāla lei wakes it inside the raise", async () => {
    for (const tty of [false, true]) {
      const f = fakes({ tty, reading: { pulama: "level", lit: false } });
      const out = await riteKukulu(f.ports, {});
      expect(f.calls, `tty=${tty}`).toEqual(["checkout", STAGE]);
      expect(out).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", hand: "lares pulama light" } });
      expect(f.said.join("\n")).toMatch(/the pūlama stands unlit[\s\S]*your hand: lares pulama light on a terminal/);
    }
    // CONTROL: a hoʻāla lei with a return left wakes the unlit keeper inside the raise, so the rite walks on.
    const woken = fakes({ tty: true, reading: { pulama: "level", lit: false, hoala: true } });
    expect((await riteKukulu(woken.ports, {})).code).toBe(0);
    expect(woken.calls).toContain(`raise ${HEAD}`);
  });

  it("RED: a moved closure or no pūlama, with no terminal, stops before any lei spends and names the hand act; CONTROL: on a terminal the rite walks on, and the light rides the restand", async () => {
    for (const reading of [{ pulama: "moved" as const, lit: true }, { pulama: "absent" as const }]) {
      const f = fakes({ tty: false, reading });
      const out = await riteKukulu(f.ports, {});
      expect(f.calls, JSON.stringify(reading)).toEqual(["checkout", STAGE]);
      expect(out).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", hand: "lares rite kukulu" } });
      expect(f.said.join("\n")).toMatch(/light reads your route on a terminal[\s\S]*your hand: lares rite kukulu on a terminal/);
    }
    const t = fakes({ tty: true, reading: { pulama: "moved", lit: true } });
    expect((await riteKukulu(t.ports, {})).code).toBe(0);
    expect(t.calls).toEqual(["checkout", STAGE, BEGIN, OFFER, `raise ${HEAD}`, LAND]);
  });

  it("RED: a moved closure a successor names vests with no terminal: the successor stands before the offer, the vouches name the move, and the raise carries its key; CONTROL: an unlit keeper, no lei to ride, or no keeper-stand still owes the light", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const f = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "vests" }, keeper: { to, closure } });
    expect((await riteKukulu(f.ports, {})).code).toBe(0);
    const offer = `rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE, keeperTo: to, keeperNext: closure })}`;
    expect(f.calls).toEqual(["checkout", STAGE, BEGIN, "keeper-stand", offer, `raise ${HEAD} keeper-to=${to}`, LAND]);
    for (const over of [
      { reading: { pulama: "moved" as const, lit: false, keeper: "vests" as const }, keeper: { to, closure } },
      { reading: { pulama: "moved" as const, lit: true, keeper: "vests" as const }, keeper: { to, closure }, leiStands: "absent" },
      { reading: { pulama: "moved" as const, lit: true, keeper: "vests" as const } },
    ]) {
      const g = fakes({ tty: false, ...over });
      expect(await riteKukulu(g.ports, {}), JSON.stringify(over)).toMatchObject({ code: 0, data: { begun: false, awaits: "hand" } });
      expect(g.calls.filter((c) => c.startsWith("raise") || c === "keeper-stand")).toEqual([]);
    }
  });

  it("RED (pulama-handoff): no scheduled struck fire stops a moved closure under a hoʻāla lei: the raise wakes the keeper by the lei with no route, and no line names a struck fire (operator ruling, 2026-12-19)", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const wake = fakes({ tty: false, reading: { pulama: "moved", lit: true, hoala: true }, keeper: { to, closure } });
    const out = await riteKukulu(wake.ports, {});
    expect(out.code).toBe(0);
    expect(out.data).not.toHaveProperty("awaits");
    expect(wake.calls).toContain(`raise ${HEAD}`);
    const said = wake.said.join("\n");
    expect(said).toMatch(/wakes the keeper under the lei with no route/);
    expect(said).not.toMatch(/struck fire|struck due/);
  });

  it("RED: a moved closure no commit names yet rests a successor the standing kukulu lei licenses, with no terminal and no count of its own, then rides the keeper move as a hand's commit would; CONTROL: a refused commit names the hand line and raises nothing, and a kukulu lei absent or spent licenses none", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const f = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "lei" }, keeper: { to, closure }, leiSpend: true, leiStands: true });
    expect((await riteKukulu(f.ports, {})).code).toBe(0);
    const offer = `rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE, keeperTo: to, keeperNext: closure })}`;
    expect(f.calls).toEqual(["checkout", "checkout", STAGE, `keeper-lei-spend ${HEAD} main`, BEGIN, "keeper-stand", offer, `raise ${HEAD} keeper-to=${to}`, LAND]);
    expect(f.said.join("\n")).toMatch(/the kukulu lei on main licenses a successor naming the closure of a{12}; the rite's return spends on it, and the living fire passes with no route/);
    const refused = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "lei" }, keeper: { to, closure }, leiSpend: false, leiStands: true });
    expect(await riteKukulu(refused.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand" } });
    expect(refused.calls).toEqual(["checkout", "checkout", STAGE, `keeper-lei-spend ${HEAD} main`]);
    expect(refused.said.join("\n")).toMatch(/the keeper rested no commit under the kukulu lei[\s\S]*lares pulama name-successor[\s\S]*your hand: lares rite kukulu on a terminal/);
    for (const leiStands of ["absent", "returns-spent"]) {
      const dry = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "lei" }, keeper: { to, closure }, leiSpend: true, leiStands });
      expect(await riteKukulu(dry.ports, {}), leiStands).toMatchObject({ code: 0, data: { begun: false, awaits: "hand" } });
      expect(dry.calls.filter((c) => c.startsWith("keeper-lei-spend") || c.startsWith("raise")), leiStands).toEqual([]);
    }
  });

  it("RED (cold read P2): at a terminal the rite takes no licensed step (that step refuses a person at a terminal); the light rides as it did", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const t = fakes({ tty: true, reading: { pulama: "moved", lit: true, keeper: "lei" }, keeper: { to, closure }, leiSpend: true, leiStands: true });
    expect((await riteKukulu(t.ports, {})).code).toBe(0);
    expect(t.calls.filter((c) => c.startsWith("keeper-lei-spend"))).toEqual([]);
    expect(t.calls).toContain(`raise ${HEAD}`);
  });

  it("RED (lei-wright): one lei strung once restands the whole house across a closure move with no terminal: a lei read the vessel held behind another act reads once more at its point of use, licenses the successor, spends the rite's return and lands a tessera per face; CONTROL: a first read that answers reads once", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const keeperLei = { tty: false, reading: { pulama: "moved" as const, lit: true, keeper: "lei" as const }, keeper: { to, closure }, leiSpend: true };
    const f = fakes({ ...keeperLei, leiStands: [null, true] });
    const out = await riteKukulu(f.ports, {});
    const offer = `rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE, keeperTo: to, keeperNext: closure })}`;
    expect(f.calls).toEqual(["checkout", "checkout", STAGE, `keeper-lei-spend ${HEAD} main`, BEGIN, "keeper-stand", offer, `raise ${HEAD} keeper-to=${to}`, LAND]);
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, tesserae: [{ face: "h0", tessera: TESSERA }] } });
    expect(f.leiReads).toEqual(["main", "main"]);
    expect(f.said.join("\n")).toMatch(/the kukulu lei on main answered no reading before the image step; the rite reads it once more here[\s\S]*the kukulu lei on main stands with a return left[\s\S]*the living fire passes with no route/);
    expect(f.said.join("\n")).not.toMatch(/reads your route on a terminal/);
    const once = fakes({ ...keeperLei, leiStands: true });
    expect((await riteKukulu(once.ports, {})).code).toBe(0);
    expect(once.leiReads).toEqual(["main"]);
  });

  it("RED (lei-wright): a kukulu lei that answers no reading twice stops the rite by name, asks no route and no hand, and moves nothing; CONTROL: with no vessel standing to read it, or with no lei read at all, the light's own line stands", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const keeperLei = { tty: false, reading: { pulama: "moved" as const, lit: true, keeper: "lei" as const }, keeper: { to, closure }, leiSpend: true };
    const f = fakes({ ...keeperLei, leiStands: null });
    const out = await riteKukulu(f.ports, {});
    expect(out).toEqual({ code: 1, data: { rite: "kukulu", branch: "main", head: HEAD, begun: false, stopped: "lei", refusal: LEI_UNREAD_REFUSAL } });
    expect(f.leiReads).toEqual(["main", "main"]);
    expect(f.calls).toEqual(["checkout", "checkout", STAGE]);
    expect(f.said.join("\n")).toMatch(/the kukulu lei on main answered no reading twice[\s\S]*licenses no successor and asks no route[\s\S]*nothing spent; read it with `lares lei show rite=kukulu branch=main`, then run `lares rite kukulu` again from this seat/);
    expect(f.said.join("\n")).not.toMatch(/your hand|reads your route/);
    const down = fakes({ ...keeperLei, reading: { ...keeperLei.reading, vessel: "down" as const }, leiStands: null });
    expect(await riteKukulu(down.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", hand: "lares rite kukulu" } });
    expect(down.leiReads).toEqual(["main"]);
    const unported = fakes(keeperLei);
    expect(await riteKukulu(unported.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", hand: "lares rite kukulu" } });
    expect(unported.said.join("\n")).toMatch(/its light reads your route on a terminal/);
  });

  it("RED (custody-cure): a kukulu lei that answers no reading twice under a hoʻāla lei holding a return raises by the hoʻāla lei: no successor licensed, no stop, no hand", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const f = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "lei", hoala: true }, keeper: { to, closure }, leiSpend: true, leiStands: null });
    const out = await riteKukulu(f.ports, {});
    expect(out.code, f.said.join("\n")).toBe(0);
    expect(f.leiReads).toEqual(["main", "main"]);
    expect(f.calls).toContain(`raise ${HEAD}`);
    expect(f.calls.some((c) => c.startsWith("keeper-lei-spend"))).toBe(false);
    expect(f.said.join("\n")).toMatch(/answered no reading twice[\s\S]*the kukulu lei's keeper half holds a return, so the rite licenses no successor and the keeper wakes by that half/);
    expect(out.data).not.toHaveProperty("refusal");
  });

  it("RED (custody-cure): a stop then a rite with no terminal (no vessel standing, a lit keeper, the new image unadmitted and no offer carrying it) admits by the hoʻāla lei BEFORE the raise; a refused admit stops before the raise; CONTROL: an admitted image or a carrying offer asks no admit", async () => {
    const STOPPED = { ...LIT, vessel: "down" as const, hoala: true };
    const f = fakes({ tty: false, reading: STOPPED, admitByLei: true });
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 0, data: { begun: false, raised: true } });
    expect(f.calls).toEqual(["checkout", STAGE, "admit-by-lei", `raise ${HEAD}`]);
    expect(f.said.join("\n")).toMatch(/the kukulu lei's keeper half admitted the image of aaaaaaaaaaaa before the raise/);
    const no = fakes({ tty: false, reading: STOPPED, admitByLei: false });
    expect(await riteKukulu(no.ports, {})).toMatchObject({ code: 1, data: { begun: false, stopped: "admit", refusal: ADMIT_REFUSED } });
    expect(no.calls).toEqual(["checkout", STAGE, "admit-by-lei"]);
    expect(no.said.join("\n")).toMatch(/a raise would stand the vessel locked[\s\S]*lares pulama admit/);
    for (const reading of [{ ...STOPPED, admitted: true }, { ...STOPPED, offer: true }]) {
      const g = fakes({ tty: false, reading, admitByLei: true });
      expect(await riteKukulu(g.ports, {})).toMatchObject({ code: 0, data: { begun: false, raised: true } });
      expect(g.calls).not.toContain("admit-by-lei");
    }
  });

  it("RED (lei-wright): returns spent stops the rite naming the re-string as the hand's one act, and nothing lights; an unstrung lei refuses the next rite the same way (revoke wins: a read after the unstring licenses nothing); CONTROL: a seat no lei ever served keeps the terminal ask beside the string", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const keeperLei = { tty: false, reading: { pulama: "moved" as const, lit: true, keeper: "lei" as const }, keeper: { to, closure }, leiSpend: true };
    const kui = `lares lei kui rite=kukulu branch=main returns=${KUKULU_LEI_RETURNS} all=true`;
    const untouched = (g: ReturnType<typeof fakes>) => g.calls.filter((c) => c.startsWith("keeper-lei-spend") || c === "keeper-stand" || c.startsWith("rite-") || c.startsWith("raise"));
    const spent = fakes({ ...keeperLei, leiStands: "returns-spent" });
    expect(await riteKukulu(spent.ports, {})).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, lei: "returns-spent", begun: false, awaits: "hand", hand: kui, why: expect.stringContaining("stands with no return left") } });
    expect(untouched(spent)).toEqual([]);
    expect(spent.said.join("\n")).toMatch(/the kukulu lei on main stands with no return left, so no successor takes the living fire and nothing lights; one route on a terminal strings more, and the next `lares rite kukulu` from this seat then restands with no route; the house stands as it stood, the image waits built, and nothing spent; your hand: lares lei kui rite=kukulu branch=main returns=\d+ all=true on a terminal/);
    expect(spent.said.join("\n")).not.toMatch(/its light reads your route/);
    // THE UNSTRING WINS OVER A RETURN A RACING READ SAW: the first read saw the lei standing (never asked again), the hand
    // unstrung it, and the next rite reads it unstrung; and a rite whose own second read lands after the unstring licenses nothing.
    for (const leiStands of ["unstrung", [null, "unstrung"]] as const) {
      const gone = fakes({ ...keeperLei, leiStands: leiStands as string | ReadonlyArray<string | null> });
      expect(await riteKukulu(gone.ports, {}), String(leiStands)).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", lei: "unstrung", hand: kui } });
      expect(untouched(gone), String(leiStands)).toEqual([]);
      expect(gone.said.join("\n"), String(leiStands)).toMatch(/no kukulu lei stands on main \(unstrung\), so no successor takes the living fire and nothing lights; a fresh lei restrings the line: lares lei kui rite=kukulu branch=main/);
    }
    const never = fakes({ ...keeperLei, leiStands: "absent" });
    expect(await riteKukulu(never.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", lei: "absent", hand: kui } });
    expect(untouched(never)).toEqual([]);
    // No keeper lei path (the pūlama offers none: a hand's own successor, or its floor off): the terminal ask stands as it stood.
    const off = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: null }, keeper: { to, closure }, leiSpend: true, leiStands: "absent" });
    expect(await riteKukulu(off.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", hand: "lares rite kukulu" } });
    expect(off.said.join("\n")).toMatch(/its light reads your route on a terminal, which this seat holds none of/);
  });

  it("RED (lei-wright): a guard that refuses the licensed successor names its own cure from this seat, never a lei the line already holds", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    const refused = fakes({ tty: false, reading: { pulama: "moved", lit: true, keeper: "lei" }, keeper: { to, closure }, leiSpend: false, leiStands: true });
    expect(await riteKukulu(refused.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand", lei: "guard-refused", hand: "lares rite kukulu" } });
    expect(refused.said.join("\n")).toMatch(/the kukulu lei on main holds a return, and a guard refused the successor it licenses \(the lines above name the guard and its cure\): cure it and run `lares rite kukulu` again from this seat/);
    expect(refused.said.join("\n")).not.toMatch(/a kukulu lei with returns left on the line licenses that commit itself/);
  });

  it("RED: a successor that stands no key leaves the rite with no keeper move: the offer names none and the raise carries none (it relights struck)", async () => {
    const f = fakes({ tty: true, reading: { pulama: "moved", lit: true, keeper: "vests" }, keeper: null });
    expect((await riteKukulu(f.ports, {})).code).toBe(0);
    expect(f.calls).toEqual(["checkout", STAGE, BEGIN, "keeper-stand", OFFER, `raise ${HEAD}`, LAND]);
    expect(f.said.join("\n")).toMatch(/no successor keeper stood beside the lit one/);
  });

  it("RED: no lei and an image the pūlama never admitted, with no terminal, stops before the raise and names the hand act; CONTROL: an admission, or an offer resting from an earlier run, raises with no route", async () => {
    const f = fakes({ tty: false, begin: ABSENT, reading: LIT });
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 0, data: { begun: false, awaits: "hand" } });
    expect(f.calls.some((c) => c.startsWith("raise"))).toBe(false);
    expect(f.said.join("\n")).toMatch(/has not admitted the image of aaaaaaaaaaaa, no kukulu lei carries it[\s\S]*lares lei kui rite=kukulu branch=main/);
    for (const reading of [{ ...LIT, admitted: true }, { ...LIT, offer: true }]) {
      const g = fakes({ tty: false, begin: ABSENT, reading });
      expect(await riteKukulu(g.ports, {})).toMatchObject({ code: 0, data: { begun: false, raised: true } });
    }
  });

  it("RED: a quiet day (the vessel already runs the image, the pūlama lit) spends no lei: no begin, and the restand only tops up the unlock and the face", async () => {
    const f = fakes({ tty: false, reading: { ...LIT, current: true } });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, `raise ${HEAD}`]);
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, begun: false, quiet: true } });
    expect(f.said.join("\n")).toMatch(/the vessel already runs the image of aaaaaaaaaaaa; no rite spends a return/);
  });

  it("RED: with no vessel standing no rite begins, and the raise reads what rests; a pūlama that reads unknown stops before anything spends", async () => {
    const f = fakes({ reading: { vessel: "down" } });
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 0, data: { begun: false, raised: true } });
    expect(f.calls).toEqual(["checkout", STAGE, `raise ${HEAD}`]);
    const u = fakes({ reading: { pulama: "unread" } });
    expect(await riteKukulu(u.ports, {})).toMatchObject({ code: 1, data: { stopped: "pulama", refusal: "kukulu-pulama-unread" } });
    expect(u.calls).toEqual(["checkout", STAGE]);
  });
});

/** THE PRE-RITE READING'S TABLE (course pulama-unblur), shared with tools/lares-container.test.mjs, which reads the shim's line. */
type HandEntry = { name: string; facts: Partial<HandFacts> & Pick<HandFacts, "pulama" | "lit" | "lei">; line: string };
const HAND_TABLE = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures", "kukulu-hand.json"), "utf8")) as { entries: HandEntry[] };
const handFacts = (f: HandEntry["facts"]): HandFacts => ({ vessel: "standing", current: false, admitted: false, offer: false, keeper: null, ...f });

describe("the closure speaks: a pre-rite reading names whether the kūkulu needs a hand", () => {
  it("RED: each entry of the shared table reads its one line", () => {
    for (const entry of HAND_TABLE.entries) expect(kukuluHand(handFacts(entry.facts)), entry.name).toBe(entry.line);
  });

  it("RED (the reading never disagrees with the rite): with no terminal, an entry that reads alone raises the house, an entry that needs a hand stops before the raise, and an entry that reads unknown stops on the pūlama", async () => {
    const to = "c".repeat(64), closure = "sha256:" + "9".repeat(64);
    for (const entry of HAND_TABLE.entries) {
      const facts = handFacts(entry.facts);
      const begin: RiteVerbAnswer | undefined = facts.lei === true ? undefined : facts.lei === "returns-spent" ? { ok: false, code: "lei-returns-spent", message: "spent" } : ABSENT;
      const f = fakes({
        tty: false, keeper: { to, closure }, leiSpend: true, ...(begin === undefined ? {} : { begin }), leiStands: facts.lei,
        reading: { pulama: facts.pulama === "level" ? "closure-level" : facts.pulama, lit: facts.lit, keeper: (facts.keeper ?? null) as NonNullable<StandReading["keeper"]> | null, vessel: facts.vessel, current: facts.current, admitted: facts.admitted, offer: facts.offer },
      });
      // THE SYNC the rite reads first answers as syncCheckout would over the same reading: a stop refuses, a stand or a fast-forward goes on.
      const sync = facts.sync;
      if (sync !== undefined) Object.assign(f.ports, { sync: async () => ({ ok: syncPlan(sync).act !== "stop", line: syncPlan(sync).act }) });
      const out = await riteKukulu(f.ports, {});
      const raised = f.calls.some((c) => c.startsWith("raise"));
      // A lei that answered no read stops the keeper lei's path by name (asked twice, route unasked); elsewhere it leaves the rite
      // to the begin's own answer, which the reading never saw, so the entry names no verdict.
      if (entry.line.startsWith("reads unknown: the kukulu lei")) {
        if (facts.pulama === "moved") { expect(out, entry.name).toMatchObject({ code: 1, data: { refusal: LEI_UNREAD_REFUSAL } }); expect(raised, entry.name).toBe(false); }
        continue;
      }
      if (entry.line.startsWith("reads unknown")) expect(out.data, entry.name).toMatchObject({ refusal: "kukulu-pulama-unread" });
      else if (entry.line.startsWith("needs your hand")) expect(raised, `${entry.name}: ${f.said.join(" | ")}`).toBe(false);
      else {
        expect(raised && out.code === 0, `${entry.name}: ${f.said.join(" | ")}`).toBe(true);
        if (entry.line.startsWith("keeper vests")) expect(f.calls, entry.name).toContain(`raise ${HEAD} keeper-to=${to}`);
        if (entry.line === "keeper vests under the standing lei") expect(f.calls, entry.name).toContain(`keeper-lei-spend ${HEAD} main`);
      }
    }
  });
});

describe("kukulu-fast-forwards-the-checkout", () => {
  it("RED: a sync that stops ends the rite before the image; CONTROL: one that goes on says its line and the walk follows", async () => {
    const f = fakes();
    const stop = await riteKukulu({ ...f.ports, sync: async () => { f.calls.push("sync"); return { ok: false, line: "main and origin/main diverged (1 ahead, 2 behind)" }; } }, {});
    expect(f.calls).toEqual(["sync"]);
    expect(stop).toMatchObject({ code: 1, data: { stopped: "checkout", refusal: "kukulu-checkout-stops" } });
    expect(f.said).toContain("kūkulu: main and origin/main diverged (1 ahead, 2 behind)");
    const g = fakes();
    await riteKukulu({ ...g.ports, sync: async () => { g.calls.push("sync"); return { ok: true, line: "main fast-forwarded" }; } }, {});
    expect(g.calls.slice(0, 3)).toEqual(["sync", "checkout", STAGE]);
  });

  it("RED: the plan fast-forwards only a clean branch behind its upstream; a dirty tree behind, a diverged branch, or a detached head stops by name; level, ahead or no upstream builds the head", () => {
    const at = (s: Partial<Parameters<typeof syncPlan>[0]>) => syncPlan({ branch: "main", upstream: "origin/main", ahead: 0, behind: 0, dirty: false, ...s });
    expect(at({ behind: 3 })).toEqual({ act: "fast-forward" });
    expect(at({ behind: 3, dirty: true })).toMatchObject({ act: "stop", line: expect.stringMatching(/3 behind origin\/main beside uncommitted changes/) });
    expect(at({ behind: 2, ahead: 1 })).toMatchObject({ act: "stop", line: expect.stringMatching(/diverged \(1 ahead, 2 behind\)/) });
    expect(at({ branch: "HEAD" })).toMatchObject({ act: "stop", line: expect.stringMatching(/detached head/) });
    expect(at({})).toMatchObject({ act: "stand", line: "main stands level with origin/main" });
    expect(at({ dirty: true })).toMatchObject({ act: "stand" });
    expect(at({ ahead: 2 })).toMatchObject({ act: "stand" });
    expect(at({ upstream: null })).toMatchObject({ act: "stand", line: expect.stringMatching(/follows no upstream/) });
  });

  describe("the live fast-forward, against scratch repos", () => {
    const scratch: string[] = [];
    afterEach(() => { for (const d of scratch.splice(0)) rmSync(d, { recursive: true, force: true }); });
    const git = (cwd: string, ...a: string[]) => spawnSync("git", ["-C", cwd, "-c", "user.name=t", "-c", "user.email=t@t", ...a], { encoding: "utf8" });
    /** An upstream repo with one commit, a clone tracking it, and a second commit landed upstream after the clone. */
    const behind = (): { up: string; clone: string } => {
      const root = mkdtempSync("/tmp/lares-kukulu-sync-"); scratch.push(root);
      const up = join(root, "up"), clone = join(root, "clone");
      mkdirSync(up); git(up, "init", "-q", "-b", "main"); writeFileSync(join(up, "a.txt"), "1\n"); git(up, "add", "."); git(up, "commit", "-qm", "one");
      spawnSync("git", ["clone", "-q", up, clone]);
      writeFileSync(join(up, "a.txt"), "2\n"); git(up, "commit", "-qam", "two");
      return { up, clone };
    };
    const head = (dir: string) => git(dir, "rev-parse", "HEAD").stdout.trim();

    it("RED: a clean clone behind its upstream fast-forwards to it, on its own branch", async () => {
      const { up, clone } = behind();
      const out = await syncCheckout(clone);
      expect(out.ok).toBe(true);
      expect(out.line).toMatch(/main fast-forwarded 1 commit\(s\) from origin\/main/);
      expect(head(clone)).toBe(head(up));
      expect(git(clone, "rev-parse", "--abbrev-ref", "HEAD").stdout.trim()).toBe("main");
    });

    it("RED: a clone behind whose only edit rests on a file the fast-forward never touches fast-forwards and keeps the edit", async () => {
      const root = mkdtempSync(join(tmpdir(), "kukulu-untouched-"));
      const up = join(root, "up"), clone = join(root, "clone");
      mkdirSync(up); git(up, "init", "-q", "-b", "main");
      writeFileSync(join(up, "a.txt"), "1\n"); writeFileSync(join(up, "seat.json"), "{}\n"); git(up, "add", "."); git(up, "commit", "-qm", "one");
      spawnSync("git", ["clone", "-q", up, clone]);
      writeFileSync(join(up, "a.txt"), "2\n"); git(up, "commit", "-qam", "two");
      writeFileSync(join(clone, "seat.json"), "{\"mine\":true}\n");
      const out = await syncCheckout(clone);
      expect(out).toMatchObject({ ok: true, line: expect.stringMatching(/seat\.json[\s\S]*untouched[\s\S]*fast-forwarded 1 commit/) });
      expect(head(clone)).toBe(head(up));
      expect(readFileSync(join(clone, "seat.json"), "utf8")).toBe("{\"mine\":true}\n");
    });

    it("RED: a dirty clone behind stops and moves nothing; a diverged clone stops; a detached head stops", async () => {
      const dirty = behind();
      const was = head(dirty.clone);
      writeFileSync(join(dirty.clone, "a.txt"), "local\n");
      const d = await syncCheckout(dirty.clone);
      expect(d).toMatchObject({ ok: false, line: expect.stringMatching(/beside uncommitted changes[\s\S]*nothing moved/) });
      expect(head(dirty.clone)).toBe(was);
      const div = behind();
      writeFileSync(join(div.clone, "b.txt"), "x\n"); git(div.clone, "add", "."); git(div.clone, "commit", "-qm", "mine");
      expect(await syncCheckout(div.clone)).toMatchObject({ ok: false, line: expect.stringMatching(/diverged \(1 ahead, 1 behind\)/) });
      const det = behind();
      git(det.clone, "checkout", "-q", "--detach");
      expect(await syncCheckout(det.clone)).toMatchObject({ ok: false, line: expect.stringMatching(/detached head/) });
    });

    it("RED: a change the upstream already carries stops nothing; beside one byte of its own, everything stays as it stood", async () => {
      const same = behind();
      writeFileSync(join(same.clone, "a.txt"), "2\n");
      const out = await syncCheckout(same.clone);
      expect(out).toMatchObject({ ok: true, line: expect.stringMatching(/a\.txt already read as origin\/main carries it; main fast-forwarded 1/) });
      expect(head(same.clone)).toBe(head(same.up));
      expect(git(same.clone, "status", "--porcelain").stdout).toBe("");
      const own = behind();
      writeFileSync(join(own.up, "b.txt"), "up\n"); git(own.up, "add", "."); git(own.up, "commit", "-qm", "three");
      const mixed = behind();
      writeFileSync(join(mixed.clone, "a.txt"), "2\n"); git(mixed.clone, "add", "a.txt");
      expect((await syncCheckout(mixed.clone)).ok).toBe(false);
      expect(git(mixed.clone, "diff", "--cached", "--name-only").stdout.trim()).toBe("a.txt");
      writeFileSync(join(own.clone, "a.txt"), "2, and mine\n");
      expect((await syncCheckout(own.clone)).ok).toBe(false);
      expect(readFileSync(join(own.clone, "a.txt"), "utf8")).toBe("2, and mine\n");
    });

    const fileAllowed = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "protocol.file.allow", GIT_CONFIG_VALUE_0: "always" };
    const withFileAllowed = async (run: () => Promise<void>): Promise<void> => {
      Object.assign(process.env, fileAllowed);
      try { await run(); } finally { for (const k of Object.keys(fileAllowed)) delete process.env[k]; }
    };
    /** A superproject with one submodule, cloned; then upstream moves the submodule's pin one commit on. */
    const pinned = (): { clone: string; was: string; now: string } => {
      const root = mkdtempSync("/tmp/lares-kukulu-pin-"); scratch.push(root);
      const sub = join(root, "sub"), up = join(root, "up"), clone = join(root, "clone");
      mkdirSync(sub); git(sub, "init", "-q", "-b", "main"); writeFileSync(join(sub, "s.txt"), "1\n"); git(sub, "add", "."); git(sub, "commit", "-qm", "s1");
      mkdirSync(up); git(up, "init", "-q", "-b", "main"); writeFileSync(join(up, "a.txt"), "1\n"); git(up, "add", "."); git(up, "commit", "-qm", "one");
      git(up, "submodule", "add", "-q", sub, "vendor"); git(up, "commit", "-qm", "pin");
      spawnSync("git", ["clone", "-q", "--recurse-submodules", up, clone], { env: process.env });
      const was = head(join(clone, "vendor"));
      writeFileSync(join(sub, "s.txt"), "2\n"); git(sub, "commit", "-qam", "s2");
      git(join(up, "vendor"), "pull", "-q"); git(up, "commit", "-qam", "move the pin");
      return { clone, was, now: head(join(up, "vendor")) };
    };

    it("RED: after the fast-forward each submodule sits at the commit the superproject records, and the line names it from..to; already current with a pin that differs, the same", () => withFileAllowed(async () => {
      const p = pinned();
      const out = await syncCheckout(p.clone);
      expect(out.ok).toBe(true);
      expect(head(join(p.clone, "vendor"))).toBe(p.now);
      expect(out.line).toContain(`vendor ${p.was.slice(0, 12)}..${p.now.slice(0, 12)}`);
      git(join(p.clone, "vendor"), "checkout", "-q", p.was);
      const again = await syncCheckout(p.clone);
      expect(again.ok).toBe(true);
      expect(head(join(p.clone, "vendor"))).toBe(p.now);
      expect(again.line).toContain(`vendor ${p.was.slice(0, 12)}..${p.now.slice(0, 12)}`);
    }));

    it("RED: a submodule whose pin did not move but holds local or untracked work is named in the answer, never blocks and never discards; CONTROL: a clean one is not named", () => withFileAllowed(async () => {
      const p = pinned();
      expect((await syncCheckout(p.clone)).ok).toBe(true);
      const sub = join(p.clone, "vendor");
      const clean = await syncCheckout(p.clone);
      expect(clean.ok).toBe(true);
      expect(clean.line).not.toMatch(/vendor/);
      writeFileSync(join(sub, "s.txt"), "mine\n");
      writeFileSync(join(sub, "new.txt"), "mine\n");
      const out = await syncCheckout(p.clone);
      expect(out.ok).toBe(true);
      expect(out.line).toMatch(/submodule vendor holds local or untracked changes at its pin/);
      expect(out.line).not.toContain("\n");
      expect(head(sub)).toBe(p.now);
      expect(readFileSync(join(sub, "s.txt"), "utf8")).toBe("mine\n");
      expect(readFileSync(join(sub, "new.txt"), "utf8")).toBe("mine\n");
    }));

    it("RED: a submodule with local or untracked changes stops the rite with one line naming it, and its work stays", () => withFileAllowed(async () => {
      for (const touch of [(d: string) => writeFileSync(join(d, "s.txt"), "mine\n"), (d: string) => writeFileSync(join(d, "new.txt"), "mine\n")]) {
        const p = pinned();
        touch(join(p.clone, "vendor"));
        const out = await syncCheckout(p.clone);
        expect(out.ok).toBe(false);
        expect(out.line).toMatch(/submodule vendor/);
        expect(out.line).not.toContain("\n");
        expect(head(join(p.clone, "vendor"))).toBe(p.was);
        expect(git(join(p.clone, "vendor"), "status", "--porcelain").stdout).not.toBe("");
      }
    }));
  });
});

describe("kukulu-rolls-back", () => {
  it("RED: `--rollback` alone stages the image that ran before, never syncs the checkout, and the rite runs at that image's revision; `--rollback <rev>` stages that revision", async () => {
    const OLD = "b".repeat(40);
    const f = fakes({ reading: { revision: OLD, how: "kept" } });
    const out = await riteKukulu({ ...f.ports, sync: async () => { f.calls.push("sync"); return { ok: true, line: "x" }; }, seedOffer: async () => { f.calls.push("seed"); return null; } }, { rollback: true });
    expect(f.calls).toEqual(["checkout", `stage ${JSON.stringify({ prior: true })}`, `rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: OLD, image: IMAGE })}`, `rite-offer ${JSON.stringify({ branch: "main", head: OLD, image: IMAGE })}`, `raise ${OLD}`, `rite-land ${JSON.stringify({ tessera: TESSERA, head: OLD, image: IMAGE, face: 0 })}`]);
    expect(out).toMatchObject({ code: 0, data: { head: OLD, rollback: true, par: true } });
    const g = fakes({ reading: { revision: OLD } });
    await riteKukulu(g.ports, { rollback: "bbbbbbbbbbbb" });
    expect(g.calls[1]).toBe(`stage ${JSON.stringify({ at: "bbbbbbbbbbbb" })}`);
  });

  it("RED: `rollback=` reads empty as the image that ran before and with a word as that revision; a word that names no revision refuses by usage; CONTROL: absent, the rite runs forward", () => {
    const of = (...line: string[]) => rollbackOf(parseArgs(["rite", "kukulu", ...line]));
    expect(of("rollback=", "face=0")).toEqual({ rollback: true });
    expect(of("rollback=0123456789ab")).toEqual({ rollback: "0123456789ab" });
    expect(of("rollback=")).toEqual({ rollback: true });
    expect(of()).toEqual({});
    expect(() => of("rollback=-x")).toThrow(RiteUsage);
  });
});

describe("a spent lei offers its refill inline", () => {
  const spent: RiteVerbAnswer = { ok: false, code: "lei-returns-spent", message: "this lei's returns ran out; a fresh lei restrings it" };
  it("RED: a begin stopped on a spent kukulu lei strings the refill the port offers and begins again; unstrung, it keeps the refusal and names the plain line (no cid)", async () => {
    const f = fakes();
    let begins = 0;
    const entry = f.ports.entry;
    const refilled: unknown[] = [];
    const ports: RitePorts = { ...f.ports, entry: async (verb, args) => (verb === "rite-begin" && begins++ === 0 ? spent : entry(verb, { ...args })), refill: async (req) => { refilled.push(req); return { strung: true, remedy: "x" }; } };
    expect((await riteKukulu(ports, { face: 0 })).code).toBe(0);
    expect(refilled).toEqual([{ rite: "kukulu", branch: "main", face: 0 }]);
    const g = fakes({ begin: spent });
    const out = await riteKukulu({ ...g.ports, refill: async () => ({ strung: false, remedy: "lares lei kui rite=kukulu branch=main returns=3 all=true" }) }, {});
    expect(out).toMatchObject({ code: 1, data: { begun: false, refusal: "lei-returns-spent" } });
    expect(g.said.join("\n")).toContain("string more by hand: lares lei kui rite=kukulu branch=main returns=3 all=true");
    expect(g.said.join("\n")).not.toMatch(/[0-9a-f]{64}/);
  });

  it("RED: the live refill asks only a real terminal, names the spent lei's returns, runs `lei kui` with them and no cid on a yes; a pipe is asked nothing and reads the plain line", async () => {
    const asks: string[] = [], ran: string[][] = [];
    const req = { rite: "keep", branch: "house-backup", face: 0 } as const;
    const tty = hostRefill(async (q) => { asks.push(q); return true; }, async (argv) => { ran.push([...argv]); return 0; }, () => true, async () => 6);
    expect(await tty(req)).toEqual({ strung: true, remedy: "lares lei kui rite=keep branch=house-backup returns=6 face=0" });
    expect(asks).toEqual(["the keep lei for house-backup is spent; string 6 more under your route?"]);
    expect(ran).toEqual([["lei", "kui", "rite=keep", "branch=house-backup", "returns=6", "face=0"]]);
    asks.length = 0; ran.length = 0;
    const pipe = hostRefill(async (q) => { asks.push(q); return true; }, async (argv) => { ran.push([...argv]); return 0; }, () => false, async () => 6);
    expect(await pipe(req)).toEqual({ strung: false, remedy: "lares lei kui rite=keep branch=house-backup returns=6 face=0" });
    expect([asks, ran]).toEqual([[], []]);
    const no = hostRefill(async () => false, async () => 0, () => true, async () => 6);
    expect((await no(req)).strung).toBe(false);
  });
});

describe("kukulu reads its lei first", () => {
  it("RED: no kukulu lei on the line reads FIRST, before the fetch, the image step and the seed, and the offer strings one on a yes; the begin then runs", async () => {
    const f = fakes();
    const refilled: unknown[] = [];
    const ports: RitePorts = {
      ...f.ports,
      sync: async () => { f.calls.push("sync"); return { ok: true, line: "main stands at origin/main" }; },
      seedOffer: async () => { f.calls.push("seed"); return null; },
      leiStands: async (branch) => { f.calls.push(`lei ${branch}`); return false; },
      refill: async (req) => { f.calls.push("string"); refilled.push(req); return { strung: true, remedy: "x" }; },
    };
    expect((await riteKukulu(ports, {})).code).toBe(0);
    expect(f.calls.slice(0, 6)).toEqual(["checkout", "lei main", "string", "sync", "checkout", STAGE]);
    expect(refilled).toEqual([{ rite: "kukulu", branch: "main", absent: true, returns: KUKULU_LEI_RETURNS, all: true }]);
    expect(f.calls).toContain(BEGIN);
  });

  it("a lei that stands asks nothing; a declined offer names the plain line up front and the restand goes on as before", async () => {
    const f = fakes();
    await riteKukulu({ ...f.ports, leiStands: async () => true, refill: async () => { f.calls.push("string"); return { strung: true, remedy: "x" }; } }, {});
    expect(f.calls).not.toContain("string");
    const g = fakes();
    await riteKukulu({ ...g.ports, leiStands: async () => false, refill: async () => ({ strung: false, remedy: "lares lei kui rite=kukulu branch=main returns=6 all=true" }) }, {});
    expect(g.said[0]).toMatch(/no kukulu lei stands on main/);
    expect(g.said[0]).toContain("lares lei kui rite=kukulu branch=main returns=6 all=true");
  });

  it("RED: only an absent lei offers a stringing; a spent lei waits for the begin's refill, and a fork or ward refusal names its own clearing line", async () => {
    const run = async (reading: boolean | string | null) => {
      const f = fakes();
      const offered: unknown[] = [];
      await riteKukulu({ ...f.ports, leiStands: async () => reading, refill: async (req) => { if (req.absent === true) offered.push(req); return { strung: false, remedy: "r" }; } }, {});
      return { f, offered: offered.length };
    };
    expect((await run("absent")).offered).toBe(1);
    const spent = await run("returns-spent");
    expect(spent.offered).toBe(0);
    expect(spent.f.said.filter((l) => /stands not/.test(l))).toEqual([]);
    const forked = await run("forked");
    expect(forked.offered).toBe(0);
    expect(forked.f.said[0]).toMatch(/stands not \(forked\).*lares lei kui rite=kukulu branch=main returns=\d+ all=true/);
    const ward = await run("ward-act-uncosigned");
    expect(ward.offered).toBe(0);
    expect(ward.f.said[0]).toMatch(/stands not \(ward-act-uncosigned\).*lares lei show rite=kukulu branch=main/);
    for (const r of ["unstrung", "returned", "head-mismatch"]) expect((await run(r)).f.said[0]).toContain("a fresh lei restrings the line");
  });

  it("the host reads `lei show` into the refusal code it carries: absent only where every face reads absent, a standing lei with no return left as spent", () => {
    expect(leiReading({ lei: { standing: true, returnsLeft: 2 } })).toBe(true);
    expect(leiReading({ lei: { standing: false, refusal: "absent" } })).toBe("absent");
    expect(leiReading({ lei: { standing: false, refusal: "returns-spent" } })).toBe("returns-spent");
    expect(leiReading({ lei: { standing: true, returnsLeft: 0 } })).toBe("returns-spent");
    expect(leiReading({ lei: { standing: false, refusal: "forked" } })).toBe("forked");
    expect(leiReading({ lei: { standing: false, refusal: "ward-act-uncosigned" } })).toBe("ward-act-uncosigned");
    expect(leiReading({ faces: [{ lei: { standing: false, refusal: "absent" } }, { lei: { standing: false, refusal: "absent" } }] })).toBe("absent");
    expect(leiReading({ faces: [{ lei: { standing: false, refusal: "absent" } }, { lei: { standing: false, refusal: "forked" } }] })).toBe("forked");
    expect(leiReading({ faces: [{ lei: { standing: false, refusal: "absent" } }, { lei: { standing: true, returnsLeft: 1 } }] })).toBe(true);
    expect(leiReading({ lei: { standing: false } })).toBeNull();
    expect(leiReading({})).toBeNull();
  });

  it("the live offer for an absent lei asks a real terminal to string one under this passphrase, per lit face, and runs `lei kui --all`", async () => {
    const asks: string[] = [], ran: string[][] = [];
    const tty = hostRefill(async (q) => { asks.push(q); return true; }, async (argv) => { ran.push([...argv]); return 0; }, () => true, async () => null);
    expect((await tty({ rite: "kukulu", branch: "main", absent: true, returns: 6, all: true })).strung).toBe(true);
    expect(asks).toEqual(["no kukulu lei stands on main; string a kukulu lei (6 returns per lit face) under this passphrase?"]);
    expect(ran).toEqual([["lei", "kui", "rite=kukulu", "branch=main", "returns=6", "all=true"]]);
  });
});

describe("the vessel that stands locked lands later", () => {
  it("RED: a landing the locked vessel refuses ends the rite clean, names the unlock and the landing still owed, and reads no par", async () => {
    const f = fakes({ land: { ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" } });
    const out = await riteKukulu(f.ports, {});
    // vulcan.lands.its-faces: the answer names each owed half in the rite's own words, so a hand outside it lands exactly those.
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, tesserae: [{ face: "h0", tessera: TESSERA }], begun: true, landed: false, awaits: "unlock", owed: [{ face: "h0", tessera: TESSERA, head: HEAD, image: IMAGE, ordinal: 0 }] } });
    expect(f.said.join("\n")).toMatch(new RegExp(`lares wear[\\s\\S]*lares rite land tessera=${TESSERA} head=${HEAD} image=${IMAGE} face=0`));
    const unadmitted = fakes({ reading: LIT, land: { ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" } });
    await riteKukulu(unadmitted.ports, {});
    expect(unadmitted.said.join("\n")).toMatch(/lares rite hoala[\s\S]*lares rite land/);
  });

  it("RED vulcan.keeps.the-rite-whole: the raise carries the digest the begun halves bind, so the shim stands that image or stops before anything moves; CONTROL: a stage that read no digest names none", async () => {
    const f = fakes();
    const digests: Array<string | undefined> = [];
    f.ports.raise = async (_rev, _keeper, digest) => { digests.push(digest); return 0; };
    await riteKukulu(f.ports, {});
    expect(digests).toEqual([IMAGE]);
    const none = fakes({ reading: { image: "" } });
    const nd: Array<string | undefined> = [];
    none.ports.raise = async (_rev, _keeper, digest) => { nd.push(digest); return 0; };
    await riteKukulu(none.ports, {});
    expect(nd.every((d) => d === undefined)).toBe(true);
  });
  it("RED F4: after a tag move the locked vessel's owed landing names the begun half's head and image, never the image that runs (which refuses `rite-land-differs`), and says the tag moved", async () => {
    const f = fakes({ land: { ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" } });
    f.ports.ranImage = async () => "sha256:" + "d2".repeat(32);
    await riteKukulu(f.ports, {});
    const said = f.said.join("\n");
    expect(said).toMatch(new RegExp(`lares rite land tessera=${TESSERA} head=${HEAD} image=${IMAGE} face=0`));
    expect(said).not.toMatch(/lares rite land [^\n]*image=sha256:(d2)+/);
  });

  it("RED: any other landing refusal ends the rite red under its own code", async () => {
    const out = await riteKukulu(fakes({ land: { ok: false, code: "rite-begun-absent", message: "rite-begun-absent: none" } }).ports, {});
    expect(out).toMatchObject({ code: 1, data: { landed: false, refusal: "rite-begun-absent" } });
    expect(out.data["owed"]).toEqual([{ face: "h0", tessera: TESSERA, head: HEAD, image: IMAGE, ordinal: 0 }]);
  });
});

describe("lares rite plans one store entry per vessel sub-verb", () => {
  it("begin names its rite, branch and head and no tree; land names its tessera and head; receipts names nothing", () => {
    expect(plan("begin", "rite=kukulu", "branch=main", `head=${HEAD}`)).toEqual({ verb: "rite-begin", args: { rite: "kukulu", branch: "main", head: HEAD } });
    expect(plan("land", `tessera=${TESSERA}`, `head=${HEAD}`, "face=1")).toEqual({ verb: "rite-land", args: { tessera: TESSERA, head: HEAD, face: 1 } });
    // THE BEGUN HALF NAMES WHAT LANDS: a landing may name no head, and the vessel lands at the head its half began at.
    expect(plan("land", `tessera=${TESSERA}`)).toEqual({ verb: "rite-land", args: { tessera: TESSERA } });
    // THE OFFER'S BASE rides its entry, so the vessel overwrites a resting offer only over the hash this line read.
    expect(plan("offer", "branch=main", `head=${HEAD}`, `image=${IMAGE}`, "base=sha256:" + "9".repeat(64))).toEqual({ verb: "rite-offer", args: { branch: "main", head: HEAD, image: IMAGE, base: "sha256:" + "9".repeat(64) } });
    expect(plan("receipts")).toEqual({ verb: "rite-receipts", args: {} });
    expect(plan("begin", "rite=keep", "branch=backup", `head=${"c".repeat(64)}`, "staging=.house.keep-0a")).toEqual({ verb: "rite-begin", args: { rite: "keep", branch: "backup", head: "c".repeat(64), staged: ".house.keep-0a" } });
  });

  it("RED (kukulu-supersedes-a-stale-begin): `begin --supersedes <t>,<t>` plans the begin entry naming the stale tesserae it sets down; CONTROL: a begin naming none plans as before", () => {
    const NINE = "9".repeat(64);
    expect(plan("begin", "rite=kukulu", "branch=main", `head=${HEAD}`, `supersedes=${TESSERA},${NINE}`)).toEqual({ verb: "rite-begin", args: { rite: "kukulu", branch: "main", head: HEAD, supersedes: `${TESSERA},${NINE}` } });
    expect(plan("begin", "rite=kukulu", "branch=main", `head=${HEAD}`)).toEqual({ verb: "rite-begin", args: { rite: "kukulu", branch: "main", head: HEAD } });
  });

  it("RED: `land --abandon` plans the hand's `rite-abandon` entry naming its tessera and no head (it records no landing); CONTROL: an abandon naming no tessera, or naming a head, refuses by usage", () => {
    expect(plan("land", "abandon=true", `tessera=${TESSERA}`)).toEqual({ verb: "rite-abandon", args: { tessera: TESSERA } });
    expect(plan("land", "abandon=true", `tessera=${TESSERA}`, "face=2")).toEqual({ verb: "rite-abandon", args: { tessera: TESSERA, face: 2 } });
    expect(() => plan("land", "abandon=true")).toThrow(RiteUsage);
    expect(() => plan("land", "abandon=true", `tessera=${TESSERA}`, `head=${HEAD}`)).toThrow(RiteUsage);
  });

  it("RED (the-lei-sets-down-a-begun-half): the abandon reads no hand gate in the CLI: the command exports no hand refusal, and the abandon plans its entry with no hand named; the vessel's lei decides it", async () => {
    const mod = await import("../src/commands/rite.js");
    expect(Object.keys(mod)).not.toContain("abandonHandRefusal");
    expect(plan("land", "abandon=true", `tessera=${TESSERA}`)).toEqual({ verb: "rite-abandon", args: { tessera: TESSERA } });
  });

  it("RED: the burned `receipt` sub-verb plans no entry and refuses by usage; CONTROL: `receipts` still plans its entry", () => {
    expect(() => plan("receipt", "tree=true", "b".repeat(40))).toThrow(RiteUsage);
    expect(plan("receipts")).toEqual({ verb: "rite-receipts", args: {} });
  });

  it("RED: an unknown sub-verb and a line that lacks a name refuse by usage; `kukulu` plans no single entry", () => {
    for (const line of [[], ["restart"], ["begin", "rite=kukulu", "branch=main"], ["begin", "branch=main", `head=${HEAD}`], ["land", `head=${HEAD}`], ["kukulu"]]) {
      expect(() => plan(...line), line.join(" ")).toThrow(RiteUsage);
    }
  });
});

describe("the rite runs on the host, and its entries in the vessel", () => {
  const route = (argv: string[]) => decideRoute({
    argv, env: { HOME: "/home/op" }, commands: COMMAND_NAMES, shim: "/clone/tools/lares-container.sh", tty: false,
    fsProbe: { exists: () => true },
  });

  it("RED: `rite kukulu` (and its spelling `kūkulu`) stays on this machine, where the shim stands; CONTROL: begin, land and receipts forward into the vessel", () => {
    expect(route(["rite", "kukulu"])).toBe("local");
    expect(route(["rite", "kūkulu", "branch=main"])).toBe("local");
    expect(route(["rite", "kukulu", "rollback="])).toBe("local");
    for (const sub of ["begin", "land", "receipts", "offer"]) expect(route(["rite", sub, "json=true"]), sub).toBe("forward");
  });

  it("RED: `rite keep` (the keep's host half: git in the operator's workspace clone) stays on this machine; CONTROL: its vessel half `rite keep-cut` forwards", () => {
    expect(route(["rite", "keep", "workspace=backup"])).toBe("local");
    expect(route(["rite", "keep-cut", "workspace=backup", "json=true"])).toBe("forward");
  });
});

describe("kukulu-offer-reaches-the-new-vessel (the host's step)", () => {
  it("RED: a standing vessel that writes no offer stays standing: no raise, and the answer names the offer; a reading that names no digest goes on and says so", async () => {
    const f = fakes();
    const entry = f.ports.entry;
    f.ports.entry = async (verb, args) => verb === "rite-offer" ? { ok: false, code: "lei-absent", message: "no kukulu lei rests" } : entry(verb, args);
    const out = await riteKukulu(f.ports, {});
    expect(f.calls.some((c) => c.startsWith("raise"))).toBe(false);
    expect(out).toMatchObject({ code: 1, data: { begun: true, landed: false, stopped: "offer", refusal: "lei-absent" } });
    const none = fakes({ reading: { image: "" } });
    const went = await riteKukulu(none.ports, {});
    expect(went.code).toBe(0);
    expect(none.calls.some((c) => c.startsWith("rite-offer"))).toBe(false);
    expect(none.said.join("\n")).toMatch(/no offer rests for a pūlama/);
  });

  it("RED: the begin and the offer gather every lit face in the vessel, so the host names no face on them; each landing names the face its tessera began under", () => {
    expect(hostEntryLine("rite-offer", { branch: "main", head: HEAD, image: IMAGE })).toEqual(["rite", "offer", "branch=main", `head=${HEAD}`, `image=${IMAGE}`]);
    expect(hostEntryLine("rite-begin", { rite: "kukulu", branch: "main", head: HEAD })).toEqual(["rite", "begin", "rite=kukulu", "branch=main", `head=${HEAD}`]);
    expect(hostEntryLine("rite-land", { tessera: TESSERA, head: HEAD, face: 2 })).toEqual(["rite", "land", `tessera=${TESSERA}`, `head=${HEAD}`, "face=2"]);
  });

  it("RED: a begin over several lit faces lands each face's tessera under that face, names each face that waits for its lei, and reads par only where every pair reads par", async () => {
    const T2 = "2".repeat(64);
    const f = fakes({ begin: { ok: true, output: { rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera: TESSERA }, { face: "h2", ordinal: 2, tessera: T2 }], waits: ["h1"] } } });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls.filter((c) => c.startsWith("rite-land"))).toEqual([
      `rite-land ${JSON.stringify({ tessera: TESSERA, head: HEAD, image: IMAGE, face: 0 })}`,
      `rite-land ${JSON.stringify({ tessera: T2, head: HEAD, image: IMAGE, face: 2 })}`,
    ]);
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, tesserae: [{ face: "h0", tessera: TESSERA }, { face: "h2", tessera: T2 }], waits: ["h1"], begun: true, landed: true, par: true } });
    expect(f.said.join("\n")).toMatch(/h1 carries no kukulu lei on this line and waits/);
    // One face's pair reading red reads the whole landing red.
    const red = fakes({ begin: { ok: true, output: { rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera: TESSERA }, { face: "h2", ordinal: 2, tessera: T2 }], waits: [] } } });
    const entry = red.ports.entry;
    red.ports.entry = async (verb, args) => verb === "rite-land" && args["face"] === 2 ? { ok: true, output: { par: false } } : entry(verb, args);
    expect(await riteKukulu(red.ports, {})).toMatchObject({ code: 1, data: { landed: true, par: false } });
  });

  it("RED: every kūkulu that raises names the image it replaced as `prior: {revision, tag}`, and an off-par landing prints the ONE command that raises it again as `wayBack` (the rite rolled back to it); CONTROL: a par landing names no way back, and no prior port leaves the answer as it stood", async () => {
    const PRIOR = { revision: "b".repeat(40), tag: "lares-surface:rev-bbbbbbbbbbbb" };
    const par = fakes();
    par.ports.prior = async () => PRIOR;
    const ok = await riteKukulu(par.ports, {});
    expect(ok.data).toMatchObject({ par: true, prior: PRIOR });
    expect(ok.data).not.toHaveProperty("wayBack");
    expect(par.said.join("\n")).toMatch(/replaced image keeps the tag lares-surface:rev-bbbbbbbbbbbb/);
    const red = fakes();
    red.ports.prior = async () => PRIOR;
    const entry = red.ports.entry;
    red.ports.entry = async (verb, args) => verb === "rite-land" ? { ok: true, output: { par: false } } : entry(verb, args);
    const off = await riteKukulu(red.ports, {});
    expect(off).toMatchObject({ code: 1, data: { landed: true, par: false, prior: PRIOR, wayBack: "lares rite kukulu rollback=bbbbbbbbbbbb" } });
    expect(red.said.join("\n")).toMatch(/run: lares rite kukulu rollback=bbbbbbbbbbbb/);
    // F1: THE TAG MOVED between the stage and the raise, so the vessel runs another image than the begun half names: the landing
    // refuses `rite-land-differs` and rests no host half, and the rite reports landed:false with that refusal, never `landed: true`,
    // keeping the red reading and the way back.
    const D2 = "sha256:" + "d2".repeat(32);
    const moved = fakes();
    moved.ports.prior = async () => PRIOR;
    moved.ports.ranImage = async () => D2;
    const movedEntry = moved.ports.entry;
    moved.ports.entry = async (verb, args) => verb === "rite-land" && args["image"] !== IMAGE ? { ok: false, code: "rite-land-differs", message: "the landing names another image" } : movedEntry(verb, args);
    const out = await riteKukulu(moved.ports, {});
    expect(out).toMatchObject({ code: 1, data: { begun: true, landed: false, par: false, refusal: "rite-land-differs", wayBack: "lares rite kukulu rollback=bbbbbbbbbbbb" } });
    expect(moved.said.join("\n")).not.toMatch(/landed at another head/);
    expect(moved.said.join("\n")).toMatch(/no host half rests[\s\S]*run: lares rite kukulu rollback=bbbbbbbbbbbb/);
    // vulcan.lands.its-faces (live at 417f2af7004c, a seat with no terminal): the owed landing names the BEGUN half's head and image,
    // never the image that runs, in the answer and in a line, so the raise hand lands it by the rite's own words.
    expect(out.data["owed"]).toEqual([{ face: "h0", tessera: TESSERA, head: HEAD, image: IMAGE, ordinal: 0 }]);
    // vulcan.keeps.the-rite-whole: the half binds an image no vessel ran, so the answer names the image that runs (`ran`) and a
    // line says it by name; the raise hand reads `ran` and lands nothing over the begun image.
    expect(out.data["ran"]).toBe(D2);
    expect(moved.said.join("\n")).toMatch(new RegExp(`h0 binds ${IMAGE}, an image no vessel ran \\(the vessel runs ${D2}\\)`));
    expect(moved.said.join("\n")).toMatch(new RegExp(`a hand lands each by their words: lares rite land tessera=${TESSERA} head=${HEAD} image=${IMAGE} face=0`));
    const stopped = fakes({ raise: 9 });
    stopped.ports.prior = async () => PRIOR;
    expect((await riteKukulu(stopped.ports, {})).data).toMatchObject({ stopped: "raise", prior: PRIOR });
    const bare = await riteKukulu(fakes().ports, {});
    expect(bare.data).not.toHaveProperty("prior");
  });

  it("RED: the prior image's tag follows the shim's rule (`rev-<12 hex of the revision label>`, `rev-unlabeled-<12 hex of the id>` where none); CONTROL: no image names no prior", () => {
    expect(priorImageRef("lares-surface:local", "c".repeat(40), "sha256:" + "d".repeat(64))).toEqual({ revision: "c".repeat(40), tag: "lares-surface:rev-cccccccccccc" });
    expect(priorImageRef("lares-surface:local", "", "sha256:" + "d".repeat(64))).toEqual({ revision: "unlabeled", tag: "lares-surface:rev-unlabeled-dddddddddddd" });
    expect(priorImageRef("reg.io:5000/lares-surface", "c".repeat(40), "sha256:" + "d".repeat(64)).tag).toBe("reg.io:5000/lares-surface:rev-cccccccccccc");
    // A label naming no commit (a tree build's `unknown`) reads unlabeled, as the shim tags it (kīnā raise-rerun-splits-the-digest).
    expect(priorImageRef("lares-surface:local", "unknown", "sha256:" + "d".repeat(64))).toEqual({ revision: "unlabeled", tag: "lares-surface:rev-unlabeled-dddddddddddd" });
    expect(priorImageRef("lares-surface:local", "c".repeat(40) + "-dirty", "sha256:" + "d".repeat(64)).tag).toBe("lares-surface:rev-cccccccccccc-dirty");
  });

  it("RED: the host names each face the offer vouches for, and each face whose line carries no lei waits by name", async () => {
    const f = fakes();
    const entry = f.ports.entry;
    f.ports.entry = async (verb, args) => verb === "rite-offer" ? { ok: true, output: { lei: 2, faces: ["h0", "h1", "h2"], waits: ["h2"] } } : entry(verb, args);
    await riteKukulu(f.ports, {});
    const said = f.said.join("\n");
    expect(said).toMatch(/2 lei, a vouch for each of h0, h1, h2/);
    expect(said).toMatch(/h2 carries no lei on this line and waits/);
  });

  it("the offer sub-verb plans its store entry", () => {
    expect(plan("offer", "branch=main", `head=${HEAD}`, `image=${IMAGE}`)).toEqual({ verb: "rite-offer", args: { branch: "main", head: HEAD, image: IMAGE } });
    expect(() => plan("offer", "branch=main", `head=${HEAD}`)).toThrow(RiteUsage);
  });

  it("RED: the offer carries the keeper move the vessel reads: `keeper-to=<64 hex> keeper-next=sha256:<64 hex>` plan `keeperTo`/`keeperNext`; CONTROL: one without the other, or a malformed key or closure, refuses by usage and names the cure", () => {
    const to = "d".repeat(64), closure = "sha256:" + "e".repeat(64);
    expect(plan("offer", "branch=main", `head=${HEAD}`, `image=${IMAGE}`, `keeper-to=${to}`, `keeper-next=${closure}`))
      .toEqual({ verb: "rite-offer", args: { branch: "main", head: HEAD, image: IMAGE, keeperTo: to, keeperNext: closure } });
    const base = ["offer", "branch=main", `head=${HEAD}`, `image=${IMAGE}`];
    for (const extra of [[`keeper-to=${to}`], [`keeper-next=${closure}`], [`keeper-to=${"D".repeat(64)}`, `keeper-next=${closure}`], [`keeper-to=${to}`, `keeper-next=${"e".repeat(64)}`]]) {
      expect(() => plan(...base, ...extra), extra.join(" ")).toThrow(/keeper-to=<64 hex> keeper-next=sha256:<64 hex>/);
    }
  });

  it("RED: every entry the kūkulu sends crosses the CLI whole: the line the host writes passes the flag gate and plans back into the very args the rite sent (the keeper move included)", () => {
    const to = "d".repeat(64), closure = "sha256:" + "e".repeat(64);
    const entries: Array<["rite-begin" | "rite-land" | "rite-abandon" | "rite-offer" | "rite-receipts", Record<string, unknown>]> = [
      ["rite-begin", { rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, face: 0 }],
      ["rite-offer", { branch: "main", head: HEAD, image: IMAGE, face: 0, keeperTo: to, keeperNext: closure }],
      ["rite-offer", { branch: "main", head: HEAD, image: IMAGE }],
      ["rite-land", { tessera: TESSERA, head: HEAD, image: IMAGE, face: 2 }],
      ["rite-abandon", { tessera: TESSERA, face: 2 }],
      ["rite-receipts", { rite: "kukulu", branch: "main", face: 0 }],
    ];
    for (const [verb, entryArgs] of entries) {
      const parsed = parseArgs(hostEntryLine(verb, entryArgs));
      expect(ritePlan(parsed), verb).toEqual({ verb, args: entryArgs });
    }
  });
});

describe("the kūkulu names the seed the image offers beside the founding record (D1)", () => {
  const record = { engine: "e1", grammar: "g1", lararium: "l1", plugins: "p1", floor: "f1" };
  const seed = { cid: "5".repeat(64), digests: { engine: "e1", grammar: "g2", lararium: "l1", plugins: "p1", floor: "f1" } };

  it("RED: before any lei spends, the host says the seed (offered) at the head beside the founding record, ratchet by ratchet; the entries and the shim order stay as they were", async () => {
    const f = fakes();
    const ports: RitePorts = { ...f.ports, seedOffer: async (head) => { f.calls.push(`seed-offer ${head}`); return { record, seed }; } };
    const out = await riteKukulu(ports, {});
    expect(f.calls.filter((c) => !c.startsWith("seed-offer"))).toEqual(["checkout", STAGE, BEGIN, OFFER, `raise ${HEAD}`, LAND]);
    expect(f.calls.indexOf(`seed-offer ${HEAD}`)).toBeLessThan(f.calls.indexOf(BEGIN));
    const line = kukuluSeedLine(HEAD, { record, seed });
    expect(line).toBe(`kūkulu: the image at ${HEAD} offers seed ${"5".repeat(64)} beside the founding record: a newer seed waits: engine same · grammar moved · lararium same · plugins same · floor same; the founding record keeps serving, and the kūkulu moves no ratchet; offer: grammar follow at the next boot by themselves, a local floor over the accept's base, forward only, and the founding record never moves (\`lares vessel floor seed\` reads them)`);
    expect(line).not.toContain("only a re-found");
    expect(f.said).toContain(line);
    expect(out).toMatchObject({ code: 0, data: { seed: { cid: "5".repeat(64), ratchets: "engine same · grammar moved · lararium same · plugins same · floor same" } } });
  });

  it("RED (engine.follows.the-holder): a household's moved engine reads as an offer the raise's boot follows, pinned by its core's hash; a cadence Nexus's still reads held", () => {
    const engineMoved = { cid: seed.cid, digests: { ...seed.digests, engine: "e2" } };
    const household = kukuluSeedLine(HEAD, { record, seed: engineMoved, engineFollows: true });
    expect(household).toContain("offer: engine, grammar follow at the next boot by themselves");
    expect(household).toContain("the engine follows where its core bytes hash to the seed's engine CID");
    expect(household).not.toContain("held (engine)");
    expect(household).not.toContain("re-found");
    const cadence = kukuluSeedLine(HEAD, { record, seed: engineMoved });
    expect(cadence).toContain("held (engine): this Nexus's cadence threshold offers its engine");
    expect(cadence).not.toContain("re-found");
  });

  it("restand-log-read L4: a seed the pin already followed reads as followed, never as an offer the adopt would hold", () => {
    const follow = { receipt: seed.cid, manifest: "f".repeat(64), state: "committed" };
    const line = kukuluSeedLine(HEAD, { record, seed, follow });
    expect(line).toBe(`kūkulu: the image at ${HEAD} offers seed ${seed.cid}: the pin already followed it (committed on local floor ${"f".repeat(64)}); no offer waits, and the founding record keeps serving`);
    expect(line).not.toContain("a newer seed waits");
    expect(kukuluSeedLine(HEAD, { record, seed, follow: { ...follow, receipt: "6".repeat(64) } })).toContain("a newer seed waits");
  });

  it("CONTROL: a seed the same on every ratchet says so; a host that reads no founding record names that and the rite goes on", async () => {
    expect(kukuluSeedLine(HEAD, { record, seed: { cid: seed.cid, digests: record } }))
      .toBe(`kūkulu: the image at ${HEAD} offers seed ${seed.cid}: same on every ratchet as the founding record`);
    const f = fakes();
    const out = await riteKukulu({ ...f.ports, seedOffer: async () => null }, {});
    expect(f.said).toContain("kūkulu: the host reads no founding record beside the seed this image offers; the rite goes on, and moves no ratchet");
    expect(out.code).toBe(0);
    expect(out.data["seed"]).toBeUndefined();
  });
});

describe("the kūkulu's seed port reads the genesis dir the image carries (the host seed read)", () => {
  const SHIPPED = join(repoRoot, "genesis");
  const shippedBytes = (): Buffer => readFileSync(join(SHIPPED, "seed.json"));
  const record = (): GenesisDigests => foundingRecordDigests(JSON.parse(shippedBytes().toString("utf8")) as GenesisRecordLike);
  const scratch: string[] = [];
  afterEach(() => { for (const d of scratch.splice(0)) rmSync(d, { recursive: true, force: true }); });
  const genesisDirWith = (bytes: string | Buffer): string => {
    const root = mkdtempSync("/tmp/lares-kukulu-seed-"); scratch.push(root);
    mkdirSync(join(root, "genesis")); writeFileSync(join(root, "genesis", "seed.json"), bytes);
    return join(root, "genesis");
  };

  it("RED: the wired port says the seed the genesis dir offers, by its CID, beside the founding record the house answers", async () => {
    const dir = genesisDirWith(shippedBytes());
    const cid = genesisSeedCid(new Uint8Array(shippedBytes()));
    const f = fakes();
    const out = await riteKukulu({ ...f.ports, seedOffer: hostSeedOfferPort({ genesisDir: dir, record: async () => ({ record: record() }) }) }, {});
    expect(f.said).toContain(`kūkulu: the image at ${HEAD} offers seed ${cid}: same on every ratchet as the founding record`);
    expect(out.data["seed"]).toEqual({ cid, ratchets: "engine same · grammar same · lararium same · plugins same · floor same" });
  });

  it("CONTROL: a newer seed names what waits; a house that answers no founding record leaves the port null, and the rite goes on", async () => {
    const seed = JSON.parse(shippedBytes().toString("utf8")) as { blobs: Record<string, Record<string, unknown>> };
    const moved = JSON.stringify({ ...seed, blobs: { ...seed.blobs, [LARES_MEMETIC_WIKITEXT_PLUGIN_URI]: { ...seed.blobs[LARES_MEMETIC_WIKITEXT_PLUGIN_URI], sha256: "f".repeat(64) } } });
    const f = fakes();
    await riteKukulu({ ...f.ports, seedOffer: hostSeedOfferPort({ genesisDir: genesisDirWith(moved), record: async () => ({ record: record() }) }) }, {});
    expect(f.said.join("\n")).toContain("a newer seed waits: engine same · grammar moved · lararium same · plugins same · floor same; the founding record keeps serving, and the kūkulu moves no ratchet; offer: grammar follow at the next boot by themselves");
    const g = fakes();
    const out = await riteKukulu({ ...g.ports, seedOffer: hostSeedOfferPort({ genesisDir: genesisDirWith(shippedBytes()), record: async () => ({ unread: "no vessel answers" }) }) }, {});
    expect(g.said).toContain("kūkulu: the host reads no founding record beside the seed this image offers; the rite goes on, and moves no ratchet");
    expect(out.code).toBe(0);
  });
});

/**
 * KŪKULU SURVIVES A CTRL+C (gate 2, beta-release-zero, operator ruling 2026-11-20). The live red: a Ctrl+C at a restand's
 * prompt, then a re-run, began AGAIN (a second lei return spent, new tesserae minted, the offer written again). The
 * rite now reads the debt that stands before it begins: every kūkulu half resting unlanded on the line (by its raw entries, so a
 * face shut or rehived since still counts), beside the halves a lit face can land and the offer's vouches. A debt that
 * matches this run (its head, the image the host made, every half landable) RESUMES: no return, no tessera, the offer reused
 * only where its vouches match. Any other debt refuses by name with the lines that clear it (a hand landing), never stacks.
 */
describe("kukulu-survives-a-ctrl-c", () => {
  const OLD = "b".repeat(40), D2 = "sha256:" + "d2".repeat(32);
  const AT = "2026-11-20T04:12:09Z";
  type Begin = { face: string; ordinal?: number; tessera: string; head: string; image?: string };
  type Pending = { tessera: string; group: string; head: string; image?: string; face?: string };
  type Vouch = { face?: string; group: string; branch: string; head: string; image: string };
  const BEGUN = (head = HEAD, image: string | undefined = IMAGE): Begin[] => [{ face: "h0", ordinal: 0, tessera: TESSERA, head, ...(image === undefined ? {} : { image }) }];
  const pendingOf = (begins: readonly Begin[]): Pending[] => begins.map((b) => ({ tessera: b.tessera, group: `g-${b.face}`, head: b.head, face: b.face, ...(b.image === undefined ? {} : { image: b.image }) }));
  const VOUCH = (over: Partial<Vouch> = {}): Vouch[] => [{ face: "h0", group: "g-h0", branch: "main", head: HEAD, image: IMAGE, ...over }];
  type Read = { begins: readonly Begin[]; pending: readonly Pending[]; offer: readonly Vouch[] | null; offerBase: string | null };
  const read = (begins: readonly Begin[], more: Partial<Read> = {}): Read => ({ begins, pending: pendingOf(begins), offer: null, offerBase: null, ...more });
  const STANDS = "standing main";
  const LANDI = `rite-land ${JSON.stringify({ tessera: TESSERA, head: HEAD, image: IMAGE, face: 0 })}`;
  /** The fake ports with a standing read: what the standing vessel answers before the raise, and what the new one answers after. */
  function standingFakes(before: Read | null, over: Parameters<typeof fakes>[0] = {}, after: Read = read([])) {
    const f = fakes(over);
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev) => { raised = true; return raise(rev); };
    f.ports.standing = async (branch, face) => {
      f.calls.push(`standing ${branch}${face === undefined ? "" : ` face ${face}`}`);
      return before === null && !raised ? { ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" } : { ok: true, ...(raised ? after : before ?? read([])) };
    };
    f.ports.keepOwed = async () => { f.calls.push("keep-owed"); return 0; };
    return f;
  }

  it("RED: a begin already standing at this head and image, its offer vouching for it, is RESUMED: no begin entry (no lei return spent, no tessera minted), the offer reused, the raise, the landing over that image, then the keep the down left owed", async () => {
    const f = standingFakes(read(BEGUN(), { offer: VOUCH() }), { reading: { offer: true, offerAt: AT } });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS, `raise ${HEAD}`, LANDI, "keep-owed"]);
    expect(out).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, tesserae: [{ face: "h0", tessera: TESSERA }], resumed: true, begun: true, landed: true, par: true } });
    const said = f.said.join("\n");
    expect(said).toMatch(new RegExp(`kūkulu: resuming the begin of ${AT}; no lei spent \\(h0 tessera ${TESSERA}\\)`));
    expect(said).toMatch(/the offer the begin rested still vouches for each pending face over sha256:abab[0-9a-f]*; reused, none written/);
    expect(said).not.toMatch(/kūkulu: begun;/);
  });

  it("RED: offer reuse matches the vouches to the pending halves: an offer for another branch, another image, or no offer at all writes the offer afresh (still no begin); CONTROL: the line names the head where no time reads", async () => {
    for (const offer of [VOUCH({ branch: "other" }), VOUCH({ image: D2 }), null]) {
      const f = standingFakes(read(BEGUN(), { offer }), { reading: { offer: true } });
      const out = await riteKukulu(f.ports, {});
      expect(f.calls, JSON.stringify(offer)).toEqual(["checkout", STAGE, STANDS, OFFER, `raise ${HEAD}`, LANDI, "keep-owed"]);
      expect(out).toMatchObject({ code: 0, data: { resumed: true, landed: true, par: true } });
      expect(f.said.join("\n")).toMatch(/kūkulu: resuming the begin at aaaaaaaaaaaa; no lei spent/);
    }
  });

  it("RED: the offer written afresh over a resting one names the base the standing read answered, so the vessel overwrites only that file; CONTROL: a read naming no resting offer sends no base", async () => {
    const BASE = "sha256:" + "9".repeat(64);
    const f = standingFakes(read(BEGUN(), { offer: VOUCH({ image: D2 }), offerBase: BASE }), { reading: { offer: true } });
    await riteKukulu(f.ports, {});
    expect(f.calls).toContain(`rite-offer ${JSON.stringify({ branch: "main", head: HEAD, image: IMAGE, base: BASE })}`);
    const g = standingFakes(read(BEGUN(), { offer: null, offerBase: null }), { reading: { offer: false } });
    await riteKukulu(g.ports, {});
    expect(g.calls).toContain(OFFER);
  });

  it("RED: a begin standing at this head over ANOTHER image (the host rebuilt the head as another digest) refuses `kukulu-begun-unmatched` by name, naming the abandon under the lei that clears it, and its answer carries each half's set-down words; never a fresh offer, never a false par", async () => {
    const f = standingFakes(read(BEGUN(HEAD, D2), { offer: VOUCH({ image: D2 }) }));
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS]);
    expect(out).toMatchObject({ code: 1, data: { begun: false, stopped: "begun-unmatched", refusal: "kukulu-begun-unmatched" } });
    const said = f.said.join("\n");
    expect(said).toMatch(new RegExp(`h0 tessera ${TESSERA} \\(begun at aaaaaaaaaaaa over ${D2}: another image than this run raises, sha256:abab`));
    expect(said).toMatch(/clear it with: set each down under the lei \(it spends nothing and records no par; conferre reads it abandoned\): lares rite land abandon=true tessera=c+ face=0; nothing spent, nothing moved/);
    expect(said).not.toMatch(/by hand/);
    expect(out.data["setDown"]).toEqual([{ face: "h0", tessera: TESSERA, head: HEAD, image: D2, ordinal: 0 }]);
  });

  it("RED: a begun-but-never-landed rite older than the new head refuses `kukulu-begun-stale` by name with the hand landing, and the rollback that lands it at its own head carries `--branch`; never stacks: no begin, no offer, no raise", async () => {
    const f = standingFakes(read(BEGUN(OLD)));
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS]);
    expect(out).toMatchObject({ code: 1, data: { begun: false, stopped: "begun-stale", refusal: "kukulu-begun-stale", stale: [{ face: "h0", tessera: TESSERA, head: OLD }] } });
    const said = f.said.join("\n");
    expect(said).toMatch(/h0 tessera c+ \(begun at bbbbbbbbbbbb over sha256:abab[0-9a-f]*: another head than this run raises, aaaaaaaaaaaa\); it never stacks a second begin/);
    expect(said).toMatch(/clear it with: set each down under the lei \(it spends nothing and records no par; conferre reads it abandoned\): lares rite land abandon=true tessera=c+ face=0; or land it at its own head: lares rite kukulu rollback=bbbbbbbbbbbb branch=main; nothing spent, nothing moved/);
    expect(out.data["setDown"]).toMatchObject([{ face: "h0", tessera: TESSERA, head: OLD, ordinal: 0 }]);
  });

  it("RED (kukulu-supersedes-a-stale-begin): a begin at an older head whose landing never started (the vessel stands on its prior image and revision, not the ones the begin bound) is superseded: the rite begins at this head naming the stale tesserae in its begin entry, asks no hand, lands, and its log names them; the revision label alone reads the same", async () => {
    const PRIOR = { revision: "9".repeat(40), tag: "lares-surface:rev-999999999999" }, D9 = "sha256:" + "99".repeat(32);
    const f = standingFakes(read(BEGUN(OLD, D2)));
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    f.ports.prior = async () => PRIOR;
    f.ports.ranImage = async () => (raised ? IMAGE : D9);
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS, `rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: TESSERA })}`, OFFER, `raise ${HEAD}`, LANDI, "keep-owed"]);
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, superseded: [{ face: "h0", tessera: TESSERA, head: OLD }] } });
    expect(out.data["awaits"]).toBeUndefined();
    const said = f.said.join("\n");
    expect(said).toMatch(new RegExp(`supersedes the begin at bbbbbbbbbbbb, whose landing never started[\\s\\S]*h0 tessera ${TESSERA}`));
    expect(said).not.toMatch(/abandon=/);
    const label = standingFakes(read(BEGUN(OLD, D2)));
    label.ports.prior = async () => PRIOR;
    expect(await riteKukulu(label.ports, {})).toMatchObject({ code: 0, data: { superseded: [{ tessera: TESSERA, head: OLD }] } });
    expect(label.calls).toContain(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: TESSERA })}`);
  });

  it("RED (restand-files-smooth, live at 6a5f6ca8b): the tag names the stale begin's own image (its stage built and never raised, so `prior` reads the stale head's label) while the vessel runs the image before it: the running digest decides, the rite supersedes and says the vessel stands on the digest it runs, never the tag's revision", async () => {
    const F2 = "sha256:" + "f2".repeat(32);
    const f = standingFakes(read(BEGUN(OLD, D2)));
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    // THE LIVE SHAPES: `docker image inspect <tag>` answers the stale head's label; `vessel-image` answers the running container's id.
    f.ports.prior = async () => ({ revision: OLD, tag: "lares-surface:rev-bbbbbbbbbbbb" });
    f.ports.ranImage = async () => (raised ? IMAGE : F2);
    const out = await riteKukulu(f.ports, {});
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, superseded: [{ face: "h0", tessera: TESSERA, head: OLD }] } });
    expect(f.calls).toContain(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: TESSERA })}`);
    const said = f.said.join("\n");
    expect(said).toContain(`whose landing never started (the vessel still stands on ${F2}`);
    expect(said).not.toMatch(/still stands on revision bbbbbbbbbbbb/);
  });

  // THE PERMANENT MARK AT PAR (Erlang's installed-vs-permanent): a landing that reads par writes the mark (head, image, branch);
  // the supersede reads it before any tag label or bare digest guess.
  it("RED (the permanent mark at par): a landing that reads par writes the permanent mark naming the head, the image the vessel runs and the branch; CONTROL: a landing off par, or one the vessel refused, writes none", async () => {
    const marks: unknown[] = [];
    const f = fakes();
    f.ports.markPermanent = async (mark) => { marks.push(mark); };
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 0, data: { landed: true, par: true } });
    expect(marks).toEqual([{ head: HEAD, image: IMAGE, branch: "main" }]);
    const off = fakes({ land: { ok: true, output: { tessera: TESSERA, rite: "kukulu", par: false } } });
    const offMarks: unknown[] = [];
    off.ports.markPermanent = async (mark) => { offMarks.push(mark); };
    expect(await riteKukulu(off.ports, {})).toMatchObject({ data: { landed: true, par: false } });
    expect(offMarks).toEqual([]);
    const refused = fakes({ land: { ok: false, code: "rite-land-differs", message: "another image" } });
    const refusedMarks: unknown[] = [];
    refused.ports.markPermanent = async (mark) => { refusedMarks.push(mark); };
    await riteKukulu(refused.ports, {});
    expect(refusedMarks).toEqual([]);
  });

  it("RED (the permanent mark at par): a begun half with no permanent mark at its head, beside a vessel running another image, reads superseded even where the tag's label names the half's own head and the half bound no image; the mark at the half's head reads its landing started; CONTROL: a mark beside a vessel whose image reads nowhere still refuses", async () => {
    const P = "sha256:" + "e1".repeat(32);
    const f = standingFakes(read(BEGUN(OLD, undefined)));
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    // The label alone once read "started" here: the tag names the stale head's image; the mark says the house stands permanent on P.
    f.ports.prior = async () => ({ revision: OLD, tag: "lares-surface:rev-bbbbbbbbbbbb" });
    f.ports.ranImage = async () => (raised ? IMAGE : P);
    f.ports.permanent = async () => ({ head: "9".repeat(40), image: P, branch: "main" });
    const out = await riteKukulu(f.ports, {});
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, superseded: [{ face: "h0", tessera: TESSERA, head: OLD }] } });
    expect(f.calls).toContain(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: TESSERA })}`);
    // The mark names the half's own head: its landing reached par once, so nothing supersedes it (the bare digest alone would).
    const atHead = standingFakes(read(BEGUN(OLD, D2)));
    atHead.ports.ranImage = async () => P;
    atHead.ports.permanent = async () => ({ head: OLD, image: D2, branch: "main" });
    expect(await riteKukulu(atHead.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    // CONTROL: a mark beside a vessel whose image reads nowhere authorizes nothing.
    const blind = standingFakes(read(BEGUN(OLD, D2)));
    blind.ports.ranImage = async () => null;
    blind.ports.permanent = async () => ({ head: "9".repeat(40), image: P, branch: "main" });
    expect(await riteKukulu(blind.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
  });

  // A BEGIN THE VESSEL ALREADY STANDS (raise-leaves-halves-begun, live at 34d52c2fd81f): the raise stood the begin's own image and the
  // run ended before its landing. The vessel runs what the half bound, so the half lands at its own head; nothing refuses.
  it("RED (raise-leaves-halves-begun): a begin at an older head over the very image the vessel runs LANDS at its own head and image, writes the permanent mark naming them, and the run goes on to its own begin, raise and landing", async () => {
    const marks: unknown[] = [];
    const f = standingFakes(read(BEGUN(OLD, D2)));
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    f.ports.ranImage = async () => (raised ? IMAGE : D2);
    f.ports.markPermanent = async (mark) => { marks.push(mark); };
    const out = await riteKukulu(f.ports, {});
    const LANDOLD = `rite-land ${JSON.stringify({ tessera: TESSERA, head: OLD, image: D2, face: 0 })}`;
    expect(f.calls).toEqual(["checkout", STAGE, STANDS, LANDOLD, BEGIN, OFFER, `raise ${HEAD}`, LANDI, "keep-owed"]);
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, landedFirst: [{ face: "h0", tessera: TESSERA, head: OLD }] } });
    expect(marks).toEqual([{ head: OLD, image: D2, branch: "main" }, { head: HEAD, image: IMAGE, branch: "main" }]);
    expect(f.said.join("\n")).toMatch(/the vessel already runs the image the begin at bbbbbbbbbbbb bound[\s\S]*h0 tessera c+/);
  });

  it("RED (raise-leaves-halves-begun): beside a half the vessel stands, a half no vessel ran sets down under the fresh begin; CONTROL: one half that can do neither refuses the whole debt and lands nothing; a landing that refuses stops the run by name before any begin", async () => {
    const NINE = "9".repeat(64), OTHER = "sha256:" + "77".repeat(32), H1 = { face: "h1", ordinal: 1, tessera: NINE, head: "e".repeat(40), image: OTHER };
    const both = standingFakes(read([...BEGUN(OLD, D2), H1]));
    let raised = false;
    const raise = both.ports.raise;
    both.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    both.ports.ranImage = async () => (raised ? IMAGE : D2);
    expect(await riteKukulu(both.ports, {})).toMatchObject({ code: 0, data: { landedFirst: [{ face: "h0" }], superseded: [{ face: "h1", tessera: NINE }] } });
    expect(both.calls).toContain(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: NINE })}`);
    const shut = standingFakes({ begins: BEGUN(OLD, D2), pending: [...pendingOf(BEGUN(OLD, D2)), { tessera: NINE, group: "old-group-h1", head: OLD, image: D2 }], offer: null, offerBase: null });
    shut.ports.ranImage = async () => D2;
    expect(await riteKukulu(shut.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    expect(shut.calls).toEqual(["checkout", STAGE, STANDS]);
    const refused = standingFakes(read(BEGUN(OLD, D2)), { land: { ok: false, code: "rite-abandoned", message: "the half rests set down" } });
    refused.ports.ranImage = async () => D2;
    expect(await riteKukulu(refused.ports, {})).toMatchObject({ code: 1, data: { begun: false, stopped: "standing", refusal: "rite-abandoned" } });
    expect(refused.calls.some((c) => c.startsWith("rite-begin") || c.startsWith("raise"))).toBe(false);
  });

  // A HALF BOUND TO AN IMAGE THAT STANDS NOWHERE (raise-binds-a-vanished-image, live at 65a95e659ec8): two raises of one revision each
  // built it, the second build took the tag, and the digest the first rite's halves bound left the host. No vessel can run it.
  it("RED (raise-binds-a-vanished-image): a half at THIS head bound to a digest no image here carries, beside a vessel running another, reads never started: the fresh begin supersedes it and the run raises and lands; CONTROL: an image that still stands, or a read that fails, refuses as before", async () => {
    const GONE = "sha256:" + "e9".repeat(32), RAN = "sha256:" + "59".repeat(32);
    const f = standingFakes(read(BEGUN(HEAD, GONE)));
    let raised = false;
    const raise = f.ports.raise;
    f.ports.raise = async (rev, keeper) => { raised = true; return raise(rev, keeper); };
    f.ports.ranImage = async () => (raised ? IMAGE : RAN);
    const asked: string[] = [];
    f.ports.imageStands = async (digest) => { asked.push(digest); return false; };
    const out = await riteKukulu(f.ports, {});
    expect(asked).toEqual([GONE]);
    expect(f.calls).toContain(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, supersedes: TESSERA })}`);
    expect(out).toMatchObject({ code: 0, data: { begun: true, landed: true, par: true, superseded: [{ face: "h0", tessera: TESSERA }] } });
    // An older head's half over a vanished digest, with no mark and no label to read, supersedes the same way.
    const older = standingFakes(read(BEGUN(OLD, GONE)));
    older.ports.ranImage = async () => RAN;
    older.ports.imageStands = async () => false;
    expect(await riteKukulu(older.ports, {})).toMatchObject({ code: 0, data: { superseded: [{ face: "h0", tessera: TESSERA }] } });
    for (const stands of [true, null]) {
      const c = standingFakes(read(BEGUN(HEAD, GONE)));
      c.ports.ranImage = async () => RAN;
      c.ports.imageStands = async () => stands;
      expect(await riteKukulu(c.ports, {}), String(stands)).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-unmatched" } });
      expect(c.calls.some((x) => x.startsWith("rite-begin") || x.startsWith("raise"))).toBe(false);
    }
  });

  it("CONTROL (kukulu-supersedes-a-stale-begin): a begin whose landing started by the tag's label alone (the revision it began at, no running digest read) still refuses `kukulu-begun-stale` with the hand's lines; so does a begin whose evidence reads nowhere (no prior read, no image read), and a half no lit face lands", async () => {
    const rev = standingFakes(read(BEGUN(OLD, D2)));
    rev.ports.prior = async () => ({ revision: OLD, tag: "t" });
    expect(await riteKukulu(rev.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    const unlabeled = standingFakes(read(BEGUN(OLD, D2)));
    unlabeled.ports.prior = async () => ({ revision: "unlabeled", tag: "t" });
    unlabeled.ports.ranImage = async () => null;
    expect(await riteKukulu(unlabeled.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    const shut = standingFakes({ begins: [], pending: [{ tessera: TESSERA, group: "old-group-h1", head: OLD, image: D2 }], offer: null, offerBase: null });
    shut.ports.prior = async () => ({ revision: "9".repeat(40), tag: "t" });
    expect(await riteKukulu(shut.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    expect(shut.calls.some((c) => c.startsWith("rite-begin"))).toBe(false);
  });

  it("RED: two pending heads name the hand landings alone (each rollback would refuse on the other); a half whose face stands shut or rehived (pending, and no lit face lands it) refuses by its group, waiting for its face", async () => {
    const two = standingFakes(read([...BEGUN(OLD), { face: "h1", ordinal: 1, tessera: "9".repeat(64), head: "e".repeat(40), image: IMAGE }]));
    expect(await riteKukulu(two.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    expect(two.said.join("\n")).toMatch(/clear it with: set each down under the lei \(it spends nothing and records no par; conferre reads it abandoned\): lares rite land abandon=true tessera=c+ face=0; lares rite land abandon=true tessera=9+ face=1;/);
    expect(two.said.join("\n")).not.toMatch(/rollback=/);
    const shut = standingFakes({ begins: [], pending: [{ tessera: TESSERA, group: "old-group-h1", head: HEAD, image: IMAGE }], offer: null, offerBase: null });
    expect(await riteKukulu(shut.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-unmatched" } });
    expect(shut.said.join("\n")).toMatch(new RegExp(`old-group-h1 tessera ${TESSERA} \\(begun at aaaaaaaaaaaa over sha256:abab[0-9a-f]*: its face stands shut or rehived, so no lit face lands it\\)[\\s\\S]*old-group-h1 tessera ${TESSERA} waits for its face to stand again`));
  });

  it("RED: a quiet day (the vessel already runs the image) with a matched begin standing lands it after the top-up, spending nothing; CONTROL: a quiet day with none standing lands nothing", async () => {
    const f = standingFakes(read(BEGUN(), { offer: VOUCH() }), { reading: { ...LIT, current: true } });
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS, `raise ${HEAD}`, LANDI, "keep-owed"]);
    expect(out).toMatchObject({ code: 0, data: { quiet: true, resumed: true, landed: true, par: true } });
    const none = standingFakes(read([]), { reading: { ...LIT, current: true } });
    expect(await riteKukulu(none.ports, {})).toEqual({ code: 0, data: { rite: "kukulu", branch: "main", head: HEAD, begun: false, quiet: true } });
    expect(none.calls).toEqual(["checkout", STAGE, STANDS, `raise ${HEAD}`, "keep-owed"]);
  });

  it("RED: with no vessel standing at the start (a Ctrl+C at the light left it down), the raise stands the new vessel and the rite lands the matched halves it reads there; a stale debt it reads there exits NON-ZERO by name; CONTROL: none standing lands nothing", async () => {
    const f = standingFakes(read([]), { reading: { vessel: "down", offer: true } }, read(BEGUN()));
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, `raise ${HEAD}`, STANDS, LANDI, "keep-owed"]);
    expect(out).toMatchObject({ code: 0, data: { resumed: true, landed: true, par: true } });
    const stale = standingFakes(read([]), { reading: { vessel: "down" } }, read(BEGUN(OLD)));
    expect(await riteKukulu(stale.ports, {})).toMatchObject({ code: 1, data: { raised: true, refusal: "kukulu-begun-stale" } });
    expect(stale.said.join("\n")).toMatch(/lares rite land abandon=true tessera=/);
    const none = standingFakes(read([]), { reading: { vessel: "down" } });
    expect(await riteKukulu(none.ports, {})).toMatchObject({ code: 0, data: { begun: false, raised: true } });
    expect(none.calls).toEqual(["checkout", STAGE, `raise ${HEAD}`, STANDS, "keep-owed"]);
  });

  it("RED: a Ctrl+C at the admit leaves the new image standing locked at the floor: the locked standing read routes to the shim's re-admit (the raise), and the rite lands what the opened vessel reads; CONTROL: a locked vessel on another image still stops before anything spends", async () => {
    const f = standingFakes(null, { reading: { ...LIT, current: true } }, read(BEGUN()));
    const out = await riteKukulu(f.ports, {});
    expect(f.calls).toEqual(["checkout", STAGE, STANDS, `raise ${HEAD}`, STANDS, LANDI, "keep-owed"]);
    expect(out).toMatchObject({ code: 0, data: { resumed: true, landed: true, par: true } });
    expect(f.said.join("\n")).toMatch(/the standing vessel stands locked at the floor, so its begun halves read nowhere yet; the restand opens it \(its admit where owed\), and the rite lands what it reads then/);
    const g = standingFakes(null);
    expect(await riteKukulu(g.ports, {})).toMatchObject({ code: 1, data: { begun: false, stopped: "standing", refusal: "vessel-locked" } });
    expect(g.calls).toEqual(["checkout", STAGE, STANDS]);
    expect(g.said.join("\n")).toMatch(/reads no begun halves \(this vessel's key rests unopened\); nothing spent, nothing moved\. The vessel stands locked on another image than the head's: /);
  });

  it("RED: a standing read that stops the rite names the road that works: a composition that never finishes and a vessel locked on another image each name their clearing act under the pūlama; CONTROL: any other code names none", () => {
    expect(standingRoad("vessel-composing")).toMatch(/clears by a stop and a raise: `lares rite hoala` lights the faces, admits the image and raises the vessel under the pūlama; then run `lares rite kukulu` again/);
    expect(standingRoad("vessel-locked")).toMatch(/locked on another image than the head's: `lares rite hoala`/);
    expect(standingRoad("vessel-locked", true)).toMatch(/The pūlama has not admitted the image: `lares rite hoala`/);
    expect(standingRoad("daemon-unreachable")).toBeNull();
  });

  it("RED: the standing read always names a face, so a house with three faces open never reads FaceNotNamed: the operator's face where named, else face 0", () => {
    expect(standingEntryLine("main")).toEqual(["rite", "receipts", "rite=kukulu", "branch=main", "face=0"]);
    expect(standingEntryLine("main", 2)).toEqual(["rite", "receipts", "rite=kukulu", "branch=main", "face=2"]);
  });

  it("RED: the standing read and the begin name the face the operator names; the begin and each landing carry the image the host made", async () => {
    const f = standingFakes(read([]));
    await riteKukulu(f.ports, { face: 2 });
    expect(f.calls[2]).toBe("standing main face 2");
    expect(f.calls[3]).toBe(`rite-begin ${JSON.stringify({ rite: "kukulu", branch: "main", head: HEAD, image: IMAGE, face: 2 })}`);
    expect(f.calls).toContain(`rite-land ${JSON.stringify({ tessera: TESSERA, head: HEAD, image: IMAGE, face: 0 })}`);
  });

  it("RED: a Ctrl+C during the restand (the shim answers 130) names the interrupt and the resume, never a lost return, and keeps nothing before a landing", async () => {
    const f = standingFakes(read([]), { raise: 130 });
    const out = await riteKukulu(f.ports, {});
    expect(out).toMatchObject({ code: 1, data: { begun: true, landed: false, stopped: "raise", interrupted: true } });
    expect(f.said.join("\n")).toMatch(/kūkulu: interrupted during the restand; the begun halves rest and the offer stands, so `lares rite kukulu` resumes them and spends no lei/);
    expect(f.calls).not.toContain("keep-owed");
  });

  /** A fake house that holds its state across runs: the stage reads it, each entry and the raise move it. */
  function house(interruptAt: "light" | "admit") {
    const st = { vessel: "standing" as "standing" | "down", current: false, locked: false, offer: false, guests: [] as string[], landed: new Set<string>(), begins: 0, offers: 0, raises: 0, keeps: 0 };
    const said: string[] = [];
    const ports: RitePorts = {
      checkout: async () => ({ head: HEAD, branch: "main" }),
      stage: async () => ({ code: 0, reading: { ...READING, vessel: st.vessel, current: st.current, offer: st.offer } }),
      standing: async () => {
        if (st.locked) return { ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" };
        const open = st.vessel === "standing" ? st.guests.filter((t) => !st.landed.has(t)).map((tessera) => ({ face: "h0", ordinal: 0, tessera, head: HEAD, image: IMAGE })) : [];
        return { ok: true, begins: open, pending: pendingOf(open), offer: st.offer ? VOUCH() : null, offerBase: null };
      },
      raise: async () => {
        st.raises++;
        if (st.raises === 1) {
          // THE INTERRUPT: the light after the down (the vessel down); the admit after the up (the new image standing locked at
          // the floor).
          if (interruptAt === "light") st.vessel = "down";
          if (interruptAt === "admit") { st.current = true; st.locked = true; }
          return 130;
        }
        st.vessel = "standing"; st.current = true; st.locked = false;
        return 0;
      },
      keepOwed: async () => { st.keeps++; return 0; },
      entry: async (verb, args) => {
        if (verb === "rite-begin") { st.begins++; const tessera = String(st.begins).repeat(64); st.guests.push(tessera); return { ok: true, output: { rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera }], waits: [] } }; }
        if (verb === "rite-offer") { st.offers++; st.offer = true; return { ok: true, output: { lei: 1, faces: ["h0"], waits: [] } }; }
        st.landed.add(String(args["tessera"]));
        return { ok: true, output: { par: true } };
      },
      say: (line) => { said.push(line); },
    };
    return { st, ports, said };
  }

  for (const at of ["light", "admit"] as const) {
    it(`RED: a Ctrl+C at the ${at} prompt, then a re-run, lands par: one begin across both runs, one offer, no second return, the keep after the landing`, async () => {
      const h = house(at);
      expect(await riteKukulu(h.ports, {})).toMatchObject({ code: 1, data: { stopped: "raise", interrupted: true } });
      const again = await riteKukulu(h.ports, {});
      expect(again).toMatchObject({ code: 0, data: { resumed: true, landed: true, par: true } });
      expect([h.st.begins, h.st.offers, h.st.guests.length, h.st.landed.size, h.st.keeps]).toEqual([1, 1, 1, 1, 1]);
      expect(h.said.filter((l) => l.startsWith("kūkulu: begun;"))).toHaveLength(1);
      // CONTROL: a third run reads nothing standing, and the quiet day spends nothing.
      expect(await riteKukulu(h.ports, {})).toMatchObject({ code: 0, data: { begun: false, quiet: true } });
      expect(h.st.begins).toBe(1);
    });
  }

  it("RED: the host's standing read takes the vessel's `standing`, `pending`, `offer` and `offerBase`; an answer missing any of them refuses by name and reads no conferre", () => {
    const v = { face: "h2", group: "g2", branch: "main", head: HEAD, image: IMAGE };
    expect(standingOf({ rite: "kukulu", standing: [{ face: "h2", ordinal: 2, tessera: TESSERA, branch: "main", head: HEAD, image: IMAGE }], pending: [{ tessera: TESSERA, group: "g2", branch: "main", head: HEAD, image: IMAGE, face: "h2", lei: "l", n: 1 }], offer: [v], offerBase: null }, "main"))
      .toEqual({ ok: true, begins: [{ face: "h2", ordinal: 2, tessera: TESSERA, head: HEAD, image: IMAGE }], pending: [{ tessera: TESSERA, group: "g2", head: HEAD, image: IMAGE, face: "h2" }], offer: [v], offerBase: null });
    expect(standingOf({ receipts: [], conferre: { par: [], red: [{ tessera: TESSERA, rite: "kukulu", begun: "e", landed: null, branch: "main", head: HEAD, par: false, red: "landed-absent" }] } }, "main"))
      .toMatchObject({ ok: false, code: "kukulu-standing-unshaped" });
    expect(standingOf({ rite: "kukulu", standing: [], offer: null, offerBase: null }, "main")).toMatchObject({ ok: false, code: "kukulu-standing-unshaped" });
    expect(standingOf({ rite: "kukulu", standing: [], pending: [], offer: null }, "main")).toMatchObject({ ok: false, code: "kukulu-standing-unshaped" });
    expect(hostEntryLine("rite-receipts", { rite: "kukulu", branch: "main", face: 1 })).toEqual(["rite", "receipts", "rite=kukulu", "branch=main", "face=1"]);
    expect(plan("receipts", "rite=kukulu", "branch=main")).toEqual({ verb: "rite-receipts", args: { rite: "kukulu", branch: "main" } });
    expect(plan("begin", "rite=kukulu", "branch=main", `head=${HEAD}`, `image=${IMAGE}`)).toEqual({ verb: "rite-begin", args: { rite: "kukulu", branch: "main", head: HEAD, image: IMAGE } });
    expect(plan("land", `tessera=${TESSERA}`, `head=${HEAD}`, `image=${IMAGE}`)).toEqual({ verb: "rite-land", args: { tessera: TESSERA, head: HEAD, image: IMAGE } });
  });

  it("RED (the third read): the landing names the image the raise actually ran, as the vessel reports it, never the digest captured before the raise; a moved tag says so and lands over the image that runs", async () => {
    const f = standingFakes(read([]));
    f.ports.ranImage = async () => { f.calls.push("ran-image"); return D2; };
    await riteKukulu(f.ports, {});
    expect(f.calls.slice(-3)).toEqual(["ran-image", `rite-land ${JSON.stringify({ tessera: TESSERA, head: HEAD, image: D2, face: 0 })}`, "keep-owed"]);
    expect(f.said.join("\n")).toMatch(new RegExp(`the vessel runs ${D2}, not the image the begin bound \\(sha256:abab[0-9a-f]*\\)`));
    const same = standingFakes(read([]));
    same.ports.ranImage = async () => IMAGE;
    await riteKukulu(same.ports, {});
    expect(same.calls).toContain(LANDI);
    expect(same.said.join("\n")).not.toMatch(/the vessel runs/);
  });

  it("RED: the rollback hint stands only where EVERY pending half shares that one head and lands there; a matched half beside a stale one names the hand landing alone", async () => {
    const f = standingFakes(read([...BEGUN(OLD), { face: "h1", ordinal: 1, tessera: "9".repeat(64), head: HEAD, image: IMAGE }]));
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 1, data: { refusal: "kukulu-begun-stale" } });
    expect(f.said.join("\n")).toMatch(/lares rite land abandon=true tessera=/);
    expect(f.said.join("\n")).not.toMatch(/rollback=/);
  });

  it("RED: a debt read the vessel refuses after the raise exits NON-ZERO by name; CONTROL: a locked new vessel names the unlock and still exits non-zero", async () => {
    const f = standingFakes(read([]), { reading: { vessel: "down" } });
    f.ports.standing = async () => ({ ok: false, code: "face-log-unreadable", message: "h1 loads no log" });
    expect(await riteKukulu(f.ports, {})).toMatchObject({ code: 1, data: { raised: true, refusal: "face-log-unreadable" } });
    const g = standingFakes(read([]), { reading: { vessel: "down" } });
    g.ports.standing = async () => ({ ok: false, code: "vessel-locked", message: "this vessel's key rests unopened" });
    expect(await riteKukulu(g.ports, {})).toMatchObject({ code: 1, data: { raised: true, refusal: "vessel-locked", awaits: "unlock" } });
  });

  it("RED: a whole standing answer reads back whole, its offerBase beside it", () => {
    expect(standingOf({ rite: "kukulu", standing: [], pending: [], offer: null, offerBase: "sha256:" + "9".repeat(64) }, "main")).toEqual({ ok: true, begins: [], pending: [], offer: null, offerBase: "sha256:" + "9".repeat(64) });
  });
  it("RED (the fourth read): an image the raised vessel runs that reads nowhere (a failed inspect) lands nothing and never falls back to the staged digest; the halves wait for the next run", async () => {
    const f = standingFakes(read([]));
    f.ports.ranImage = async () => null;
    const out = await riteKukulu(f.ports, {});
    expect(out).toMatchObject({ code: 1, data: { begun: true, landed: false, refusal: "kukulu-ran-image-unread" } });
    expect(f.calls.some((c) => c.startsWith("rite-land"))).toBe(false);
    expect(f.calls).not.toContain("keep-owed");
    expect(f.said.join("\n")).toMatch(/the image the raised vessel runs reads nowhere, so no landing names it: `lares rite kukulu` lands the halves once it reads, and spends no lei/);
  });

});
