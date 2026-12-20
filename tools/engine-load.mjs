// engine-load — how the engine tools stand an automerge engine and read its wasm memory
// (engine-retention-witness.mjs, engine-ab.mjs). Import this BEFORE the engine: it catches each wasm instance as it stands.
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const instances = [];
const RealInstance = WebAssembly.Instance;
WebAssembly.Instance = new Proxy(RealInstance, {
  construct(target, args) { const inst = Reflect.construct(target, args); instances.push(inst); return inst; },
});

export const wasmInstanceCount = () => instances.length;

// Wasm memory never shrinks, so this reading also serves as the high water so far.
export const wasmMB = () => instances.reduce((sum, inst) => {
  const mem = Object.values(inst.exports).find((x) => x instanceof WebAssembly.Memory);
  return sum + (mem ? mem.buffer.byteLength : 0);
}, 0) / 1048576;

// The engine `packages/lararium-mesh` resolves: the vendored pin.
export const pinnedEntry = () =>
  createRequire(join(REPO, "packages/lararium-mesh/package.json")).resolve("@automerge/automerge");

export async function importEngine(entry) {
  const mod = await import(pathToFileURL(entry).href);
  return mod.default && typeof mod.default.change === "function" ? mod.default : mod;
}
