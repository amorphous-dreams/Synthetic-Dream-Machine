/** A keeper's run over one register: one ending it cannot make holds no other back. */
import { expect, test } from "vitest";
import { stringifyAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { mintDocumentId } from "@lararium/mesh/layer-address";
import { SeatNeedsCard, unseatOnLocks } from "../src/share-seat.js";
import { seatMembers, type KeeperHome } from "../src/nexus-home.js";

test("a guest another device seated too refuses by name, and only after the next guest's seat ended and the home heard of it", async () => {
  const seats = new Map<string, string>([["keeper", "admin"], ["ben", "edit"], ["cy", "edit"]]), url = stringifyAutomergeUrl(mintDocumentId()); let told = 0;
  const keeper = {
    circle: "keeper", begins: async () => {},
    hive: { id: "device", seats: async () => seats, knows: async () => true, unseat: async (_on: string, who: string) => { if (who === "ben") throw new Error("seat-held-by-another: another device holds it"); seats.delete(who); } },
    backend: { holds: async () => true, trusts: async () => ["lock"], locks: async () => ["lock"], news: async () => { told++; } },
  } as unknown as KeeperHome;
  await expect(seatMembers(keeper, url, [], [], ["ben", "cy"])).rejects.toThrow(/seat-held-by-another/);
  expect([...seats.keys()]).toEqual(["keeper", "ben"]); expect(told).toBe(1);
});

test("a hive that fails for any other reason asks for no card: its own fault goes through", async () => {
  const seats = new Map([["ben", "read"]]), door = (fault: Error) => ({ id: "device", seats: async () => seats as never, unseat: async () => { throw fault; } });
  await expect(unseatOnLocks(door(new Error("hive-closing")), ["lock"], "ben")).rejects.toThrow("hive-closing");
  await expect(unseatOnLocks(door(new Error("seat-held-by-another: another device holds it")), ["lock"], "ben")).rejects.toBeInstanceOf(SeatNeedsCard);
});

test("a writer turned reader asks for no card where another device's word already holds them as a reader", async () => {
  const door = (before: string, after: string) => { const seats = new Map([["ben", before]]), ended: string[] = []; return { ended, id: "device", seats: async () => seats as never, seat: async () => {}, unseat: async () => { ended.push("ben"); seats.set("ben", after); throw new Error("seat-held-by-another: another device holds it"); } }; };
  const stands = door("read", "read"); expect(await unseatOnLocks(stands, ["lock"], "ben", "read")).toBe(false); expect(stands.ended, "his seat already stands as asked").toEqual([]);
  expect(await unseatOnLocks(door("edit", "read"), ["lock"], "ben", "read"), "this device's pen leaves, and the other's reading seat stays").toBe(false);
  await expect(unseatOnLocks(door("edit", "edit"), ["lock"], "ben", "read")).rejects.toBeInstanceOf(SeatNeedsCard);
});
