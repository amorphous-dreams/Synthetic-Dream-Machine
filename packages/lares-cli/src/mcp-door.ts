/**
 * mcp-door — the door-riding child: the lares MCP tools served over the house door the `lares` CLI already rides.
 *
 * THE PUKA IT CLOSES (lar:///ha.ka.ba/shrine/spirit/iris-sprite-awakens/iris.stands.in-the-forge-surface). The aho
 * (`mcp-aho.ts`) holds a client's seat and spawns the house's surface as its child. Two surfaces stood: the image's
 * `lares_mcp.py` through `docker compose exec` (the host beside a container house) and the clone's `lares_mcp.py` on a venv
 * holding `mcp` (a native hearth). A forge bench holds neither, so its aho answered `initialize` and listed ZERO tools, while
 * the same body's `lares get` answered over the vessel's socket. Every body holds both of Iris's hands
 * (lar:///ha.ka.ba/memory/rulings/every-agent-holds-both-hands), so the seat now rides the CLI's own road wherever the house
 * door answers this process and no python seat stands: no new borrowed dependency, nothing laid into the forge image.
 *
 * ONE DOOR, TWO MOUTHS (vessel-dial.ts). Every tool sends the vessel's `call` (`{verb: <address>, params, surface: "mcp"}`)
 * through {@link houseAsk}, the door the CLI's record calls ride: the vessel's own socket where this disk holds it, the relay
 * where a host process knocks at a container house. The vessel resolves the address, binds the params against the carrier's
 * #/takes, checks the hand and answers; this child holds no store and no key, and decides nothing the vessel decides.
 *
 * THE SAME FIVE TOOLS AS THE PYTHON SEAT: get, put, delete, rename, act; each record tool sends its own address and takes an
 * answer from that class alone (`tool-class-crossed`); an unlanded write refuses by its decision; a `handler/host` answer names
 * the terminal's command. A `handler/seat` answer (the sense family, the law index, the oracle: acts the python seat runs in its
 * own process) refuses `seat-act-unheld` by name, its cure the CLI hand, never a silent nothing.
 *
 * STDIO, ONE JSON-RPC MESSAGE PER LINE (MCP's stdio transport). Nothing but frames reaches stdout.
 */
import { realpathSync } from "node:fs";
import { StringDecoder } from "node:string_decoder";
import { fileURLToPath } from "node:url";
import { realmTitleParams } from "./realm-title.js";

/** The house's answer to one `call`, as the door reads it. */
export type DoorCall = (params: Record<string, unknown>) => Promise<{ ok: true; output: unknown } | { ok: false; message: string }>;

/** The record tools' own addresses (lares_mcp.py RECORD_ADDRESSES): a record tool sends its address, never its word. */
export const RECORD_ADDRESSES = {
  get: ["lar:///engine.record.reads", "lar:///engine.filter.pages"],
  put: ["lar:///engine.record.puts"],
  delete: ["lar:///engine.record.removes"],
  rename: ["lar:///engine.record.renames"],
} as const;
type RecordTool = keyof typeof RECORD_ADDRESSES;

const MSG_ADDRESS = "lar:///engine.msg.lands";
const UNLANDED = new Set(["conflict", "exists", "refused"]);
export const DOOR_SERVER = { name: "lares", version: "door-1" } as const;
const PROTOCOL = "2025-06-18";

const str = { type: "string" } as const, bool = { type: "boolean" } as const, obj = { type: "object" } as const;
const reads = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const writes = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false };
const carrierNote = (addresses: readonly string[]): string =>
  `Its carrier${addresses.length > 1 ? "s" : ""}: ${addresses.join(", ")} (read one whole: get(title="<address>", aperture="measure")).`;

/** The tools, by the python seat's own signatures. Served by the door child; a seat act the python seat alone runs refuses by name. */
export const DOOR_TOOLS = [
  { name: "get", annotations: reads,
    description: `Read a record by title (or a page by TiddlyWiki filter) from the house, through its door. ${carrierNote(RECORD_ADDRESSES.get)}`,
    inputSchema: { type: "object", properties: { title: str, filter: str, mu: str, aperture: str, meme: bool, collapse: bool, recipe: str, bag: str, slot: str, after: str, params: obj } } },
  { name: "put", annotations: writes,
    description: `Write a record: text whole, or append; base names the hash a write lands over. ${carrierNote(RECORD_ADDRESSES.put)}`,
    inputSchema: { type: "object", required: ["title"], properties: { title: str, text: str, append: str, fields: obj, base: str, create: bool, mu: str, recipe: str, bag: str, params: obj } } },
  { name: "delete", annotations: writes,
    description: `Remove a record (or its family). ${carrierNote(RECORD_ADDRESSES.delete)}`,
    inputSchema: { type: "object", required: ["title"], properties: { title: str, way: str, family: bool, base: str, mu: str, recipe: str, bag: str, params: obj } } },
  { name: "rename", annotations: writes,
    description: `Rename a record. ${carrierNote(RECORD_ADDRESSES.rename)}`,
    inputSchema: { type: "object", required: ["title", "to"], properties: { title: str, to: str, base: str, mu: str, recipe: str, params: obj } } },
  { name: "act", annotations: { ...writes, openWorldHint: true },
    description: "Run any affordance by its lar: address: act(address=\"lar:///<t1.t2.t3>\", args={...}). The vessel binds the args against the carrier's #/takes as the caller's stack resolves it; an act refuses by name with a cure. The menu: get(title=\"lar:///ha.ka.ba/lares/api\").",
    inputSchema: { type: "object", required: ["address"], properties: { address: str, args: obj } } },
] as const;

/** A refusal the door names itself (the python seat's SeatArgumentRefused / LaresVerbError): it reaches the client as a tool error. */
class Refused extends Error {}

/** The call's params in their neutral names: the named ones a tool declares, then any others the carrier takes (`params`). */
function paramsOf(given: Record<string, unknown>, named: readonly string[]): Record<string, unknown> {
  const more = given["params"];
  const merged: Record<string, unknown> = {};
  if (more !== null && typeof more === "object" && !Array.isArray(more)) for (const [k, v] of Object.entries(more)) merged[k.replace(/_/g, "-")] = v;
  for (const k of named) if (given[k] !== undefined && given[k] !== null) merged[k.replace(/_/g, "-")] = given[k];
  return merged;
}

/** The address an answer names: a plan's `address`, else the carrier its stamp names (the bare root). */
export function answeredAddress(out: unknown): string | null {
  if (out === null || typeof out !== "object") return null;
  const o = out as Record<string, unknown>;
  if (typeof o["address"] === "string" && o["address"] !== "") return o["address"];
  const carrier = (o["carrier"] as Record<string, unknown> | undefined)?.["carrier"];
  if (typeof carrier !== "string") return null;
  const m = /^lar:\/\/\/([^/#]+)$/.exec(carrier);
  return m ? `lar:///${m[1]}` : null;
}

function unlandedRefusal(tool: string, out: unknown): string | null {
  if (out === null || typeof out !== "object") return null;
  const o = out as Record<string, unknown>;
  if (typeof o["decision"] !== "string" || !UNLANDED.has(o["decision"])) return null;
  const said = [`${tool}-${o["decision"]}: nothing landed`];
  for (const key of ["refusal", "consequence", "hash", "observed"]) {
    if (o[key] !== undefined && o[key] !== null) said.push(`${key} ${typeof o[key] === "string" ? o[key] : JSON.stringify(o[key])}`);
  }
  if (typeof o["has"] === "string") said.push(o["has"]);
  return said.join(" · ");
}

/** THE ONE CALL (lares_mcp.py `_door`): send the address and params; read the answer for its class, its landing and its hand. */
async function door(call: DoorCall, address: string, given: Record<string, unknown>, tool: RecordTool | null): Promise<unknown> {
  // A REALM-FORM TITLE READS IN ITS REALM, as the CLI's own call does (realm-title.ts).
  const realm = realmTitleParams(given);
  if (realm.refusal !== undefined) throw new Refused(realm.refusal);
  const params = realm.params;
  const answer = await call({ verb: address, params, surface: "mcp" });
  if (!answer.ok) throw new Refused(answer.message);
  const out = answer.output;
  const answered = answeredAddress(out);
  if (tool !== null && answered !== null && !(RECORD_ADDRESSES[tool] as readonly string[]).includes(answered)) {
    throw new Refused(`tool-class-crossed: \`${tool}\` answers from ${RECORD_ADDRESSES[tool].join(" or ")} alone, and the stack answered ${answered}; run that affordance by name with act(address="${answered}")`);
  }
  const o = (out !== null && typeof out === "object" ? out : {}) as Record<string, unknown>;
  if (o["handler"] === "seat") {
    const at = String(o["address"] ?? address);
    throw new Refused(`seat-act-unheld: the vessel answered handler/seat for ${at}, and this seat (the door child: no python seat stands on this disk) holds no handler for it; run it through the CLI hand, \`lares ${at} …\`, or read its carrier with get(title="${at}", aperture="measure")`);
  }
  const writer: RecordTool | null = tool === "put" || tool === "delete" || tool === "rename" ? tool
    : (["put", "delete", "rename"] as const).find((name) => answered !== null && (RECORD_ADDRESSES[name] as readonly string[]).includes(answered)) ?? null;
  if (writer !== null) { const refusal = unlandedRefusal(writer, out); if (refusal !== null) throw new Refused(refusal); }
  if (o["handler"] === "host") {
    const at = String(o["address"] ?? address);
    throw new Refused(`host-door: ${at} runs at a terminal's own door (it reads host files or asks y/N); ask the operator to run \`lares ${at} ...\` on their own terminal`);
  }
  return out;
}

/** Run one tool by name: its address, its params, the door's answer. */
export async function runDoorTool(call: DoorCall, name: string, given: Record<string, unknown>, env: NodeJS.ProcessEnv = process.env): Promise<unknown> {
  switch (name) {
    case "get": {
      const bound = paramsOf(given, ["title", "filter", "mu", "aperture", "meme", "collapse", "recipe", "bag", "slot", "after"]);
      return door(call, bound["filter"] !== undefined ? RECORD_ADDRESSES.get[1] : RECORD_ADDRESSES.get[0], bound, "get");
    }
    case "put": return door(call, RECORD_ADDRESSES.put[0], paramsOf(given, ["title", "text", "append", "fields", "base", "create", "mu", "recipe", "bag"]), "put");
    case "delete": return door(call, RECORD_ADDRESSES.delete[0], paramsOf(given, ["title", "way", "family", "base", "mu", "recipe", "bag"]), "delete");
    case "rename": return door(call, RECORD_ADDRESSES.rename[0], paramsOf(given, ["title", "to", "base", "mu", "recipe"]), "rename");
    case "act": {
      const address = typeof given["address"] === "string" ? given["address"].trim() : "";
      if (address === "") throw new Refused("act: name an affordance `address`, e.g. lar:///engine.law.indexes");
      let params = paramsOf({ params: given["args"] }, []);
      // THE STREAM DEFAULTS FROM THE SUMMONS, as the python seat's act does: a summoned body's msgs land on its own stream.
      const summoned = (env["LARES_SUMMONED"] ?? "").trim();
      if (address === MSG_ADDRESS && !params["stream"] && summoned !== "") params = { stream: summoned, ...params };
      return door(call, address, params, null);
    }
    default: throw new Refused(`tool-unknown: this seat serves ${DOOR_TOOLS.map((t) => t.name).join(", ")}; it holds no tool "${name}"`);
  }
}

type Frame = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

/** Answer one client frame, or null for a notification. */
export async function answerFrame(call: DoorCall, frame: Frame, env: NodeJS.ProcessEnv = process.env): Promise<Record<string, unknown> | null> {
  const id = frame.id;
  if (id === undefined || id === null) return null; // a notification: `notifications/initialized`, a cancel
  const ok = (result: unknown): Record<string, unknown> => ({ jsonrpc: "2.0", id, result });
  switch (frame.method) {
    case "initialize": {
      const asked = frame.params?.["protocolVersion"];
      return ok({ protocolVersion: typeof asked === "string" && asked !== "" ? asked : PROTOCOL, capabilities: { tools: { listChanged: false } }, serverInfo: DOOR_SERVER,
        instructions: "The lares house, through its door: get, put, delete, rename and act ride the vessel's `call` as the `lares` CLI's record calls do." });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools: DOOR_TOOLS });
    case "tools/call": {
      const name = String(frame.params?.["name"] ?? "");
      const args = (frame.params?.["arguments"] ?? {}) as Record<string, unknown>;
      try {
        const out = await runDoorTool(call, name, args, env);
        const text = JSON.stringify(out ?? null);
        return ok({ content: [{ type: "text", text }], ...(out !== null && typeof out === "object" && !Array.isArray(out) ? { structuredContent: out } : {}), isError: false });
      } catch (err) {
        return ok({ content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }], isError: true });
      }
    }
    default: return { jsonrpc: "2.0", id, error: { code: -32601, message: `method not found: ${frame.method ?? "(none)"}` } };
  }
}

/** The live door: the CLI's own {@link houseAsk}, opened on the first call and knocked again while it answers nothing. */
export async function liveDoorCall(params: Record<string, unknown>): Promise<{ ok: true; output: unknown } | { ok: false; message: string }> {
  const { houseAsk } = await import("./house-door.js");
  const { readVerbOutcome } = await import("./verb-result.js");
  const ask = await houseAsk();
  if (ask === null) return { ok: false, message: "door-silent: no house door answers this process (no vessel socket on this disk, no container house to relay to); cure: `lares up` or `lares vessel stand`, then call again" };
  try {
    const outcome = readVerbOutcome(await ask("call", params));
    return outcome.ok ? { ok: true, output: outcome.output } : { ok: false, message: outcome.error ?? "the verb refused" };
  } catch (err) {
    return { ok: false, message: `door-fault: ${err instanceof Error ? err.message : String(err)}` };
  }
}

/** Serve the door on a pair of streams until the client closes its side. Frames answer in arrival order. */
export function serveDoor(opts: { stdin: NodeJS.ReadableStream; stdout: NodeJS.WritableStream; call?: DoorCall; env?: NodeJS.ProcessEnv }): Promise<void> {
  const call = opts.call ?? liveDoorCall;
  const decoder = new StringDecoder("utf8");
  let buffer = "", chain: Promise<void> = Promise.resolve();
  const send = (frame: Record<string, unknown>): void => { opts.stdout.write(`${JSON.stringify(frame)}\n`); };
  opts.stdin.on("data", (chunk: Buffer | string) => {
    buffer += typeof chunk === "string" ? chunk : decoder.write(chunk);
    for (let at = buffer.indexOf("\n"); at !== -1; at = buffer.indexOf("\n")) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line === "") continue;
      let frame: Frame;
      try { frame = JSON.parse(line) as Frame; } catch { send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }); continue; }
      chain = chain.then(async () => { const answer = await answerFrame(call, frame, opts.env); if (answer !== null) send(answer); });
    }
  });
  return new Promise((resolve) => { opts.stdin.once("end", () => { void chain.then(() => resolve()); }); });
}

/** This module's own path: the aho spawns it as its child (`node <this file>`), loading no dispatcher. */
export const DOOR_ENTRY = fileURLToPath(import.meta.url);

const invokedAsMain = (): boolean => {
  const run = process.argv[1];
  if (run === undefined) return false;
  try { return realpathSync(run) === realpathSync(DOOR_ENTRY); } catch { return false; }
};

if (invokedAsMain()) {
  void serveDoor({ stdin: process.stdin, stdout: process.stdout }).then(async () => {
    const { releaseRelays } = await import("./vessel-dial.js");
    releaseRelays();
    process.exit(0);
  });
}
