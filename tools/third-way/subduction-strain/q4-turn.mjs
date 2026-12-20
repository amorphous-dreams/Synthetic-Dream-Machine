// Q4: the rule turns no while the peer stays connected, then yes again. Both directions, many rounds.
import { serve, client, tap, say, sleep, until, syncAll, syncRule, within } from "./lib.mjs"
const NO = { access: false, announce: false }
const rule = syncRule(syncAll)
const s = await serve({ syncPolicy: rule })
const c = client(s.url, { syncPolicy: syncAll })
await c.adapter.connected()
const h = await s.repo.create({ n: 0, log: [] })
const r = await c.repo.find(h.url)
tap.on = true
const bytes = () => tap.frames.reduce((a, f) => a + f.length, 0)
await h.change(d => { d.n = 1 })
say("yes: edit arrives after", await until(() => r.doc().n === 1), "ms")

// Edit right after the turn: nothing should cross.
rule.set(NO); tap.frames = []
await h.change(d => { d.n = 2; d.log.push("kept-home-marker") }); h.broadcast({ w: "kept-home-whisper" })
const back = r.change(d => { d.fromClient = "while-closed" })
await sleep(2000)
say("no: 2 s later peer reads n =", r.doc().n, { frames: tap.frames.length, sizes: tap.frames.map(f => f.length), marker: Buffer.concat(tap.frames).includes("kept-home") }, "server took the client's write:", h.doc().fromClient !== undefined, "link:", c.adapter.status)
say("peer asks by itself:", JSON.stringify(await within(c.backend.subduction.syncWithAllPeers((await s.backend.subduction.sedimentreeIds())[0], { timeoutMilliseconds: 2000 }), 3000)).slice(0, 300), "n =", r.doc().n)
rule.set(syncAll)
say("yes again, no new edit: the missed edit arrives after", await until(() => r.doc().n === 2, 8000), "ms; the client's held write arrives after", await until(() => h.doc().fromClient !== undefined, 8000), "ms")
await h.change(d => { d.n = 3 })
say("yes again, with a new edit: arrives after", await until(() => r.doc().n === 3, 8000), "ms")

// A race: edits in full flow, the rule turns mid-stream.
const RACE = +(process.env.ROUNDS ?? 40); let late = 0, stuck = 0, tail = 0, tailRounds = 0, rose = 0; const backMs = []
for (let k = 0; k < RACE; k++) {
  const base = h.doc().n
  let last = base
  for (let i = 0; i < 10; i++) { void h.change(d => { d.n++ }); last++ ; if (i % 3 === 0) await sleep(1) }
  rule.set(NO); const turned = performance.now(), held = r.doc().n
  await h.change(d => { d.after = k })           // made after the turn
  await sleep(150)
  if (r.doc().after === k) { late++ }
  if (r.doc().n > held) rose++                    // edits made before the turn that the peer read only after it
  if (tap.last > turned) { tailRounds++; tail = Math.max(tail, tap.last - turned) }
  rule.set(syncAll)
  const ms = await until(() => r.doc().after === k, 5000)
  ms === null ? stuck++ : backMs.push(ms)
  if (ms === null) { await h.change(d => { d.kick = k }); await until(() => r.doc().kick === k, 5000) }
}
backMs.sort((a, b) => a - b)
say(`race x${RACE}: an edit made after the turn crossed in`, late, "rounds; flow failed to come back within 5 s in", stuck, "rounds; back after ms p50/max", backMs[backMs.length >> 1] ?? null, backMs.at(-1) ?? null)
say("frames still landing after the turn, in", tailRounds, "rounds; the last one", Math.round(tail * 10) / 10, "ms after it; the peer read further edits, all made before the turn, in", rose, "rounds")
// One rule per peer: closing on one leaves the other flowing.
{
  const { N, seed } = await import("./lib.mjs")
  const a = N.createMemorySigner(seed(7)), b = N.createMemorySigner(seed(8)), ra = syncRule(syncAll), rb = syncRule(syncAll)
  const s2 = await serve({ syncPolicy: (_doc, peer) => (peer === a.peerId() ? ra : rb) })
  const ca = client(s2.url, { signer: a }), cb = client(s2.url, { signer: b })
  await Promise.all([ca.adapter.connected(), cb.adapter.connected()])
  const d = await s2.repo.create({ n: 0 }), da = await ca.repo.find(d.url), db = await cb.repo.find(d.url)
  ra.set(NO); await d.change(x => { x.n = 1 })
  say("one rule per peer, closed on A alone: B reads it after", await until(() => db.doc().n === 1, 3000), "ms; A after 1 s reads n =", (await sleep(1000), da.doc().n))
  ra.set(syncAll); say("opened on A: arrives after", await until(() => da.doc().n === 1, 5000), "ms")
}
say("both ends equal at the end:", await until(() => JSON.stringify(r.doc()) === JSON.stringify(h.doc()), 5000) !== null)
process.exit(0)
