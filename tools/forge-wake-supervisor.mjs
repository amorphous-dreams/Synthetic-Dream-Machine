#!/usr/bin/env node
// One late wake retains this pin and owns its child's completion across the forge's execve.
import { waitForHouse } from "../packages/lararium-mesh/src/house-wait.ts";
import { restOnDoor } from "./house-door-rest.mjs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fork } from "node:child_process";
import { actOn, putAnswer } from "./forge-launch.mjs";
import { ownerRecord } from "./shore-hand.mjs";

const tree = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** Keep an answer through a dark door; a named refusal leaves with its words. */
export async function putWhenHouseReturns(title, fields, answer, rest = () => restOnDoor(1000)) {
  await waitForHouse({
    probe: async () => {
      try { await answer(title, fields); return { ready: true, value: true }; }
      catch (error) {
        const words = `${error?.stderr ?? ""} ${error?.message ?? error}`;
        if (error?.code !== 3 && error?.code !== 6 && !/house stands down|no-vessel|daemon-unreachable|door-silent|queued: the door answered nothing/i.test(words)) throw error;
        console.error(`forge supervisor: answer waits: ${error.message}`);
        return { ready: false };
      }
    },
    // clockless: P — the fallback paces writes; the answer or a refusal ends the wait.
    rest,
  });
}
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
    const put = (title, fields) => putWhenHouseReturns(title, fields, answer);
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
