/**
 * floor-carriage — how a person hands this browser a house's floor card and the house's key, before any face joins
 * (`lar:///ha.ka.ba/lararium/mesh/pronaos`, "The arrival names the page alone").
 *
 * A house prints two lines in its banner. The card names the Nexus whose releases the house follows. The key (the place AID) says whose
 * card counts, and it travels apart from the card. Both rest here per origin, in this browser alone; the next boot reads them.
 * A card with no key beside it names no Nexus, so nothing here takes a card's own word for whose it stands as.
 */
import { readFloorCardCarriage, readHearthFloorCard } from "@lararium/mesh/hearth-floor-pins";
import { readFloorCarriage } from "../live-status.js";

const ANCHOR_KEY = "lares:floor-anchor", CARD_KEY = "lares:floor-card";
type Kept = Pick<Storage, "getItem" | "setItem">;

/** What rests here for one house, as the boot hands it to `keptFloorOf`. A browser that withholds its storage keeps nothing. */
export function keptFloorCarriage(storage: () => Kept, origin: string): { readonly card: string | null; readonly anchor: { readonly aid: string; readonly via: "transfer" } | null } {
  try {
    const at = storage(), aid = at.getItem(`${ANCHOR_KEY}:${origin}`);
    return { card: at.getItem(`${CARD_KEY}:${origin}`), anchor: aid !== null && /^[0-9a-f]{64}$/.test(aid) ? { aid, via: "transfer" } : null };
  } catch { return { card: null, anchor: null }; }
}

/** The bare carriage inside one pasted line: a terminal's own label may stand around it. */
const bare = (line: string): string => /\{.*\}/.exec(line)?.[0] ?? /(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])/.exec(line)?.[0] ?? line;

/**
 * Keep what the person pasted: the card, the key, or both, a line each. Refuses the whole paste where one line reads as neither, or a
 * card does not read, so nothing half-read rests. Answers which of the two rest here now.
 */
export function keepFloorCarriage(storage: () => Kept, origin: string, text: string): { readonly card: boolean; readonly anchor: boolean } {
  const read = text.split("\n").map((line) => line.trim()).filter((line) => line !== "").map((line) => {
    const carried = readFloorCarriage(bare(line), { file: readFloorCardCarriage, card: readHearthFloorCard });
    if (carried === null) throw new Error("This reads as neither a house's card nor its key. Paste the two lines the house prints when it starts.");
    if (carried.kind === "card" && carried.card === null) throw new Error("This card came through torn, so it does not read. Ask for it again.");
    return carried;
  });
  if (read.length === 0) throw new Error("Paste the house's card or its key first.");
  const at = storage();
  for (const carried of read) at.setItem(`${carried.kind === "card" ? CARD_KEY : ANCHOR_KEY}:${origin}`, carried.kind === "card" ? carried.text : carried.aid);
  const kept = keptFloorCarriage(() => at, origin);
  return { card: kept.card !== null, anchor: kept.anchor !== null };
}
