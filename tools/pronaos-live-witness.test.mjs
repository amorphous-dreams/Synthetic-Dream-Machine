import { mock, test } from "node:test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { runPronaosInProcessWitness, runPronaosLiveWitness, waitForChild } from "./pronaos-live-witness.mjs";

test("executes the compiled Pronaos composition and dispatcher without a socket", async () => {
  const result = await runPronaosInProcessWitness();
  assert.equal(result.transport, "in-process");
  assert.deepEqual(result.proof, { process: "in-process", reach: "none", docker: "not-run" });
  assert.ok(result.routes.includes("/"));
  assert.ok(result.routes.some((route) => /worker/i.test(route)));
});

test("reserved-host process witness remains explicit and makes no Node-face claim", async (t) => {
  if (process.env.CODEX_SANDBOX_NETWORK_DISABLED === "1") {
    t.skip("managed runner denies child process pipes; the daemon-free in-process witness remains runnable, while this process witness belongs in a reserved host or Docker window");
    return;
  }
  const result = await runPronaosLiveWitness();
  assert.ok(Number.isInteger(result.pid));
  assert.ok(result.routes.includes("/"));
  assert.ok(result.routes.some((route) => /worker/i.test(route)));
  assert.equal(result.proof.process, "child");
  assert.equal(result.proof.docker, "not-run");
  assert.ok(["loopback-only", "none"].includes(result.proof.reach));
});

const turns = async (n = 50) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const lineChild = () => spawn(process.execPath, ["-e", "process.stdin.on('data', (d) => process.stdout.write(d)); process.stdin.on('end', () => process.exit(4))"], { stdio: ["pipe", "pipe", "pipe"] });

test("RED the child wait arms no timer: silence stays pending, the READY line resolves, an ERROR line and an exit reject", async () => {
  const timers = mock.method(globalThis, "setTimeout");
  try {
    const ready = lineChild();
    let settled = false;
    const wait = waitForChild(ready).then((v) => { settled = true; return v; });
    await turns();
    assert.equal(settled, false, "a silent, live child settles nothing");
    ready.stdin.write('noise\nPRONAOS_WITNESS_READY {"pid":7}\n');
    assert.deepEqual(await wait, { pid: 7 });
    ready.kill("SIGKILL");

    const refused = lineChild();
    const refusal = assert.rejects(waitForChild(refused), /no face stands/);
    refused.stdin.write("PRONAOS_WITNESS_ERROR no face stands\n");
    await refusal;
    refused.kill("SIGKILL");

    const left = lineChild();
    const exit = assert.rejects(waitForChild(left), /exited before ready \(code=4/);
    left.stdin.end();
    await exit;
    assert.equal(timers.mock.callCount(), 0);
  } finally { timers.mock.restore(); }
});

test("a cancel ends the wait and the child", async () => {
  const child = lineChild();
  const exited = new Promise((r) => child.once("exit", (code, sig) => r(sig)));
  const stop = new AbortController();
  const wait = assert.rejects(waitForChild(child, stop.signal), /cancelled before its child read ready/);
  await turns(10);
  stop.abort();
  await wait;
  assert.equal(await exited, "SIGTERM");
});
