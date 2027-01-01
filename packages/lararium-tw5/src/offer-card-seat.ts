/**
 * offer-card-seat — `lar:///realm.offer.shows` seats to the offering door's two reads: a `cid` reads one offer (`offer-show`),
 * none lists the table (`offer-list`). A door that refuses answers `ok: false` as data; a card's page draws no such answer, so
 * the seat raises it under its own name.
 */
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import type { CallSeat } from "./modules/call.js";

/** The filters that narrow a list, none of which one offer takes. */
const LIST_ONLY = ["bag", "all", "after", "limit"] as const;

export const OFFER_SHOWS_SEAT: CallSeat = {
  verb: "offer-list",
  others: ["offer-show"],
  verbOf: (args) => (args["cid"] ? "offer-show" : "offer-list"),
  around: (run) => async (args, ctx) => {
    const narrowed = LIST_ONLY.filter((name) => args[name] !== undefined && args[name] !== false);
    if (args["cid"] && narrowed.length > 0) throw new VerbRefusal("usage", `usage: a cid reads one offer; ${narrowed.join(" and ")} filter the list`);
    const answer = await run(args, ctx) as Record<string, unknown>;
    if (answer["ok"] === false) throw new VerbRefusal(String(answer["refusal"]), String(answer["why"] ?? answer["refusal"]));
    return answer;
  },
};
