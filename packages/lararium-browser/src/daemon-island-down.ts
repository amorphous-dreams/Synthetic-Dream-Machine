/**
 * The browser's daemon island goes down through its OWN teardown (L29 mirror): the graceful shutdown posts the teardown and
 * awaits the island's answer, so the island runs its settlement round (asks-done -> receipt:close) and an owed write rests
 * or reaches the vessel unsaved by name, never dropped silent. The facade then disposes. The hard kill stays the operator's
 * act (the facade's `dispose`); a refused shutdown (a restart in flight) still disposes.
 */
export async function daemonIslandDown(vm: { shutdown(): Promise<{ acked: boolean }>; dispose(): void }): Promise<void> {
  try {
    const { acked } = await vm.shutdown();
    if (!acked) console.warn("[vessel] the daemon island's teardown answered unacked (a named teardown-fault, or the worker exited)");
  } catch (error) {
    console.warn(`[vessel] the daemon island's graceful shutdown refused: ${error instanceof Error ? error.message : String(error)}`);
  }
  vm.dispose();
}
