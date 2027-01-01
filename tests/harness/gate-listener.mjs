/**
 * gate-listener: what a staged vessel's gate reads of whoever calls, after every seal it can open.
 *
 * A suite loads this ahead of one vessel, FIRST among its `NODE_OPTIONS` imports: a module another import already read never passes here. It names a file in `LAR_GATE_LISTENER`. Each line there holds one
 * reading as JSON: the face key the session proved, what kind of word came, and the word. Bytes stand as base64. A seam that moved
 * throws at the vessel's boot, so a suite never passes over a listener that hears nothing.
 */
import { appendFileSync } from "node:fs";
import { registerHooks } from "node:module";

const file = process.env["LAR_GATE_LISTENER"];
if (file) {
  const told = (_key, value) => value instanceof Uint8Array ? { bytes: Buffer.from(value).toString("base64") } : typeof value === "function" ? undefined : value;
  const faces = new WeakMap();
  globalThis.__gateListener = {
    face: (channel, session) => { faces.set(channel, session.scope?.faceKey ?? "nobody"); },
    hears: (at, kind, word) => { const face = typeof at === "string" ? at : faces.get(at); if (face) appendFileSync(file, `${JSON.stringify({ face, kind, word }, told)}\n`); },
  };
  const seams = {
    "lararium-mesh/dist/face-gate.js": [["const fresh = foldWithdrawals(scope);", "globalThis.__gateListener.hears(scope.faceKey, 'presented', { read, session: session.read });"]],
    "lararium-node/dist/src/gate-sync-server.js": [["void handOff(channel, session);", "globalThis.__gateListener.face(channel, session); globalThis.__gateListener.hears(channel, 'stands', session);"]],
    "lararium-mesh/dist/gate-link.js": [
      ["if (message.kind === \"session\")", "if (message.kind === 'session') globalThis.__gateListener.hears(channel, 'session', new TextDecoder().decode(message.bytes));"],
      ["const made = {", "globalThis.__gateListener.hears(channel, 'link', { peer });"],
      ["if (link !== null)\n            turn = home.backend.trade.hear(link, message);", "globalThis.__gateListener.hears(channel, 'said', message);"],
    ],
  };
  registerHooks({ load(url, context, next) {
    const loaded = next(url, context), owed = Object.entries(seams).find(([path]) => url.endsWith(path))?.[1];
    if (!owed) return loaded;
    let source = String(loaded.source);
    for (const [before, act] of owed) {
      if (source.split(before).length !== 2) throw new Error(`gate-listener: ${url} no longer holds one "${before}"`);
      source = source.replace(before, `${act}\n${before}`);
    }
    return { ...loaded, source };
  } });
}
