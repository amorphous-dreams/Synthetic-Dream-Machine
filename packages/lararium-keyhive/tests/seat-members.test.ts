/** A keeper's run over one register: one ending it cannot make holds no other back. */
import { expect, test } from "vitest";
import { stringifyAutomergeUrl } from "@lararium/mesh/automerge-repo";
import { mintDocumentId } from "@lararium/mesh/layer-address";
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
