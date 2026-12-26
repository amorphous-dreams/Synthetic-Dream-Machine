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
  const root = mkdtempSync(join(stageDir(), "lares-zz-switch-"));
  lar = await openStaged({ root, tag: "zz", found: async (cli, staged) => { await foundStagedHearth(cli, staged, "zero", ["one"]); } });
  await awaitRendezvous(lar);
  door = await import(DOOR);
  me = await withLarRoot(root, async () => `0x${await loadVesselVerifyingKey()}`);
  say("init", (await ask("init-wiki", { slug: "workshop" })).said);
  await wear(1);
  await wear(0);
});
afterAll(async () => { say("LOG TAIL faults:\n" + lar.bootLog().split("\n").filter((l) => /ault|rror|vessel-pool|handshake|unsaved|lost/i.test(l)).slice(-120).join("\n")); await lar?.stop(); });


const as = async (face: number, verb: string, args: Record<string, unknown>) => { const o = readVerbOutcome(await runVerbAsFace(verb, args, face, { dataDir: vesselStorageDir(lar) })); return o.ok ? o.output : o.error; };

test("switches", async () => {
  const P = "lar:///ha.ka.ba/zz/";
  say("wikis", await ask("list-wikis", {}).then((r) => JSON.stringify(r.out ?? r.said).match(/bags\/[a-z-]+/g)));
  const burst = (wiki: string, pre: string, by: string) => Array.from({ length: 6 }, (_, i) => sleep(i * 40).then(() => ask("tiddler-put", { recipe: wiki, title: `${P}${pre}${i}`, text: `by ${by}`, create: true })));
  const watched = (face: number, wiki: string) => { const from = Date.now(); return Promise.race([as(face, "filter-watch", { recipe: wiki, filter: `[prefix[${P}never]]` }).then((r: any) => `${JSON.stringify(r?.band ?? r).slice(0, 260)} after ${Date.now() - from}ms`, (e) => `THROW ${String(e).slice(0, 260)} after ${Date.now() - from}ms`), sleep(200_000).then(() => "HANG 200s")]); };
  const check = async (label: string, wiki: string, rs: R[], asker: number, other: number) => {
    // worn: `other` now; then the asker's face
    const u = await titles(wiki, P); await wear(asker); const b = await titles(wiki, P);
    say(label, "answers", tally(rs)); say(label, `under h${other}`, [...u].map((t) => t.slice(P.length)), `under h${asker}`, [...b].map((t) => t.slice(P.length)));
    for (const r of rs) { if (r.ok && !b.has(r.t)) say("  !! LOST answered ok, absent", r.t, r.out); if (r.ok && r.out?.rested === false) say("  unrested", r.t, r.out.restWhy); if (!r.ok && b.has(r.t)) say("  ~ not ok yet stands", r.t, r.said.slice(0, 300)); if (u.has(r.t)) say("  !! WRONG FACE sees", r.t); }
  };
  // 1. a first write into an unminted wiki, a session watch in it, and one unlock straight to the other face
  let w = watched(0, "lares"); await sleep(1500);
  let ps = burst("lares", "s", "h0"); await sleep(130);
  await wear(1, false); say("watch1", await w); await check("S1 direct wear", "lares", await Promise.all(ps), 0, 1);
  // 2. two switches in a row, frames sent back to back, a write and a watch inside
  w = watched(0, "lares"); await sleep(1500);
  ps = burst("lares", "d", "h0"); await sleep(200);
  const two = [wear(1, false), sleep(30).then(() => wear(0, false))]; const more = burst("lares", "e", "?");
  await Promise.all(two); say("watch2", await w);
  const st = await door.unlockTestCustody(lar.root, "status"); say("stands", { worn: st?.wears ?? st?.worn, st: JSON.stringify(st).slice(0, 200) });
  const rs = [...await Promise.all(ps), ...await Promise.all(more)];
  await wear(1); await check("S2 two in a row", "lares", rs, 0, 1);
  // 3. a lock alone, mid burst, then the same face again
  w = watched(0, "lares"); await sleep(1000); ps = burst("lares", "l", "h0"); await sleep(120);
  await door.unlockTestCustody(lar.root, "lock"); say("watch3", await w); const l = await Promise.all(ps); await wear(1); await check("S3 lock", "lares", l, 0, 1);
  // 4. lock then wear then wear, writes at every moment
  const all: R[] = []; let on = true; let k = 0;
  const pump = (async () => { while (on) { all.push(await ask("tiddler-put", { recipe: "lares", title: `${P}p${k++}`, text: "pump", create: true })); await sleep(20); } })();
  await sleep(300); await wear(1, false); await sleep(1000); await wear(0, false); await sleep(1000); on = false; await pump;
  const u0 = await titles("lares", P + "p"); await wear(1); const u1 = await titles("lares", P + "p");
  say("S4 pump", all.length, tally(all));
  for (const r of all) { const f = r.out?.face; if (r.ok) { const mine = f === 0 ? u0 : u1, not = f === 0 ? u1 : u0; if (!mine.has(r.t)) say("  !! LOST", r.t, "face", f, r.out); if (not.has(r.t)) say("  !! BOTH FACES", r.t, f); } else if (u0.has(r.t) || u1.has(r.t)) say("  ~ not ok yet stands", r.t, r.said.slice(0, 300)); }
  say("S4 h0", u0.size, "h1", u1.size);
});
