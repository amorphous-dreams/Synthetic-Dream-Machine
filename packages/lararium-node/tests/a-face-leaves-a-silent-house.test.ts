/** A far house can die without a goodbye. A face lit here still goes dark and lights again, whether that house never answered the call or fell silent after it. */
import { createHash } from "node:crypto";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { afterEach, expect, test } from "vitest";
import { standVesselHives, type HiveRests, type HomeLit } from "@lararium/keyhive/vessel-hives";
import { homeDials } from "@lararium/mesh/home-dials";
import { wireKey } from "@lararium/mesh/proven-wire";
import { wsDialSocket } from "@lararium/mesh/ws-dial-socket-door";
import { faceGateRig } from "../../lararium-mesh/tests/gate-dial-fixture.js";

const rests = (): HiveRests => {
  let archive: Uint8Array | null = null;
  return {
    archive: { read: async () => archive, swap: async (next) => { archive = Uint8Array.from(next); } },
    pieces: { names: async () => [], read: async () => null, write: async () => {}, drop: async () => {} },
    folds: { read: async () => [], write: async () => {}, drop: async () => {} },
    locks: { all: async () => [], add: async () => {} },
    close: () => {},
  };
};
const lit = (seed: number): HomeLit => ({ seed: async () => new Uint8Array(32).fill(seed), rests: rests() });
const ends: (() => void)[] = [];
afterEach(() => { for (const end of ends.splice(0)) end(); });

/** A house that takes the call, says at most the upgrade, and answers nothing more, a goodbye least of all. */
const silentHouse = async (upgrades: boolean): Promise<{ url: string; called: Promise<void> }> => {
  const sockets: Socket[] = [];
  let heard = (): void => {};
  const called = new Promise<void>((resolve) => { heard = resolve; });
  const server = createServer((socket) => {
    sockets.push(socket);
    socket.on("error", () => {});
    socket.once("data", (bytes: Buffer) => {
      const head = bytes.toString("latin1"), of = (name: string): string => new RegExp(`^${name}: *(.*?)\\r$`, "im").exec(head)?.[1] ?? "";
      if (upgrades) socket.write(["HTTP/1.1 101 Switching Protocols", "Upgrade: websocket", "Connection: Upgrade",
        `Sec-WebSocket-Accept: ${createHash("sha1").update(`${of("Sec-WebSocket-Key")}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest("base64")}`,
        `Sec-WebSocket-Protocol: ${of("Sec-WebSocket-Protocol").split(",")[0]!.trim()}`, "", ""].join("\r\n"));
      heard();
    });
  });
  await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  ends.push(() => { for (const socket of sockets) socket.destroy(); server.close(); });
  return { url: `ws://127.0.0.1:${(server.address() as AddressInfo).port}/ws`, called };
};

test.each([["never answers the call", false], ["falls silent after it", true]] as const)("a face goes dark and lights again while the far house %s", async (_how, upgrades) => {
  const house = await silentHouse(upgrades), rig = await faceGateRig(), faults: unknown[] = [];
  const hives = await standVesselHives(lit(0x41), (_where, error) => { faults.push(error); });
  const { key: _key, backend: _backend, presentation, ...gate } = rig.dialOptions();
  const dials = homeDials(hives, { ...gate, dialSocket: () => wsDialSocket(house.url) });
  const first = await hives.light("face", lit(0x42));
  dials.stand("face", { key: wireKey(new Uint8Array(32).fill(0x42)), backend: first.backend, presentation })!.connect();
  await house.called;

  const leaving = dials.darken("face");
  await hives.dark("face");   // what a light waits for
  const second = await hives.light("face", lit(0x42));
  await leaving;
  expect(second, "the light takes a fresh home").not.toBe(first);
  expect(hives.face("face")).toBe(second);

  await dials.close(); await hives.close();
  expect(faults).toEqual([]);
});
