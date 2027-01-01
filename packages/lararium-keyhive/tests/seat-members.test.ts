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
  const seats = new Map([["ben", "read"]]), lacking = Object.assign(new Error("no standing to revoke that member"), { name: "RevokeMemberError" });
  const door = (fault: Error) => ({ id: "device", seats: async () => seats as never, unseat: async () => { throw fault; } });
  await expect(unseatOnLocks(door(new Error("hive-closing")), ["lock"], "ben")).rejects.toThrow("hive-closing");
  await expect(unseatOnLocks(door(lacking), ["lock"], "ben")).rejects.toBeInstanceOf(SeatNeedsCard);
});
