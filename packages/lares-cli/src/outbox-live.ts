/**
 * outbox-live — the outbox's live ports: the sender a pour rides (the house door the CLI rides) and the kairos the CLI
 * calls before its own call (`pourBeforeCall`). The pure outbox (`outbox.ts`) holds no transport.
 *
 * A CALL ENTRY rides the door with its own request id (minted at queue time): a face entry on a session of its face, every other
 * through `houseAsk`, the vessel's socket inside or the relay on the host. A LINE ENTRY replays the CLI line whole in a child
 * `lares` (its stdin fed back, `LARES_OUTBOX_POURING=1` so the child never pours in turn); the child's exit and envelope read the answer.
 */
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { readQualifiedLar } from "@lararium/mesh/realm-prefix";
import { wikiTitle } from "@lararium/mesh/wiki-title";
import { readFault, readRefusal } from "./house-reading.js";
import { OutcomeUnknown } from "./local-connector.js";
import { LEFT_AT_HOME } from "./commands/spirit/door.js";
import { callPourAnswer, outboxDir, ordinalOf, owesPour, POURING_ENV, wornPetname, type OutboxEntry, type PourAnswer, type PourReport } from "./outbox.js";
import { pour } from "./outbox-pour.js";
import { MSG_HEADS } from "./summoned-stream.js";

/** The lares entry a line replays through. */
export const LARES_BIN = fileURLToPath(new URL("./bin/lares.js", import.meta.url));

/**
 * What a replayed line's exit and envelope say. Exit 0 lands. A refusal burns nothing here either way; it holds only where the
 * envelope names one the house judged. A child that printed no envelope told nobody anything, so its entry keeps.
 */
export function replayAnswer(exit: number | null, stdout: string, said: string): PourAnswer {
  if (exit === 0) return { state: "landed" };
  type Failure = { code?: string; message?: string; dark?: boolean };
  let error: Failure | undefined;
  for (const line of stdout.split("\n").reverse()) {
    try { const read = JSON.parse(line) as { ok?: unknown; error?: Failure }; if (read.ok === false && read.error) { error = read.error; break; } }
    catch { /* a line of prose */ }
  }
  if (error === undefined) return { state: "owed", message: said.trim().split("\n").slice(-3).join(" · ") || `exit ${exit}` };
  const { code = "", message = `exit ${exit}`, dark } = error;
  // The house holds every word for a locked face: a second send would leave a second copy there.
  if (code === LEFT_AT_HOME) return { state: "landed" };
  if (code === "owed" || code.startsWith("outcome-")) return { state: "owed", message };
  if (code === "queued" || code === "daemon-unreachable" || code === "house-down" || dark === true) return { state: "silent", message };
  return { state: readRefusal(message) === "refused" ? "refused" : "waiting", message };
}

/** Replay one CLI line in a child `lares`, asking for its envelope; `home` names the face it goes to, where the house wears
 *  another than its writer's. */
export function replayLine(entry: Extract<OutboxEntry["intent"], { kind: "line" }>, env: NodeJS.ProcessEnv = process.env, home?: string): Promise<PourAnswer> {
  return new Promise((resolve) => {
    // The line replays under the summons it ran under, never the pouring hand's own.
    const { LARES_SUMMONED: _pourer, ...rest } = env;
    const summons = entry.summoned !== undefined ? { LARES_SUMMONED: entry.summoned } : {};
    const child = spawn(process.execPath, [LARES_BIN, ...entry.argv, ...(home !== undefined ? [`home=${home}`] : []), "json=true"], { env: { ...rest, ...summons, [POURING_ENV]: "1" }, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "", said = "";
    child.stdout.on("data", (b: Buffer) => { stdout += b.toString("utf8"); said += b.toString("utf8"); });
    child.stderr.on("data", (b: Buffer) => { said += b.toString("utf8"); });
    child.on("error", (err) => resolve({ state: "silent", message: `the replay could not start: ${err.message}` }));
    child.on("close", (exit) => resolve(replayAnswer(exit, stdout, said)));
    child.stdin.end(entry.stdin ?? "");
  });
}

/** The writes whose title alone names the wiki. */
const ADDRESSED_WRITES: ReadonlySet<string> = new Set(["put", "lar:///engine.record.puts", "delete", "lar:///engine.record.removes", "rename", "lar:///engine.record.renames"]);

/** The write that lands in its caller's own wiki alone, so a queued `recipe=default` names where it already lands. */
const HOME_WRITES = MSG_HEADS;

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
export async function liveSend(entry: OutboxEntry): Promise<PourAnswer> {
  const intent = pouredIntent(entry.intent);
  // ANOTHER HAT NEVER TAKES THE WORD: where the house wears a different face now, the entry goes as its writer's, and waits
  // while that face stands shut.
  const writer = (intent.kind === "line" || intent.face === undefined) && intent.who !== undefined && intent.who !== wornPetname() ? intent.who : undefined;
  if (intent.kind === "line" && (writer === undefined || intent.argv.some((word) => word.startsWith("home=")))) return replayLine(intent);
  const seat = writer === undefined ? undefined : ordinalOf(writer);
  if (seat === null) return { state: "waiting", message: `no face here goes by ${writer}, which wrote these words` };
  if (intent.kind === "line") return replayLine(intent, process.env, writer);
  const { readVerbOutcome } = await import("./verb-result.js");
  try {
    let result;
    const face = intent.face ?? seat;
    // The door opens first either way: on a host it seats the relay a face's session rides.
    const { houseAsk } = await import("./house-door.js");
    const ask = await houseAsk();
    if (ask === null) return { state: "silent", message: "door-silent: no house door answers this process" };
    if (face !== undefined) {
      const { runVerbAsFace } = await import("./verb-call.js");
      result = await runVerbAsFace(intent.verb, intent.args, face, { requestId: entry.requestId });
    } else {
      result = await ask(intent.verb, intent.args, { requestId: entry.requestId });
    }
    const outcome = readVerbOutcome(result);
    // OWED: the write ran and its save waits unsealed (sealed-store#/owed). A stop before the seal loses it, so the entry keeps.
    if (!outcome.ok && outcome.code === "owed") return { state: "owed", message: outcome.error ?? "owed" };
    if (!outcome.ok && writer !== undefined && outcome.named === "face-not-open") return { state: "waiting", message: outcome.error! };
    const verb = typeof intent.args["verb"] === "string" ? intent.args["verb"] : intent.verb;
    return callPourAnswer({ ok: outcome.ok, output: outcome.output, named: outcome.named ?? null, ...(typeof outcome.error === "string" ? { error: outcome.error } : {}) }, verb);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const read = readFault(err);
    // A door still silent stops the line, and an unknown outcome re-sends its own request id at the next pour.
    if (read === "asleep" || err instanceof OutcomeUnknown) return { state: "silent", message };
    return { state: read === "refused" ? "refused" : "owed", message: `door-fault: ${message}` };
  }
}

/**
 * THE KAIROS: a hand reaching the door pours what rests first, oldest first, so the house reads the writes in the order they
 * were made. A hand names the `wiki` it writes to and waits on no other. Nothing rests (or this process replays a line): nothing moves, no door is dialed.
 */
export async function pourBeforeCall(send: (entry: OutboxEntry) => Promise<PourAnswer> = liveSend, env: NodeJS.ProcessEnv = process.env, wiki?: string): Promise<PourReport | null> {
  if (env[POURING_ENV] === "1") return null;
  const dir = outboxDir(env);
  if (dir === null || !owesPour(dir)) return null;
  return pour(send, { dir, env, ...(wiki === undefined ? {} : { wiki }) });
}
