/** Approval persists before the first family; interruptions resume forward, never roll back. */
export interface SettlementRow extends Record<string, unknown> {
  status: "approved" | "applying" | "applied" | "refused";
  reason?: string;
}
/** `words` holds the person's confirmation exactly as given; `testimony` stays the run-level reading the guarded door takes. */
export interface SettlementJournal { testimony: "unobserved" | "observed"; words: string; rows: SettlementRow[] }
/** The words one confirmation carries: a typed answer verbatim, else the flag words, each beside a named settle option. */
export function confirmationWords(options: Record<string, unknown>, yes: boolean, typed: string | undefined): string {
  const settle = options["settle"] !== undefined ? `settle=${String(options["settle"])}` : "";
  const said = typed ?? (yes ? "yes=true" : "");
  return settle === "" ? said : said === "" ? settle : `${settle} ${said}`;
}
export interface SettlementPorts {
  save(journal: SettlementJournal): Promise<void>;
  apply(row: SettlementRow): Promise<{ status: "applied" | "refused"; reason?: string }>;
  /** Reads the store, never an answer: did the removal land? Asked for rows left `applying` by an interrupted run. */
  reconcile?(row: SettlementRow): Promise<"removed" | "pending">;
}
export function approvable(row: Record<string, unknown>, unobserved: boolean): boolean {
  const reason = (row["settlement"] as { reason?: string } | undefined)?.reason;
  // One shape with the guarded door (settleRemoval): only the keeper's unobserved testimony over a deletion-unobserved row.
  return (!Array.isArray(row["beneath"]) || row["beneath"].length === 0) && unobserved && reason === "deletion-unobserved";
}
export async function runSettlement(
  rows: readonly Record<string, unknown>[], prior: SettlementJournal | null, unobserved: boolean, ports: SettlementPorts, words = "",
): Promise<SettlementJournal> {
  const journal: SettlementJournal = prior ? structuredClone(prior)
    : { testimony: unobserved ? "unobserved" : "observed", words, rows: rows.filter(r => approvable(r, unobserved)).map(r => ({ ...r, status: "approved" })) };
  await ports.save(journal);
  for (const row of journal.rows) {
    if (row.status === "applied") continue;
    if (row.status === "applying" && ports.reconcile && await ports.reconcile(row) === "removed") {
      row.status = "applied"; delete row.reason;
      await ports.save(journal);
      continue;
    }
    // The intent lands first: a removal whose answer dies leaves `applying`, and resume reads the store.
    row.status = "applying";
    await ports.save(journal);
    const answer = await ports.apply(row);
    row.status = answer.status;
    if (answer.reason) row.reason = answer.reason; else delete row.reason;
    await ports.save(journal);
  }
  return journal;
}
