import { spawn } from "node:child_process";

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
