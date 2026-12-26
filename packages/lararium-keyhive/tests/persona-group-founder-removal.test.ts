/**
 * A founder's removal must not empty the group it founded (kapae#/keys).
 *
 * Keyhive 0.11 hangs a group from its founder's seat: revoking that seat drops everybody, the revoker included, and
 * nobody may seat again (`persona-group-substrate.test.ts` G3, G8). So the key shore reads the seats first and answers
 * `no-authority` with the group unmoved; the roll still reaches its subscribers under that word, and the content key
 * rolls past the founder by name. A refusal on a group nobody holds still rides out, and nothing gets marked.
 */
import { describe, expect, test } from "vitest";
import type { SeatDuty, SeatRoll } from "@lararium/mesh/seat-duties";
import { KeyhiveProvider, InMemoryEventStore } from "../src/index.js";
import { keyhiveSeatShore, runSeatDuties, type SeatKeyShore } from "../src/seat-duty-executor.js";

async function stand(fill: number): Promise<KeyhiveProvider> {
  const p = new KeyhiveProvider();
  await p.init({ seed: new Uint8Array(32).fill(fill), eventStore: new InMemoryEventStore() });
  return p;
}
const dutyFor = (group: string, member: string): SeatDuty => ({ kind: "revoke", scope: "founder-face", edgeId: "founder-edge",
  seat: { group, member }, raiseCids: ["raise-founder"], then: "leave-out" });

describe("PersonaGroup founder removal", () => {
  test("CONTROL: an ordinary revoke delivers one roll and marks its raise", async () => {
    const rolls: SeatRoll[] = [];
    const shore: SeatKeyShore = { revokeSeat: async () => "revoked", seatAfresh: async () => "seated" };
    const result = await runSeatDuties(shore, [dutyFor("persona-group", "founder")], (roll) => { rolls.push(roll); });
    expect(rolls).toHaveLength(1);
    expect(result[0]?.marks).toEqual(["raise-founder"]);
  });

  test("FOUNDER_REMOVAL_DELIVERS_KEY_ROLL: the founder's seat stays, the group stands whole, and the roll still lands", async () => {
    const f = await stand(0xc1), a = await stand(0xc2);
    await f.receiveContactCard(await a.contactCard());
    await a.receiveContactCard(await f.contactCard());
    const { groupId } = await f.createGroup();
    const [fid, aid] = [await f.vesselIdentifierHex(), await a.vesselIdentifierHex()];
    await f.addGroupMember(aid, groupId);
    await a.ingestPeerEvents(await f.eventsForPeer(aid));
    for (const hand of [f, a]) {
      const rolls: SeatRoll[] = [];
      const result = await runSeatDuties(keyhiveSeatShore(hand), [dutyFor(groupId, fid)], (roll) => { rolls.push(roll); });
      expect(new Set(await hand.groupMembers(groupId))).toEqual(new Set([fid, aid]));   // nothing moved
      expect(rolls).toEqual([expect.objectContaining({ how: "no-authority", raiseCids: ["raise-founder"] })]);
      expect(result[0]).toMatchObject({ did: "no-authority" });
    }
  });

  test("CONTROL: a refusal before the group moves rides out, and nothing gets delivered or marked", async () => {
    const f = await stand(0xc3);
    const fid = await f.vesselIdentifierHex();
    const rolls: SeatRoll[] = [];
    await expect(runSeatDuties(keyhiveSeatShore(f), [dutyFor("0x" + "ab".repeat(32), fid)], (roll) => { rolls.push(roll); }))
      .rejects.toThrow(/group not found/);
    expect(rolls).toEqual([]);
  });
});
