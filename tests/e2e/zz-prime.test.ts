import { test, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, vesselStorageDir, foundStagedHearth, stageDir, type LarInstance } from "../harness/instance.js";
import { runVerbAsFace } from "../../packages/lares-cli/src/verb-call.js";
import { realmWorkingLayerDocUrl } from "../../packages/lararium-mesh/src/working-layer.js";
import { execSync } from "node:child_process";
import { invokeLocal, queryReceipt } from "../../packages/lares-cli/src/local-connector.js";
import { readVerbOutcome } from "../../packages/lares-cli/src/verb-result.js";
import { loadVesselVerifyingKey } from "../../packages/lararium-node/dist/src/index.js";
import { withLarRoot } from "../harness/with-lar-root.js";
const OUT = process.env["ZZ_OUT"]!;
const say = (...a: unknown[]) => { const l = a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" "); appendFileSync(OUT, l + "\n"); };
const DOOR = join(new URL("../..", import.meta.url).pathname, "tools/unlock-test-custody.mjs");
let lar: LarInstance, door: any, me = "";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let n = 0;
type R = { t: string; id: string; ok: boolean | null; said: string; ms: number; out?: any };
/** One ask; a hang reads after 150 s. */
async function ask(verb: string, args: Record<string, unknown>, cap = 150_000): Promise<R> {
  const id = `zz-${++n}-${Math.random().toString(36).slice(2)}`, from = Date.now(), t = String(args["title"] ?? verb);
  const p = invokeLocal(verb, args, me, { requestId: id, dataDir: vesselStorageDir(lar), env: {} }).then((r) => { const o = readVerbOutcome(r); return { t, id, ok: o.ok, said: o.ok ? "ok" : String(o.error), out: o.output, ms: Date.now() - from }; }, (e) => ({ t, id, ok: null, said: `THROW ${String(e).slice(0, 200)}`, ms: Date.now() - from }));
  return Promise.race([p, sleep(cap).then(() => ({ t, id, ok: null, said: `HANG ${cap}ms`, ms: cap }))]);
}
const wear = async (face: number, lock = true) => { const a = Date.now(); const l = lock ? await door.unlockTestCustody(lar.root, "lock") : null; const u = await door.unlockTestCustody(lar.root, "unlock", face); say(`  wear h${face}`, lock ? { locked: l?.locked } : "", { reading: u?.reading, wears: u?.wears, held: u?.held }, `${Date.now() - a}ms`); return u; };
const titles = async (wiki: string, prefix: string) => { for (let i = 0; i < 40; i++) { const r = await ask("wiki-filter", { recipe: wiki, filter: `[prefix[${prefix}]]`, limit: 500 }); if (r.ok) return new Set<string>(r.out.titles); say("   filter", r.said.slice(0, 160)); await sleep(1000); } return new Set<string>(); };
const tally = (rs: R[]) => { const m: Record<string, number> = {}; for (const r of rs) { const k = r.said.replace(/zz-\S+/g, "ID").replace(/lar:\S+/g, "URI").slice(0, 230); m[k] = (m[k] ?? 0) + 1; } return m; };

beforeAll(async () => {
  writeFileSync(OUT, "");
  const root = mkdtempSync(join(stageDir(), "lares-zz-hang-"));
  process.env["LAR_ROOT"] = root;
  lar = await openStaged({ root, tag: "zz", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "zero", ["one"]); } });
  await awaitRendezvous(lar);
  door = await import(DOOR);
  me = await withLarRoot(root, async () => `0x${await loadVesselVerifyingKey()}`);
  say("init", (await ask("init-wiki", { slug: "workshop" })).said);
  await wear(1);
  await wear(0);
});
afterAll(async () => { writeFileSync(OUT + ".daemon", lar.bootLog()); say("LOG TAIL faults:\n" + lar.bootLog().split("\n").filter((l) => /ault|rror|vessel-pool|handshake|unsaved|lost/i.test(l)).slice(-120).join("\n")); await lar?.stop(); });


const as = async (face: number, verb: string, args: Record<string, unknown>) => { const o = readVerbOutcome(await runVerbAsFace(verb, args, face, { dataDir: vesselStorageDir(lar) })); return o.ok ? o.output : o.error; };

test("wear while busy", async () => {
  const P = "lar:///ha.ka.ba/zz/";
  const watched = (wiki: string) => { const from = Date.now(); return as(0, "filter-watch", { recipe: wiki, filter: `[prefix[${P}never]]` }).then((r: any) => `${JSON.stringify(r?.band ?? r).slice(0, 260)} after ${Date.now() - from}ms`, (e) => `THROW ${String(e).slice(0, 260)} after ${Date.now() - from}ms`); };
  const turn = async (label: string, face: number, lock: boolean) => { const mark = lar.bootLog().length; const r = await Promise.race([wear(face, lock).then(() => "landed"), sleep(120_000).then(() => "HANG 120s")]); say(label, "wear", r); if (r !== "landed") { say("daemon said since:", lar.bootLog().slice(mark).slice(-5000)); throw new Error("hang"); } };
  const steps = (process.env["ZZ_STEPS"] ?? "writes,watch,both,lockwatch").split(",");
  for (const [n, full] of steps.entries()) { const [step, wiki = "lares"] = full.split(":") as [string, string?];
    say("STEP", full);
    await ask("wiki-filter", { recipe: wiki, filter: "x" }); await sleep(1500); say("  prime", (await ask("wiki-filter", { recipe: wiki, filter: "x" })).said.slice(0, 160)); const w = !step.includes("writes") ? watched(wiki) : null; if (w) await sleep(1500);
    const ps = /writes|both/.test(step) ? Array.from({ length: 6 }, (_, i) => sleep(i * 40).then(() => ask("tiddler-put", { recipe: wiki, title: `${P}${step}${n}-${i}`, text: "x", create: true }, 100_000))) : [];
    await sleep(150);
    if (step.startsWith("two")) { const more = Array.from({ length: 6 }, (_, i) => sleep(i * 400).then(() => ask("tiddler-put", { recipe: wiki, title: `${P}${step}${n}-m${i}`, text: "x", create: true }, 200_000))); const both = Promise.all([wear(1, true), sleep(400).then(() => wear(0, true))]).then(() => "landed"); say("two in a row", await Promise.race([both, sleep(300_000).then(() => "HANG 300s")])); const st = await ask("wiki-status", { recipe: "default" }); say("  now face", st.out?.face, st.said.slice(0, 120)); const ms = await Promise.all(more); say("  meanwhile", tally(ms)); ps.push(...ms.map((m) => Promise.resolve(m))); await turn("settle", 1, true); } else await turn(step, 1, step.startsWith("lock"));
    if (w) say("  watch", await Promise.race([w, sleep(20_000).then(() => "HANG")]));
    const rs = await Promise.all(ps); say("  puts", tally(rs));
    const u = await titles(wiki, P);
    await turn(step + " back", 0, true); await ask("wiki-filter", { recipe: wiki, filter: "x" });
    const b = await titles(wiki, P);
    say("  h1 sees", [...u].map((t) => t.slice(P.length)), "h0 sees", [...b].map((t) => t.slice(P.length)));
    for (const r of rs) { if (r.ok && !b.has(r.t)) say("  !! LOST", r.t, r.out); if (!r.ok && b.has(r.t)) say("  ~ not ok yet stands", r.t, r.said.slice(0, 250)); if (u.has(r.t)) say("  !! WRONG FACE", r.t); }
  }
});
