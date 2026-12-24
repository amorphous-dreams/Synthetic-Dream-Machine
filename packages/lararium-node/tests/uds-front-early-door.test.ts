/**
 * THE EARLY DOOR ON THE UDS FRONT (lar:///front.asks-the.herm-first): before any seat stands, one door may take a frame; a frame it
 * declines parks and reaches the seat in arrival order; once a seat attaches the door steps aside.
 */
import { EventEmitter } from "node:events";
import type { Socket } from "node:net";
import { expect, test } from "vitest";
import { serveUdsFront } from "../src/uds-channel/front.js";
import type { UdsSeat } from "../src/uds-channel/shapes.js";

const rig = () => {
  let conn: (sock: Socket) => void = () => {};
  const claim = { holder: "vessel", socketPath: "/nowhere", serve: (on: (sock: Socket) => void) => { conn = on; }, refuse: () => {} };
  const front = serveUdsFront({ claim: claim as never });
  const send = (frame: object): { readonly wrote: string[] } => {
    const sock = Object.assign(new EventEmitter(), { wrote: [] as string[], destroyed: false, setEncoding: () => {}, write(line: string) { this.wrote.push(line); return true; }, end(line?: string) { if (line !== undefined) this.wrote.push(line); } });
    conn(sock as unknown as Socket);
    sock.emit("data", JSON.stringify(frame) + "\n");
    return sock;
  };
  const seen: unknown[] = [];
  const seat: UdsSeat = { handle: (parsed: unknown) => { seen.push(parsed); }, close: async () => {} } as unknown as UdsSeat;
  return { front, send, seat, seen };
};

test("the early door takes a frame while no seat stands, and a frame it declines parks for the seat", () => {
  const { front, send, seat, seen } = rig();
  const took: unknown[] = [];
  front.early((parsed, sock) => {
    if ((parsed as { verb?: string }).verb !== "call") return false;
    took.push(parsed); sock.end("answered\n"); return true;
  });
  const taken = send({ verb: "call", requestId: "r1" });
  const declined = send({ verb: "tiddler-put", requestId: "r2" });
  expect(took).toEqual([{ verb: "call", requestId: "r1" }]);
  expect(taken.wrote).toEqual(["answered\n"]);
  expect(declined.wrote).toEqual([]);
  front.attach(seat);
  // The parked frame reaches the seat; the taken one never does.
  expect(seen).toEqual([{ verb: "tiddler-put", requestId: "r2" }]);
});

test("the early door steps aside when a seat attaches, and a door that throws declines", () => {
  const { front, send, seat, seen } = rig();
  let asked = 0;
  front.early(() => { asked += 1; throw new Error("broke"); });
  send({ verb: "call", requestId: "r1" });
  expect(asked).toBe(1);
  front.attach(seat);
  send({ verb: "call", requestId: "r2" });
  expect(asked).toBe(1);
  expect(seen).toEqual([{ verb: "call", requestId: "r1" }, { verb: "call", requestId: "r2" }]);
  // A door offered after the seat stands seats nothing.
  front.early(() => { asked += 1; return true; });
  send({ verb: "call", requestId: "r3" });
  expect(asked).toBe(1);
});
