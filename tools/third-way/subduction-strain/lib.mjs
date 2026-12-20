// Shared pieces: wasm load with its memory in hand, a websocket house, a client, a byte tap.
import fs from "node:fs"
import path from "node:path"
import { Repo, parseAutomergeUrl } from "@automerge/automerge-repo"
import * as A from "@automerge/automerge"
import { SubductionBackend, Subduction as N, syncAll, syncRule } from "@automerge/automerge-repo-subduction/slim"
import { WebSocketNetworkAdapter, WebSocketListenerAdapter } from "@automerge/automerge-repo-subduction-network-websocket"
import { WebSocketServer } from "ws"
export { Repo, A, SubductionBackend, N, syncAll, syncRule, WebSocketNetworkAdapter }

const dist = path.join(import.meta.dirname, "node_modules/@automerge/subduction/dist")
const file = process.env.DEBUG_WASM ? "subduction-debug.wasm" : "subduction.wasm"
export const wasm = N.initSync({ module: new WebAssembly.Module(fs.readFileSync(path.join(dist, file))) })
export const wasmMB = () => +(wasm.memory.buffer.byteLength / 2 ** 20).toFixed(1)
export const sleep = ms => new Promise(r => setTimeout(r, ms))
export const seed = n => new Uint8Array(32).fill(n)
export const SERVICE = "trial"

// Every frame that reaches this process over a WebSocket client, in order.
// `only` narrows the record to sockets opened after it was set (a process may hold several).
export const tap = { on: false, frames: [], bytes: 0, opened: 0, only: 0, last: 0 }
export const sockets = new Map() // the newest raw socket per url, so a test can cut the wire
const Native = globalThis.WebSocket
globalThis.WebSocket = class extends Native {
  constructor(...a) {
    super(...a)
    sockets.set(String(a[0]), this)
    const mine = ++tap.opened
    this.addEventListener("message", e => {
      if (mine <= tap.only) return
      tap.last = performance.now()
      tap.bytes += e.data.byteLength ?? 0
      if (tap.on) tap.frames.push(Buffer.from(e.data.slice(0)))
    })
  }
}

export async function serve(opts = {}) {
  const wss = new WebSocketServer({ port: 0, host: "127.0.0.1" })
  await new Promise(r => wss.once("listening", r))
  const backend = new SubductionBackend({
    ...opts, network: [new WebSocketListenerAdapter(wss, { audience: { serviceName: SERVICE } })],
  })
  return { wss, backend, repo: new Repo({ backend }), url: `ws://127.0.0.1:${wss.address().port}` }
}
export function client(url, opts = {}, net = {}) {
  const adapter = new WebSocketNetworkAdapter({ url, serviceName: SERVICE }, { retry: { initialMs: 5, maxMs: 50 }, ...net })
  const backend = new SubductionBackend({ ...opts, network: [adapter] })
  return { adapter, backend, repo: new Repo({ backend }) }
}
export async function until(fn, ms = 10000, step = 10) {
  const t = performance.now()
  for (;;) {
    if (await fn()) return Math.round(performance.now() - t)
    if (performance.now() - t > ms) return null
    await sleep(step)
  }
}
export const within = (p, ms) => Promise.race([
  Promise.resolve(p).then(v => ({ ok: v }), e => ({ err: String(e?.message ?? e) })),
  sleep(ms).then(() => ({ err: `no answer in ${ms} ms` })),
])
// A document's tree id: its bytes, padded to 32 (sedimentreeIds() answers sorted, never in creation order).
export const idOf = h => Buffer.from(parseAutomergeUrl(h.url).binaryDocumentId).toString("hex").padEnd(64, "0")
export const say = (...a) => console.log(...a.map(x => typeof x === "string" ? x : JSON.stringify(x)))
