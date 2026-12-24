/**
 * vessel-ask — ONE HAND ASKS EVERY ONE-LINE QUESTION OF THE VESSEL.
 *
 * Open the line ({@link dialRendezvous}), write one JSON line, gather bytes to the first newline, settle once. Each caller
 * keeps its own answer types and its own words for a line lost; this reports only how the line ended. It sets no timer:
 * the wait ends on the vessel's line, its hang-up, a fault, or the caller's own signal.
 */
import { dialRendezvous, rendezvousEarly } from "./vessel-dial.js";

/** How one asked line ended. */
export type Asked =
  /** The vessel's first line, unparsed (no newline). */
  | { readonly kind: "line"; readonly line: string }
  /** The vessel hung up with no whole line; `partial` holds the bytes that came (an unterminated line), `sent` whether the ask left. */
  | { readonly kind: "closed"; readonly sent: boolean; readonly partial: string }
  /** The line faulted (a refused dial, `ENOENT`/`ECONNREFUSED`, among them); `sent` whether the ask had left. */
  | { readonly kind: "failed"; readonly sent: boolean; readonly error: NodeJS.ErrnoException }
  /** The caller's own signal fired, and the line was hung up. */
  | { readonly kind: "aborted" };

/** Ask `request` (one JSON line) at the rendezvous `path`; settles once, and always hangs the line up. */
export function askLine(path: string, request: unknown, signal?: AbortSignal): Promise<Asked> {
  return new Promise((resolve) => {
    const sock = dialRendezvous(path);
    let buf = "";
    let sent = false;
    let settled = false;
    const settle = (asked: Asked): void => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      try { sock.destroy(); } catch { /* already gone */ }
      resolve(asked);
    };
    const onAbort = (): void => settle({ kind: "aborted" });
    signal?.addEventListener("abort", onAbort, { once: true });
    sock.setEncoding("utf8");
    sock.on("connect", () => { sent = true; sock.write(JSON.stringify(rendezvousEarly() ? { ...(request as object), early: true } : request) + "\n"); });
    sock.on("data", (chunk: string) => {
      buf += chunk;
      const nl = buf.indexOf("\n");
      if (nl !== -1) settle({ kind: "line", line: buf.slice(0, nl) });
    });
    const hungUp = (): void => settle({ kind: "closed", sent, partial: buf });
    sock.on("end", hungUp);
    sock.on("close", hungUp);
    sock.on("error", (error: NodeJS.ErrnoException) => settle({ kind: "failed", sent, error }));
  });
}
