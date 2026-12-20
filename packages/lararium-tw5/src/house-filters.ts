/**
 * house-filters — the house's named filters (`[lares.law[]]`, `[lares.law.pins[]]`, `[lares.course[open]]`, `[lares.stage[state]]`)
 * stand as `\function` definitions in ONE carrier, and a filter reaches them through the whole bag stack.
 *
 * TiddlyWiki resolves a user function as a filter operator only where the name holds a period (`filters/unknown.js`), so
 * the house names carry the `lares.` stem. A function reaches a filter through a widget whose variables hold it. This module
 * builds that widget from the carrier's text as the reader's stack seats it: the topmost layer the reader may read that holds
 * the carrier's title answers (TiddlyWiki's own cascade), a working layer's above canon's, the `\function` blocks lifted out of
 * it and parsed once per reader's view. MUTABILITY AT THE ROOT (comms-ux-enacts fork 16): a spirit or an operator re-seats a
 * house function by seating the carrier above, as it re-seats any carrier; no fence keeps the seam to canon. The widget reads
 * the carrier's title alone, never the wiki's `$:/tags/Global` imports, so a function defined at any other title reaches the
 * house's filters only where the carrier names it. Each house name reads from the carrier where it parses (the `\function`
 * form, one-line or multi-line, or the `function` sigil) and from the floor where it does not, name by name; a `lares.`
 * function the carrier adds beyond the house set rides beside them. A filter that names a `lares.` operator nothing resolves
 * (no house function, no function the carrier adds, no filter operator module the wiki itself registers) refuses by name,
 * never falling through to TiddlyWiki's field operator. The operator modules count only as the wiki's module registry holds
 * them (`registeredHouseOperatorsOf`): a wiki booted on a house skin cut before `filters/stream` holds no `lares.heads`, and
 * names no list declares stand in for the module.
 *
 * Meme: lar:///ha.ka.ba/lares/api/filters
 */

import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { type CompositeStore } from "@lararium/mesh/composite-store";

/** The one canon carrier that defines the house's functions. */
export const HOUSE_FILTERS_TITLE = "lar:///ha.ka.ba/lares/api/filters";

/** The stem every house function name opens with. */
export const HOUSE_FUNCTION_STEM = "lares.";
/**
 * The house's filter operator MODULES the house skin ships (`filters/stream`): operators in their own right, which TiddlyWiki
 * reads before any function of the same name. A layer re-seats one by seating a module tiddler at its title. This list only
 * names the cure: a filter reaches one where the wiki registers it (`registeredHouseOperatorsOf`), never by this list.
 */
export const HOUSE_OPERATOR_NAMES: readonly string[] = ["lares.heads", "lares.inbox", "lares.clues", "lares.living-lanes", "lares.owed"];

/** The module that ships each house operator module, for the refusal's words. */
const HOUSE_OPERATOR_MODULE = "lar:///ha.ka.ba/lararium/tw5/filters/stream";

/** A wiki whose filter operator registry reads (TiddlyWiki's `getFilterOperators`, every `filteroperator` module it loaded). */
interface OperatorWiki { getFilterOperators?(): Record<string, unknown> }

/**
 * The `lares.` filter operators the wiki's module registry holds: what TiddlyWiki itself dispatches to, read from the wiki and
 * never from prose or a declared list. Empty where the wiki reads no registry.
 */
export function registeredHouseOperatorsOf(wiki: OperatorWiki): string[] {
  let ops: Record<string, unknown> | undefined;
  try { ops = typeof wiki.getFilterOperators === "function" ? wiki.getFilterOperators() : undefined; } catch { ops = undefined; }
  return Object.keys(ops ?? {}).filter((name) => name.startsWith(HOUSE_FUNCTION_STEM) && typeof ops![name] === "function").sort();
}

/** The house's function names, in the carrier's order: the `lares.` set, then the compass (`lar.bearing`, `lar.ha`, `lar.ka`, `lar.ba`), which reads a lar: title's bearing and its terms from the title alone; then the address (`lar` prints one, `lar.form` names a word's form, `lar.address` speaks a title from another wiki, named by its word or its whole address). */
export const HOUSE_FUNCTION_NAMES: readonly string[] = ["lares.law.pins", "lares.law", "lares.road", "lares.mentions.whole", "lares.mentions.by", "lares.mentions", "lares.course.text-uncited", "lares.course.uncited", "lares.course.standing", "lares.course", "lares.waves", "lares.attractors", "lares.stage", "lares.broken", "lares.unreached", "lar.bearing", "lar.ha", "lar.ka", "lar.ba", "lar", "lar.form.rules", "lar.form", "lar.root.shape", "lar.address.at", "lar.address.rules", "lar.address"];

/**
 * THE FLOOR: the carrier's `\function` blocks as the source carries them, read only where no layer the reader reads holds the
 * carrier (a vessel founded on a floor snapshot cut before the carrier landed), and name by name where the seated carrier drops
 * a house name. A test welds it to the canon carrier byte for byte.
 */
export const HOUSE_FILTERS_FLOOR = String.raw`\function lares.law.pins()
[subfilter{$:/config/lares/law/pins}] :intersection[lares.law[]]
\end

\function lares.law()
[subfilter{$:/config/lares/law/pins}] =[prefix[lar:///ha.ka.ba/]regexp[^lar:///ha\.ka\.ba/(\w|-)+/api/]!regexp[#]sort[title]] +[unique[]] :filter[regexp[^lar:///ha\.ka\.ba/(\w|-)+/api/]!regexp[#]] :filter[get[$origin-bag]regexp[^lar:///ha\.ka\.ba/bags/(floor|lares|lararium)$]] :filter[regexp[^lar:///\S+$]]
\end

\function lares.road(state)
[tag[stage/road]] :filter[tags[]removeprefix[road/state/]match<state>]
\end

\function lares.mentions.whole(t)
[<t>escaperegexp[]addsuffix[(?:\.(?!\w|-)|#/|(?!(?:-|\.|/|#))\W|$)]]
\end

\function lares.mentions.by(pattern,t)
[all[tiddlers]!match<t>search:text:literal,casesensitive<t>regexp:text<pattern>] :filter[<currentTiddler>removeprefix<t>prefix[#/]then[no]else[yes]match[yes]]
\end

\function lares.mentions(t)
[lares.mentions.whole<t>] :map:flat[lares.mentions.by<currentTiddler>,<t>] :filter[!is[blank]]
\end

\function lares.course.text-uncited(t)
[lares.mentions<t>prefix[lar:///ha.ka.ba/memory/]] +[count[]match[0]]
\end

\function lares.course.uncited(t)
[<t>backlinks[]prefix[lar:///ha.ka.ba/memory/]!match<t>] :filter[<currentTiddler>removeprefix<t>prefix[#/]then[no]else[yes]match[yes]] +[count[]match[0]] :filter[lares.course.text-uncited<t>]
\end

\function lares.course.standing(t)
[<t>!has[proof]then[open]] :else[<t>get[proof]trim[]is[blank]then[open]] :else[lares.course.uncited<t>then[closed ash-ready]else[closed]enlist-input[]]
\end

\function lares.course(standing)
[tag[stage/course]!regexp[#]] :filter[lares.course.standing<currentTiddler>match<standing>]
\end

\function lares.waves()
[tag[stage/wave]]
\end

\function lares.attractors()
[[discordian-catmas]] [[pattern-integrities]] [[practices]]
+[addprefix[lar:///ha.ka.ba/memory/reference/]]
:filter[is[tiddler]]
\end

\function lares.stage(name)
[prefix[lar:///ha.ka.ba/memory/]] :filter[<currentTiddler>removeprefix[lar:///ha.ka.ba/memory/]removeprefix<name>removeprefix[/]]
\end

\function lares.broken()
[prefix[lar:///ha.ka.ba/memory/]lar-refs:out[]prefix[lar:///ha.ka.ba/memory/]] :filter[is[missing]]
\end

\function lares.unreached()
[prefix[lar:///ha.ka.ba/memory/]!regexp[#]lar-refs:unreached[]]
\end

\function lar.bearing()
[removeprefix[lar:///]split[/]first[]split[#]first[]split[@]first[]] :filter[split[.]count[]match[3]] :filter[split[.]!is[blank]count[]match[3]]
\end

\function lar.ha()
[lar.bearing[]split[.]nth[1]]
\end

\function lar.ka()
[lar.bearing[]split[.]nth[2]]
\end

\function lar.ba()
[lar.bearing[]split[.]nth[3]]
\end

\function lar(realm who wiki root path fragment)
[<realm>!is[blank]addsuffix[:]] =lar:// =[<who>!is[blank]addsuffix[@]] =[<wiki>] =/ =[<root>] =[<path>!is[blank]addprefix[/]] =[<fragment>!is[blank]addprefix[#]] +[join[]]
\end

\function lar.form.rules()
"[!regexp[^((\w|-)+:)?lar://]then[Plain]]"
"[!prefix[lar:]then[Realm]]"
"[split[/]nth[3]search:title:literal[:]then[Session]]"
"[split[/]nth[4]prefix[#]then[Title]]"
"[prefix[lar:///]then[Local]]"
"[then[Wiki]]"
\end

\function lar.form()
[all[]] :cascade[lar.form.rules[]]
\end

\function lar.root.shape()
"^lar:///[a-z0-9]+(-[a-z0-9]+)*(\.[a-z0-9]+(-[a-z0-9]+)*)*([/#@]|$)"
\end

\function lar.address.at()
[<wiki>suffix[/]] ~[<wiki>addprefix[lar://]addsuffix[/]]
\end

\function lar.address.rules()
"[all[]] :filter[<wiki>is[blank]]"
"[regexp<lar.root.shape>] +[removeprefix[lar:///]addprefix<lar.address.at>]"
"[encodeuricomponent[]search-replace:g:[%2F],[/]search-replace:g:[%24],[$]addprefix[#]addprefix<lar.address.at>]"
\end

\function lar.address(wiki)
[all[]] :cascade[lar.address.rules[]]
\end`;

/**
 * The function blocks a carrier's text defines, by name, each as one canonical multi-line `\function` block. Three spellings
 * parse: `\function name(params)` … `\end`, the one-line `\function name(params) body`, and the sigil
 * ``<<~ function name=`name(params)`>>body<<~/function>>`` (api/pono/function#/syntax). CRLF reads as LF.
 */
export function houseBlocksOf(text: string): Map<string, string> {
  const out = new Map<string, string>();
  const put = (name: string, params: string | undefined, body: string): void => {
    const trimmed = body.trim();
    if (trimmed !== "") out.set(name, `\\function ${name}${params ?? "()"}\n${trimmed}\n\\end`);
  };
  const source = text.replace(/\r\n?/g, "\n");
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const head = /^\\function[ \t]+([\w.-]+)[ \t]*(\([^)]*\))?[ \t]*(.*)$/.exec(lines[i]!);
    if (!head) continue;
    if (head[3] !== "") { put(head[1]!, head[2], head[3]!); continue; }
    const body: string[] = [];
    while (++i < lines.length && lines[i]!.trim() !== "\\end") body.push(lines[i]!);
    put(head[1]!, head[2], body.join("\n"));
  }
  for (const sigil of source.matchAll(/<<~[ \t]*function[ \t]+name=`([\w.-]+)(\([^)]*\))?`[^>]*>>([\s\S]*?)<<~\/function>>/g)) put(sigil[1]!, sigil[2], sigil[3]!);
  return out;
}

/** The `lares.` functions a carrier adds beyond the house set, in the carrier's order. */
function addedNamesOf(held: ReadonlyMap<string, string>): string[] {
  return [...held.keys()].filter((name) => name.startsWith(HOUSE_FUNCTION_STEM) && !HOUSE_FUNCTION_NAMES.includes(name));
}

/**
 * The pragma run a carrier's text yields: every house name, from the carrier where it parses and from the floor where it
 * does not, name by name; then each `lares.` function the carrier adds beyond the house set.
 */
export function functionPragmasOf(text: string): string {
  const held = houseBlocksOf(text);
  const floor = houseBlocksOf(HOUSE_FILTERS_FLOOR);
  return [...HOUSE_FUNCTION_NAMES.map((name) => held.get(name) ?? floor.get(name)!), ...addedNamesOf(held).map((name) => held.get(name)!)].join("\n\n");
}

/**
 * Every `lares.` operator a filter may name over a carrier's text: the house functions, the carrier's added ones, and the
 * operator modules the wiki registers (`registeredHouseOperatorsOf`), handed in by the caller that holds the wiki.
 */
export function houseNamesOf(text: string, registered: readonly string[] = []): string[] {
  return [...new Set([...HOUSE_FUNCTION_NAMES, ...addedNamesOf(houseBlocksOf(text)), ...registered])];
}

/** The house operators a filter names: each `lares.<name>[` operator, as written. */
const HOUSE_OPERATOR = /(?<![\w.\/:#-])(lares\.[\w.-]+)(?=\[)/g;

/** The lines that read and move the house skin a wiki boots on: the seed entry names whether a newer house skin waits. */
export const HOUSE_SKIN_CURE = "lares vessel floor status grain=seed";

/**
 * A filter naming a `lares.` operator nothing resolves refuses by name: TiddlyWiki would read it as a field name and answer the
 * whole store. `known` names what resolves (`houseNamesOf` the seated carrier and the wiki's registered operators); absent, the
 * house functions alone, since no operator module counts unless a wiki registers it. A house operator module the wiki lacks
 * names its cure: the wiki boots a house skin cut before the module, and the floor's seed entry names the newer skin.
 */
export function refuseUnknownHouseOperators(filter: string, known: readonly string[] = HOUSE_FUNCTION_NAMES): void {
  if (!filter.includes(HOUSE_FUNCTION_STEM)) return;
  for (const match of filter.matchAll(HOUSE_OPERATOR)) {
    const name = match[1]!;
    if (known.includes(name)) continue;
    if (HOUSE_OPERATOR_NAMES.includes(name)) {
      throw new VerbRefusal("house-filter-unknown", `house-filter-unknown: "${name}" names a house operator module (${HOUSE_OPERATOR_MODULE}) this wiki never registered: it boots a house skin cut before that module, so the filter refuses before it can read as a field name; cure: ${HOUSE_SKIN_CURE} (it names whether a seed carrying the module waits; the image's next boot follows one by itself, and a seed baked before the module carries none)`);
    }
    throw new VerbRefusal("house-filter-unknown", `house-filter-unknown: "${name}" names no house function or registered operator (${known.join(", ")}); the filter refuses before it can read as a field name; cure: lares get title=${HOUSE_FILTERS_TITLE} (the carrier's \\function blocks name what resolves)`);
  }
}

interface WikiLike { getTiddler(title: string): { fields: Record<string, unknown> } | undefined }

/** The bag a wiki record names (`$origin-bag`), or null for a record the engine itself holds (a shadow, a boot tiddler). */
const stampOf = (fields: Record<string, unknown> | undefined): string | null => {
  const stamp = fields?.["$origin-bag"];
  return typeof stamp === "string" && stamp !== "" ? stamp : null;
};

/** The carrier's text as the wiki's cascade answers it, whatever layer stamps it; the floor where the wiki holds none. */
export function filtersTextOfWiki(wiki: WikiLike): string {
  const text = wiki.getTiddler(HOUSE_FILTERS_TITLE)?.fields["text"];
  return typeof text === "string" && text !== "" ? text : HOUSE_FILTERS_FLOOR;
}

/**
 * The carrier's text as the reader's stack seats it: the wiki's own record (TiddlyWiki's cascade, its topmost layer) where the
 * reader reads the layer that stamps it; else the topmost store layer the reader reads that holds it, any layer; then the floor.
 */
export async function filtersText(composite: CompositeStore, wiki: WikiLike, mayRead: (bag: string | null) => Promise<boolean>): Promise<string> {
  const held = wiki.getTiddler(HOUSE_FILTERS_TITLE)?.fields;
  const live = held?.["text"];
  if (typeof live === "string" && live !== "" && (await mayRead(stampOf(held)))) return live;
  for (const bag of [...composite.layerIds].reverse()) {
    if (!(await mayRead(bag))) continue;
    const record = await composite.storeForBag(bag)?.get(HOUSE_FILTERS_TITLE);
    const text = record?.tiddler["text"];
    if (typeof text === "string" && text !== "" && !record?.meta?.deleted) return text;
  }
  return HOUSE_FILTERS_FLOOR;
}

interface WidgetLike { children?: WidgetLike[]; parentWidget?: { variables?: Record<string, { isFunctionDefinition?: boolean } | undefined> }; render(parent: unknown, next: null): void; makeFakeWidgetWithVariables(vars: Record<string, unknown>): unknown }
interface HouseWiki {
  parseText(type: string, text: string): unknown;
  makeWidget(parser: unknown, options: Record<string, unknown>): WidgetLike;
}

/**
 * The widget a house filter runs under: the pragmas rendered once over one text leaf (TiddlyWiki reads a function off the
 * widget's PARENT chain, so the deepest widget stands below every definition). Every house name must resolve as a function,
 * or the build refuses by name.
 */
export function houseWidgetOf(wiki: HouseWiki, document: { createElement(tag: string): unknown }, carrierText: string): unknown {
  const root = wiki.makeWidget(wiki.parseText("text/vnd.tiddlywiki", `${functionPragmasOf(carrierText)}\n\n.`), {});
  root.render(document.createElement("div"), null);
  let deepest = root;
  while (deepest.children && deepest.children.length > 0) deepest = deepest.children[0]!;
  for (const name of HOUSE_FUNCTION_NAMES) {
    if (!deepest.parentWidget?.variables?.[name]?.isFunctionDefinition) throw new VerbRefusal("house-filters-unresolved", `house-filters-unresolved: the house function "${name}" did not resolve; no filter runs without it`);
  }
  return deepest.makeFakeWidgetWithVariables({});
}

interface FilterWiki extends HouseWiki { filterTiddlers(filter: string, widget?: unknown, source?: unknown): string[] }

/**
 * A wiki whose every filter runs under the house widget, nested and indirect filters (`[subfilter{$:/y}]`) included, and refuses
 * an unknown `lares.` operator wherever it stands. It inherits the wiki, with filter caches of its own, so it never changes the wiki's.
 */
export function houseFilterWikiOf<W extends FilterWiki>(wiki: W, document: { createElement(tag: string): unknown }, carrierText: string): W {
  const view = Object.create(wiki) as W;
  const slots = view as unknown as Record<string, unknown>;
  slots["filterCache"] = Object.create(null);
  slots["filterCacheCount"] = 0;
  slots["caches"] = Object.create(null);
  slots["globalCache"] = Object.create(null);
  let widget: unknown;
  const run = wiki.filterTiddlers as (this: unknown, filter: string, widget?: unknown, source?: unknown) => string[];
  const known = houseNamesOf(carrierText);
  slots["filterTiddlers"] = (filter: string, given?: unknown, source?: unknown): string[] => {
    refuseUnknownHouseOperators(filter, known);
    if (given === undefined) { widget ??= houseWidgetOf(view, document, carrierText); given = widget; }
    return run.call(view, filter, given, source);
  };
  return view;
}
