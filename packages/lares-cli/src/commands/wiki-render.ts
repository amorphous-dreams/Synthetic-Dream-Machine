/**
 * wiki-render — THE RENDER ANSWERS IN TIME (lar:///ink-clerk.the-render-answers-in-time): `lares wiki render <title>` or
 * `lares wiki render text='<span>'`, the daemon verb `wiki-render` (lar:///engine.wiki.renders).
 *
 * The vessel renders in one ask (a quarter to half a second at rest); the dispatcher's table, which loads every door and the
 * engine's packages (about 1,400 modules, near 3.5 s inside the vessel), cost the line seven parts in eight of its time. So a
 * render line (no `output=`, no help ask) walks its own road from the one entry (`jalan.ts`): this module, the bind and the
 * render, two asks on the process's one door and the light shelf alone. A render that lands files (`output=workspace`) keeps
 * the wiki door's table (`wiki.ts`), which seats this same handler.
 */
import { stdout } from "node:process";
import { namesWholeWiki } from "@lararium/mesh/realm-prefix";
import { emit } from "../render.js";
import { engineContainerArgs } from "../container-target.js";
import { bindLine, boundParams } from "../line-bind.js";
import { bridge } from "../host-bridge.js";
import { ArgsError, GLOBAL_PARAMS, parseArgs, type ParsedArgs } from "../parse-args.js";
import { DoorUsage, countOf, guardDoor, runDoor, wordOf, type DoorPlan } from "./door-call.js";

/** `lares wiki render <title>` or `lares wiki render text='<span>'`: the daemon verb `wiki-render` and its args. */
export function wikiRenderPlan(args: ParsedArgs): DoorPlan {
  const title = args.positional[0] ?? wordOf(args.options["title"]) ?? undefined;
  const span = typeof args.options["text"] === "string" ? args.options["text"] : "";
  if (args.options["output"] !== undefined) {
    if (args.options["output"] !== "workspace") throw new DoorUsage("output= names workspace alone");
    const filter = wordOf(args.options["filter"]) ?? args.positional[0];
    if (!filter || span || args.options["after"] !== undefined || args.options["form"] !== undefined) throw new DoorUsage("wiki render output=workspace needs one source filter (`filter='[tag[x]]' title=lar://<wiki>/`) and takes no span, cursor or form");
    const wiki = wordOf(args.options["title"]) ?? undefined;
    const out: Record<string, unknown> = { ...engineContainerArgs(args, "wiki render", "read", wiki), ...(wiki ? { title: wiki } : {}), filter, output: "workspace" };
    if (args.options["filename"] !== undefined) out["filename"] = args.options["filename"];
    if (args.options["type"] !== undefined) out["type"] = args.options["type"];
    if (args.options["template"] !== undefined) out["template"] = args.options["template"];
    if (args.flags["overwrite"] === true) out["overwrite"] = true;
    if (args.options["variables"] !== undefined) {
      let variables: unknown;
      try { variables = JSON.parse(args.options["variables"]!); } catch { throw new DoorUsage("variables= reads a JSON object of paired names and values"); }
      if (!variables || typeof variables !== "object" || Array.isArray(variables) || Object.values(variables).some((v) => typeof v !== "string")) throw new DoorUsage("variables= reads a JSON object of paired names and values");
      out["variables"] = variables;
    }
    return { verb: "wiki-render-out", args: out };
  }
  if (title && span ? !namesWholeWiki(title) : !title && !span) throw new DoorUsage("name one source: a title (`lares wiki render \"My Note\"`) or a span (`text=\"''bold'' {{My Note}}\"`, and `title=lar://<wiki>/` beside it names the wiki)");
  const out: Record<string, unknown> = { ...engineContainerArgs(args, "wiki render", "read", title), ...(title ? { title } : {}), ...(span ? { text: span } : {}) };
  const form = wordOf(args.options["form"]);
  if (form) {
    if (form !== "text" && form !== "html") throw new DoorUsage(`form= reads text or html (got "${form}")`);
    out["form"] = form;
  }
  const type = wordOf(args.options["type"]);
  if (type) out["type"] = type;
  const maxBytes = countOf(args.options["max-bytes"], "max-bytes");
  if (maxBytes !== null) out["maxBytes"] = maxBytes;
  const after = wordOf(args.options["after"]);
  if (after) out["after"] = after;
  return { verb: "wiki-render", args: out };
}

/** A workspace render's args with the wiki its `title=lar://<wiki>/` names set as the recipe the door reads. */
async function foldedWiki(args: Readonly<Record<string, unknown>>): Promise<Record<string, unknown>> {
  const { title, ...rest } = args;
  const bound = await boundParams(["wiki", "render"], { title, filter: rest["filter"], output: rest["output"] });
  // A visit keeps its title: another face's wiki lands no files here.
  if (bound === null || bound["title"] !== undefined) throw new DoorUsage(`title=${String(title)} names no wiki whose workspace this face writes; write title=lar://<wiki>/ beside filter=`);
  return { ...rest, recipe: bound["recipe"] ?? "default" };
}

export async function cmdWikiRender(args: ParsedArgs): Promise<number> {
  return guardDoor(args, "wiki render", async () => {
    const planned = wikiRenderPlan(args);
    // The workspace door reads its wiki before any island answers, so the address folds here through the vessel's own bind.
    const plan = planned.verb === "wiki-render-out" && planned.args["title"] !== undefined ? { ...planned, args: await foldedWiki(planned.args) } : planned;
    const ran = await runDoor(args, "wiki render", plan);
    if (!ran.ok) return ran.exit;
    const out = ran.output;
    if (plan.verb === "wiki-render-out" && out["outcome"] === "partial") {
      emit(args, { ok: false, requestId: ran.requestId, data: out,
        error: { code: "render-partial", message: String(out["refusal"] ?? "render output stopped after some files landed") },
        human: () => { console.error(String(out["has"] ?? "")); console.error(String(out["refusal"] ?? "render output stopped")); } });
      return 4;
    }
    emit(args, {
      ok: true, requestId: ran.requestId, data: out,
      // The render alone reaches stdout, so a pipe carries it; the reading rides stderr.
      human: () => {
        if (plan.verb === "wiki-render-out") { console.log(String(out["has"] ?? "")); for (const file of (out["files"] as Array<{ name: string; bytes: number }> ?? [])) console.log(`${file.name}\t${file.bytes}`); return; }
        stdout.write(String(out["text"] ?? ""));
        if (out["truncated"] === true) console.error(`\ntruncated at the byte cap (${out["bytes"]} bytes whole) · next: after=${out["next"]}`);
      },
    });
    return 0;
  });
}

/**
 * One render line on the light road, as the dispatcher would run it: the bridge forwards a host line into the vessel, the
 * line binds where its carrier lives (`line-bind.ts`), then the render's one ask.
 */
export async function runRenderLine(argv: readonly string[]): Promise<number> {
  const forwarded = await bridge([...argv], ["wiki"]);
  if (typeof forwarded === "number") return forwarded;
  let args: ParsedArgs;
  try { args = parseArgs(forwarded === null ? argv : [...forwarded.dispatch]); }
  catch (err) { if (err instanceof ArgsError) { console.error(`lares: ${err.message}`); return 2; } throw err; }
  const params: Record<string, unknown> = { ...args.flags, ...args.options };
  for (const name of [...GLOBAL_PARAMS, "face"]) delete params[name];
  const refused = await bindLine(["wiki", ...args.positional], params);
  if (refused !== null) { console.error(`lares: ${refused.message}`); return 2; }
  return await cmdWikiRender({ command: "wiki", positional: args.positional.slice(1), options: args.options, flags: args.flags });
}
