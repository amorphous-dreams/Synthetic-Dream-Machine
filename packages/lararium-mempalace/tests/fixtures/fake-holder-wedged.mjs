// A fake mempalace holder that answers its handshake and then wedges (sol-deep B-H15):
//   wedge        swallows every tools/call: alive, answering nothing, never exiting (a native deadlock's face).
//   orphan-exit  on a tools/call, leaves a descendant holding its stdout and stderr open, then exits: `close` never comes
//                while the descendant lives.
//   late         answers each tools/call only when the next call arrives (a late reply after its asker left).
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

const mode = process.argv[2] ?? "wedge";
let buf = "";
let owed = null;
const respond = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
const toolAnswer = (id) => respond(id, { content: [{ type: "text", text: JSON.stringify({ drawers: [], total: 0, count: 0, offset: 0, limit: 20 }) }] });

process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => {
  buf += d;
  let i;
  while ((i = buf.indexOf("\n")) !== -1) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.method === "initialize") respond(msg.id, { protocolVersion: "2025-11-25", capabilities: { tools: {} }, serverInfo: { name: "mempalace", version: "fake-wedged" } });
    else if (msg.method === "tools/call") {
      if (mode === "orphan-exit") {
        const child = spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)"], { stdio: ["ignore", "inherit", "inherit"], detached: true });
        if (process.argv[3]) writeFileSync(process.argv[3], String(child.pid));
        process.stderr.write("the holder's last words\n");
        process.exit(3);
      } else if (mode === "late") {
        if (owed !== null) toolAnswer(owed);
        owed = msg.id;
      }
      // wedge: answer nothing
    }
  }
});
