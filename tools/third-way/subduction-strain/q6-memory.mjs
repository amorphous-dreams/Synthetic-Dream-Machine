// Q6: what each extra backend costs, at 1, 5 and 20. Every reading runs in its own process, three runs each, medians.
// idle: a backend with its repo. linked: each also holds one live link to one server process and one 300-change document open.
import { fork } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"
const me = import.meta.filename
if (process.argv[2] === "house") {
  const { serve } = await import("./lib.mjs"); const s = await serve()
  const h = await s.repo.create({ log: [] })
  for (let i = 0; i < 300; i++) await h.change(d => { d.log.push("entry number " + i) })
  process.send({ url: s.url, doc: h.url }); await new Promise(() => {})
}
if (process.argv[2] === "child") {
  const [, , , n, mode, url, doc] = process.argv
  const { client, Repo, SubductionBackend, wasmMB, sleep } = await import("./lib.mjs")
  const { SQLiteStorageAdapter } = await import("@automerge/automerge-repo-subduction-storage-sqlite")
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "q6-"))
  const read = async () => { for (let i = 0; i < 4; i++) { globalThis.gc(); await sleep(80) } const m = process.memoryUsage(); return { rss: m.rss / 2 ** 20, heap: m.heapUsed / 2 ** 20, wasm: wasmMB() } }
  { const b = new SubductionBackend(); const r = new Repo({ backend: b }); await r.create({ warm: 1 }); await r.shutdown() }
  const a = await read(), keep = []
  const raise = async round => {
  for (let i = 0; i < +n; i++) {
    const storage = mode === "sqlite" ? new SQLiteStorageAdapter(path.join(dir, round + "-" + i + ".sqlite")) : undefined
    if (mode === "linked") { const c = client(url); await c.adapter.connected(); const h = await c.repo.find(doc); if (h.doc().log.length !== 300) throw new Error("short document"); keep.push(c, h) }
    else { const r = new Repo({ backend: new SubductionBackend({ storage }) }); if (storage) await r.create({ touch: i }); keep.push(r) }
  }
  }
  await raise(0)
  await sleep(500); const b = await read()
  for (const k of keep) await (k.repo ?? k).shutdown?.()
  keep.length = 0; await sleep(300); const z = await read()
  await raise(1); await sleep(300); const y = await read()
  process.send({ left: z.rss - a.rss, again: y.rss - a.rss, rss: b.rss - a.rss, heap: b.heap - a.heap, wasm: b.wasm - a.wasm, base: a.rss, n: +n })
  fs.rmSync(dir, { recursive: true, force: true }); process.exit(0)
}
const house = fork(me, ["house"]); const { url, doc } = await new Promise(r => house.once("message", r))
const one = (n, mode) => new Promise((r, j) => { const c = fork(me, ["child", n, mode, url, doc], { execArgv: ["--expose-gc"] }); c.once("message", r); c.once("exit", x => x && j(new Error("child " + x))) })
const mid = (xs, k) => xs.map(x => x[k]).sort((p, q) => p - q)[xs.length >> 1]
console.log("mode    n   total rss MB   per backend   heap/each   wasm growth MB   rss spread")
for (const mode of ["idle", "linked", "sqlite"]) for (const n of [1, 5, 20]) {
  const xs = await Promise.all([1, 2, 3].map(() => one(n, mode)))
  console.log(mode.padEnd(7), String(n).padEnd(3), mid(xs, "rss").toFixed(1).padStart(8), (mid(xs, "rss") / n).toFixed(2).padStart(14), (mid(xs, "heap") / n).toFixed(2).padStart(12), mid(xs, "wasm").toFixed(1).padStart(13), "      ", xs.map(x => x.rss.toFixed(1)).join(" / "), " left after shutdown", mid(xs, "left").toFixed(1), " raised again", mid(xs, "again").toFixed(1), " base", mid(xs, "base").toFixed(0))
}
house.kill(); process.exit(0)
