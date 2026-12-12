/**
 * secret-scan-stream — the keep's withheld-secret scan reads a file of any size by window, never as one string.
 *
 *   SS1  a shape cut by a window edge still reads: a token across the cut, and a PEM header whose body runs into the next window;
 *   SS2  the windowed scan answers what the whole-string scan answers, over clean text and planted text alike;
 *   SS3  RED: a transcript that unpacks past V8's string cap (512 MiB) scans through `zstdChunks` and finds the token at its
 *        tail; the whole-file read threw ERR_STRING_TOO_LONG there and stopped `lares down`'s keep;
 *   SS4  a plain file reads by chunk the same way, and a window no larger than its overlap refuses as a range error.
 *
 * Every file stands under a scratch directory.
 */
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createWriteStream, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import zlib from "node:zlib";
import { secretShapes } from "@lararium/mesh/secret-shapes";
import { fileChunks, secretShapesStreamed, zstdChunks } from "../src/secret-scan-stream.js";

// Each planted shape assembles at run time, so no source line reads as one.
// At its true length (the shape asks 80+ after the `sk-ant-<kind>NN-` head), so a random blob never reads as one.
const TOKEN = ["sk", "ant", "api03", "a1B2_c3D-".repeat(10)].join("-");
const PEM_BODY = Array.from({ length: 6 }, (_, i) => `MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC${String(i).padStart(13, "Z")}`).join("\n");
const PEM = `-----BEGIN ${"PRIVATE"} KEY-----\n${PEM_BODY}\n-----END ${"PRIVATE"} KEY-----`;

async function* chunked(text: string, size: number): AsyncGenerator<Buffer> {
  const bytes = Buffer.from(text, "latin1");
  for (let at = 0; at < bytes.length; at += size) yield bytes.subarray(at, at + size);
}

let scratch: string;
beforeEach(() => { scratch = mkdtempSync(join(tmpdir(), "secret-scan-stream-")); });
afterEach(() => { rmSync(scratch, { recursive: true, force: true }); });

describe("secret-scan-stream", () => {
  test("SS1: a token across a window edge, and a PEM whose body runs past the edge, each read", async () => {
    const window = 1024, overlap = 256;
    for (const cut of [window - 10, window - 1, window, window + 5]) {
      const text = `${"x".repeat(cut - 4)} ${TOKEN} ${"y".repeat(3000)}`;
      expect(await secretShapesStreamed(chunked(text, 97), { window, overlap }), `token at ${cut}`).toEqual([TOKEN]);
    }
    const pemText = `${".".repeat(window - 40)}\n${PEM}\n${".".repeat(2000)}`;
    // The header sits near the first window's edge: the window cuts its body short, so the next window, holding it whole, reads it.
    expect(await secretShapesStreamed(chunked(pemText, 64), { window: 1024 + 512, overlap: 512 })).toEqual(secretShapes(pemText));
    expect(secretShapes(pemText).length).toBeGreaterThan(0);
  });

  test("SS2: the windowed scan answers the whole-string scan's first shape, and none over clean text", async () => {
    const clean = Array.from({ length: 4000 }, (_, i) => `{"line":${i},"text":"ordinary words and a path /a/b/c"}`).join("\n");
    expect(await secretShapesStreamed(chunked(clean, 333), { window: 4096, overlap: 1024 })).toEqual([]);
    const planted = `${clean.slice(0, 50_000)}\n${TOKEN}\n${clean.slice(50_000)}`;
    const streamed = await secretShapesStreamed(chunked(planted, 333), { window: 4096, overlap: 1024 });
    expect(streamed[0]).toBe(secretShapes(planted)[0]);
  });

  test("SS3 RED: a .zst that unpacks past the 512 MiB string cap scans by window and finds the token at its tail", async () => {
    const zst = join(scratch, "big.jsonl.zst");
    const line = Buffer.from(`${JSON.stringify({ type: "assistant", text: "a long transcript line ".repeat(40) })}\n`, "latin1");
    const total = 513 * 2 ** 20;
    async function* body(): AsyncGenerator<Buffer> {
      const block = Buffer.concat(Array.from({ length: Math.ceil(2 ** 20 / line.length) }, () => line));
      let written = 0;
      while (written < total) { yield block; written += block.length; }
      yield Buffer.from(`{"leaked":"${TOKEN}"}\n`, "latin1");
    }
    await pipeline(Readable.from(body()), zlib.createZstdCompress(), createWriteStream(zst));
    expect(await secretShapesStreamed(zstdChunks(zst))).toEqual([TOKEN]);
  }, 120_000);

  test("SS4: a plain file reads by chunk; a window no larger than its overlap refuses", async () => {
    const plain = join(scratch, "plain.jsonl");
    writeFileSync(plain, `${"z".repeat(3 * 2 ** 20)}\n${TOKEN}\n`);
    expect(await secretShapesStreamed(fileChunks(plain))).toEqual([TOKEN]);
    await expect(secretShapesStreamed(chunked("abc", 1), { window: 8, overlap: 8 })).rejects.toThrow(RangeError);
  });
});
