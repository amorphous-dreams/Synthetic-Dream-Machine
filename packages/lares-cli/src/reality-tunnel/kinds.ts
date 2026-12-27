/**
 * reality-tunnel/kinds — the transforms an item names. Each maps a target's current bytes to its desired bytes and reads nothing else,
 * and each returns the current bytes unchanged once they already hold the tunnel, so a second
 * `tend` writes nothing (f(f(x)) = f(x)).
 *
 * Law: lar:///ha.ka.ba/lares/cli/reality-tunnel.
 */
import { createHash } from "node:crypto";
import { parse as parseToml } from "smol-toml";

type Json = Record<string, unknown>;
type Transform = (cur: string | null) => string | null;

// ── JSON ────────────────────────────────────────────────────────────────────────────────────────

/** A JSON target the house shares: bytes that do not parse as an object stand outside its ownership. */
export const jsonForeign = (cur: string | null): string | null => {
  if (cur === null || cur.trim() === "") return null;
  try {
    const v = JSON.parse(cur) as unknown;
    return v !== null && typeof v === "object" && !Array.isArray(v) ? null : "holds JSON that is not an object";
  } catch {
    return "holds bytes that do not parse as JSON; the house changes none of them";
  }
};

/** Edit a JSON object in place; the bytes change only when the object does. */
export function jsonEdit(edit: (o: Json) => void): Transform {
  return (cur) => {
    if (jsonForeign(cur)) return cur;
    const before: Json = cur === null || cur.trim() === "" ? {} : (JSON.parse(cur) as Json);
    const after = structuredClone(before);
    edit(after);
    if (cur !== null && JSON.stringify(after) === JSON.stringify(before)) return cur;
    return `${JSON.stringify(after, null, 2)}\n`;
  };
}

const at = (o: Json, path: readonly string[]): Json => {
  let node = o;
  for (const k of path) {
    const next = node[k];
    if (next === null || typeof next !== "object" || Array.isArray(next)) node[k] = {};
    node = node[k] as Json;
  }
  return node;
};

/** A number that rises to `floor` and never falls: a value at or above it stands. */
export const jsonFloor = (key: string, floor: number): Transform =>
  jsonEdit((o) => { const v = o[key]; if (!(typeof v === "number" && v >= floor)) o[key] = floor; });

/** One value at a key path, whole. */
export const jsonSet = (path: readonly string[], value: unknown): Transform =>
  jsonEdit((o) => { at(o, path.slice(0, -1))[path.at(-1)!] = structuredClone(value); });

/** The words of a `node <tool> <log>` command, each bare or double-quoted with backslash escapes; null for any other shape. */
function commandWords(command: string): string[] | null {
  const m = /^node ((?:"(?:[^"\\]|\\.)*"|\S+)) ((?:"(?:[^"\\]|\\.)*"|\S+))$/.exec(command);
  if (!m) return null;
  return [m[1]!, m[2]!].map((w) => (w.startsWith('"') ? w.slice(1, -1).replace(/\\(.)/g, "$1") : w));
}

/** A statusLine that runs the house's tool: `node <anywhere>/<tool> <log>`, wherever its clone stood. */
const namesTool = (tool: string) => (v: unknown): boolean => {
  if (!isObject(v) || v["type"] !== "command" || typeof v["command"] !== "string") return false;
  const words = commandWords(v["command"]);
  return words !== null && words[0]!.endsWith(`/${tool}`);
};

/**
 * Claude's `statusLine`: the house's command for the tool stands whole. A statusLine that already runs the tool
 * (a moved clone's stale path) yields to the resolved command and keeps its other keys; one that runs another
 * command stands outside the house's ownership, and `taking` (a forced tend) replaces that one key alone.
 */
export const claudeStatusLine = (tool: string, command: string): Transform => {
  const edit = jsonEdit((o) => {
    const held = o["statusLine"];
    o["statusLine"] = { ...(namesTool(tool)(held) ? (held as Json) : {}), type: "command", command };
  });
  const foreign = statusLineForeign(tool);
  return (cur) => (foreign(cur) ? cur : edit(cur));
};

/** The forced form: whatever statusLine stands gives way to the house's, and every other key stands. */
export const claudeStatusLineTaking = (command: string): Transform =>
  jsonEdit((o) => { o["statusLine"] = { type: "command", command }; });

export const statusLineForeign = (tool: string) => (cur: string | null): string | null => {
  const why = jsonForeign(cur);
  if (why || cur === null || cur.trim() === "") return why;
  const held = (JSON.parse(cur) as Json)["statusLine"];
  if (held === undefined || namesTool(tool)(held)) return null;
  return "holds a statusLine another hand set; the house changes none of it (`lares home tend force=true` takes that key alone and the ledger keeps the old bytes)";
};

/**
 * A JSON target whose list path holds another shape: an object that is no object along the way, or a list that is no list
 * at its end. An absent key anywhere on the path reads as the house's to write.
 */
export const jsonListForeign = (path: readonly string[]) => (cur: string | null): string | null => {
  const why = jsonForeign(cur);
  if (why || cur === null || cur.trim() === "") return why;
  let node: unknown = JSON.parse(cur);
  for (const [i, k] of path.entries()) {
    const next = (node as Json)[k];
    if (next === undefined) return null;
    if (i === path.length - 1 ? !Array.isArray(next) : !isObject(next)) {
      return `\`${path.slice(0, i + 1).join(".")}\` holds a value of another shape than the house keeps there; the house changes none of it`;
    }
    node = next;
  }
  return null;
};

/**
 * The list at `path` holds every one of `values`: each missing value appends in the order named, and every member another
 * hand put there stands in its place. A path that holds another shape stands outside the house's ownership.
 */
export const jsonIncludes = (path: readonly string[], values: readonly string[]): Transform => {
  const edit = jsonEdit((o) => {
    const parent = at(o, path.slice(0, -1));
    const key = path.at(-1)!;
    const list = Array.isArray(parent[key]) ? (parent[key] as unknown[]) : [];
    const missing = [...new Set(values)].filter((v) => !list.includes(v));
    if (missing.length > 0) parent[key] = [...list, ...missing];
  });
  const foreign = jsonListForeign(path);
  return (cur) => (foreign(cur) ? cur : edit(cur));
};

/**
 * The forced form of `jsonIncludes`: where the path holds another shape, replace that one key alone, the list at its end
 * with the house's values, or the value that is no object on the way with an object; every other key and every list member
 * stands. Bytes that do not parse as an object rebuild from nothing, since no key survives there to keep.
 */
export const jsonIncludesTaking = (path: readonly string[], values: readonly string[]): Transform => {
  const edit = jsonEdit((o) => {
    const parent = at(o, path.slice(0, -1));
    const key = path.at(-1)!;
    const list = Array.isArray(parent[key]) ? (parent[key] as unknown[]) : [];
    const missing = [...new Set(values)].filter((v) => !list.includes(v));
    if (!Array.isArray(parent[key]) || missing.length > 0) parent[key] = [...list, ...missing];
  });
  return (cur) => edit(jsonForeign(cur) ? null : cur);
};

/**
 * A list converged on one entry: every member that `mentions` the entry's script yields to the
 * entry at the first such member's place, so a moved checkout re-aims the hook rather than adding
 * a second one beside the stale path.
 */
function converge<T>(list: readonly T[], mentions: (m: T) => boolean, entry: T): T[] {
  const first = list.findIndex(mentions);
  const kept = list.filter((m) => !mentions(m));
  kept.splice(first === -1 ? kept.length : first, 0, entry);
  return kept;
}

const mentionsScript = (base: string) => (v: unknown): boolean => JSON.stringify(v ?? null).includes(base);

/**
 * Claude's `hooks.<event>`: the house's command for `base` stands once, at the resolved path. The
 * convergence runs at the COMMAND, never the group: a stale house command re-aims in its own place,
 * under its own group's matcher, and every command outside the house's own stands untouched. A command placed afresh rides
 * its own group, under `matcher` where one names a tool, and at the event's head where `first` asks it to run first and alone.
 */
export const claudeHook = (event: string, base: string, command: Json, placing: { readonly matcher?: string; readonly first?: boolean } = {}): Transform =>
  jsonEdit((o) => {
    const hooks = at(o, ["hooks"]);
    const groups = (Array.isArray(hooks[event]) ? (hooks[event] as unknown[]) : []) as Array<Json & { hooks?: unknown[] }>;
    const mentions = mentionsScript(base);
    const want = JSON.stringify(command);
    const held = groups.some((g) => (g.hooks ?? []).some((c) => JSON.stringify(c) === want));
    let placed = held;
    const next: Array<Json & { hooks?: unknown[] }> = [];
    for (const g of groups) {
      const cmds = Array.isArray(g.hooks) ? g.hooks : [];
      if (!cmds.some(mentions)) { next.push(g); continue; }
      const kept: unknown[] = [];
      for (const c of cmds) {
        if (!mentions(c)) { kept.push(c); continue; }
        if (JSON.stringify(c) === want) { if (!kept.some((k) => JSON.stringify(k) === want)) kept.push(c); continue; }
        if (!placed) { kept.push(command); placed = true; }
      }
      if (kept.length > 0) next.push({ ...g, hooks: kept });
    }
    if (!placed) {
      const group = { ...(placing.matcher !== undefined ? { matcher: placing.matcher } : {}), hooks: [command] };
      if (placing.first === true) next.unshift(group); else next.push(group);
    }
    hooks[event] = next;
  });

/** Copilot's `hooks/lares.json`: the event list carries the house's hook for `base`. */
export const copilotHook = (event: string, base: string, command: Json): Transform =>
  jsonEdit((o) => {
    if (o["version"] === undefined) o["version"] = 1;
    const hooks = at(o, ["hooks"]);
    const list = Array.isArray(hooks[event]) ? (hooks[event] as unknown[]) : [];
    hooks[event] = converge(list, mentionsScript(base), command);
  });

// ── The house's hooks folder: a hook file names no script under it that no entry declares ───────────────────────

const isObject = (v: unknown): v is Json => v !== null && typeof v === "object" && !Array.isArray(v);
const jsonHooks = (cur: string | null): Json | null => {
  if (cur === null || cur.trim() === "" || jsonForeign(cur)) return null;
  const hooks = (JSON.parse(cur) as Json)["hooks"];
  return isObject(hooks) ? hooks : null;
};

/** The scripts under the house's hooks folder that a value names under an event and no entry declares there, by file name. */
export type Strays = (v: unknown, event: string) => string[];
export const strays = (folder: string, declared: readonly { readonly event: string; readonly name: string }[]): Strays => {
  const re = new RegExp(`${folder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/([A-Za-z0-9._-]+)`, "g");
  return (v, event) => {
    const text = typeof v === "string" ? v : JSON.stringify(v ?? null);
    const stands = declared.filter((d) => d.event === event).map((d) => d.name);
    return [...new Set([...text.matchAll(re)].map((m) => m[1]!))].filter((name) => !stands.includes(name)).sort();
  };
};

/** The strays a `hooks` table names, event by event, each name once. */
const straysIn = (stray: Strays, hooks: unknown): string[] =>
  isObject(hooks) ? [...new Set(Object.entries(hooks).flatMap(([event, held]) => stray(held, event)))].sort() : [];

/**
 * A JSON hook file (Claude's `settings.json`, Copilot's `hooks/lares.json`): under every event, each command that names
 * a stray leaves, a group and an event left empty go with it, and every other command stands. An absent file stays absent.
 */
export const jsonHooksOwned = (stray: Strays) => ({
  lifts: (cur: string | null): string[] => straysIn(stray, jsonHooks(cur)),
  transform: ((cur) => {
    const before = jsonHooks(cur);
    if (before === null || straysIn(stray, before).length === 0) return cur;
    const hooks: Json = {};
    for (const [event, held] of Object.entries(before)) {
      if (!Array.isArray(held)) { hooks[event] = held; continue; }
      const names = (v: unknown): boolean => stray(v, event).length > 0;
      const kept = held
        .map((m: unknown) => (isObject(m) && Array.isArray(m["hooks"]) ? { ...m, hooks: m["hooks"].filter((c) => !names(c)) } : m))
        .filter((m: unknown) => (isObject(m) && Array.isArray(m["hooks"]) ? m["hooks"].length > 0 : !names(m)));
      if (kept.length > 0) hooks[event] = kept;
    }
    return `${JSON.stringify({ ...(JSON.parse(cur!) as Json), hooks }, null, 2)}\n`;
  }) as Transform,
});

/**
 * Codex's `[[hooks.<event>]]` blocks: every block whose commands name a stray leaves, under any event. A block that
 * carries a stray beside another command, and a stray standing in any other TOML shape, stand outside the house's
 * ownership.
 */
export const tomlHooksOwned = (stray: Strays) => {
  const lifts = (cur: string | null): string[] => (cur === null ? [] : straysIn(stray, (tomlTryParse(cur) ?? {})["hooks"]));
  const transform: Transform = (cur) => {
    if (cur === null || lifts(cur).length === 0) return cur;
    const lines = cur.split("\n");
    const out: string[] = [];
    for (let i = 0; i < lines.length; i++) {
      const m = /^\[\[hooks\.([A-Za-z]+)\]\]$/.exec(lines[i]!.trim());
      if (m) {
        let j = i + 1;
        while (j < lines.length && (!lines[j]!.trimStart().startsWith("[") || lines[j]!.trim() === `[[hooks.${m[1]}.hooks]]`)) j++;
        if (stray(lines.slice(i, j).join("\n"), m[1]!).length > 0) { i = j - 1; continue; }
      }
      out.push(lines[i]!);
    }
    return tidy(out.join("\n"));
  };
  const foreign = (cur: string | null): string | null => {
    const shape = tomlShapeForeign("hooks", "table")(cur);
    if (cur === null || shape || lifts(cur).length === 0) return shape;
    const events = (tomlTryParse(cur) ?? {})["hooks"] as Record<string, unknown>;
    for (const [event, groups] of Object.entries(events)) {
      for (const g of (Array.isArray(groups) ? groups : []) as Array<{ hooks?: unknown[] }>) {
        if (stray(g, event).length > 0 && (g.hooks ?? []).some((h) => stray(h, event).length === 0)) {
          return `a [[hooks.${event}]] block shares a house hook script no entry declares with another command; the house rewrites none of it`;
        }
      }
    }
    return lifts(transform(cur)).length > 0 ? "names a house hook script no entry declares in a shape the house rewrites none of" : null;
  };
  return { lifts, transform, foreign };
};

// ── Text ────────────────────────────────────────────────────────────────────────────────────────

/**
 * A pointer line: a markdown link to the seed's file, an import of a seed name, or the seed's path
 * standing alone. Prose that mentions the file by name stays the operator's.
 */
export const namesSeed = (line: string): boolean =>
  line.includes("[noosphere-boot.mem](") || /^\s*@\S*noosphere-boot\S*\s*$/.test(line) || /^\s*\S*noosphere-boot\.mem\s*$/.test(line);

/** The mark every memory-pointer line opens with: a copy of the pointer found lower in a file moves to the top. */
const POINTER_MARK = "**Memory lives in the Lararium.**";

/**
 * A file headed by `line`, with every other seed pointer lifted; an absent file takes `render`. An entry that names a
 * `pointer` heads the file with that line first, a blank line, then `line`; every pointer copy lower in the file lifts.
 */
export const headLine = (line: string, render: string, pointer?: string): Transform => (cur) => {
  if (pointer === undefined) {
    if (cur === null) return render;
    const lines = cur.split("\n");
    if (lines[0] === line && !lines.slice(1).some(namesSeed)) return cur;
    const body = lines.filter((l) => !namesSeed(l)).join("\n").replace(/^\n+/, "");
    return `${line}\n\n${body}`;
  }
  if (cur === null) return `${pointer}\n\n${render}`;
  const lines = cur.split("\n");
  if (lines[0] === pointer && lines[1] === "" && lines[2] === line && !lines.slice(3).some((l) => namesSeed(l) || l.startsWith(POINTER_MARK))) return cur;
  const body = lines.filter((l) => !namesSeed(l) && !l.startsWith(POINTER_MARK)).join("\n").replace(/^\n+/, "");
  return `${pointer}\n\n${line}\n\n${body}`;
};

/**
 * A file whose first line reads `line`, every other line standing in its place beneath. A copy lower in the file moves to
 * the top rather than doubling; an absent file takes the line alone.
 */
export const headPointer = (line: string): Transform => (cur) => {
  if (cur === null) return `${line}\n`;
  const lines = cur.split("\n");
  if (lines[0] === line && !lines.slice(1).some((l) => l.startsWith(POINTER_MARK))) return cur;
  const body = lines.filter((l) => !l.startsWith(POINTER_MARK)).join("\n").replace(/^\n+/, "");
  return body === "" ? `${line}\n` : `${line}\n\n${body}`;
};

/**
 * A text that keeps `line` as one whole line of its own: held already, it stands byte for byte; missing, it lands at the
 * end, every other line standing. An absent text takes the line alone.
 */
export const keepsLine = (line: string, lead: string) => (text: string | null): string => {
  if (text === null) return `${line}\n`;
  const lines = text.split("\n");
  const first = lines.findIndex((entry) => entry.startsWith(lead));
  if (first < 0) return `${text.replace(/\n*$/, "")}${text.trim() === "" ? "" : "\n"}${line}\n`;
  return lines.flatMap((entry, index) => entry.startsWith(lead) ? (index === first ? [line] : []) : [entry]).join("\n");
};

/**
 * A file carrying no pointer line. A file left holding nothing past its frontmatter takes `render`,
 * or goes whole when none is given; an absent file takes `render` the same way. An entry that names a
 * `line` keeps it too: the one line a host that reads this file needs beside the seed it reads elsewhere.
 */
export const seedless = (render?: string, line?: string, lead?: string): Transform => (cur) => {
  const keep = (text: string | null): string | null => (line === undefined ? text : keepsLine(line, lead!)(text));
  if (cur === null) return keep(render ?? null);
  if (!cur.split("\n").some(namesSeed)) return keep(cur);
  const kept = cur.split("\n").filter((l) => !namesSeed(l)).join("\n");
  if (kept.replace(/^---\n[\s\S]*?\n---\n?/, "").trim() === "") return keep(render ?? null);
  return keep(kept.replace(/^\n+/, ""));
};

/** A file the house owns whole: its bytes are `content`, and a file lacking `marker` is someone else's. */
export const owned = (content: string, marker: string) => ({
  transform: (() => content) as Transform,
  foreign: (cur: string | null): string | null =>
    cur !== null && !cur.includes(marker) ? "carries bytes the house never wrote; it stays as it stands" : null,
});

// ── TOML (text edits; the parse reads alignment, so a held tunnel never moves a byte) ──────────

const tomlTryParse = (cur: string): Json | null => { try { return parseToml(cur) as Json; } catch { return null; } };

export const tomlForeign = (cur: string | null): string | null =>
  cur === null || cur.trim() === "" || tomlTryParse(cur) ? null : "holds bytes that do not parse as TOML; the house changes none of them";

/** The span of the table `header` (its header line through the line before the next header). */
function tableSpan(lines: readonly string[], header: string): [number, number] | null {
  const start = lines.findIndex((l) => l.trim() === header);
  if (start < 0) return null;
  let end = start + 1;
  while (end < lines.length && !lines[end]!.trimStart().startsWith("[")) end++;
  return [start, end];
}

const tidy = (s: string): string => s.replace(/\n{3,}/g, "\n\n");

/** A TOML target whose top-level `key` holds a value of another shape than `shape` names. */
export const tomlShapeForeign = (key: string, shape: "number" | "table") => (cur: string | null): string | null => {
  if (cur === null) return null;
  const why = tomlForeign(cur);
  if (why) return why;
  const held = (tomlTryParse(cur) ?? {})[key];
  if (held === undefined) return null;
  const fits = shape === "number" ? typeof held === "number" : held !== null && typeof held === "object" && !Array.isArray(held);
  return fits ? null : `\`${key}\` holds a value of another shape than the house keeps there; the house changes none of it`;
};

/** A top-level number that rises to `floor` and never falls; only the lines before the first table read as top level. */
export const tomlTopFloor = (key: string, floor: number): Transform => (cur) => {
  const text = cur ?? "";
  if (tomlShapeForeign(key, "number")(cur)) return cur;
  const held = (tomlTryParse(text) ?? {})[key];
  if (typeof held === "number" && held >= floor) return cur;
  const line = `${key} = ${floor}`;
  const lines = text.split("\n");
  const firstTable = lines.findIndex((l) => l.trimStart().startsWith("["));
  const top = firstTable === -1 ? lines.length : firstTable;
  const at = lines.slice(0, top).findIndex((l) => new RegExp(`^\\s*${key}\\s*=`).test(l));
  if (at >= 0) { lines[at] = line; return lines.join("\n"); }
  return `${line}\n${text.length ? `\n${text}` : ""}`;
};

const isTable = (v: unknown): v is Json => v !== null && typeof v === "object" && !Array.isArray(v);

/** A TOML target whose `table` holds a scalar or an array: the house owns no table there. */
export const tomlTableForeign = (table: string) => (cur: string | null): string | null => {
  if (cur === null) return tomlForeign(cur);
  const held = (tomlTryParse(cur) ?? {})[table];
  return tomlForeign(cur) ?? (held !== undefined && !isTable(held) ? `\`${table}\` holds a value where a table belongs; the house changes none of it` : null);
};

/** `[table] key = value`, with every other line of the table standing. */
export const tomlTableKey = (table: string, key: string, value: string | number | boolean): Transform => (cur) => {
  const text = cur ?? "";
  if (tomlTableForeign(table)(cur)) return cur;
  const t = (tomlTryParse(text) ?? {})[table] as Json | undefined;
  if (t && t[key] === value) return cur;
  const lit = typeof value === "string" ? JSON.stringify(value) : String(value);
  const lines = text.split("\n");
  const span = tableSpan(lines, `[${table}]`);
  if (!span) return tidy(`${text.replace(/\n*$/, "")}${text.length ? "\n\n" : ""}[${table}]\n${key} = ${lit}\n`);
  const [s, e] = span;
  const i = lines.slice(s + 1, e).findIndex((l) => new RegExp(`^\\s*${key}\\s*=`).test(l));
  if (i >= 0) lines[s + 1 + i] = `${key} = ${lit}`;
  else lines.splice(s + 1, 0, `${key} = ${lit}`);
  return lines.join("\n");
};

/** `[table]` carries no `key`: a cap the house's retention cannot keep beside. */
export const tomlTableUnset = (table: string, key: string): Transform => (cur) => {
  if (cur === null || tomlTableForeign(table)(cur)) return cur;
  const t = (tomlTryParse(cur) ?? {})[table] as Json | undefined;
  if (!t || !(key in t)) return cur;
  const lines = cur.split("\n");
  const [s, e] = tableSpan(lines, `[${table}]`)!;
  const i = lines.slice(s + 1, e).findIndex((l) => new RegExp(`^\\s*${key}\\s*=`).test(l));
  lines.splice(s + 1 + i, 1);
  return lines.join("\n");
};

/** Codex's `[mcp_servers.<name>]`, held whole; a drifted table strips and the held one appends. */
export const tomlMcpServer = (name: string, server: { command: string; args: readonly string[]; env: Record<string, string> }): Transform => (cur) => {
  const text = cur ?? "";
  if (tomlShapeForeign("mcp_servers", "table")(cur)) return cur;
  const held = ((tomlTryParse(text) ?? {})["mcp_servers"] as Json | undefined)?.[name];
  if (JSON.stringify(held) === JSON.stringify({ command: server.command, args: server.args, env: server.env })) return cur;
  let lines = text.split("\n");
  for (const h of [`[mcp_servers.${name}]`, `[mcp_servers.${name}.env]`]) {
    const span = tableSpan(lines, h);
    if (span) lines = [...lines.slice(0, span[0]), ...lines.slice(span[1])];
  }
  const env = Object.entries(server.env).map(([k, v]) => `${k} = ${JSON.stringify(v)}`).join(", ");
  const block = `[mcp_servers.${name}]\ncommand = ${JSON.stringify(server.command)}\nargs = [${server.args.map((a) => JSON.stringify(a)).join(", ")}]\nenv = { ${env} }\n`;
  const body = lines.join("\n").replace(/\n*$/, "");
  return tidy(`${body}${body.length ? "\n\n" : ""}${block}`);
};

/** A Codex hook block that carries the house's hook beside another stands outside the house's ownership. */
export const tomlHookForeign = (event: string, base: string) => (cur: string | null): string | null => {
  if (cur === null) return null;
  const groups = (((tomlTryParse(cur) ?? {})["hooks"] as Json | undefined)?.[event] ?? []) as Array<{ hooks?: Array<Json> }>;
  return groups.some((g) => JSON.stringify(g).includes(base) && (g.hooks ?? []).some((h) => !JSON.stringify(h).includes(base)))
    ? `a [[hooks.${event}]] block shares the house's hook with another; the house rewrites none of it`
    : null;
};

/** Codex's `[[hooks.<event>]]`: one block carries the house's hook for `script`, at the resolved path. */
// `timeout` rides into the harness's own hook config as DATA (the field Codex reads); this process holds no clock on it.
export const tomlHook = (event: string, base: string, script: string, timeout: number): Transform => (cur) => {
  const text = cur ?? "";
  if (tomlShapeForeign("hooks", "table")(cur)) return cur;
  const groups = (((tomlTryParse(text) ?? {})["hooks"] as Json | undefined)?.[event] ?? []) as Array<{ hooks?: Array<Json> }>;
  const ours = groups.filter((g) => JSON.stringify(g).includes(base));
  const want = { type: "command", command: script, timeout };
  if (ours.length === 1 && JSON.stringify(ours[0]!.hooks) === JSON.stringify([want])) return cur;
  const lines = text.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.trim() === `[[hooks.${event}]]`) {
      let j = i + 1;
      while (j < lines.length && (!lines[j]!.trimStart().startsWith("[") || lines[j]!.trim() === `[[hooks.${event}.hooks]]`)) j++;
      if (lines.slice(i, j).join("\n").includes(base)) { i = j - 1; continue; }
    }
    out.push(lines[i]!);
  }
  const body = out.join("\n").replace(/\n*$/, "");
  const block = `[[hooks.${event}]]\n\n[[hooks.${event}.hooks]]\ntype = "command"\ncommand = ${JSON.stringify(script)}\ntimeout = ${timeout}\n`;
  return tidy(`${body}${body.length ? "\n\n" : ""}${block}`);
};

/** Codex's own spelling of a hook event inside its trust keys (`SessionStart` -> `session_start`). */
export const codexEventKey = (event: string): string => event.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/**
 * The hash Codex 0.178 trusts one command hook by (its `hooks/list` names it `currentHash`): sha256 over the sorted, compact
 * JSON of the event's key and the handler, with no path in it. Read off the binary's own answer on 2026-12-16 (a scratch
 * CODEX_HOME, three variants: event, command and timeout each move it); a hook with no matching `trusted_hash` never runs
 * under `codex exec` unless the launch bypasses trust.
 */
export const codexHookHash = (event: string, command: string, timeout: number): string =>
  `sha256:${createHash("sha256").update(JSON.stringify({ event_name: codexEventKey(event), hooks: [{ async: false, command, timeout, type: "command" }] })).digest("hex")}`;

/**
 * The trust Codex keeps for the house's own hook: `[hooks.state."<config path>:<event>:<group>:<handler>"] trusted_hash`,
 * one key per path the same file answers at (the native home, and each home that binds it under another path, as the
 * forge binds the host's `~/.codex` at `/home/forge/.codex`). The house hook's block must already stand; every other key stays.
 */
export const tomlHookTrust = (event: string, base: string, command: string, timeout: number, paths: readonly string[]): Transform => (cur) => {
  if (cur === null || tomlShapeForeign("hooks", "table")(cur)) return cur;
  const hooks = ((tomlTryParse(cur) ?? {})["hooks"] ?? {}) as Json;
  const groups = (Array.isArray(hooks[event]) ? hooks[event] : []) as Array<{ hooks?: Array<Json> }>;
  const g = groups.findIndex((x) => JSON.stringify(x).includes(base));
  if (g < 0) return cur;
  const h = (groups[g]!.hooks ?? []).findIndex((x) => JSON.stringify(x).includes(base));
  if (h < 0) return cur;
  const state = (isTable(hooks["state"]) ? hooks["state"] : {}) as Json;
  const hash = codexHookHash(event, command, timeout);
  let text = cur;
  for (const p of paths) {
    const key = `${p}:${codexEventKey(event)}:${g}:${h}`;
    if (isTable(state[key]) && (state[key] as Json)["trusted_hash"] === hash) continue;
    const header = `[hooks.state.${JSON.stringify(key)}]`;
    const lines = text.split("\n");
    const span = tableSpan(lines, header);
    if (span) {
      const at = lines.slice(span[0] + 1, span[1]).findIndex((l) => /^\s*trusted_hash\s*=/.test(l));
      if (at >= 0) lines[span[0] + 1 + at] = `trusted_hash = ${JSON.stringify(hash)}`;
      else lines.splice(span[0] + 1, 0, `trusted_hash = ${JSON.stringify(hash)}`);
      text = lines.join("\n");
    } else {
      const body = text.replace(/\n*$/, "");
      text = `${body}\n\n${header}\ntrusted_hash = ${JSON.stringify(hash)}\n`;
    }
  }
  return text === cur ? cur : tidy(text);
};

/**
 * A Codex hook command that runs where the home's file is read from: the main clone's script where it stands, else the
 * same script beside the `lares` on PATH (a forge body binds the host's `~/.codex`, and the host's clone path stands absent
 * there), else nothing. Codex runs a command hook through the shell.
 */
export const codexHookCommand = (script: string, fromBin: string, args: readonly string[] = []): string =>
  `H=${JSON.stringify(script)}; [ -f "$H" ] || H="$(dirname "$(readlink -f "$(command -v lares)")")/${fromBin}"; [ -f "$H" ] || exit 0; exec node "$H"${codexHookArgs(args)}`;

/** A toml-hook's `args`, each a plain word (`--summoned`), never a shell metacharacter: the command runs through the shell. */
export const codexHookArgs = (args: readonly string[]): string => {
  for (const a of args) if (!/^[A-Za-z0-9_=.,:@\/-]+$/.test(a)) throw new Error(`toml-hook arg "${a}" carries a shell character; an arg rides as a plain word`);
  return args.map((a) => ` ${a}`).join("");
};
