/**
 * mcp-aho — the aho (the cord): the seat a Node host holds across its vessel's sleep, `lares mcp aho`.
 *
 * THE VERB STANDS ALONE IN A HARNESS CONFIG. `lares mcp aho` resolves its own child at each spawn (`mcp-aho-child.ts`): the
 * house's surface, container or native. `lares mcp aho -- <child argv…>` names one instead, for a test or another surface.
 *
 * The core (`@lararium/mesh/iris`) holds the seat as a pure frame machine. This binding hands it the two ports a Node
 * host owns: the client on this process's stdin and stdout, and the surface as a `child_process` it spawns from the argv after
 * `--`. Each stream carries JSON-RPC as MCP's stdio transport frames it: one message per line.
 *
 * THE BINDING OWNS THE PACING. The core reads no clock; it emits `spawn` while no child stands. The first spawn, and the
 * first after a child stood, runs at once. Each spawn after a failed one waits on this binding's timer: `firstMs`, doubling
 * up to `capMs`; a child the core reports `standing` starts the pacing over. A surface down for hours costs one spawn per
 * `capMs`.
 *
 * IT LOGS NO PAYLOAD AND HOLDS NO KEY. Every line it writes to stderr reads `aho: <event> generation=N pending=N`:
 * the core's own event names, plus `frame-unparsed` for a line that parses as no JSON. No frame's bytes reach the log. This
 * module keeps dark writes in the body's outbox. The child's stderr passes through untouched.
 *
 * A CHILD'S DEATH RIDES ITS OWN EXIT. A child the seat stops, or one whose stdout ended, gets the polite signal and the
 * seat waits for its `close`: no clock sends a hard kill (unknown means wait), and the client, a person or a spirit, may
 * close the seat.
 *
 * The seat ends when the client closes its stream (or this process reads a stop signal), and never on a child's death.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";
import { recheckAfter } from "./recheck-cadence.js";
import { HEARTH_SLEEPS, iris, type IrisEvent, type IrisFrame, type IrisShelf } from "@lararium/mesh/iris";
import { darkRead, keepShelf, takeShelf } from "./mcp-dark.js";
import { enqueue, outboxDir, type OutboxEntry, type PourAnswer } from "./outbox.js";
import { landsNothing, pour } from "./outbox-pour.js";
import { isMuFault, readMu } from "@lararium/tw5/dials";
import { streamRefOf } from "@lararium/mesh/spirit-summons";
import { MSG_HEADS, writerWord } from "./summoned-stream.js";

/** The live sender loads at the first entry that rests: its door's imports never stand between a client and the greeting. */
const liveSend = async (entry: OutboxEntry): Promise<PourAnswer> => (await import("./outbox-live.js")).liveSend(entry);

/** The respawn cadence after a child fell: it SPACES the respawns (so a crash loop never spins) and decides nothing. */
export interface AhoPacing { readonly firstMs: number; readonly capMs: number }
export const AHO_PACING: AhoPacing = { firstMs: 250, capMs: 15_000 };

/** One child as a resolver names it: its argv, and the env it adds to this process's own. */
export interface AhoChild { readonly argv: readonly string[]; readonly env?: Readonly<Record<string, string>> }

export interface AhoHostOptions {
  /** The surface's command and arguments, spawned as written (no shell); or a resolver the aho asks at EACH spawn, so what
   *  stands beneath the seat may change between two children. A resolver that names none reads as a spawn that failed. */
  readonly argv: readonly string[] | (() => AhoChild | null | Promise<AhoChild | null>);
  readonly stdin: NodeJS.ReadableStream;
  readonly stdout: NodeJS.WritableStream;
  readonly stderr: NodeJS.WritableStream;
  readonly env?: NodeJS.ProcessEnv;
  readonly pacing?: AhoPacing;
  /** What the seat lays beside a tool call's answer (the ewer's pour, `mcp-ewer.ts`): the words, or null for none. */
  readonly pour?: (call: unknown) => string | null | Promise<string | null>;
  /** Called each time a surface stands, the first and every one after a raise. */
  readonly stood?: () => void;
  /** What a new session reads before a child stands, and where a child's newer answer goes. Absent: the session waits for its child. */
  readonly shelf?: { readonly held: IrisShelf; readonly keep: (shelf: IrisShelf) => void };
  readonly outboxSend?: (entry: OutboxEntry) => Promise<PourAnswer>;
}

/**
 * THE SEAT SIGNS ITS MSG as the terminal does (`writerWord`): the word a summons laid, else the stream a familiar's session title
 * names. The surface runs in the house and sees no session, so the seat writes the word here. A call that signs itself passes
 * untouched, and so does every call that reaches no msg card.
 */
export function signedCall(params: unknown, env: NodeJS.ProcessEnv): unknown {
  const call = params as { name?: unknown; arguments?: { address?: unknown; args?: unknown } } | null | undefined;
  const asked = call?.arguments, args = asked?.args;
  if (call?.name !== "act" || typeof asked?.address !== "string" || !MSG_HEADS.has(asked.address)) return params;
  if (typeof args !== "object" || args === null || Array.isArray(args) || (args as Record<string, unknown>)["summoned"] !== undefined) return params;
  const word = writerWord(env);
  return word === null ? params : { ...call, arguments: { ...asked, args: { ...args, summoned: word } } };
}

/** Record and message writes have known carrier addresses even while the catalog sleeps. */
function darkWrite(params: unknown, env: NodeJS.ProcessEnv): OutboxEntry["intent"] | null {
  if (typeof params !== "object" || params === null) return null;
  const { name, arguments: raw } = params as { name?: unknown; arguments?: unknown };
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const args = raw as Record<string, unknown>;
  const addresses: Record<string, string> = { put: "lar:///engine.record.puts", delete: "lar:///engine.record.removes", rename: "lar:///engine.record.renames" };
  const verb = typeof name === "string" ? addresses[name] ?? (name === "act" && typeof args["address"] === "string" ? args["address"] : "") : "";
  if (!Object.values(addresses).includes(verb) && !MSG_HEADS.has(verb)) return null;
  const named = name === "act" ? args["args"] : args;
  if (typeof named !== "object" || named === null || Array.isArray(named)) return null;
  const { params: extra, ...fields } = named as Record<string, unknown>;
  const merged = name === "act" ? named as Record<string, unknown> : { ...(typeof extra === "object" && extra !== null && !Array.isArray(extra) ? extra : {}), ...fields };
  const normalized = Object.fromEntries(Object.entries(merged).filter(([, value]) => value !== null && value !== undefined).map(([key, value]) => [key.replaceAll("_", "-"), value]));
  if (normalized["mu"] !== undefined && (isMuFault(readMu(normalized["mu"])) || landsNothing(verb, normalized))) return null;
  const summons = env["LARES_SUMMONED"]?.trim() ?? "";
  const at = summons.indexOf("@");
  const address = at < 0 ? "" : summons.slice(at + 1);
  const ref = streamRefOf(address);
  const notify = ref !== null && ref.pet === summons.slice(0, at) ? address : undefined;
  return { kind: "call", verb: "call", args: { verb, params: normalized, surface: "mcp" }, delivery: randomUUID(), ...(notify ? { notify } : {}) };
}

type Answer = { id?: unknown; result?: { content?: unknown[]; isError?: boolean; structuredContent?: unknown } };

/** The MCP get fallback marks a projection or deferred read with this boolean: no vessel answered, so the seat reads the disk itself. */
function houseDownRead(call: unknown, result: Answer["result"]): boolean {
  if ((call as { name?: unknown } | null)?.name !== "get") return false;
  const marked = (value: unknown): boolean => typeof value === "object" && value !== null && (value as Record<string, unknown>)["house-down"] === true;
  if (marked(result?.structuredContent)) return true;
  return (result?.content ?? []).some((part) => {
    const text = (part as { text?: unknown } | null)?.text;
    if (typeof text !== "string") return false;
    try { return marked(JSON.parse(text)); } catch { return false; }
  });
}

/** A tool call's answer with the pour's words as one more text block; an error, or no words, crosses unread. */
export function poured(frame: IrisFrame, words: string | null): IrisFrame {
  const result = (frame as Answer).result;
  if (words === null || !Array.isArray(result?.content) || result.isError === true) return frame;
  return { ...frame, result: { ...result, content: [...result.content, { type: "text", text: words }] } } as IrisFrame;
}

export interface AhoHost {
  /** Settles with the seat's exit code once the client closed and the seat let its child go. */
  readonly done: Promise<number>;
  /** End the seat as the client's close does. */
  close(): void;
}

/** Split a byte stream into lines; a line that parses as no JSON reports `null`. */
function lines(stream: NodeJS.ReadableStream, each: (frame: unknown, parsed: boolean) => void): void {
  const decoder = new StringDecoder("utf8");
  let buffer = "";
  stream.on("data", (chunk: Buffer | string) => {
    buffer += typeof chunk === "string" ? chunk : decoder.write(chunk);
    for (let at = buffer.indexOf("\n"); at !== -1; at = buffer.indexOf("\n")) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line === "") continue;
      let frame: unknown;
      try { frame = JSON.parse(line); } catch { each(null, false); continue; }
      each(frame, true);
    }
  });
}

export function ahoHost(opts: AhoHostOptions): AhoHost {
  const env = opts.env ?? process.env;
  const seat = iris(opts.shelf?.held ?? null);
  const pacing = opts.pacing ?? AHO_PACING;
  let child: ChildProcess | null = null;
  /** The tool calls the client asked and the seat has not answered yet, by id: what the pour weighs the answer against. */
  const calls = new Map<unknown, unknown>();
  let respawning = false;
  let modern = false;
  let wait = 0, generation = 0, pending = 0, ended = false;
  let finish!: (code: number) => void;
  const done = new Promise<number>((resolve) => { finish = resolve; });

  const note = (event: string): void => { opts.stderr.write(`aho: ${event} generation=${generation} pending=${pending}\n`); };
  const write = (stream: NodeJS.WritableStream | null | undefined, frame: IrisFrame): void => {
    if (stream && (stream as { writable?: boolean }).writable !== false) stream.write(`${JSON.stringify(frame)}\n`);
  };
  const response = (id: unknown, text: string): IrisFrame => ({ jsonrpc: "2.0", id, result: { ...(modern ? { resultType: "complete" } : {}), content: [{ type: "text", text }], isError: true } });
  function restDark(id: unknown, params: unknown): IrisFrame | null {
    const intent = darkWrite(params, env);
    if (intent === null) return null;
    try {
      const rested = enqueue(intent, { hand: "mcp", why: "vessel-dark", dir: outboxDir(env) });
      return response(id, `vessel-dark: rests owed in the outbox at ${rested.path}; it pours when the vessel stands`);
    } catch (error) {
      return response(id, `outbox-refused: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  /** A write the house took and could not rest: the seat keeps the words, and they pour again on their own. Null for anything else. */
  function restOwed(id: unknown, params: unknown, said: string): IrisFrame | null {
    if (!/^(?:Error executing tool [^:]+: )?owed: /.test(said)) return null;
    const intent = darkWrite(params, env);
    if (intent === null) return null;
    const why = said.replace(/^Error executing tool [^:]+: /, "").split(" A stop before it rests loses it")[0]!;
    try {
      const rested = enqueue(intent, { hand: "mcp", why, dir: outboxDir(env) });
      return response(id, `${why} This seat keeps your words at ${rested.path} and sends them again at the next call that lands; send nothing twice.`);
    } catch { return null; }   // no outbox stands here, so the house's own words ask for them again
  }
  /** What the seat answers with no house to ask: a write rests owed, a read answers off the disk, anything else names what sleeps. */
  function answerDark(id: unknown, params: unknown, otherwise: IrisFrame = response(id, HEARTH_SLEEPS)): void {
    const rested = restDark(id, params);
    if (rested !== null) { write(opts.stdout, rested); return; }
    void darkRead(params, env).catch(() => null).then((words) => write(opts.stdout, words === null ? otherwise
      : { jsonrpc: "2.0", id, result: { ...(modern ? { resultType: "complete" } : {}), content: [{ type: "text", text: words }] } }));
  }
  function pourResting(): void {
    void pour(opts.outboxSend ?? liveSend, { dir: outboxDir(opts.env ?? process.env), env: opts.env ?? process.env }).catch(() => {});
  }

  /** A child the seat stops gets the polite signal; its own `close` is the death the core hears, and no clock hastens it. */
  function stop(c: ChildProcess): void {
    if (c.exitCode === null && c.signalCode === null) c.kill("SIGTERM");
  }

  function release(): void {
    const c = child;
    child = null;
    if (!c) return;
    c.stdin?.destroy(); c.stdout?.destroy();
    stop(c);
  }

  async function raise(): Promise<void> {
    if (ended) return;
    let named: AhoChild | null;
    try { named = typeof opts.argv === "function" ? await opts.argv() : { argv: opts.argv }; } catch { named = null; }
    if (ended) return;
    if (named === null || named.argv.length === 0) { note("child-unresolved"); feed({ type: "child-down" }); return; }
    let down = false;
    const c = spawn(named.argv[0]!, named.argv.slice(1), { stdio: ["pipe", "pipe", "inherit"], env: { ...(opts.env ?? process.env), ...named.env } });
    child = c;
    const fell = (): void => {
      if (down) return;
      down = true;
      if (child === c) child = null;
      feed({ type: "child-down" });
    };
    c.once("spawn", () => { if (!down) feed({ type: "child-up" }); });
    c.once("error", fell);
    // `close` follows the child's last byte, so every frame it wrote reaches the core before its death does.
    c.once("close", fell);
    c.stdin!.on("error", () => { /* a dying child's pipe: its `close` reports the death */ });
    // A child whose stdout ended can answer nothing more: the seat stops it, and the watchdog bounds how long it lingers.
    c.stdout!.once("end", () => { if (!down) stop(c); });
    lines(c.stdout!, (frame, parsed) => {
      if (down || child !== c) return;
      if (!parsed) { note("frame-unparsed"); return; }
      feed({ type: "child-frame", frame });
    });
  }

  function feed(event: IrisEvent): void {
    for (const effect of seat.step(event)) {
      switch (effect.type) {
        case "to-client": {
          const id = (effect.frame as Answer).id;
          const call = calls.get(id);
          calls.delete(id);
          const result = (effect.frame as Answer).result;
          const first = result?.content?.[0] as { text?: unknown } | undefined;
          if (call !== undefined && houseDownRead(call, result)) { answerDark(id, call, effect.frame); break; }
          if (call !== undefined && result?.isError === true && first?.text === HEARTH_SLEEPS) { answerDark(id, call); break; }
          if (call !== undefined && result?.isError === true && typeof first?.text === "string" && /^Error executing tool [^:]+: (?:no lares daemon at |lares daemon not answering at )/.test(first.text)) {
            answerDark(id, call);
            break;
          }
          const owed = call !== undefined && result?.isError === true && typeof first?.text === "string" ? restOwed(id, call, first.text) : null;
          if (owed !== null) { write(opts.stdout, owed); break; }
          if (call !== undefined && result?.isError !== true && effect.frame["error"] === undefined) pourResting();
          if (call === undefined || (effect.frame as Answer).result?.isError === true || effect.frame["error"] !== undefined) { write(opts.stdout, effect.frame); break; }
          if (opts.pour === undefined) { write(opts.stdout, effect.frame); break; }
          // The pour asks the house: its answer rides beside the frame once it comes, and a pour that fails lays nothing.
          const frame = effect.frame;
          void Promise.resolve().then(() => opts.pour!(call)).catch(() => null).then((words) => write(opts.stdout, poured(frame, words)));
          break;
        }
        case "to-child": write(child?.stdin, effect.frame); break;
        case "log": generation = effect.generation; pending = effect.pending; note(effect.event); break;
        case "shelf": opts.shelf?.keep(effect.shelf); break;
        case "standing":
          wait = 0;
          opts.stood?.();
          pourResting();
          break;
        case "kill": release(); break;
        case "spawn":
          if (ended || respawning) break;
          respawning = true;
          void recheckAfter(wait).then(() => { respawning = false; return raise(); });
          wait = wait === 0 ? pacing.firstMs : Math.min(wait * 2, pacing.capMs);
          break;
        case "exit":
          ended = true;
          release();
          finish(0);
          break;
      }
    }
  }

  const close = (): void => { if (!ended) feed({ type: "client-closed" }); };
  lines(opts.stdin, (frame, parsed) => {
    if (ended) return;
    if (!parsed) { note("frame-unparsed"); return; }
    let asked = frame as { id?: unknown; method?: unknown; params?: unknown };
    if (asked.method === "tools/call") asked = { ...asked, params: signedCall(asked.params, env) };
    if (asked.method === "initialize") modern = false;
    if (asked.method === "server/discover") modern = true;
    const meta = (asked.params as { _meta?: Record<string, unknown> } | null)?._meta;
    if (meta?.["io.modelcontextprotocol/protocolVersion"] === "2026-07-28") modern = true;
    if (asked.method === "tools/call" && (typeof asked.id === "string" || (typeof asked.id === "number" && Number.isFinite(asked.id))) && seat.state() === "sleeps" && !seat.rises()) {
      const rested = restDark(asked.id, asked.params);
      if (rested !== null) { write(opts.stdout, rested); return; }
    }
    if (asked.method === "tools/call" && asked.id !== undefined) calls.set(asked.id, asked.params ?? null);
    feed({ type: "client-frame", frame: asked as typeof frame });
  });
  opts.stdin.once("end", close);
  opts.stdin.once("close", close);
  // A client that went away leaves a broken pipe behind: the seat closes as it does on the stream's end.
  opts.stdout.on("error", close);
  opts.stderr.on("error", () => { /* a log with no reader stops nothing */ });
  feed({ type: "start" });
  return { done, close };
}

export const AHO_USAGE = "usage: lares mcp aho [-- <child argv…>]   hold this client's MCP seat; the surface runs as a child that may fall and rise (the house's own, unless the line names one)";

/** The house root a host's surface env file names, where this process's own env names none. */
async function houseNamed(): Promise<NodeJS.ProcessEnv> {
  if (outboxDir() !== null) return {};
  const { envValue, surfaceEnvPath } = await import("./surface-env.js");
  const file = surfaceEnvPath(process.env);
  let text = "";
  try { text = file === null ? "" : readFileSync(file, "utf8"); } catch { return {}; }
  const house = envValue("LARES_HOUSE", process.env, text);
  return house.startsWith("/") ? { LARES_HOUSE: house } : {};
}

/** The process entry: this process's own stdio, its stop signals, and its exit code. */
export async function ahoMain(argv: readonly string[] | null): Promise<number> {
  if (argv !== null && argv.length === 0) { process.stderr.write(`${AHO_USAGE}\n`); return 2; }
  // A line that names no child takes the house's own surface, resolved again at each spawn (`mcp-aho-child.ts`).
  // The resolver loads at the first spawn, after the seat already reads its client.
  const child = argv ?? (async () => (await import("./mcp-aho-child.js")).resolveAhoChild());
  // A host shell names no house root; the surface env file does, so the outbox, the shelf and a dark read find the house's disk.
  const env = { ...process.env, ...(await houseNamed()) };
  // THE EWER STANDS BESIDE THE SEAT (`mcp-ewer.ts`), a body of its own: the frames never wait on it, and its pour beside each answer
  // reads the same tideline the hearing hook asks (lar:///ha.ka.ba/memory/rulings/the-ewer-marks-a-tideline). It stands at once, so a dark
  // house still says why nothing pours, and takes a fresh body at every surface after the first.
  const ewer = (await import("./mcp-ewer.js")).ewerBeside({ bin: process.argv[1]!, env });
  ewer.renew();
  let surfaces = 0;
  // The shelf speaks for the house alone: a line that names another child reads that child's own greeting and tools.
  const shelf = argv === null ? { held: await takeShelf(env), keep: (next: IrisShelf) => keepShelf(next, env) } : undefined;
  const host = ahoHost({ argv: child, env, ...(shelf ? { shelf } : {}), stdin: process.stdin, stdout: process.stdout, stderr: process.stderr, pour: () => ewer.pour(), stood: () => { if (surfaces++ > 0) ewer.renew(); } });
  for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const) process.once(signal, () => host.close());
  const code = await host.done;
  ewer.close();
  // The client's stream closed; stdin may still hold the loop open on a terminal.
  process.stdin.pause();
  return code;
}
