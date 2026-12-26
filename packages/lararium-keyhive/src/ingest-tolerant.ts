/**
 * ingest-tolerant — the torn-tolerant cap-event hydrate control flow (CIV-1). Platform-blind and
 * pure over an injected `ingest` fn, so it unit-tests without WASM and any vessel (node daemon,
 * browser worker) reuses the one shape.
 *
 * Fast path: ONE batch ingest (the clean-store case). On throw, split the refused slice by halves down
 * to the one record, skipping the torn one — a corrupt cap-event degrades to a SKIPPED membership slice instead
 * of downing the whole boot (the "corrupt deflate stream" fault). Keyhive's own verified semantics
 * keep this safe: a torn record throws in the decode PRE-PASS before ANY event applies (the failed
 * batch leaves state untouched, so a re-drive starts clean); keyhive content-addresses events (a
 * re-ingest replays as an idempotent no-op); and `ingest_unsorted_static_events` BUFFERS out-of-order
 * deps rather than throwing (so per-record order carries no penalty). A good event that depends on a
 * skipped one waits gracefully pending, never fatal — the boot survives degraded, not dead.
 */
export async function ingestTolerant(
  events: readonly Uint8Array[],
  ingest: (batch: readonly Uint8Array[]) => Promise<unknown>,
): Promise<{ ingested: number; skipped: number; refused: readonly Uint8Array[] }> {
  if (events.length === 0) return { ingested: 0, skipped: 0, refused: [] };
  // A REFUSED SLICE SPLITS BY HALVES: the half that holds no torn record lands in one call, so one torn record among n
  // costs about 2 log2(n) calls and never one call per event.
  const refused: Uint8Array[] = [];
  const offer = async (slice: readonly Uint8Array[]): Promise<void> => {
    try { await ingest(slice); }
    catch {
      if (slice.length === 1) { refused.push(slice[0]!); return; }
      const mid = slice.length >> 1;
      await offer(slice.slice(0, mid));
      await offer(slice.slice(mid));
    }
  };
  await offer(events);
  // WHAT REFUSED ALONE GETS ONE MORE ASK, once everything else stands: an event that refused for want of something a later
  // half carried lands now.
  const torn: Uint8Array[] = [];
  for (const bytes of refused) {
    try { await ingest([bytes]); }
    catch (e) {
      torn.push(bytes);
      console.warn(`[keyhive] hydrate skipped a torn cap-event (degraded slice, boot survives): ${(e as Error)?.message ?? e}`);
    }
  }
  const skipped = torn.length;
  if (skipped > 0) console.warn(`[keyhive] hydrate tolerated ${skipped} torn cap-event(s); ${events.length - skipped} ingested`);
  return { ingested: events.length - skipped, skipped, refused: torn };
}
