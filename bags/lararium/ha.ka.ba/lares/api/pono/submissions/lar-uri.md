---
author: "Joshua Fontany <joshua.fontany@gmail.com>"
cat: "info"
date: "2026-10-03"
docname: "draft-fontany-lar-uri-scheme-00"
ipr: "trust200902"
lang: "en"
source: "lar:///ha.ka.ba/lares/api/pono/lar-uri"
source-check: "ni:///sha-256;3lpYq5jm4cnonrmNIEcNuqU_C7z-2N9KbwijwTG2cNQ"
title: "lar:///ha.ka.ba/lares/api/pono/lar-uri"
tongue: "x-lares>en"
variant: "kramdown-rfc2629"
normative:
  RFC2119:
  RFC8174:
---


The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "NOT RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in BCP 14 [RFC2119] [RFC8174] when, and only when, they appear in all capitals, as shown here.

<a id="abstract"></a>

# The `lar:` URI Scheme — A Naming Scheme for the Meme Graph

## Abstract

The `lar:` URI scheme names an address in a content-addressed meme graph: one parseable address per named unit. Like `tag:` (RFC 4151), a `lar:` URI **names; it does not fetch**, and resolution runs against a local world graph alone. One word says where and what:

```
<realm:?>lar://<who@?><wiki?>/t1.t2.t3</path...?><#fragment?>
<realm:?>lar://<who@?><wiki?>/<#title?>
```

The prefix names a **realm**, `who@` names a **seat**, and the word after it names a **wiki**. A `?` marks a part that may stay blank, and the mark that binds a part stands inside it, so the two leave together: the realm's `:`, the seat's `@`, the path's `/`, the fragment's `#`. `...` repeats a part. A blank realm, seat or wiki reads as **here**; a seat named beside a blank wiki reads in that face's own daemon wiki. The second line names a wiki whole, or a plain title in it. These two lines run as written at a terminal, the first with every part blank that may stay blank, the second with its wiki named:

```
lares get title=lar:///ha.ka.ba/lares/api/pono/lar-uri aperture=measure
lares get title=lar://herm/ha.ka.ba/herm/operator-environment
```

Five forms carry every address, in the boot seed's own words (<<~ loulou uri=`lar:///ha.ka.ba/lares/api/noosphere-boot#/lar-uri`>>):

```memetic-wikitext
<<has entity=`lar` name=`lar:///t1.t2.t3/path` params=`form/Local reads/here`>>
<<has entity=`lar` name=`lar://wiki/t1.t2.t3/path` params=`form/Wiki reads/another-wiki ~ a bare lar://wiki/ reads the whole of it`>>
<<has entity=`lar` name=`realm:lar://wiki/t1.t2.t3/path` params=`form/Realm reads/another-realm ~ a blank wiki falls to the realm's own`>>
<<has entity=`lar` name=`lar://wiki/#Plain%20Title` params=`form/Title reads/a-title-without-a-bearing`>>
<<has entity=`lar` name=`lar://alias:grant@host/t1.t2.t3/path` params=`form/Session reads/a-full-speaker ~ for exchange spans only`>>
```

Every address speaks from a standpoint: **here** (`lar:///<root>/…`), **there** (`lar://<wiki>/<root>/…`, the wiki as I name it), and **there as who names it** (`lar://<who>@<wiki>/<root>/…`). A **pin** (`…@sha256:…`) binds bytes, and the **Session form** (`lar://<alias>:<grant>@<wiki>/…`) names a speaker inside a turn frame. A path opens on a three-term attitude root carried by a Ha-Ka-Ba (heading · angle · dynamic) triple; the relation rides the authority, never the path. The authority names a group holding a space and never a DNS host, an owner, or a custodian.

This specification names the scheme syntax (a formal ABNF grammar), the path taxonomy, the kind-plane surface rule, the island reading of the authority, the resolution model, and the conformance, scheme-registration, and security obligations a processor MUST meet. It forms a **sibling submission** to the memetic-wikitext markup specification, which addresses its content by this scheme.

<a id="status"></a>

## Status and Maturity

This document holds **submission-draft** maturity. The scheme law, path taxonomy, and kind-plane surface rule read as stable. The formal grammar, conformance classes, scheme registration, and security considerations carry RFC-2119 normative force. Items in the Annex remain open. Promotion to canon rests with the operator, not the document.

<a id="introduction"></a>

## Introduction — Scope, Audience, and Relation to memetic-wikitext

**Scope.** This specification covers the syntax of the `lar:` URI scheme, the path taxonomy and slot discipline, the kind-plane surface rule (the kind-plane segment names a CRDT surface; a bare `child[1]` names a meme namespace), and the resolution model. It governs how an address gets **written and resolved**, and stops at identity; what the named unit **means** beyond its identity lives elsewhere.

**Out of scope.** The content carried at a `lar:` address, and the markup that authors it, ride the sibling `memetic-wikitext` specification (Normative Reference [MWT]). The typed-edge grammar rides [PRANALA].

**Relation to the memetic-wikitext specification.** Memetic-wikitext treats a `lar:` URI as an opaque content identity and defers its internal structure here. The two specifications form **one dual submission**: [MWT] names the markup; this document names the address. They SHALL cross-reference normatively.

**Precedent.** The naming-not-fetching posture follows `tag:` (RFC 4151). The syntax builds on the generic URI grammar (RFC 3986). Scheme registration follows RFC 7595.

**Name.** The three letters read as a mnemonic for properties this document then specifies, and carry no normative weight of their own: a `lar:` URI names a **locus** in a meme graph, a place regard can turn to, never a network location; its path carries **attention** — where regard points — as bearing, never as a level or a coordinate (#/signal-law); what it names there holds a **relation**; and it does not dereference, so the referent stands **latent**, **at rest**, until a local resolver acts on it (#/resolution). The letters unfold twice: **Loci of Attention and Relation, Latent At Rest**. The name also carries the *lar*, the household spirit bound to a place rather than to a family, which names the same posture in an older register.

**Audience.** Implementers of parsers and resolvers; authors and registry maintainers; peers federating CRDT bags.

<a id="terminology"></a>

## Terminology and Conformance Language

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **MAY**, and **OPTIONAL** carry the meanings in RFC 2119 / RFC 8174 when, and only when, they appear in capitals.

| term | meaning |
|---|---|
| --- | --- |
| **address** | one resolved `lar:` URI; the identity of a named graph unit, spoken from one standpoint. |
| **here** (Local form) | `lar:///path` — authority-less; it rests, and binds where the reader stands (#/here). |
| **there** (Wiki form) | `lar://wiki/path` — an authority and no userinfo: the path as the wiki I call `wiki` holds it. |
| **there as who names it** (perspective form) | `lar://who@wiki/path` — the path in the wiki that `who` calls `wiki`; the naming chain reads right to left inside the authority (who's wiki). |
| **Session form** | `lar://alias:grant@wiki/path` — the perspective form carrying a grant: who speaks, in what grant, at which island; turn frames only. |
| **whole wiki** (a bare Wiki form) | `lar://wiki/`, and `lar:///` here — an empty path: the wiki itself, and no one record in it. |
| **plain title** (Title form) | `lar://wiki/#title`, and `lar:///#title` here — a title outside the scheme (`Room 4`, `$:/config/x`) in that wiki. |
| **pin** | `…/path@sha256:hex` — bytes by content hash. |
| **wiki word** | the word an authority names a wiki by: its slug, the name its recipe record bears. |
| **island** | a group holding a space (group × space): a PersonaGroup for one face's fleet, a CabalGroup where a cabal shares the space. The wiki word names it; a stable **island key** carries it on the wire. |
| **replica** | one vessel's running copy of an island, its own causal island, current as of its last sync. |
| **island key** | the wire spelling of an island in the authority slot: the group's key bound to the space's slug; never a DNS name, never a recipe fingerprint. |
| **recipe** | a wiki's composition: the ordered layers its reads stack. It enters no address. |
| **recipe fingerprint** | the hash over a recipe's stack below canon; it guards which replicas share a draft or personal layer and never names an island. |
| **realm** | a gathering of resources under one name: bags, repos and wikis by kind, with the keys and grants over its bags. A cabal's realm and a Nexus's realm stand as gatherings several people mean alike, so each of those has an id (`cabal-realm#/many-realms`). A realm holds no now and runs nothing; it stays out of the authority and rides beside it as a prefix. |
| **owner prefix** (Realm form) | `<owner>:` ahead of a `lar:` URI: the owner petname (a realm's or a face's) whose holdings the untouched inner URI names. |
| **owner petname** | a realm's or a face's petname, from one table for both. |
| **petname** | a reader's own memorable label for a key (an island, a who, a shore); it shows in view and never rides the wire. |
| **shore** | a place with no wiki of its own, where an address crosses in or out: a door of the house (a terminal, the MCP seat, a card, a hook, a summons), a DNS-named service a face binds a petname to, or a scheme's whole world (`https:lar://…`). |
| **`namespace=`** | the carrier-head field naming the realm a carrier rests in; the deserializer lays the same value as each record's `namespace` field. |
| **place** | the msg field naming where a hand stands to run a msg (a bench, a vessel, a body); a place names a station, an island names a standpoint. |
| **userinfo** | the `who` or `alias:grant` subcomponent an authority MAY carry ahead of a literal `@`. |
| **co-reference** | a claim that two addresses reach one place; it stands as testimony with a source, never as equality. |
| **triple** | the three-slot `t1.t2.t3` attitude root (Ha heading · Ka angle · Ba carried dynamic). |
| **slot** | one lowercase term (word or hyphen-compound) in the triple. |
| **surface** | a CRDT surface (an Automerge doc); designated by its kind-plane segment (`bags/slug`, `wikis/slug`). The slug reads as an opaque name. |
| **minting segment** | a bare `child[1]` segment naming the authority that minted a meme (`lares`, `lararium`, `forge`). |
| **kind-plane** | the reserved `child[1]` word that names a resolvable surface: `bags`, `wikis`, or `cid`. |
| **fragment** | the part past `#`. After a path, its meaning belongs to the media type of the unit it anchors into [RFC3986 §3.5]; on an empty path it names a plain title. |

<a id="here"></a>

## Here — What a Blank Part Names

A blank wiki reads as here, and **here binds at the reader**:

- **Inside a wiki,** here names that wiki.
- **At a shore,** where no wiki stands (a terminal, the MCP seat, a waking card, a hook, a summons), here names the worn face's daemon wiki, its memory stage.

A blank realm reads in the reader's own realm. **A realm named with a blank wiki falls to that realm's default wiki:** every realm holds a wiki of its own pet name, so `forge:lar:///x` and `forge:lar://forge/x` reach one record. A face's realm keeps `daemon` as its default, so `<realm>:lar:///x`, the face's pet name standing as the realm, reads in that face's daemon wiki and never in a wiki of the face's name. A realm the reader's house holds no label for refuses by name; a typing slip mints no realm.

**An empty path names the wiki whole:** `lar://forge/` the forge wiki, `lar:///` this one. The root governs the first path segment, never the authority, so a word with no path carries no segment for the root law to read. At a door, the whole wiki beside a filter picks where the filter runs, and beside `meme=true` whose memes list; alone it names no record and refuses `address-names-a-wiki`:

```
lares get title=lar://herm/ filter='[all[tiddlers]limit[5]]'
```

**A plain title rides the fragment (the Title form).** A title outside the scheme, in a wiki, reads as the fragment on that wiki's empty path, percent-encoded: `lar://herm/#Room%204` reads the title `Room 4` in herm, `lar://herm/#$%3A/config/x` reads `$:/config/x`, and `lar:///#Room%204` reads it here. A door also takes the raw title and decodes once. A colon MUST ride encoded (`%3A`), since TiddlyWiki's permalink divides a title from a filter at a bare one; a door refuses the bare colon `address-fragment-colon` and names the encoded spelling. A fragment address refers and never titles a record: a write to one lands under the plain title.

**`#/slot` reads against the record it stands in.** A slot rests as a tiddler of its own, titled `<record>#/<slot>`, so a reference opening on `#` names a slot of the meme the reference stands in (#/relative).

**The blank address and the home root carry a meaning of their own,** and the path root reads on a gradient (<<~ loulou uri=`lar:///ha.ka.ba/lares/api/pono/here-and-home#/gradient`>>).

<a id="scheme-syntax"></a>

## Scheme Syntax (ABNF)

**Five chunks.** `scheme` · `authority` (optional) · `root` (which opens the path; the three-term heading.angle.dynamic reads best) · `path` · `fragment` (optional). A realm leads the scheme (`forge:lar://…`) and never stands as a sixth chunk: it wraps the URI and enters none of it.

The following grammar uses ABNF (RFC 5234), importing `pchar`, `unreserved`, and `fragment` from RFC 3986 and `DIGIT` from RFC 5234.

```abnf
qualified-lar = [ owner-petname ":" ] lar-URI
owner-petname = %x61-7A 1*31( %x61-7A / DIGIT / "-" )
                                            ; a realm's or a face's petname, one table;
                                            ;   never "lar", never an IANA scheme name
                                            ;   but the shore owner bridging that scheme

lar-URI       = "lar://" [ authority ] "/" ( unit / whole )
unit          = path [ pin ] [ "#" fragment ]
whole         = [ "#" local-title ]        ; an empty path: the wiki itself, or a
                                            ;   plain title in it

authority     = [ userinfo "@" ] wiki      ; ABSENT: here (the Local form)
              / who "@"                    ; a seat with its wiki blank: that face's own
                                            ;   daemon wiki
wiki          = wiki-char *62( wiki-char / "-" / "_" )
                                            ; a wiki word or an island key: no dot, so
                                            ;   no DNS name parses here
wiki-char     = %x61-7A / DIGIT            ; a wiki word may open on a digit, or hold
                                            ;   digits alone
userinfo      = who / ( alias ":" grant )  ; who alone: the perspective form;
                                            ;   alias and grant: the Session form
who           = who-part *( "." who-part ) ; a pet name, a handle or an id, so it may
                                            ;   open on a digit; dots may join its parts
who-part      = wiki-char *62( wiki-char / "-" )
alias         = 1*( unreserved )
grant         = 1*( unreserved )
pin           = "@sha256:" 64( DIGIT / %x61-66 ) ; bytes by content hash, after the last segment
local-title   = fragment                   ; a title, percent-encoded; its ":" rides "%3A"

path          = root [ "/" child1 ] *( "/" segment )
root          = triple / term *( "." term )
                ; every path opens on a root, in every form. A triple names a bearing: literal
                ; "ha.ka.ba" the home bearing, any other a navigational or action bearing.
                ; Another count of terms reads too, on a lower rung (here-and-home#/gradient).

triple        = word "." word "." word     ; Ha heading . Ka angle . Ba dynamic
child1        = surface / minting           ; the child[1] fork: a CRDT surface, or a bare minting segment
surface       = ( "bags" / "wikis" ) "/" segment   ; a CRDT surface: bags/slug · wikis/slug
              / "cid" "/" hash                     ; an immutable content-addressed artifact
minting       = segment                    ; a bare meme minting segment;
                                            ;   MUST NOT equal a kind-plane word (bags / wikis / cid)
segment       = 1*pchar                    ; pchar per [RFC3986] §3.3 — imported, not restated;
                                            ;   never "." or ".."; opaque to the generic syntax
word          = stem *( "-" stem )         ; one slot: a word, or a hyphen-joined compound
stem          = 1*( %x61-7A / DIGIT )      ; lowercase letters and digits
hash          = 1*( unreserved )
```

A `lar:` URI MUST hold ASCII only; a title outside ASCII rides percent-encoded. A path, wherever one stands, MUST open on a root, and SHOULD open on a full three-slot one; no authority form moves it: the path opens on its root after `///` and after `//authority/` alike. A blank term, or a character outside the grammar, refuses `no-bearing-root`. The `/` that closes the authority stays REQUIRED, so `lar://herm` alone names nothing. The words `bags`, `wikis`, and `cid` stand RESERVED at `child[1]`.

**The relation rides the authority, never the path.** A naming chain (whose wiki, as who names it) reads inside the authority, right to left; it never enters the path. `lar://kahu/elyncia/ha.ka.ba/…` names another place altogether: the wiki `kahu`, with the loose root `elyncia`. `lar://kahu@elyncia/ha.ka.ba/…` spells the chain.

**The owner prefix rides beside the authority, never inside it.** `<owner>:lar://<wiki>/<path>` names the
resource that `lar://<wiki>/<path>` names, as the owner `<owner>` holds it: the inner URI stays
intact (referential opacity), and the prefix wraps it as a governing prefix, as a safe CURIE or an XRI
cross-reference wraps its inner identifier. A processor MUST read at most one prefix and MUST refuse
`lar` as an owner, a stacked prefix (`<a>:<b>:lar://…`) and a dotted authority
(`lar://<wiki>.<realm>/…`). An owner petname opens on a letter, since it stands where a URI scheme
stands and a scheme opens on a letter. Within one realm a reference stays unprefixed and reads in the reader's
realm; an inline prefix overrides the reading record's own `namespace`. In wikitext or Markdown a
qualified reference rides a link (`[[<realm>:lar://<wiki>/<path>]]`) or a sigil's `uri=`, since a generic URI parser reads
the prefix as a scheme. A prefix spelled as another IANA scheme (`https`, `http`, `did`, `tag`, `urn`, `data`,
`file`, `ipfs`, `dns`, `mailto`) names the SHORE owner bridging to that scheme's world behind a causal-island boundary
(`https:lar://…` the web shore's holdings); no ordinary realm or face takes such a name. `@lararium/mesh`
`readQualifiedLar` holds the one isomorphic read; the wiki VM and every Node seat share it.

**The userinfo fork separates by parse, never by heuristic.** An authority carries a userinfo
subcomponent or carries none, and one codepoint decides it: the `wiki` production admits neither a
literal `@` nor a percent-encoded one (`%40`). The first literal `@` inside an authority therefore
terminates a userinfo and can terminate nothing else, exactly as [RFC3986] §3.2.1 specifies. Inside
the userinfo, a literal `:` separates alias from grant. A parser sorts the island, perspective, and Session
forms deterministically. The grammar admits no empty who, so `lar://@wiki/…` does not parse
(#/annex-open holds the question of the island's own standpoint open).

**The host word carries no dot, and it alone carries that bar.** A dot in the host slot reads as a DNS name, and DNS
stands as web2's one global registry; the three dotted terms sit at the path root, where no resolver
reads a dot. No processor resolves an authority through DNS or a `did:web` document: the stack stays
web3-only, and any web2 lookup stands behind a causal-island boundary
(`lar:///ha.ka.ba/lares/api/pono/federated-causal-islands`). Dots ahead of the `@` stand lawful
(`lar://mara.example@forge/…`), since the userinfo never enters the host. Digits stand in the host
word, at its opening too (`lar://4821/`): generic parsers keep it an opaque word, and an ephemeral
wiki MAY take digits for a pet name.

**Key on the wire, petname in view.** An island-bearing address that a record stores, or that
crosses a vessel, MUST carry keys: the island key, and the who's key where a who stands. A processor
MAY render a reader's petname for either key (`config/realm-labels/` holds the reader's label table),
and an author MAY type one; the processor MUST normalize a petname to its key before the address
leaves the vessel. A petname binds for its own reader only, and labels never decide access. Where an
island holds no key yet, its petname MAY stand in the authority slot inside one vessel, and an address
so spelled MUST NOT cross a vessel boundary.

**The pin rides after the last segment.** A pin's `@` follows the final path segment and opens
`sha256:` and sixty-four lowercase hex digits, nothing else. A segment ending in that exact suffix
reads as a pin; the pin suffix grants no other `@` a position, and Slot injection (#/security) governs the rest. A
parser reads the pin apart from the path in every form; an author SHOULD pin the Local form, since a wiki
named beside a pin carries a retrieval hint and nothing the bytes need (#/resolution). The house spells the
same binding `ni:///sha-256;…` [RFC6920] where a carrier seals its own bytes (the `bcc` stamp).

**The scheme-relative form: `uri-path`.** Instruments and carrier declarations abbreviate an address to
its `uri-path` — the spelling with the leading `lar:///` removed, codepoint-identical to the path it
abbreviates. A carrier's identity block declares its own address in this form, and every corpus
instrument walks it. The abbreviation carries no semantics of its own: `uri-path = "ha.ka.ba/x/y"` and
`lar:///ha.ka.ba/x/y` name one address, related by exactly seven leading characters, and the equality
rule (#/equality) reads through the abbreviation unchanged. Defined here and only here: substructure
within a scheme lives in the scheme's defining document [RFC7320].

The abbreviation covers the **Local form** alone. Stripping a fixed prefix from an authority-bearing
address would drop the authority, and the authority carries the distinction between two lawful
addresses (#/equality) — so an island-bearing address carries no `uri-path` abbreviation under this rule,
and the spelling that abbreviates one losslessly waits on the siting question (#/reach).

<a id="wikitext"></a>

## The Same Grammar as Wikitext (Non-Normative)

The house ships the address as TiddlyWiki functions, so a wiki prints an address and sorts one with no code of its own
(<<~ loulou uri=`lar:///ha.ka.ba/lares/api/filters#/address`>>):

```memetic-wikitext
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
\end

<<lar>> -> lar:///
<<lar root=`ha.ka.ba` path=`notes`>> -> lar:///ha.ka.ba/notes
<<lar who=`kahu` root=`ha.ka.ba` path=`notes`>> -> lar://kahu@/ha.ka.ba/notes
<<lar realm=`elyncia` who=`kahu` wiki=`forge` root=`breach.watch.fires` path=`a/b/c` fragment=`/slot`>> -> elyncia:lar://kahu@forge/breach.watch.fires/a/b/c#/slot

[[Room 4]lar.form[]] -> Plain
[[lar://forge/#Room%204]lar.form[]] -> Title
[[Room 4]lar.address[forge]] -> lar://forge/#Room%204
[[Room 4]lar.address[elyncia:lar:///]] -> elyncia:lar:///#Room%204
[[lar:///ha.ka.ba/notes]lar.address[forge]] -> lar://forge/ha.ka.ba/notes
```

**A title reads two ways inside its wiki.** The wiki answers by its word or its whole address (an address ends in `/`, so a realm may lead). A `lar:///` title on any root rides the path; every other rides the fragment, and a title
that only looks like an address (`lar://forge/x` as a title in `notes`) counts among the others.

**A cascade shows; the parser decides.** A wiki may re-seat these rules to show its titles its own way. What an address means and
which word refuses MUST read from the one parser at every door, so one address never means two things in two wikis.

<a id="relative"></a>

## Relative References

A reference opening on `#` names a slot of the meme it stands in: `#/law` inside `lar:///x.y.z/rule` names
`lar:///x.y.z/rule#/law`. The base carries no fragment [RFC3986 §5.1], so the same reference inside the slot
`lar:///x.y.z/rule#/head` names `lar:///x.y.z/rule#/law` too, and no address ever carries two `#`.

The scheme defines no other relative form. A word such as `relative/path` carries no scheme and no `#`, so a reader
takes it as a whole title, never as a path beneath the record.

<a id="path-taxonomy"></a>

## Path Taxonomy

**Home bearing** — literal `ha.ka.ba` names the house's own heading.angle.dynamic by convention; the wikis hold the records it reaches (bare minting segment at `child[1]`):

```
lar:///ha.ka.ba/lares/api/pono/meme
lar:///ha.ka.ba/lares/api/pono/lar-uri
```

A CRDT surface names its kind-plane at `child[1]`, its slug at `child[2]`:

```
lar:///ha.ka.ba/bags/lararium    a bag (mutable content surface)
lar:///ha.ka.ba/wikis/lararium   a wiki (a #has bag-stack)
lar:///ha.ka.ba/cid/bafy…         an immutable content-addressed artifact
```

**Navigational or action bearing** — any other three-term root names an act or a turn's heading:

```
lar:///threshold.uncertain.opens
```

**Every path opens on a root.** A resource local to one device still stands at an address: an address
that skipped the root could not say which house it stood in, and a name that travels nowhere would then
read the same as a name that travels, with only the reader's assumption telling them apart.

**The authority axis runs orthogonal to this one.** Every root names a bearing, without a promise of permanence. Either bearing MAY ride the here form, the there form, the perspective form, or the Session form; the authority neither selects the bearing nor follows from it. A wiki rides the authority slot and never the root, and no realm rides either. A reader MUST NOT infer an authority form from the root, nor the root's bearing from the authority.

(The `l-space` field's `adjacent` band names an unrelated axis — a locality of meaning, never an address class.)

For every triple: each slot holds exactly one lowercase term — a word or a hyphen-joined compound — Ha (heading), Ka (angle), Ba (carried dynamic). The noun/adjective/verb grammar remains the parse mnemonic; the URI ontology reads as bearing, not mapped position. Each term MUST hold lowercase letters and digits alone, hyphens joining its stems. Three terms (count the dots: exactly two) name a bearing; another count still names a meme/tiddler, and the parser says which rung it read: `bearing`, `partial` or `word`. A door that mints a name others steer by, such as a breath or a msg's end, MUST ask for `bearing`. Sub-path after the root narrows the bearing within the named surface; strip it to get the named l-space address.

### TW5 System Boundary

The sync boundary admits **any valid TW5 tiddler**: a plain-titled tiddler crosses into Automerge bags and onto disk as content, and a `lar:`-titled tiddler crosses as a **placed carrier** — address-bearing, corpus-walkable. What stays local, the **system filters** decide: the TW5 `$:/` plane — state, temp, drafts, shadow machinery — remains browser-local by filter, never by scheme. The scheme therefore gates nothing; it **names**. The operational residency rules — system-tiddler siting, tag-value exemption, draft locality, and the `$:/plugins/` dual-distribution convention — ride the **sync-namespace** law: `lar:///ha.ka.ba/lararium/api/sync-namespace`.

<a id="equality"></a>

## Equality

Two `lar:` URIs name one address exactly when their spellings match, codepoint for codepoint. No
normalization applies at comparison time: a comparer that transforms before comparing manufactures
equalities the author never wrote, and a spoofer aims whatever transform a comparer applies. The precedent stands in RFC 4151 §2.4, which settles `tag:` equality the same way so that
handling software compares without transforming.

The canonical spelling therefore carries the whole burden, and a conforming producer MUST emit it:

- the scheme lowercase, the Local form spelled `lar:///` exactly;
- no percent-encoding of unreserved characters — `%61` and `a` spell different names, so only the bare
  spelling conforms;
- no dot-segments — a URI carrying `.` or `..` as a complete segment stands INVALID, and a consumer
  MUST reject it rather than resolve it. Resolution-time dot-segment removal (RFC 3986 §5.2.4) rewrites
  an address silently before any comparison — the spoofing surface this rule closes;
- no empty segments — `//` within a path and a `/` trailing one each produce an empty segment, and neither conforms (`lar://forge/` holds no path at all, so it carries none);
- a plain title percent-encoded in its fragment (`lar://herm/#Room%204`): a door reads the raw spelling and a producer emits the encoded one.

**Every standpoint spells its own address.** `lar:///p`, `lar://i/p`, `lar://w@i/p`, and
`lar:///p@sha256:h` spell four different strings, so they name four different addresses, and the
difference carries their whole purpose: the first reads `p` here, through the reader's own island; the
second reads `p` in the wiki I call `i`; the third reads `p` in the wiki `w` calls `i`; the pin
binds bytes wherever they reached. The Session form `lar://w:g@i/p` names a speaker's span again apart.
No resolver folds one standpoint into another, and no premise about stability enters the rule. The
authority carries identity like every other codepoint in the spelling; a comparer that strips it
reports one address where the author wrote two.

**Co-reference stands as testimony, never equality.** Two standpoints MAY reach one place — my
`lar://elyncia/p` and kahu's `lar://kahu@elyncia/p` may name the very island twice. A processor MAY
record that claim as testimony, carrying its source (who claims it, as of which sync), and MUST NOT
let it decide equality, merge two titles, or answer a read for the other address.

This rule carries real weight, because the forms stand in one store together (#/reach). A
codepoint-exact comparison holds the whole of what keeps `lar://stranger/ha.ka.ba/lares/api/pono/lar-uri`
from answering for the canon address `lar:///ha.ka.ba/lares/api/pono/lar-uri`: the two differ only in
the authority, and every rule above — no normalization, no dot-segments, no pct-encoding of unreserved
characters, no empty segments — exists so that no transform can erase that difference between writing
and comparing. A petname and the key it labels spell two strings too; the wire carries the key alone
(#/scheme-syntax), so equality never meets a petname.

A resolver MAY dereference less than equality distinguishes — disk projection, for one, reads only the
path — but it MUST NOT report two addresses equal that this rule reads apart.

**Strip only your own island.** A reader that meets an island-bearing address — a crossing record's
`msg-to`, say — and resolves it against its own resting titles MAY read `lar://i/p` through its local
`lar:///p` only after it checks that `i` spells the key of its own island. That check reads the key,
never a petname, and never a guess. A perspective address `lar://w@i/p` first resolves `w`'s naming to
a key; the reader strips it only where that key names its own island. A reader MUST NOT strip another
island, and MUST NOT strip blind: a stranger's `lar://i/p` names a place on another island, and reading
it as the local `lar:///p` hands that island's address to whatever content the local view holds there.
The strip names a resolution act and leaves equality untouched; the two spellings still name two
addresses.

<a id="islands"></a>

## Islands — Every Address a Standpoint

Identity rides relation: a thing carries no name in itself; someone names it, from somewhere. The
authority slot spells that somewhere. It names a **perspective** — the wiki whose naming resolves
the path — and never an owner, a host, or a custodian.

**An island names a group holding a space.** Group × space: a face's fleet (its PersonaGroup) holding
one space stands as one island across every device it runs on; widening the space's group to a
CabalGroup shares the island among a cabal; another group holding the same bags holds another island.
A stable **island key** names it — the group's key bound to the space's slug — so a recipe edit never
renames an island. The **recipe fingerprint** keeps its own office: it guards which replicas share a
draft or personal layer, and never names an island.

**Each vessel runs a replica as its own causal island.** A replica reads and writes as of its last
sync within the group; the island key names the island, the replica names one running copy of it. No
global now stands across replicas, and none stands across islands
(`lar:///ha.ka.ba/lares/api/pono/federated-causal-islands`).

**A realm keeps; a wiki runs.** A realm owns resources by kind (`realms/<realm>/{bags,repos,wikis}/`;
a face owns alike under `faces/<face>/`), and custody rides its keys and grants on bags: a realm decides
who opens what. It holds no now and runs nothing, so it never stands in the authority slot; it rides
beside the authority as an owner prefix where a reference crosses a realm boundary
(#/scheme-syntax; `lar:///ha.ka.ba/memory/rulings/realm-prefixes-the-crossing`).
A RESOURCE address rests in a realm's bags, a SPACE address names the wiki where a msg lands, and `msg-to`
names a space. Realms and faces share one owner-petname table: a petname names one owner, never both; it
maps to its owner root, whose label carries the stable id (a realm id, a face's group key), and the
island book keys each space by (owner, slug): the petname shows, the key rides the wire.

**The authority names a wiki by its word; one book reads the word.** `lar://forge/…` names
the forge wiki, `lar://default/…` the worn daemon face's memory-stage wiki, read at read time as whichever face the house wears.
Every hand that meets the word (a door's absolute title, a summons' stream address, kilo's `wire` pass crossing in a wiki VM)
reads it through the reader's ISLAND BOOK alone, never through a realm's index. The book's labels rest as records in each wiki
(`lar:///ha.ka.ba/lararium/islands/<owner>/<slug>`, keyed by owner and slug; `@lararium/mesh` `islandBookOfRecords`): a wiki VM reads
its own wiki's, a Node seat the worn face's daemon wiki's through the door. Each island derives a label for every recipe its planes
stand (`worn/<slug>`) and lays it as a shadow beside the shipped ones, so every space the vessel runs reads reachable by its own
word. No two wikis share a word and none stands without one: where another label already claims a wiki's slug, the derived label takes
its owner's word in front (`worn:lar://<slug>/…`). A wiki another face handed over answers `lar://<maker>-<word>/…`, and the bare word too
where the reader made none of that word and one maker alone handed one over; where two did, the bare word refuses and names both
(`address-word-shared`). Inside a handed wiki the words read as its maker wrote them, so a stored link leads its writer and its reader to one page. TiddlyWiki's own docs stand as no wiki: they lie on the herm's floor, and `herm:lar:///#<title>` reads a page of them. The catalog answers at `lar://catalog/`: the wikis and bags this house holds and what each declares, read live, with no document id and no save. A record added reads reachable at once. The ring record (`lar:///ha.ka.ba/lararium/islands/ring`, the worn face's
PersonaGroup the vessel's identity ring holds) keys every label under the fleet, and a label naming its own group (a cabal's
shared space) keys by that group. A prefixed word (`<owner>:lar://<wiki>/…`) reads as the book word `<owner>:<wiki>`, the label
resting at that (owner, slug) key; a perspective word (`lar://<who>@<wiki>/…`) reads
as `<who>@<wiki>`, the label naming that handle petname. A word the book binds no space to refuses by name
(`address-out-of-reach`, `island-out-of-reach`, or a crossing's `unreached`).
**The prefix names the realm, who@ names the seat.** A daemon face reads as a realm inside the house, so its pet name MAY stand in the prefix; the prefix never names an asker. A `who` names the face whose seat and names the ask uses, and a blank who means the worn face; naming a seat never grants it, since the house checks that seat at its door. The worn face's own who folds away; another lit face's seat with its `default` wiki folds to a visit; a dark face refuses `face-not-open`. A named wiki of another lit face (`lar://B@notes/x`) visits too: the wiki composes read-only under B's own catalog half and B's own seat, B's personal layer refuses `cross-face-private`, a B that holds no seat in that wiki refuses `cross-face-wiki-unseated` (a fact about B), and a wiki this house cannot compose refuses `cross-face-wiki-unreached` (a gap in the house).

<<has entity=`lar` name=`<realm:?>lar://<who@?><wiki?>/t1.t2.t3</path...?>` params=`reads/the-seat ~ the prefix says which realm, who@ whose seat and names, a blank who the worn face; a who no open face here answers to refuses address-who-unknown, an id of a locked face among them, and while a face lit here still waits for its name from another device the refusal reads address-not-here-yet`>>
<<has entity=`refusal` name=`cross-face-wiki-unseated · cross-face-wiki-unreached` params=`reads/a-fact-and-a-gap ~ a face that holds no seat in a wiki gets no record there (a fact about the face); a wiki this house cannot compose or open for the visit stands unreached (a gap in the house, saying nothing of any seat)`>>

**EACH SLOT TAKES ONE THING BY THREE MARKS** (Zooko's triangle; `lar:///ha.ka.ba/memory/rulings/each-address-slot-takes-zookos-triangle`).
The realm, the who and the wiki each stay blank, which reads here and now, or take one word: an **id** for machines, a **handle** its
publisher suggests, or a **pet name** out of the reader's own book. One rule reads all three slots (`@lararium/mesh`
`names-at-the-shore`), the same file on a node, in a browser and inside a wiki. The first that answers wins:
1. **Blank** ~ here and now.
2. **Id** ~ the one thing that id names. A word shaped like a key never falls through to a name, so nobody takes a person's address by wearing their characters.
3. **Pet name** ~ the reader's own word. Names compare without capitals: a processor MUST read `Kitchen:lar://Ben@Notes/…` as `kitchen:lar://ben@notes/…`, and it writes the small letters back. A path, a fragment and a session form's alias keep their letters as written.
4. **Handle** ~ the publisher's word, where one thing alone wears it. A word another thing wore before counts as shared, so nobody takes an old link by publishing its word.
5. **The long word** ~ `<maker>-<wiki>`.
6. **An earlier pet name** ~ where nothing answers to it now, so a link outlives a rename.

Two things under one word both get named, and neither gets picked. An answer opens no seat: the house still checks each grant.
While a book still waits for pages, only an id and a pet name answer, since the page on its way may hold the reader's own word.

**A realm holds a wiki of its own name,** the place a visit starts, and a blank wiki after a realm opens it. A realm renamed keeps its
starting place. A gathering of one's own wears a pet name and needs no id: its starting place has one, and that id opens it. The realm's own name in the wiki slot opens it too, where no wiki there wears that word.

**A person's id reads beside its own wiki alone.** A person signs by another id in each wiki. An id that answered from any wiki would tell
its reader that two ids name one person, so anywhere else it reads as unknown.

**Pet names stay home.** A message that leaves a wiki speaks each address by the wiki's own word, and the writer's copy keeps the writer's
name for it. An address of the writer's private wiki crosses as written.
A page takes the same turn as it rests, at the page editor and at the put door alike, and there only where the wikitext marks a
reference: a link, an embed, a page a widget names. Its prose and code keep the words their writer chose. A page put as one whole
carrier rests as given, since its block check covers those very words.

Witnesses: `packages/lararium-mesh/tests/names-at-the-shore.test.ts`, `packages/lararium-tw5/tests/names-at-the-shore-in-a-wiki.test.ts`,
`packages/lararium-mesh/tests/a-pet-name-stays-home.test.ts`, `packages/lararium-tw5/tests/an-id-asks-the-house.test.ts`,
`packages/lares-cli/tests/address-rides-whole.test.ts`, `packages/lararium-mesh/tests/address-fold.test.ts`,
`packages/lararium-tw5/tests/papalohe-crossing.test.ts`, `packages/lararium-mesh/tests/island.test.ts`.

**The vessel resolves an address once.** A call's `title` folds into the hostless title and the wiki its authority names
before any reader picks a wiki (`@lararium/mesh` `foldAddressParams`), so the terminal, the MCP seat and a sigil read one law.
An address and a separate wiki param that name two wikis refuse `island-recipe-crossed`.

**`namespace=` names the realm a carrier rests in, in three tiers and one field.** On disk a carrier
head carries `namespace=<realm>`; in memory the deserializer lays that value as each record's
`namespace` field, and the two never diverge; within one realm links stay unprefixed and inherit it. A
floor glyph in that field — `⊙` the lares floor, `ॐ ँ` the seed and noosphere floor, `⚕` mesh custody —
stands as a petname of a floor every realm mounts and names no owner; canon carries the floor glyphs,
and a live carrier names its own realm.

**The carriage act: relative where it rests, absolute where it crosses.** A record resting on its
island titles itself `lar:///p`. When an address leaves its wiki, the writer absolutizes it, naming
its own space (`lar://<own-space>/p`); when it leaves its realm, the writer also prefixes its own realm,
read from the record's `namespace`, onto the untouched URI (`<realm>:lar://<own-space>/p`). The writer
carries both as transport knowledge, and a reader never recomputes them. A reader strips only its own
realm and its own space (#/equality); every other owner and space stays as written
(`@lararium/mesh` `carriedRef`).

**Shores bind through handle-card petnames.** A DNS-named service (`kwln.city`, `bsky.social`, a domain such as `amorphousdream.com`) never
parses as a wiki word. A face binds a petname to a shore through its handle-card surface (a Kowloon
actor id, an ATproto account), and the petname rides the authority:
`lar://<alias>@kwln/ha.ka.ba/post/<id>` reads "the persona at the shore I call kwln". DNS lives inside
that petname binding alone. One adapter entry per shore maps both ways (`post:<id>@kwln.city` with
`lar://<alias>@kwln/ha.ka.ba/post/<id>`; `at://<did>/<nsid>/<rkey>` with
`lar://<did-pet>@bsky/ha.ka.ba/<nsid>/<rkey>`). A shore holds no island key, so the handle card's
attested surface id stands in for one on the wire.

**No form fixes a time; only a pin fixes bytes.** Every island-bearing read answers as of the reader's
last sync with that island, and every local read as of the reader's own replica. Where a reader needs
exactly one content, the pin carries it.

<a id="minting"></a>

## Minting and Collision

Minting stays open: any device MAY mint any address, and no registry gates it — a mint authority would
stand as a global now, which this scheme's substrate refuses. An open mint owes a lawful answer to
collision instead, and the substrate already carries one:

**An address names one place; a bag holds one testimony about it.** Multiple bags MAY hold different
content under one address without fault. A wiki reads through a **recipe** — an ordered #has stack of
bags, the live edit layer above all — and the highest bag holding the address answers for that wiki.
Which bag answered stays surfaced on the read path, so priority never masquerades as uniqueness.

Two consequences bind:

- **Same URI, same ADDRESS, on every peer.** What CONTENT stands at the address resolves per wiki,
  through that wiki's own recipe. No global now stands, so no global answer stands — a claim that one
  content reads canonical on every peer overreaches what an open mint can promise.
- **The immutable plane self-certifies.** A `cid/{hash}` address binds its content by construction;
  a collision under it names an accident of hashing, never a disagreement of testimony. Where a name
  must mean one content everywhere, that plane carries it.

<a id="bag-surface"></a>

## Surface Designation — a Kind-Plane Names a CRDT Surface

A **kind-plane** segment at `child[1]` (`bags`, `wikis`, `cid`) opens a **CRDT surface** — a resolvable mutable doc (today an Automerge doc) — with the slug or hash at `child[2]`. A meme **minting segment** stands as any other bare word at `child[1]`. The two never collide: the kind-plane word opens the surface, and any other word opens the minting segment.

- **`bags/{slug}`** — a bag: a mutable content surface (a composable recipe piece).
- **`wikis/{slug}`** — a wiki: a `#has` bag-stack IDENTITY, distinct from its CANON (`bags/{slug}`). Its per-wiki live layers extend the identity as `wikis/{slug}/{temp,draft,working,personal}`.
- **`cid/{hash}`** — an immutable content-addressed artifact; the name IS the content hash.

```
lar:///ha.ka.ba/lares/api/pono/lar-uri          ← a meme (bare minting segment at child[1])
lar:///ha.ka.ba/bags/lararium                  ← the house-canon bag
lar:///ha.ka.ba/wikis/synthetic-dream-machine   ← a wiki IDENTITY (its #has-stack)
lar:///ha.ka.ba/bags/synthetic-dream-machine    ← that wiki's CANON content bag
lar:///ha.ka.ba/wikis/synthetic-dream-machine/personal  ← that wiki's personal slot
lar:///ha.ka.ba/wikis/synthetic-dream-machine/personal  ← that wiki's personal slot
lar:///ha.ka.ba/cid/bafy…                        ← an immutable artifact
```

Law summary:

1. `child[0]` = the `t1.t2.t3` root (literal `ha.ka.ba` for the home bearing; any other triple for a navigational or action bearing).
2. `child[1]` forks: a reserved **kind-plane** word (`bags`, `wikis`, `cid`) opens a CRDT surface or artifact; any other bare word names a **minting segment** — the minting authority. The slug rides `child[2]` of a `bags`/`wikis` surface, and nowhere else.
3. A CRDT surface carries exactly one canonical address. A wiki's per-wiki live slots extend its identity at `child[3]` (`wikis/{slug}/{kind}`).
4. Resolution: the runtime resolves a surface to an AutomergeUrl via the resolver map carried in the device's runtime manifest. The URI carries the identity; the resolver maps it to the live doc. Two devices binding one surface URI to different doc URLs (different recipes, different personal docs) run as the normal case — the URI names the address, and the doc stands as the house.

Registry pattern. A bag MAY hold tiddlers whose titles read as *paths inside it*, pointing at other surfaces. `bags/catalog` carries the canonical example: it tracks corpus bags via entries at `lar:///ha.ka.ba/bags/catalog/corpus/{slug}` whose text holds the AutomergeUrl of the corresponding `lar:///ha.ka.ba/bags/{slug}` bag. Catalog catalogs; it does not host.

<a id="five-planes"></a>

## The Five Planes

The schema carries five independent planes; conflating them trips residency, projection, and federation work. This reading runs ahead of settled field vocabulary and stays open to better words.

1. **NAME** — the URI identifies, from a standpoint. A bare `child[1]` segment names the **minting segment** (the authority that named the unit), never a residency claim. The name survives COPY, MOVE, multi-bag presence, deletion, and federation unchanged (coordinate ⊥ change-identity).
2. **RESIDENCY** — which surfaces hold a manifestation NOW = a queried relation (`listBagsHolding`, catalog holdings, recipe stacks), never derived from the path. The same URI lawfully exists in a working layer AND a canon bag AND a personal layer at once, shadowed by layer order. Name and holding surface coincide only by convention.
3. **SITING** — where a projection of a manifestation lands on disk: a per-bag mirror convention, gated by the disk-mirror GRANT, never implied by the name.
4. **STANDPOINT** — the authority (`lar://who@wiki/...`, `lar://alias:grant@wiki/...`): whose naming reads the path, and with a grant, who speaks. #/security bars a userinfo-bearing address from the title slot; #/reach opens it to a bare `lar://wiki/path`, which speaks for nobody.
5. **BEARING** — every root names a bearing: literal `ha.ka.ba` names the home bearing by convention; any other triple names a navigational or action bearing. Neither promises permanence.

The planes compose: a turn of live exchange can carry a STANDPOINT and a navigational bearing; LOAD/INGEST set RESIDENCY; the mirror grant sets SITING. No plane ever answers for another.

<a id="disk-siting"></a>

## Disk Siting — a projection rule, not an address component

For a Local-form stable title under a bag mirror, the current projector places the full
root and interior path beneath that bag: `lar:///ha.ka.ba/lares/api/pono/meme` in the
`lararium` bag projects to `bags/lararium/ha.ka.ba/lares/api/pono/meme.mem`. A child projects
beneath a sibling directory named for its parent's last segment. The holding bag names
residency; the URI names the carrier. Neither fact substitutes for the other.

The extension follows the carrier's file type, not a fixed `.md` suffix. A declared
`file-path` must agree with the projection that actually stands. A missing projection
remains unresolved; a near path must never stand in for the named carrier. Wiki-form
titles need the lossless siting owed in #/reach, so this Local-form example
does not license dropping their authority.

<a id="resolution"></a>

## Resolution Model

`lar:` **names**; it does not fetch. A processor MUST resolve a `lar:` reference against the local world graph only:

1. Parse the URI to its form (here / there / there as who names it / whole wiki / plain title / pin / session), path class, and optional fragment.
2. For a **here** address, bind where the reader stands (#/here), through that wiki's recipe: the highest bag holding the address answers, and the answering bag surfaces on the read path (#/minting).
3. For a **there** address, read the island key, reach the island's doc from that key with no registry between them, and bind the path through a recipe the reader holds over that island's bags. An island out of the reader's reach reads ABSENT: no stub, no hint that something stands there, unless the target's own policy grants that reader existence-visibility.
4. For a **perspective** address, resolve `who`'s naming of the island to an island key first (who's handle card, or a key the address already carries), then read it as a there address; a naming the reader cannot resolve reads ABSENT.
5. For a **Title form**, read the title the fragment decodes to, in the wiki the authority names (#/here); for a **whole wiki**, hand the wiki itself to the filter or the act that asked.
6. For a **pin**, match bytes by hash wherever they reached; any island a carrier offers beside a pin rides as a retrieval hint, outside equality.
7. For a kind-plane surface (`bags/…` or `wikis/…`), map the surface identity to a live doc via the runtime manifest's resolver map, and resolve the remaining path to a named unit within that bag's address space.
8. Past a path, hand a `#fragment` to the named unit's media type unread: fragment semantics belong to the representation, never to the scheme [RFC3986 §3.5] — and absent a representation, they stay unconstrained.

**As of the last sync, never now.** An island-bearing address resolves as of the reader's last sync of that island (#/islands). Where a reader needs exactly one content, the pin carries it.

**Holding an address grants nothing.** Authority rides a signed, attenuating chain rooted in the island's group key (`lar:///ha.ka.ba/lares/api/pono/federated-causal-islands`); custody rides the realm's keys on bags; an address names, and reach still bars by residency and grant alone (#/reach).

**The recipe routes and never enters an address; the wiki's word does.** An address names a wiki, and the layers that wiki stacks stay out of the spelling. The recipe a reader composes — which islands' bags it stacks, and in what order — binds names late, at read time (`lar:///ha.ka.ba/lares/docs/pono/recipe-layer-model`). A face rotation swaps the recipe and names re-resolve by design; an island-bearing address and a pin hold still.

The Session form names a speaker through its grant-bearing userinfo, stays within turn frames (#/security), and names after its `@` the island the turn speaks from (`@crossroads`, `@forge`).

**No `lar:` URI of any form stands verbatim as a system resource name.** A filename or a path carrying the scheme's `:`, an authority's `//`, or a userinfo's `@` collides with filesystem and shell metacharacters wherever it lands. A processor MUST derive a system resource name from an address through the siting function (#/reach) rather than spell the URI into a path, and this holds for the Local form no less than the rest.

**The userinfo slot carries the grant by design.** [RFC3986] §3.2.1 deprecates `user:password` in the userinfo slot — a secret before an unencrypted transport. The grant stands in that slot anyway, deliberately: `alias:grant` re-uses the one authority shape every URI reader — parser, tool, or model — already holds, bent to a new office rather than fighting it. The grant names a capability reference, never a secret: it discloses nothing when logged, and rides only within exchange spans the transport already protects. Whether a reader can check a grant or reads it as a costume stays open (#/annex-open). The deprecation guards against a hazard this slot's cargo does not carry, and the familiar shape means every existing URI parser splits the speaker correctly with no new grammar taught.

<a id="crossings"></a>

## Crossings — Relative Where It Rests, Absolute Where It Crosses

A resting record and the canon every island mounts stay in the here form and bind through each reader's recipe. Whatever leaves its island takes the there form on the way out — the carriage act (#/islands) — and the writer carries that island as transport knowledge: a reader never recomputes it.

**The msg fields.** A msg record carries its addresses in two fields, `msg-to` and `msg-from` (`lar:///ha.ka.ba/memory/rulings/one-msg-shape`). Each field reads in the there form (`lar://<island>/…`) when its target rests on another island than the writer's, and stays a here address inside one island. The island rides inside the address, so no second field has to agree with it. A reader matching `msg-to` against its own titles follows the strip rule (#/equality).

| what crosses | the form it carries |
|---|---|
| --- | --- |
| a msg onto another island (a wake into a shrine stream, a papalohe delivery) | `msg-to` there; `msg-from` there wherever its reader rests on another island |
| a msg inside one island | `msg-to` and `msg-from` here |
| a reference leaving its realm (a wire, a graph export, a transclusion) | the owner prefix on the untouched there form, `<realm>:lar://<slug>/…` |
| a record a shore carries | its there address on the shore's petname, read as of the head it left at (`caused-by`) |
| an address quoted as another names it | the perspective form, `lar://<who>@<island>/…` |
| a cross-island transclusion | a pin: the reader copies bytes, records the pin, and never shares the source |
| a content-addressed artifact | a pin, the hash alone |
| canon every island mounts | here; it reads through the mounted floor on every island |

**Iris carries what crosses.** The sprite Iris belongs to every island (`lar:///ha.ka.ba/shrine/sprite/iris`); a crossing record passes through the hand that serves them all, and its there address tells that hand where it lands.

The rulings and research behind this section stand in the documentation companion (lar:///ha.ka.ba/lares/docs/pono/lar-uri#/rulings).

<a id="reach"></a>

## Reach — Residency Bars, Form Never Does

**The law.** Residency in a **volatile** layer stands as the sole bar on whether a record syncs and projects. Address form bars nothing.

A record MUST reach every surface its residency admits it to. A processor MUST NOT withhold a record from sync, from disk projection, from edge minting, or from siting on the ground of its address form. Two withholdings stand lawful, and both name a residency or a routing fact rather than a spelling:

1. **Volatile residency.** A layer declared volatile — a VM scratch plane, pending surface state, an uncommitted keystroke — never persists. The refusal MUST sit ahead of any routing cascade, so that no edit of the cascade can re-open it.
2. **A named routing gap.** A router that cannot place a record MUST say so. A router MUST NOT decide WHETHER a record lands; it decides WHICH surface holds it.

**Therefore a permitted title reaches everything a hostless one reaches.** Every authority form without a userinfo MAY stand as a storage title, and a title so standing syncs, projects to disk, mints its edges, and receives a site on exactly the terms a `lar:///` title does. The authority changes which address the record carries; it changes nothing about the record's reach.

**Form-based withholding reads as a defect.** A processor that admits a record into the store under one rule and then drops it at projection under a narrower one holds a **silent** inconsistency: the record syncs to every peer and lands in no file, and no instrument reports the difference. Wherever that shape stands, it names repair pressure, never a property of the world — and a processor that cannot yet site an address MUST surface the gap rather than return empty.

### OWED: Lossless Siting of an Island-Form Title

**Owed by name: the siting of an Wiki-form title.** A record door folds `lar://<wiki>/…` into the hostless title and the wiki it names (#/islands), so no door lands an Wiki-form title. A store beneath the doors admits one into the CRDT and sites it nowhere: the admission carries no form test at all, and the siting rules carry `lar:///` throughout. That distance between this law and the tree reads as **owed work**, and it stands wider than the siting function alone:

- the siting function refuses any address outside `lar:///`, and its root test would refuse an Wiki-form address again even after a widened scheme test, because the island occupies the first segment where the root gets sought;
- the reverse derivation (disk path → address) mints the Local form unconditionally, so a projected Wiki-form carrier could not read back as itself;
- the route path map and the hostless resolver each reject an address carrying an authority;
- the edge reader keeps an Wiki-form target's wiki and its owner prefix (`packages/lararium-tw5/src/meme-ast/edges.ts`), and a `pranala` end in the Session or perspective form reads as the carrier's own address.

No test exercises an Wiki-form title through the adaptor or the projector. Until the code half closes this gap, an author SHOULD carry a there address in FIELDS where it crosses (`msg-to`, `msg-from`; #/crossings) and SHOULD NOT title storage with one; the reach law still binds any title that does stand, so the gap reads as a defect wherever one appears.

### The Siting Question (OWED — the first question the code half settles)

An Wiki-form address carries an authority that a Local-form address does not, and the siting law owes it a lossless landing. Two constraints bind any answer, and the spec states them rather than a spelling:

1. **Lossless.** The authority MUST survive the derivation. An address and its hostless twin name two different things (#/equality), so a derivation that discards the authority collapses two lawful addresses onto one file — a first-writer-wins collision between a canon carrier and a foreign one.
2. **Unambiguous against the Local form.** The derived interior path MUST NOT collide with any interior path a Local-form address can produce. Stripping the island fails the first constraint outright: `lar://r/x.y.z/s` and `lar:///x.y.z/s` would both land at `x.y.z/s`.

The mirror derivation admits an authority and then drops it, meeting the first constraint not at all. A candidate family that meets both (non-normative): keep the island (and any who) as a segment no root can equal. A root MUST hold exactly two dots and lowercase stems alone, and the `wiki` production carries no dot, so an island key standing first, or a reserved dot-free word ahead of it, separates the two interiors by construction. The spelling stays open; the constraints do not.

<a id="signal-law"></a>

## Signal Law

The `lar:` URI names place, bearing and section — nothing mutable, in ASCII.

The root carries an attitude triple: **Ha** sets the heading faced, **Ka** sets the angle of approach, and **Ba** carries the dynamic underway. This runs after the manner of what3words in fixed three-slot arity — a term (word or hyphen-compound) per slot — not in geospatial metric. Hawaiian parallels stay visible: *hā* breathes at the threshold; hoʻokele names navigation by held bearing. The approved exchange term remains **bearing vector**.

Slot order carries the drift gradient: **Ha** drifts slowest, **Ka** at moderate pace, **Ba** fastest. Prefix-stability follows from this law: shared Ha clusters meaningfully while Ba churns.

No metric stands yet claimed. The scheme names attitude and section; it defines no distance function over roots.

**Lineage.** The Ha-Ka-Ba reading carries a declared palimpsest lineage; the citation and its audit
anchors ride the documentation companion (lar:///ha.ka.ba/lares/docs/pono/lar-uri#/lineage).

PLACE rides the authority, BEARING the path, SECTION or TITLE the fragment: past a path the anchored unit's media type defines the section; on an empty path the fragment names a plain title (#/here).

<a id="conformance"></a>

## Conformance Classes

A **conforming parser** MUST: accept the surface of #/scheme-syntax; accept an empty path as the wiki whole; reject a path whose root carries other than three terms (the root arity law), in every form; reject a ROOT term bearing an underscore, whitespace, or non-ASCII (an internal hyphen joins a compound term); reject a host word holding a dot, and accept dots ahead of the `@`; reject an empty who; reject an empty segment and a dot-segment; distinguish the Wiki form, the perspective form, and the Session form by the userinfo and its grant, and read a pin apart from the path by its suffix, and report which form it read; treat a `#fragment` past a path as an opaque anchor, and one on an empty path as a local title.

A **conforming resolver** MUST: resolve against the local graph only; map a kind-plane surface (a `bags/…` or `wikis/…` path) to its live doc through the device's runtime manifest; treat the URI as the stable address and the doc as the bound store (one URI MAY bind different docs per device); withhold a record from a surface only on a residency or routing ground, never on its address form (#/reach); resolve no authority through DNS or `did:web`; read an out-of-reach island as ABSENT; strip an island only after it checks the island as its own (#/equality); refuse by name an owner its house holds no label for; hold co-reference as testimony, never as equality.

A **conforming author** SHOULD: use the here form for stable addresses and system resource names; reserve the Session form for turn frames; carry a there address in the fields that cross (#/crossings); emit keys, never a petname, in any address that leaves the vessel; place the slug at `child[2]` of a `bags`/`wikis` surface, and keep a minting segment bare at `child[1]`.

**The exception to the first clause.** An author MAY title stable storage with the Wiki form where the island carries meaning the address needs — a path that must bind on one named island whatever view reads it (#/equality), once its siting stands (#/reach). The SHOULD names the default, not a prohibition; the prohibition rests on a userinfo-bearing title alone, and rests there as a MUST (#/security). An Wiki-form title reads as a deliberate act, so an author SHOULD reach for it only when the here form would lose something, and the permission forecloses nothing for a later reader who finds a use the default does not serve.

<a id="scheme-registration"></a>

## URI Scheme Registration (RFC 7595)

```
Scheme name:               lar
Status:                    provisional
Applications/protocols:    lararium nodes; memetic-wikitext carriers; CRDT-bag
                           federation; mesh tooling
Syntax:                    see #scheme-syntax (ABNF)
Encoding considerations:   ASCII only in the path; pct-encoding per RFC 3986
Interoperability:          names, does not dereference over a network; an
                           unknown resolver treats a lar: URI as an opaque name
Security considerations:   see #security
Contact:                   Joshua Fontany <joshua.fontany@gmail.com>
Author/Change controller:  Joshua Fontany; specification of record:
                           this document (lar:///…/api/pono/lar-uri)
References:                 RFC 3986, RFC 4151, RFC 7595; [MWT], [PRANALA]
```

The scheme registers as **provisional**; a future submission MAY seek permanent status.

<a id="security"></a>

## Security Considerations

**Names, not fetches.** A `lar:` URI MUST resolve against the local world graph. A remote address reaches a peer through the explicit CRDT-federation path alone.

**An address proves no identity.** The `alias:grant` userinfo names a signal role, never a credential, and real authentication rides the identity layer beneath (DID, OAuth, UCAN capability tokens). A processor MUST NOT read a `lar:` URI as proof of who speaks.

**Render injection.** A glyph-rich render target (a sigil panel, a post header) turns a URI into display text carrying Unicode, and a plain title decodes to any character. A processor that renders either into HTML or a terminal MUST neutralize control characters and markup.

**What a path tells.** A path names what its speaker attends to. An application that shows `lar:` URIs to an untrusted party SHOULD weigh what the path, and a plain title in its fragment, reveal.

**Surface confusion.** A kind-plane surface binds to a doc through the `BagResolver`. A processor MUST treat the URI as the address and the bound doc as untrusted until the manifest authorizes it; canon promotion MUST wait on manifest authorization, never on URI match alone.

**Slot injection.** A root term admits lowercase ASCII letters, digits, and internal hyphens only. A processor MUST reject non-ASCII, whitespace, underscores, dot/slash separators, or an out-of-position `@` rather than normalize them silently — silent normalization invites address spoofing.

**Session-form leakage — the userinfo slot, and that slot alone.** Session form names a speaker through its userinfo subcomponent. A processor MUST keep a Session-form URI within its turn frame: a URI carrying a userinfo subcomponent — a literal `@` ahead of its island, with a grant or without one — reaching stable storage, a graph address, or a system resource name MUST surface as a violation. The perspective form `who@island` falls under the rule too: it rides fields and content, never a title. The island form carries no userinfo and takes no part in this rule; it MAY title storage (#/reach).

⚠ **THE PROHIBITION BINDS THE TITLE SLOT ALONE. A userinfo-bearing URI reads lawful in CONTENT.** A processor MUST NOT reject, strip, or rewrite a `lar:` URI carrying a userinfo because it appears in a record's **text** — in a quotation, a link, a captured exchange line, a code block, or any other body position. The two positions differ in what a later hand can do to them: a **body** takes a tier, a redaction, and a tombstone; a **key** takes none of the three. That asymmetry, and nothing about the characters themselves, carries the whole restriction. A processor enforcing this rule by testing whether a record's text contains a `@`-bearing `lar:` URI closes nothing and breaks every capture of an exchange — the test MUST read the title slot.

The restriction narrows to the userinfo because every harm it guards lives there, and no hand can walk a harm back out of a title:

1. **A title stands as a KEY.** A key admits no tier, no redaction, and no tombstone. A tombstone marks a record deleted and leaves its key standing — and a tombstone written against an absent title MINTS the key. So a session-form title freezes **alias × grant × island** into a key that replicates to every peer of the surface and that redacting the turn's text does not reach.
2. **Correlation.** One search for an authority over a synced corpus enumerates one speaker's whole participation — which surfaces, which turns, which grant at each. No content control reaches this: the join key rides in the index, never in the payload.
3. **Grant drift.** An address carries no lifetime. A session-form title therefore asserts *this speaker held this grant* for as long as the key stands, long after the grant lapses. The Surface-confusion rule below says the same thing from the other side: authorization comes from the manifest, never from a URI match — and a title serves as a URI match.

An **Wiki-form** title carries none of the three. An island names the standpoint that binds a path, which the record's residency already asserts, and identifies neither a speaker nor a capability.

**Surfacing, never a silent drop.** A violation MUST reach a party who can act on it. A processor MUST NOT satisfy the surfacing obligation by discarding the record quietly — by returning success, by logging where nobody reads, or by letting the write fall away unremarked. A silent refusal reads worse than a stall: the author's text stands on their screen while it stops existing in the store, so the loss surfaces later, elsewhere, to someone who cannot connect it to its cause. Where a processor cannot both refuse and report, it MUST refuse the **crossing** and preserve the record where its author can still see it. This clause states an obligation and names no mechanism; which rail carries the report belongs to the implementation.

**Non-normative — how a lararium node meets it.** A userinfo-bearing title arriving at the sync boundary surfaces as a **conflict** on the operator-facing rail, after the manner this house already gives the disk-ward: an event to the admin reactor, a durable `@daemon` audit entry, and an operator-visible alert. The house's own doctrine settles the shape — auto-arbitration reads anti-pono, so a conflict SURFACES rather than one stream silently drowning another.

<a id="examples"></a>

## Worked Examples (Non-Normative)

**The forms, parsed.** One example each; the parser reads the form off the prefix, the authority, its userinfo, the path and the pin suffix alone.

| form | spelling | reads | binds | crosses |
|---|---|---|---|---|
| --- | --- | --- | --- | --- |
| here (Local) | `lar:///<root>/<path>` | the path here | the reader's own wiki; at a shore, the worn face's daemon wiki | never; it rests |
| there (Wiki) | `lar://<wiki>/<root>/<path>` | the path in the wiki I call `<wiki>` | that wiki, whatever view reads it | yes, in `msg-to` / `msg-from` |
| there as who names it | `lar://<who>@<wiki>/<root>/<path>` | the path in the wiki `<who>` calls `<wiki>` | that wiki, reached through who's naming | yes, as quoted standpoint |
| whole wiki (bare Wiki) | `lar://<wiki>/` | the wiki itself | that wiki; a door pairs it with a filter | yes |
| plain title (Title) | `lar://<wiki>/#<title>` | a plain title in that wiki | that wiki | yes; it never titles a record |
| pin | `lar:///<root>/<path>@sha256:<hex>` | these bytes | bytes, wherever they reached | yes, as a copy |
| full speaker (Session) | `lar://<alias>:<grant>@<wiki>/<root>/<path>` | who speaks, in what grant, at which island | a speaker's span | turn frames only |
| owner-prefixed (Realm) | `<owner>:lar://<wiki>/<root>/<path>` | the path in the wiki `<wiki>` as the owner `<owner>` holds it | that owner's space, through the reader's island book | yes, across a realm boundary |
| owner-prefixed, blank wiki (Realm) | `<owner>:lar:///<root>/<path>` | the path in that realm's default wiki | the realm's wiki of its own name; a face's daemon wiki | yes, across a realm boundary |

Two that run on a standing house, side by side:

```
lares get title=lar:///ha.ka.ba/lares/api/pono/meme aperture=measure
lares get title=herm:lar:///ha.ka.ba/lararium/mesh/lar-uris aperture=measure
```

And each form read aloud:

```
lar:///ha.ka.ba/npc/veyra
    here: Veyra in this wiki, as of my last sync

lar://elyncia-referee/ha.ka.ba/npc/veyra
    there: Veyra in the wiki I call elyncia-referee

lar://kahu@elyncia/ha.ka.ba/npc/veyra
    there as who names it: Veyra in the wiki kahu calls elyncia (kahu's elyncia)

lar://herm/#Room%204
    the Title form: the tiddler titled "Room 4" in the wiki herm

lar:///ha.ka.ba/lares/api/pono/meme@sha256:367c7da58503150a54e35de49be98e19a43b4dfddaa4595e6b8194607b486ef0
    pin: the bytes whose hash reads so (an illustrative hash)

lar://ahi-nalu:familiar@hearth/house.learns.forgetting
    session: speaker "ahi-nalu" in grant "familiar", speaking from island "hearth"

kahu:lar://notes/ha.ka.ba/npc/veyra
    owner-prefixed: Veyra in the wiki notes, as the realm kahu holds it; a reader in
    the kahu realm strips the prefix and reads lar://notes/ha.ka.ba/npc/veyra

forge:lar:///ha.ka.ba/shrine/spirit/iris
    owner-prefixed, blank wiki: the forge realm's own wiki, forge:lar://forge/…

https:lar://web/ha.ka.ba/post/first
    owner-prefixed on a shore: the web shore's holdings, bridged behind a causal-island
    boundary
```

Spellings the grammar refuses: `lar:lar://…`, `kahu:forge:lar://…`, `lar://notes.kahu/…`, `lar://herm` (#/scheme-syntax names each rule).

The referee table: `lar://elyncia-referee/ha.ka.ba/npc/veyra` and `lar://elyncia/ha.ka.ba/npc/veyra` spell two addresses on two islands — the referees' group and the players' group over the same bags — each true where it stands. A co-reference between them reads as testimony.

A stable API address with a fragment:

```
lar:///ha.ka.ba/lares/api/pono/meme#/law
```

A navigational bearing:

```
lar:///threshold.uncertain.opens/notes/first-pass
```

**The permission names no requirement.** A pasted exchange turn may carry no DOCTYPE, no sigil head, and
no frame — a failure state mid-stream spells none of them — so it lands as an ordinary tiddler, not a
placed carrier, and wants no `lar:` title of any form. Rendering a timeline of such turns therefore
demands nothing from this section. The Wiki-form title permission (#/reach) stands so that it forecloses no later use,
never because a present one compels it; an author who reaches for the here form by default (#/conformance)
stays conforming in every case.

A registry entry pointing at another bag:

```
lar:///ha.ka.ba/bags/catalog/corpus/elyncia   → (text) AutomergeUrl of lar:///ha.ka.ba/bags/elyncia
```

<a id="references"></a>

## Normative References

- **[RFC2119]** / **[RFC8174]** — conformance key words.
- **[RFC3986]** — Uniform Resource Identifier (URI): Generic Syntax.
- **[RFC4151]** — the `tag:` URI scheme (names-not-fetches precedent).
- **[RFC5234]** — ABNF.
- **[RFC7595]** — Guidelines and Registration Procedures for URI Schemes.
- **[RFC6920]** — Naming Things with Hashes (`ni:`); the pin's equality reads its hash alone.
- **[MWT]** — the memetic-wikitext markup specification (sibling submission): `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`.
- **[PRANALA]** — pranala edge law: `lar:///ha.ka.ba/lares/api/pono/pranala`.

<a id="annex-open"></a>

## Annex — Open Items (Informative)

- **Permanent registration.** The scheme registers as provisional; permanent status awaits a deliberate submission pass.
- **Navigational and action bearing vocabulary.** The Ha-Ka-Ba slot discipline holds; a registry of reserved attitude roots remains open.
- **Multi-bag disk projection — full-path-inside-bag.** Every file lives at its full uri-path inside its holding bag's mirror (`bags/<bag>/<full-name>.mem`): directory = residency, interior = the name, whole. Any bag holds any name losslessly.
- **Wiki-form siting (OWED).** The lossless, collision-free interior path for an Wiki-form title stands unsettled; #/reach states the two constraints any answer MUST meet and names the readers that carry the gap. The first owed pass settles the spelling and closes them together.
- **The island key's wire spelling (OWED).** The island key binds the group's key to the space's slug (#/islands); the `wiki` production fixes no key kind and no spelling until code spells that binding.
- **Open questions, provisional.** The who@wiki reading leaves three questions open, and this spec resolves none:
** **(a) The grant slot.** Whether a grant stands as a costume a speaker wears or as a capability a reader can check.
** **(b) One hop or many.** The grammar admits one naming hop (`who@wiki`); whether a chain of standpoints (who's friend's island) earns a spelling stays open, and the path never carries one.
** **(c) Bare `@wiki`.** Whether `lar://@wiki/…` names the island's own standpoint; the grammar admits no empty who until a ruling reads it.
- **Turn-as-meme-graph.** Live exchange turns carry aim/yield wires, worn voices, rating marks, hoike/moolelo children — a meme-graph awaiting ingest. URIs minted per turn carry bearings for session-bag memes; an INGEST organ can decompose session logs into corpus.

<a id="ooda-ha"></a>

✶ sense which form the URI carries — here, there, there as who names it, whole wiki, plain title, pin, or session; identify path class
⏿ orient against scheme law — root first in every form, slot count, path class, `child[1]` kind-plane-or-minting
◇ decide: valid → carry forward; invalid → surface violation; a userinfo reaching a title → surface violation; ambiguous → surface and hold
▶ confirm the path holds ASCII only and the authority holds no dot
↺ verify the three-term root and the `child[1]` fork (surface slug or bare minting segment); close — address confirmed or violation named

<a id="edges"></a>

## Edges

- `loulou lar:///ha.ka.ba/lares/docs/pono/lar-uri`
- `loulou lar:///ha.ka.ba/lararium/api/sync-namespace`

- `loulou lar:///ha.ka.ba/lares/api/pono/memetic-wikitext`
