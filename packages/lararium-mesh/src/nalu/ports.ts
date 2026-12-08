/**
 * The Nalu core's shores. Every capability enters injected: the core holds no ambient clock, timer, yield or logger, so one
 * build stands inside a TW5 VM and across the host (role = capability, never platform).
 */

/** Which of the two dual families a seat belongs to. A tag only: no base class, no shared behavior. */
export type NaluFamily = "accumulate" | "coalesce";

/** A timer that paces a hand at the edge. It never decides what a seat owes. */
export interface Pace {
  set(fn: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/** Hand the host its next slice. */
export type YieldPort = () => Promise<void>;

/** Where a seat names a fault. */
export type ReportPort = (error: unknown, at: unknown) => void;
