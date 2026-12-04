/**
 * kukulu-one-lei — ONE KUKULU LEI CARRIES THE RITE (operator rulings, 2026-12-03 late): the kukulu lei carries every ocap a raise
 * needs (begin, admit, vest, wake), one return per raise keyed by intent (head + custody root), any hand steps in at any phase and a
 * re-run with the same intent spends nothing twice; the struck fire counts 50 handed links, and every vested handoff says the links
 * that remain.
 *
 * Every rite port answers from a FAKE: no shim runs, no container, no lei strings or spends.
 * Meme: lar:///ha.ka.ba/kahua/memory/work/one-kukulu-lei
 */
import { describe, expect, it } from "vitest";
import { riteKukulu, type RitePorts, type RiteVerbAnswer, type StandReading } from "../src/rite-kukulu.js";

const HEAD = "a".repeat(40), TESSERA = "c".repeat(64), IMAGE = "sha256:" + "ab".repeat(32);
const TO = "c".repeat(64), CLOSURE = "sha256:" + "9".repeat(64);
const READING: StandReading = { revision: HEAD, image: IMAGE, how: "built", vessel: "standing", current: false, pulama: "off", lit: null, admitted: null, offer: false };

function fakes(over: { reading?: Partial<StandReading>; tty?: boolean; keeper?: { to: string; closure: string } | null; leiStands?: boolean | string | null; leiSpend?: boolean; admitByLei?: boolean; begin?: RiteVerbAnswer; leiLeft?: number | null } = {}) {
  const calls: string[] = [], said: string[] = [];
  const ports: RitePorts = {
    checkout: async () => ({ head: HEAD, branch: "main" }),
    stage: async () => ({ code: 0, reading: { ...READING, ...over.reading } }),
    raise: async (rev, keeper) => { calls.push(`raise ${rev}${keeper ? ` --keeper-to ${keeper.to}` : ""}`); return 0; },
    ...(over.keeper === undefined ? {} : { keeperStand: async () => { calls.push("keeper-stand"); return over.keeper ?? null; } }),
    ...(over.leiStands === undefined ? {} : { leiStands: async () => over.leiStands as boolean | string | null }),
    ...(over.leiSpend === undefined ? {} : { keeperLeiSpend: async (rev: string, branch: string) => { calls.push(`keeper-lei-spend ${rev} ${branch}`); return over.leiSpend as boolean; } }),
    ...(over.admitByLei === undefined ? {} : { admitByLei: async () => { calls.push("admit-by-lei"); return over.admitByLei as boolean; } }),
    tty: () => over.tty ?? false,
    row: async (verb, args) => {
      calls.push(`${verb} ${JSON.stringify(args)}`);
      if (verb === "rite-begin") return over.begin ?? { ok: true, output: { rite: "kukulu", faces: [{ face: "h0", ordinal: 0, tessera: TESSERA }], waits: [] } };
      if (verb === "rite-offer") return { ok: true, output: { lei: 1, faces: ["h0"], waits: [] } };
      return { ok: true, output: { tessera: TESSERA, rite: "kukulu", par: true } };
    },
    say: (line) => { said.push(line); },
  };
  return { ports, calls, said };
}

describe("RED the struck fire counts fifty, and every vested handoff names the links that remain", () => {
  it("a raise that vests the keeper's successor says the handed links left before the struck fire, counting this vest", async () => {
    const f = fakes({ reading: { pulama: "moved", lit: true, keeper: "lei", remain: 38 }, keeper: { to: TO, closure: CLOSURE }, leiSpend: true, leiStands: true });
    const out = await riteKukulu(f.ports, {});
    expect(out.code, f.said.join("\n")).toBe(0);
    expect(f.calls).toContain(`raise ${HEAD} --keeper-to ${TO}`);
    expect(f.said.join("\n")).toMatch(/kūkulu: vested · 37 handed links remain before the struck fire/);
    expect(out.data).toMatchObject({ remain: 37 });
  });

  it("CONTROL: a raise that carries no keeper move says no remaining line", async () => {
    const f = fakes({ reading: { remain: 38 } });
    await riteKukulu(f.ports, {});
    expect(f.said.join("\n")).not.toMatch(/handed links? remains?/);
  });
});

describe("RED one lei: the kukulu lei's keeper half carries the wake and the admit, and no hoʻāla lei stands apart", () => {
  it("a keeper owed its light raises under the kukulu lei's keeper half, and no line names a second lei", async () => {
    const f = fakes({ reading: { pulama: "moved", lit: true, hoala: true }, keeper: { to: TO, closure: CLOSURE } });
    expect((await riteKukulu(f.ports, {})).code).toBe(0);
    const said = f.said.join("\n");
    expect(said).toMatch(/the kukulu lei's keeper half holds a return: the raise wakes the keeper under the lei with no route/);
    expect(said).not.toMatch(/hoʻāla lei/);
  });

  it("a new image with no vessel standing admits under the keeper half before the raise; a refusal names the kukulu lei's stringing, never rite=hoala", async () => {
    const STOPPED: Partial<StandReading> = { pulama: "closure-level", lit: true, admitted: false, vessel: "down", hoala: true };
    const ok = fakes({ reading: STOPPED, admitByLei: true });
    await riteKukulu(ok.ports, {});
    expect(ok.said.join("\n")).toMatch(/the kukulu lei's keeper half admitted the image of a{12} before the raise/);
    const no = fakes({ reading: STOPPED, admitByLei: false });
    await riteKukulu(no.ports, {});
    expect(no.said.join("\n")).toMatch(/string the kukulu lei \(lares lei kui rite=kukulu returns=<n> all=true\)/);
    expect(no.said.join("\n")).not.toMatch(/rite=hoala|hoʻāla lei/);
  });
});
