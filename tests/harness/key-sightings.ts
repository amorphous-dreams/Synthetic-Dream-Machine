/**
 * key-sightings: where a secret's bytes show in the words one thread hands another.
 *
 * A suite wraps a worker's `postMessage` and walks every message it sends. A path names each place the secret shows, as
 * lowercase hex inside a string or as raw bytes. A port inside a message carries its own words and shows here as nothing.
 */
const hexOf = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const bytesOf = (value: unknown): Uint8Array | null => value instanceof ArrayBuffer ? new Uint8Array(value)
  : ArrayBuffer.isView(value) ? new Uint8Array(value.buffer, value.byteOffset, value.byteLength) : null;

/** Every path in `message` where `secret` shows. */
export function keySightings(message: unknown, secret: Uint8Array): string[] {
  const hex = hexOf(secret), found: string[] = [], seen = new Set<unknown>();
  const walk = (value: unknown, path: string): void => {
    if (typeof value === "string") { if (value.toLowerCase().includes(hex)) found.push(path); return; }
    if (typeof value !== "object" || value === null || seen.has(value)) return;
    seen.add(value);
    const bytes = bytesOf(value);
    if (bytes !== null) { if (hexOf(bytes).includes(hex)) found.push(path); return; }
    if (value instanceof Map) { for (const [key, inner] of value) walk(inner, `${path}<${String(key)}>`); return; }
    if (value instanceof Set) { for (const inner of value) walk(inner, `${path}<>`); return; }
    for (const [key, inner] of Object.entries(value)) walk(inner, `${path}.${key}`);
  };
  walk(message, "message");
  return found;
}

type Posts = { postMessage(message: unknown, ...rest: unknown[]): void };
/** Keep every message any worker of this class gets from here on; `stop` puts the class back as it stood. */
export function watchWorkerPosts(worker: { readonly prototype: unknown }): { readonly sent: readonly unknown[]; stop(): void } {
  const seat = worker.prototype as Posts, own = seat.postMessage, sent: unknown[] = [];
  seat.postMessage = function (this: Posts, message: unknown, ...rest: unknown[]) { sent.push(message); own.call(this, message, ...rest); };
  return { sent, stop: () => { seat.postMessage = own; } };
}
