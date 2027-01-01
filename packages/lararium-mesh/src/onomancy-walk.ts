/**
 * onomancy-walk: our fork of Onomancy's walk (Ink & Switch), for every vessel alike.
 *
 * The walk decides how names lead from book to book: which step stops it, what a stop says, and where it stood. The host answers one
 * question in the same tick, "what does the book at the end of this route say at this step?", so no document and no key crosses over.
 *
 * ONE ENGINE PER THREAD, STARTED BY THE FIRST NAME ASKED. Loading this module starts nothing, so a wiki that walks no name pays for none.
 * The bytes ride in the module as text (`third-party/onomancy-place`): a page that stands offline walks names like any other.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/place-book
 */
import { base64ToBytes } from "./keeper-wire.js";
import { startWalk, WALK_BYTES } from "./onomancy-walk.generated.js";

/** What one book says at one step: null where it does not rest here, else a mark (`unread`, or blank) and the ids it names. */
export type BookSays = readonly ["" | "unread", ...string[]] | null;

let engine: ReturnType<typeof startWalk> | undefined;
/** Walk `steps` steps from `start`: `[route]` where it lands, `[route, why, step, ids]` where it stops. What `ask` throws reaches the caller. */
export function walkBooks(start: string, steps: number, ask: (route: readonly string[], step: number) => BookSays): readonly unknown[] {
  engine ??= startWalk(base64ToBytes(WALK_BYTES));
  let fell: { readonly why: unknown } | undefined;
  const got = engine(start, steps, (route, step) => { try { return ask(route, step); } catch (why) { fell = { why }; return null; } });
  if (fell) throw fell.why;
  return got;
}
