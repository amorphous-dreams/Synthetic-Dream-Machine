// Q1d: reconnects alone, no edits. What does each one leave in the server process? Arms: cut (dead socket), close (clean), steady.
import { fork } from "node:child_process"
import { serve, client, say, sleep, sockets, until, wasmMB, N } from "./lib.mjs"
N.setSubductionLogLevel("error")
const [, me, role, arm, docs = "1"] = process.argv
if (role === "server") {
  const s = await serve(); const urls = []; for (let i = 0; i < +docs; i++) urls.push((await s.repo.create({ i })).url)
  const by = new Map(); let conns = 0; s.wss.on("connection", (w, q) => { conns++; by.set(q.url, w); w.on("close", () => by.get(q.url) === w && by.delete(q.url)) })
  process.on("message", async m => { if (m.cut) return by.get(m.cut)?.terminate(); for (let i = 0; i < 5; i++) { globalThis.gc(); await sleep(60) } const u = process.memoryUsage(); process.send({ conns, heap: u.heapUsed / 2 ** 20, rss: u.rss / 2 ** 20, ext: u.external / 2 ** 20, wasm: wasmMB() }) })
  process.send({ url: s.url, urls }); await new Promise(() => {})
}
const SECS = +(process.env.SECS ?? 40), run = async (how, n) => {
  const sv = fork(me, ["server", how, n], { execArgv: ["--expose-gc"] }); const { url, urls } = await new Promise(r => sv.once("message", r))
  const stat = () => new Promise(r => { sv.once("message", r); sv.send({ stat: 1 }) })
  const cs = [0, 1, 2].map(i => client(`${url}/?c=${i}`, {}, { retry: { initialMs: 2, maxMs: 10, stableMs: 1 } })); await Promise.all(cs.map(c => c.adapter.connected()))
  await Promise.all(cs.flatMap(c => urls.map(u => c.repo.find(u)))); await sleep(500)
  const reads = [await stat()]; const end = performance.now() + SECS * 1000
  for (let part = 1; part <= 4; part++) {
    await Promise.all(cs.map(async (c, i) => { while (performance.now() < end - SECS * 1000 * (1 - part / 4)) { if (how === "steady") { await sleep(50); continue } how === "cut" ? sv.send({ cut: `/?c=${i}` }) : sockets.get(`${url}/?c=${i}`).close(); await until(() => c.adapter.status !== "connected", 1000, 2); await until(() => c.adapter.status === "connected", 8000, 2) } }))
    reads.push(await stat())
  }
  await Promise.all(cs.map(c => c.repo.shutdown())); await sleep(500); reads.push(await stat()); sv.kill()
  const a = reads[0], z = reads.at(-1), d = z.conns - a.conns
  say(`${how}, ${n} open document(s): reconnects`, d, "| heap MB", reads.map(r => +r.heap.toFixed(1)), "| rss MB", reads.map(r => Math.round(r.rss)), "| engine MB", a.wasm, "->", z.wasm, d ? `| heap left per reconnect ${((z.heap - a.heap) * 1024 / d).toFixed(1)} KB` : "")
}
await Promise.all([run("cut", "1"), run("close", "1"), run("cut", "10"), run("steady", "1")])
process.exit(0)
