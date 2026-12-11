<!-- <<~ !DOCTYPE = lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext >> -->

<<~ ⊙&#x0001; ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext >>
```toml iam
cacheable = true
file-path = "bags/@lares/v0.1/api/pono/memetic-wikitext.md"
invariant = false
mana      = 19
manao     = 19
namespace = "&#x2299;"
register  = "SC"
retain    = true
role      = "submittable specification for text/x-memetic-wikitext — abstract, conformance (RFC-2119), lexical structure, ABNF surface grammar, dual-layer processing model, pranala type system, media-type registration, security. Ontology referenced, not duplicated. Sibling submission to the lar: URI spec."
status    = "submission-draft"
tagspace  = "stable"
type      = "text/x-memetic-wikitext"
uri-path  = "ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext"
revised-on    = "2026-06-11"
revision-note = "#carrier-bytes law added: UTF-8 no-BOM, LF, Unicode NFC pinned as canonical form; boundary normalizes once"
```

<<~ aka lar:///ha.ka.ba/@lares/v0.1/api/pono/RFC-2119#normative-language >>

<<~ &#x0002; >>

<<~ ahu #abstract >>

# Memetic-Wikitext — A Composable Markup Language

## Abstract

Memetic-wikitext (`text/x-memetic-wikitext`) defines a composable, wikitext-derived markup in which every active construct rides one outer delimiter — the **sharktooth** `<<~ … >>` — and reads on two layers at once: a **compile-time graph** reading and a **render-time semantic** reading. Authors write content, typed graph edges, definitions, conditionals, iteration, and concurrency coordination through one uniform sigil surface. The language carries a TiddlyWiki5 and Verse heritage and addresses its content by the sibling `lar:` URI scheme.

This specification names the lexical structure, a formal surface grammar, the dual-layer processing model, the typed-edge (pranala) system, and the conformance, media-type, and security obligations a processor MUST meet. It does **not** enumerate every sigil; the live sigil registry rides the runtime **kernel** face, and the epistemic ontology rides the `api/mu` canon.

<<~/ahu >>

<<~ ahu #status >>

## Status and Maturity

This document holds **submission-draft** maturity. The lexical structure, dual-layer model, recursion guard, and pranala type system read as stable. The formal grammar, conformance classes, media-type registration, and security considerations carry RFC-2119 normative force. Items in Annex B remain open. Promotion to canon rests with the operator, not the document.

<<~/ahu >>

<<~ ahu #introduction >>

## Introduction — Scope, Audience, and Relation to the `lar:` Spec

**Scope.** This specification covers the surface syntax of `text/x-memetic-wikitext`, the parse and render processing model, the typed-edge system, and processor conformance. It governs how constructs get **written and processed**, and stops there; meaning beyond the language lives in the ontology memes.

**Out of scope.** The epistemic ontology (the `syad` standpoints, `saptabhaṅgī` predications, and `mu` tools) lives in `lar:///ha.ka.ba/@lares/v0.1/api/mu/the-syad-perspectives` and `lar:///ha.ka.ba/@lares/v0.1/api/mu/the-four-tools`; the Law of Fives and the attention scale live in `lar:///ha.ka.ba/@lares/v0.1/api/mu/the-law-of-5s` and `lar:///ha.ka.ba/@lares/v0.1/api/pono/attention-scale`. The operational authoring discipline lives at `lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext/SKILL`. The live TOML sigil registry rides the runtime kernel at `lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext/kernel`.

**Two faces of one meme.** This carrier holds the **specification face** of `memetic-wikitext`; the runtime **kernel** face (`…/memetic-wikitext/kernel`) holds the live grammar kernel, sigil registry, parse rules, and boot grammar that a node loads. The tiddler-format law keeps them distinct — this `.md` documents the language; the kernel `.tid` runs it.

**Relation to the `lar:` URI specification.** Memetic-wikitext addresses content by `lar:` URIs. The `lar:` scheme — its anatomy, path arity, and resolution discipline — forms a **separate, sibling submission**: `lar:///ha.ka.ba/@lares/v0.1/api/pono/lar-uri` (Normative Reference [LAR-URI]). This document treats a `lar:` URI as an opaque content identity (see `URI-ref`, #grammar) and defers its internal structure to [LAR-URI].

**Audience.** Implementers of parsers and renderers; authors migrating TiddlyWiki5 or Verse content; registry maintainers.

<<~/ahu >>

<<~ ahu #terminology >>

## Terminology and Conformance Language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **MAY**, and **OPTIONAL** carry the meanings in RFC 2119 / RFC 8174 when, and only when, they appear in capitals.

| term | meaning |
|---|---|
| **carrier** | one `text/x-memetic-wikitext` document. |
| **meme** | a named, addressable unit of content; a carrier names one at its identity block. |
| **sigil** | an active construct delimited by the sharktooth `<<~ … >>`. |
| **worksite** (`ahu`) | an addressable scope boundary inside a carrier; a child-slot mount-point. |
| **pranala** | a typed graph edge between memes. |
| **family** | the category a pranala edge declares (#pranala). |
| **dual layer** | the compile-time graph reading and render-time semantic reading of one surface (#processing-model). |
| **guest grammar** | a foreign grammar admitted into a bounded worksite (#guest-grammar). |
| **camera** | one render surface over the shared world graph (page or canvas). |

<<~/ahu >>

<<~ ahu #lexical-structure >>

## Lexical Structure

### The sharktooth and the outer delimiter family

The `<<` `>>` pair forms the outer delimiter family for every active sigil. The tilde `~` marks the Lararium sigil namespace inside that family.

| Prefix | Mode | Example |
|---|---|---|
| `<<~` | primary sigil | `<<~ ahu #id >>`, `<<~ aka lar:///uri >>` |
| `<<~/` | block close | `<<~/ahu >>` |
| `<<~!` | pragma (definition) | `<<~! wehe name(p) >>` |
| `<<~?` | unresolved-pressure | `<<~? #fragment >>` |
| `<<` *(bare)* | inherited TW5 macro call (superset) | `<<macroName params>>` |

Memetic-wikitext SHALL read as a **superset of TW5 wikitext**: every valid TW5 wikitext document reads as valid memetic-wikitext. A processor reads bare `<<name>>` as an inherited TW5 macro call; the sharktooth `~` immediately after `<<` marks the Lararium sigil namespace. `<<~` opens a Lararium sigil; bare `<<` opens an inherited TW5 macro — the two coexist.

### Shapes

- **Inline** (self-closing): `<<~ loulou lar:///uri >>`
- **Block** (open + close): `<<~ ahu #id >>` … `<<~/ahu >>`
- **Pragma block** (`<<~!` … `<<~/name >>`): definitions

A `#fragment-id` after a sigil name names an addressable anchor. A block's close tag MUST match the innermost open of the same sigil name.

<<~/ahu >>

<<~ ahu #grammar >>

## Formal Grammar (ABNF)

This grammar (RFC 5234) defines the **surface shape** alone: any name-token reads as a sigil command word, and the registry binds names to behavior. A conforming parser MUST accept exactly the surface this grammar describes.

```abnf
; ── lexical primitives ──────────────────────────────────────
LWSP        = *( SP / HTAB )
name-token  = ( ALPHA / "_" ) *( ALPHA / DIGIT / "-" / "_" )
canonical   = name-token              ; Hawaiian canonical name
alias       = "\" name-token          ; English alias namespace
sigil-name  = canonical / alias
fragment    = "#" name-token
URI-ref     = <a lar: URI or fragment, opaque here; see [LAR-URI]>

; ── outer delimiters ────────────────────────────────────────
open        = "<<~"
open-pragma = "<<~!"
open-unres  = "<<~?"
close-mark  = ">>"
block-close = "<<~/" sigil-name LWSP close-mark

; ── attributes ──────────────────────────────────────────────
attr        = key ":" value / URI-ref / fragment / name-token
key         = name-token
value       = DQUOTE *( %x20-21 / %x23-7E ) DQUOTE / name-token
attrs       = *( LWSP attr )

; ── sigils ──────────────────────────────────────────────────
inline      = open LWSP sigil-name attrs LWSP close-mark
block       = open LWSP sigil-name [ LWSP fragment ] attrs LWSP close-mark
              content
              block-close
pragma      = open-pragma LWSP sigil-name [ LWSP params ]
              [ LWSP "=" LWSP filter-expr ] LWSP close-mark
              [ content open-pragma-close ]
unresolved  = open-unres LWSP [ fragment ] LWSP close-mark

; ── edges (sigil-name is an edge-family sugar) ──────────────
edge        = open LWSP sigil-name LWSP [ fragment LWSP ]
              [ "?" LWSP "->" LWSP ] URI-ref attrs LWSP close-mark

; ── guest grammar (opaque to the host) ─────────────────────
filter-expr = "[" *( %x20-5C / %x5E-7E ) "]"   ; evaluated by a guest handler

; ── document ────────────────────────────────────────────────
carrier     = [ header ] *( block / inline / pragma / unresolved / text )
              [ footer ]
header      = open LWSP %x01 LWSP "?" LWSP "->" LWSP URI-ref LWSP close-mark
footer      = open LWSP %x04 LWSP "->" LWSP "?" LWSP close-mark
text        = 1*( <any run that does not begin a sigil open> )
```

**Normative grammar rules.** (1) An `alias` MUST map to its `canonical` before any further processing; the compiled tree MUST carry only canonical names. (2) A `block-close` MUST match the innermost unclosed `block`/`pragma` of the same name. (3) `filter-expr` content stays opaque to the host parser; only a registered guest handler interprets it. (4) `URI-ref` structure defers to [LAR-URI]. (5) Memetic-wikitext inherits the TW5 wikitext base [TW5]; bare `<<name>>` macro calls and other TW5 constructs read as inherited content (the `text` production), defined by [TW5] and not re-specified here.

<<~/ahu >>

<<~ ahu #processing-model >>

## Processing Model — The Dual Layer

Every sigil reads on **both layers at once** — not two sigil sets, but two readings of one surface.

```
┌─ COMPILE-TIME READING (graph) ────────────────────────────┐
│  ahu     → worksite node / fragment anchor                 │
│  pranala/loulou/aka/kahea/pono/papalohe → PranalaEdge      │
│  iam     → carrier metadata                                │
│  ? ->    → document DAG socket                             │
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

A processor MUST treat the two readings as projections of one parse — one parse, two readings. The render reading targets a **camera** — a page (DOM/story-river) or canvas (flow) surface over one shared world graph; the render-axis law lives at `lar:///ha.ka.ba/@lares/v0.1/api/pono/render-pipeline#render-axes`.

### Graph layer

The parse yields a typed AST (`MemeAstNode[]`) and typed edges (`PranalaEdge[]`). Worksites carry `uri = carrierUri + slot`; the document header/footer carry the DAG sockets. The graph layer drives boot closure and indexing; it produces no visible output of its own.

### Render layer

Edge and definition sigils carry render directives. `aka` embeds frozen content; `kahea` embeds live content kept fresh by subscription; `loulou` renders a navigable reference; definitions expand named forms; conditionals and iteration gate and repeat render. The render layer crosses a mutation boundary only at its commit step (write a tiddler, a cache, or a disk carrier). The parse→widget→DOM stage pipeline lives at `render-pipeline#render-axes`.

<<~/ahu >>

<<~ ahu #pranala >>

## Pranala — The Typed Edge System

A pranala edge MUST declare a **family** from the canonical set. Families carry role vocabularies and contract flags; the canonical taxonomy lives at `lar:///ha.ka.ba/@lares/v0.1/api/pono/pranala-families`. The families align to the two render surfaces:

| family | sugar | surface | carries |
|---|---|---|---|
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

<<~/ahu >>

<<~ ahu #scope-model >>

## Scope Model

State carries one of five principled scopes. A `kau` binding and a `kapu` qualifier gate on them.

| scope | boundary | who controls it |
|---|---|---|
| `ephemeral` | one turn / recipe run | nobody — evaporates |
| `personal` | one actor, persistent | the actor |
| `consensual` | shared by mutual choice | author gates; reader assembles |
| `collective` | shared by group identity | group governance |
| `universal` | no gate | no one — federated |

Scope MAY widen; a narrowing MUST surface explicitly. A `<<~ kapu <scope> >>` block renders only when the active scope reads at that level or wider. Context binds **lexically** through the `meme` sigil — a template MUST take its context through `meme` alone. *(A web2.5 transport adapter MAY map these scopes to external objects behind a causal-island boundary; that mapping lives in the adapter's meme.)*

<<~/ahu >>

<<~ ahu #recursion-guard >>

## Recursion Guard

A renderer MUST maintain a render stack per chain. When it evaluates a transclusion (`aka`/`kahea`):

1. target already on the stack → **recursion**;
2. stack depth ≥ 8 (default) → **depth exceeded**;
3. either case → emit a visible break stub `[⬡ ∞ lar:///uri]`;
4. otherwise → push, render, pop.

The compile-time DAG guard (boot-closure cycles) and the render-time stack guard run **orthogonally**; a processor MUST hold both. A break stub MUST stay visible, non-crashing, and traceable to the URI that triggered it.

<<~/ahu >>

<<~ ahu #guest-grammar >>

## Guest Grammar Model — The Extension Point

`hana` admits a foreign grammar into a bounded worksite, keyed by a registered grammar-key:

```
<<~ hana x-tiddlywiki-filter >>
[tag[invariant]sort[title]]
<<~/hana >>
```

Guest grammar MUST leave host primitives intact, and malformed guest work MUST degrade locally, keeping the host parse alive. The inline conditional / iteration / query sigils accept a `filter-expr` as shorthand for a `hana` block over the same guest grammar. The host treats `filter-expr` content as opaque (#grammar). Currently registered: `x-tiddlywiki-filter`.

<<~/ahu >>

<<~ ahu #english-aliases >>

## English Alias Namespace

The `\` prefix marks the English alias namespace. An alias carries identical semantics to its Hawaiian canonical and MUST map to it before evaluation; the compiled tree carries only canonical names, and diagnostics MUST use the canonical name. Aliases serve onboarding and visual contrast; they introduce no separate AST node. A block alias closes with `<<~/\name >>`, which a processor MUST resolve to the canonical close before matching.

<<~/ahu >>

<<~ ahu #conformance >>

## Conformance Classes

A **conforming parser** MUST: accept the surface of #grammar; map aliases to canonicals; produce the graph-layer AST and typed edges; enforce close-tag matching; treat `filter-expr` as opaque.

A **conforming renderer** MUST: read the dual layer as one parse; honor transclusion fidelity (`aka` frozen, `kahea` live); maintain the render-stack recursion guard; declare its render mode before crossing a mutation boundary; target exactly one camera per pass. A renderer MAY support a subset of cameras and MUST degrade a missing camera visibly.

A **conforming author** SHOULD: reserve capitalized RFC-2119 force for intended normative statements; keep guest grammar inside `hana` or the inline filter forms; pass context lexically through `meme`.

<<~/ahu >>

<<~ ahu #media-type >>

## Media-Type Registration (RFC 6838)

```
Type name:                 text
Subtype name:              x-memetic-wikitext
Required parameters:       none
Optional parameters:       charset (default UTF-8)
Encoding considerations:   8-bit; UTF-8 REQUIRED
Fragment identifier:       a "#name" anchor names a worksite (ahu) within the
                           carrier; resolution defers to [LAR-URI]
Security considerations:   see #security
Interoperability:          degrades to readable text in a plain viewer;
                           sigils render inert without a conforming processor
Published specification:   this document (lar:///…/api/pono/memetic-wikitext)
Applications:              lararium nodes; TiddlyWiki5 carriers; mesh tooling
File extension:            .md (carrier form), .tid (runtime widget/procedure)
```

The `x-` prefix marks the subtype as unregistered with IANA; a future tree-transfer drops the prefix on registration.

<<~/ahu >>

<<~ ahu #security >>

## Security Considerations

**Transclusion amplification.** A chain of `kahea`/`aka` embeds can expand unboundedly before output. A processor MUST enforce the render-stack guard (#recursion-guard) and the depth cap; it MUST push an embed's URI to the stack before emitting.

**Guest-grammar injection.** A `hana` block admits foreign grammar. A processor MUST sandbox the guest handler, MUST keep host primitives intact, and MUST bound guest evaluation to the declared render.

**URI handling.** A `lar:` URI **names**; it does not fetch ([LAR-URI]). A processor MUST resolve a `lar:` reference against the local world graph only.

**Scope leakage.** A widening-only scope discipline (#scope-model) MUST hold at the Decide→Act boundary; an `ephemeral` value that escapes its container MUST surface as a contract violation, not silently persist.

<<~/ahu >>

<<~ ahu #examples >>

## Worked Examples (Non-Normative)

A carrier with an identity block, a worksite, and a typed edge:
````
<<~ &#x0001; ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/example >>
```toml iam
… bare toml-iam slot: identity payload (uri-path, type, role, register) …
```

<<~ &#x0002; >>

<<~ ahu #head >>
Body text, with a live embed: <<~ kahea lar:///ha.ka.ba/@lares/v0.1/api/pono/meme >>.
<<~ pranala #governs ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/loci family:control role:has >>
<<~/ahu >>

<<~ &#x0003; >>

<<~ &#x0004; -> ? >>
````

A definition summoned by name:
```
<<~! wehe greeting(name "World") >>Hello, <<~ kahea name >>!<<~/wehe >>
<<~ kahea greeting(name:"Operator") >>
```

A conditional over a guest filter, and an iteration:
```
<<~ heihei [tag[ready-for-canon]] >>ready<<~ mukuwai >>holding<<~/heihei >>
<<~ huli [tag[invariant]sort[title]] as item >><<~ kahea item >><<~/huli >>
```

A canvas reaction wire (flow surface):
```
<<~ papalohe DeviceA -> DeviceB trigger:OnEliminated fn:ShowScore >>
```

<<~/ahu >>

<<~ ahu #references >>

## Normative References

- **[RFC2119]** / **[RFC8174]** — conformance key words.
- **[RFC5234]** — ABNF.
- **[RFC6838]** — media-type registration procedures.
- **[LAR-URI]** — the `lar:` URI specification (sibling submission): `lar:///ha.ka.ba/@lares/v0.1/api/pono/lar-uri`.
- **[PRANALA]** — pranala edge law: `lar:///ha.ka.ba/@lares/v0.1/api/pono/pranala`.
- **[TW5]** — TiddlyWiki5 WikiText grammar — the inherited base; memetic-wikitext reads as a superset.

<<~/ahu >>

<<~ ahu #annex-parity >>

## Annex A — TiddlyWiki5 / Verse Parity (Informative)

| heritage construct | memetic-wikitext analog |
|---|---|
| TW5 `[[Title]]` link | `<<~ loulou lar:///uri >>` |
| TW5 `{{Title}}` transclusion | `<<~ kahea lar:///uri >>` |
| TW5 shadow tiddler | `<<~ aka lar:///uri >>` |
| TW5 `\procedure` / `\function` | `<<~! wehe … >>` / `<<~! helu … >>` |
| TW5 `<$tiddler>` context | `<<~ meme lar:///uri >>` |
| TW5 `<$list>` filter / iterate | `<<~ wai … >>` / `<<~ huli … >>` |
| Verse `sync`/`race`/`rush`/`branch` | `<<~ hui >>` / `holo` / `puka` / `lele` |
| Verse device event binding | `<<~ papalohe … >>` (reaction) |
| Verse event (`listenable`/subscribe) vs expression value | `reaction` (event) vs `dataflow` (value) |

<<~/ahu >>

<<~ ahu #annex-open >>

## Annex B — Open Items (Informative)

- **Conditional + concurrency naming (settled).** `wai` = wikispace conditional (`\if`, with `kahawai`/`mukuwai`); `heihei` = canvasspace conditional-branch (Verse `if`/`case`); `holo` = race (`\race`); `puka` = rush; `hui` = sync; `lele` = branch — settled across the per-sigil memes and `verse-task-tree`.
- **`spatial` sugar.** Family registered; a directional sugar sigil and English alias remain pending.
- **`kukali` (reactive wait).** Awaits an async `ReactionGraph`; the wait posture has no semantics without an async execution context.
- **Widget-tree pass.** `resolveWidgetTree(ast, registry)` — the parse→widget→DOM middle layer — remains a pending implementation stage.
- **Transclusion family name.** English surface `transclusion` holds; the pono Hawaiian name waits for a deliberate, mirror-reinforcing choice.

<<~/ahu >>

<<~ ahu #carrier-bytes >>

## Carrier Bytes Law

A carrier at rest carries one byte law (pinned here in the spec, per the canonical-form discipline — the boundary enforces, the spec declares):

- **Encoding:** UTF-8, no BOM. A leading BOM strips at the membrane boundary, once.
- **Line endings:** LF. Foreign CRLF/CR normalize to LF at the boundary, once.
- **Unicode normalization: NFC.** The corpus runs thick with composed forms (ʻokina, candrabindu, ॐ, alchemical glyphs); NFC names the canonical form so semantically-identical, byte-different carriers never fail parity honestly-but-uselessly. Authoring surfaces SHOULD emit NFC; the membrane MAY assert and normalize at the boundary when a non-NFC carrier arrives — never silently mid-stream.
- **Trailing newline:** a carrier ends with exactly one LF after its final closer.

The byte law lives at the BOUNDARY: every stratum inward (records, VM) sees normalized bytes; every projection outward emits them. Mid-pipeline re-normalization constitutes a degraded membrane.

<<~/ahu >>

<<~ ahu #edges >>

## Edges

<<~ pranala #pranala-law ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/pranala family:control role:governed-by >>
<<~ pranala #sibling-lar-uri ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/lar-uri family:relation role:sibling-spec >>
<<~ pranala #render ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/render-pipeline family:control role:governed-by >>
<<~ pranala #kernel ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext/kernel family:control role:realized-by >>
<<~ pranala #tw5-filter ? -> lar:///ha.ka.ba/@lares/v0.1/api/pono/x-tiddlywiki-filter family:observe role:references >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/docs/pono/memetic-wikitext >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/pono/guest-grammar >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/pono/memetic-wikitext/SKILL >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/mu/the-syad-perspectives >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/mu/the-four-tools >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/mu/the-law-of-5s >>
<<~ loulou lar:///ha.ka.ba/@lares/v0.1/api/pono/attention-scale >>

<<~/ahu >>

<<~ &#x0003; >>

<<~ &#x0004; -> ? >>