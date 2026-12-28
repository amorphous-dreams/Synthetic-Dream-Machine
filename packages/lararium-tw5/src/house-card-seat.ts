/**
 * house-card-seat — the cards whose verb runs at the house. The daemon island seats a name of its own for each and asks the
 * house under the caller's own gates. A house refusal answers as data, which no card page draws, so the seat raises it under
 * the house's name; where an act names the key it must read true, any other word marks the answer `unmet` (exit 5).
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { VerbContext, VerbTable } from "./verb-dispatcher.js";

/** `verb` of the house's table, asked for the caller this island serves (`VerbDispatcher.routeHouse`). */
export type HouseAsk = (verb: string, args: Readonly<Record<string, unknown>>, context: VerbContext) => Promise<Record<string, unknown>>;

const CARDS: ReadonlyArray<{ readonly card: string; readonly asks: string; readonly wants?: string; readonly args?: Readonly<Record<string, string>> }> = [
  { card: "lar:///realm.member.reads", asks: "nexus-members-list", args: { nexus: "aid" } },
  { card: "lar:///engine.wiki.holds", asks: "wiki-hold", wants: "held" },
  { card: "lar:///engine.wiki.releases", asks: "wiki-release" },
  { card: "lar:///engine.wiki.switches", asks: "wiki-switch", wants: "active" },
];

export function seatHouseCards(table: VerbTable, house: HouseAsk): void {
  for (const { card, asks, wants, args } of CARDS) {
    table.register(`house-${asks}`, async (said, ctx) => {
      const answer = await house(asks, said as Record<string, unknown>, ctx);
      if (typeof answer["refused"] === "string") throw new VerbRefusal(String(answer["refusal"]), answer["refused"]);
      return wants !== undefined && answer[wants] !== true ? { ...answer, unmet: String(answer["cause"] ?? "refused") } : answer;
    });
    table.answer(card, args ? { verb: `house-${asks}`, args } : `house-${asks}`);
  }
}
