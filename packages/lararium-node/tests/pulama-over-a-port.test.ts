/**
 * pulama-over-a-port — THE KEEPER SPEAKS ONE CODEC ON EVERY CHANNEL: the node pūlama's session server and its vessel-side holder
 * cross a `MessagePort` (`keeperPortChannel`, the channel a browser's keeper worker and vessel worker share) exactly as they cross
 * the in-memory pair and the unix socket. A hot record round-trips, a cold record refuses `needs-the-human` with its class intact, and the keeper's lock ends the vessel's session over the port.
 */
import { afterEach, describe, expect, test, vi } from "vitest";
import { keeperPortChannel, type KeeperPort } from "@lararium/mesh/keeper-wire";
import { personaGroupDigest } from "../src/persona-group-file.js";
import { makePulamaHolder } from "../src/pulama-holder.js";
import { PulamaRefused } from "../src/pulama-wire.js";
import { fixtureSlots, litSet, openGate, standPulama, type PulamaFixture } from "./pulama-fixture.js";

vi.setConfig({ testTimeout: 180_000 });

const HOT = ".persona-admissions.json";
let fx: PulamaFixture | null = null;
afterEach(async () => { await fx?.drop(); fx = null; });

describe("the pūlama session over a MessagePort", () => {
  test("RED: a hot record round-trips, a cold record refuses by class, and the keeper's lock ends the session across the port", async () => {
    fx = await standPulama("pulama-over-a-port", () => openGate({ faces: litSet(0), coldReads: [] }));
    await fx.kept.foundFace({ group: personaGroupDigest("group-port-a"), ordinal: 0, slots: fixtureSlots });
    const server = fx.server;
    const ports: MessagePort[] = [];
    const vessel = makePulamaHolder({
      homes: fx.seat.homes,
      offer: () => ({}),
      dial: async () => {
        const { port1, port2 } = new MessageChannel();
        ports.push(port1, port2);
        server.accept(keeperPortChannel(port2 as unknown as KeeperPort));
        return keeperPortChannel(port1 as unknown as KeeperPort);
      },
    });
    await vessel.unlock([]);
    expect(vessel.isUnlocked()).toBe(true);
    await vessel.writeRecord("identity", HOT, Uint8Array.from([1, 2, 3]));
    const read = await vessel.readRecord("identity", HOT);
    expect(read.reading === "opens" ? Array.from(read.plaintext) : read).toEqual([1, 2, 3]);
    const kept = await fx.kept.readRecord("identity", HOT);
    expect(kept.reading === "opens" ? Array.from(kept.plaintext) : kept).toEqual([1, 2, 3]);
    expect(server.sessions()).toBe(1);

    const cold = await vessel.openColdRecord("identity", "intent-relay-key.bin", () => undefined).catch((e: unknown) => e);
    expect(cold).toBeInstanceOf(PulamaRefused);
    expect((cold as PulamaRefused).reading).toBe("needs-the-human");

    const closed = new Promise<void>((resolve) => vessel.onClosed(() => resolve()));
    await server.lock();
    await closed;
    expect(server.sessions()).toBe(0);
    expect(vessel.isUnlocked()).toBe(false);
    for (const p of ports) p.close();
  });
});
