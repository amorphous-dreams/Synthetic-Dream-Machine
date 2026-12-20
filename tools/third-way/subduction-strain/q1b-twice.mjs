// Q1b: what the server does with one key on two links. Scene 1: both alive. Scene 2: the first is half-open (the client
// lost it, the server has not noticed), as after a network change: upstream 274 saw the same peer listed twice here.
import net from "node:net"
import { serve, client, say, sleep, until, sockets, N, seed } from "./lib.mjs"
N.setSubductionLogLevel("error")
const signer = N.createMemorySigner(seed(3)); let n = 0
const s = await serve(); const h = await s.repo.create({})
const hears = async (who, ms = 2000) => { const k = "k" + ++n; await h.change(d => { d[k] = 1 }); return until(() => who.doc()[k] === 1, ms) }
const told = async (who, ms = 2000) => { const k = "k" + ++n; await who.change(d => { d[k] = 1 }); return until(() => h.doc()[k] === 1, ms) }
const cutAll = () => s.wss.clients.forEach(w => w.terminate())
const peers = async () => (await s.backend.subduction.getConnectedPeerIds()).length
for (let i = 0; i < 3; i++) {
  const a = client(s.url, { signer }); await a.adapter.connected(); const ha = await a.repo.find(h.url)
  say(`\n== round ${i}: elder alone: hears after`, await hears(ha), "ms")
  const b = client(s.url, { signer }); await b.adapter.connected(); const hb = await b.repo.find(h.url)
  say("both up, peers listed", await peers(), "elder", a.adapter.status, ": server's edit reaches elder", await hears(ha), "younger", await hears(hb), "| server takes elder's edit", await told(ha), "younger's", await told(hb))
  if (i === 0) { await ha.change(d => { d.fromElder = 1 }); await hb.change(d => { d.fromYounger = 1 }); say("do they hear each other? elder's edit reaches the younger after", await until(() => hb.doc().fromElder === 1, 4000), "ms; the younger's reaches the elder after", await until(() => ha.doc().fromYounger === 1, 4000), "ms") }
  await b.repo.shutdown(); await sleep(200)
  say("younger gone, peers listed", await peers(), "elder", a.adapter.status, ": reaches elder", await hears(ha), "| takes elder's", await told(ha))
  if (i === 2) { say("5 s later: reaches elder", await (sleep(5000), hears(ha))); const all = Object.keys(h.doc()).length; say("edits the elder still lacks:", all - Object.keys(ha.doc()).length, "of", all);  }
  if (i === 1) { cutAll(); await until(() => a.adapter.status !== "connected", 2000, 1); await until(() => a.adapter.status === "connected", 5000); say("elder's link cut and redialled: it lacks", await until(() => Object.keys(ha.doc()).length === Object.keys(h.doc()).length, 3000) === null ? "edits still" : "nothing") }
  await a.repo.shutdown()
}
say("\n== the elder leaves instead")
for (let i = 0; i < 3; i++) {
  const a = client(s.url, { signer }); await a.adapter.connected(); await a.repo.find(h.url)
  const b = client(s.url, { signer }); await b.adapter.connected(); const hb = await b.repo.find(h.url)
  await a.repo.shutdown(); await sleep(200)
  say(`round ${i}: younger`, b.adapter.status, "peers", await peers(), ": reaches younger", await hears(hb), "| takes younger's", await told(hb))
  await b.repo.shutdown()
}
say("\n== half-open: the client redials while the server still holds the dead link")
const up = new URL(s.url), pairs = []
const proxy = net.createServer(c => { const o = net.connect(+up.port, "127.0.0.1"); pairs.push({ c, o }); c.on("data", x => o.write(x)); o.on("data", x => c.destroyed || c.write(x)); c.on("error", () => {}); o.on("error", () => {}); o.on("close", () => c.destroy()) }) // c's close never reaches o
await new Promise(r => proxy.listen(0, "127.0.0.1", r))
const c = client(`ws://127.0.0.1:${proxy.address().port}`, { signer }); await c.adapter.connected(); const hc = await c.repo.find(h.url)
for (let i = 0; i < 4; i++) {
  const old = pairs.at(-1); old.c.destroy()
  await until(() => c.adapter.status !== "connected", 2000, 1); await until(() => c.adapter.status === "connected", 8000)
  const during = [await hears(hc), await told(hc)], listed = await peers()
  old.o.destroy(); await sleep(250)
  say(`cut ${i}: redialled; with the dead link held: hears`, during[0], "told", during[1], "peers", listed, "| dead link finally closes: hears", await hears(hc), "told", await told(hc), "peers", await peers(), c.adapter.status)
}
process.exit(0)
