/**
 * secret-scan-stream — THE KEEP'S SECRET SCAN OVER A FILE OF ANY SIZE. The withheld-secret scan once read each mirrored session
 * file whole into one latin1 string, and a transcript that unpacks past V8's string cap (512 MiB) threw ERR_STRING_TOO_LONG and
 * stopped `lares down`'s keep. The scan now reads bytes by window: each window reads as latin1 (one char per byte, so a cut at
 * any byte stays exact) through the one shape list (`secretShapes`), and each window overlaps the last by more than any shape
 * spans (a PEM header reads 16 KiB after itself, a PGP block runs at most 16 KiB between its armor lines, and a token matches on
 * any piece of its minimum length), so every shape the whole-string scan finds lies whole inside some window.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/tiddler-verbs
 */

import { createReadStream } from "fs";
import { spawn } from "child_process";
import { pipeline } from "stream";
import zlib from "zlib";
import { secretShapes } from "@lararium/mesh/secret-shapes";

/** The bytes one window reads at once. */
export const SCAN_WINDOW_BYTES = 8 * 2 ** 20;
/** The bytes each window shares with the one before it: past any shape's span (16 KiB and its armor), with room. */
export const SCAN_OVERLAP_BYTES = 64 * 2 ** 10;

/**
 * The secret-shaped strings a byte stream holds: those of the first window that holds any (the caller names the first), or
 * none. It holds at most one window and one chunk at once, and stops reading once a window answers.
 */
export async function secretShapesStreamed(chunks: AsyncIterable<Uint8Array>, opts: { readonly window?: number; readonly overlap?: number } = {}): Promise<string[]> {
  const window = opts.window ?? SCAN_WINDOW_BYTES, overlap = opts.overlap ?? SCAN_OVERLAP_BYTES;
  if (!(window > overlap && overlap >= 0)) throw new RangeError(`a scan window (${window}) must exceed its overlap (${overlap})`);
  let parts: Buffer[] = [], held = 0, fresh = false;
  for await (const chunk of chunks) {
    if (chunk.byteLength === 0) continue;
    parts.push(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength));
    held += chunk.byteLength;
    fresh = true;
    if (held < window) continue;
    let buf = Buffer.concat(parts, held);
    while (buf.length >= window) {
      const found = secretShapes(buf.subarray(0, window).toString("latin1"));
      if (found.length > 0) return found;
      buf = buf.subarray(window - overlap);
    }
    // The tail starts with the overlap the last window already read; only bytes past it read fresh.
    parts = [Buffer.from(buf)];
    held = buf.length;
    fresh = buf.length > overlap;
  }
  return fresh ? secretShapes(Buffer.concat(parts, held).toString("latin1")) : [];
}

/** A plain file's bytes, by chunk. */
export function fileChunks(path: string): AsyncIterable<Buffer> {
  return createReadStream(path, { highWaterMark: 2 ** 20 });
}

/**
 * A `.zst` file's unpacked bytes, by chunk: node's own zstd stream where it stands, else `zstd -dc` read as it writes. A
 * reader that stops early ends the child; a child that fails names its exit.
 */
export async function* zstdChunks(path: string): AsyncGenerator<Buffer> {
  if (typeof zlib.createZstdDecompress === "function") {
    // The pipeline carries a read error on the file into the unpacker, so the loop below throws it, never ends short.
    const unpack = zlib.createZstdDecompress();
    pipeline(createReadStream(path), unpack, () => {});
    try { for await (const c of unpack) yield c as Buffer; } finally { unpack.destroy(); }
    return;
  }
  const child = spawn("zstd", ["-dc", path], { stdio: ["ignore", "pipe", "ignore"] });
  const exit = new Promise<number | null>((resolve, reject) => { child.once("error", reject); child.once("close", resolve); });
  let done = false;
  try {
    for await (const c of child.stdout) yield c as Buffer;
    done = true;
  } finally {
    if (!done) child.kill();
  }
  const code = await exit;
  if (code !== 0) throw new Error(`zstd -dc ${path}: exit ${String(code)}`);
}
