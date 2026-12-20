// Q1: one long-lived server process on sqlite; four clients, each dropping and returning CYCLES times while edits flow both ways.
// arms: control (same edits, no drops) · drop (socket cut, same peer redials at once) · overlap (the same signer opens a
// second link before the first one is cut: the twice-listed peer of upstream 274) · DEBUG_WASM=1 picks the debug build.
import { fork } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"
import { serve, client, say, sleep, sockets, until, wasmMB, N, seed, Repo, SubductionBackend } from "./lib.mjs"
import { SQLiteStorageAdapter } from "@automerge/automerge-repo-subduction-storage-sqlite"
const [, me, role, arm, cycles] = process.argv
const CLIENTS = 4, DOCS = 5
process.on("unhandledRejection", e => { say("UNHANDLED", String(e?.message ?? e).slice(0, 200)); bad++ })
let bad = 0
if (role === "server") {
  N.setSubductionLogLevel?.("error")
  const s = await serve({ signer: N.createMemorySigner(seed(1)), storage: new SQLiteStorageAdapter(cycles) })
  const docs = []; for (let i = 0; i < CLIENTS * DOCS; i++) docs.push(await s.repo.create({ from: {} }))
  let edits = 0, conns = 0; const socks = new Set(); let dupes = 0
  const by = new Map()
  s.wss.on("connection", (w, q) => { conns++; by.set(q.url, w); socks.add(w); w.on("close", () => socks.delete(w)) })
  process.on("message", async m => {
    if (m === "stat") {
      for (let i = 0; i < 3; i++) { globalThis.gc(); await sleep(30) }
      let peers, err; try { peers = await s.backend.subduction.getConnectedPeerIds() } catch (e) { err = String(e) }
      if (peers && new Set(peers).size !== peers.length) dupes++
      const u = process.memoryUsage()
      process.send({ stat: { rss: +(u.rss / 2 ** 20).toFixed(0), heap: +(u.heapUsed / 2 ** 20).toFixed(1), wasm: wasmMB(), ext: +(u.external / 2 ** 20).toFixed(1), conns, sockets: socks.size, peers: peers?.length ?? err, dupes, edits, bad } })
    } else if (m === "dump") { try { await s.repo.flush(); process.send({ dump: docs.map(h => h.doc()) }) } catch (e) { process.send({ dump: [], err: String(e) }) } }
    else if (m === "bye") {
      if (process.env.SNAP) { const { writeHeapSnapshot } = await import("node:v8"); const f = writeHeapSnapshot(cycles + ".heapsnapshot"), j = JSON.parse(fs.readFileSync(f)), F = j.snapshot.meta.node_fields, T = j.snapshot.meta.node_types[0], by = new Map()
        for (let i = 0; i < j.nodes.length; i += F.length) { const k = T[j.nodes[i]] + " " + j.strings[j.nodes[i + 1]].slice(0, 40), x = by.get(k) ?? [0, 0]; x[0]++; x[1] += j.nodes[i + F.indexOf("self_size")]; by.set(k, x) }
        say("heap by kind (count, KB):", [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 14).map(([k, v]) => `${k}: ${v[0]}, ${Math.round(v[1] / 1024)}`).join(" | ")) } try { await s.repo.shutdown() } catch (e) { say("shutdown", String(e)) } process.exit(0) }
    else if (m.has) process.send({ has: m.has, yes: m.has in docs[m.doc].doc().from })
    else if (m.cut !== undefined) by.get(`/?c=${m.cut}`)?.terminate()
    else if (m.edit !== undefined) { edits++; docs[m.edit].change(d => { d.from["s" + m.k] = m.k }).catch(e => { bad++; say("SERVER", String(e)) }) }
  })
  process.send({ url: s.url, docs: docs.map(d => d.url) }); await new Promise(() => {})
}
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "q1-")), "server.sqlite"), CY = +(cycles ?? 1000), kind = arm ?? "drop"
const server = fork(me, ["server", "-", file], { execArgv: ["--expose-gc"] })
server.setMaxListeners(0); let died = null; server.once("exit", c => { died = c })
const ask = m => new Promise(r => { const k = m === "stat" ? "stat" : "dump"; const f = x => { if (k in x) { server.off("message", f); r(x[k]) } }; server.on("message", f); server.send(m) })
const has = (doc, k) => new Promise(r => { const f = x => { if (x.has === k) { server.off("message", f); r(x.yes) } }; server.on("message", f); server.send({ has: k, doc }) })
const { url, docs } = await new Promise(r => server.once("message", r))
N.setSubductionLogLevel?.("error")
const ledger = docs.map(() => new Set()); let drops = 0, slow = 0; const back = [], unsent = []
const t0 = performance.now(); const samples = []; const progress = [0, 0, 0, 0]
async function live(c) {
  const signer = N.createMemorySigner(seed(10 + c)), mine = docs.slice(c * DOCS, c * DOCS + DOCS)
  const nap = () => sleep(Math.random() * 12)
  const here = `${url}/?c=${c}`
  let cl = client(here, { signer }, { retry: { initialMs: 2, maxMs: 15, stableMs: 1 } })
  await cl.adapter.connected(); let hs = await Promise.all(mine.map(u => cl.repo.find(u)))
  for (let i = 0; i < CY && died === null; i++) {
    const d = i % DOCS, k = `c${c}-${i}`
    await hs[d].change(x => { x.from[k] = i }); ledger[c * DOCS + d].add(k)
    server.send({ edit: c * DOCS + ((i + 3) % DOCS), k }); ledger[c * DOCS + ((i + 3) % DOCS)].add("s" + k)
    await nap()
    if (kind === "drop") {
      const t = performance.now(); i % 2 ? sockets.get(here).close() : server.send({ cut: c }); drops++ // a closed socket, then a dead one
      await until(() => cl.adapter.status !== "connected", 1000, 3); const ms = await until(() => cl.adapter.status === "connected", 15000, 3)
      ms === null ? slow++ : back.push(performance.now() - t)
    } else if (kind === "overlap") {
      const t = performance.now(), next = client(here, { signer }, { retry: { initialMs: 2, maxMs: 15, stableMs: 1 } })
      await next.adapter.connected(); drops++
      const hn = await Promise.all(mine.map(u => next.repo.find(u)))                     // traffic on both links at once
      await Promise.all([hn[0].change(x => { x.from[k + "n"] = 1 }), hs[0].change(x => { x.from[k + "o"] = 1 })]); ledger[c * DOCS].add(k + "n").add(k + "o")
      back.push(performance.now() - t); 
      // The elder keeps its edits in memory alone, so it may leave only once the server has them (asked of the server: the younger never hears them, see q1b).
      if (await until(() => has(c * DOCS, k + "o"), 15000, 10) === null) { slow++; unsent.push(k + "o") }
      await cl.repo.shutdown(); cl = next; hs = hn                                       // the elder leaves, the younger carries on
    } else await nap()
    progress[c] = i + 1
  }
  return { cl, hs }
}
const running = Promise.all(progress.map((_, c) => live(c)))
const tick = setInterval(async () => { if (died === null) { const x = { at: Math.round(performance.now() - t0), cycles: progress.reduce((a, b) => a + b), ...(await ask("stat")) }; samples.push(x); console.error(JSON.stringify(x)) } }, 4000)
const ends = await running; clearInterval(tick); const took = Math.round((performance.now() - t0) / 1000)
if (died !== null) { say("THE SERVER DIED, exit", died); process.exit(1) }
const want = ledger.map(s => s.size), whole = xs => xs.reduce((n, d, i) => n + [...ledger[i]].filter(k => !(k in (d?.from ?? {}))).length, 0)
const settle = await until(async () => whole(await ask("dump")) === 0, 15000, 250)
const missServer = whole(await ask("dump")), missClients = ends.reduce((n, e, c) => n + e.hs.reduce((m, h, i) => m + [...ledger[c * DOCS + i]].filter(k => !(k in h.doc().from)).length, 0), 0)
const reader = client(url); await reader.adapter.connected()
const read = await Promise.all(docs.map(u => reader.repo.find(u).then(h => h, () => null))); await until(() => whole(read.map(h => h?.doc())) === 0, 10000)
const missReader = whole(read.map(h => h?.doc()))
await Promise.all([...ends.map(e => e.cl.repo.shutdown()), reader.repo.shutdown()]); await sleep(500)
samples.push({ at: "after all leave", cycles: progress.reduce((a, b) => a + b), ...(await ask("stat")) })
if (process.env.QUIET) { await sleep(+process.env.QUIET * 1000); samples.push({ at: `${process.env.QUIET} s later`, ...(await ask("stat")) }) }
server.send("bye"); await until(() => died !== null, 10000)
const cold = new Repo({ backend: new SubductionBackend({ storage: new SQLiteStorageAdapter(file) }) })
const missCold = whole(await Promise.all(docs.map(u => cold.find(u).then(h => h.doc(), () => null))))
back.sort((a, b) => a - b)
say(`== ${kind}${process.env.DEBUG_WASM ? " (debug wasm)" : ""}: ${CLIENTS} clients x ${CY} cycles in ${took} s; edits expected ${want.reduce((a, b) => a + b)}`)
say({ drops, backMsP50: Math.round(back[back.length >> 1] ?? 0), backMsMax: Math.round(back.at(-1) ?? 0), timeouts: slow, clientFaults: bad, settledAfterMs: settle })
const gone = docs.flatMap((_, i) => [...ledger[i]].filter(k => !(k in read[i]?.doc().from))); if (gone.length) say("missing by kind (s server's, n younger's, o elder's, plain):", Object.groupBy(gone, k => k[0] === "s" ? "s" : /[no]$/.exec(k)?.[0] ?? "plain") && JSON.stringify(Object.fromEntries(Object.entries(Object.groupBy(gone, k => k[0] === "s" ? "s" : /[no]$/.exec(k)?.[0] ?? "plain")).map(([a, b]) => [a, b.length]))), "left before the server had them:", unsent.length)
say("edits missing:", { server: missServer, liveClients: missClients, freshReader: missReader, storeReopened: missCold }, "server exit", died)
const step = Math.max(1, Math.floor(samples.length / 6)); samples.filter((_, i) => i % step === 0 || i >= samples.length - 2).forEach(x => say("  ", x))
fs.rmSync(path.dirname(file), { recursive: true }); process.exit(0)
