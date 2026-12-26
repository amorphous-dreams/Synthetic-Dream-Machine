/**
 * meme-ast/builder.ts — buildMemeAst(): ParseEvent[] → MemeAstNode[].
 *
 * Local-first, isomorphic: no fs/path/DOM imports.
 * Runs in Node, Deno, browser, and TW5-era JS environments.
 *
 * The push/pop scope stack converts the flat sorted ParseEvent stream into a
 * properly nested MemeAstNode tree. This forms the structural heart of the parser.
 *
 * Heleuma ka: sync-heleuma tracks this file.
 * Bundle entry: packages/lararium-tw5/src/meme-ast-entry.ts
 */

import type { GrammarRules } from "./types.js";
import type {
  MemeAstNode,
  AhuNode,
  PranalaNode,
  PranalaSugarNode,
  LeleNode,
  PaeNode,
  SigilNode,
  DynamicNode,
  TextNode,
  ErrorNode,
  ParseFailure,
} from "./types.js";
import type { ParseEvent } from "./scanner.js";
import { GENERATED_CANONICAL_NAMES } from "./grammar-table.generated.js";

// ---------------------------------------------------------------------------
// Internal builder frame (scope stack entry)
// ---------------------------------------------------------------------------

interface Frame {
  sigilName: string;
  pos:       number;
  raw:       string;
  groups:    (string | undefined)[];
  children:  MemeAstNode[];
  /** An ahu frame's rooted slot path, authored VERBATIM — a nested open already carries its whole
   *  address from the carrier root (canon), so the frame never composes it against an enclosing slot. */
  slotPath?: string;
}

/** The address a slot stands at: memeUri + its OWN rooted path, verbatim — never composed against
 *  an enclosing slot (READ relation; see ahu-scan.ts's composeChildPath/childUri split). */
const slotUriOf = (memeUri: string, slot: string): string => slot.startsWith("lar:") ? slot : memeUri + slot;

// ---------------------------------------------------------------------------
// Names that produce SigilNode (not DynamicNode).
// Grammar-meme sigils fall to DynamicNode when no grammar is loaded.
// ---------------------------------------------------------------------------

// The canonical sigil set (lar:///sigil.grammar.lane) derives from GENERATED_CANONICAL_NAMES
// (grammar-table.generated.ts, tiddler-derived) plus the reasoned residue no tiddler names —
// `kahea-invoke` (a dispatch-only pseudo-sigil this switch synthesizes, never authored) and the
// `control-*` frame marks (scanner.ts's own hand-written independent recognizer; frame-parity's law —
// the tiddler-side `frame-soh` etc. name a DIFFERENT, narrower spec-anchor, never this event name).
export const CANONICAL_SIGILS = new Set<string>([
  ...GENERATED_CANONICAL_NAMES,
  "kahea-invoke",
  "control-soh", "control-stx", "control-etx", "control-eot",
]);

// ---------------------------------------------------------------------------
// attrsFromGroups — extract sigil-specific attrs from regex capture groups.
// ---------------------------------------------------------------------------

function attrsFromGroups(
  name:   string,
  groups: (string | undefined)[],
  scope:  "carrier" | "block" = "block",
): Record<string, string> {
  const g = (i: number) => (groups[i] ?? "").trim();
  switch (name) {
    case "heihei":
    case "wai":
    case "kahawai": return { filter: g(1) };
    case "huli":    return { filter: g(1), binding: g(2) };
    case "hana":    return { grammarKey: g(1) };
    case "meme":    return { targetUri: g(1) };
    case "wehe":
    case "kumu":    return { name: g(1), params: g(2) };
    case "helu":    return { name: g(1), params: g(2), expression: g(3) };
    case "waiho":   return { name: g(1), value: g(2), scope };
    case "kau":     return { fragment: g(1).replace(/^#/, ""), name: g(2), propsRaw: g(3) };
    case "kapu":    return { qualifier: g(1), ...(g(2) ? { to: g(2) } : {}), inline: scope === "carrier" ? "true" : "false" };
    case "ui":      return { filter: g(1) };
    case "kukali":  return g(1) ? { trigger: g(1) } : {};
    case "toml":    return { profile: g(1), content: g(2) };
    // Turn-frame and metadata sigils — recognized so the tree carries a turn's own frame (not graded
    // degraded). Their patterns hand back the whole named-value run as ONE body group; `set` (the
    // frame's one sigil since the kupono cut) rides the grammar's own reading, never a case here.
    case "confidence": return { body: g(1) };
    case "ward":    return { body: g(1) };
    case "oracle":  return { body: g(1) };
    case "syad":    return { body: g(1) };
    default:        return {};
  }
}

// ---------------------------------------------------------------------------
// kaheaInvokeNode — dispatch <<~ kahea <type> <args>>> to correct AST node
// ---------------------------------------------------------------------------

/**
 * One named attribute out of a sigil's trailing parameter list.
 *
 * TiddlyWiki takes `=` or `:` as the separator and a value either quoted or bare, so a reader keyed on one
 * spelling recovers a fraction of what the host parses. Across the canon this attribute stands written
 * all three ways.
 */
function attrOf(tail: string, name: string): string | null {
  // ── THE SPEC WRITES `=`; THE ENGINE READS WHAT THE PARSER READS ──────────────────────────────
  // The memetic-wikitext SPEC locks a CALL to `=` — the separator that also unlocks an indirect
  // value. The ENGINE reads wider, because TiddlyWiki's own `parseMacroParameterAsAttribute`
  // takes `=` or `:` and the parser is canonical here: a reader narrower than it would refuse a
  // sigil the wiki renders.
  //
  // A STRING LITERAL wears FOUR delimiters — `"""…"""`, `"…"`, `'…'` and `[[…]]` — each stripped to
  // a plain value by TiddlyWiki's own `parseStringLiteral`, and all four legal after either.
  //
  // AND A TICK RUN IS THE HOUSE'S ONE VALUE SPELLING (the kupono cut): ``name=`v` ``, or
  // ```` name=```v``` ```` where the value holds a tick. Both strip to the value, the triple tried first,
  // and both bind after `=` alone, as TiddlyWiki's substituted attribute does.
  const m = new RegExp(
    `\\b${name}\\s*(?:=\\s*(?:\`\`\`([\\s\\S]*?)\`\`\`|\`([^\`]*)\`)|[=:]\\s*(?:"""([\\s\\S]*?)"""|"([^"]*)"|'([^']*)'|\\[\\[((?:[^\\]]|\\](?!\\]))*)\\]\\]|([^\\s>"'\`]+)))`,
  ).exec(tail);
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? m[7] ?? null) : null;
}

function kaheaInvokeNode(
  type:      string,
  args:      string,
  base:      { pos: number; raw: string },
  memeUri:   string,
  children:  MemeAstNode[],
): MemeAstNode {
  if (type === "ahu") {
    // The slot names itself: ``<<~ kahea ahu slot=`#/a`>>`` hands back an args run, and the slot is
    // its `slot=` value.
    const slot = attrOf(args, "slot") ?? "";
    return { kind: "Ahu", ...base, slot, uri: slotUriOf(memeUri, slot), delegate: null, body: children, invocation: true } as AhuNode;
  }
  return { kind: "Sigil", ...base, sigilName: type, attrs: { summon: "true", args }, body: children } as SigilNode;
}

// ---------------------------------------------------------------------------
// closeFrame — produce an AST node from a completed scope frame
// ---------------------------------------------------------------------------

function closeFrame(frame: Frame, memeUri: string, grammar?: GrammarRules): MemeAstNode {
  const { sigilName, pos, raw, groups, children } = frame;
  const base = { pos, raw };
  const g    = (i: number) => (groups[i] ?? "").trim();

  if (sigilName === "ahu") {
    // The address the record stands at: the slot's own rooted path, verbatim.
    const uri = frame.slotPath !== undefined ? memeUri + frame.slotPath : slotUriOf(memeUri, g(1));
    return { kind: "Ahu", ...base, slot: g(1), uri, delegate: g(2) || null, body: children } as AhuNode;
  }
  if (sigilName === "kahea-invoke") {
    return kaheaInvokeNode(g(1), g(2), base, memeUri, children);
  }
  if (sigilName === "pranala") {
    const tail   = groups[4] ?? "";
    const family = attrOf(tail, "family") ?? "relation";
    const role   = attrOf(tail, "role");
    return { kind: "Pranala", ...base, slot: g(1) || null, fromRaw: g(2), toRaw: g(3), family, role, body: children } as PranalaNode;
  }
  if (CANONICAL_SIGILS.has(sigilName)) {
    return { kind: "Sigil", ...base, sigilName, attrs: attrsFromGroups(sigilName, groups, "block"), body: children } as SigilNode;
  }
  const sigilKind = grammar?.sigils.find((s) => s.name === sigilName)?.kind ?? "unknown";
  return { kind: "Dynamic", ...base, sigilName, sigilKind, eventType: "open-close", body: children } as DynamicNode;
}

// ---------------------------------------------------------------------------
// makeLeaf — produce an AST leaf node from a leaf/pragma event
// ---------------------------------------------------------------------------

function makeLeaf(
  sigilName: string,
  eventType: "leaf" | "pragma",
  pos:       number,
  raw:       string,
  groups:    (string | undefined)[],
  memeUri:   string,
  grammar?:  GrammarRules,
): MemeAstNode {
  const base = { pos, raw };
  const g    = (i: number) => (groups[i] ?? "").trim();

  switch (sigilName) {
    case "pranala":
      return { kind: "Pranala", ...base, slot: g(1) || null, fromRaw: g(2), toRaw: g(3), family: attrOf(g(4), "family") ?? "relation", role: attrOf(g(4), "role"), body: [] } as PranalaNode;

    case "loulou":
      return { kind: "PranalaSugar", ...base, sigil: "loulou", slot: null, fromRaw: null, toRaw: g(1), family: "relation", role: null, listenable: null, subscribable: null } as PranalaSugarNode;

    case "aka": {
      // Two surface forms (per memetic-wikitext spec):
      //   child-slot: ``<<~ aka ahu slot=`#s`>>`` → scanner regex with two
      //                                          groups: g(1)=sigil keyword,
      //                                          g(2)=`#slot` → AhuNode
      //                                          (projection).
      //   URI form:   ``<<~ aka uri=`lar:///foo`>>`` → scanner regex with one
      //                                          group: g(1)=URI, g(2)=""
      //                                          → PranalaSugar (observe).
      // Discriminator: g(2) starting with `#` selects child-slot. Otherwise
      // route to URI / edge branch with toRaw = g(2) (the uri-or-slot group;
      // group 1 carries the compound word, empty on the URI form).
      const akaSlot = g(2);
      if (akaSlot.startsWith("#")) {
        return { kind: "Ahu", ...base, slot: akaSlot, uri: slotUriOf(memeUri, akaSlot), delegate: null, body: [], projection: true } as AhuNode;
      }
      return { kind: "PranalaSugar", ...base, sigil: "aka", slot: null, fromRaw: null, toRaw: akaSlot, family: "observe", role: null, listenable: null, subscribable: null } as PranalaSugarNode;
    }

    case "kahea-invoke":
      return kaheaInvokeNode(g(1), g(2), base, memeUri, []);

    case "kahea":
      // ONE OFFICE PER CALL (sigil-kahea.tid's groups: 1 uri · 2 name · 3 params · 4 from · 5 to). An
      // address and a bearing pair each draw a dataflow edge; a definition call names no address, so it
      // builds a Sigil carrying the definition and its params.
      if (!g(1) && g(2)) return { kind: "Sigil", ...base, sigilName: "kahea", attrs: { name: g(2), params: g(3) }, body: [] } as SigilNode;
      return { kind: "PranalaSugar", ...base, sigil: "kahea", slot: null, fromRaw: g(1) ? null : (g(4) || null), toRaw: g(1) || g(5), family: "dataflow", role: null, listenable: null, subscribable: null } as PranalaSugarNode;

    case "kau":
      // ONE SHAPE (the kupono cut): ``<<~ kau slot=`#dev`? name=`Laptop` props=`…`?>>`` — groups slot,
      // name, props. Every value names itself, so no declare-style or call-style spelling remains to
      // tell apart.
      return { kind: "Sigil", ...base, sigilName: "kau", attrs: attrsFromGroups("kau", groups), body: [] } as SigilNode;

    case "pono":
      return { kind: "PranalaSugar", ...base, sigil: "pono", slot: g(1) || null, fromRaw: g(2), toRaw: g(3), family: "constraint", role: g(4) || null, listenable: null, subscribable: null } as PranalaSugarNode;

    case "papalohe":
      return { kind: "PranalaSugar", ...base, sigil: "papalohe", slot: g(1) || null, fromRaw: g(2), toRaw: g(3), family: "reaction", role: null, listenable: g(4) || null, subscribable: g(5) || null } as PranalaSugarNode;

    case "lele":
      return { kind: "Lele", ...base, targetRaw: g(1), family: "message" } as LeleNode;

    case "toml":
      return { kind: "Sigil", ...base, sigilName: "toml",
        attrs: { profile: groups[2] !== undefined ? (groups[1] ?? "") : "", content: groups[2] ?? groups[1] ?? "" },
        body: [] } as SigilNode;

    case "control-soh": return { kind: "Pae", ...base, phase: "soh", toUri: g(1) || undefined } as PaeNode;
    case "control-stx": return { kind: "Pae", ...base, phase: "stx" } as PaeNode;
    case "control-etx": return { kind: "Pae", ...base, phase: "etx" } as PaeNode;
    case "control-eot": return { kind: "Pae", ...base, phase: "eot" } as PaeNode;

    default: {
      if (CANONICAL_SIGILS.has(sigilName)) {
        const scope = eventType === "pragma" ? "carrier" : "block";
        return { kind: "Sigil", ...base, sigilName, attrs: attrsFromGroups(sigilName, groups, scope), body: [] } as SigilNode;
      }
      const sigilKind = grammar?.sigils.find((s) => s.name === sigilName)?.kind ?? "unknown";
      return { kind: "Dynamic", ...base, sigilName, sigilKind, eventType: eventType === "pragma" ? "pragma" : "leaf", body: [] } as DynamicNode;
    }
  }
}

// ---------------------------------------------------------------------------
// buildMemeAst — main entry: ParseEvent[] → MemeAstNode[]
// ---------------------------------------------------------------------------

export function buildMemeAst(
  events:     ParseEvent[],
  memeUri:    string,
  grammar?:   GrammarRules,
  sourceText?: string,
  failures:   ParseFailure[] = [],
): MemeAstNode[] {
  const root:  MemeAstNode[] = [];
  const stack: Frame[]       = [];
  let cursor = 0;

  const top = (): MemeAstNode[] => stack.length > 0 ? stack[stack.length - 1]!.children : root;

  const emitTextGap = (upTo: number) => {
    if (!sourceText || upTo <= cursor) return;
    const span = sourceText.slice(cursor, upTo);
    if (span.trim()) top().push({ kind: "Text", pos: cursor, raw: span, content: span } as TextNode);
  };

  // Resilient-recovery helpers (graceful-parsing#sigil-self-defined-gradient): the builder is the
  // DRIVER — at each failure site it CONTAINS the break (a graded Error node, or a marked force-close)
  // and records it out-of-band, instead of silently dropping or force-closing. Fires only AFTER a
  // failed match, so the clean parse is untouched (the soundness invariant).
  const errorNode = (
    pos: number, raw: string, content: string,
    reason: string, recoveredAs: "water" | "repaired" | "missing", standing: number,
  ): ErrorNode => {
    failures.push({ pos, raw, reason, recoveredAs });
    return { kind: "Error", pos, raw, content, reason, recoveredAs, standing };
  };
  const markRecovered = (
    node: MemeAstNode, recoveredAs: "water" | "repaired" | "missing",
    standing: number, reason: string, sigilName?: string,
  ): MemeAstNode => {
    node.recoveredAs = recoveredAs;
    node.standing    = standing;
    const f: ParseFailure = { pos: node.pos, raw: node.raw, reason, recoveredAs };
    if (sigilName !== undefined) f.sigilName = sigilName;
    failures.push(f);
    return node;
  };

  for (const evt of events) {
    const { sigilName, eventType, pos, end, raw, groups } = evt;
    emitTextGap(pos);

    if (eventType === "open") {
      const frame: Frame = { sigilName, pos, raw, groups, children: [] };
      if (sigilName === "ahu") {
        // The authored path AS its full address, verbatim — a nested open already carries its whole
        // path from the carrier root (canon); the frame never composes it against an enclosing slot.
        frame.slotPath = (groups[1] ?? "").trim();
      }
      stack.push(frame);
      cursor = end;
      continue;
    }

    if (eventType === "close") {
      let i = stack.length - 1;
      while (i >= 0 && stack[i]!.sigilName !== sigilName) i--;
      if (i < 0) {
        // RECOVER (water): an orphan close with no matching open — contain it as a graded Error node
        // carrying the verbatim span, instead of silently dropping it.
        top().push(errorNode(pos, raw, raw, "orphan-close:" + sigilName, "water", 2));
        cursor = end;
        continue;
      }
      // RECOVER (repaired): frames between the match and the top got force-closed by this close — a
      // mis-nest. Close them, but mark each recovered + record, never silently.
      while (stack.length - 1 > i) {
        top().push(markRecovered(closeFrame(stack.pop()!, memeUri, grammar), "repaired", 9, "mis-nest"));
      }
      const frame = stack.pop()!;
      top().push(closeFrame(frame, memeUri, grammar));
      cursor = end;
      continue;
    }

    // leaf or pragma
    const leaf = makeLeaf(sigilName, eventType, pos, raw, groups, memeUri, grammar);
    // RECOVER (missing): the generic catch-all recognized an unmatched sharktooth — a known sigil in a
    // novel param shape (`<<~ aperture(0->20)>>`) or an unknown word. Grade it the PARTIAL rung
    // (recognized sigil, params best-effort) instead of dropping to water.
    if (evt.unclosed) markRecovered(leaf, "missing", 13, "unclosed-sigil", sigilName);
    else if (evt.generic) markRecovered(leaf, "missing", 13, "partial-form:" + sigilName, sigilName);
    top().push(leaf);
    cursor = end;
  }

  if (sourceText && cursor < sourceText.length) {
    const span = sourceText.slice(cursor);
    if (span.trim()) top().push({ kind: "Text", pos: cursor, raw: span, content: span } as TextNode);
  }

  while (stack.length > 0) {
    const frame = stack.pop()!;
    // RECOVER: an unclosed frame at EOF — force-close it, but mark recovered + record (never a
    // silent "confidently-incorrect tree"). The sigil MAY self-declare its posture via `recoverAs`:
    // "water" (inert, standing 2) vs the default "repaired" (recovered, standing 9). The structure never breaks.
    const declared = grammar?.sigils.find((s) => s.name === frame.sigilName)?.recoverAs;
    const recoveredAs = declared ?? "repaired";
    root.push(markRecovered(
      closeFrame(frame, memeUri, grammar), recoveredAs, recoveredAs === "water" ? 2 : 9,
      "unclosed-frame", frame.sigilName,
    ));
  }

  return root;
}
