// Q3: what a stranger gets with no syncPolicy, with syncAll, and with a refusing rule.
import { serve, client, tap, say, sleep, within, syncAll, idOf, N, Repo, SubductionBackend } from "./lib.mjs"
const SECRET = "osprey-nest-at-the-north-pier"
const has = (buf, s) => buf.includes(Buffer.from(s))
// What carries the ids? A server holding five documents: opened by its repo, or cold on disk (reopened, none loaded).
async function ids(name, syncPolicy, open) {
  const { SQLiteStorageAdapter } = await import("@automerge/automerge-repo-subduction-storage-sqlite")
  const fs = await import("node:fs"), dir = fs.mkdtempSync("/tmp/q3-"), file = dir + "/s.sqlite"
  const first = new Repo({ backend: new SubductionBackend({ storage: new SQLiteStorageAdapter(file) }) })
  const urls = []; for (let i = 0; i < 5; i++) urls.push((await first.create({ secret: SECRET, i })).url)
  await first.shutdown()
  const s = await serve({ syncPolicy, storage: new SQLiteStorageAdapter(file) })
  if (open) for (const u of urls) await s.repo.find(u)
  const known = await s.backend.subduction.sedimentreeIds()
  tap.on = true; tap.frames = []; tap.only = tap.opened
  const c = client(s.url); await c.adapter.connected(); await sleep(800)
  const each = tap.frames.map(f => ({ len: f.length, ids: known.filter(k => f.includes(Buffer.from(k, "hex"))).length, head: f.subarray(0, 12).toString("hex"), secret: has(f, SECRET) }))
  say(`${name}, documents ${open ? "open" : "cold"}:`, { treesHeld: (await c.backend.subduction.sedimentreeIds()).length, frames: each.filter(e => e.ids || e.secret).slice(0, 3), idsSeen: known.filter(k => Buffer.concat(tap.frames).includes(Buffer.from(k, "hex"))).length })
  const raw = await within(c.repo.find(urls[0]).then(h => h.doc()), 5000); say("   then asks by a known id:", raw)
  await c.repo.shutdown(); await s.repo.shutdown(); s.wss.close(); fs.rmSync(dir, { recursive: true })
}
const NO = { access: false, announce: false }
for (const open of [true, false]) for (const [n, p] of [["(unset)", undefined], ["{access:false}", NO], ["{access:true, announce:false}", { access: true, announce: false }], ["function, refuse", () => ({ value: NO, subscribe: () => () => {} })]]) await ids(n, p, open)
async function round(name, syncPolicy) {
  say(`\n== server syncPolicy: ${name}`)
  const s = await serve({ syncPolicy })
  const docs = []
  for (let i = 0; i < 5; i++) docs.push(await s.repo.create({ secret: SECRET, i }))
  await s.repo.flush()
  const ids = docs.map(idOf)
  tap.on = true; tap.frames = []
  const c = client(s.url)
  await c.adapter.connected(); await sleep(1000)
  const b0 = Buffer.concat(tap.frames)
  say("only connected:", { frames: tap.frames.length, bytes: b0.length, treesHeld: (await c.backend.subduction.sedimentreeIds()).length, secretInBytes: has(b0, SECRET), idsInBytes: ids.filter(i => b0.includes(Buffer.from(i, "hex"))).length })
  tap.frames = []
  say("asks for a full sync, knowing no id:", await within(c.backend.subduction.fullSyncWithAllPeers({ timeoutMilliseconds: 3000 }).then(r => ({ ...r, stats: r.stats.totalReceived })), 4000), "trees held:", (await c.backend.subduction.sedimentreeIds()).length)
  tap.frames = []
  const t = performance.now()
  const got = await within(c.repo.find(docs[0].url).then(h => h.doc()), 12000)
  const b = Buffer.concat(tap.frames)
  say("asks for a known id:", got, `${Math.round(performance.now() - t)} ms`, { frames: tap.frames.length, sizes: tap.frames.map(f => f.length), secret: has(b, SECRET) })
  // Existence: does an absent document answer differently from a refused one?
  tap.frames = []
  const ghost = "ff".repeat(16) + "00".repeat(16)
  const raw = async id => { tap.frames = []; const t = performance.now(); const r = await within(c.backend.subduction.syncWithAllPeers(id, { timeoutMilliseconds: 3000 }), 4000); return { r, ms: Math.round(performance.now() - t), frames: tap.frames.map(f => f.length + ":" + f.toString("hex").slice(0, 24)) } }
  say("raw sync, held id :", await raw(ids[1]))
  say("raw sync, absent id:", await raw(ghost))
  // Live edit and ephemeral traffic while the stranger listens on a document.
  tap.frames = []
  const events = []
  const stream = c.backend.subduction.loadAndWatch(ids[2], { lookup: true, events: true })
  void (async () => { for await (const e of stream) events.push(e.type) })().catch(() => {})
  await sleep(700); tap.frames = []
  await docs[2].change(d => { d.more = SECRET }); docs[2].broadcast({ whisper: SECRET }); await sleep(800)
  say("stranger watches while the server edits and whispers:", { frames: tap.frames.length, secretInBytes: has(Buffer.concat(tap.frames), SECRET), events: [...new Set(events)] })
  // Can the stranger write?
  const id = ids[3]
  if (ids.some(x => x.length !== 64) || (await s.backend.subduction.sedimentreeIds()).filter(x => ids.includes(x)).length !== 5) throw new Error("id mapping")
  const before = (await s.backend.subduction.getCommits(id)).length
  await within(c.backend.subduction.add(id, { commits: [{ head: "ab".repeat(32), parents: [], blob: new Uint8Array([1, 2, 3]) }] }, { sync: "forward" }), 3000)
  await within(c.backend.subduction.syncWithAllPeers(id, { timeoutMilliseconds: 2000 }), 3000)
  say("stranger writes into a held id; server commits before/after:", before, (await s.backend.subduction.getCommits(id)).length)
  const mine = await c.repo.create({ planted: true }); await sleep(600)
  say("stranger plants a new document; server trees:", (await s.backend.subduction.sedimentreeIds()).length, "(5 before)")
  c.adapter.stop(); s.wss.close()
}
await round("(unset)", undefined)
await round("syncAll", syncAll)
await round("{access:false}", { access: false, announce: false })
process.exit(0)
