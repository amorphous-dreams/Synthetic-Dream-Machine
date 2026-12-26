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
test("two faces", async () => {
  const W = "lararium", T = "lar:///ha.ka.ba/zz/zero-secret", WORD = "ZEROSECRETWORD";
  const look = async (l: string) => {
    say(l, "get", await ask("tiddler-get", { recipe: W, title: T }).then((r) => [r.ok, r.said.slice(0, 200), r.out?.tiddler?.fields?.text, r.out?.tiddler?.bag]));
    say(l, "filter", await ask("wiki-filter", { recipe: W, filter: "[prefix[lar:///ha.ka.ba/zz/]]" }).then((r) => r.ok ? r.out.titles : r.said));
    say(l, "filter-text", await ask("wiki-filter", { recipe: W, filter: `[[${T}]get[text]]` }).then((r) => r.ok ? r.out.titles : r.said));
    say(l, "render", await ask("wiki-render", { recipe: W, text: `{{${T}}}`, as: "text" }).then((r) => r.ok ? r.out : r.said));
    say(l, "status", await ask("wiki-status", { recipe: W }).then((r) => r.ok ? r.out.layers?.map((x: any) => `${x.bag.split("/").slice(-2).join("/")} r${x.read} w${x.write}`) : r.said));
    await sleep(4000);
    say(l, "disk", execSync(`grep -rl ${WORD} --include=* ${lar.root}/faces ${lar.root}/realms 2>/dev/null || true`).toString().trim().split("\n").map((p) => p.replace(lar.root, "")));
  };
  say("put zero", await ask("tiddler-put", { recipe: W, title: T, text: WORD, create: true }).then((r) => [r.ok, r.said, r.out?.bag]));
  await look("h0");
  await wear(1); // both lit, h1 worn
  await sleep(3000);
  await look("h1 before");
  const seat = await ask("working-layer-seat", { slug: W }); say("seat", seat.out ?? seat.said);
  say("put one", await ask("tiddler-put", { recipe: W, title: "lar:///ha.ka.ba/zz/one", text: "one", create: true }).then((r) => [r.ok, r.said, r.out?.bag]));
  await look("h1 after its first write");
  const url = realmWorkingLayerDocUrl(seat.out.realms[0], W);
  const j = await ask("wiki-act", { wiki: W, verb: "layers-join", args: { workingUrl: url } }, 40_000); say("JOIN zero's working by hand", j.ok, j.said, j.out);
  await look("h1 after join");
  const TW = "lar:///ha.ka.ba/zz/one-after";
  say("put one after", await ask("tiddler-put", { recipe: W, title: TW, text: "ONEWORD", create: true }).then((r) => [r.ok, r.said, r.out?.bag, r.out?.rested, r.out?.restWhy]));
  // a sibling's session over the new road
  say("h0 session get", await as(0, "tiddler-get", { recipe: W, title: T }));
  say("h0 session put", await as(0, "tiddler-put", { recipe: W, title: "lar:///ha.ka.ba/zz/sib", text: "sib", create: true }));
  say("h0 session act", await as(0, "wiki-act", { wiki: W, verb: "layers-join", args: {} }));
  await wear(0); await sleep(3000);
  say("under h0:", [...await titles(W, "lar:///ha.ka.ba/zz/")]);
});
