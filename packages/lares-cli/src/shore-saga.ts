/** Approval persists before the first family; interruptions resume forward, never roll back. */
export interface SettlementEntry extends Record<string, unknown> {
  status: "approved" | "applying" | "applied" | "refused";
  reason?: string;
}
/** `words` holds the person's confirmation exactly as given; `testimony` stays the run-level reading the guarded door takes. */
export interface SettlementJournal { testimony: "unobserved" | "observed"; words: string; entries: SettlementEntry[] }
/** The words one confirmation carries: a typed answer verbatim, else the flag words, each beside a named settle option. */
export function confirmationWords(options: Record<string, unknown>, yes: boolean, typed: string | undefined): string {
  const settle = options["settle"] !== undefined ? `settle=${String(options["settle"])}` : "";
  const said = typed ?? (yes ? "yes=true" : "");
  return settle === "" ? said : said === "" ? settle : `${settle} ${said}`;
}
export interface SettlementPorts {
  save(journal: SettlementJournal): Promise<void>;
  apply(entry: SettlementEntry): Promise<{ status: "applied" | "refused"; reason?: string }>;
  /** Reads the store, never an answer: did the removal land? Asked for entries left `applying` by an interrupted run. */
  reconcile?(entry: SettlementEntry): Promise<"removed" | "pending">;
}
export function approvable(entry: Record<string, unknown>, unobserved: boolean): boolean {
  const reason = (entry["settlement"] as { reason?: string } | undefined)?.reason;
  // One shape with the guarded door (settleRemoval): only the keeper's unobserved testimony over a deletion-unobserved entry.
  return (!Array.isArray(entry["beneath"]) || entry["beneath"].length === 0) && unobserved && reason === "deletion-unobserved";
}
export async function runSettlement(
  entries: readonly Record<string, unknown>[], prior: SettlementJournal | null, unobserved: boolean, ports: SettlementPorts, words = "",
): Promise<SettlementJournal> {
  const journal: SettlementJournal = prior ? structuredClone(prior)
    : { testimony: unobserved ? "unobserved" : "observed", words, entries: entries.filter(r => approvable(r, unobserved)).map(r => ({ ...r, status: "approved" })) };
  await ports.save(journal);
  for (const entry of journal.entries) {
    if (entry.status === "applied") continue;
    if (entry.status === "applying" && ports.reconcile && await ports.reconcile(entry) === "removed") {
      entry.status = "applied"; delete entry.reason;
      await ports.save(journal);
      continue;
    }
    // The intent lands first: a removal whose answer dies leaves `applying`, and resume reads the store.
    entry.status = "applying";
    await ports.save(journal);
    const answer = await ports.apply(entry);
    entry.status = answer.status;
    if (answer.reason) entry.reason = answer.reason; else delete entry.reason;
    await ports.save(journal);
  }
  return journal;
}
