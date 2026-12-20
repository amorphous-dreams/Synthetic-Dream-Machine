// Q3b: a peer with access sends well-signed records whose bytes form no Automerge chunk. What happens to the open document?
import { serve, client, say, sleep, until, within, syncAll, idOf, N, Repo, SubductionBackend } from "./lib.mjs"
import { SQLiteStorageAdapter } from "@automerge/automerge-repo-subduction-storage-sqlite"
import fs from "node:fs"
N.setSubductionLogLevel("error"); console.error = () => {}
const T = 12, dir = fs.mkdtempSync("/tmp/q3b-"); const file = dir + "/s.sqlite"
const s = await serve({ syncPolicy: syncAll, storage: new SQLiteStorageAdapter(file) })
let taken = 0, deaf = 0, refusedOpen = 0, cleanLate = 0; const urls = [], clean = new Set()
const bad = client(s.url), good = client(s.url); await Promise.all([bad.adapter.connected(), good.adapter.connected()])
await Promise.all(Array.from({ length: T }, async (_, i) => {
  const h = await s.repo.create({ i }), g = await good.repo.find(h.url); urls.push(h.url)
  const before = (await s.backend.subduction.getCommits(idOf(h))).length
  await within(bad.backend.subduction.syncWithAllPeers(idOf(h), { timeoutMilliseconds: 3000 }), 4000)
  const head = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("")
  if (i % 4 !== 3) await bad.backend.subduction.add(idOf(h), { commits: [{ head, parents: [], blob: new Uint8Array([1, 2, 3]) }] }, { sync: "forward" })
  if (i % 4 === 3) clean.add(h.url)
  else if (await until(async () => (await s.backend.subduction.getCommits(idOf(h))).length > before, 4000) !== null) taken++
  await sleep(300)
  await within(g.change(d => { d.honest = 1 }), 2000)
  if (await until(() => h.doc().honest === 1, 3000) === null) deaf++
}))
const late = client(s.url); await late.adapter.connected()
for (const u of urls) if ((await within(late.repo.find(u), 3000)).err) clean.has(u) ? cleanLate++ : refusedOpen++
await s.repo.shutdown()
const cold = new Repo({ backend: new SubductionBackend({ storage: new SQLiteStorageAdapter(file) }) }); let coldFail = 0, cleanFail = 0, why
for (const u of urls) { const r = await within(cold.find(u), 3000); if (r.err) { clean.has(u) ? cleanFail++ : coldFail++; why = r.err } }
say({ junked: T - clean.size, cleanControls: clean.size, cleanFailedToOpen: cleanLate + cleanFail, junkRecordsStored: taken, serverHandleStoppedHearing: deaf, newClientCannotOpen: refusedOpen, serverRestartCannotOpen: coldFail, why })
fs.rmSync(dir, { recursive: true }); process.exit(0)
