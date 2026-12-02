/** Render a seat's wake from the wiki's current ward and lens slots, not a host-side copy. */
export const SEAT_WARDS = "lar:///ha.ka.ba/lares/docs/pono/spirit-circle#/seat-wards";
export interface SeatWakeWiki { getTiddlerText(title: string): string | null | undefined }
export interface SeatWakeInput { pet: string; instance: number; mandate: string; work: string; bench: string; body: string }

/** Missing wards fail closed: launching an unwarded seat must never look like a successful render. */
export function renderSeatWake(wiki: SeatWakeWiki, seat: SeatWakeInput): string {
  const wards = wiki.getTiddlerText(SEAT_WARDS);
  if (!wards?.trim()) throw new Error(`seat-wake-wards-missing: ${SEAT_WARDS}`);
  const lenses = wiki.getTiddlerText(`lar:///ha.ka.ba/shrine/spirit/${seat.pet}#/lenses`);
  return [
    `<<~ set lares=\`aim\` from=\`${seat.mandate}\` to=\`${seat.work}\` ooda-ha=\`5/declare-glyphs\` drift-ward=\`the work record names the task to read\`>>`,
    `lares spirit om ${seat.pet} mandate=${seat.mandate} instance=${seat.instance}`,
    `lares get title=${seat.work} aperture=arc`,
    "lares get=lar:///ha.ka.ba/kahua/memory/state/operator-environment",
    `seat: ${seat.pet}#${seat.instance} (${seat.body}) on ${seat.bench}`,
    wards.trim(),
    ...(lenses?.trim() ? [lenses.trim()] : []),
    `lares spirit ah ${seat.pet} slot='#/entry' add='<one lesson>'`,
    `lares spirit handback ${seat.pet}#${seat.instance} file=-`,
  ].join("\n\n");
}
