/**
 * palace-holder — the SHARED palace-instance transport cap (the #has-stack foundation both the
 * structurepalace and the formpalace compose). These tests drive it with a FAKE spawn (no python):
 *   - the op round-trip: send(op, fields) → request → matched response by id;
 *   - the ping handshake gates the first op (ensure-once);
 *   - the reap-don't-pile invariant: ONE holder per canonical dir, ref-counted, freed on last close;
 *   - two registries (the two palace TYPES) stay ISOLATED even on the SAME dir;
 *   - a sick holder SURFACES its buffered stderr tail (the silent-error footgun cure).
 *
 * The fake holder echoes a JSON-RPC reply for every line it receives on stdin, so a real
 * line-RPC round-trip runs without chroma/python.
 */

import { EventEmitter } from "node:events";

import { describe, expect, test } from "vitest";

import {
  PalaceHolderRegistry,
  type PalaceHolderProc,
  type PalaceHolderSpawn,
} from "../src/sensorium.js";

/** A fake holder: parses each stdin line and emits an {id, ok, result} reply (per-op handler). */
function fakeSpawn(handle: (op: string, fields: Record<string, unknown>) => unknown): PalaceHolderSpawn {
  return () => {
    const stdout = new EventEmitter() as EventEmitter & { setEncoding(): void };
    stdout.setEncoding = () => {};
    const stderr = new EventEmitter() as EventEmitter & { setEncoding(): void };
    stderr.setEncoding = () => {};
    const events = new EventEmitter();
    const stdin = {
      write: (line: string) => {
        const { id, op, ...fields } = JSON.parse(line.trim());
        // reply async, next tick, mimicking a real process
        setTimeout(() => {
          try {
            const result = handle(op, fields);
            stdout.emit("data", JSON.stringify({ id, ok: true, result }) + "\n");
          } catch (err) {
            stdout.emit("data", JSON.stringify({ id, ok: false, error: String(err) }) + "\n");
          }
        }, 1);
        return true;
      },
      end: () => {},
    } as unknown as NodeJS.WritableStream;
    return {
      stdin,
      stdout: stdout as unknown as NodeJS.ReadableStream,
      stderr: stderr as unknown as NodeJS.ReadableStream,
      on: (ev: "exit" | "error", cb: (arg: never) => void) => { events.on(ev, cb as (...args: unknown[]) => void); },
      kill: () => {},
    } satisfies PalaceHolderProc;
  };
}

/** A sick holder: emits a stderr fault then exits non-zero (ping never resolves). */
function sickSpawn(stderrText: string, exitCode = 1): PalaceHolderSpawn {
  return () => {
    const stdout = new EventEmitter() as EventEmitter & { setEncoding(): void };
    stdout.setEncoding = () => {};
    const stderr = new EventEmitter() as EventEmitter & { setEncoding(): void };
    stderr.setEncoding = () => {};
    const events = new EventEmitter();
    setTimeout(() => {
      stderr.emit("data", stderrText);
      events.emit("exit", exitCode);
    }, 5);
    return {
      stdin: { write: () => true, end: () => {} } as unknown as NodeJS.WritableStream,
      stdout: stdout as unknown as NodeJS.ReadableStream,
      stderr: stderr as unknown as NodeJS.ReadableStream,
      on: (ev: "exit" | "error", cb: (arg: never) => void) => { events.on(ev, cb as (...args: unknown[]) => void); },
      kill: () => {},
    } satisfies PalaceHolderProc;
  };
}

describe("PalaceHolder transport cap — the op round-trip", () => {
  test("send(op, fields) round-trips through the fake holder, matched by id", async () => {
    const reg = new PalaceHolderRegistry("test");
    const seen: Array<{ op: string; fields: Record<string, unknown> }> = [];
    const spawn = fakeSpawn((op, fields) => {
      seen.push({ op, fields });
      if (op === "ping") return { ok: true };
      if (op === "echo") return { got: fields["n"] };
      throw new Error(`unknown op ${op}`);
    });
    const holder = reg.acquire("/tmp/test-a", spawn);

    const r1 = (await holder.send("echo", { n: 1 })) as { got: number };
    const r2 = (await holder.send("echo", { n: 2 })) as { got: number };
    expect(r1.got).toBe(1);
    expect(r2.got).toBe(2);
    // ping fired exactly once (ensure-once), before the first op.
    expect(seen.filter((s) => s.op === "ping")).toHaveLength(1);
    expect(seen[0]!.op).toBe("ping");

    reg.release(holder);
    expect(reg.size()).toBe(0);
  });

  test("a holder op that returns ok:false rejects with the error", async () => {
    const reg = new PalaceHolderRegistry("test");
    const holder = reg.acquire("/tmp/test-b", fakeSpawn((op) => {
      if (op === "ping") return {};
      throw new Error("boom");
    }));
    await expect(holder.send("nope", {})).rejects.toThrow(/boom/);
    reg.release(holder);
  });
});

describe("PalaceHolderRegistry — reap-don't-pile (ONE holder per dir)", () => {
  test("last release actually kills the process whose registry entry was dropped", async () => {
    let killed = 0;
    const reg = new PalaceHolderRegistry("test-kill");
    const spawn: PalaceHolderSpawn = (dir) => {
      const proc = fakeSpawn((op) => op === "ping" ? {} : { dir })(dir);
      return { ...proc, kill: () => { killed += 1; } };
    };
    const holder = reg.acquire("/tmp/kill-on-release", spawn);
    await holder.send("read");
    reg.release(holder);
    expect(killed).toBe(1);
    expect(reg.size()).toBe(0);
  });

  test("two acquires on the SAME dir share ONE holder; freed only on the last release", async () => {
    const reg = new PalaceHolderRegistry("test");
    const spawn = fakeSpawn((op) => (op === "ping" ? {} : { ok: true }));
    const a = reg.acquire("/tmp/shared", spawn);
    const b = reg.acquire("/tmp/shared", spawn);
    expect(a).toBe(b);          // the SAME holder object — no pile
    expect(reg.size()).toBe(1);
    expect(a.refs).toBe(2);

    // both references drive ops through the one holder
    await Promise.all([a.send("x", {}), b.send("y", {})]);

    reg.release(a);
    expect(reg.size()).toBe(1); // b still holds it
    reg.release(b);
    expect(reg.size()).toBe(0); // last release frees it
  });

  test("two registries (two palace TYPES) stay isolated on the SAME dir", () => {
    const astReg = new PalaceHolderRegistry("structurepalace");
    const formReg = new PalaceHolderRegistry("form_encoder");
    const spawn = fakeSpawn((op) => (op === "ping" ? {} : {}));
    const a = astReg.acquire("/tmp/same", spawn);
    const f = formReg.acquire("/tmp/same", spawn);
    expect(a).not.toBe(f);       // distinct holders despite the shared dir
    expect(astReg.size()).toBe(1);
    expect(formReg.size()).toBe(1);
    astReg.release(a);
    formReg.release(f);
  });
});

describe("PalaceHolder — a sick holder surfaces its stderr (the footgun cure)", () => {
  test("an op against a holder that dies rejects WITH the buffered stderr fault", async () => {
    const reg = new PalaceHolderRegistry("structurepalace");
    const fault = "chromadb PermissionError: [Errno 13] could not open chroma.sqlite3";
    const holder = reg.acquire("/tmp/sick", sickSpawn(fault));
    await expect(holder.send("put", {})).rejects.toThrow(/PermissionError/);
    // self-heal: the dead holder dropped itself from the registry
    expect(reg.size()).toBe(0);
  });
});

describe("a python holder's named jobs stand on the wait board (lar:///waits.stand-on-one-board)", () => {
  /** A holder whose `bands` op runs a named job that never exits on its own: its table rides the stdout road, and the
   *  interrupt ends the job by name, answering the call JobEnded while the holder lives. */
  function jobSpawn(kills: string[]): PalaceHolderSpawn {
    return () => {
      const stdout = new EventEmitter() as EventEmitter & { setEncoding(): void };
      stdout.setEncoding = () => {};
      const stderr = new EventEmitter() as EventEmitter & { setEncoding(): void };
      stderr.setEncoding = () => {};
      const events = new EventEmitter();
      let running: number | null = null;
      const say = (msg: unknown): void => { stdout.emit("data", JSON.stringify(msg) + "\n"); };
      return {
        stdin: { write: (line: string) => {
          const { id, op } = JSON.parse(line.trim());
          queueMicrotask(() => {
            if (op === "ping") { say({ id, ok: true, result: { ready: true } }); return; }
            running = id;
            say({ jobs: ["rscript couple"] });
          });
          return true;
        }, end: () => {} } as unknown as NodeJS.WritableStream,
        stdout: stdout as unknown as NodeJS.ReadableStream,
        stderr: stderr as unknown as NodeJS.ReadableStream,
        on: (ev: "exit" | "error", cb: (arg: never) => void) => { events.on(ev, cb as (...args: unknown[]) => void); },
        kill: (signal?: NodeJS.Signals) => {
          kills.push(signal ?? "SIGTERM");
          if (signal === "SIGINT" && running !== null) {
            const id = running;
            running = null;
            say({ jobs: [] });
            say({ id, ok: false, error: "a person ended the job rscript couple while it ran" });
          }
        },
      } satisfies PalaceHolderProc;
    };
  }

  test("RED: a running job shows as job/<name>, the board's end door interrupts it by name, and the board clears", async () => {
    const { composeHolder, holderJobWaitRoad } = await import("../src/sensorium.js");
    const { waitBoard } = await import("@lararium/mesh/nalu");
    const kills: string[] = [];
    const holder = composeHolder("bands-witness", "bands-witness", jobSpawn(kills));
    const board = waitBoard();
    board.stand(holderJobWaitRoad);
    const call = holder.send("bands").then(() => "answered", (e: unknown) => (e as Error).message);
    for (let i = 0; i < 8 && board.standing().length === 0; i++) await new Promise((r) => setTimeout(r, 0));
    expect(board.standing()).toEqual([expect.objectContaining({ wait: "job/rscript couple", waitsOn: "the bands-witness holder's job rscript couple, running to its own exit" })]);
    expect(board.end("job/rscript couple", "a person")?.outcome).toEqual({ interrupted: true, job: "rscript couple" });
    expect(await call).toBe("a person ended the job rscript couple while it ran");
    expect(kills).toEqual(["SIGINT"]);
    expect(board.standing()).toEqual([]);
    // CONTROL: the holder lives on; with no job standing the end door finds nothing and sends no interrupt.
    expect(board.end("job/rscript couple", "again")).toBeNull();
    expect(kills).toEqual(["SIGINT"]);
    await holder.close();
  });
});
