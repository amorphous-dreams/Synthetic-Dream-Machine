/**
 * hand-store-wiki — ONE ACT READS THE SEALED RECORD ONCE (lar:///vulcan.island.names-its-holder).
 *
 * Every kūkulu waited minutes at `rite-receipts`, `rite-begin` and `rite-offer`, the line naming only "waits behind the
 * island". The holder: each title read opened the WHOLE sealed `hand-records.json` afresh (on a pūlama-riding vessel, a
 * round trip to the pūlama's holder, its unseal and a parse of every record), and conferre, the pending begins and each lit
 * face's walk read every tessera that way: hundreds of whole-record opens for one act, as the record grew by each rite.
 * Now the port holds ONE opened view per call (`currentCall`): a call's reads and lists share it, its own write drops it, so
 * its next read opens the record afresh. Outside every call each read opens afresh, as before. Every red pairs with a CONTROL.
 */
import { expect, test } from "vitest";
import { inCallScope } from "@lararium/mesh/call-touches";
import { custodyHandStoreWiki, type HandStoreRecordIo } from "../src/hand-store-wiki.js";
import { seatNodeCallScope } from "../src/node-call-scope.js";

seatNodeCallScope();   // the vessel's main thread seats it at its boot

const enc = new TextEncoder();
const dec = new TextDecoder();

/** A sealed record held in memory, counting each open. */
function fakeRecord(pairs: Array<[string, string]>): HandStoreRecordIo & { opens: number; bytes: () => Map<string, string> } {
  let plaintext: Uint8Array | null = enc.encode(JSON.stringify(pairs));
  const io = {
    opens: 0,
    read: async () => { io.opens += 1; return plaintext; },
    update: async <T>(_home: "identity", _file: string, decide: (p: Uint8Array | null) => { plaintext: Uint8Array | null; value: T }): Promise<T> => {
      io.opens += 1;
      const r = decide(plaintext);
      if (r.plaintext !== null) plaintext = r.plaintext;
      return r.value;
    },
    bytes: () => new Map(JSON.parse(dec.decode(plaintext!)) as Array<[string, string]>),
  };
  return io;
}

const TITLES = Array.from({ length: 50 }, (_, i): [string, string] => [`$:/lares/hand/tessera/${String(i).padStart(3, "0")}/guest`, `t${i}`]);

test("RED: one call lists and reads fifty titles over ONE open of the sealed record", async () => {
  const io = fakeRecord(TITLES);
  const wiki = custodyHandStoreWiki(io);
  const read = await inCallScope("call-a", async () => {
    const titles = await wiki.list("$:/lares/hand/tessera/");
    return Promise.all(titles.map((t) => wiki.read(t)));
  });
  expect(read).toHaveLength(50);
  expect(read[49]).toBe("t49");
  expect(io.opens).toBe(1);
});

test("RED: a call's own write drops its view, so its next read reads what it wrote; CONTROL: another call opens its own view", async () => {
  const io = fakeRecord(TITLES);
  const wiki = custodyHandStoreWiki(io);
  await inCallScope("call-b", async () => {
    expect(await wiki.read("$:/x")).toBeNull();
    expect(await wiki.writeNew("$:/x", "landed")).toBe(true);
    expect(await wiki.read("$:/x")).toBe("landed");
    await wiki.write("$:/x", "again");
    expect(await wiki.read("$:/x")).toBe("again");
  });
  const before = io.opens;
  expect(await inCallScope("call-c", () => wiki.read("$:/x"))).toBe("again");
  expect(io.opens).toBe(before + 1);
});

test("CONTROL: outside every call each read opens the record afresh (a write from elsewhere reads at once)", async () => {
  const io = fakeRecord(TITLES);
  const wiki = custodyHandStoreWiki(io);
  await wiki.read(TITLES[0]![0]);
  await wiki.read(TITLES[1]![0]);
  expect(io.opens).toBe(2);
});

test("CONTROL: an open that refuses never sticks; the call's next read opens again", async () => {
  const io = fakeRecord(TITLES);
  let fail = true;
  const wiki = custodyHandStoreWiki({ ...io, read: async (home, file) => { if (fail) { fail = false; throw new Error("locked"); } return io.read(home, file); } });
  await inCallScope("call-d", async () => {
    await expect(wiki.read(TITLES[0]![0])).rejects.toThrow("locked");
    expect(await wiki.read(TITLES[0]![0])).toBe("t0");
  });
});
