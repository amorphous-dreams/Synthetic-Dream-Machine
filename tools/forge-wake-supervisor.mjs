#!/usr/bin/env node
// One late wake retains this pin and owns its child's completion across the forge's execve.
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fork } from "node:child_process";
import { actOn, ownerRecord, putAnswer } from "./forge-launch.mjs";

const tree = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export async function runSupervisor(open, { pin = tree, act = actOn, answer = putAnswer, ready = () => { if (process.connected) process.send({ ready: true }); } } = {}) {
  const lease = join(pin, ".forge-supervisors", String(process.pid));
  // The parent holds its pin until the answer lands, including this lease's creation.
  // clockless: E — keep the supervisor alive until its child ends; the interval decides nothing.
  let timer = setInterval(() => {}, 60_000), released = false;
  const release = () => { released = true; clearInterval(timer); void rm(lease, { force: true }); };
  try {
    await mkdir(dirname(lease), { recursive: true });
    await writeFile(lease, JSON.stringify({ ...JSON.parse(ownerRecord()), title: open.title, asked: open.asked ?? "" }), { flag: "wx" });
    ready();
    // A refused door cannot erase an answer: this independent hand keeps retrying until it lands.
    const put = async (title, fields) => {
      for (;;) {
        try { await answer(title, fields); return; }
        // clockless: E — pace retries; the door's answer decides when this write lands.
        catch (error) { console.error(`forge supervisor: answer waits: ${error.message}`); await new Promise(r => setTimeout(r, 1000)); }
      }
    };
    await act(open, put, { hold: () => release });
  } catch (error) {
    console.error(`forge supervisor: ${error.stack ?? error}`);
    if (!released) release();
    process.exitCode = 1;
    if (process.connected) process.disconnect();
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--bridge")) {
    process.once("message", ({ open }) => {
      const child = fork(process.argv[3] ?? fileURLToPath(import.meta.url), [], { detached: true, stdio: ["ignore", "inherit", "inherit", "ipc"] });
      child.once("message", (message) => {
        if (!message?.ready) return;
        child.disconnect(); child.unref();
        process.send(message, () => process.disconnect());
      });
      child.once("error", error => { console.error(`forge supervisor bridge: ${error.message}`); process.exitCode = 1; process.disconnect(); });
      child.once("exit", (code, signal) => { if (process.connected) { console.error(`forge supervisor bridge: child ended before ready: ${code ?? signal}`); process.exitCode = 1; process.disconnect(); } });
      child.send({ open });
    });
  } else process.once("message", ({ open }) => { void runSupervisor(open); });
}
