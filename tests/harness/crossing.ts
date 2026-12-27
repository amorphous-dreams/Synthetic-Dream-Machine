/** crossing — wait for a joined vessel's home to stand linked to the hearth it dials, by the dial's own word (`nexus-client-dial`). */
import type { LarInstance } from "./instance.js";

export const CROSSING_OPEN = "[nexus-join] crossing open";
export const CROSSING_REFUSED = "[nexus-join] crossing refused";

/** The dial speaks once the unlocked composition stands, so a log read at the first rendezvous misses it. */
export async function crossingOpens(vessel: LarInstance, boundMs = 90_000): Promise<void> {
  const deadline = performance.now() + boundMs;
  while (performance.now() < deadline) {
    const log = vessel.bootLog();
    if (log.includes(CROSSING_OPEN)) return;
    if (log.includes(CROSSING_REFUSED)) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`no crossing opened:\n${vessel.bootLog().slice(-2000)}`);
}
