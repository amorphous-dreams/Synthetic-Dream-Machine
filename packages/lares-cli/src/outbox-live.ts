/**
 * outbox-live — the outbox's live ports: the sender a pour rides (the house door the CLI rides) and the kairos the CLI
 * calls before its own call (`pourBeforeCall`). The pure outbox (`outbox.ts`) holds no transport.
 *
 * A CALL ENTRY rides the door with its own request id (minted at queue time): a face entry on a session of its face, every other
 * through `houseAsk`, the vessel's socket inside or the relay on the host. A LINE ENTRY replays the CLI line whole in a child
 * `lares` (its stdin fed back, `LARES_OUTBOX_POURING=1` so the child never pours in turn); the child's exit reads the answer.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { OutcomeUnknown, UdsUnreachable } from "./local-connector.js";
import { DaemonUnreachable } from "./verb-call.js";
import { callPourAnswer, notYet, outboxDir, owesPour, pour, POURING_ENV, wornFace, type OutboxEntry, type PourAnswer, type PourReport } from "./outbox.js";

/** The faults that read as a door still silent: the pour stops and keeps the entry (an unknown outcome re-sends its own
 *  request id at the next kairos, so a write that did land answers as a retry, never twice). */
function silentFault(err: unknown): boolean {
  if (err instanceof DaemonUnreachable || err instanceof OutcomeUnknown || err instanceof UdsUnreachable) return true;
  const name = err instanceof Error ? err.name : "";
  return name === "VesselKeyAbsent" || name === "HouseRootUnnamed";
}

/** Words a replayed line prints where its own door went silent again (it queued, or found no daemon). */
const SILENT_WORDS = /daemon-unreachable|no lares daemon|door-silent|no-vessel|queued in the outbox|outcome-unknown/;

/** Words a replayed line prints where its write stands in memory and waits unsealed. */
const OWED_WORDS = /\bowed: the write landed/;

/** The lares entry a line replays through. */
export const LARES_BIN = fileURLToPath(new URL("./bin/lares.js", import.meta.url));

/** Replay one CLI line in a child `lares`; its exit and its words read the answer. */
export function replayLine(entry: Extract<OutboxEntry["intent"], { kind: "line" }>, env: NodeJS.ProcessEnv = process.env, signal?: AbortSignal): Promise<PourAnswer> {
  if (signal?.aborted) return Promise.resolve({ state: "silent", message: "hand ended" });
  return new Promise((resolve) => {
    // The line replays under the summons it ran under, never the pouring hand's own.
    const { LARES_SUMMONED: _pourer, ...rest } = env;
    const summons = entry.summoned !== undefined ? { LARES_SUMMONED: entry.summoned } : {};
    const child = spawn(process.execPath, [LARES_BIN, ...entry.argv], { env: { ...rest, ...summons, [POURING_ENV]: "1" }, stdio: ["pipe", "pipe", "pipe"], detached: process.platform !== "win32" });
    const abort = (): void => {
      try { if (process.platform !== "win32" && child.pid !== undefined) process.kill(-child.pid, "SIGKILL"); else child.kill("SIGKILL"); } catch { /* it already ended */ }
      child.stdin.destroy(); child.stdout.destroy(); child.stderr.destroy(); child.unref();
    };
    signal?.addEventListener("abort", abort, { once: true });
    if (signal?.aborted) abort();
    let said = "";
    child.stdout.on("data", (b: Buffer) => { said += b.toString("utf8"); });
    child.stderr.on("data", (b: Buffer) => { said += b.toString("utf8"); });
    child.on("error", (err) => resolve({ state: "silent", message: `the replay could not start: ${err.message}` }));
    child.on("close", (code) => {
      signal?.removeEventListener("abort", abort);
      const tail = said.trim().split("\n").slice(-3).join(" · ") || `exit ${code}`;
      if (code === 0) return resolve({ state: "landed" });
      if (OWED_WORDS.test(said)) return resolve({ state: "owed", message: tail });
      if (notYet(said)) return resolve({ state: "waiting", message: tail });
      resolve(SILENT_WORDS.test(said) ? { state: "silent", message: tail } : { state: "refused", message: tail });
    });
    child.stdin.end(entry.stdin ?? "");
  });
}

/** The writes whose title alone names the wiki. */
const ADDRESSED_WRITES: ReadonlySet<string> = new Set(["put", "lar:///engine.record.puts", "delete", "lar:///engine.record.removes", "rename", "lar:///engine.record.renames"]);

/** The write that lands in its caller's own wiki alone, so a queued `recipe=default` names where it already lands. */
const HOME_WRITES: ReadonlySet<string> = new Set(["msg", "lar:///engine.msg.lands"]);

/**
 * A WRITE QUEUED IN THE OLDER WORDS STILL LANDS: `put`, `delete` and `rename` take no `recipe`, so an entry that rested with one pours with the wiki in its
 * title and every other param whole, and a msg pours without its `recipe=default`; one that named another wiki pours as queued, and
 * the door's refusal says where a msg lands. A title that already names a place, or a visit, pours as queued, and the door answers it by name.
 */
export function pouredIntent(intent: OutboxEntry["intent"]): OutboxEntry["intent"] {
  if (intent.kind === "call" && intent.verb === "call" && HOME_WRITES.has(String(intent.args["verb"]))) {
    const { recipe, ...rest } = (intent.args["params"] ?? {}) as Record<string, unknown>;
    return recipe === "default" ? { ...intent, args: { ...intent.args, params: rest } } : intent;
  }
  if (intent.kind !== "call" || intent.verb !== "call" || !ADDRESSED_WRITES.has(String(intent.args["verb"]))) return intent;
  const params = intent.args["params"] as Record<string, unknown> | undefined;
  if (typeof params?.["recipe"] !== "string" || typeof params["title"] !== "string" || params["target"] !== undefined) return intent;
  const { recipe, title, ...rest } = params as { recipe: string; title: string };
  const read = readQualifiedLar(title);
  if (read.ok && (read.lar.owner !== null || read.lar.slug !== null || read.lar.who !== null)) return intent;
  return { ...intent, args: { ...intent.args, params: { title: wikiTitle(recipe.trim(), title), ...rest } } };
}

/** The live sender: one entry through the house door (or a replayed line). */
export async function liveSend(entry: OutboxEntry, signal?: AbortSignal): Promise<PourAnswer> {
  if (signal?.aborted) return { state: "silent", message: "hand ended" };
  const intent = pouredIntent(entry.intent);
  if (intent.kind === "line") return replayLine(intent, process.env, signal);
  const { readVerbOutcome } = await import("./verb-result.js");
  try {
    let result;
    // ANOTHER HAT NEVER TAKES THE WORD: where the house wears a different face now, the entry goes as its writer's, and waits
    // while that face stands shut.
    const now = wornFace();
    const writer = intent.face === undefined && intent.worn !== undefined && intent.worn !== now ? intent.worn : undefined;
    const face = intent.face ?? writer;
    // The door opens first either way: on a host it seats the relay a face's session rides.
    const { houseAsk } = await import("./house-door.js");
    const ask = await houseAsk();
    if (signal?.aborted) return { state: "silent", message: "hand ended" };
    if (ask === null) return { state: "silent", message: "door-silent: no house door answers this process" };
    if (face !== undefined) {
      const { runVerbAsFace } = await import("./verb-call.js");
      result = await runVerbAsFace(intent.verb, intent.args, face, { requestId: entry.requestId, ...(signal ? { signal } : {}) });
    } else {
      result = await ask(intent.verb, intent.args, { requestId: entry.requestId, ...(signal ? { signal } : {}) });
    }
    const outcome = readVerbOutcome(result);
    // OWED: the write ran and its save waits unsealed (sealed-store#/owed). A stop before the seal loses it, so the entry keeps.
    if (!outcome.ok && outcome.code === "owed") return { state: "owed", message: outcome.error ?? "owed" };
    if (!outcome.ok && writer !== undefined && /^face-not-open:/.test(outcome.error ?? "")) return { state: "waiting", message: outcome.error! };
    const verb = typeof intent.args["verb"] === "string" ? intent.args["verb"] : intent.verb;
    return callPourAnswer({ ok: outcome.ok, output: outcome.output, ...(typeof outcome.error === "string" ? { error: outcome.error } : {}) }, verb);
  } catch (err) {
    if (silentFault(err)) return { state: "silent", message: err instanceof Error ? err.message : String(err) };
    return { state: "refused", message: `door-fault: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/**
 * THE KAIROS: a hand reaching the door pours what rests first, oldest first, so the house reads the writes in the order they
 * were made. Nothing rests (or this process replays a line): nothing moves, no door is dialed.
 */
export async function pourBeforeCall(send: (entry: OutboxEntry, signal?: AbortSignal) => Promise<PourAnswer> = liveSend, env: NodeJS.ProcessEnv = process.env, onAnswer?: (entry: OutboxEntry, answer: PourAnswer) => void, hand?: { readonly entry: Pick<OutboxEntry, "intent"> & Partial<Pick<OutboxEntry, "count">>; readonly run: () => Promise<void> }): Promise<PourReport | null> {
  if (env[POURING_ENV] === "1") return null;
  const dir = outboxDir(env);
  if (hand === undefined && (dir === null || !owesPour(dir))) return null;
  return pour(send, { dir, env, ...(onAnswer ? { onAnswer } : {}), ...(hand ? { hand } : {}) });
}
