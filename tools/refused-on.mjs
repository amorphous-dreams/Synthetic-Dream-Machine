/** refused-on: a call that refused lands its why on the record of the hand that made it. */
/** An error's own words on one line. */
export const whyOf = error => String(error?.stderr || error?.message || error).replace(/\s+/g, ' ').trim().slice(0, 300);

/** A refused call lands `{refused, why}` on the record of the hand that made it; a door that refuses that write too leaves the log line. */
export async function refusedOn(write, refused, error, say) {
  const why = whyOf(error);
  say(`${refused}: ${why}`);
  try { await write({ refused, why }); } catch (lost) { say(`${refused}: the refusal did not land (${whyOf(lost)})`); }
}
