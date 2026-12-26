/// <reference path="./keyhive-wasm-base64.d.ts" />
/** keyhive-wasm — starts the Keyhive engine once for a process or a worker, before any call reaches it. */
// SLIM build (manual init) — NOT the default "." export, whose wasm-bindgen auto-init
// (`new URL(keyhive_wasm_bg.wasm, import.meta.url)`) mis-resolves in a Web Worker bundle
// and kills the module at evaluation. The slim build does NOT auto-init on import; we feed
// its wasm as CONTENT (off the module graph), the same law the engine bytes obey.
import * as KH from "@keyhive/keyhive/slim";
import { wasmBase64 } from "@keyhive/keyhive/wasm-base64";
import { base64ToBytes } from "./bytes-base64.js";

/**
 * KEYHIVE'S TRACE STAYS OFF UNLESS A PERSON ASKS BY NAME.
 *
 * `setPanicHook` installs TWO things in one call: the Rust→JS panic translator, and a global trace
 * dispatcher at TRACE level (`keyhive_wasm/src/lib.rs`). The dispatcher prints every step of Keyhive's
 * own work to the console: document ids, digests, signature bytes. Around an act a person asked for,
 * those lines bury the one answer. The package offers no way to take the translator without the
 * dispatcher, so the hook installs only where this name asks for it: `LAR_KEYHIVE_TRACE=1` (or `true`)
 * in the environment of the process that stands the provider. The CLI's `keyhive-trace=true` param sets it
 * for its own process and for a vessel it stands.
 *
 * With the hook unset a Rust panic still surfaces as a thrown wasm error; it names no Rust source line.
 * A hand that chases one asks for the trace by name and reads both.
 */
export const KEYHIVE_TRACE_ENV = "LAR_KEYHIVE_TRACE";

/**
 * True where a person asked for Keyhive's trace by name: `1` or `true`, and nothing else. A process reads
 * its environment; a browser realm, which holds none, reads a global of the same name that a hand sets
 * before the vessel stands. The provider reads this ONCE, when its first instance stands: the hook
 * installs once per wasm instance and never comes off.
 */
export function keyhiveTraceAsked(env?: Readonly<Record<string, string | undefined>>): boolean {
  const scope = globalThis as { process?: { env?: Record<string, string | undefined> }; [KEYHIVE_TRACE_ENV]?: unknown };
  const asked = env !== undefined ? env[KEYHIVE_TRACE_ENV] : scope.process?.env?.[KEYHIVE_TRACE_ENV] ?? scope[KEYHIVE_TRACE_ENV];
  return asked === "1" || asked === "true" || asked === true;
}

/** The hook installs at most once per wasm instance: a second call panics ("a global default trace
 *  dispatcher has already been set"). Guard with a module-level flag so several providers in one
 *  process share the one decision. */
let panicHookDecided = false;
export function ensurePanicHook(): void {
  if (panicHookDecided) return;
  panicHookDecided = true;
  if (!keyhiveTraceAsked()) return;
  try { (KH as unknown as { setPanicHook?: () => void }).setPanicHook?.(); } catch { /* already installed */ }
}

/** The keyhive WASM must instantiate before ANY KH call (including setPanicHook). The slim
 *  build is fed content, never an asset URL — default the package's inlined base64; a host MAY feed
 *  content-addressed bytes (CID/CAS, the engine-bytes law) via setKeyhiveWasmBytes() first.
 *  `initSync` answers a second call with the instance already live, so a worker entry that
 *  instantiated this same module first (init-before-chain-eval) and this call agree; a wasm that
 *  fails to instantiate throws here, where the caller sees it. */
let keyhiveWasmBytesOverride: Uint8Array | undefined;
export function setKeyhiveWasmBytes(bytes: Uint8Array): void { keyhiveWasmBytesOverride = bytes; }
export function ensureKeyhiveWasm(): void {
  (KH as unknown as { initSync: (o: { module: Uint8Array }) => unknown })
    .initSync({ module: keyhiveWasmBytesOverride ?? base64ToBytes(wasmBase64) });
}
