import { test, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { openStaged, awaitRendezvous, vesselStorageDir, foundStagedHearth, stageDir, type LarInstance } from "../harness/instance.js";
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
  const root = mkdtempSync(join(stageDir(), "lares-zz-switch-"));
  lar = await openStaged({ root, tag: "zz", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "zero", ["one"]); } });
  await awaitRendezvous(lar);
  door = await import(DOOR);
  me = await withLarRoot(root, async () => `0x${await loadVesselVerifyingKey()}`);
  say("init", (await ask("init-wiki", { slug: "workshop" })).said);
  await wear(1); say("init as one", (await ask("init-wiki", { slug: "ones" })).said);
  await wear(0);
});
afterAll(async () => { say("LOG TAIL faults:\n" + lar.bootLog().split("\n").filter((l) => /ault|rror|vessel-pool|handshake|unsaved|lost/i.test(l)).slice(-120).join("\n")); await lar?.stop(); });

test("walk", async () => {
  const wikis = ["workshop", "lararium", "lares"];
  // each round: a switch at a different depth into a burst of first writes / later writes
  for (const [round, [wiki, delay, lock, target]] of ([["lararium", 60, true, 1], ["lararium", 60, true, 0], ["workshop", 0, true, 1], ["workshop", 0, true, 0], ["workshop", 15, false, 1], ["workshop", 15, false, 0], ["workshop", 200, true, 1], ["workshop", 200, true, 0], ["workshop", 600, false, 1], ["workshop", 600, false, 0]] as [string, number, boolean, number][]).entries()) {
    const from = 1 - target, pre = `lar:///ha.ka.ba/zz/r${round}/`;
    const watch = ask("filter-watch", { recipe: wiki, filter: `[prefix[lar:///ha.ka.ba/never/]]` }, 200_000);
    await sleep(wiki === "lararium" && round === 0 ? 0 : 400);
    const puts = Array.from({ length: 8 }, (_, i) => ask("tiddler-put", { recipe: wiki, title: `${pre}a${i}`, text: `by h${from}`, create: true }));
    await sleep(delay);
    const move = wear(target, lock);
    const late = Array.from({ length: 6 }, (_, i) => sleep(i * 150).then(() => ask("tiddler-put", { recipe: wiki, title: `${pre}b${i}`, text: "late", create: true })));
    await move;
    const a = await Promise.all(puts), b = await Promise.all(late);
    say(`ROUND ${round} ${wiki} h${from}->h${target} delay ${delay} lock ${lock}`); say("  early", tally(a)); say("  late", tally(b));
    const under = await titles(wiki, pre);
    say(`  stands under h${target}:`, [...under].map((t) => t.slice(pre.length)).join(","));
    const receipts = await Promise.all(a.filter((r) => r.ok === null).slice(0, 3).map((r) => queryReceipt(r.id, { dataDir: vesselStorageDir(lar) }).then((x) => `${x.state}:${(x.errorMessage ?? "").slice(0, 150)}`, (e) => String(e))));
    if (receipts.length) say("  receipts of the unanswered", receipts);
    // back to the asker's face for the truth
    await wear(from);
    const back = await titles(wiki, pre);
    say(`  stands under h${from}:`, [...back].map((t) => t.slice(pre.length)).join(","));
    for (const r of a) if (r.ok && !back.has(r.t)) say("  !! LOST: answered ok, absent under the asker", r.t, r.out);
    for (const r of a) if (r.ok && r.out?.rested === false) say("  note unrested", r.t, r.out.restWhy);
    for (const r of a) if (!r.ok && back.has(r.t)) say("  ~ refused/unanswered yet stands:", r.t, r.said.slice(0, 260));
    for (const r of a) if (under.has(r.t)) say("  ? early title visible under the new face", r.t);
    for (const r of b) if (r.ok && !back.has(r.t) && !under.has(r.t)) say("  !! LOST late", r.t, r.out);
    for (const r of b) if (r.ok) say("  late landed", r.t.slice(pre.length), "face", r.out?.face, "old", back.has(r.t), "new", under.has(r.t));
    const w = await watch; say("  watch", w.ok, w.said.slice(0, 250), w.out ? { band: w.out.band } : "", `${w.ms}ms`);
    await wear(target);
  }
});
