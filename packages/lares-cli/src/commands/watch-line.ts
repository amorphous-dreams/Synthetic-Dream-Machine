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
 * ONE SESSION: a line opens one session of the face `face=N` names (else the face the vessel resolves) and holds every call on
 * it; the watch records that face as the one that bound it. Nothing here polls a filter on a timer: each call holds in the VM until its watch moves,
 * its `until` answers, the watch leaves, or the caller withdraws.
 *
 * Meme: lar:///engine.filter.watches
 */

import { openLocalSession } from "../session-connector.js";
import { readVerbOutcome, type SubmitResult } from "../verb-result.js";
import { actingFace, faceOption, FaceOptionMalformed } from "../face-option.js";
import { emit, exitFor } from "../render.js";
import { DoorUsage, type DoorPlan } from "./door-call.js";
import type { ParsedArgs } from "../parse-args.js";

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
      const item = entry as { title?: unknown; fields?: Record<string, unknown> };
      const fields = item.fields ?? {};
      const parts = [`title=${quote(item.title)}`];
      for (const [name, value] of Object.entries(fields)) parts.push(`${name === "stream" ? "from" : name}=${quote(value)}`);
      console.log(`<<~ heard ${parts.join(" ")}>>`);
    }
    return;
  }
  console.log(`<<~ ear band=${quote(band)}${typeof out["total"] === "number" ? ` total=${quote(out["total"])}` : ""}>>`);
}

/**
 * The asker a line rides: ONE session of the face it names, else of the face the vessel resolves (the worn face). A watch names
 * the face its session door verified as the one that bound it, so a line never rides a one-shot call (the vessel refuses one `watch-faceless`).
 */
export async function watchAsker(args: ParsedArgs): Promise<{ readonly ask: WatchAsk; readonly close: () => Promise<void> }> {
  let face: number;
  try { face = faceOption(args).face ?? await actingFace(args); }
  catch (error) { if (error instanceof FaceOptionMalformed) throw new DoorUsage(error.message); throw error; }
  const session = await openLocalSession({ faceRef: `h${face}`, hand: "cli" });
  return {
    ask: async (callArgs) => {
      const { kind: _kind, ...rest } = await session.call("call", callArgs);
      return rest as unknown as SubmitResult;
    },
    close: () => session.close().catch(() => { /* the socket already went */ }),
  };
}

/** The bands a watch answers. */
type WatchBand = "changed" | "ended" | "removed" | "absent";

/**
 * THE LOOP: one held call after another on the asker, each carrying the last `id` and `as-of`, printing one has line per change.
 * An unask answers once and ends. A refusal prints the vessel's words and its exit.
 */
export async function watchLine(args: ParsedArgs, plan: DoorPlan, asker: { readonly ask: WatchAsk }): Promise<number> {
  const params = { ...((plan.args["params"] as Record<string, unknown> | undefined) ?? {}) };
  const unask = typeof params["mu"] === "string" && /^(0+|unask)$/.test(params["mu"].trim());
  let announced = false;
  for (;;) {
    const result = await asker.ask({ ...plan.args, params });
    const outcome = readVerbOutcome(result);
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
  const asker = await watchAsker(args);
  try { return await watchLine(args, plan, asker); }
  finally { await asker.close(); }
}
