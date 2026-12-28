/*\
title: lar:///ha.ka.ba/lararium/tw5/wikirules/lar-sigil
type: application/javascript
module-type: wikirule
\*/
/**
 * lar-sigil — unified TW5 wikirule (block + inline) for all `<<~ …>>` sigil
 * forms. Block forms (container ahu, container pranala, generic-with-closer)
 * are claimed at block parse phase. Leaf inline forms (aka, kahea, loulou,
 * pranala-inline, ahu/kau invocation) are claimed at inline phase.
 *
 * Dispatch model:
 *   All compound + simple sigils → ~ dispatcher (name=SIGIL, args=ARGS, each named value by its own name)
 *   pranala block/inline         → ~pranala directly (keyword args: from/to/slot/…)
 *   generic block-with-closer    → text literal pass-through
 *
 * Child-slot detection (ahu, kau, future) uses grammarChildSlotNames() —
 * no sigil names hardcoded here beyond what the grammar registry supplies.
 */

import { getGrammar } from "../grammar-cache.js";
import type { GrammarRules } from "../meme-ast/types.js";
import { SLOT_PATH_SRC, SLOT_SEGMENT_SRC } from "../meme-ast/ahu-scan.js";
import { readSigilAttrs } from "../sigil-attrs.js";
import { grammarHeadsOf } from "../grammar-heads.js";
import type { SigilAttr } from "../sigil-attrs.js";
import { CARRIER_TYPE } from "@lararium/mesh/carrier-type";
import { severityOfRung } from "../meme-ast/diagnostics.js";
import type { RecoveryRung } from "../meme-ast/diagnostics.js";
import {
  ParseTreeNode,
  ParseTreeAttribute,
  WikiParser,
  RuleInstance,
  matchCompoundSigilAt,
  indexOfSigilOpen,
  grammarChildSlotNames,
  matchPranalaOpenAt,
  findCloseEnd,
  closerHoldsLineLaw,
  findGenericOpenAt,
  buildClosers,
  grammarInlineSigils,
  attrToTree,
} from "./lar-sigil-shared.js";

/**
 * The English `fragment` opener: ``<<fragment slot=`#/a` to=`lar:///x`?>>``, its rooted slot path the
 * scanner's one spelling. The named values are captured whole and handed on as the call's argument run,
 * where the one attribute reader names them, exactly as for ``<<~ ahu slot=`#/a`>>``.
 */
const FRAGMENT_OPEN_RE = new RegExp(`^<<fragment\\s+(slot=\`${SLOT_PATH_SRC}\`(?:\\s+to=\`[^\`\\n]*\`)?)\\s*>>`);
/** A ticked `slot=` value, for the render pass's graceful read of a bare `#name`. */
const SLOT_VALUE_RE = /(\bslot=`)([^`]*)`/;
/** A slot written bare (`#name`), for the render pass's graceful read. */
const BARE_SLOT_RE = new RegExp(`^#${SLOT_SEGMENT_SRC}(?:\\/${SLOT_SEGMENT_SRC})*$`);

export const name  = "lar-sigil";
export const types = { block: true, inline: true };

export function init(this: RuleInstance, parser: WikiParser): void {
  this.parser = parser;
}

/**
 * ── A BLOCK SIGIL ENDS ITS LINE ────────────────────────────────────────────────────────────────
 * TiddlyWiki splits `<<m>>` by where the call's `>>` falls: alone on its line (`\r?\n` or the end of
 * the source follows) it is `macrocallblock`; with anything after it — `<<m>>;abc`, `<<m>>* item`,
 * `<<a>> <<b>>`, even one trailing space — the line is a paragraph holding `macrocallinline` and then
 * text. The core instantiates each rule once per phase and marks it (`this.is.block` / `this.is.inline`),
 * so this rule asks the SAME question in its block phase: every claim — the fragment, pranala, compound
 * and generic forms alike — stands only when its opener's `>>` ends the line. A claim that fails the
 * test declines, and the inline phase, which has no such condition, takes the sigil inside the paragraph
 * with the text after it; the diagnostic floor (`sigil-trailing-text`, meme-ast) leaves its receipt.
 *
 * A closer-bearing pair (`ahu` …) answers to BOTH its ends. Stock TW5 has no closer-bearing block call
 * to measure against, so the ruling reads the same law at each end: the block form stands when the
 * CLOSER's `>>` ends a line AND the opener's `>>` ends its line — or the pair opens and closes on one
 * line, where the closer's `>>` ends it. An opener with text after its `>>` is no block opener (its
 * body begins at that same `>>`), so the pair reads inline. A pair whose OPENER ends its line but whose
 * closer leaves text behind does not pair: the opener stands alone as a block and the lines after it,
 * the closer's line among them, read as ordinary text — the tree-sitter grammar's reading too.
 */
const LINE_END_RE = /\r?\n|$/y;
function endsLine(source: string, at: number): boolean {
  LINE_END_RE.lastIndex = at;
  return LINE_END_RE.test(source);
}

// TW5's evalGlobal injects `$tw` as a direct parameter into module code; in the Node VM sandbox
// globalThis is the empty context, so the injected variable is the only reachable spelling.
declare const $tw: {
  utils?: { parseMacroInvocationAsTransclusion?: (source: string, pos: number) => ParseTreeNode | null };
} | undefined;

/**
 * One sigil parameter as the parse tree carries it.
 *
 * ── ALL FIVE VALUE KINDS ARRIVE AS THEMSELVES ───────────────────────────────────────────────────
 * A `macro` value — `name=<<something>>` — needs a PARSE, not a copy. Handing over its source text
 * cost more than the flattening it looked like: measured against the vendored core,
 * `<<nprobe alpha=<<greeting>> >>` renders `N=Aloha`, while the sigil form rendered
 * `A=&lt;&lt;greeting` and spilled the leftover `>>` into the page.
 *
 * The node comes from core's OWN `parseMacroInvocationAsTransclusion`, so the shape stays the
 * parser's to define and cannot drift from what every other call site receives. Where that reader is
 * out of reach — a parse driven outside the VM — or where it declines the text, the value falls back
 * to its string, because a parse must not break badly (#/graceful-parsing).
 */
function attrNodeOf(a: SigilAttr): ParseTreeAttribute {
  switch (a.kind) {
    case "indirect":    return { type: "indirect",    textReference: a.value.replace(/^\{\{|\}\}$/g, "") };
    case "filtered":    return { type: "filtered",    filter: a.value.replace(/^\{\{\{|\}\}\}$/g, "") };
    case "substituted": return { type: "substituted", rawValue: a.value };
    case "macro": {
      const parse = typeof $tw !== "undefined" ? $tw?.utils?.parseMacroInvocationAsTransclusion : undefined;
      const node  = parse ? parse(a.value, 0) : null;
      return node ? { type: "macro", value: node } : { type: "string", value: a.value };
    }
    default:            return { type: "string",      value: a.value };
  }
}

/** The words the rule looks for, read off one grammar. */
function readWords(grammar: GrammarRules | null) {
  const named = (holds: (rule: { readonly kind?: string; readonly flow?: string }) => boolean): Set<string> => new Set((grammar?.sigils ?? []).filter(holds).map((s) => s.name));
  return {
    closers:         buildClosers(grammar),
    inlineSigils:    grammarInlineSigils(grammar),
    childSlotNames:  grammarChildSlotNames(grammar),
    // THE ONE DOOR — which heads the shelf registers, off the grammar the cache already holds.
    registeredHeads: grammarHeadsOf(grammar),
    // Pragma-kind heads alone answer to the `<<~!` spelling (waiho/const's own carrier-scoped form
    // rides a separate `lar-pragma-pattern` at the scan+build layer, never this compound dispatch).
    pragmaKindNames: named((s) => s.kind === "pragma" || s.kind === "pragma-alias"),
    // BLOCK-ONLY heads (`lar-flow: block` on the sigil tiddler) hold the line law in the inline phase too,
    // so the render pairs exactly what the decomposer cuts (scanAhu) and tree-sitter pairs.
    blockFlow:       named((s) => s.flow === "block"),
    names:           named(() => true),
  };
}
/** One reading per grammar: `getGrammar` hands back the same object until a grammar tiddler moves, and the parser asks here at every search. */
const wordsRead = new WeakMap<object, ReturnType<typeof readWords>>();
const NO_GRAMMAR = {};
function wordsOf(grammar: GrammarRules | null): ReturnType<typeof readWords> {
  const key = grammar ?? NO_GRAMMAR;
  let words = wordsRead.get(key);
  if (words === undefined) wordsRead.set(key, words = readWords(grammar));
  return words;
}

export function findNextMatch(this: RuleInstance, startPos: number): number | undefined {
  const source         = this.parser!.source;
  const { closers, inlineSigils, childSlotNames, registeredHeads, pragmaKindNames, blockFlow, names } = wordsOf(getGrammar());
  const blockPhase = !!this.is?.block;
  /**
   * The verdict on one claim, in the block phase: `decline` when the opener leaves text on its line (and
   * no closer ends that same line), `pair` when the opener's `>>` ends its line (or the pair shares the
   * closer's line) and the closer's `>>` ends a line, `lone` when the opener ends its line but the pair
   * does not stand — the opener alone, since declining would hand the line to stock TW5's macrocall
   * block, which reads `<<~` as a macro named `~`. The inline phase pairs as before, save a block-only
   * head (`lar-flow: block`), which holds the line law there too.
   */
  const verdict = (openEnd: number, closeStart: number, closeEnd: number | null, head?: string): "decline" | "pair" | "lone" => {
    if (!blockPhase) {
      if (closeEnd === null) return "lone";
      if (head === undefined || !blockFlow.has(head)) return "pair";
      const law = endsLine(source, closeEnd) && (endsLine(source, openEnd) || !source.slice(openEnd, closeStart).includes("\n"));
      return law ? "pair" : "lone";
    }
    if (closeEnd !== null && endsLine(source, closeEnd) && !source.slice(openEnd, closeStart).includes("\n")) return "pair";
    if (!endsLine(source, openEnd)) return "decline";
    return closeEnd !== null && endsLine(source, closeEnd) ? "pair" : "lone";
  };
  let pos = indexOfSigilOpen(source, startPos);
  while (pos >= 0) {
    // English `fragment` shares the child-slot intent backend with `ahu`. Rendering uses that
    // shared shape; carrier decomposition retains the authored worksite spelling for projection.
    if (source.startsWith("<<fragment", pos)) {
      const open = FRAGMENT_OPEN_RE.exec(source.slice(pos));
      if (open) {
        const openEnd = pos + open[0].length;
        // The English closer holds the same line law as every block-only head's (`lar-flow: block`).
        let close = source.indexOf("<</fragment>>", openEnd);
        while (close >= 0 && !closerHoldsLineLaw(source, openEnd, close, close + "<</fragment>>".length)) {
          close = source.indexOf("<</fragment>>", close + 1);
        }
        const v = verdict(openEnd, close, close >= 0 ? close + "<</fragment>>".length : null, "fragment");
        if (v === "decline") {
          pos = indexOfSigilOpen(source, pos + 3);
          continue;
        }
        const paired = v === "pair";
        this.matchPos = pos;
        this.matchEnd = paired ? close + "<</fragment>>".length : openEnd;
        const bodyEnd = paired ? close : this.matchEnd;
        this.attrs = { __compound__: "ahu", p1: open[1]!, __body__: source.slice(pos + open[0].length, bodyEnd),
          __verbatim__: source.slice(pos, pos + open[0].length) };
        return pos;
      }
    }
    // pranala: its pair is TYPED — `from=` is where the edge stands and `to=` where it points, and
    // the block form carries a body. `matchPranalaOpenAt` reads the call through the one attribute
    // reader and hands back both ends by name, so the edge never reads backwards.
    const pranala = matchPranalaOpenAt(source, pos);
    if (pranala) {
      const closeEnd = findCloseEnd(source, "pranala", pranala.end);
      const closeStart = closeEnd !== null ? source.lastIndexOf("<<~/pranala", closeEnd) : -1;
      const v = verdict(pranala.end, closeStart, closeEnd);
      if (v === "decline") {
        pos = indexOfSigilOpen(source, pos + 3);
        continue;
      }
      if (v === "pair" && closeEnd !== null) {
        const closeTagStart = closeStart;
        const body = source.slice(pranala.end, closeTagStart);
        this.matchPos = pos;
        this.matchEnd = closeEnd;
        this.attrs    = {
          __pranala_block__: "true",
          ...(pranala.slot ? { slot: pranala.slot } : {}),
          from: pranala.from,
          to:   pranala.to,
          body,
          ...pranala.attrs,
        };
        return pos;
      }
      this.matchPos = pos;
      this.matchEnd = pranala.end;
      this.attrs    = {
        __sigil__: "pranala",
        ...(pranala.slot ? { slot: pranala.slot } : {}),
        from: pranala.from,
        to:   pranala.to,
        ...pranala.attrs,
      };
      return pos;
    }

    // Compound sigil: <<~ WORD1 [child-slot WORD2] ARGS>>
    // Handles: <<~ kahea ahu #slot>>, <<~ ahu #slot>>…<<~/ahu>>,
    //          <<~ kahea lar:///uri>>, <<~ loulou lar:///uri>>, <<~ kau …>>
    let compound = matchCompoundSigilAt(source, pos, childSlotNames, pragmaKindNames);
    if (compound) {
      // `ahu` anchors a bare `#name` at the same slot a rooted `#/name` names — the loop's
      // graceful-read ruling (weave carries it too): the two spellings read as one address, never
      // two. Normalized HERE, for this render pass alone — the authored bytes on disk move only
      // through `lares meme normalize`'s own child-slot-roots clause, never silently through a
      // render.
      const slotValue = SLOT_VALUE_RE.exec(compound.p1);
      if ((compound.name === "ahu" || compound.name.endsWith("~ahu")) &&
          slotValue && BARE_SLOT_RE.test(slotValue[2]!)) {
        compound = { ...compound, p1: compound.p1.replace(SLOT_VALUE_RE, (_m, k: string, v: string) => `${k}#/${v.slice(1)}\``) };
      }
      // ── A DECLARED CLOSER CLOSES ────────────────────────────────────────────────────────────────
      // The matcher reports the STRUCTURAL close key — a child slot or a compound head — because
      // those it can read off the call's own shape. Every OTHER block sigil declares its closer on
      // the shelf, and `buildClosers` has already merged all of them into the map one line above.
      // Reading `closeKey` alone attempted a body capture on three sigils out of thirty-one; the
      // registry answers for the rest, and the matcher keeps its own narrow contract.
      const closeKey = compound.closeKey ?? (closers[compound.name] ? compound.name : null);
      if (closeKey) {
        const closeEnd = findCloseEnd(source, closeKey, compound.end, closers, blockFlow.has(closeKey));
        const closeTagStart = closeEnd !== null ? source.lastIndexOf(`<<~/${closeKey}`, closeEnd) : -1;
        const v = verdict(compound.end, closeTagStart, closeEnd, closeKey);
        if (v === "decline") {
          pos = indexOfSigilOpen(source, pos + 3);
          continue;
        }
        if (v === "pair" && closeEnd !== null) {
          const body = source.slice(compound.end, closeTagStart);
          this.matchPos = pos;
          this.matchEnd = closeEnd;
          this.attrs    = { __compound__: compound.name, __body__: body, p1: compound.p1,
                            __verbatim__: source.slice(pos, compound.end) };
          return pos;
        }
      }
      if (!closeKey && verdict(compound.end, -1, null) === "decline") {
        pos = indexOfSigilOpen(source, pos + 3);
        continue;
      }
      this.matchPos = pos;
      this.matchEnd = compound.end;
      this.attrs    = { __compound__: compound.name, p1: compound.p1,
                        __verbatim__: source.slice(pos, compound.end) };
      return pos;
    }

    // Generic fallback: covers <<~WORD>> (no-space), control chars (<<^ code="&#x0001;">>),
    // and any form compound did not claim. Well-formed HUD sigils never reach here.
    // pranala guard: matchPranalaOpenAt already claimed pranala forms above; guard
    // prevents a bare <<~ pranala>> (no arrow) from silently becoming a literal block.
    const generic = findGenericOpenAt(source, pos);
    if (generic) {
      // ── THE TIGHT FORM BELONGS TO TIDDLYWIKI ────────────────────────────────────────────────────
      // `<<~name …>>` IS a macrocall to a macro named `~name`, and the host parses it natively. This
      // rule exists for the SPACED form, which the host cannot read at all. Measured in a bare wiki
      // with no plugin: tight-and-defined renders its definition, spaced-and-defined renders nothing.
      //
      // The fallback below still claims a tight call, and rightly — measured in the same bare wiki, a
      // tight call to an UNDEFINED macro VANISHES, text and all, and this house never drops a
      // reader's source. So the two cases part on one fact the grammar now carries: where the shelf
      // REGISTERS the head, the host runs it; where it does not, the floor catches what the host
      // would swallow.
      if (!generic.spaced && generic.sigil && registeredHeads.has(generic.sigil)) return undefined;
      let genericCloseEnd: number | null = null;
      if (generic.sigil && closers[generic.sigil] && generic.sigil !== "pranala") {
        genericCloseEnd = findCloseEnd(source, generic.sigil, generic.end, closers);
      }
      const genericClose = genericCloseEnd;
      const genericVerdict = verdict(generic.end,
        genericClose !== null ? source.lastIndexOf(`<<~/${generic.sigil}`, genericClose) : -1, genericClose);
      if (genericVerdict === "decline") {
        pos = indexOfSigilOpen(source, pos + 3);
        continue;
      }
      if (genericVerdict === "pair" && genericClose !== null) {
        this.matchPos = pos;
        this.matchEnd = genericClose;
        this.attrs    = { __literal__: source.slice(pos, genericClose) };
        return pos;
      }
      if (generic.sigil && inlineSigils.has(generic.sigil)) {
        this.matchPos = pos;
        this.matchEnd = generic.end;
        this.attrs    = { __sigil__: generic.sigil };
        return pos;
      }
      // GRADIENT (graceful-parsing): a sharktooth form no specific rule rendered. A sigil REGISTERED in
      // the grammar but not render-matched — the metadata/HUD-frame sigils (lares/confidence/hud/ward/
      // oracle/syad) — renders as PLAIN literal text ("just as it appears" in chat). Only a TRULY unknown
      // form degrades to a graded marker (partial = recognized word/novel shape · water = no word).
      this.matchPos = pos;
      this.matchEnd = generic.end;
      const known = !!generic.sigil && names.has(generic.sigil);
      this.attrs = known
        ? { __literal__: source.slice(pos, generic.end) }
        : { __literal__: source.slice(pos, generic.end), __degraded__: generic.sigil ? "partial" : "water" };
      return pos;
    }
    pos = indexOfSigilOpen(source, pos + 3);
  }
  return undefined;
}

export function parse(this: RuleInstance): ParseTreeNode[] {
  const parser = this.parser!;
  parser.pos = this.matchEnd!;
  const attrs = { ...(this.attrs ?? {}) };

  if ("__degraded__" in attrs) {
    // The gradient made VISIBLE in the live wiki: a degraded sigil renders as a marked span (partial /
    // water) carrying its verbatim text — never silently dropped, never a crash. Styled via
    // $:/tags/Stylesheet so a pasted-and-saved turn shows its parse grade instead of a silent literal.
    const grade   = attrs["__degraded__"]!;
    const literal = attrs["__literal__"] ?? "";
    const from    = this.matchPos ?? 0;
    const to      = this.matchEnd ?? from + literal.length;
    // The render plane showed the damage while the filter and the gate stayed blind to it, so the rule
    // leaves the same receipt every other recovery leaves: a span nobody has to look at the DOM to find.
    parser.addDiagnostic?.({
      from,
      to,
      severity: severityOfRung(grade as RecoveryRung),
      source:   CARRIER_TYPE,
      code:     `unrecognized-sigil-${grade}`,
      message:  `The sigil form recovered as ${grade}, and its text stands verbatim`,
    });
    return [{
      type: "element",
      tag: "span",
      isRecovered: true,
      attributes: {
        class: { type: "string", value: `lar-sigil-degraded lar-sigil-${grade}` },
        title: { type: "string", value: `memetic-wikitext: ${grade} parse — unrecognized sigil form (verbatim preserved)` },
      },
      children: [{ type: "text", text: literal }],
    } as unknown as ParseTreeNode];
  }
  if ("__literal__" in attrs) {
    return [{ type: "text", text: attrs["__literal__"]! }];
  }

  // Compound sigil: <<~ WORD1 [child-slot WORD2] ARGS>>
  // Live wiki parent tiddlers hold <<~ kahea ahu #slot>> (space form, HUD-readable).
  // The deserializer cuts a carrier's block bodies into section tiddlers; a page nobody cut still
  // holds them in its own text, so an `ahu` body rides on to its widget, which draws it.
  if ("__compound__" in attrs) {
    const dispatchName = attrs["__compound__"]!;
    const verbatim     = attrs["__verbatim__"] ?? "";
    const body         = attrs["__body__"];
    delete attrs["__compound__"];
    delete attrs["__body__"];
    delete attrs["__verbatim__"];
    // ── THE NODE THE PARSER ITSELF EMITS ──────────────────────────────────────────────────────────
    // TiddlyWiki parses `<<name …>>` to a TRANSCLUDE carrying `$variable`
    // (`parseMacroInvocationAsTransclusion`). The `macrocall` widget reads its
    // name from `parseTreeNode.name` — a node FIELD — or a `$name` attribute:
    //
    //     this.macroName = this.parseTreeNode.name || this.getAttribute("$name")
    //
    // A node carrying `$variable` and a plain `name` ATTRIBUTE satisfies neither, so the widget
    // resolved no macro and rendered NOTHING. Every spaced sigil in this corpus went to the page as
    // the empty string, silently, and no vector asked.
    // ── THE GRADIENT'S FLOOR RIDES AS THE TRANSCLUDE'S OWN FALLBACK ───────────────────────────────
    // TiddlyWiki renders a transclude's CHILDREN where the target resolves to nothing. So a sigil
    // whose procedure this wiki has never seen puts its own text on the page instead of vanishing —
    // the mechanism is the parser's, not a second one bolted beside it.
    // ── EVERY VALUE IS NAMED ──────────────────────────────────────────────────────────────────────
    // Since the kupono cut a call writes ``name=`value` `` for every value, so no positional slot is
    // left to fill: the dispatcher's `p1 … p5` burned, and the rule hands each named value to the
    // definition's own parameter of that name.
    // ── THE RULE NAMES ITS TARGET ─────────────────────────────────────────────────────────────────
    // TiddlyWiki hands a procedure only the parameters it DECLARES, so a generic forwarder cannot
    // pass `hud=` to a callee whose signature it has never seen — and every named parameter a sigil
    // carried reached nothing. The rule already knows the target at parse time, so it names the
    // target and hands over everything the call carried.
    //
    // The gradient is untouched: a transclude renders its CHILDREN where the target resolves to
    // nothing, which is the very floor the dispatcher stood on. The dispatcher itself stays — it
    // answers INDIRECT dispatch, where a definition hands down a name it was given.
    const run   = attrs["p1"] ?? "";
    const macroAttrs: Record<string, ParseTreeAttribute> = {
      "$variable": { type: "string", value: `~${dispatchName}` },
      "args":      { type: "string", value: run },
      "src":       { type: "string", value: verbatim },
    };
    // ── TWO SIGILS CARRY A BODY ───────────────────────────────────────────────────────────────────
    // hana (and its English alias `task`, which this rule's own compound matcher reports by its
    // literal name) holds a FOREIGN grammar the host hands forward untouched (guest-grammar.mem
    // #/hana-worksite): the `~hana` widget reads it as `body`, beside `grammar`. A section's words
    // rest in its own tiddler once the deserializer cut the carrier; a page nobody cut hands them to
    // the `~ahu` widget the same way, which draws them where no section tiddler stands.
    if ((dispatchName === "hana" || dispatchName === "task" || dispatchName === "ahu") && body !== undefined && body.trim() !== "") {
      macroAttrs["body"] = { type: "string", value: body };
    }
    // A NAME WINS ITS OWN SLOT. Written last, so a call carrying `args=` or `src=` reaches the
    // definition's own parameter rather than the rule's bookkeeping.
    for (const a of readSigilAttrs(run)) macroAttrs[a.name] = attrNodeOf(a);
    return [{ type: "transclude", attributes: macroAttrs,
      children: [{ type: "text", text: verbatim }] }];
  }

  if ("__pranala_block__" in attrs) {
    delete attrs["__pranala_block__"];
    const body = attrs["body"] ?? "";
    const macroAttrs: Record<string, { type: "string"; value: string }> = {
      "$variable": { type: "string", value: "~pranala" },
      "from":      { type: "string", value: attrs["from"] ?? "" },
      "to":        { type: "string", value: attrs["to"]   ?? "" },
      "body":      { type: "string", value: body },
    };
    if (attrs["slot"])   macroAttrs["slot"]   = { type: "string", value: attrs["slot"]! };
    if (attrs["family"]) macroAttrs["family"] = { type: "string", value: attrs["family"]! };
    if (attrs["role"])   macroAttrs["role"]   = { type: "string", value: attrs["role"]! };
    return [{ type: "transclude", attributes: macroAttrs, children: [] }];
  }

  if ("__sigil__" in attrs) {
    const sigilType = attrs["__sigil__"]!;
    delete attrs["__sigil__"];

    if (sigilType === "pranala") {
      const macroAttrs: Record<string, { type: "string"; value: string }> = {
        "$variable": { type: "string", value: "~pranala" },
        "from":      { type: "string", value: attrs["from"] ?? "" },
        "to":        { type: "string", value: attrs["to"]   ?? "" },
      };
      if (attrs["slot"])   macroAttrs["slot"]   = { type: "string", value: attrs["slot"]! };
      if (attrs["family"]) macroAttrs["family"] = { type: "string", value: attrs["family"]! };
      if (attrs["role"])   macroAttrs["role"]   = { type: "string", value: attrs["role"]! };
      return [{ type: "transclude", attributes: macroAttrs, children: [] }];
    }
    // Grammar-registered inline sigil (edge/edge-sugar from operator tiddlers).
    return [{
      type:       sigilType,
      attributes: attrToTree(attrs),
      children:   [],
    }];
  }

  return [{ type: "text", text: "" }];
}
