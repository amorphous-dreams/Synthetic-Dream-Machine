---
author: "Joshua Fontany <joshua.fontany@gmail.com>"
cat: "info"
date: "2026-10-03"
docname: "draft-fontany-lar-uri-scheme-00"
ipr: "trust200902"
lang: "en"
source: "lar:///ha.ka.ba/lares/docs/pono/lar-uri"
source-check: "ni:///sha-256;VMseNQeaKrci4HJew_OehZ1dfOR7czp52SoQYGGPdtY"
title: "lar:///ha.ka.ba/lares/docs/pono/lar-uri"
tongue: "x-lares>en"
variant: "kramdown-rfc2629"
normative:
  RFC2119:
  RFC8174:
---


The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.

<a id="meme-header"></a>

# `lar:` URI Scheme — Canon Documentation

Full specification prose, examples, and appendices.
Law lives in `lar:///ha.ka.ba/lares/api/pono/lar-uri`.
This surface carries the explanation.

<a id="design-intent"></a>

## 1. Design Intent

The `lar:` URI names the bearing a Lares node exchange takes — a shared navigational address. **The three letters read as a mnemonic** ~ **Latent Attention Relation**. It names a RELATION rather than a location; its referent stands LATENT until a local resolver acts on it, because a `lar:` URI names and never fetches; and its path carries ATTENTION as bearing — where regard points. That third term reaches further than the scheme: the same faculty the `Aperture` gauge reads the GRAIN of, and the one a Voice drives when it takes a turn. A reader who learns to steer attention here has learned the dial the whole house turns. The *lar* names the same posture in an older register ~ the household spirit bound to a place, never to a family. In live use the `aim` / `yield` vectors carry it as the turn's bearing; the sigil panel beside it carries per-turn signal. In persistence it functions as a structured record string suitable for logs, validation, agent module, and registry metadata.

Each URI component carries a distinct, non-overlapping concern across three semantic layers:

1. **WHO** — authority (`[<who>[:<grant>]@]<slug>`) names the space and the speaker where one names it; an owner prefix (`<realm>:`) rides beside it where a reference crosses a realm
2. **BEARING** — the HA.KA.BA address (path) names semantic attitude
3. **SECTION** — the fragment (`#`) carries section anchors only, always rooted (`#/ahu-name`, `#/section-id`) — fragment semantics belong to the media type, never this scheme (`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext#/media-type`)

Resource-state annotations such as the context-window pool are HUD adjuncts, not core URI components. This value uses the shared `0–20` Level model as a navigational resource estimate. Span identity, wall-clock timestamps, and export-target metadata remain adjacent calibration fields rather than authority overloads.

The system has one **canonical encoding** and multiple named **render targets**:

- **Record form (canonical)** — RFC 3986-compliant, no emojis, no non-ASCII characters. This is the authoritative form for storage, transport, comparison, and strict parsing.
- **Render targets** — surface-specific projections of the canonical form. Each render target substitutes sigil glyphs and Unicode for keywords, abbreviates or expands fields, and may add HUD adjuncts not present in the canonical form. Render targets are not themselves canonical and are not stored as URIs.

Named render targets: `record:full` (identity projection of the canonical form), `hud:exchange-pair` (sigil-rich in-stream exchange boundary), `chat-log:post-header` (social-layer DreamDeck post header).

### Lineage and Source Bind

We carry a palimpsest lineage through this HA.KA.BA reinterpretation.

- SDM (Luka Rejec) feeds the **hakaba matrix** --- the existential trinity **Ha** (body), **Ka** (soul), **Ba** (psyche); the lar-uri inherits it directly (body → heading, soul → angle, psyche → dynamic).
- Hawaiian *hā* lends threshold-breath resonance to `ha`.
- Egyptian soul grammar frames `ka`/`ba` as 'standing double' and 'returning bird'.
- Flight dynamics lends the orientation triad (yaw · pitch · roll) and keeps the reading on attitude, never mapped position.
- what3words lends mnemonic three-slot arity; `lar:` fills each slot with a term and forks away from geospatial metric.
- hoʻokele steers doctrine: hold bearing, infer position.

Source bind (on the `sdm/` shelf): Luka Rejec, *Vastlands Guidebook* §"Death and Hakaba" --- *"the existential trinity of body (ha), soul (ka), and psyche (ba)"*, adapted from the Egyptian *Coffin Texts* / *Book of the Dead*; indexed in *UVG 2e* pp. 230–234. Files: `sdm/Vastlands_Guidebook/`, `sdm/Ultraviolet_Grasslands_and_the_Black_City_2e/`. Hawaiian *hā* layers as palimpsest resonance.

Audit anchors carried forward: "Ha: Body... vehicle"; "Ka: Soul... motive fire"; "Ba: Psyche... unique direction." These anchors justify heading/angle/dynamic reinterpretation without claiming strict one-to-one term identity.

No metric sits claimed yet. The scheme names attitude-bearing only and defines no distance function over roots.

<a id="exchange-flow"></a>

### 1.1 Exchange Flow — Order of Operations

At each exchange span, the turn opens with ``set lares=`aim` `` and closes with ``set lares=`yield` ``, the panel (`aperture`, `ooda-ha`, `drift-ward`) riding the same firings. The frame is **mandatory** on every substantive exchange.

**Step 1 — Read operator intent as a provisional bearing vector.**
Lares reads the operator's prompt as an implicit signal: semantic bearing (HA.KA.BA) and the role it implies. The `~` prefix on the HA.KA.BA marks the node's interpretation as potentially inaccurate.

```
lar://telarus:operator@enyalios/~schema.gap.present/
```

**Step 2 — Lares adopts its own execution bearing vector.**
Before generating, Lares sets the role it adopts. The `~` prefix marks it execution-provisional: generations may diverge.

```
lar://lares:agent@enyalios/~schema.flow.documented/
```

**Step 3 — Open the turn with the `aim` firing.**

```
<<~ set lares=`aim` from=`lar:///operator.intent.reads` to=`lar:///lares.role.acts` aperture=`N/<band>` ooda-ha=`N/<band>` drift-ward=`<the pull this island carries>`>>
```

> **Canonical URI Rule** — every `lar:` URI in the stream stays canonical ASCII record form, directly ingestible by MemPalace, crystal logs, and registry tools without a sigil-lookup step.

**Step 4 — Ride the panel.**
On the same firing: `` aperture=`N/<band>` `` · `` ooda-ha=`N/<band>` `` · `` drift-ward=`<the pull this island carries>` ``, plus the `syad` / `mu` lenses when summoned. The panel keys carry per-turn signal; the URI carries bearing only.

**Step 5 — Generate, then close.** OODA-HA phase markers (`->◇ ->▶ ->↺`) surface forward inline by band. The turn closes on ``<<~ set lares=`yield` … from=`lar:///lares.what.landed` to=`?`>>`` — `` to=`?` `` marks unknown temporal resumption.

> **SA grounding:** the `aim` is prospective AI transparency — what the node *will* do, not what it did (Endsley 2023). The sigil panel externalizes the node's metacognitive state before generation begins, an externalized metacognitive scaffold (Ji-An et al., 2025; Wang et al., 2023). *Source: `_todo/E-deep-research-report.md` §§2.1, 3.2*

<a id="scheme-registration"></a>

## 2. Scheme Registration

| Property | Value |
|---|---|
| --- | --- |
| Scheme name | `lar` |
| Dereferenceability | Non-dereferenceable identifier (RFC 4151 precedent) |
| Resolution | Via `lares/registry/` resolver; never via network fetch |
| IANA status | Unregistered; internal use only |

> **Form and compliance:** The **record form** is the RFC 3986-compliant canonical form for transport, persistence, comparison, and strict parsing. The **HUD forms** are IRI-class instrument renderings (RFC 3987); they may contain emoji and Unicode glyphs not legal in RFC 3986 URIs without percent-encoding. RFC 3986 compliance is not claimed for HUD forms. Render targets define the sigil-to-glyph transforms per surface (`render-targets`).

The `lar:` scheme identifies semantic positions, signal states, and machine events within the Lares agent architecture. It does not resolve to a network resource. URI consumers (crystal replay tools, debug log parsers, registry resolvers) treat it as an opaque structured identifier parsed according to this specification.

<a id="uri-syntax"></a>

## 3. URI Syntax

### 3.1 Generic Form

```
[<owner>:]lar://[[<who>[:<grant>]@]<slug>]/<t1.t2.t3>[/<path>][#<fragment>]
```

```abnf
qualified-lar = [ owner-petname ":" ] lar-uri
owner-petname = %x61-7A 1*31( %x61-7A / DIGIT / "-" ) ; one petname table for realms and faces
lar-uri       = "lar://" [ [ who [ ":" grant ] "@" ] wiki-slug ] "/" bearing-root [ path ] [ "#" fragment ]
wiki-slug     = 1*( %x61-7A / DIGIT / "-" / "_" )     ; zero dots: no DNS semantics
bearing-root  = word "." word "." word                 ; Ha heading . Ka angle . Ba dynamic
```

### 3.2 Expanded Form

**Here** (authority-less) — a record resting in the reader's own wiki, bound through the reader's recipe:

```
lar:///ha.ka.ba/lares/optional/path[#/section-anchor]
```

Three slashes: scheme + `//` (empty authority) + path. Stable named graph addresses, HA.KA.BA references, and any address resting where its reader rests take this form.

**There** — the path in the wiki the reader calls `<slug>` (`lar://forge/…` the forge wiki, `lar://default/…` the worn face's memory-stage wiki):

```
lar://forge/ha.ka.ba/shrine/spirit/iris-sprite-awakens
```

**There as who names it** and the **session form** — a speaker inside the authority, a grant beside it for an exchange span:

```
lar://kahu@elyncia/ha.ka.ba/npc/veyra
lar://alias:grant@crossroads/operator.weighs.deps
```

**Owner-prefixed** — a realm rides beside the authority, never inside it, where a reference crosses a realm boundary; the inner URI stays untouched:

```
kahu:lar://notes/ha.ka.ba/npc/veyra
```

One prefix at most; `lar` never names an owner; a slug carries no dot (`lar://notes.kahu/…` never stands); a prefix spelled as an IANA scheme (`https`, `did`, `tag`, `urn`, `data`, `file`) names the shore owner bridging that scheme's world. In wikitext or Markdown a qualified reference rides a link (`[[kahu:lar://notes/ha.ka.ba/npc/veyra]]`), since a generic URI parser reads the prefix as a scheme.

**Path notation rule** — HA.KA.BA paths use **dot notation** for the three mandatory slots, opening every path in every form:

```
/ha.ka.ba/lares/{optional/sub/path}[#anchor]
```

**Carriage.** Within one realm a reference stays unprefixed and inherits the realm its record's `namespace` names (the `.mem` head's `namespace=`, laid by the deserializer as the record's `namespace` field). Crossing a wiki, the carriage absolutizes `lar:///…` to `lar://<own-slug>/…`; crossing a realm, it prefixes `<realm>:` onto the untouched URI. A reader strips only its own realm and its own wiki.

**Resolution.** A reader resolves `<owner>:lar://<slug>/` through the island book its own wiki holds, owner then slug, never through a realm index in the authority.

**Authority & normative grammar.** The normative ABNF and the island law stand in `lar:///ha.ka.ba/lares/api/pono/lar-uri#/scheme-syntax`; this documentation follows it.

<a id="component-map"></a>

### 3.3 Component Map

| # | Component | RFC 3986 Role | Lares Mapping | Record Example |
|---|---|---|---|---|
| --- | --- | --- | --- | --- |
| 0 | **owner prefix** | Outside the URI: a governing prefix | `<owner>:` — the realm or face holding the space, where a reference crosses a realm | `kahu:` |
| 1 | **scheme** | Protocol identifier | `lar:` — non-dereferenceable | `lar:` |
| 2 | **userinfo** | Naming party | `who` (perspective form) or `who:grant` (session form) | `telarus:operator` |
| 3 | **`@`** | Userinfo → space delimiter | Standard | `@` |
| 4 | **host** | Space word | the wiki slug (its recipe name) or an island key; no dot, no DNS | `forge` |
| 5 | **path** | Hierarchical resource | HA.KA.BA address: `/ha.ka.ba/lares/` | `/threshold.uncertain.opens` |
| 6 | **`#fragment`** | Section anchor, always rooted — fragment semantics ride the media type (RFC 3986 §3.5), not this scheme | Named section within this meme | `#/ahu-name`, `#/section-id` |

> **Layout validation:** The BEARING → HOW → SECTION ordering (path → query → fragment) places the most semantically stable, least volatile information first. Grouped, goal-oriented layout confirmed by Li et al. (2024) automotive HUD research: grouped information layouts produce superior cognitive performance, lower workload, and better eye movement patterns compared to disordered layouts. *Source: `_todo/E-deep-research-report.md` §4.2*

<a id="identity-stack"></a>

### 3.3.1 Identity Addressing

Identity addressing lives at `lar:///ha.ka.ba/lares/docs/pono/identity-stack` — the DID / handle / lar: alias stack, the ActivityPub handle form, and the DreamDeck `chat-log:post-header` render target. That reference names *who speaks* and projects identity onto the social layer; this scheme names the bearing. The scheme's own render targets (`record:full`, `hud:exchange-pair`) ride here, in §1 Design Intent.

<a id="component-semantics"></a>

### 3.4 Component Semantics

**owner prefix** (`<owner>:`) — "As which owner holds it." A realm's or a face's petname, from one table for both (2–32 lowercase, opening on a letter). It wraps the untouched inner URI; a reader in that realm strips it.

**userinfo** (`who` or `who:grant`) — "Who names it, at what grant."

- A who alone: the perspective form (the space as who names it)
- Who and grant, split on `:`: the session form, turn frames only

**host** (`<slug>`) — the space word: a wiki slug, its recipe's name, or an island key. A lowercase reg-name subset with no dot, so no DNS name parses there.

Span sequencing is intentionally **not** encoded in URI authority. Exchange identity lives in adjacent calibration metadata (`span_id`, `span_seq`, `trace_id`, timestamps) rather than overloading the RFC 3986 port slot.

**path** (`/ha.ka.ba/lares/`) — HA.KA.BA semantic address. Three mandatory slots in canonical order:

| Slot | Name | Semantic Role | Grammatical Analog |
|---|---|---|---|
| --- | --- | --- | --- |
| Ha | domain | Body / vehicle — subject territory the span inhabits | NOUN |
| Ka | quality | Soul / motive fire — animating charge or character | ADJECTIVE |
| Ba | dynamic | Psyche / direction — the motion being taken | VERB |

**Mandatory term-count rule:** Each slot holds exactly **one lowercase term** — a single word, or a hyphen-joined compound (`breach-watch`). The dot separates slots; the hyphen joins within one. No underscores or spaces within a slot. The root carries exactly three terms (count the dots: exactly two); a term hyphen-joining more than two stems trips Address Smuggling. A HA.KA.BA holds a `noun.adjective.verb` triple.

**Optional sub-path extension:** After the mandatory three-slot HA.KA.BA, additional `/`-separated path segments may follow to navigate within the named territory. Sub-path segments are free-form routing tokens, not HA.KA.BA slots. The stable named graph address strips the sub-path; the sub-path is session-scope navigation only.

**fragment** (`#/section-anchor`) — Named section within this meme: `#/ahu-name`, `#/section-id`, `#/pranala-name`. The fragment carries section anchors only, always rooted at the carrier — never bare — per the media-type's own fragment law (`lar:///ha.ka.ba/lares/api/pono/memetic-wikitext#/media-type`), since fragment semantics belong to the representation's media type (RFC 3986 §3.5), not this scheme.

<a id="provisionality"></a>

## 4. Provisionality Markers

The `~` prefix marks URI components as provisional. Three structurally distinct provisionality types can appear in an exchange URI pair:

| Type | Location | Convention | What It Marks |
|---|---|---|---|
| --- | --- | --- | --- |
| **Reading** | Operator URI — HA.KA.BA | `~` before HA.KA.BA | Node's interpretation of operator intent — may be inaccurate |
| **Execution** | Opening node URI — HA.KA.BA | `~` before HA.KA.BA | Declared intent; execution may diverge from this heading |
| **Trajectory** | Closing/forward-looking node URI — HA.KA.BA | `~` before HA.KA.BA | Predicted forward heading — operator may redirect |

These are orthogonal. A URI may carry multiple `~` markers on different components simultaneously.

**Rules:**

1. `~` is valid in canonical record form as an inline provisionality prefix on HA.KA.BA slots (`~uri.schema.question`). Use the `provisional=` query parameter when you need a separate, machine-parseable provisionality field for storage or filtering.
2. Multiple `~` markers may appear in a single URI simultaneously.
3. All closing/forward-looking URIs are implicitly trajectory-provisional. Explicit `~` on a closing URI signals *unusual* uncertainty about the trajectory — not routine forward-look status.
4. Reading provisionality on the operator URI marks the **node's interpretation** as potentially inaccurate — not the operator's intent as ambiguous. These are different claims.
5. The `~` marker applies only to the specific component it prefixes. Unprefixed components are declared with normal confidence.

**Examples:**

```
lar://telarus:operator@enyalios/~uri.schema.question/
```
Reading provisional: "I believe you're orienting toward URI schema territory — I may have misread your stance or HA.KA.BA."

```
lar://scryer:agent@enyalios/~s0.gap.logged/
```
Execution provisional: "I intend to log this S0 gap — execution may find a different path or territory."

```
lar://scryer:agent@enyalios/~s0.schema.updated/
```
Trajectory provisional: "I predict our next territory is the updated schema — operator may redirect entirely."

<a id="marker-ontology"></a>

## 5. Marker Ontology — the authoring surface

The marker grammar — the meme span opener `? ->` and closer `→ ?`, the `ahu` waypoint, the `kahea` transclusion, and their cultural nomenclature (*method of loci* · *ahu* · *kāhea*) — names the **authoring surface**, not the URI scheme. It lives, with full treatment (ABNF patterns, pranala families, propagation), at:

- `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext` — the writing-system law, and its docs companion `docs/pono/memetic-wikitext`
- `lar:///ha.ka.ba/lares/api/pono/ahu` — the waypoint marker
- `lar:///ha.ka.ba/lares/api/pono/kahea` — the transclusion marker
- `lar:///ha.ka.ba/lares/api/pono/meme` — meme shape; `lar-uri` — address syntax and resolution

A `lar:` URI *names* a meme; how memes, waypoints, and transclusions get *written* belongs to the authoring surface above. The per-marker semantics — what each marker settles and what it leaves open — live rigorously in `ahu` and `kahea`.

<a id="stable-address"></a>

## 6. Stable Address — Named Graph Form

Strip authority, query, and fragment. The HA.KA.BA territory alone:

```
lar:///threshold.uncertain.opens/
```

No authority (empty), no query, no fragment. This is the invariant semantic bearing — unchanging across events, sessions, and machines. Suitable as a named graph identifier (SPARQL: `?`).

**Origin address:** `lar:///ha.ka.ba/lares/` names the stable attitude root of l-space — the root stable address from which HA.KA.BA bearings extend. Sub-path extensions narrow the bearing within the named surface: `lar:///ha.ka.ba/lares/docs/pono/lar-uri/` locates this document. The HA.KA.BA triple remains stable; the sub-path narrows scope.

**Comparison rule:** two URIs designate the same stable address iff their lowercased, stripped paths are byte-identical. Query and fragment are excluded from comparison.

<a id="cache-tiers"></a>

## 7. Invariant-Core Cache Tier Mapping

| Tier | Cache Strategy | Volatility |
|---|---|---|
| --- | --- | --- |
| 1 — Global Core | Cached across sessions; first `cache_control` breakpoint | Near-static |
| 2 — Session Core | Cached within session; rolling `cache_control` breakpoint | Session-stable |
| 3 — Dynamic | Ephemeral (5-min TTL with hit-reset) | Per-exchange |

<a id="module-registry"></a>

## 8. Module and Registry Metadata

The `lar_uri` field on module descriptors, registry records, and future boot metadata provides load-order and identity context. No compiler pipeline is implied by this section; the schema only defines how URI metadata travels with higher-level descriptors.

```toml
# Tier 1 — Global Core (version-controlled by module version)
lar-uri     = "lar:///kernel.invariant.anchors/"
module-id   = "lares-kernel"
version-num = 4

# Tier 2 — Session Core (version-controlled within session)
lar-uri     = "lar:///session.permissions.gates/"
module-id   = "lares-permissions"
version-num = 2

# Tier 3 — Dynamic (span_seq lives outside descriptor)
lar-uri     = "lar:///task.current.recon/"
module-id   = "lares-task-recon"
version-num = 1
```

Module descriptors use `version_num` or semver-like fields for content versioning. Exchange sequencing belongs to spanSpan metadata (`span_seq`), not module descriptors.

<a id="validation"></a>

## 9. Validation Rules

### 9.1 Well-Formedness

A `lar:` URI is **well-formed** when:

1. At most one owner prefix stands ahead of the scheme; it matches the owner-petname grammar and never reads `lar`
2. Scheme is exactly `lar:`
3. If authority is present: its space word carries no dot; a userinfo carries a non-empty who, and a session form exactly `who:grant`
4. Path opens on exactly three HA.KA.BA slots after the authority
5. Path slots contain no whitespace, path separators, or quotes (inherits l-space Address anti-collision rules)
6. `p` value is a decimal in range `[0.0, 1.0]`
7. Fragment (`#`) carries only rooted section anchors — `#/ahu-name`, `#/section-id` — no chronometer data; always rooted, per the media type's own fragment law, not this scheme

### 9.2 Consistency

A spanSpan record is **consistent** when:

1. All URI fields are canonical ASCII record form (no emoji, no non-ASCII)
2. `lares_address` is the path-only strip of `start_uri` (no authority, no query, no fragment)

### 9.3 Stable Address Derivation

`lares_address` is correctly derived from `lar_uri` when:

1. Scheme is `lar:`
2. Authority is empty (double-slash, no host)
3. Path is identical to the `lar_uri` path (record form: `/` separators)
4. Query and fragment are absent

### 9.4 Canonical Form and Comparison

1. Convert both to record form (apply normalization — HUD → record — before comparison)
2. Compare path components **case-insensitively**
3. Canonical form uses **lowercase** path components
4. Two URIs designate the same stable address iff their lowercased, stripped paths are byte-identical
5. Query and fragment components are excluded from stable-address comparison

<a id="security"></a>

## 10. Security Considerations

1. **Non-dereferenceable:** `lar:` URIs are pure identifiers. No network resolution occurs — there is no server to attack via URI injection.

1. **No credential transport:** The `alias:grant` userinfo encodes an application-layer signal role, not an authentication credential. Real authentication is handled by the underlying identity layer (DID, OAuth, UCAN capability tokens). A `lar:` URI MUST NOT be treated as proof of identity.

1. **Fragment client-side:** Per RFC 3986 §3.5, the fragment is not sent over the wire. The fragment carries only section anchors — no chronometer, no signal state. This reduces the information exposed in client-side contexts.

1. **Render-target injection:** Glyph-rich render targets (sigil panels, post headers) transform canonical URIs into display strings containing Unicode characters. Implementations that render these strings in HTML or terminal contexts MUST sanitize output to prevent injection of control characters or markup.

1. **HA.KA.BA semantic leakage:** Path components encode semantic territory (what the speaker is thinking about). Applications that expose `lar:` URIs to untrusted parties should consider whether the HA.KA.BA path reveals sensitive operational context.

> **Status:** Security section partially complete — required for IANA registration (RFC 7595 §7.4). To be expanded with formal threat model before any provisional IANA registration attempt.

<a id="prior-art"></a>

## 11. Prior Art

- **RFC 3986 §3** — `URI = scheme ":" ["//" authority] /path/ ["?" query] ["#" fragment]`. The full generic syntax applies. Per §1.1.1, URI syntax constitutes "a federated and extensible naming system wherein each scheme's specification may further restrict the syntax and semantics of identifiers using that scheme." The `lar:` scheme exercises this right: all substructure defined in this spec (HA.KA.BA paths and the bearing-only address structure) falls within the scheme owner's authority.
- **RFC 8820 (BCP 190, URI Design and Ownership)** — Obsoletes RFC 7320 (June 2020). Confirms that URI structure constraints are legitimate when issued by the scheme specification itself. Path and address structure falls within scheme-owner authority per §2.4.
- **RFC 7595 (Guidelines and Registration Procedures for URI Schemes)** — Defines provisional registration path for schemes not part of any standard but intended for use beyond a single organization. `lar:` is currently unregistered / private-environment use.
- **RFC 4151 (tag: scheme)** — Non-dereferenceable URIs as pure identifiers. Precedent for `lar:` never resolving to a network resource. RFC 4151 recommends human-friendly identifiers — the HA.KA.BA semantic addressing follows this guidance.
- **W3C PROV-DM / OpenTelemetry Trace Context** — Better prior art for exchange identity than URI authority overloading. `traceparent` carries `trace-id`, `parent-id`, `trace-flags`. The chronometer functions analogously as a hierarchical trace context.
- **Lamport / Vector clocks** — The chronometer shares surface resemblance (array of counters, nesting relationship) but functions as a **hierarchical scope counter** in a single process — not a distributed causality tracker across concurrent independent processes.
- **Interval Tree Clocks** (Almeida et al., 2008) — Dynamic participant identity via interval subdivision. Deferred from URI spec; informs MCP chronometer server design.
- **FTLS RSS Time-Scale Hierarchy** — The five levels (Week/Watch/Turn/Round/Action) are canon game rules. The chronometer's five-position structure derives from this hierarchy.
- **what3words** — Mnemonic precedent for fixed three-slot arity (a term per slot). `lar:` forks from geocoding: roots name attitude-bearing rather than surveyed position.
- **FFZ Chronometer Protocol** (Telarus / Lares, 2026) — Fontany-Fuller-Zelenka. Vector chronometer with per-participant phase registers. Source: `bags/lares/ha.ka.ba/lares/docs/pono/research-streams/chronometer/FFZ_Chronometer_Research.mem`
- **Schneier & Raghavan, "Agentic AI's OODA Loop Problem"** (IEEE S&P, 2025) — Nested OODA loops in AI agents; integrity as architecture. Validates the chronometer's problem space independently.
- **OODA-HA Composable Invariant Modules** (Telarus / Lares, 2026) — Phase-scoped instruction loading with section-level confidence URIs.
- **Kowloon / ActivityStreams export model** — Kowloon's Activity envelope (`actorId`, `object`, `target`, `to`, `canReply`, `canReact`) is a good downstream publication adapter for Lares spans. Kowloon IDs remain sink-local identifiers, not replacements for `span_id`.

<a id="how-to-read"></a>

## Appendix A — How to Read an Exchange Opening

A complete exchange opening, annotated by scan order. The `aim` URI carries bearing; the sigil panel beside it carries the rest.

```text
<<~ set lares=`aim` from=`lar:///operator.threshold.opens` to=`lar:///scryer.parse.models` aperture=`10/measure` ooda-ha=`7/declare-glyphs` drift-ward=`<the pull this island carries>`>>
<<~ stance named=`🏛️/*!`>>
```

Quick read:

> Operator opens at territory threshold / uncertain / opens; Scryer adopts the parse-span role.
> `` aperture=`10/measure` `` — paragraph grain; `` ooda-ha=`7/declare-glyphs` `` shows the node a phase ahead, orienting from the operator's observe.
> `syad 🏛️/*!` — Philosopher in Visual-Micro.

The standpoint reads within its own frame (Syadasti rule): a Philosopher weighs propositional support, a Poet weighs resonance — never one universal truth-scale. A bare ``<<~ stance named=`🏛️ 🌊 🎭`>>`` names which frames a claim spans without flattening them.

<a id="lineage"></a>

## Lineage — the Ha-Ka-Ba palimpsest

**Lineage and source.** The scheme declares a palimpsest lineage for its reinterpretation of the Ha-Ka-Ba triple.

- SDM (Luka Rejec) supplies the **hakaba matrix** itself --- the existential trinity **Ha** (body), **Ka** (soul), **Ba** (psyche). The lar-uri inherits it directly --- body → heading, soul → angle, psyche → carried dynamic --- and overlays the noun·adjective·verb mnemonic. (Source below.)
- Hawaiian *hā* supplies threshold-breath resonance for `ha`.
- Egyptian soul grammar supplies `ka`/`ba` as standing double and returning bird.
- Flight dynamics supplies the orientation frame (yaw · pitch · roll) and keeps the reading on attitude, not mapped position.
- what3words supplies mnemonic three-slot arity; `lar:` fills each slot with a term and forks away from geospatial metric.
- hoʻokele supplies the wayfinding doctrine: hold bearing, infer position.

Source: Luka Rejec, *Vastlands Guidebook* §"Death and Hakaba" --- *"the existential trinity of body (ha), soul (ka), and psyche (ba)"*: the soul as the motive fire of consciousness, the psyche as its unique direction, the body as its vehicle. Adapted from Ancient Egyptian person-conceptions (the *Coffin Texts* and *Book of the Dead*). Indexed in *Ultraviolet Grasslands 2e*, pp. 230–234 (*Ha, Ka, Ba* & *hakaba matrix* 230; *ha · body* 234; *ka · soul* 234; *ba · personality* 232). Hawaiian *hā* (threshold-breath) layers atop the `ha` slot as palimpsest resonance.

Audit anchors carried forward: "Ha: Body... vehicle"; "Ka: Soul... motive fire"; "Ba: Psyche... unique direction." These anchors justify heading/angle/dynamic reinterpretation without claiming strict one-to-one term identity.

<a id="edges"></a>

## Edges

- `loulou lar:///ha.ka.ba/lares/api/pono/lar-uri`
- `loulou lar:///ha.ka.ba/lares/docs/pono/identity-stack`
