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
import { sendCustodyFrame } from "../src/custody-door-frame.js";
import { relaySocket, seatDial } from "../src/vessel-dial.js";

afterEach(() => { seatDial(null); });

describe("the door names its own rendezvous", () => {
  /** The relay every host call rides, its far side one node process: the hello, then `answer` to the first line, then it hangs up. */
  const relay = (answer: string) => (): never => relaySocket({ command: process.execPath, args: ["-e",
    `process.stdout.write(Buffer.concat([Buffer.from([6]),Buffer.from("-".repeat(64))]));process.stdin.once("data",(d)=>{process.stdout.write(${JSON.stringify(answer)}.replace("HEARD",JSON.stringify(String(d))),()=>process.exit(0))})`] }) as never;

  test("a custody frame rides the seated relay, and its answer settles where the vessel hangs up", async () => {
    seatDial(relay('{"op":"act","result":{"heard":HEARD}}\n'));
    expect(await sendCustodyFrame({ op: "act", act: "face.resolve", args: { worn: true } }))
      .toEqual({ op: "act", result: { heard: '{"op":"act","act":"face.resolve","args":{"worn":true}}\n' } });
  });

  test("a relay that hangs up with no answer reads as no vessel", async () => {
    seatDial(relay(""));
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
