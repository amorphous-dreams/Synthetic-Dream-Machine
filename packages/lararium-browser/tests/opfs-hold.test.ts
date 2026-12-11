/**
 * opfs-hold — a realm lets go of the origin's files only once every handle it opened closed, and its spawned workers said the
 * same (browser-vessel-lift#/the-reset; clockless pattern E: the owner speaks).
 *
 *   OH1  a release waits on a span still in flight (its sync handle not yet open), settles once that span closes; a handle
 *        that opens across the word closes unread (`opfs-released`), and any open after the word refuses the same way.
 *   OH2  a release waits on each spawned worker's answer on its reply port; a forgotten (ended) worker is not asked.
 *   OH3  a worker entry's first listener answers the word on its reply port and hides it from the body's own listeners.
 *   CONTROL  a span that opens before the word reads its bytes whole.
 */
import { expect, test } from "vitest";
import { readCasFileBytes, type CasFileHandleLike } from "../src/browser-genesis.js";
import { answerOpfsRelease, holdOpfsChild, OPFS_RELEASE, OPFS_RELEASED, OpfsReleased, releaseOpfs } from "../src/opfs-hold.js";

const bytes = new TextEncoder().encode("the files let go before the worker ends");

/** A handle whose sync open lands only when the test says so: the span stays in flight until then. */
function heldHandle(): { handle: CasFileHandleLike; open: () => void; closed: () => boolean } {
  let land!: () => void;
  const gate = new Promise<void>((resolve) => { land = resolve; });
  let closed = false;
  return {
    handle: {
      getFile: async () => ({ arrayBuffer: async () => bytes.slice().buffer }),
      createSyncAccessHandle: async () => {
        await gate;
        return {
          getSize: () => bytes.byteLength,
          read: (buffer: ArrayBufferView) => { new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength).set(bytes); return bytes.byteLength; },
          close: () => { closed = true; },
        };
      },
    },
    open: land,
    closed: () => closed,
  };
}

test("OH1 OH2 OH3 — the release waits on the span in flight and on each spawned worker, then the gate refuses", async () => {
  // OH3 first, on a scope of its own: the word never reaches the body's listener, and the answer rides the reply port.
  const listeners: ((e: MessageEvent) => void)[] = [];
  const scope = { addEventListener: (_: "message", l: (e: MessageEvent) => void) => { listeners.push(l); } };
  answerOpfsRelease(scope);
  const bodyHeard: unknown[] = [];
  scope.addEventListener("message", (e) => bodyHeard.push(e.data));

  // CONTROL: a span that lands before the word reads its bytes whole.
  const before = heldHandle();
  before.open();
  expect(await readCasFileBytes(before.handle)).toEqual(bytes);

  // OH1: a span in flight before the word.
  const held = heldHandle();
  const read = readCasFileBytes(held.handle);

  // OH2: one live child that answers when told, one forgotten child that must never be asked.
  let childAnswer!: () => void;
  let forgetChild = (): void => {};
  const childAsked = new Promise<MessagePort>((resolve) => {
    forgetChild = holdOpfsChild({ postMessage: (msg, transfer) => { expect(msg).toEqual({ t: OPFS_RELEASE }); resolve(transfer[0] as MessagePort); } });
  });
  const forget = holdOpfsChild({ postMessage: () => { throw new Error("an ended worker was asked to release"); } });
  forget();

  // The word arrives as a worker entry would hear it.
  const { port1, port2 } = new MessageChannel();
  const answered = new Promise<unknown>((resolve) => { port1.onmessage = (e) => { port1.close(); resolve(e.data); }; });
  let stopped = false;
  const event = { data: { t: OPFS_RELEASE }, ports: [port2], stopImmediatePropagation: () => { stopped = true; } } as unknown as MessageEvent;
  for (const l of listeners) { l(event); if (stopped) break; }
  expect(bodyHeard).toEqual([]);

  let settled = false;
  void answered.then(() => { settled = true; });
  const childPort = await childAsked;
  childAnswer = () => childPort.postMessage({ t: OPFS_RELEASED });
  await new Promise((r) => setImmediate(r));
  expect(settled).toBe(false); // the span still holds its handle, and the child has not answered

  held.open();
  await expect(read).rejects.toBeInstanceOf(OpfsReleased);
  expect(held.closed()).toBe(true);
  await new Promise((r) => setImmediate(r));
  expect(settled).toBe(false); // the span closed; the child still holds

  childAnswer();
  expect(await answered).toEqual({ t: OPFS_RELEASED });

  // After the word every open refuses by name, and a second release (the child ended) settles at once.
  forgetChild();
  await expect(readCasFileBytes(heldHandle().handle)).rejects.toBeInstanceOf(OpfsReleased);
  await releaseOpfs();
});
