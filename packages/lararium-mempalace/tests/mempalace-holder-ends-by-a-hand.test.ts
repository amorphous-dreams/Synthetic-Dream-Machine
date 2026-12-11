/**
 * mempalace-holder-ends-by-a-hand — a holder that lives and answers nothing holds every call (lar:///waits.end-by-a-hand/mempalace;
 * sol-deep B-H15). The client names its waits, an asker withdraws its own call, the person ends the holder, and a holder
 * whose descendant keeps its streams open still ends its calls at its own exit.
 *
 *   M1 RED  a wedged holder's call stands named in `waits()`; the person's `end` rejects it by the person's words at once.
 *   M2 RED  a withdrawn call ends by name and leaves `waits()`; the holder's late answer lands nowhere, and the next call
 *           still answers (CONTROL).
 *   M3 RED  a holder that exits while a descendant holds its stdout ends its calls at the exit, by name.
 *   M4 RED  the holder's road stands its wedged call on the one wait board as `mempalace` (lar:///waits.stand-on-one-board);
 *           the board's end door ends it with its named outcome, and the board clears as the holder settles.
 */
import { describe, it, expect, afterEach } from "vitest";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MempalaceClient } from "../src/mempalace-client.js";
import { holderWaitRoad } from "../src/mempalace-pool.js";
import { waitBoard } from "@lararium/mesh/nalu";

const WEDGED = fileURLToPath(new URL("./fixtures/fake-holder-wedged.mjs", import.meta.url));
const orphans: number[] = [];
const clientOf = (mode: string) => new MempalaceClient({ submoduleRoot: process.cwd(), command: "node", args: [WEDGED, mode], onLog: () => {} });

describe("a mempalace holder that answers nothing ends by a hand", () => {
  let client: MempalaceClient | undefined;
  afterEach(async () => {
    await client?.stop();
    for (const pid of orphans.splice(0)) { try { process.kill(-pid, "SIGKILL"); } catch { /* gone */ } }
  });

  it("M1 RED: a wedged call stands named, and the person's end rejects it by the person's words", async () => {
    client = clientOf("wedge");
    await client.start();
    const call = client.listDrawers({ limit: 1 }).then(() => "answered", (e: unknown) => (e as Error).message);
    await new Promise((r) => setImmediate(r));
    expect(client.waits()).toMatch(/1 call on the mempalace holder \(mempalace_list_drawers #\d+\)/);
    client.end("a person ended the mempalace holder");
    expect(await call).toBe("a person ended the mempalace holder");
    expect(client.waits()).toBeNull();
    expect(client.isAlive()).toBe(false);
  });

  it("M2 RED: a withdrawn call ends by name, its late answer lands nowhere, and the next call answers", async () => {
    client = clientOf("late");
    await client.start();
    const asker = new AbortController();
    const first = client.listDrawers({ limit: 1 }, { signal: asker.signal }).then(() => "answered", (e: unknown) => (e as Error).message);
    await new Promise((r) => setImmediate(r));
    asker.abort();
    expect(await first).toContain("the asker withdrew tools/call");
    expect(client.waits()).toBeNull();
    // The second call draws the first's late answer (it lands nowhere), and the third draws the second's.
    const second = client.listDrawers({ limit: 1 });
    const third = client.listDrawers({ limit: 1 }).catch(() => undefined);
    expect((await second).total).toBe(0);
    client.end("the witness ends");
    await third;
  });

  it("M3 RED: a holder whose descendant keeps its streams open still ends its calls at its own exit", async () => {
    const pidFile = join(mkdtempSync(join(tmpdir(), "orphan-")), "pid");
    client = new MempalaceClient({ submoduleRoot: process.cwd(), command: "node", args: [WEDGED, "orphan-exit", pidFile], onLog: () => {} });
    await client.start();
    const call = client.listDrawers({ limit: 1 }).then(() => "answered", (e: unknown) => e as Error);
    const err = await call;
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).message).toMatch(/mempalace holder exited \(code 3/);
    expect(client.waits()).toBeNull();
    orphans.push(Number(readFileSync(pidFile, "utf8")));   // the descendant this witness's holder left: reap it
  }, 20_000);

  it("M4 RED: the holder's wedged call stands on the wait board, and the board's end door ends it by name", async () => {
    client = clientOf("wedge");
    await client.start();
    const held = client;
    let standing: MempalaceClient | null = held;
    const board = waitBoard();
    const heard: number[] = [];
    board.onMoved((now) => heard.push(now.length));
    board.stand(holderWaitRoad(() => standing, (why) => { const waited = held.waits() !== null; held.end(why); standing = null; return waited; }));
    held.onWaits(() => board.moved());
    const call = held.listDrawers({ limit: 1 }).then(() => "answered", (e: unknown) => (e as Error).message);
    await new Promise((r) => setImmediate(r));
    expect(board.standing()).toHaveLength(1);
    expect(board.standing()[0]).toMatchObject({ wait: "mempalace", waitsOn: expect.stringMatching(/1 call on the mempalace holder/) });
    expect(board.end("mempalace", "a person ended mempalace at the board")?.outcome).toEqual({ waited: true });
    expect(await call).toBe("a person ended mempalace at the board");
    await new Promise((r) => setImmediate(r));
    expect(board.standing()).toEqual([]);
    expect(heard).toEqual([1, 0]);
  });
});
