/**
 * door-names-its-rendezvous.test.ts — A CALL THROUGH THE SEATED DOOR READS NO HOUSE ROOT HERE.
 *
 * The relay derives the vessel's rendezvous inside the vessel, so a host process that names no LAR_ROOT still asks on the
 * door it seated; only the socket road reads a path on this disk. (A relayed call once reached `udsSocketPath`, which refused
 * HouseRootUnnamed, and the binder read that throw as "no answer".)
 */
import { afterEach, describe, expect, test } from "vitest";
import { EventEmitter } from "node:events";
import { DOOR_RENDEZVOUS, invokeLocal, udsSocketPresent } from "../src/local-connector.js";
import { Duplex } from "node:stream";
import { sendCustodyFrame } from "../src/custody-door-frame.js";
import { seatDial } from "../src/vessel-dial.js";

afterEach(() => { seatDial(null); });

describe("the door names its own rendezvous", () => {
  /** A seated relay: it says connect, answers one line, then ends and holds its half open, as the docker relay does. */
  const relay = (answer: string | null, heard: string[]) => (): never => {
    const sock = new Duplex({
      read() { /* the answer pushes */ },
      write(chunk: Buffer, _encoding, done) { heard.push(chunk.toString("utf8")); if (answer !== null) this.push(answer + "\n"); this.push(null); done(); },
    });
    queueMicrotask(() => sock.emit("connect"));
    return sock as never;
  };

  test("a custody frame rides the seated relay, and its answer settles at the relay's end", async () => {
    const heard: string[] = [];
    seatDial(relay('{"op":"act","act":"face.resolve","result":{"face":1}}', heard));
    expect(await sendCustodyFrame({ op: "act", act: "face.resolve", args: { worn: true } })).toEqual({ op: "act", act: "face.resolve", result: { face: 1 } });
    expect(heard).toEqual(['{"op":"act","act":"face.resolve","args":{"worn":true}}\n']);
  });

  test("a relay that ends with no answer reads as no vessel", async () => {
    seatDial(relay(null, []));
    expect(await sendCustodyFrame({ op: "custody" })).toBeNull();
  });

  test("RED: with LAR_ROOT unset, a call reaches the seated door and reads no root", async () => {
    const was = process.env["LAR_ROOT"];
    delete process.env["LAR_ROOT"];
    const dialed: string[] = [];
    const dial = (path: string) => {
      dialed.push(path);
      const sock = Object.assign(new EventEmitter(), { write: () => true, end: () => undefined, destroy: () => undefined, setEncoding: () => undefined });
      queueMicrotask(() => sock.emit("error", Object.assign(new Error("the test's door answers nothing"), { code: "ECONNREFUSED" })));
      return sock as never;
    };
    try {
      seatDial(dial);
      expect(udsSocketPresent()).toBe(true);
      const err = await invokeLocal("call", {}, "0x" + "ab".repeat(32)).then(() => null, (e: unknown) => e);
      expect(dialed).toEqual([DOOR_RENDEZVOUS]);
      expect(String(err)).not.toMatch(/HouseRootUnnamed|names no house root/);
    } finally { if (was === undefined) delete process.env["LAR_ROOT"]; else process.env["LAR_ROOT"] = was; }
  });
});
