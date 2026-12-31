/** keyhive-wasm-feed — the keyhive package's slim build stands on bytes its host hands it, and refuses bytes that hold no module. */
import { expect, test } from "vitest";
import * as KH from "@keyhive/keyhive/slim";
import { wasmBase64 } from "@keyhive/keyhive/wasm-base64";
import { ensureKeyhiveWasm, setKeyhiveWasmBytes } from "../src/keyhive-wasm.js";
import { base64ToBytes } from "../src/bytes-base64.js";
import { deviceHive } from "./hive-fixture.js";

test("the slim build is dead until fed; a feed that holds no wasm refuses loudly; host-fed bytes stand it", async () => {
  const sign = (): number => KH.Signer.memorySignerFromBytes(new Uint8Array(32).fill(0x70)).verifyingKey.length;
  expect(sign, "CONTROL: nothing has instantiated the wasm, so a keyhive call throws").toThrow();
  setKeyhiveWasmBytes(new Uint8Array([1, 2, 3, 4]));
  expect(() => ensureKeyhiveWasm(), "a feed that holds no wasm module surfaces at the feed").toThrow();
  expect(sign, "a refused feed leaves the build dead").toThrow();
  setKeyhiveWasmBytes(base64ToBytes(wasmBase64));
  ensureKeyhiveWasm();
  expect(sign()).toBe(32);
  expect(() => ensureKeyhiveWasm(), "a second feed finds the instance live and agrees with it").not.toThrow();
  expect((await deviceHive(0x72)).id).toMatch(/^[0-9a-f]{64}$/);
});
