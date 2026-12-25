import type { Plugin } from "vitest/config";
/** The plugin a vitest config names: it seats the stranded guard in each Node project and one witnessing reporter in the run. */
export function stillRunning(): Plugin;
/** What a result file says of a run that may have ended from outside. */
export function readResults(text: string): { ran: boolean; ended: boolean; waits: number; unfinished: string[]; passed: number; failed: string[] };
