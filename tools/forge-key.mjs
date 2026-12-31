import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";

async function runSshAdd(env) {
  return await new Promise((resolve, reject) => {
    const child = spawn("ssh-add", ["-l"], { env, stdio: ["ignore", "ignore", "ignore"] });
    child.once("error", reject);
    child.once("close", (code) => resolve({ code: code ?? 2 }));
  });
}

export async function keyState({ env = process.env, run = runSshAdd } = {}) {
  if (!env.SSH_AUTH_SOCK) return "unset";
  try {
    const { code } = await run(env);
    if (code === 0) return "ready";
    if (code === 1) return "empty";
    return "none";
  } catch (error) {
    if (error?.code === "ENOENT") return "none";
    return "none";
  }
}

export const keyLine = (state) => {
  if (state === "none" || state === "empty") {
    return "no login key yet: fetch and benches go on, pushes and landings wait; on the host run SSH_AUTH_SOCK=<house>/run/ssh/agent.sock ssh-add";
  }
  if (state === "ready") return "login key stands";
  return "no login key configured";
};

/**
 * THE KEY'S LAST WORD. A login agent may hang, and a hung agent answers no `ssh-add -l`. So nobody waits on the reading: `look` starts
 * one where none runs, `pushes` answers from the last word heard, and `changed` hears each new word. Before the first word nothing gets
 * pushed. A hung agent so holds the landings back, and every other hand of the forge works on.
 */
export function keyWatch({ read = keyState, changed = () => {} } = {}) {
  let word = null, looking = false;
  return {
    look() {
      if (looking) return;
      looking = true;
      void Promise.resolve().then(read).catch(() => "none").then((next) => {
        looking = false;
        if (next === word) return;
        word = next; changed(next);
      });
    },
    pushes: () => word === "ready" || word === "unset",
  };
}

/** Persist only a changed health-check reading so the forge can reconcile on a kernel file event. */
export async function recordKeyState(state, file = "/tmp/forge-login-key") {
  const value = `${state}\n`;
  try { if (await readFile(file, "utf8") === value) return false; } catch (error) { if (error?.code !== "ENOENT") throw error; }
  await writeFile(file, value);
  return true;
}
