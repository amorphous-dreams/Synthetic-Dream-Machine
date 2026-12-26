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

test("a granted document under another slot's name", async () => {
  const W = "lararium", P = "lar:///ha.ka.ba/zz/";
  const disk = (w: string) => execSync(`grep -rl ${w} ${lar.root}/faces ${lar.root}/realms 2>/dev/null || true`).toString().trim().split("\n").map((p) => p.replace(lar.root, ""));
  say("put zero", (await ask("tiddler-put", { recipe: W, title: P + "zero", text: "ZEROWORD", create: true })).said);
  await wear(1); await sleep(2000);
  say("put one", await ask("tiddler-put", { recipe: W, title: P + "one", text: "ONEPRIVATEWORD", create: true }).then((r) => [r.said, r.out?.bag]));
  const where = await ask("where", { tiddler: P + "one", recipe: W, wiki: W }); say("where", where.ok, JSON.stringify(where.out ?? where.said).slice(0, 1800));
  const urls = [...new Set(JSON.stringify(where.out ?? "").match(/automerge:[A-Za-z0-9]+/g) ?? [])]; say("urls", urls);
  await sleep(4000); say("disk before", disk("ONEPRIVATEWORD"));
  const seatAsk = async (verb: string, args: any) => { const o = readVerbOutcome(await invokeLocal(verb, args, me, { dataDir: vesselStorageDir(lar), env: { CLAUDECODE: "1" } })); return o.ok ? JSON.stringify(o.output).slice(0, 400) : o.error; };
  for (const u of urls) { say("SEAT joins workingUrl =", u, await seatAsk("wiki-act", { wiki: W, verb: "layers-join", args: { workingUrl: u } })); 
    say(" status", await ask("wiki-status", { recipe: W }).then((r) => r.ok ? r.out.layers?.map((x: any) => `${x.bag.split("/").slice(-2).join("/")} r${x.read} w${x.write}`) : r.said));
    await sleep(6000); say(" disk", disk("ONEPRIVATEWORD")); 
    say(" get one", await ask("tiddler-get", { recipe: W, title: P + "one" }).then((r) => [r.said.slice(0, 200), r.out?.tiddler?.bag, r.out?.tiddler?.fields?.text]));
    say(" filter", await ask("wiki-filter", { recipe: W, filter: `[prefix[${P}]]` }).then((r) => r.ok ? r.out.titles : r.said));
    say(" put next", await ask("tiddler-put", { recipe: W, title: P + "next", text: "NEXT", create: true }).then((r) => [r.said.slice(0, 200), r.out?.bag, r.out?.rested])); }
  await wear(0); await sleep(2000); await ask("wiki-filter", { recipe: W, filter: "x" });
  say("h0 sees", [...await titles(W, P)]); say("disk end", disk("ONEPRIVATEWORD"));
});
