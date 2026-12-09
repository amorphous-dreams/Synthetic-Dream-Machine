/**
 * browser-veil-archive-route — the ONE gate a browser vessel holds over whose Archive it rests.
 *
 * A browser island's rest stands per worn atom (`<prefix>:sealed-store:<atom>`), so only the worn face's Archive rests there,
 * named by its own PersonaGroup. The island's veil rest writer and the archive floor's routing word both read this one
 * predicate: the floor asks it BEFORE any export (a sibling's export would mint that stand's card, which no rest here keeps),
 * and the writer refuses any face it answers false for. Two copies of the rule could drift; one cannot.
 */

/** Whether this browser vessel rests `face`'s Archive: the worn face's alone. */
export function browserRoutesVeilArchive(wornGroup: string | null | undefined): (face: string) => boolean {
  return (face) => typeof wornGroup === "string" && wornGroup !== "" && face === wornGroup;
}
