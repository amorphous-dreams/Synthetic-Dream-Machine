// Q1c: nobody cuts a wire. A client makes a burst of edits; does the link stand, and do the edits arrive?
// The listener ends a link once 64 frames wait unread ("receive queue overflow", websocket-server in @automerge/subduction).
import { serve, client, say, until, N } from "./lib.mjs"
N.setSubductionLogLevel("error")
for (const burst of [10, 40, 100, 300, 1000]) {
  const s = await serve(); let conns = 0, closedBy = []; s.wss.on("connection", w => { conns++; const end = w.close.bind(w); w.close = (...a) => { closedBy.push("server"); end(...a) } })
  const c = client(s.url); await c.adapter.connected()
  const h = await c.repo.create({ k: {} }), there = await s.repo.find(h.url)
  for (let i = 0; i < burst; i++) void h.change(d => { d.k["x" + i] = i })
  const ms = await until(() => Object.keys(there.doc().k).length === burst, 15000, 5)
  say(`burst of ${burst}: links opened`, conns, "closed by", closedBy.length ? "the server x" + closedBy.length : "nobody", "| all edits there after", ms, "ms")
  await c.repo.shutdown(); await s.repo.shutdown(); s.wss.close()
}
process.exit(0)
