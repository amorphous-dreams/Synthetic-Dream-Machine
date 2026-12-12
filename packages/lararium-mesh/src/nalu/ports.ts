/**
 * The Nalu core's shores. Every capability enters injected: the core holds no ambient yield or logger and arms no timer, so
 * one build stands inside a TW5 VM and across the host (role = capability, never platform).
 */

/** Which of the two dual families a seat belongs to. A tag only: no base class, no shared behavior. */
export type NaluFamily = "accumulate" | "coalesce" | "landing";

/** Hand the host its next slice. */
export type YieldPort = () => Promise<void>;

/** Where a seat names a fault. */
export type ReportPort = (error: unknown, at: unknown) => void;
