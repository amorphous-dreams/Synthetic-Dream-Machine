/** The reachability gate folds retain verdicts inside the wiki island. */
export type Gate = { readonly ok: true } | { readonly ok: false; readonly code: string; readonly detail: string; readonly cure: string };

/**
 * THE REACHABILITY GATE over the wiki's own verdict (`[<titles>lares.retain[]]`, the pin inventory and every eligibility term the
 * profile names): a RETAIN entry refuses the burn and its reasons name what still reaches the title (a pin's root, a reader, a
 * hold, a citation); a title the verdict answered nothing for retains too. Only a REVIEW entry per title lets the burn proceed.
 */
export function burnGate(titles: readonly string[], entries: readonly string[]): Gate {
  const verdict = new Map<string, string>();
  for (const entry of entries) {
    const m = /^(RETAIN|REVIEW) (.+?) · (.*)$/.exec(entry);
    if (m) verdict.set(m[2]!, `${m[1]} ${m[3]}`);
  }
  const kept = titles.flatMap((title) => {
    const v = verdict.get(title);
    if (v === undefined) return [`${title} · no verdict`];
    return v.startsWith("RETAIN ") ? [`${title} · ${v.slice(7)}`] : [];
  });
  if (kept.length === 0) return { ok: true };
  return { ok: false, code: "burn-retained", detail: `${kept.length} title(s) stay reached: ${kept.join(" | ")}`,
    cure: `lares get filter='${titles.slice(0, 1).map((t) => `[[${t}]]`).join(" ")} +[lares.retain[]]' (each reason names its cure; a pin reads through [lares.pins[reasons]])` };
}

