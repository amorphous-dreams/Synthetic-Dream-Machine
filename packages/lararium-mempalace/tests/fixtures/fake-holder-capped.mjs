// Fake mempalace MCP holder that keeps the real server's page cap: `mempalace_list_drawers` refuses a
// `limit` past 100 with the server's own JSON-RPC -32602. It serves 230 drawers, so a full read takes
// three pages; every third drawer carries the handle the where-filter keeps.
let buf = "";

const DRAWERS = Array.from({ length: 230 }, (_unused, n) => ({
  drawer_id: `d_${n}`, wing: "wing_code__spirits", room: "sess",
  metadata: { wing: "wing_code__spirits", lar_agent_handle: n % 3 === 0 ? "sessABC.xyz" : "sessABC.other",
    lar_verbatim_sha: `sha-${n}`, chunk_index: n },
}));

process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) !== -1) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    handle(msg);
  }
});

function send(body) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...body }) + "\n");
}

function handle(msg) {
  if (msg.method === "initialize") {
    send({ id: msg.id, result: { protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "mempalace", version: "fake-capped" } } });
  } else if (msg.method === "notifications/initialized") {
    // no reply
  } else if (msg.method === "tools/call") {
    const a = msg.params?.arguments ?? {};
    if (msg.params?.name !== "mempalace_list_drawers") {
      send({ id: msg.id, result: { content: [{ type: "text", text: JSON.stringify({ error: "unknown tool" }) }] } });
      return;
    }
    const offset = a.offset ?? 0;
    const limit = a.limit ?? 20;
    if (limit > 100) {
      send({ id: msg.id, error: { code: -32602, message: "Invalid params for tool mempalace_list_drawers: 'limit' must be at most 100" } });
      return;
    }
    const page = DRAWERS.slice(offset, offset + limit);
    send({ id: msg.id, result: { content: [{ type: "text", text: JSON.stringify({ drawers: page, total: DRAWERS.length, count: page.length, offset, limit }) }] } });
  }
}
