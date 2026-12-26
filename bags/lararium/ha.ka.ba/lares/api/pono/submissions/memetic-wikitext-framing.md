---
author: "Joshua Fontany <joshua.fontany@gmail.com>"
cat: "info"
date: "2026-10-03"
docname: "draft-fontany-memetic-wikitext-framing-00"
ipr: "trust200902"
lang: "en"
source: "lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing"
source-check: "ni:///sha-256;28dcwAGn-rFiGnY9lwfvyfjUfT2ggpQO-5FKhh8t-qo"
title: "lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing"
tongue: "x-lares>en"
variant: "kramdown-rfc2629"
normative:
  RFC2119:
  RFC8174:
---


The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.

<a id="abstract"></a>

# Memetic-Wikitext Carrier Framing

## Abstract

This specification defines the **carrier frame**: the marks, declaration, and integrity check that wrap
one memetic-wikitext document for carriage and rest. A framed document — a **carrier** — opens on a
declaration naming its grammar and a heading naming its address, bounds its text between explicit marks,
and carries a block check any holder can verify with no registry, no fetch, and no parser. The frame
descends from character-oriented transmission framing (SOH · STX · ETX · EOT, 1963) with every control
character spelled as a printable HTML character reference, so a carrier stays legible text end to end.

The frame brackets what a document says without joining it: one document travels under different framings,
and one frame carries any document. The language framed here rides the sibling specification
[MEMETIC-WIKITEXT]; the addresses the frame declares ride [LAR-URI]. The Lar keeps the frame — the
guardian at the threshold of the place, naming it on the way in and pouring the libation on the way out.

<a id="status"></a>

## Status and Maturity

This document holds **submission-draft** maturity. The control set, spine order, block-check form, and
byte law read as stable; the conformance clauses and frame-security analysis carry RFC-2119 normative
force. Items in the open annex remain open. Promotion to canon rests with the operator, not the document.

<a id="introduction"></a>

## Introduction — Scope, Audience, and Relation to the Sibling Specifications

**Scope.** This specification covers the transmission frame alone: the declaration register, the control
marks and their slots, the block check and its verdicts, the canonical form a writer owes, the carriage
strata, the health gradient, and the byte law at the boundary. It governs the **wrapping, carriage, and verification** of a
document, and stops there.

**Out of scope.** The markup language inside the frame — lexical structure, grammar, processing model,
typed edges — lives in [MEMETIC-WIKITEXT]. The `lar:` URI scheme the heading declares lives in
[LAR-URI]. Stream framing stands anticipated rather than precluded (#/frame-security): this frame frames
**records**. **One file frames one carrier**: a second heading, a second text frame or a second close
anywhere in a file reads torn, never as a second carrier; a stream of carriers belongs to the
SYN-framed profile (`&#x0016;`, held in reserve), which defines its own division and resynchronisation.

**Relation to the language.** The frame and the language divide at one joint: a **document** encodes one
meme's structure and nothing else; a **carrier** wraps a document in this frame. The grammar here
composes over an opaque `document` production imported from [MEMETIC-WIKITEXT] #grammar, and nothing in
this specification reads inside it.

**Audience.** Implementers of carrier readers, relays, and consumers; operators of bags and sync
boundaries; authors of migrations and independent implementations.

<a id="terminology"></a>

## Terminology and Conformance Language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **MAY**, and **OPTIONAL** carry the meanings in RFC 2119 / RFC 8174 when, and only when, they appear in capitals.

| term | meaning |
|---|---|
| --- | --- |
| **document** | one meme's encoded structure; defined by [MEMETIC-WIKITEXT] #abstract-syntax. |
| **carrier** | one document standing in the frame this specification defines. |
| **frame** | the control marks bracketing a carrier: heading, text, and transmission bounds (#/control-set). |
| **mark** | one control character the frame stands for, named by a `code=` parameter. |
| **slot** | a named parameter a given mark carries; the mark decides which slots apply. |
| **declaration** | a `<<!WORD>>` statement read before content, selecting or constraining the grammar (#/declaration-register). |
| **namespace** | the resonance glyph a carrier's heading states, naming which layer authored it (#/resonance). |
| **heading** | the SOH routing zone: the frame identity and transport-level bindings; authorial root metadata is body content (#/authoring). |
| **block check** | a check computed over the framed span, carried as the ETX mark's `bcc` value (#/control-set). |
| **carrier reader** | a processor reading and minting the frame: marks, declaration, boundary normalization, the check. |
| **consumer** | a processor admitting carriers to a bag; the verdict obligations (#/the-touchstone) bind here. |

The umbrella **processor** class and its other subclasses (parser, renderer) stand in
[MEMETIC-WIKITEXT] #conformance; an obligation stated there on **a processor** binds the carrier reader
and consumer here as well.

<a id="conformance"></a>

## Conformance Classes

Two kinds of thing conform: the **carrier** (the artifact) and the frame-side processors — **carrier
reader** and **consumer**. Authors carry SHOULD-strength guidance only: the corpus gets written by hand,
and the projection re-mints what a hand leaves non-canonical.

A **conforming carrier** MUST: state `code=` as the first parameter of every frame sigil (#/control-set);
stand its frame marks on the control head `<<^` alone (#/frame-head-lock); hold its marks in spine order
where present (#/carrier-spine); and carry at most one text frame (#/the-touchstone). A carrier that fails
a clause still parses — graceful parsing holds — and parses as a carrier in fault, the gradient naming
what it lacks (#/the-gradient).

A **conforming carrier reader** MUST: read the frame's `code=` parameter to identify each mark
(#/control-set); read a leading `<<!DOCTYPE>>` before selecting a grammar (#/declaration-register);
accept a carrier that states no frame and MINT the frame AND the declaration on projection (#/authoring);
divide the carrier through the fence mask (#/frame-head-lock); normalize bytes once at the boundary
(#/carrier-bytes); and report a missing block check as **absent** rather than as a failed one
(#/control-set).

A **conforming consumer** MUST honour the verdict obligations (#/the-touchstone): surface a `stale`
to its operator before any bag admission, refuse `torn`, read absence as `absent` — refusing admission
only under a policy it declares — and hold `bare` whole as one record, flagged UNSTABLE.

<a id="grammar"></a>

## Formal Grammar (ABNF)

This grammar (RFC 5234) composes the frame around an opaque `document`. The productions `macro-call`,
`call-param`, `tick-literal`, `LWSP`, `name-token`, and `URI-ref`, and the claimed macro names `control`
(`^`) and `declaration` (`!` 1*ALPHA), import from [MEMETIC-WIKITEXT] #grammar; this document never restates them.
Every frame construct stands as a `macro-call` in the host's reading, exactly as every sigil does.

```abnf
; ── the carrier frame ───────────────────────────────────────
frame       = "<<" control LWSP code-param *( LWSP call-param ) LWSP ">>"
code-param  = "code=" BACKTICK "&#x" 4HEXDIG ";" BACKTICK
header      = "<<" control LWSP code-param [ LWSP ns-param ]
              LWSP from-param LWSP to-param LWSP ">>"
ns-param    = "namespace=" tick-literal
from-param  = "from=" BACKTICK "?" BACKTICK
to-param    = "to="   BACKTICK ( "?" / URI-ref ) BACKTICK
footer      = "<<" control LWSP code-param LWSP to-param LWSP ">>"

; ── the declaration register (#/declaration-register) ────────
doctype     = "<<" declaration LWSP "type=" BACKTICK root-name BACKTICK
              LWSP "spec=" BACKTICK URI-ref BACKTICK LWSP ">>"
root-name   = name-token [ "+" name-token ]        ; [RFC6839] suffix

; ── the block check (#/control-set) ──────────────────────────
check       = "ni:///" alg ";" 1*( ALPHA / DIGIT / "-" / "_" )
                                                   ; [RFC6920]; base64url, no padding
alg         = 1*( %x61-7A / DIGIT / "-" )

; ── the carrier ─────────────────────────────────────────────
carrier     = [ doctype ] [ header ] heading
              [ text-open ] document [ text-close ]
              [ footer ]
heading     = <frame identity, bearing, and transport bindings only; the SOH zone per #authoring>
document    = <one meme's encoded structure, opening on the root identity fence;
              [MEMETIC-WIKITEXT] #grammar>
text-open   = frame                                ; code &#x0002; — STX
text-close  = "<<^ code=" BACKTICK "&#x0003;" BACKTICK
              [ " bcc=" BACKTICK check BACKTICK ] ">>"  ; ETX, the check in its slot
```

**Normative grammar rules.** (1) A `frame` sigil MUST state `code=` as its first parameter; the
remaining slots belong to the mark that code names (#/control-set). (2) Every frame part reads optional
at ARRIVAL — the frame mints at projection, never as a demand on arrival (#/authoring) — and where the marks stand, spine order
MUST hold (#/carrier-spine). (3) The `check` rides the `text-close` sigil's `bcc` slot as its final
named value, one space before it and one backtick each side; the digest reads the span with that
`` bcc=`…` `` run deleted, and any other ETX spelling reads torn (#/control-set). (4) The composition wraps `document`
without entering it; everything inside defers to [MEMETIC-WIKITEXT].

<a id="doctype"></a>

## The DOCTYPE — declaring an extension of TW5 wikitext

Every carrier opens by naming the grammar that reads it:

```
<<!DOCTYPE type=`memetic-wikitext+tiddlywiki` spec=`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`>>
```

**The root name carries an RFC 6839 structured syntax suffix.** A `+suffix` names the base syntax a
format BUILDS ON — `image/svg+xml` reads as SVG built on XML, and `memetic-wikitext+tiddlywiki`
reads as memetic-wikitext built on TW5 wikitext. The superset relation this spec asserts in prose
([MEMETIC-WIKITEXT] #lexical-structure) rides in the type name itself, in the form a media-type registry already understands.

**The shape follows HTML5-minimal SGML.** `<!DOCTYPE html>` collapsed SGML's full
`<!DOCTYPE root PUBLIC "fpi" "system">` to keyword plus root name; this keeps that collapse and lets
the `lar:` URI stand where the system identifier stands. Two standards, both recognisable on sight,
neither invented here.

**The root name carries no `text/`, and that division carries the point.** A DOCTYPE names a DOCUMENT TYPE;
`<!DOCTYPE html>` writes `html`, never `text/html`. The media type has its own home and always has —
the tiddler's `type:` field, and the `type` line in every carrier's meta block. One name per relation:
the DOCTYPE says WHICH GRAMMAR READS THIS, the `type` field says WHAT THIS CARRIES TO A TRANSPORT. Folding
the media type into the DOCTYPE slot would put both under one name for no gain.

**The media type follows the same suffix** ([MEMETIC-WIKITEXT] #media-type): `text/memetic-wikitext+tiddlywiki`.
The suffix states a structural fact about the syntax and holds whatever name the subtype takes; the
`x-` spellings file as deprecated read-side aliases there (an IANA registry status).

<a id="declaration-register"></a>

## Carrier Frame — The Declaration Register

`<<!WORD …>>` opens a SECOND frame register, and the two divide by layer rather than by taste:

<<~ moves name=`declaration` params=`states/what-must-hold-BEFORE-a-transmission on/the-carrier if/read-first do/select-the-grammar`>>
<<~ moves name=`control` params=`marks/a-POSITION-WITHIN-a-transmission on/the-stream if/framing do/open-close-or-end`>>

**A declaration names no position.** `&#x0001;` opens a heading, `&#x0003;` ends text, `&#x0004;` ends
transmission — every control mark names a place inside one act of sending. `<<!DOCTYPE …>>` names
which grammar reads that act at all, and in the received framing nothing precedes SOH. Giving both one
opener would put two relations under one head, deliberately, for the first time in this grammar.

**`<<!` reads on arrival.** SGML has spelled a markup declaration `<!DOCTYPE …>` since 1986 and HTML
carries it to every page; the doubled bracket costs a reader who has seen one exactly nothing. That
matters here more than anywhere else in the corpus, because the declaration stands as the FIRST LINE of every
carrier — the one line a stranger meets before knowing any of this.

### The declaration precedes its grammar, never the file

**Byte zero belongs to the outer reader.** A markup declaration has claimed first position since SGML,
and it has never claimed it alone: `<?xml … ?>` outranks `<!DOCTYPE>`, a BOM outranks both, and a
`#!` shebang outranks everything because an operating system says so. Each claimant knows its place and
none negotiates.

So the declaration's claim reads weaker and truer than "first": **it MUST precede the grammar it
declares**, and nothing else. A carrier MAY open on a FOREIGN HEADER — YAML front-matter, a shebang, a
BOM — where an outside consumer requires one, and the declaration follows it.

<<~ moves name=`prologue` params=`admits/a-foreign-header on/byte-zero if/an-outside-reader-requires-it do/yield-the-slot`>>

### And the FORM stands bare

A declaration stands bare on its own line in every carrier this grammar reads. A carrier answers
to this grammar alone, so its declaration stands where the grammar reads it, and nothing asks it to
hide inside a comment.

The order stands fixed:

| position | claimant | required by |
|---|---|---|
| 0 | BOM | encoding detection |
| 1 | foreign header — YAML front-matter, shebang | the outside consumer that reads this file too |
| 2 | `<<!DOCTYPE …>>` | this grammar |
| 3 | ``<<^ code=`&#x0001;` …>>`` | this carrier |

**The DOCTYPE and the SOH bind tightly.** Nothing stands between them. That pair carries the invariant a
processor enforces; what precedes the pair belongs to whoever else reads the file.

One file then serves two readers. A skill loader reads front-matter at byte zero and stops; this grammar
skips the foreign header and reads its own declaration below. The alternative — one file per reader,
maintained by hand — repeats the twin-drift this corpus already keeps a witness against.

**The register takes members, not exceptions.** `!DOCTYPE` stands first; the register admits further
`!WORD` declarations under the same law — read before content, selecting or constraining the grammar,
never performing a move the renderer runs. A `!WORD` that acts belongs in the speaking set.

<a id="carrier-spine"></a>

## The Carrier Spine — Four Required Sigils

A carrier travels as one framed transmission. It opens on a heading that names the place (**SOH**), enters its text (**STX**), ends its text (**ETX**), and closes the transmission, releasing it forward (**EOT**). A complete carrier stands all four, in this order; a carrier arriving with absent marks reads at its corresponding gradient, and the projection mints the complete frame (#/authoring).

| Sigil | Form | Role | Byte | Kapu byte |
|---|---|---|---|---|
| --- | --- | --- | --- | --- |
| **SOH** | ``<<^ code=`&#x0001;` from=`?` to=`lar:///URI`>>`` | Start of Heading — the Lar takes its post and names the place with its `lar:` bearing | `0x01` | DC1 `0x11` |
| **STX** | ``<<^ code=`&#x0002;`>>`` | Start of Text — cross the threshold; the body opens | `0x02` | — |
| **ETX** | ``<<^ code=`&#x0003;` bcc=`ni:///sha-256;…`>>`` | End of Text — the body closes, carrying its check in the `bcc` slot; the hearth banks | `0x03` | — |
| **EOT** | ``<<^ code=`&#x0004;` to=`?`>>`` | End of Transmission — the libation pours; the carrier releases to the crossroad | `0x04` | — |

**Kapu** names the restricted, admin-only trust tier (#/trust-tiers); the kapu byte column gives each mark's substitute code in that tier.

**The frame — routing, then document.** The protocol law pins the zones: SOH opens the routing heading, STX opens the checked document body. The root `toml meta` block opens the authored body after STX, alongside local metadata blocks inside `ahu` and `fragment`.

````
<<^ code=`&#x0001;` namespace=`⊙` from=`?` to=`lar:///URI`>>   SOH · open heading
  ‹routing only — authorial identity begins after STX›
<<^ code=`&#x0002;`>>                                 STX · open text (body)
  ```toml meta                                              root tiddler fields
  ```
  <<~ kanawai uri=`lar:///…RFC-2119`>>                        authored relation
  # title · ## sections · #edges                       the text (body)
<<^ code=`&#x0003;`>>                                 ETX · close text
<<^ code=`&#x0004;` to=`?`>>                            EOT · release
````

**The mark names the control byte.** Each sigil states its C0 control character as a named `code=` param; the mnemonic (SOH/STX/ETX/EOT) carries the reading, the byte carries what the parser frames on. STX carries that one param and nothing else; ETX carries it and, once sealed, one `bcc` value — each opens or closes the text and states no bearing.

**The frame, in the transmission register and the mythic one at once:**

- **SOH** — Start of Heading. The transmission opens on its heading; the parser reads identity before content. The Lar wakes at the doorpost and speaks the name of the place — the `lar:///` bearing the carrier will keep.
- **STX** — Start of Text. The heading ends, the body begins. One steps across the threshold into the dwelling.
- **ETX** — End of Text. The body stands complete. The hearth banks; the room falls quiet.
- **EOT** — End of Transmission. The frame closes and hands forward on ``to=`?` `` — resumption unknown. The libation pours at the crossroad; the message goes out to wherever the road runs. EOT stands as the carrier's own `yield`.

**SOH and EOT echo the bearing vectors.** SOH opens facing a bearing (``from=`?` to=`lar:///…` ``) as the `aim` firing opens a turn; EOT releases to the unknown (``to=`?` ``) as the `yield` firing closes one. The spine frames a meme the way the turn-frame frames an exchange.

<a id="bearing-pair"></a>

## The Bearing Pair — one edge, two orientations

The frame's heading and its close both carry a bearing pair, and they carry ONE relation read from two ends:

| mark | form | source | target |
|---|---|---|---|
| SOH | ``from=`?` to=`lar:///…` `` | unresolved | known — the carrier arriving at its address |
| EOT | ``to=`?` `` | known | unresolved — the carrier departing into open bearing |

**`?` names an unresolved bearing**, never a keyword and never a name — and it rides as the VALUE of the
end it answers for, ``from=`?` `` or ``to=`?` ``, never bare. A bare `?` names nothing and reads as content. The
control-soh scan captures the `to=` value as a group, so the bearing rides as PARSED STRUCTURE rather
than as decoration inside the line.

### Why the pair carries the relation

**No arrow stands between the two ends of a bearing.** One reading holds that a named parameter states a PROPERTY — *this carrier has a lar value* — while an arrow states a RELATION — *this carrier resolves toward that address* — and so seats an arrow between the values with named params in front of it. This specification reads the pair itself as the relation: `from=` names one end and `to=` names the other, and a processor that reads both attributes recovers the edge with no special token. A bare `->` demanded a hand-rolled scan beside the host's parser; the pair rides the host's own attribute reader, a backtick value after a name. The property-and-relation reading keeps one lesson: both ends belong to ONE call, so SOH carries `from` and `to` together, and EOT carries `to` alone, its source standing as the carrier itself. Writers write `from` first; readers take either order. An arrow INSIDE a value stays (a ladder, a gauge slide), and a prose marker (`->✶`) keeps its arrow and its editor scope.

### A declared unresolved bearing, distinct from a dangling link

Nelson's indictment of embedded one-way links names the failure exactly: an address that outlived its
target and never said so, surfacing at access time to whoever trusted it. Xanadu's cure lifts links
out of documents so content may move beneath them.

The arrow answers the same failure from the other side. It stays embedded and makes its SOURCE
self-resolving — `?` reads as *wherever this carrier stands* at read time — so the carrier moves and
its outbound bearing travels with it. And ``to=`?` `` declares the dangle rather than suffering it: a
frontier, honestly marked, the way a MUD room's exit to an unbuilt room reads as an open edge and never
as an error.

**A declared unresolved bearing never reads as a dangling link. A dangling link names an unresolved bearing that
lied about its resolution.** The same cut runs through the block check (`absent` never `stale`)
and through the ward's infelicities (a misfire voids, an abuse rings hollow): ABSENCE DECLARED and
ABSENCE DISCOVERED stand as different facts, and every instrument here that conflated them read useless.

<a id="control-set"></a>

## Carrier Frame — The Control Set

The bytes law says what composes a carrier; the frame law says how the marks stand on it. Both pin here, per
the canonical-form discipline — the boundary enforces, the spec declares.

### One sigil, dispatched by code

The frame speaks through ONE sigil, `<<^ …>>`, parameterised by the control character it stands for.
`code=` selects the mark; the remaining slots belong to that mark alone. One name, one relation — the
frame position — with the code as a parameter, the way `lares` carries `aim` and `yield` through a
single vector.

**The definition reads as native as the call.** `^` names a TW5 procedure, defined in TW5's own pragma
syntax and accepted by TW5's own pragma parser; the call stands as a TW5 macro call ([MEMETIC-WIKITEXT] #lexical-structure). A
processor binds the name; nothing about either side asks the host for an extension.

```
\procedure ^(code)
<<^ code=`&#x000N;`>>
\end
```

### Named, equals-paired, TW5-native

Slots read ``name=`value` ``, the host's own calling syntax: a parameter labelled with its name and `=`,
its value in a backtick run (the call side; a `\procedure` definition keeps its quoted defaults). A frame
that reads correctly in the host's calling syntax enacts a call in that host, never a lookalike. The
equals-paired shape also reads in TW5 tiddler-field headers; the quote marks of YAML, JSON and CSS differ
from the backtick, and the frame claims no lookalike there.

**The equals, and the spec writes only that.** TW5 takes `=` or `:` between a name and its value, and
they part company past that point: ONLY `=` admits a filtered, indirect, macro or substituted value,
and `:` additionally demands a strict identifier name so `$:/foo` never mis-reads as a parameter.

A frame that took the narrower separator would forbid, at every call site it governs, the one form
that reaches a computed value. **The spec writes `=` and a call never writes `:`**; TiddlyWiki's
parser reads both, and the house reader refuses `:` in a call rather than tolerating it.

### The marks that stand

| code | mark | slots | carries |
|---|---|---|---|
| `&#x0001;` | SOH | `code` `namespace` `bearing` `uri` | the carrier declares itself and its canonical address |
| `&#x0011;` | SOH₂ | `code` `namespace` `bearing` `uri` | the second heading form |
| `&#x0002;` | STX | `code` | text begins |
| `&#x0003;` | ETX | `code` `bcc` | text ends; the block check rides the `bcc` value |
| `&#x0004;` | EOT | `code` `target` | transmission ends, bearing forward |

### The block check

The `bcc` slot carries a check over the framed span. Normatively:

- **Span:** the first character of the STX sigil through the last character of the ETX sigil, inclusive.
  The check covers the marks that bound it. It rides inside that span, in the ETX mark's own `bcc`
  slot, so one self-exclusion rule stands: the deletion below.
- **Form:** `ni:///sha-256;<base64url>` — an RFC 6920 named-information URI carrying the FULL SHA-256
  over the span's UTF-8 bytes, base64url without padding, canonical-or-reject: a verifier re-encodes
  what it computed and compares whole strings, so every non-canonical spelling of the final character
  refuses for free. Full width, never truncated — a digest sized against accident meets an adversary
  eventually, and a reader's short form derives at print time rather than living in the bytes. The
  namespace rides the heading, never the check: the digest binds bytes, and bytes carry no vibration.
- **Parameter, deleted before the digest.** `bcc` names the ETX mark's final named value —
  ``<<^ code=`&#x0003;` bcc=`ni:///sha-256;…`>>``, one space before it, one backtick each side. The
  digest reads the span with that one `` bcc=`…` `` run deleted, leading space included: the rule DKIM
  wrote for its own self-covering signature ([RFC6376] §3.7 empties the `b=` value before hashing).
  What remains closes on ``<<^ code=`&#x0003;`>>``, so every check minted while the value trailed the
  closer carries over byte for byte. The deletion runs only where the run closes the sigil in that one
  spelling; every other ETX spelling — a doubled run, a run off its final seat, a foreign param, an
  unticked or double-ticked value, a value outside the `check` shape, a doubled space — reads torn
  before any digest runs. So the run's value stays the only byte two carriers may differ in under one
  verdict, and that value must equal the recomputed check. One word for where a check sits has admitted
  two readings before (RFC 3230 fell to exactly that), so this one pins: the final `bcc` value, and
  nowhere else. The deletion stays lexical, inside the one sigil the span scan already found — a relay
  still reads raw bytes in one scan.
- **The span binds the FRAME'S BYTE SPELLING, and that binding lets the check compute.** The span opens on the
  STX sigil and closes on the ETX sigil, so those sigils' own bytes ride inside it. A frame migration —
  a mark gaining a named parameter, a spacing rule settling — moves them, and every check computed
  before it would read `stale` over a body nobody touched, reporting corruption where a grammar
  merely evolved.
- **The span's open and close each take a FIRST, never a choice.** The span opens on the first unmasked
  STX and closes on the first unmasked ETX AFTER it, and that ETX MUST stand alone: a second
  unmasked ETX inside the opened span — or an unmasked ETX standing ahead of the opened STX — reads as a
  frame fault, named and reported, never a question of whether a reader should take the first terminator or
  the last. Lineage: ISO 1745 and ECMA-16's basic mode, and IBM BSC beside them, read the first
  unescaped terminator a transmission offers, because their transparency mechanism (DLE-stuffing)
  guarantees exactly one stands unescaped; this frame's fence mask stands in that transparency's place,
  masking every terminator a fenced example or quoted lesson wears so the one left unmasked stands, by
  construction, alone. RFC 3230 fell to leaving a span's own anchor to interpretation, and its
  2024 replacement [RFC9530] closed that by naming it outright — the same lesson lands here: name the
  span's boundary, never leave a reader to decide between a first and a last.
- **Computed, never stored.** A writer computes the check over the body it has assembled; a reader
  recomputes it over the bytes in front of it. Two computations of one fact, never a copy of one — a
  stored derivation goes stale the moment the thing it derives from moves.
- **The routing heading stays outside; authorial identity does not.** The span opens at STX, so the root
  TOML fields, authored prose, and nested fragment metadata all ride inside the check. A carrier whose
  parent fields change MUST receive a new check; only DOCTYPE, SOH routing, and transport carriage remain
  outside this integrity span.
- **A carrier holding no check reads `absent`, never `stale`.** Absence of a check and a failed
  check stand as different facts (#/bearing-pair), and a reader that collapsed them would fail exactly
  where it matters. The caller decides what a carrier with an absent check may do; it still parses.
- **What a relay can do with it:** raw bytes, one scan, no parser and no canonicaliser. A relay holding
  `pull` and not `read` verifies this check over an offering it cannot open.

**ETX carries its check, per the received framing, re-seated.** In character-oriented synchronous
framing (IBM BSC, 1967) a block runs `STX -> text -> ETX -> BCC`: the terminator comes first and the
check rides with it. A byte trailer cannot sit inside what it covers; a named value can, behind one
deletion, and it then reads as every value in this grammar reads — named, ticked, owned by its sigil,
and closed with that sigil's line.

**A carrier's text ends at ETX, and EOT closes the transmission.** ETB carries no office in this frame
(operator ruling, under `$carrier-sila`): no attestation block stands for it to terminate, and its mark
carries no assignment past a bare literal — so nothing stands between ETX and EOT, and content there reads foreign. A surviving
ETB mark in a carrier reads as a torn spelling, never as more-follows. The office stays open for a
future minting, and only behind a computed, verified check when signing lands — never a bare literal.

### Residency stands apart from identity — and no field carries it

**Which doc answered** stays off the record. The wiki's connector says it when asked: `lar.bag[]` in a filter,
`wiki.bagOf(title)` in code.

**`bag` carries three senses, and none of them answers that question.** A **write parameter** naming which store
receives a put; a **manifest's own subject**; and an **effect record's required field** — the residency
ledger's parse refuses a record without one, so denying it does not degrade an audit trail, it makes one
unreadable. Its siblings `source-bag` · `dest-bag` · `bag-cleared` · `bag-retired` never came into question.

One name, three offices; the engine stamp rides the other name, and it rides the host's shelf so the
author's `bag` stays the author's (#/the-carriage).

### The marks held in reserve

Named here so a later hand finds them claimed rather than free:

- `&#x0010;` **DLE** — the escape that makes a frame mark safe inside a body. Reserved against the day a
  carrier body contains a byte sequence a reader would take for a frame.
- `&#x0016;` **SYN** — resynchronise. A reader that lost the frame finds it again here.
- `&#x0006;` / `&#x0015;` **ACK / NAK** — the response pair. A carrier states; a receiver answers.

### What the projection adds, and the carrier never says

A slot name serves a reader; the carrier serves a parser. The tiddler-view-template renders the frame
LITERALLY — the `<<` in its own colour, each slot labelled — so a newcomer meets `hash` as a word on
screen while the carrier holds the pair that names it. The announced face and the true-name, one layer
below the grammar (canon: `lar:///ha.ka.ba/lares/api/pono/persona-circle`).

Each mark's `sigil-*.tid` carries `lar-pattern`, and a SHAPE-EXACT pattern refuses a wrong fill the way
a shape-exact slug rule refuses a truncated tag. Enforcement rides the recogniser, never the surface.

<a id="resonance"></a>

## Namespace Resonance Glyphs — A Separate Mark

Resonance glyphs do **not** join the spine. They ride the **SOH opener only**, as the `namespace=` param — a visible mark of which layer authored the carrier. They carry trust intent to human and machine readers; the parser takes the param as optional.

| Glyph | Layer | Resonance |
|---|---|---|
| --- | --- | --- |
| `⊙` | `api/pono` | pono resonance |
| `ॐ ँ` | `api/mu` · `api/lares` · `api/lararium` | elevated resonance |
| *(bare — no glyph)* | `docs` · `library` · the pono `SKILL`s | base resonance |

**The set stays open.** These name the resonance characters known; the table admits more as layers and trust tiers emerge. A new glyph enters under the same two laws below — SOH-prefix only, EOT bare — and registers its layer in this table.

```
<<^ code=`&#x0001;` namespace=`⊙` from=`?` to=`lar:///ha.ka.ba/lares/api/pono/…`>>   ← pono layer
<<^ code=`&#x0001;` namespace=`ॐ ँ` from=`?` to=`lar:///ha.ka.ba/lares/api/…`>>      ← mu/lares/lararium layer
<<^ code=`&#x0001;` from=`?` to=`lar:///ha.ka.ba/lares/docs/…`>>                     ← docs/library, no namespace
```

Two laws govern the namespace:

1. **Opener-only.** A resonance glyph rides SOH alone, as the `namespace=` param beside the code.
2. **EOT rides bare, always.** The resonance mark rides the heading (SOH); the release states its code and its bearing, and no namespace.

<a id="trust-tiers"></a>

## Trust Tiers — The Control-Character Roles

Each kernel-tier control character carries **three simultaneous roles**, bound as one mark:

1. **Structural** — marks one spine position (SOH / STX / ETX / EOT).
2. **Kapu-trust** — presence of the control character signals kernel tier; absence marks operator tier (lower trust).
3. **Elevated resonance** — the kapu range (DC1–DC4) reaches admin-only space; a standard operator cannot produce these bytes.

| Tier | Range | Trust | Resonance | Writable by |
|---|---|---|---|---|
| --- | --- | --- | --- | --- |
| **operator** | no control character | operator | base | all |
| **kernel** | `0x01`–`0x0F` | kernel | standard | operator+ |
| **kapu / elevated** | DC1 (`0x11`) | kapu | elevated | admin-only |

SOH substitutes DC1 (`0x11`, SOH₂) in kapu-tier carriers; the parser accepts both. The page says it in its own meta, `kapu = true`, and the head follows from that field. EOT carries no kapu alias — a kapu-tier carrier still closes on plain EOT (`0x04`), at rest and in flight. SOH₂ names the ONLY kapu alias this grammar stands; DC4 (`0x14`) carries no office — stream/batch framing belongs to a future transport envelope, not a second at-rest EOT spelling. `&#x0016;` SYN stays the one reserved stream mark (#/the-marks-held-in-reserve).

<a id="authoring"></a>

## Authoring — what an author states, and what the carrier adds

An author writes content and identity; a carrier carries framing. The two divide cleanly, and a
processor MUST keep the division:

### The root identity block, by position

A fence labelled `toml meta` states identity. The root fence MUST stand immediately after STX;
each nested `ahu` or `fragment` fence stands immediately inside its own worksite. Which identity it states reads by POSITION:

1. The fence immediately after STX names the **carrier** — its title, address, namespace, and register.
2. Every fence immediately inside a worksite names that worksite — its own register, its own confidence —
  and it overrides what the carrier declared without reaching back up.
1. Neither reaches into the other.

A processor MUST NOT lift a worksite's fence to the carrier, and MUST NOT bury the carrier's fence in the
body. Both failures run silent and both hold stable: the malformed result parses, renders, and agrees with
itself on every later pass.

### Three zones, not two

A carrier reads in three zones, and the middle one had no name:

1. **The routing heading** — the SOH zone. It carries only frame identity, bearing, and transport bindings.
2. **The root identity block** — the labelled `toml meta` fence immediately after STX. It declares the
  parent tiddler’s fields.
1. **The authored body** — after root TOML and before ETX. It may carry prose, relations, ahu slots, or
  nothing; ``<<~ aka uri=`…`>>`` and a `kahea` summons of a child slot both stand here.

A processor MUST keep the three apart on projection. Moving an authored declaration into the routing
heading removes it from the checked document and violates its own root-field/body placement.

### The placement law

**A field visible on the tiddler MUST round-trip. A fact that cannot round-trip MUST NOT show on
the tiddler.** A promise, never a prohibition — and it replaces every list of names an author may not use.

| class | holds | because |
|---|---|---|
| on the tiddler | meta fields · body content · effect-record fields | the author sees it, so the author may edit it, from either surface |
| another tiddler | relations · indexes · recipes | a relation between things belongs to no one thing |
| the envelope | kāpae · authority · change-id · schema-version · the bag cap-reference | facts about the record's replication, not its content |
| nowhere | a section's slot · its parent · `file-path` · the block check | derived on demand; a second copy can disagree once both admit edits |

**Placement declares itself in the title** — the one field that stands before a record opens, so
every consumer honours it without agreeing on anything else. TW5 states the same integrity with `$:/`,
`$:/temp/` and `$:/temp/volatile/`.

### The fence opens its head

A labelled meta fence heads the head it **opens**. Content standing before it means the fence heads
nothing — it reads as body, exactly as a teaching example reads. Whitespace reads as spacing, never content.

**At carrier level, nothing stands in the head.** The SOH zone (the routing heading) carries only frame
identity, bearing, and transport bindings (the three-zone law, above); the root `toml meta` fence opens
the **body** — it stands immediately after STX, as the body's first block, never inside the head.
Folding root identity into the SOH zone would bury authored declaration above the mark that opens the
checked text rather than below it.

**At slot level, the fence-opens-its-head law holds as stated.** An `ahu` or `fragment` worksite carries
no SOH/STX split of its own, so post-meta content in ITS head zone stands as that slot's bindings
zone — the same mechanic the carrier uses, read at a level that never divides heading from text.

### Minted at projection, never demanded on arrival

A carrier MAY arrive with no frame at all — an author saving prose from an editor, a render surface
writing a tiddler back. A conforming processor MUST accept it and MUST MINT the frame on projection:
SOH with the namespace the meta declares, STX, ETX, EOT. Refusing a carrier with absent frame marks makes the grammar the
author's problem; mangling one corrupts canon quietly.

### The projection settles

Projecting a projection MUST change nothing. A processor whose output re-reads differently from its
input leaves every carrier reading "edited" on every scan, so the ingest loop never converges and a
write-back rewrites the author's source forever.

<a id="weave-and-tangle"></a>

## Weave and Tangle ~ the pattern-integrity behind "the projection settles"

A carrier faces two directions, and the two directions carry two names, borrowed from Knuth's WEB
system (Donald Knuth, "Literate Programming", 1984; **[KNUTH-WEB]**): **WEAVE** projects a carrier
outward into a Gaia format a reader opens — a rendered wiki page, a Markdown file, a printed spec.
**TANGLE** reads that woven artifact home — ingest reconstructing the carrier structure the weave
started from. The projection-settles law above states the round trip's shape; weave and tangle name
its two halves.

### The fence carries a label, and the label decides the office

A fence labelled `memetic-wikitext tangle` carries structure home at tangle: a reader
that meets this label treats the fenced span as the document it names, not as prose about one. A
bare `memetic-wikitext` fence, carrying no `tangle` label, stays an inert example — text
a document talks about, never text a tangle pass ingests.

This sharpens the fence-mask law already stated for the frame's own marks (#/frame-head-lock): an
office-labelled fence reads as structure ONLY at tangle of a **declared projection** — a woven
artifact whose frontmatter names its source carrier — and NEVER inside a live carrier or a live wiki.
A `<<~ ahu>>` slot and a `<<^` frame mark stay quoted examples wherever they stand inside a carrier's
own body; only a tangle pass, reading a woven file that declares where it came from, may read a
labelled fence as the thing itself.

### An open rhyme, not yet a law

A frozen `aka` transclusion (`lar:///ha.ka.ba/lares/api/pono/aka`) already inlines a target pinned at
a moment, in-house. A woven projection does the same thing outward, across the carrier/Gaia boundary
rather than across a carrier/carrier one. Whether one law covers both, or whether the boundary the
target crosses makes them two laws that merely rhyme, stands open (#/annex-open) — this document marks
the resemblance and settles nothing about it.

### Tangle's Deferral

The law reads WEAVE and TANGLE as a pair, and the house builds only the WEAVE half. Tangle
stays deferred, named here as law rather than left silent, with the acceptance criteria that close the
deferral:

- **A real return trip.** Tangle builds against a grammar that can PARSE the woven Gaia format back
  into the carrier's own AST — not a hand-rolled scanner bent to one profile's shape.
- **A tree-sitter grammar, regenerated whole, with English-mirror pairing.** The grammar that reads a
  woven file home MUST regenerate in full from the same sigil table weave reads — never a hand-patched
  fork — and MUST recognize an English mirror's weave spelling alongside its Hawaiian canonical, so
  tangle can fold a mirror home (`lar:///ha.ka.ba/lares/api/pono/nihomano-sigils#/mirror-vocabulary`).
- **A shipped round-trip test.** `print(parse(x)) == x` MUST run as a shipped, CI-witnessed test over
  the live corpus — not a one-off manual check — before tangle carries normative weight.
- **Markdown injection into guest spans.** A `hana` guest-grammar span (#/the-woven-dialect, Mixed
  grammar) MUST accept Markdown content tangle folds back without the guest grammar's own rules
  mistaking that content for structure.

Until every criterion above holds, tangle's law stands written ahead of its code
(`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing#/the-putback-law` carries the matching
confidence markers for the putback law specifically; this entry names tangle's own build gate).

<a id="the-putback-law"></a>

## The Putback Law ~ tangle as an edit, not a read

Genuinely new: tangle does not merely parse a woven artifact — it diffs the woven artifact against
`weave(canon)`, the same carrier freshly woven, and reads the difference as an **edit** against the
canonical source. The law borrows its shape from bidirectional-transformation lenses — the `PutGet` /
`GetPut` laws and the constant-complement construction (**[LENS-PUTGET]**) — and from BiGUL's
putback-based discipline (**[BIGUL]**): a `put` (here, tangle) reconciles a changed view against its
source, rather than overwriting the source outright.

**Composition law.** Edits landing in disjoint regions of the woven artifact compose freely — tangle
folds each back into its own span of canon. Edits landing in the SAME region never auto-resolve:
tangle keeps both deltas as a pair, a hoike (`lar:///ha.ka.ba/lares/api/pono/hoike`), standing for
talk-story rather than picking a winner.

**The currency gate.** Re-weave stays blocked while a same-region hoike stands open. The gate asks two
questions of the pair it holds:

- **Byte-equality** — asks whether the pair still holds fresh: does the woven artifact's byte span
  still match what `weave(canon)` would emit from the canon as it stands?
- **Model-equality** — does the edited artifact still mean its source: has the edit changed the
  document's structure in a way tangle can fold back, or only its surface bytes?

<confidence:0.4 — the putback law and its currency gate stand PENDING, unbuilt. Today's tangle path
reads a woven artifact once, forward; no implementation computes `weave(canon)`, diffs against it,
or holds a same-region pair open as a hoike. This section states the target law ahead of the code
that would enforce it.>

<a id="frame-head-lock"></a>

## The Frame Head Locks to Control

A frame mark MUST open on the control head `<<^`. A reader MUST NOT honour a control entity carried
under the speaking head `<<~`, and a writer MUST NOT emit one.

**The lock reads as a tightening and acts as a safety rule.** An unmatched frame does not throw — it
reroutes, and the carrier falls to text with every field it declared going unread. So a matcher that
admits either head accepts a malformed carrier in silence, and silence carries the whole danger at this
layer: the failure arrives as a document that parsed, not as an error anyone sees.

One head stands. A reader that takes the wider match guards nothing and admits everything.

**A reader MUST divide a carrier through the fence mask.** This grammar teaches its own control set, so
a conformant corpus carries worked examples of every mark inside quote fences. An unmasked reader locks
onto the first example it meets and answers for a span the writer never wrote — the road by which a check
reader here once verified a digest written inside a teaching example while the body it named went
unexamined, and reported the carrier sound.

<a id="the-touchstone"></a>

## The Touchstone Hash ~ the check as the Oracle's inversion

A carrier's block check and the Oracle's blind tail wear one shape and mean opposite things. The
collision reads as a hazard until it gets named, at which point it becomes the point.

<<~ scale name=`domain` ranks=`oracle@stream ~ ephemeral · thrown BLIND · certifies nothing · gauges what no one can check -> touchstone@carrier ~ durable · fully DETERMINED · certifies bytes · checks what anyone can`>>

The Oracle's whole value rests on its tail bearing no relation to what was said; the Touchstone's rests
on its tail bearing nothing else. So the Touchstone becomes the one instrument in this grammar that
certifies anything, and it breaks no law doing so: the Sword refuses to certify CLAIMS, and the
Touchstone checks BYTES. It sits where certification always held license to live — outside the turn, on
the artifact.

The name carries the whole method in one object. A touchstone assays gold by the streak the metal
leaves on it: the test travels with the stone, anyone holding both performs it, and no assay office
gets consulted. That names the law this instrument answers to — a carrier stands verifiable by anyone
holding it, using nothing but itself. And it seats the mirror the pairing wanted: **the Oracle speaks
what no one can test; the Touchstone tests what no one need speak.**

### Hex travels, glyphs render

One digest, two spellings, each where it serves. A CARRIER holds hex, because a carrier travels and
bytes that never move as emoji meet no variation selector, no zero-width joiner and no client's own
normalization. A PROJECTION — a card, a sheet, any artifact the wiki renders for a reader rather than
ships to a peer — carries the rendered form, because a projection serves as the reading surface.

Hex earns the carrier on two grounds beyond transport. It carries ZERO encoding slack at every width,
since four bits divide every byte boundary, where base32 admits sixteen spellings of a 256-bit digest's
final character and base64url four; a check compared byte-for-byte cannot afford spellings. And plain
lexicographic order over hex matches binary order, which base32's own alphabet does not.

Keeping the glyph vocabulary out of the encoding also keeps it revisable: an alphabet frozen into the
bytes could never improve without invalidating every carrier ever written, where a renderer may better an alphabet used only
to render, with every existing stamp still verifying.

### The codec gets pinned, never self-described

A field compared for equality admits exactly one encoding of a given byte string. A self-describing
codec prefix multiplies the spellings of one value and forces the comparator to decode before it
compares — which reintroduces the parser this instrument exists to avoid.

The outside art converged on this twice from opposite directions. RFC 3230's digest header died
because it let each algorithm pick its own output format, producing a mix of base64, hex and decimal;
its 2024 replacement fixed the problem by mandating exactly one. And the standing critique of
self-describing multiformats states the rule plainly: successful standards pin which encoding
goes where.

### The name at the foot points at itself

The foot carries a name in the same vocabulary the shelves use for bodies that live elsewhere, and the
two look identical because they share one kind of name: a name for the byte-string that hashes to a
given value. A shelf's name says that string lives somewhere else. The foot's says that string sits in
the hand already holding it. The slot disambiguates them, and the slot alone does.

Two rules follow, and both guard a reader that cannot parse what it carries.

**A resolver MUST NOT resolve a name found in the ETX mark's `bcc` slot.** Nothing waits to fetch: the body it names
sits in the same file, between the marks. A relay whose instinct on meeting this vocabulary says go
looking carries a request it should never make.

**A verifier MUST hold its own list of acceptable digest algorithms and refuse anything outside it.**
The name states which algorithm produced the value so a reader can KNOW; it never chooses for the
reader. A verifier that dispatches on the algorithm the message names lets the message pick its own
strength, and every documented failure of that shape — a token declaring its signature algorithm, and
the decade of confusion attacks that followed — begins exactly there.

### The reader's escalation ladder

<<~ scale name=`read` ranks=`namespace@1..4 ~ know which vocabulary reads this -> bcc@5..12 ~ raw bytes between two markers, no parser -> seal@13..20 ~ the durable question, and it needs readership`>>

Ordered by scope: what tells a reader HOW to read comes first, what COVERS what precedes it comes
last. The split follows the capability lattice onto its one non-monotonic case — `pull` carries
without implying `read`. A check over a byte span needs no grammar, no rendering, and no canonicalizer:
locating the span takes one lexical scan — the frame recogniser read through the fence mask, so a
quoted mark never frames. A relay holding carriage and not readership runs that scan without opening
what the carrier says; the scan reads the carrier's QUOTING, never its meaning. A seal cannot travel
that way.

The received framing already put the check beside the closer: STX opens the text, ETX closes it, and
the check rides with ETX — here in its `bcc` slot, deleted before the digest, since it cannot count
itself. Every documented failure of a trailing
check in the outside art came from covering a PARSED STRUCTURE rather than a byte span — an archive
whose entries a verifier and an installer counted differently, a signature detached far enough from
its subject to fall out of step. A span between two markers has nothing to disagree about.

**A carrier MUST stand verifiable by anyone holding it, using nothing but itself** — no registry, no
calling home, no authority to ask. And the cut that rides beside it: **a seal proves integrity, never
authorship.** A valid check read as "authentic canon" misreads it into a standing it never held;
a check published wherever the artifact lives proves nothing against anyone who can write there.

### What a verdict obliges

The reading names six verdicts (`packages/lararium-memetic-frame/src/verdict.ts`, the `FrameVerdict`
union), and each carries its consequence — a check whose failure obliges nothing decorates rather than
protects, the standing RFC 9580 demoted OpenPGP's CRC-24 out of:

- **match** — the bytes match their check. The verdict certifies bytes and nothing above them: never
  meaning, standing, or authorship.
- **stale** — the bytes disagree with the check they carry; the verdict carries both digests, the stored
  and the computed. A verifier MUST NOT report the carrier as verified, and a consumer MUST surface the
  stale check to its operator before admitting the carrier to any bag — admission without surfacing MUST
  NOT occur. A stale check on a human's edit still owes that edit a real decision (noop, ingest or
  conflict), never a blanket refusal; the conflict belongs to the humans involved, and the carrier still
  parses, as graceful parsing requires, as a carrier in fault.
- **torn** — the frame cannot divide without choosing: STX without ETX, a second live STX or ETX, an
  ETX ahead of STX, a meta fence above STX, a head or release in a torn spelling, a release standing
  before the text closes (#/carrier-spine), a second heading anywhere in the file (one file frames
  one carrier), or a head split from its sealed root meta (`head-meta-split`, below) — each fault named. A torn
  carrier reads as a truncated or broken transmission and MUST NOT read as `absent`: conflating the two
  hands an adversary the cheapest strip on offer — cut a file ahead of its closer and a missing check
  would read as lawful absence. A consumer refuses a torn carrier, and its bytes stay where they stand.
- **head-unbound** — the bytes match their check, and the head names an end the sealed root meta never
  names: a `to=` address over a meta carrying neither `title` nor `uri-path`, or a `namespace=` over a
  meta carrying no `namespace`. The verdict carries the check and names each unbound end. A verifier
  MUST NOT report it as `match`, since the check never reaches that end of the head, and a consumer MUST
  surface it; it reads as no tear, and the carrier admits.
- **absent** — a frame stands and carries no check. The check stays optional and absence stays legal. A
  consumer MAY hold a policy requiring one, and under such a policy absence reads as refusal to admit —
  the only defense a bare digest affords against stripping, since whoever can rewrite a carrier can
  rewrite or remove the check beside it.
- **bare** — no frame at all: no head, no STX, no ETX, no release. A consumer holds the bytes whole as
  one record, never parses them, never refuses them, and names them UNSTABLE — bare data reads as no
  meme, and reading it as one would invent a carrier nobody wrote.

**What the check cannot answer.** The span opens at STX, so the declaration and SOH routing heading stand
OUTSIDE it: a carrier's grammar selector can move while the check holds. The root TOML metadata sits
inside the span, so the check covers it. The verdict answers one question — did the document bytes
survive carriage — and a reader MUST NOT take a `match` as covering bytes the span excludes.

**The seal binds the head through the meta** (`packages/lararium-memetic-frame/src/head-bind.ts`). The
head's address and namespace stand outside the span, and the sealed root meta mirrors both, so the verdict
compares them and the check reaches the head with no byte added to it. The head's `to=` binds against the
meta `title` where one stands, else against `lar:///` + `uri-path`; a `title` and a `uri-path` that
disagree with each other name two places. The head's `namespace=` binds against the meta `namespace` where
one stands, both read through their numeric character references (a head writes `ॐ ँ`, a meta
`&#x0950; &#x0901;`). An unaddressed head (``to=`?` ``) binds only over a meta naming no address, and a
carrier with no head binds nothing. Any split reads `torn`, fault `head-meta-split`; an end the meta never
names reads `head-unbound`. **The fence opens the body** (`root-meta.ts`): the root meta names the carrier
only where it is the first live labelled meta fence after STX with nothing but spacing before it, closed at
its first tick run, the rule the deserializer splits the root fields by; every later meta fence heads its
slot and never names the carrier. The frame parses no TOML, so it binds only a sealed meta whose every line
stands whole by itself: no `"""` or `'''`, no byte-order mark, no control character but tab, and each line a
blank, a comment, a `[table]` header, or a bare `key = value` whose value closes on that line. Inside that
grammar a line read and a TOML read cannot part. The three keys read in the one spelling every emitter
writes (a bare key, a basic string with no escape, nothing after the closing quote, before the first header),
and anything else tears. Every house reader that holds the TOML parser (the ingest gate, `lares meme check`,
promotion) also compares the frame's keys with the parser's and tears, `head-meta-split`, on any difference.
A canon crossing takes its address from the head and refuses a `head-unbound` head by name. The binding names what an UNKEYED check can name: a
head rewritten alone reads `torn`, never `match`, while a hand that rewrites head, meta and check together
still authors a new carrier, and only a signature names who did.

### What stands, and what waits

The check stands. The seal, the render vocabulary and the projection stamper wait for a live wiki to
render them first — a vocabulary chosen before anything renders it would freeze a form nobody has read.

<a id="canonical-form"></a>

## Canonical Form ~ the writer's law

The sections above answer *how a reader divides these bytes*. This one answers the question a reader
never asks and every writer must: **given a record, which bytes stand.**

**The block check forces the question.** A check computed over a span presumes two implementations
agree on that span down to the byte. Two conforming writers that part over a single space produce
different checks across identical content — a disagreement between two correct parsers, which no
reader can adjudicate and a relay holding `pull` and not `read` cannot even open. Any format that
digests its own serialization owes a canonical form; this one owes it twice, because the check rides
in the carrier rather than beside it.

### The meta block

A writer emitting a carrier's meta MUST:

<<~ scale name=`canon` ranks=```sort ~ keys lexicographic, never authoring order -> omit ~ a key the envelope owns, a key opening with `$`, a value empty or absent -> inherit ~ a child writes a key ONLY where it differs from its parent -> align ~ `=` padded to the longest surviving key, one space each side -> entity ~ a `namespace` value renders as HTML entities -> silence ~ no surviving key means no block, never an empty fence```>>

The alignment reads as presentation and acts as law: a hand-written block using single spaces parses
identically and re-emits one column wider, so the file reports as changed on every projection and its
check disagrees with the bytes beside it. **A writer that cannot state its padding cannot federate.**

### The frame's own spelling

The span covers the frame sigils' bytes deliberately — the frame states how to read, so its spelling
belongs to what the check protects — and that choice obliges a canonical spelling:

- **A control-mark reference spells `&#x`, exactly four hex digits, `;`** — one spelling, the one the
  recogniser reads. `&#X…;`, shortened forms (`&#1;`), and raw octets stand outside the grammar.
- **A frame sigil's canonical spelling = the one the emitter mints** — ``<<^ code=`&#xNNNN;` …>>``,
  single spaces. A reader admits a spelling variant (graceful parsing); the projection re-mints
  canonical; and the check follows the bytes, so a re-minted carrier restamps. Two spellings of one
  sigil never share a check, and neither claims the other's.

### One mouth

These laws describe what the emitter already enacts, and stating them here serves a second reader —
the one writing a sweep or an independent implementation. Such a writer SHOULD route
through the emitter rather than reproduce it: the projection path already does, and every carrier in
this corpus that failed to render back came from a hand that went around it.

<a id="the-woven-dialect"></a>

## The Woven Dialect ~ one mouth speaking outward

"One mouth" states that a writer owns one canonical spelling of the carrier itself. Weaving a carrier
into a Gaia format owes the same discipline on the far side of the boundary — one dialect, one metadata
channel, one id scheme, one tongue-marking, one grammar per span.

### Dialect

A woven artifact declares its **dialect** as an RFC 7764-registered Markdown variant — CommonMark, GFM,
kramdown-rfc2629, or another registered name — never an unnamed house flavour, carried as a
`WeaveProfile` (`kaheaMarker`, `frontmatter`, `requiredMeta`) the weave path selects on `dialect=`.
Metadata travels per RFC 7763: a `.md.meta` sidecar when the woven file sits on a shelf beside others
(the CommonMark shelf pair's standing shape), YAML frontmatter when a profile travels standalone. The
frontmatter writer keeps a strict subset — every value double-quoted, every key sorted — defending the
woven file against a YAML 1.1 reader meeting a YAML 1.2 writer's bare `yes`/`no`/`on`/`off` ambiguity.
`source-check` spells as an RFC 6920 `ni:` URI, the same form the carrier's own block check wears
(#/control-set). The kramdown-rfc2629 profile additionally REQUIRES `docname`/`cat`/`ipr`/`author`/`date`
in the carrier's own root meta and refuses naming what a carrier's meta lacks.

**Registering the house's own output.** CommonMark, GFM and kramdown-rfc2629 each name a LAYER a woven
file rides — which syntax extensions and which metadata channel apply. The weave path's own
transposition (ahu slots as anchors, a frozen `aka`/`kanawai` pin as an HTML comment carrying its own
check, a transclusion as a tangle fence) rides underneath every layer alike and earns its own RFC
7764 registration apart from them: **memetic-markdown**, media type `text/markdown; variant=memetic-markdown`.
A reader meets the layer dialect in a woven file's `variant:` field (sidecar or frontmatter) and meets
`memetic-markdown` wherever this house registers the format itself — never the other way around; the
two names answer different questions, so a pair carries one of each, not a choice between them.

**Informative vs binding.** kramdown-rfc2629 toolchains split a document's own references into two
classes — `normative` (the reader needs this to understand the spec) and `informative` (background,
not required). The house carries two pins over that same split, under its own words: `kanawai`
(`lar:///ha.ka.ba/lares/api/pono/kanawai`) declares a BINDING relation to its target — the law a
carrier holds itself to — and weaves into the kramdown shore's `normative:` class; `aka`
(`lar:///ha.ka.ba/lares/api/pono/aka`) declares an INFORMATIVE relation and weaves into
`informative:`. WHICH SIGIL decides the category, never the target or where the pin stands. The
house itself never says "normative" — `kanawai` carries the house's own word for what that reference
class means.

### Ids at the shore

An ahu slot address `#/a/b` weaves as `id="a_b"` in the target format. A segment that would collide
under that flattening escapes with the ISO/IEC 9075-14 `_xHHHH_` scheme — XML-Name-legal, reversible,
self-escaping because `_x` itself escapes as `_x005F_` — so no rule naming which slot names run legal
carries the burden of staying reversible; the escape does. RULED (see
`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext#/media-type` — Fragment identifier): a `lar:`
fragment reads as a JSON Pointer (RFC 6901), reused per RFC 8820, whose reference tokens are slot names
(`[a-z0-9āēīōūʻ-]`, `$` reserved) — no RFC 6901 escaping arises, since no admitted slot-name glyph spells
`~`, `/`, or any byte that scheme would need to escape.

### Tongue

**Weave direction.** A woven file declares `lang` (BCP 47) for the reader's tongue under a `tongue=`
selection and `tongue: "x-lares>en"` for its own authoring lineage — the private-use `x-lares` subtag
marking a Lares-authored source, `>en` marking the tongue it wove into; `tongue` joins the frontmatter
ONLY when a tongue wove, and its absence weaves every sigil head canonical, byte-identical to a
tongue-free pass. A sigil's NAME translates through the one `lar-weave: primary` mirror that tongue
carries (`lar:///ha.ka.ba/lares/api/pono/nihomano-sigils#/mirror-vocabulary`); a sigil's ARGUMENTS,
URIs, slot paths, and surrounding prose never translate — structurally, since the weave only ever
touches the head-word capture its own construct isolates, the same Translate/no-translate split W3C
ITS 2.0's Translate data category draws between a string meant to carry meaning across tongues and a
string meant to carry a value.

**Tangle direction.** Tangle folds every mirror it meets back to its Hawaiian canonical name on the way
home: many spellings read, one spelling gets written, the way Unicode canonical equivalence (Unicode
Standard Annex #15, UAX #15) lets many byte sequences denote one character while normalization picks
one to keep
<confidence:0.1 — PENDING; no fold path exists — tangle reads a woven file's sigil heads without
mapping a mirror back to its canonical name>.

### Mixed grammar

One matrix grammar governs a carrier, and a foreign grammar enters only inside a declared, named span —
``<<~ hana grammar=`grammar-key`>>...<<~/hana>>`` (`lar:///ha.ka.ba/lares/api/pono/hana`). An embedded language
supplies content inside that span; it never reaches out to shape the carrier's own structure. The rule
matches the fence-mask law (#/weave-and-tangle): a foreign or example span stays legible, and no reader ever
mistakes it for the grammar that holds it.

<a id="the-carriage"></a>

## The Carriage ~ what the grammar owns, and where it keeps it

A carrier holds two strata that look alike on a record and answer to different owners. What the
**author** wrote, and what the **frame** needs to stand the file up again. Confusing them costs in both
directions: structure written into the declaration doubles on every projection, and an author's field
mistaken for structure vanishes on a round trip.

### The floor ~ what a reservation may claim at all

TiddlyWiki restricts no field name — since v5.2 `isValidFieldName` accepts any string. MultiWikiServer
restricts exactly two: its resolver reads `fields: { ...fields, title, revision }` and overwrites those,
leaving every other name the author wrote untouched. `bag_id`, `created` and `updated` stand as columns
beside the field map, never injected into it.

So this grammar reserves those and their record-stratum siblings, and nothing else:

<<~ scale name=`reserved` ranks=`title ~ the host overwrites it -> revision ~ the host overwrites it -> text ~ the body rebuilds from the frame -> modified ~ the record stratum carries it`>>

`type` joins them for a different reason: the host reads it to CHOOSE a deserializer, exactly as
TiddlyWiki's own filetype registry does, so a carrier declares its type and the value re-derives on every
read rather than travelling in the bytes.

**Every other name belongs to the author.** A carrier declaring `postamble`, `slot`, `prologue` or
`block-check` reads all of them back — each rides as an ordinary custom field, because the grammar stopped
standing on those words.

### The host's shelf ~ `$…`

The grammar's own carriage rides the `$` prefix TiddlyWiki keeps for whoever stands the wiki, and the
emitter drops that whole namespace from the declaration.

A namespace rather than a list, because a list forgets. A carriage part that sits in no list at all
reads as structure with nothing denying it, so it emits into the declaration AND rebuilds as
structure — an author's value comes back undefined and the projection never settles. A prefix cannot
forget a member.

**The exclusion states where structure lives, not what TOML permits.** A quoted key carries any
character, `"$preamble" = "…"` parses, and a multi-line basic string carries newlines cleanly. The
declaration stays free of carriage because identity and structure hold different offices — never because
the syntax refused.

### Scalar or multi-line ~ the split that decides the shape

Ask of each carriage part: **can its value hold a newline?**

A TiddlyWiki `.tid` file parses its header line by line and splits the body at the first blank line
(`boot.js`, `application/x-tiddler`). **Only `text` may carry a newline.** A value that can only survive
inside one file format cannot travel — so no field anywhere, at any name, may hold a multi-line part.

<<~ scale name=`carriage` ranks=```scalar ~ a plain field the page carries, such as `kapu`, and a native filter surface -> multi-line ~ `$prologue` · `$preamble` · `$header-text` · `$postamble` — a record, and a `text` that can hold it```>>

The split runs **scalar-or-multi-line**, never reserved-or-free. A date, a slot name, a bag address:
each stays a field, and making it a record would cost the filter surface and buy nothing.

### Carriage records ~ the rails already laid

A multi-line part becomes a record on the same rails that carry ahu fragments:

<<~ moves name=`carriage` params=`a-record-of-its-own on/the-carrier's-own-address if/the-value-can-hold-a-newline do/splice-it-back-by-position`>>

- **The address derives.** `lar:///…#/$prologue` under a carrier; `lar:///…#/slot/$preamble` under a
  fragment, extending the slot path the way a nested fragment already does. The `$` marks the host's
  slot and keeps the address whole — a `$:/`-prefixed system title would break the carriage away from
  the thing it belongs to.
- **The title points home** (`<owner>/$prologue` hangs on `<owner>`), so the projector climbs to the root and never writes a carriage
  record as its own file. One carrier, one file, as before.
- **No marker anywhere.** A fragment splices where its `kahea` child-slot summons stands; carriage splices
  by POSITION, the only signal these bytes ever carried. The frame knows the prologue precedes
  the head and the postamble follows the release, and no mark says so.

A carriage record round-trips whole in bytes and lossy in fields: re-read, a fragment's trailing bytes
fold into the body and the record dissolves. **That loss follows the design.** The boundary lives in position, and
reserving a field to re-state it would put a derived fact back on the record.

<a id="the-gradient"></a>

## The Gradient ~ how far down a carrier sits

Graceful parsing says NO parse breaks badly: a carrier missing its frame still yields records, a carrier
missing its declaration still dispatches. **That mercy carries load and it hides files.**

A carrier that lost its address gets skipped by every instrument that walks the corpus by `uri-path` — the
check witness, the coordinate witness, the round-trip witness — each at `if (!uri) continue`. Such a
carrier sits outside all three at once while every one of them reports itself as corpus-wide.

So a carrier's health reads as a **gradient**, never a verdict. Every `.mem` source reads as a carrier;
the reader names the marks it carries and the marks it lacks. `uri-path` names a meme address and `bag`
names a bag declaration inside that shared carrier shape.

<<~ scale name=`carrier` ranks=```complete ~ DOCTYPE + SOH + root TOML + STX + ETX + block check + EOT stand in order -> graded ~ each absent or displaced mark remains visible to the operator -> addressed ~ `uri-path` names a meme -> bag-declaring ~ `bag` names a bag's self-description; its fields and prose travel in the same checked body```>>

`lares meme check gradient=true` reads it. It reports each carrier's missing or displaced marks and fails
on a fault. A bag-declaring carrier carries STX, ETX, EOT, and a block check so its authoritative fields
and prose share one integrity scope. A content file declaring itself in a `.meta` beside it travels as a
sidecar pair, settled where the file list stands known.

### The graph a carrier points into

A carrier can read whole and point at nothing. `lares meme check edges=true` takes that second reading: which
addresses these carriers name, and which of them any carrier holds. **Run it either side of a move** —
equal counts prove the weld held, a rise names what broke.

An edge rides five spellings — `loulou`, `pranala`, `kahea`, a wikilink, and a bare wikilink — and a
reader counting one of them reports a clean move over a broken one. A sixth form names a **file**
rather than an address: links written before the corpus poured to `.mem`. Those carry no address at
all, so they neither resolve nor dangle; matching one to a carrier means guessing which one it became,
and a resolver must not guess.

<a id="classifier-channel"></a>

## The Classifier Channel — What the Sigil Layer Does

The carrier sigils, the namespace glyphs, and the OODA-HA marks ride as an **unpronounced classifier register** beside the propositional stream — category-marks that steer the reading without sounding in it, the determinative's office in a graphemic classifier system. **The black speaks; the red steers** — a weighting, never a split: every span both says and does (Austin), and each ink weighs it toward one pole. The body leans toward the proposition, tested by contact (does the claim hold); the sigil layer leans toward the protocol for reading it, tested by felicity (did the act land) — heading-vs-text, layer of authorship, trust tier, phase — the way a determinative sorts the word it silently classifies, or a rubric directs the act the text does not state.

**Transmission law (ritual stance).** A carrier travels as **received form**: a reader stands the frame before interpreting its gloss, so one structure carries shifting readings across time without losing shape. This practice transmits through the **inscribed channel alone** — the marks hold the protocol, and the protocol lives only while the marks stay tended. A surface left intact while its readers forget the marks (the cautionary case: ekphonetic signs that outlived their decoders) keeps the body and loses the steering. The sigil layer earns its keep when readers read it *as* a classifier, not by surviving as decoration.

Field grounds: `lar:///ha.ka.ba/lares/docs/pono/research-streams/ward-channel-grounds#/classifier-channel`.

<a id="schema"></a>

## Schema (machine-readable)

This law's own machine surface holds the spine, the resonance set, and the trust tiers. Parse types (`CarrierShape`, `CarrierRecord`), the rating/depth ladders, the render-suppression list, and the sigil vocabulary live in the memes named at #edges.

```toml
# Carrier spine — transmission-frame control codes
[spine]
SOH  = { role = "Start of Heading — opener; names the canonical URI",         code = "code", byte = "0x01", kapu = "0x11", required = true }
SOH2 = { role = "Start of Heading, second form — the Kapu opener",            code = "code", byte = "0x11",               required = false }
STX  = { role = "Start of Text — body open; bare pragma",                     code = "code", byte = "0x02",               required = true }
ETX  = { role = "End of Text — body close; carries the check in its bcc slot", code = "code", byte = "0x03",               required = true }
EOT  = { role = "End of Transmission — throat close; hands forward on to=`?`",   code = "code", byte = "0x04",               required = true }
# ETB (0x17) carries no office under $carrier-sila (operator ruling) — no attestation block stands
# for it to close; a surviving ETB mark reads as a torn spelling. Minted only behind a computed,
# verified check when signing lands.

# Namespace resonance — prefixes the SOH opener only; EOT always bare
# Open set: more resonance glyphs MAY register here as layers/tiers emerge.
[resonance]
pono     = { glyph = "⊙",   layers = ["api/pono"] }
elevated = { glyph = "ॐ ँ", layers = ["api/mu", "api/lares", "api/lararium"] }
base     = { glyph = "",     layers = ["docs", "library", "SKILL"] }

# Control-character trust tiers — three roles per char: structural | kapu-trust | elevated-resonance
[control-char-tiers]
operator      = { range = "none",        trust = "operator", resonance = "base",     writable-by = "all" }
kernel        = { range = "0x01–0x0F",   trust = "kernel",   resonance = "standard", writable-by = "operator+" }
kapu-elevated = { range = "0x11",        trust = "kapu",     resonance = "elevated", writable-by = "admin-only" }
```

<a id="frame-security"></a>

## Frame Security Considerations

The frame carries its own analysis, apart from the language's ([MEMETIC-WIKITEXT] #security). The
media-type registration ([MEMETIC-WIKITEXT] #media-type) owes one [RFC6838 §4.6] and draws on both.

**The threat model, first.** The frame defends one thing: **the text span against accidental corruption
in carriage** — a truncated transfer, a mangled byte, a re-encoding that moved what it touched. It
defends nothing against an adversary who can rewrite the carrier: whoever holds the bytes rewrites the
check beside them, so the mark detects **corruption, never forgery**, and it grants no authentication,
no authorization, and no privacy. Authenticity belongs to an outer layer — a seal or a signature — and
a reader that takes a `match` for authenticity has granted the check a standing it never claimed.

**What an adversary inside the model can still do, and what answers each:**

- **Rewrite the heading while the check holds.** The span opens at STX, so the declaration and the
  heading stand outside it — a carrier's address, media type, and grammar-selector can all move
  under a `match`. The root identity block rides inside the span (#/control-set) and so cannot move
  this way. This bounds what the verdict means (did the TEXT survive
  carriage) and stands as the design's accepted boundary: heading integrity rides the outer layer. A
  consumer MUST NOT treat the verdict as covering bytes the span excludes.
- **Smuggle a second frame.** The check covers the first STX..ETX span only — the same first-STX,
  first-following-ETX span the boundary rule names (#/control-set) — so a second framed body would ride
  beneath a verdict computed over the first. The grammar admits one text frame per carrier
  (#/conformance), and the gradient surfaces a second as a fault rather than letting the first frame's
  `match` speak for bytes it never covered.
- **Cut the file ahead of its closer.** Truncation removes ETX and the check with it, and a reader that
  filed that under absence would hand the adversary the cheapest strip on offer. A torn frame reads
  **torn** — truncated transmission, never lawful absence — and a consumer refuses it
  (#/the-touchstone).
- **Strip the check.** Absence stays legal, so stripping costs an adversary nothing against a consumer
  with no policy. The only defense a bare digest affords: a consumer MAY require a check, and under
  that policy absence reads as refusal to admit. A deployment that needs stripping to fail closed
  states that policy; the frame cannot state it for them.
- **Respell a sigil the span covers.** The span binds the frame's byte spelling, so a spelling variant
  would hash apart from the canonical form. The canonical spelling law (#/canonical-form) closes the
  surface: one spelling stands, a variant re-mints and restamps, and two spellings never share a check.
  The `bcc` run's one deletion stands as the sole exception, and every other ETX spelling tears.
- **Bait a resolver with the check's own form.** The check wears `ni:///` [RFC6920], a resolvable
  scheme; here it names the bytes ABOVE it, never a thing to fetch. A resolver MUST NOT resolve a name
  found in the ETX mark's `bcc` slot — following one hands an adversary a fetch triggered by a field they control.

**Out of scope at this grain — reserved at the next.** Stream self-synchronisation — the RFC 7464
discipline of scanning forward to the next mark after a failed parse — stays out of scope because this
frame frames **records**: a carrier travels whole, a reader that lost the frame lost the record, and
recovery re-fetches the record. A **stream** framing stands anticipated rather than precluded: the
control set holds `SYN` (`&#x0016;`) in reserve for exactly that office, and the profile that frames a
stream of carriers defines its own resynchronisation — and owes this section's analysis again at that
grain, where scanning forward becomes the recovery and the smuggling surface returns. And the marks carry no reserved-alphabet warrant: a control-mark reference
spells printable ASCII, so it CAN occur in body text, and the fence mask (#/control-set) — not an
escape discipline — keeps a quoted mark from framing. The mask therefore stands inside the trust
boundary: a reader that drops it verifies teaching examples instead of bodies, a failure the corpus
has met.

<a id="carrier-bytes"></a>

## Carrier Bytes Law

A carrier at rest carries one byte law (pinned here in the spec, per the canonical-form discipline — the boundary enforces, the spec declares):

- **Encoding:** UTF-8, no BOM. A leading BOM strips at the shore boundary, once.
- **Line endings:** LF. Foreign CRLF/CR normalize to LF at the boundary, once.
- **Unicode normalization: NFC.** The corpus runs thick with composed forms (ʻokina, candrabindu, ॐ, alchemical glyphs); NFC names the canonical form so semantically-identical, byte-different carriers never fail parity honestly-but-uselessly. Authoring surfaces SHOULD emit NFC; the shore MAY assert and normalize at the boundary when a non-NFC carrier arrives — never silently mid-stream.
- **Trailing newline:** a carrier ends with exactly one LF after its final closer.

The byte law lives at the BOUNDARY: every stratum inward (records, VM) sees normalized bytes; every projection outward emits them. Mid-pipeline re-normalization constitutes a degraded shore.

<a id="references"></a>

## Normative References

- **[RFC2119]** / **[RFC8174]** — conformance key words.
- **[RFC5234]** — ABNF.
- **[RFC6838]** — media-type registration procedures (§4.6 security requirement).
- **[RFC6839]** — structured syntax suffixes.
- **[RFC6920]** — naming things with hashes; the `ni:` URI the block check wears.
- **[RFC6376]** — DomainKeys Identified Mail; §3.7's emptied `b=` value, the self-exclusion rule the `bcc` slot's one deletion follows.
- **[RFC6901]** — JSON Pointer syntax; the `~0`/`~1` escaping `lar:` fragments may adopt (#/the-woven-dialect).
- **[RFC7763]** — the Markdown metadata sidecar and frontmatter convention a woven artifact's identity travels under.
- **[RFC7764]** — the Markdown variant registry a woven artifact's dialect declares against.
- **[ISO9075-14]** — ISO/IEC 9075-14 (SQL/XML); the `_xHHHH_` XML-Name-legal escaping scheme for a colliding woven id.
- **[ITS20]** — W3C Internationalization Tag Set 2.0; the Translate data category the tongue law draws on.
- **[KNUTH-WEB]** — Donald Knuth, "Literate Programming" (1984); the WEAVE/TANGLE pair this frame's names descend from.
- **[LENS-PUTGET]** — bidirectional-transformation lens laws (`PutGet`/`GetPut`, constant complement); the putback law's ancestry.
- **[BIGUL]** — BiGUL, a putback-based bidirectional programming language; the edit-as-delta, disjoint-composes discipline the putback law borrows.
- **[MEMETIC-WIKITEXT]** — the language this frame carries (sibling submission): `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`.
- **[LAR-URI]** — the `lar:` URI specification (sibling submission): `lar:///ha.ka.ba/lares/api/pono/lar-uri`.
- **[TW5]** — TiddlyWiki5 WikiText grammar — the host whose macro call every frame sigil stands as.

<a id="annex-open"></a>

## Annex — Open Items (Informative)

- **EOT targeting (resolved for its declared meaning).** The `to=` value on `&#x0004;` reads `?` — a DECLARED
  UNRESOLVED bearing, the departing end of the one relation #/bearing-pair names, never a gap in the
  frame. What a RESOLVED target would name — the next carrier in a chain, a bag, a bearing — stands
  open as a new capability rather than as unfinished law; whatever it admits becomes an edge the
  graph can walk.

- **ETX/ETB roles — resolved.** ETB carries no office under `$carrier-sila`: no attestation block
  stands for it to close, and its mark carries no assignment past a bare literal, so the strict BSC
  reading (final block takes ETX, an intermediate one takes ETB) has no second block to arbitrate.
  Mint with a computed, verified check when signing lands — never a bare literal.

- **The aka/weave rhyme (open).** A frozen `aka` transclusion inlines a target pinned at a moment,
  in-house; a woven projection does the same thing outward, across the carrier/Gaia boundary
  (#/weave-and-tangle). Whether one law covers both stands open.

- **The putback law (open, unbuilt).** Tangle-as-edit, disjoint-composes, same-region-holds-as-hoike,
  and the currency gate's byte-equality and model-equality questions all stand as target law ahead of
  any implementation (#/the-putback-law).

<a id="edges"></a>

## Edges

- `loulou lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`
- `loulou lar:///ha.ka.ba/lares/api/pono/lar-uri`
- `loulou lar:///ha.ka.ba/lares/api/pono/parser`
- `loulou lar:///ha.ka.ba/lararium/docs/carrier-parse`
- `loulou lar:///ha.ka.ba/lares/api/pono/render-pipeline`
- `loulou lar:///ha.ka.ba/lares/api/pono/meme`
- `loulou lar:///ha.ka.ba/lares/api/pono/kapu`
- `loulou lar:///ha.ka.ba/lares/docs/pono/research-streams/ward-channel-grounds`
- `loulou lar:///ha.ka.ba/lares/api/pono/aka`
- `loulou lar:///ha.ka.ba/lares/api/pono/hoike`
- `loulou lar:///ha.ka.ba/lares/api/pono/hana`
- `loulou lar:///ha.ka.ba/lares/api/pono/nihomano-sigils`
