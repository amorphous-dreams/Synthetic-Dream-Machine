/**
 * e2e/preview — one vite preview on a port the host picks.
 *
 * The preview binds port 0 and prints the address it took; the first printed address resolves the stand, and an exit
 * before any address rejects it. No port name rides the environment, and no poll asks whether the door opened.
 * The server hands over the canon pages the seed leaves out, as a house does (`preview.config`).
 */
import { spawn, type ChildProcess } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "../../../..");
const web = resolve(root, "packages/lararium-web");
export const vite = resolve(web, "node_modules/vite/bin/vite.js");

export interface Preview { readonly child: ChildProcess; readonly baseUrl: string; }

/** Stand a preview over `outDir` (the default build's `dist` when absent) and answer with the address it printed; a named `port` stands a
 *  house again where it stood before. */
export function standPreview(outDir?: string, port = 0): Promise<Preview> {
  const child = spawn(process.execPath, [vite, "preview", "--config", resolve(import.meta.dirname, "preview.config.ts"), "--host", "127.0.0.1", "--port", String(port), "--strictPort", ...(outDir ? ["--outDir", outDir] : [])],
    { cwd: web, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" } });
  // THE SERVER LEAVES WITH ITS WALK, however the walk ends: a walk stopped from outside runs no `afterAll`, so the process's own
  // exit, and a stop signal, each take the server down too.
  const reap = (): void => { if (child.exitCode === null) child.kill("SIGTERM"); };
  process.once("exit", reap);
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) process.once(signal, () => { reap(); process.exit(1); });
  return new Promise((done, fail) => {
    let out = "", err = "";
    child.stderr!.on("data", (c: Buffer) => { err += String(c); });
    child.stdout!.on("data", (c: Buffer) => {
      out += String(c);
      const at = /http:\/\/127\.0\.0\.1:(\d+)/.exec(out.replace(/\x1b\[[0-9;]*m/g, ""));
      if (at) done({ child, baseUrl: `http://127.0.0.1:${at[1]}` });
    });
    child.once("error", fail);
    child.once("exit", (code, signal) => fail(new Error(`the preview left before it printed an address (${signal ?? code}): ${err || out}`)));
  });
}
