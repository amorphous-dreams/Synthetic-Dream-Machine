// Q2: a client whose clock runs wrong. The parent serves with a true clock; each child shifts Date.now before anything loads.
import { fork } from "node:child_process"
if (process.argv[2] === "child") {
  const off = +process.argv[4] * 1000, real = Date.now.bind(Date)
  const R = Date
  globalThis.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(real() + off) } static now() { return real() + off } }
  const { client, until, tap } = await import("./lib.mjs")
  tap.on = true
  const c = client(process.argv[3])
  const seen = []
  const t0 = performance.now()
  c.adapter.subscribe(s => seen.push(s + (c.adapter.error ? `(${c.adapter.error.message})` : "")))
  await until(() => c.adapter.status === "connected", 4000)
  const doc = c.adapter.status === "connected" ? await Promise.race([c.repo.find(process.argv[5]).then(h => h.doc().hello, e => String(e)), new Promise(r => setTimeout(r, 3000, "no doc"))]) : "-"
  process.send({ off: +process.argv[4], status: c.adapter.status, firstFrames: tap.frames.slice(0, 2).map(f => f.length === 14 ? f.toString("hex") : f.length), ms: Math.round(performance.now() - t0), doc, states: [...new Set(seen)].slice(0, 5), dials: seen.filter(s => s.startsWith("connecting")).length })
  process.exit(0)
}
if (process.argv[2] === "jump") {
  const { client, until, sleep, sockets } = await import("./lib.mjs")
  const real = Date.now.bind(Date); let skew = 0; Date.now = () => real() + skew
  const c = client(process.argv[3]); await c.adapter.connected()
  const h = await c.repo.find(process.argv[5]); skew = 3600e3
  await h.change(d => { d.jumped = true }); await sleep(1000)
  const held = c.adapter.status
  ;[...sockets.values()].at(-1).close(); await sleep(1500)
  const after = `${c.adapter.status} ${c.adapter.error?.message ?? ""}`; skew = 0
  const ms = await until(() => c.adapter.status === "connected", 4000)
  process.send({ linkHolds: held, afterTheLinkDrops: after, clockCured_reconnectsAfterMs: ms }); process.exit(0)
}
const { serve, client, say, SubductionBackend, N, seed } = await import("./lib.mjs")
const s = await serve()
const h = await s.repo.create({ hello: "true clock" })
const offs = [0, 50, 70, 300, -300, 595, -595, 605, -605, 3600, -3600]
const reads = await Promise.all(offs.map(o => new Promise(r => fork(import.meta.filename, ["child", s.url, String(o), h.url]).once("message", r))))
reads.forEach(r => say(r))
const jump = await new Promise(r => fork(import.meta.filename, ["jump", s.url, "0", h.url]).once("message", r))
say("-- clock jumps +1 h while connected:", jump)
say("-- unknown options on the engine and backend")
for (const k of ["maxDrift", "maxDriftMilliseconds", "clockDrift", "now"]) {
  try { new N.Subduction({ signer: N.createMemorySigner(seed(1)), storage: N.createMemoryStorage?.() ?? s.backend.subduction.storage, [k]: 1e9 }); say(k, "accepted without a word (no effect shown)") } catch (e) { say(k, "throws:", String(e.message)) }
}
process.exit(0)
