/**
 * `lares watch filter=<filter> [until=<filter>] [id=<id>] [as-of=<digest>]` and `lares watch id=<id> mu=unask` — THE
 * LONG LINE (lar:///engine.filter.watches, comms-ux-enacts landing 16).
 *
 * The VM holds the watch: a tiddler (`$:/state/lares/watch/<id>`) the wiki's own change event moves. This line loops HELD CALLS,
 * each `call` naming `watch` with the last answer's `id` and `as-of`, so no change between two calls goes unseen (the watch
 * tiddler keeps moving while no call holds it, and a stale cursor answers at once). It prints one has line per change, and ends
 * when `until` answers (`band/ended`), when the watch leaves (`band/removed`), or when the caller stops it: an interrupt closes
 * the socket, and the vessel withdraws the held ask, which drops the watch and its record.
 *
 * ONE SESSION: a line opens one session of the face worn as it starts and holds every call on
 * it; the watch records that face as the one that bound it. Nothing here polls a filter on a timer: each call holds in the VM until its watch moves,
 * its `until` answers, the watch leaves, or the caller withdraws.
 *
 * A HELD WATCH OUTLIVES A RESTART OF THE HOUSE: where the socket goes before the answer (or the house says it is closing), the
 * line says so once on stderr, waits for the house to answer (`waitForHouse`, the house's one wait), and takes the ask up again
 * under the same `id` and the last `as-of` it read, so a word that landed meanwhile answers at once. The house's own word on
 * the ask (a bad filter, no grant) still ends the line, and no deadline decides anything.
 *
 * A LINE KEEPS THE FACE IT OPENED AS. A person may change faces while it listens: the line then waits until its own face stands
 * lit again, and never listens as the face worn since.
 *
 * Meme: lar:///engine.filter.watches
 */

import { waitForHouse } from "@lararium/mesh/house-wait";
import { DOOR_LOOK_PACE_MS, restOnDoor } from "../door-wait.js";
import { houseAsk, seatHouseAsk } from "../house-door.js";
import { readFault, readRefusal } from "../house-reading.js";
import { OutcomeUnknown } from "../local-connector.js";
import { openLocalSession, SessionRefused, type LocalSession } from "../session-connector.js";
import { readVerbOutcome, type SubmitResult } from "../verb-result.js";
import { emit, exitFor } from "../render.js";
import type { DoorPlan } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";
import { handleWho } from "@lararium/mesh/face-who";

/** One held call's ask: the `call` verb's args; the call holds until the watch answers or the socket goes. */
export type WatchAsk = (args: Record<string, unknown>) => Promise<SubmitResult>;

/** Quote a single-line value without letting a field break the procedure. */
function quote(value: unknown): string {
  const line = String(value ?? "").split(/[\r\n]/, 1)[0]!.replace(/`/g, "&#96;");
  return `\`${line}\``;
}

function renderWatch(out: Record<string, unknown>, band: WatchBand): void {
  const rendered = Array.isArray(out["rendered"]) ? out["rendered"] : [];
  if (band === "changed" && rendered.length > 0) {
    for (const text of rendered) if (typeof text === "string") console.log(text);
    return;
  }
  const entries = Array.isArray(out["entries"]) ? out["entries"] : [];
  if (band === "changed" && entries.length > 0) {
    for (const entry of entries) {
      if (typeof entry !== "object" || entry === null) continue;
      const item = entry as { title?: unknown; address?: unknown; fields?: Record<string, unknown> };
      const fields = item.fields ?? {};
      const parts = [`title=${quote(item.address ?? item.title)}`];
      for (const [name, value] of Object.entries(fields)) parts.push(`${name === "stream" ? "from" : name}=${quote(value)}`);
      console.log(`<<~ heard ${parts.join(" ")}>>`);
    }
    return;
  }
  console.log(`<<~ watch band=${quote(band)}${typeof out["total"] === "number" ? ` total=${quote(out["total"])}` : ""}>>`);
}

/** A re-opening door also waits while the line's own face has not lit again; a first opening ends on any of these. */
const FACE_UNLIT: ReadonlySet<string> = new Set([
  "no-session-door", "door-failed", "mint-failed", "session-fault", "face-locked", "face-not-open", "face-not-worn", "face-dark", "lit-faces-empty", "face-hand-refused",
]);

/** True where the ask lost its house: the socket went before the answer, or the house sleeps. */
export function houseWent(error: unknown): boolean {
  return error instanceof OutcomeUnknown || readFault(error) === "asleep";
}

/** True where a re-opening met a house that does not answer yet. */
function stillRaising(error: unknown): boolean {
  if (readFault(error) === "asleep" || (error instanceof SessionRefused && FACE_UNLIT.has(error.refusal))) return true;
  return ["ECONNRESET", "EPIPE", "EAGAIN"].includes(String((error as NodeJS.ErrnoException | undefined)?.code));
}

/** The door a line asks at: `retake` waits for the house to answer and opens again (a door without it lets the loss stand). */
export interface WatchDoor {
  readonly ask: WatchAsk;
  readonly retake?: () => Promise<void>;
  /** The face the line opened as (`h<N>`), where the house named it. */
  readonly face?: string | null;
}

/** Knock afresh: a rested house wakes in a new container, and the door this process held names the old one. False: none answers yet. */
const knockAfresh = async (): Promise<boolean> => { seatHouseAsk(null); return (await houseAsk()) !== null; };

/**
 * The asker a line rides: ONE session of the worn face (the default reach; `recipe` reaches another wiki). A watch names
 * the face its session door verified as the one that bound it, so a line never rides a one-shot call (the vessel refuses one `watch-faceless`).
 */
export async function watchAsker(
  openAs: (faceRef: string) => Promise<LocalSession> = (faceRef) => openLocalSession({ faceRef, hand: "cli" }),
  rest: () => Promise<void> = () => restOnDoor(DOOR_LOOK_PACE_MS),
  knock: () => Promise<boolean> = knockAfresh,
): Promise<Required<WatchDoor> & { readonly close: () => Promise<void> }> {
  let session = await openAs("worn");
  const face = session.face;
  const close = (): Promise<void> => session.close().catch(() => { /* the socket already went */ });
  return {
    face,
    ask: async (callArgs) => {
      const { kind: _kind, ...rest } = await session.call("call", callArgs);
      return rest as unknown as SubmitResult;
    },
    retake: async () => {
      await close();
      // `met`: the door just answered and lost us, so the wait rests once before it looks again.
      const next = await waitForHouse<LocalSession>({
        met: true,
        rest,
        probe: async () => {
          if (!await knock()) return { ready: false };
          try { return { ready: true, value: await openAs(face ?? "worn") }; }
          catch (error) { if (stillRaising(error)) return { ready: false }; throw error; }
        },
      });
      session = next!;   // no signal rides this wait: it ends on an answer, a refusal or the process's own interrupt
    },
    close,
  };
}

/** The bands a watch answers. */
type WatchBand = "changed" | "ended" | "removed" | "absent";

/**
 * THE LOOP: one held call after another on the asker, each carrying the last `id` and `as-of`, printing one has line per change.
 * An unask answers once and ends. A refusal prints the vessel's words and its exit.
 */
export async function watchLine(args: ParsedArgs, plan: DoorPlan, asker: WatchDoor): Promise<number> {
  const params = { ...((plan.args["params"] as Record<string, unknown> | undefined) ?? {}) };
  const unask = typeof params["mu"] === "string" && /^(0+|unask)$/.test(params["mu"].trim());
  let announced = false;
  /** The refusal last said, so a house that repeats one says it once until it answers. */
  let said: string | null = null;
  const takeUp = async (retake: () => Promise<void>, why: string | null): Promise<void> => {
    if (why === null || why !== said) {
      const watch = typeof params["id"] === "string" ? `watch ${params["id"]}` : "the watch";
      // No answer read and no `until`: the new ask has nothing to weigh the standing state against, so the line says what it may miss.
      const blind = params["as-of"] === undefined && params["until"] === undefined ? "; no digest read yet, so a word landed meanwhile may go unheard" : "";
      console.error(`lares watch: the house closed under ${watch}${why === null ? "" : ` (${why})`}; taking the ask up again once the house answers${asker.face ? ` as ${handleWho(asker.face)}` : ""}${blind}`);
    }
    said = why;
    await retake();
  };
  for (;;) {
    let result: SubmitResult;
    try { result = await asker.ask({ ...plan.args, params }); }
    catch (error) {
      // An unask changes the house, so its lost answer stands as the outcome-unknown it is.
      if (!asker.retake || unask || !houseWent(error)) throw error;
      await takeUp(asker.retake, error instanceof SessionRefused ? error.refusal : null);
      continue;
    }
    const outcome = readVerbOutcome(result);
    const reason = result.refusal?.reason;
    if (!outcome.ok && asker.retake && !unask && reason !== undefined && readRefusal("", reason) === "asleep") {
      await takeUp(asker.retake, reason);
      continue;
    }
    said = null;
    if (!outcome.ok) {
      const message = outcome.error ?? "the watch refused";
      emit(args, { ok: false, requestId: result.requestId, error: { code: "verb-error", message }, human: () => console.error(`lares watch: ${message}`) });
      return exitFor("verb-error");
    }
    const out = outcome.output;
    const band = String(out["band"] ?? "") as WatchBand;
    const id = typeof out["id"] === "string" ? out["id"] : null;
    const asOf = typeof out["asOf"] === "string" ? out["asOf"] : null;
    if (!announced && id !== null && !unask) {
      announced = true;
      console.error(`watch ${id} stands on ${String(out["filter"] ?? params["filter"] ?? "")}; drop it with \`lares watch id=${id} mu=unask\``);
    }
    if (band === "changed" || band === "ended" || band === "removed" || band === "absent" || unask) {
      const outputArgs = params["form"] === "text" ? { ...args, flags: { ...args.flags, json: false } } : args;
      emit(outputArgs, { ok: true, requestId: result.requestId, data: out, human: () => renderWatch(out, band) });
    }
    if (unask || band === "ended" || band === "removed" || band === "absent") return 0;
    if (id !== null) params["id"] = id;
    if (asOf !== null) params["as-of"] = asOf;
  }
}

/** `lares watch …`: the plan's call held in a loop until the watch ends or the caller stops it. */
export async function cmdWatchLine(args: ParsedArgs, plan: DoorPlan): Promise<number> {
  const asker = await watchAsker();
  try { return await watchLine(args, plan, asker); }
  finally { await asker.close(); }
}
