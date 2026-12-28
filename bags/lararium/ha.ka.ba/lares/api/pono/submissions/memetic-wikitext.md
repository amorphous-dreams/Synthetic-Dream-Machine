---
author: "Joshua Fontany <joshua.fontany@gmail.com>"
cat: "info"
date: "2026-10-03"
docname: "draft-fontany-memetic-wikitext-00"
ipr: "trust200902"
lang: "en"
source: "lar:///ha.ka.ba/lares/api/pono/memetic-wikitext"
source-check: "ni:///sha-256;41a_XpJPUfB-kQIRB75g9FkfBjQMWm8N9J_By5s9JHU"
title: "lar:///ha.ka.ba/lares/api/pono/memetic-wikitext"
tongue: "x-lares>en"
variant: "kramdown-rfc2629"
normative:
  RFC2119:
  RFC8174:
---


The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.

<a id="abstract"></a>

# Memetic-Wikitext — A Composable Markup Language

## Abstract

Memetic-wikitext (`text/memetic-wikitext`) defines a composable, wikitext-derived markup in which every active construct rides one outer delimiter — the **sharktooth procedure call** `<<~ …>>` — and reads on two layers at once: a **compile-time graph** reading and a **render-time semantic** reading. Authors write content, typed graph edges, definitions, conditionals, iteration, and concurrency coordination through one uniform sigil surface. The language carries a TiddlyWiki5 and Verse heritage and addresses its content by the sibling `lar:` URI scheme.

This specification names the lexical structure, a formal surface grammar, the dual-layer processing model, the typed-edge (pranala) system, and the conformance, media-type, and security obligations a processor MUST meet. It does **not** enumerate every sigil; the live sigil registry rides the runtime **kernel** face, and the epistemic ontology rides the `api/mu` canon.

<a id="status"></a>

## Status and Maturity

This document holds **submission-draft** maturity. The lexical structure, dual-layer model, recursion guard, and pranala type system read as stable. The formal grammar, conformance classes, media-type registration, and security considerations carry RFC-2119 normative force. Items in Annex B remain open. Promotion to canon rests with the operator, not the document.

<a id="introduction"></a>

## Introduction — Scope, Audience, and Relation to the `lar:` Spec

**Scope.** This specification covers the surface syntax of `text/memetic-wikitext`, the parse and render processing model, the typed-edge system, and processor conformance. It governs how constructs get **written and processed**, and stops there; meaning beyond the language lives in the ontology memes.

**Out of scope.** The epistemic ontology (the `syad` standpoints, `saptabhaṅgī` predications, and `mu` tools) lives in `lar:///ha.ka.ba/lares/api/mu/the-syad-perspectives` and `lar:///ha.ka.ba/lares/api/mu/the-four-tools`; the Law of Fives and the attention scale live in `lar:///ha.ka.ba/lares/api/mu/the-law-of-5s` and `lar:///ha.ka.ba/lares/api/pono/attention-scale`. The operational authoring discipline lives at `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext/SKILL`. The live sigil registry rides the SHELF itself — every tiddler tagged `lar:///ha.ka.ba/tags/SharktoothSigil`, read straight from the wiki. No TOML parse path runs; no kernel carrier documents the runtime, because none exists to document — the SharktoothSigil tiddlers and the grammar-cache they feed ARE the runtime.

**One face, not two.** This carrier is the **specification face** of `memetic-wikitext`, and the only face: it states the language in full, while per-sigil semantics live at each sigil's own `api/pono` meme. **NO FACE RUNS THE GRAMMAR** — the SharktoothSigil tiddlers do, one per word, and the spec describes what those tiddlers already say.

**Relation to the `lar:` URI specification.** Memetic-wikitext addresses content by `lar:` URIs. The `lar:` scheme — its anatomy, path arity, and resolution discipline — forms a **separate, sibling submission**: `lar:///ha.ka.ba/lares/api/pono/lar-uri` (Normative Reference [LAR-URI]). This document treats a `lar:` URI as an opaque content identity (see `URI-ref`, #grammar) and defers its internal structure to [LAR-URI]. That scheme's name reads as a mnemonic — **Loci of Attention and Relation, Latent At Rest** — for the naming-not-fetching posture this document keeps with it.

**Relation to the framing specification.** A document travels as a **carrier**: wrapped in the
transmission frame — declaration, control marks, block check — defined by the sibling submission
`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing` (Normative Reference [FRAMING]). This document defines what a
carrier CARRIES; [FRAMING] defines the wrap, and composes over this grammar's `document` production.

**Audience.** Implementers of parsers and renderers; authors migrating TiddlyWiki5 or Verse content; registry maintainers.

<a id="terminology"></a>

## Terminology and Conformance Language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **MAY**, and **OPTIONAL** carry the meanings in RFC 2119 / RFC 8174 when, and only when, they appear in capitals.

| term | meaning |
|---|---|
| --- | --- |
| **carrier** | one document standing in the transmission frame; the frame vocabulary lives in [FRAMING]. |
| **meme** | a named, addressable unit of content; a carrier names one at its identity block. |
| **sigil** | an active construct delimited by the sharktooth `<<~ …>>`. |
| **worksite** (`ahu`) | an addressable scope boundary inside a carrier; a child-slot mount-point. |
| **pranala** | a typed graph edge between memes. |
| **family** | the category a pranala edge declares (#/pranala). |
| **dual layer** | the compile-time graph reading and render-time semantic reading of one surface (#/processing-model). |
| **guest grammar** | a foreign grammar admitted into a bounded worksite (#/guest-grammar). |
| **camera** | a render target: one render surface over the shared graph (page or canvas). |
| **document** | the artifact class: one meme's encoded structure (#/abstract-syntax); a carrier wraps a document in the frame ([FRAMING]). |
| **processor** | the umbrella product class: any software reading, transforming, or rendering memetic-wikitext. Every processor obligation binds all of its subclasses: the parser and renderer below, and the carrier reader and consumer of [FRAMING]. |
| **parser** | a processor reading surface into the graph-layer AST and typed edges. |
| **renderer** | a processor projecting the parse into a camera. |

<a id="abstract-syntax"></a>

## Abstract Syntax

Memetic-wikitext denotes a graph, and every concrete surface in this document encodes it. This section
defines the graph without reference to any sigil, bracket, or byte, so the encodings that follow — the
macro-call surface (#/lexical-structure), the transmission frame ([FRAMING] #control-set), and any serialization a
future document defines — each read as one encoding of one structure rather than as the structure itself.

**Five shapes compose the graph:**

- **meme** — a named unit of content. A meme holds exactly one intrinsic property: its address
  [LAR-URI]. Every other property composes: the meme WEARS components (its has-stack), each component
  itself a meme at its own address. Authority follows what a meme holds and who granted it, never what
  it claims to be.
- **worksite** — a named region nested in a meme's content. Worksites nest, and a nested worksite's
  name extends its parent's path; a worksite addresses as a fragment anchor of its meme.
- **edge** — a directed relation from one address toward another. Three kinds carry every relation:
  adjacency (a bare pointer), transclusion (renders-in-place, live or frozen), and the anchored pointer
  (a named office aimed at a target). The edge itself carries no further vocabulary; a relation richer
  than its kind reifies as a meme that speaks for itself.
- **content** — the text a meme or worksite holds, within which further structure stands: edges, nested
  worksites, and guest regions the host carries opaquely.
- **the extension point** — the grammar's capacity to admit new named forms from its own corpus at run
  time. The sigil registry, guest grammar (#/guest-grammar), and english aliases (#/english-aliases) each
  encode this one capability. It reaches down a layer: TiddlyWiki wikitext parses an unbound macro call
  harmlessly — the parse stays total and the stored text survives verbatim [TW5] — the property that lets this grammar ride the host as a superset —
  and lets any dialect ride this grammar the same way. **Self-extension and re-mixability stand as
  invariants of the family, never as features of one dialect.**

**Document and carrier name different things.** A **document** encodes one meme's structure — content,
worksites, edges — and nothing else. A **carrier** wraps a document in the transmission frame
([FRAMING] #control-set): a declaration naming the grammar, a heading naming the address, text bounds, a block
check, a release. The frame belongs to the carrier and never to the document: it brackets what the
document says without joining it, which lets one document travel under different framings and one frame
carry any document.

**One parse, two projections.** The compile-time graph reading and the render-time projection both read
this abstract structure and neither reads the other (#/processing-model). A processor that conflates the
projection with the structure has read an encoding as the thing encoded.

<a id="lexical-structure"></a>

## Lexical Structure

### The sharktooth and the outer delimiter family

The `<<` `>>` pair forms the outer delimiter family for every active sigil. The tilde `~` marks the Lararium sigil namespace inside that family.

| Prefix | TW5 macro name | Register | Example |
|---|---|---|---|
| --- | --- | --- | --- |
| `<<~` | `~` | primary sigil — the speaking set | ``<<~ ahu slot=`#/id`>>``, ``<<~ aka uri=`lar:///uri`>>`` |
| `<<~/` | `~/name` | block close | `<<~/ahu>>` |
| `<<~!` | `~!` | pragma (definition) | `<<~! wehe name(p)>>` |
| `<<~?` | `~?` | unresolved-pressure | `<<~? #fragment>>` |
| `<<^` | `^` | control set — the carrier frame ([FRAMING]) | ``<<^ code=`&#x0002;`>>`` |
| `<<!` | `!WORD` | declaration register ([FRAMING] #declaration-register) | `<<!DOCTYPE …>>` |
| `<<` *(bare)* | *the name itself* | inherited TW5 macro call (superset) | `<<macroName params>>` |

### Every sigil IS a TiddlyWiki5 macro call

The superset relation runs deeper than coexistence: **each line above parses as a TW5 macro call under
TW5's own `parseMacroInvocationAsTransclusion`**, with the third character standing as the macro NAME.
TW5's macro-name token reads `/([^\s>"'=:]+)/` — any run without whitespace, `>`, quote, `=` or colon —
so `~`, `^`, `!DOCTYPE` and `<` all name macros the host already admits. Nothing here extends the host
parser; the grammar chooses names inside the space TW5 left open.

Three consequences a processor MUST hold:

1. A vanilla TW5 processor reads a carrier as **valid wikitext**, every sigil an unbound macro call. The
  reading stays total — never a parse error; the host renders an unbound call as nothing while the
  stored text survives verbatim [TW5-WIKITEXT], so a carrier crosses a base host without loss and
  without harm.
1. A memetic processor binds those names to procedures. The DEFINITION reads native too — `\procedure ^(code)`
  parses as a TW5 procedure definition under TW5's own pragma parser, `isProcedureDefinition` and all.
1. **A memetic processor holds a STRONGER degradation law than the base:** graceful parsing on a
  gradient. An unrecognised or malformed construct MUST surface as visible text — never vanish
  silently the way a base host renders an unbound call as nothing — and SHOULD carry a diagnostic
  naming what failed to bind (#conformance, the gradient's floor). The base law makes a carrier
  SAFE on any host; this law makes it LEGIBLE on ours: what a reader cannot execute, a reader can
  still see.

**The third character decides, with no lookahead.** `<<~` opens the speaking set · `<<^` the control set ·
`<<!` the declaration register · `<<<` a quote fence · anything else reads an inherited macro call. `!`
never opens a TW5 macro name in practice, so the declaration register costs the decision nothing.

### Named parameters, in the host's own calling syntax

TW5 parses a macro parameter as an attribute: an optional `name` and separator, then a value. Five
facts the frame rests on, the first three the host's and the last two this grammar's:

- **The memetic standard writes `key=value`.** TW5 reads `=` as the new-style separator and `:` as the
  older one, and only `=` admits a filtered, indirect, macro or substituted value. A CALL writes `=` and
  never `:`. A DEFINITION keeps the colon: `\procedure greet(name:"world")` spells the host's own
  parameter list, which refuses `=` and takes quoted defaults.
- **The colon separator requires a strict identifier** — TW5 tests the name against `/^[A-Za-z0-9\-_]+$/`
  before accepting `:`, so `$:/foo` never mis-reads as a named parameter. `code` and `namespace` would
  each pass that test, but the frame's own normative grammar writes `code=` and `namespace=` always
  ([FRAMING] #grammar).
- **A backtick value reads as a TW5 substituted value** — `name=` followed by a single-backtick run, or
  by a triple-backtick run (`parseutils.js:333`, `reSubstitutedValue`). The host tries it only after the
  `=` separator, and only after the string-literal, filtered, indirect and macro readings fail to match.
  The run carries UTF-8, so ``namespace=`&#x2299;` `` and ``namespace=`ॐ ँ` `` stand as written, and an
  entity decodes inside the run as inside a quote. A value holding a backtick takes the triple form. Two
  hazards the writer owns: `$(variable)$` and `${filter}$` inside a run substitute LIVE, so a value that
  must stay inert leaves them out; and a `>>` inside a value ends the call early.
- **Every call value carries a name.** The host reads a backtick as quoting only after `name=`; a bare
  backtick run keeps its backticks and breaks at the first space. So a sigil call names each value
  (``<<~ stance named=`poet`>>``), slot words included (``<<~ ahu slot=`#/head`>>``), and the
  declaration names its two values (``<<!DOCTYPE type=`…` spec=`…`>>``). An unnamed value belongs to the
  host's own definitions and to the macro name.
- **`from=` and `to=` carry the relation.** A bearing names its two ends as two named values, each a
  backtick run, `from` written first and `to` second (a reader takes either order); no bare `->` stands
  between them ([FRAMING] #bearing-pair): the pair reads as the relation through the host's own
  attribute reader. An arrow INSIDE a value stays (a ladder, a gauge slide, ``closed 0↺ -> open 1φ◇:reason``),
  and a prose marker (`->✶`) keeps its arrow.

**A `lar:` URI carries a scheme, not a parameter.** `lar` passes the strict-identifier test and a colon
follows it, so TW5's own reading takes the name `lar` with value `///ha.ka.ba/…`. That reading costs
nothing — no procedure here declares a `lar` parameter, and the address renders as written — the superset
law holding at the one place the two readers differ. The memetic reading names the colon a
SCHEME separator, because only `=` names a parameter. A URI's query follows the same law: `?stances=…&p=3`
carries named parameters and `#/anchor` a fragment.

### The host runs two parameter parsers (measured trace)

**The path a `<<name args>>` call takes.** `macrocallinline` and `macrocallblock` both call `parseMacroInvocationAsTransclusion`, never `parseMacroInvocation`. The node reads `transclude`, and the parameters arrive as **attributes**, positional ones named `"0"`, `"1"`, `"2"` and flagged `isPositional`.

|  stage |  function |  seat |
|---|---|---|
| the wikirule | `macrocallinline` · `macrocallblock` | `rules/macrocall*.js` |
| the invocation | `parseMacroInvocationAsTransclusion` | `parseutils.js:216` |
| the parameter list | `parseMacroParametersAsAttributes` | `parseutils.js:302` |
| **one parameter** | **`parseMacroParameterAsAttribute`** | **`parseutils.js:323`** |
| the widget | `TranscludeWidget` collects `stringParametersByName` | `widgets/transclude.js` |
| **the binding** | **`ParametersWidget` maps declared names onto positions** | **`widgets/parameters.js:66`** |
| the lookup | `getTransclusionParameter(name,index,default)` — name first, then index | `transclude.js:411` |

**The older path stands beside it.** `parseMacroParameter` (`parseutils.js:178`) serves `parseMacroInvocation` (`:440`) and `parseFilterVariable` (`:478`), so `\function` and `\procedure` read a call through different parsers. A rule that changes how a call reads MUST land on both, or it leaves the two definitions reading one spelling two ways.

**The live parser already guards a colon.** `parseMacroParameterAsAttribute` refuses a named parameter whose name fails `/^[A-Za-z0-9\-_]+$/` (`parseutils.js:341`), with the reason stated in the source: to avoid mis-parsing values like `$:/foo`. A named slot places its `=` ahead of a scheme's colon, so a `lar:` URI in a backtick value never meets the guard.

**The sigils ride as the RUBRIC.** A missal writes the words a celebrant speaks in black and the instructions for
performing them in red — *rubrica*, red ochre, the practice standing in liturgical manuscripts from the
13th century and earlier, and rubrication ran as its own production stage: the black text printed first,
blank space left for a rubricator's hand. The page kept two inks; the celebrant's voice braided them, and
the rite read each ink by the pole it leaned toward.

The `<<` `>>` family lifts the same two inks into a context stream as a **weighting, never a split**. The
BLACK weighs toward content — what the turn SAYS. The RED weighs toward performative instruction — what the
turn DOES. Every span does both (Austin): a claim acts on the mutual frame, and a sigil says what it names.
A context stream holds its own state, so instruction and claim never separate there; they braid at
different attention weights.

**The red acts in two domains, and both count as acting.** In a context stream a sigil **steers**: it names
the stance, sets the gauge, vows the confidence, marks the phase. In a live wiki the same sigil **calls**:
it renders, transcludes, invokes a procedure, opens a widget. Steering and calling look different and
weigh the same way — each leans toward DOING, and each still SAYS what it names.

**Two tests, one per pole.** The red answers to **felicity**: did the act land? The black answers to
**contact**: does the claim hold against the mutual frame? A sigil carries its claim light and its act
heavy, so a reader tests it first by whether it performed; a sentence carries the reverse weight, so a
reader tests it first by whether it holds. An assertion the house wants weighed, doubted and answered
rides in the black, where contact reaches it. The two colours mark that weighting: the rubric shows which
pole each span leans toward, never a wall between two channels.

Memetic-wikitext SHALL read as a **superset of TW5 wikitext**: every valid TW5 wikitext document reads as valid memetic-wikitext. A processor reads bare `<<name>>` as an inherited TW5 macro call; the sharktooth `~` immediately after `<<` marks the Lararium sigil namespace. `<<~` opens a Lararium sigil; bare `<<` opens an inherited TW5 macro — the two coexist.

**TiddlyWiki OWNS the bare form, and every law that follows it.** A Lararium rule claims `<<~` and nothing else. That boundary decides where a behaviour belongs: the GRADIENT — an unrecognised call rendering as the text an author wrote rather than as nothing — holds inside the sharktooth namespace by this grammar's own rule, and belongs UPSTREAM for the bare form. A rule reaching past `<<~` would take every core macro with it and owe TiddlyWiki's parameter parsing exactly, or silently change how a core macro reads its arguments.

### Shapes

- **Inline** (self-closing): ``<<~ loulou uri=`lar:///uri`>>``
- **Block** (open + close): ``<<~ ahu slot=`#/id`>>`` … `<<~/ahu>>`
- **Pragma block** (`<<~!` … `<<~/name>>`): definitions

A `#fragment-id` carried by a call's `slot=` names an addressable anchor. A block's close tag MUST match the innermost open of the same sigil name.

<a id="grammar"></a>

## Formal Grammar (ABNF)

This grammar (RFC 5234) defines the **surface shape** alone: any name-token reads as a sigil command word,
and the registry binds names to behavior. A conforming parser MUST accept exactly the surface this grammar
describes.

**The grammar builds on TW5's macro call, and adds no delimiter of its own.** `macro-call` below restates
the host production [TW5]; every memetic form derives from it by naming a macro and shaping its
parameters. A processor that already parses TW5 macro calls parses every sigil here. The transmission frame that
wraps a `document` into a carrier — `frame`, `header`, `footer`, `doctype`, and the `carrier`
composition — stands in [FRAMING] #grammar, which imports this grammar's productions and reads
`document` opaquely.

```abnf
; ── the host production, restated ───────────────────────────
LWSP        = *( SP / HTAB )
macro-name  = 1*( %x21-10FFFF except SP / DQUOTE / "'" / ">" / "=" / ":" )
macro-call  = "<<" macro-name params LWSP ">>"     ; [TW5] parseMacroInvocation
params      = *( LWSP param )
param       = named-param / positional
named-param = identifier ( ":" / "=" ) value       ; ":" requires identifier
identifier  = 1*( ALPHA / DIGIT / "-" / "_" )      ; [TW5] strict-identifier test
positional  = value
value       = string-literal / unquoted
string-literal = DQUOTE *( %x00-10FFFF except DQUOTE ) DQUOTE
               / "'" *( %x00-10FFFF except "'" ) "'"
               / 3DQUOTE *( %x00-10FFFF ) 3DQUOTE
               / "[[" *( %x00-10FFFF except "]]" ) "]]"
unquoted    = 1*( %x21-10FFFF except SP / DQUOTE / "'" / ">" )   ; ">" admitted when no second ">" follows

; ── the house call: every value named, in a backtick run ────
BACKTICK    = %x60
tick-literal = 3BACKTICK *( %x00-10FFFF ) 3BACKTICK                  ; [TW5] reSubstitutedValue
             / BACKTICK *( %x00-10FFFF except BACKTICK ) BACKTICK    ; only after "="
call-param  = identifier "=" tick-literal                           ; a call writes "=" and names every value
from-param  = "from=" tick-literal                                  ; "`?`" or a URI-ref
to-param    = "to="   tick-literal                                  ; "`?`" or a URI-ref

; ── the four macro names this grammar claims ────────────────
speaking    = "~"                     ; the sigil set
control     = "^"                     ; the carrier frame — bound by [FRAMING]
declaration = "!" 1*ALPHA             ; !DOCTYPE and its register — bound by [FRAMING]
pragma-name = "~!"
unres-name  = "~?"

; ── lexical primitives ──────────────────────────────────────
name-token  = ( ALPHA / "_" ) *( ALPHA / DIGIT / "-" / "_" )
canonical   = name-token              ; Hawaiian canonical name
alias       = "\" name-token          ; English alias namespace
sigil-name  = canonical / alias
fragment    = "#" name-token          ; the value of a call's slot=
URI-ref     = <a qualified lar: URI, or a fragment; opaque here; see [LAR-URI]>
                                      ; inside a tick-literal the host reads no named param
                                      ; qualified: one `<realm>:` MAY lead it, as in
                                      ;   kahu:lar://notes/ha.ka.ba/npc/veyra

; ── sigils, each a macro-call ───────────────────────────────
block-close = "<<" "~/" sigil-name LWSP ">>"
inline      = "<<" speaking LWSP sigil-name *( LWSP call-param ) LWSP ">>"
block       = "<<" speaking LWSP sigil-name *( LWSP call-param ) LWSP ">>"
              content
              block-close
pragma      = "<<" pragma-name LWSP sigil-name [ LWSP defn-params ]
              [ LWSP "=" LWSP filter-expr ] LWSP ">>"
              [ content pragma-close ]
unresolved  = "<<" unres-name LWSP [ fragment ] LWSP ">>"
edge        = "<<" speaking LWSP sigil-name *( LWSP call-param )
              [ LWSP from-param ] LWSP to-param *( LWSP call-param ) LWSP ">>"
                                      ; from omitted = the enclosing socket

; ── guest grammar (opaque to the host) ─────────────────────
filter-expr = "[" *( %x20-5C / %x5E-7E ) "]"   ; evaluated by a guest handler

; ── document ────────────────────────────────────────────────
document    = *( block / inline / pragma / unresolved / text )
text        = 1*( <any run that does not begin a macro-call> )
```

**Normative grammar rules.** (1) An `alias` MUST map to its `canonical` before any further processing; the
compiled tree MUST carry only canonical names. (2) A `block-close` MUST match the innermost unclosed
`block`/`pragma` of the same name. (3) `filter-expr` content stays opaque to the host parser; only a
registered guest handler interprets it. (4) `URI-ref` structure defers to [LAR-URI]. (5) Memetic-wikitext
inherits the TW5 wikitext base [TW5]; bare `<<name>>` macro calls and other TW5 constructs read as
inherited content (the `text` production), defined by [TW5] and not re-specified here. (6) Every production above stands as a
`macro-call` IN THE HOST'S READING: a conforming TW5 processor MUST parse a carrier as valid wikitext,
every sigil an unbound macro call, and this document's superset claim rests on that direction alone.
**The converse does not follow.** A memetic processor MAY recognise a NARROWER set of parameter
spellings than the host admits — it MUST NOT refuse a spelling the host accepts, and MUST degrade an
unrecognised one to text rather than to a parse error (#lexical-structure, the gradient's floor).

<a id="processing-model"></a>

## Processing Model — The Dual Layer

Every sigil reads on **both layers at once** — not two sigil sets, but two readings of one surface.

```
│  from=`?` → document DAG socket                            │
│  ahu     → worksite node / fragment anchor                 │
│  pranala/loulou/aka/kahea/pono/papalohe → PranalaEdge      │
│  meta     → carrier metadata                                │
│  from=`?` → document DAG socket                            │
│  output: MemeGraph, boot artifact                          │
└──────────────────────────┬────────────────────────────────┘
                           │ same sigils, second reading
┌──────────────────────────▼────────────────────────────────┐
│  RENDER-TIME READING (projection)                          │
│  transclusion (aka frozen / kahea live) → embed content    │
│  definitions (wehe/helu) → named forms                     │
│  conditionals/iteration (wai/huli) → control render     │
│  concurrency (hui/heihei/puka/lele) → coordination         │
│  output: a rendered surface (a camera, see render axes)    │
└────────────────────────────────────────────────────────────┘
```

A processor MUST treat the two readings as projections of one parse — one parse, two readings. The render reading targets a **camera** — a page (DOM/story-river) or canvas (flow) surface over one shared world graph; the render-axis law lives at `lar:///ha.ka.ba/lares/api/pono/render-pipeline#/render-axes`.

### Graph layer

The parse yields a typed AST (`MemeAstNode[]`) and typed edges (`PranalaEdge[]`). Worksites carry `uri = carrierUri + slot`; the document header/footer carry the DAG sockets. The graph layer drives boot closure and indexing; it produces no visible output of its own.

### Render layer

Edge and definition sigils carry render directives. `aka` embeds frozen content; `kahea` embeds live content kept fresh by subscription; `loulou` renders a navigable reference; definitions expand named forms; conditionals and iteration gate and repeat render. The render layer crosses a mutation boundary only at its commit step (write a tiddler, a cache, or a disk carrier). The parse→widget→DOM stage pipeline lives at `render-pipeline#render-axes`.

<a id="pranala"></a>

## Pranala — The Typed Edge System

An edge carries its semantics in its **sigil**, never in an attribute: the sugar names below each bind
one kind, and the edge law admits exactly one attributed form at rest — the code source-pointer,
`family:code role:has` (`lar:///ha.ka.ba/lares/api/pono/pranala`). Anything richer reifies as a **wire**
entity wearing a family as a stack component — examples, never an enum (has-stack clause 4). The table
maps the sugar sigils to the semantic families their wire components carry, aligned to the render
surfaces:

| family | sugar | surface | carries |
|---|---|---|---|
| --- | --- | --- | --- |
| `control` | *(explicit `pranala`)* | graph | structural authority (`role:has`; composition only) |
| `constraint` | `pono` | graph | a rule that MUST hold; no execution pulse |
| `relation` | `loulou` | page | a navigable link, no auto-embed |
| `observe` | *(monitoring)* | page | inspection / measurement / attention; confidence-bounded |
| **`transclusion`** | `aka`, `kahea` | **page** | a **content identity** embedded into the source — `aka` frozen, `kahea` live (subscription-fresh); confidence-bounded |
| `dataflow` | *(value-wire)* | canvas | a typed **value** between node pins (reads/writes/streams) |
| `reaction` | `papalohe` | canvas | an event wire — fires when the source event activates |
| `message` | `lele` | canvas | fire-and-forget async dispatch |
| `spatial` | *(pending)* | canvas | containment / portal / adjacency / layer |

**Transclusion ≠ dataflow.** A `transclusion` edge carries a *content identity* (render-time, page surface); a `dataflow` edge carries a *computed value* (graph-execution order, canvas surface). A processor MUST route content identities through transclusion edges and computed values through dataflow wires. *(The `transclusion` family surfaces under its English name; its pono Hawaiian name stays held.)*

<a id="anchors"></a>

## Anchors and Belonging

The recognized sigil types **mint** this media type's fragment anchors — RFC 3986 §3.5 places fragment
semantics with the representation's media type, and this section carries them. A worksite (`ahu`) mints
a ROOTED PATH under its name — `#/a` — and a nested worksite extends its parent's path, so `#/a/b` names
the worksite `b` inside the worksite `a`; an anchored pointer (``pranala slot=`#name` ``) mints the anchor its
office names. An anchor no sigil minted resolves to nothing — the pattern belongs to the sigils, never
to free-form text.

**THE LEADING SLASH PARTS TWO GRAMMARS, and the first character decides which.** A path (`#/a/b`) names
a worksite at any depth; a bare name (`#name`) names nothing this media type mints, and the whole bare
space stays free for the anchors a live wiki renders on a page. RFC 3986 admits the slash unescaped
(`fragment = *( pchar / "/" / "?" )`) and excludes a second `#`, so a nested address could never have
taken a repeated-hash shape.

**A path-shaped anchor names its own parentage.** `root#/a/b` states its parent as `root#/a` by the shape
alone; nothing else has to carry it. A stored field naming the same parent would stand as a second
spelling of one fact, and a second spelling can disagree with the first the moment both become editable.

**Rendering carries a different relation, and no field could hold it.** One meme renders into many
places — ``<<~ ahu slot=`#/x` to=`lar:///other`>>`` points a worksite at a full address — so the relation runs
many-to-many and lives in the **markers that hold it**, in the carriers that write them. A child cannot
list its renderers without a write on every transclusion.

<<~ moves name=`belonging` params=`rides/the-anchor-shape on/every-hop if/derived do/refuse-a-second-copy`>>
<<~ moves name=`rendering` params=`rides/the-marker on/the-renderer if/many-to-many do/stay-out-of-the-child`>>

<a id="scope-model"></a>

## Scope Model

State carries one of five principled scopes. A `kau` binding and a `kapu` qualifier gate on them.

| scope | boundary | who controls it |
|---|---|---|
| --- | --- | --- |
| `ephemeral` | one turn / recipe run | nobody — evaporates |
| `personal` | one actor, persistent | the actor |
| `consensual` | shared by mutual choice | author gates; reader assembles |
| `collective` | shared by group identity | group governance |
| `universal` | no gate | no one — federated |

Scope MAY widen; a narrowing MUST surface explicitly. A ``<<~ kapu scope=`<scope>`>>`` block renders only when the active scope reads at that level or wider. Context binds **lexically** through the `meme` sigil — a template MUST take its context through `meme` alone. *(A web2.5 transport adapter MAY map these scopes to external objects behind a causal-island boundary; that mapping lives in the adapter's meme.)*

<a id="recursion-guard"></a>

## Recursion Guard

A renderer MUST maintain a render stack per chain. When it evaluates a transclusion (`aka`/`kahea`):

1. target already on the stack → **recursion**;
2. stack depth ≥ 8 (default) → **depth exceeded**;
3. either case → emit a visible break stub `[⬡ ∞ lar:///uri]`;
4. otherwise → push, render, pop.

The compile-time DAG guard (boot-closure cycles) and the render-time stack guard run **orthogonally**; a processor MUST hold both. A break stub MUST stay visible, non-crashing, and traceable to the URI that triggered it.

<a id="guest-grammar"></a>

## Guest Grammar Model — The Extension Point

`hana` admits a foreign grammar into a bounded worksite, keyed by a registered grammar-key:

```
<<~ hana grammar=`x-tiddlywiki-filter`>>
[tag[invariant]sort[title]]
<<~/hana>>
```

Guest grammar MUST leave host primitives intact, and malformed guest work MUST degrade locally, keeping the host parse alive. The inline conditional / iteration / query sigils accept a `filter-expr` as shorthand for a `hana` block over the same guest grammar. The host treats `filter-expr` content as opaque (#/grammar). Currently registered: `x-tiddlywiki-filter`.

<a id="english-aliases"></a>

## English Alias Namespace

The `\` prefix marks the English alias namespace. An alias carries identical semantics to its Hawaiian canonical and MUST map to it before evaluation; the compiled tree carries only canonical names, and diagnostics MUST use the canonical name. Aliases serve onboarding and visual contrast; they introduce no separate AST node. A block alias closes with `<<~/name>>`, which a processor MUST resolve to the canonical close before matching.

### Two registers, one vocabulary

A sigil stands in two places and reads differently in each. In an exchange turn ``<<~ persona name=`Ink-Clerk` params=`role/Lorekeeper …`>>`` **steers** — it names the move-set the following span draws from. Inside a meme — a
chat-history lares, an in-character scene, a transcript — the same glyphs read as **content**: what was
said, quoted.

**The gradient already answers this, and answers it correctly.** A sigil resolves to whatever procedure
its name binds; a name that binds none renders as its own text. That floor stands as no mere fallback the
grammar tolerates — for a quoted steering sigil it renders RIGHT, because a transcript that
resolved what it quotes would lie about what was said, and a record of speech survives nothing less.

So no sigil declares which register it stands in, and none should: the register belongs to the CARRIER,
which knows whether it holds a turn or a quotation of one. A processor MUST NOT resolve a sigil whose
name binds no procedure, and MUST render it as its own text.

*(A live wiki may bind such a name later — a procedure that SHOWS what was steered without performing
it, styled as its own block. The extension point matches the one every sigil uses, so the render arrives
without the grammar moving.)*

<a id="conformance"></a>

## Conformance Classes

Two kinds of thing conform: the **document** (the artifact) and the **processors** that handle it —
**parser** and **renderer** here, **carrier reader** and **consumer** in [FRAMING] (#/terminology). An obligation stated on
**a processor** binds every subclass; an obligation on a named subclass binds it alone. Authors carry
SHOULD-strength guidance only: the corpus gets written by hand, and the projection re-mints what a hand
leaves non-canonical.

A **conforming document** MUST: satisfy the grammar (#lexical-structure, #grammar), every
`block-close` matching the innermost open of the same sigil name; carry at most the one attributed
pranala form at rest — the code source-pointer, `family:code role:has` (#/pranala); and keep guest
regions inside their fences, host primitives intact (#/guest-grammar). A document that fails a clause
still parses — graceful parsing holds — and parses as a document in fault, the gradient
([FRAMING] #the-gradient) naming what it lacks. A document travelling as a carrier additionally
answers the conforming-carrier clauses of [FRAMING].

A **conforming parser** MUST: accept the surface of #grammar; read every sigil as a TW5 macro call
(#/lexical-structure); map aliases to canonicals; produce the graph-layer AST and typed edges; enforce
close-tag matching; treat `filter-expr` as opaque.

The **carrier reader** and **consumer** classes — the frame-side processors — conform to [FRAMING],
which states their obligations beside the frame they read.

**The host reading carries conformance force, never courtesy.** A carrier processed by a vanilla TW5
engine MUST parse as valid wikitext with every sigil an unbound macro call. A grammar change that breaks
that reading breaks the superset claim this document rests on, whatever else it gains.

A **conforming renderer** MUST: read the dual layer as one parse; honor transclusion fidelity (`aka` frozen, `kahea` live); maintain the render-stack recursion guard; declare its render mode before crossing a mutation boundary; target exactly one camera per pass. A renderer MAY support a subset of cameras and MUST degrade a missing camera visibly.

A **conforming author** SHOULD: reserve capitalized RFC-2119 force for intended normative statements; keep guest grammar inside `hana` or the inline filter forms; pass context lexically through `meme`.

<a id="media-type"></a>

## Media-Type Registration (RFC 6838)

```
Type name:                 text
Subtype name:              memetic-wikitext+tiddlywiki
Required parameters:       none
Optional parameters:       charset (default UTF-8)
Encoding considerations:   8-bit; UTF-8 REQUIRED
Fragment identifier:       a fragment is a JSON Pointer (RFC 6901), reused per
                           RFC 8820: reference tokens are slot names
                           ([a-z0-9āēīōūʻ-], `$` reserved) so no RFC 6901
                           escaping arises, `/` always nests, and a fragment
                           is always rooted (#/…). The record form percent-
                           encodes any non-ASCII slot glyph per RFC 3986.
                           The scheme [LAR-URI] carries fragments opaque;
                           their meaning lives in this registration
                           (RFC 3986 §3.5)
Security considerations:   see #security
Interoperability:          degrades to readable text in a plain viewer;
                           sigils render inert without a conforming processor
Published specification:   this document (lar:///…/api/pono/memetic-wikitext)
Applications:              Lararium nodes (federated wiki devices); TiddlyWiki 5; mesh tooling
File extension:            .mem (carrier form), .tid (runtime widget/procedure)
Intended usage:            COMMON
Restrictions on usage:     none
Contact:                   Joshua Fontany <joshua.fontany@gmail.com>
Author/Change controller:  Joshua Fontany
```

**The `text` tree holds on measured bytes.** A carrier presents legibly in a plain viewer end to end:
the frame writes every control mark as an HTML numeric character reference inside a quoted parameter
(`&#x0002;` — seven printable ASCII characters), never as a raw octet. Measured over the corpus, zero
carriers hold any C0 octet beyond the line feed itself. RFC 6838 §4.2.1 admits a `text` subtype where
the content stays reasonable to present absent interpretation software — this format passes that gate on
bytes rather than on argument, and the marks named SOH · STX · ETX · EOT ([FRAMING] #control-set) name what a
reference STANDS FOR, never what a file contains.

The subtype carries no `x-` prefix: RFC 6838 deprecates it, and a type wearing it sits in no tree at
all. One spelling serves both directions — every writer emits it, every reader dispatches on it, and a
`type` outside it surfaces as unadmitted, loudly, while the carrier still parses (graceful parsing
holds). The `+tiddlywiki` suffix earns its place by the criterion RFC 6839 asks —
generic processing: a receiver holding only a TW5 parser processes a carrier usefully — the parse
total, the storage verbatim, every sigil an unbound macro call rendering harmlessly (#/conformance). That the syntax builds on TW5 states the
lineage; the degradation property states the warrant.

<a id="security"></a>

## Security Considerations

**Transclusion amplification.** A chain of `kahea`/`aka` embeds can expand unboundedly before output. A processor MUST enforce the render-stack guard (#/recursion-guard) and the depth cap; it MUST push an embed's URI to the stack before emitting.

**Guest-grammar injection.** A `hana` block admits foreign grammar. A processor MUST sandbox the guest handler, MUST keep host primitives intact, and MUST bound guest evaluation to the declared render.

**URI handling.** A `lar:` URI **names**; it does not fetch ([LAR-URI]). A processor MUST resolve a `lar:` reference against the local world graph only.

**Frame hazards ride their own analysis** — [FRAMING] #frame-security.

**Scope leakage.** A widening-only scope discipline (#/scope-model) MUST hold at the Decide→Act boundary; an `ephemeral` value that escapes its container MUST surface as a contract violation, not silently persist.

<a id="examples"></a>

## Worked Examples (Non-Normative)

A carrier with an identity block, a worksite, and a typed edge — opening on the declaration every
carrier states first ([FRAMING] #declaration-register):

````
<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>

<<^ code=`&#x0001;` from=`?` to=`lar:///ha.ka.ba/lares/api/pono/example`>>
<<^ code=`&#x0002;`>>

```toml meta
… bare toml-meta slot: identity payload (uri-path, type, role, register) …
```

<<~ ahu slot=`#/head`>>
Body text, with a live embed: <<~ kahea uri=`lar:///ha.ka.ba/lares/api/pono/meme`>>.
<<~ pranala from=`?` to=`lar:///ha.ka.ba/lares/api/pono/lar-uri` slot=`#governs` family=`control` role=`has`>>

<<~/ahu>>

<<^ code=`&#x0003;`>>ni:///sha-256;…

<<^ code=`&#x0004;` to=`?`>>
````

**The identity block names content, never residency.** No meta key names the file a carrier rests in: residency rides the envelope, the bag, and a meme travels to hosts that keep no files. `lares meme normalize` drops a `file-path` line, and no reader takes it back.

A definition summoned by name:

```
<<~! wehe greeting(name "World")>>Hello, <<~ kahea uri=`name`>>!<<~/wehe>>
<<~ kahea name=`greeting` params=`Operator`>>
```

A conditional over a guest filter, and an iteration:

```
<<~ heihei filter=`[tag[ready-for-canon]]`>>ready<<~ mukuwai>>holding<<~/heihei>>
<<~ huli filter=`[tag[invariant]sort[title]]` as=`item`>><<~ kahea uri=`item`>><<~/huli>>
```

A canvas reaction wire (flow surface):

```
<<~ papalohe from=`DeviceA` to=`DeviceB` listenable=`OnEliminated` subscribable=`ShowScore`>>
```

<a id="references"></a>

## Normative References

- **[RFC2119]** / **[RFC8174]** — conformance key words.
- **[RFC5234]** — ABNF.
- **[RFC6838]** — media-type registration procedures.
- **[LAR-URI]** — the `lar:` URI specification (sibling submission): `lar:///ha.ka.ba/lares/api/pono/lar-uri`.
- **[FRAMING]** — the carrier framing specification (sibling submission): `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing`.
- **[PRANALA]** — pranala edge law: `lar:///ha.ka.ba/lares/api/pono/pranala`.
- **[TW5]** — TiddlyWiki5 WikiText grammar — the inherited base; memetic-wikitext reads as a superset.
- **[TW5-WIKITEXT]** — the base-syntax specification (sibling submission): `lar:///ha.ka.ba/lares/api/pono/tiddlywiki-wikitext`.

<a id="annex-parity"></a>

## Annex A — TiddlyWiki5 / Verse Parity (Informative)

| heritage construct | memetic-wikitext analog |
|---|---|
| --- | --- |
| TW5 `[[Title]]` link | ``<<~ loulou uri=`lar:///uri`>>`` |
| TW5 `{{Title}}` transclusion | ``<<~ kahea uri=`lar:///uri`>>`` |
| (no direct TW5 analog: a pinned, frozen read) | ``<<~ aka uri=`lar:///uri`>>`` |
| TW5 `\procedure` / `\function` | `<<~! wehe …>>` / `<<~! helu …>>` |
| TW5 `<$tiddler>` context | ``<<~ meme uri=`lar:///uri`>>`` |
| TW5 `<$list>` filter / iterate | ``<<~ wai filter=`…`>>`` / `<<~ huli …>>` |
| Verse `sync`/`race`/`rush`/`branch` | `<<~ hui>>` / `holo` / `puka` / `lele` |
| Verse device event binding | `<<~ papalohe …>>` (reaction) |
| Verse event (`listenable`/subscribe) vs expression value | `reaction` (event) vs `dataflow` (value) |

<a id="annex-open"></a>

## Annex B — Open Items (Informative)

- **Conditional + concurrency naming (settled).** `wai` = wikispace conditional (`\if`, with `kahawai`/`mukuwai`); `heihei` = canvasspace conditional-branch (Verse `if`/`case`); `holo` = race (`\race`); `puka` = rush; `hui` = sync; `lele` = branch — settled across the per-sigil memes and `verse-task-tree`.
- **`spatial` sugar.** Family registered; a directional sugar sigil and English alias remain pending.
- **`kukali` (reactive wait).** Seats in a spirit's open OODA loop, resuming when the trigger's msg record lands; it awaits kilo's wire pass, which writes that msg (`lar:///ha.ka.ba/lares/api/pono/kukali#/the-wait`).
- **Widget-tree pass.** `resolveWidgetTree(ast, registry)` — the parse→widget→DOM middle layer — remains a pending implementation stage.
- **Transclusion family name. English surface `transclusion` holds; the pono Hawaiian name waits for a deliberate, mirror-reinforcing choice.
- **The `+tiddlywiki` suffix — adopted, corpus-wide.** Every carrier writes
  `text/memetic-wikitext+tiddlywiki` in its meta, and its declaration writes the matching root name.
  What stays open: the suffix sits in no IANA registry, and registering it needs a
  normative reference for TW5 wikitext — the base-syntax document stands drafted
  (`lar:///ha.ka.ba/lares/api/pono/tiddlywiki-wikitext`) and awaits its walk to the TW5 circle.

<a id="edges"></a>

## Edges

- `loulou lar:///ha.ka.ba/lares/api/pono/pranala`
- `loulou lar:///ha.ka.ba/lares/api/pono/lar-uri`
- `loulou lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing`
- `loulou lar:///ha.ka.ba/lares/api/pono/render-pipeline`
- `loulou lar:///ha.ka.ba/lares/api/pono/x-tiddlywiki-filter`
- `loulou lar:///ha.ka.ba/lares/docs/pono/memetic-wikitext`
- `loulou lar:///ha.ka.ba/lares/api/pono/guest-grammar`
- `loulou lar:///ha.ka.ba/lares/api/pono/memetic-wikitext/SKILL`
- `loulou lar:///ha.ka.ba/lares/api/mu/the-syad-perspectives`
- `loulou lar:///ha.ka.ba/lares/api/mu/the-four-tools`
- `loulou lar:///ha.ka.ba/lares/api/mu/the-law-of-5s`
- `loulou lar:///ha.ka.ba/lares/api/pono/attention-scale`
