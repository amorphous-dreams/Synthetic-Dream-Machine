/**
 * reaction-router — the papalohe wire lands its target end as a record.
 *
 * Two kau stand on one carrier (`carrier#a`, `carrier#b`); the carrier's body declares one papalohe from A to B. A write to A
 * lands ONE msg record under B's address, carrying the wire's pins and A's head as `caused-by`; the router calls no handler.
 * The msg writes only what lacks: a change that leaves A's head standing writes nothing, and A's next head overwrites the
 * read msg in place (the next head clears it, never a clock).
 *
 * THE SEAT (wiring.seats.wire-and-grade): delivery moved behind ports into kilo's `wire` pass (`../src/wire-pass.ts`), which reads
 * the router's graph through the router's seat; each wiki here stands the router and kilo under a pointer naming `wire`.
 */
import { afterEach, describe, expect, test } from "vitest";
import { getReactionGraph, papaloheMsgTitle, sourceHead, startup as routerStartup } from "../src/modules/reaction-router.js";
import { standKilo, type KiloTw5Wiki } from "../src/modules/kilo.js";
import { KILO_POINTER } from "../src/kilo-place.js";
import type { WireGraph } from "../src/wire-pass.js";

const CARRIER = "lar:///t/carrier";
const A = `${CARRIER}#a`;
const B = `${CARRIER}#b`;
const WIRE = `<<~ kau slot=\`#a\` name=\`Lamp\`>>\n<<~ kau slot=\`#b\` name=\`Bell\`>>\n<<~ papalohe from=\`${A}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>`;

function fakeWiki(tiddlers: Map<string, Record<string, unknown>>) {
  const fired: Record<string, unknown>[] = [];
  const writes: string[] = [];
  const listeners: Array<(changed: Record<string, unknown>) => void> = [];
  const change = (changed: Record<string, unknown>) => { for (const l of listeners) l(changed); };
  if (!tiddlers.has(KILO_POINTER)) tiddlers.set(KILO_POINTER, { title: KILO_POINTER, kumu: "kilo", passes: "wire" });
  const wiki = {
    filterTiddlers: (filter: string) => {
      const prefix = /^\[prefix\[(.*?)\]/.exec(filter)?.[1] ?? "lar:";
      return [...tiddlers.keys()].filter((t) => t.startsWith(prefix) && !(prefix === "lar:" && t === KILO_POINTER));
    },
    getTiddler: (t: string) => (tiddlers.has(t) ? { fields: tiddlers.get(t)! } : undefined),
    getTiddlerText: (t: string) => tiddlers.get(t)?.["text"] as string | undefined,
    // A write raises its own change, as TW5's nextTick batch does: the msg's wave reaches the router too.
    addTiddler: (fields: Record<string, unknown>) => { tiddlers.set(fields["title"] as string, { ...fields }); writes.push(fields["title"] as string); change({ [fields["title"] as string]: { modified: true } }); },
    addEventListener: (name: string, fn: (changed: Record<string, unknown>) => void) => { if (name === "change") listeners.push(fn); },
    dispatchEvent: (_name: string, event: Record<string, unknown>) => { fired.push(event); },
  };
  return { wiki, fired, writes, change };
}

/** The router, then kilo (the router's `before` names kilo), as TW5 orders their startups. */
function startup(): void {
  const tw = (globalThis as { $tw?: { wiki: unknown; lares?: Record<string, unknown> } }).$tw!;
  tw.lares ??= {};
  routerStartup();
  standKilo(tw.wiki as KiloTw5Wiki, { wires: () => tw.lares?.["reactionGraph"] as WireGraph | undefined });
}

afterEach(() => { delete (globalThis as { $tw?: unknown }).$tw; });

describe("papalohe wire lands as a record", () => {
  test("a write to A lands one msg under B; the same head writes nothing; the next head overwrites it; CONTROL: B's own change delivers nothing", () => {
    const tiddlers = new Map<string, Record<string, unknown>>([
      [CARRIER, { title: CARRIER, text: WIRE }],
      [A, { title: A, state: "dark" }],
      [B, { title: B }],
    ]);
    const { wiki, fired, writes, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    expect(getReactionGraph()!.bindings).toEqual([expect.objectContaining({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" })]);

    const msg = papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" });
    expect(msg.startsWith(`${B}/msg/Ring/`), "the msg stands under the TARGET's address").toBe(true);

    tiddlers.set(A, { title: A, state: "lit" });
    change({ [A]: { modified: true } });
    expect(writes).toEqual([msg]);
    expect(tiddlers.get(msg)).toEqual({
      title: msg, "msg-from": A, "msg-to": B, listenable: "Lit", subscribable: "Ring", "caused-by": sourceHead({ title: A, state: "lit" }),
    });
    expect(fired).toContainEqual(expect.objectContaining({ uri: A, listenable: "Lit" }));
    expect(fired.filter((e) => e["uri"] === msg), "the msg declares no wire and carries no verb: router-inert").toEqual([]);

    // The same head again (a clock stamp alone moved): the msg stands; nothing rewrites it.
    tiddlers.set(A, { title: A, state: "lit", modified: "20261215000000000" });
    change({ [A]: { modified: true } });
    expect(writes).toEqual([msg]);

    // The next head overwrites the read msg in place: still one msg under B.
    tiddlers.set(A, { title: A, state: "lit-again" });
    change({ [A]: { modified: true } });
    expect(writes).toEqual([msg, msg]);
    expect(tiddlers.get(msg)!["caused-by"]).toBe(sourceHead({ title: A, state: "lit-again" }));
    expect([...tiddlers.keys()].filter((t) => t.startsWith(`${B}/msg/`))).toEqual([msg]);

    // CONTROL: the target's own change sends nothing back along a one-way wire.
    tiddlers.set(B, { title: B, rung: "yes" });
    change({ [B]: { modified: true } });
    expect(writes).toEqual([msg, msg]);
  });

  test("two sources wired into one pin keep two msgs", () => {
    const C = `${CARRIER}#c`;
    const text = `${WIRE}\n<<~ papalohe from=\`${C}\` to=\`${B}\` listenable=\`Lit\` subscribable=\`Ring\`>>`;
    const tiddlers = new Map<string, Record<string, unknown>>([
      [CARRIER, { title: CARRIER, text }], [A, { title: A }], [B, { title: B }], [C, { title: C }],
    ]);
    const { wiki, writes, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    change({ [A]: { modified: true }, [C]: { modified: true } });
    expect(new Set(writes).size).toBe(2);
    expect(writes.every((t) => t.startsWith(`${B}/msg/Ring/`))).toBe(true);
  });

  // kilo's Background-Filter-Creep: a change reads the wires on its own source alone, never the flat list of every wire.
  test("a change reads its source's wires off the index, never the whole binding list", () => {
    const tiddlers = new Map<string, Record<string, unknown>>([[CARRIER, { title: CARRIER, text: WIRE }], [A, { title: A }], [B, { title: B }]]);
    const { wiki, writes, fired, change } = fakeWiki(tiddlers);
    (globalThis as { $tw?: unknown }).$tw = { wiki };
    startup();
    const graph = getReactionGraph()!;
    Object.defineProperty(graph, "bindings", { get: () => { throw new Error("the whole wire list walked on a change"); } });
    tiddlers.set(A, { title: A, state: "lit" });
    change({ [A]: { modified: true } });
    expect(writes).toEqual([papaloheMsgTitle({ fromUri: A, toUri: B, listenable: "Lit", subscribable: "Ring" })]);
    expect(fired).toContainEqual(expect.objectContaining({ uri: A, listenable: "Lit" }));
  });
});
