// Q5: two backends in one process, inner and outer, each with its own signer, one document id. A peer of the
// outer hunts every byte it receives, and every change it decodes, for the inner signer key, repo id and actor ids.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib"
import { SQLiteStorageAdapter } from "@automerge/automerge-repo-subduction-storage-sqlite"
import { serve, client, tap, say, sleep, until, A, N, SubductionBackend, Repo, WebSocketNetworkAdapter, SERVICE } from "./lib.mjs"
tap.on = true
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "q5-"))
// Look for a needle raw, as hex text, and inside any deflated chunk that opens at any offset.
function hunt(frames, hex) {
  const raw = Buffer.from(hex, "hex"), all = Buffer.concat(frames), where = []
  if (all.includes(raw)) where.push("raw")
  if (all.toString("latin1").includes(hex)) where.push("hex")
  if (all.includes(Buffer.from(raw.toString("base64").slice(0, 20)))) where.push("base64")
  for (const f of frames) for (let i = 0; i < f.length; i++) {
    let out; try { out = zlib.inflateRawSync(f.subarray(i), { finishFlush: zlib.constants.Z_SYNC_FLUSH }) } catch { continue }
    if (out.length > 16 && out.includes(raw)) { where.push("deflated"); return where }
  }
  return where
}
const actorsOf = d => [...new Set(A.getAllChanges(d).map(c => A.decodeChange(c).actor))]
const hashesOf = d => A.getAllChanges(d).map(c => A.decodeChange(c).hash)
async function scene(name, cross) {
  const innerSigner = N.createMemorySigner(), outerSigner = N.createMemorySigner()
  const file = path.join(dir, name.replace(/\W+/g, "-") + ".sqlite")
  const innerStore = new SQLiteStorageAdapter(file)
  const inner = { backend: new SubductionBackend({ signer: innerSigner, storage: innerStore }) }
  inner.repo = new Repo({ backend: inner.backend })
  const ih = await inner.repo.create({ text: "hello", n: 0 })
  for (let i = 0; i < 30; i++) await ih.change(d => { d.n++; d["k" + i] = "value " + i })
  await inner.repo.flush()
  const outer = await cross({ inner, ih, outerSigner, file })
  tap.frames = []; tap.bytes = 0; tap.only = tap.opened // the inner's own socket stays out of the record
  const peer = client(outer.url)
  const ph = await peer.repo.find(outer.docUrl)
  await until(() => ph.doc().n === 30 || ph.doc().n === 31)
  await outer.afterConnect?.(); await sleep(400)
  const innerActors = actorsOf(ih.doc()), peerActors = actorsOf(ph.doc()), innerHashes = new Set(hashesOf(ih.doc()))
  say(`\n== ${name}`)
  say({ peerReads: ph.doc().n, frames: tap.frames.length, bytes: tap.bytes,
    outerKey_control: hunt(tap.frames, outer.backend.peerId), innerKey: hunt(tap.frames, inner.backend.peerId),
    innerActorsInBytes: innerActors.map(a => hunt(tap.frames, a).join("+") || "none"),
    innerActorsInDecodedDoc: peerActors.filter(a => innerActors.includes(a)).length + " of " + innerActors.length,
    innerChangeHashesShared: hashesOf(ph.doc()).filter(h => innerHashes.has(h)).length + " of " + innerHashes.size,
    sameDocumentId: ph.url === ih.url, innerRepoIdInBytes: Buffer.concat(tap.frames).includes(inner.repo.id) })
  await peer.repo.shutdown(); outer.wss.close()
}
const base = async (signer, storage) => serve({ signer, storage, syncPolicy: { access: true, announce: true } })
await scene("A. plain Automerge bytes cross (export then import, same id)", async ({ inner, ih, outerSigner }) => {
  const o = await base(outerSigner)
  const oh = await o.repo.import(await inner.repo.export(ih.url), { docId: ih.documentId })
  return { ...o, docUrl: oh.url, afterConnect: async () => { await ih.change(d => { d.n++ }); await o.repo.import(await inner.repo.export(ih.url), { docId: ih.documentId }) } }
})
await scene("B. values alone cross (a fresh document, its own id and actor)", async ({ ih, outerSigner }) => {
  const o = await base(outerSigner)
  const oh = await o.repo.create(JSON.parse(JSON.stringify(ih.doc())))
  return { ...o, docUrl: oh.url }
})
await scene("C. both backends share one sqlite file", async ({ ih, outerSigner, file }) => {
  const o = await base(outerSigner, new SQLiteStorageAdapter(file))
  return { ...o, docUrl: ih.url }
})
await scene("D. the inner backend dials the outer one", async ({ inner, ih, outerSigner }) => {
  const o = await base(outerSigner)
  const link = new WebSocketNetworkAdapter({ url: o.url, serviceName: SERVICE })
  inner.backend.addNetworkAdapter(link); await link.connected()
  await o.repo.find(ih.url); await sleep(300)
  return { ...o, docUrl: ih.url }
})
// Does an actor id follow its maker across documents and reopenings?
{
  const b = new SubductionBackend(), r = new Repo({ backend: b })
  const x = await r.create({ a: 1 }), y = await r.create({ a: 1 })
  const id = x.documentId, first = actorsOf(x.doc())
  await r.flush(); await r.removeFromCache(id)
  const again = await r.find(x.url); await again.change(d => { d.a = 2 })
  say("\nactor ids: two documents share one:", first[0] === actorsOf(y.doc())[0], "; a reopened document writes under a new one:", actorsOf(again.doc()).length === 2)
}
fs.rmSync(dir, { recursive: true }); process.exit(0)
