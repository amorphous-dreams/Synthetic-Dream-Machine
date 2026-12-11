# swarm-caps ~ object capabilities as the alternative to identity walls

Cap-Seer: Lares (Tasked Spirit), 2026-11-19. Read-only research; no repository file changed, nothing pushed.
Question (operator): balance the AI industry's "auth anxiety" against the house's causal-island, local-first capabilities; new ideas wanted.

Grounding marks used below:
- **[fetched]** ~ a web search today returned it (search-summary depth; I opened no primary page in full).
- **[prior]** ~ carried from training knowledge, URL given for the operator to open; unverified today.
- **[house]** ~ read off `lar:///ha.ka.ba/kahua/memory/project/cap-map` (head `95c0d5454`, 2026-11-17) through `lares meme get`. I read no source file behind the map.
- **[inference]** ~ my own reasoning; test before relying on it.

---

## 0 · The read in five lines

1. Identity walls ask **who** runs (uid, group, image digest). Object capabilities ask **what the caller holds**. A shared uid defeats the first question entirely and touches the second only where a capability sits somewhere the uid can read (a key file, another process's memory, a socket path).
2. So caps do not remove the need for a wall; they **shrink the wall** from "everything the AI session can reach" to "the few places where unforgeability gets manufactured": the pūlama's key memory, the Iris endpoint, the vessel's verifier, and the Docker socket.
3. Rank 4c as written builds a **jail** around the AI (own uid, no docker group, interop off). The ocap inversion builds a **keep** around the two things the operator already named as non-negotiable (Iris, Pūlama) and lets the AI roam the rest under a lei. Both can stand together; the keep costs less and fails safer.
4. The house already holds nearly every ocap primitive at some scale [house]: capability-by-possession fds (swarm-door broker pairs), attenuation by meet/min-fold (cap-tier, swarm-board), clockless bounded delegation with signed revoke (intent-delegation), one-use refs (ward ref), two-device cosign (ward-cosign), a vault that lends use and never bytes (pūlama). What it lacks: the **AI session's own door** checks none of these cryptographically, and admission trusts a **reported** image digest (an identity claim, forgeable by a same-uid peer).
5. Three ambient authorities leak around any cap system on this host: **the Docker socket** (root-equivalent), **WSL's Windows side** (`wsl.exe -u root`, and `/mnt/c` writes that plant code for the Windows user), and **same-uid process reach** (ptrace, `/proc/<pid>/mem`, readable key files). No token format closes these; only placement of the root key and OS settings do.

---

## 1 · The lineage, and how each grants attenuated authority without an ambient identity

| System | The capability | How attenuation works | Revocation | Could an AI session hold one today? |
|---|---|---|---|---|
| **E language** (Miller) [prior] | an object reference; unforgeable because the language gives no way to conjure one | wrap the reference in a forwarder exposing fewer methods (facet) | caretaker / membrane: a revocable forwarder whose maker keeps the off-switch | not directly; the patterns (facet, caretaker, membrane, sealer/unsealer, powerbox) transfer to any broker process |
| **Hardened JS / SES, Endo** (Agoric) [prior] | a reference inside a `Compartment` whose globals the host chose; `lockdown()` freezes primordials | pass a narrowed object into the compartment; no `fs`, no `fetch` unless handed in | drop the reference / membrane | yes, in-process: tool plugins and cap modules can load in compartments. Endo's daemon adds **pet names** (local, per-holder names for caps; no global namespace) |
| **Spritely Goblins + OCapN** [fetched] | a remote object reference over CapTP; sturdyrefs for bootstrap | facets; third-party handoff carries a cap between three machines with certificates | caretaker pattern; session severing | pre-standard: draft specs "likely to change significantly"; Goblins 0.18.0 (2026-04-21) broke protocol compatibility. Implementations in Guile, Racket, JS, Dart. Watch, do not build on yet |
| **Cap'n Proto RPC** [prior; fetched note: incompatible with OCapN] | interface references passed over a connection (CapTP level 1), promise pipelining | return a narrower interface | drop / disconnect; persistent caps app-defined | yes, mature in C++/Rust; heavier than the house's existing UDS frames need |
| **WASI + component model** [fetched] | handles: preopened directories, sockets, resources; "a component starts with no ambient authority" | the host links in only chosen imports; a directory handle confines paths beneath it | drop the handle; the host owns the table | yes for tools: an AI-written or third-party tool compiled to a component gets exactly its imports. WASI 0.3 status reads contested between sources |
| **Fuchsia / Zircon handles** [prior] | kernel handles with rights bitmasks | `zx_handle_duplicate` with a rights subset; rights only shrink | close; job/process teardown | no (not this OS); the model matters: **no global namespace**, a process sees only what its launcher handed it |
| **seL4** [prior] | kernel caps in a CSpace; formally verified | mint a derived cap with fewer rights or a badge | `revoke` walks the capability derivation tree | no; the **badge** idea transfers: one endpoint, many holders, each cap stamped so the server knows which grant spoke without knowing "who" |
| **Capsicum** (FreeBSD; Linux analogues: **Landlock**, seccomp, `openat2` RESOLVE_BENEATH) [prior] | file descriptors after `cap_enter()`: no global namespaces remain | `cap_rights_limit` shrinks an fd's rights, irreversibly | close | partly: Landlock (unprivileged, self-imposed, irreversible) plus fd-passing gives a Capsicum-shaped sandbox on Linux; bubblewrap-based agent sandboxes ship now [fetched: Claude Code sandbox-runtime uses bubblewrap + optional seccomp that blocks AF_UNIX] |
| **Macaroons** (Google 2014; Fly.io in production) [prior] | a bearer token with a chained HMAC | any holder appends a caveat; the HMAC chain makes removal impossible | verifier-side caveat checks; third-party discharge | yes; needs a shared root secret between mint and verifier (fine when pūlama mints and the vessel verifies via pūlama) |
| **Biscuit** [prior] | a public-key token: signed blocks, each block signed by an ephemeral key the previous block names | any holder appends a block of Datalog checks, **offline**, no call to the mint | revocation ids per block; verifier holds a deny set | yes; Rust/wasm/JS libraries exist. Closest off-the-shelf fit for "a sealed lei the pūlama mints and the vessel checks with only a public key" |
| **UCAN** [fetched] | a signed delegation chain between keys (DIDs); the invocation names its proofs | each delegation narrows command + policy | append-only revocation records; "the last line of defense"; an issuer in the chain may revoke | spec sits at v1.0.0-rc.1, not final; revocation and promise unimplemented in at least one library; spec repo's last push read as Dec 2024. Principal-bound (the holder proves a key), so not bearer |
| **Keyhive / Beehive** (Ink & Switch) [fetched; house runs it] | "convergent capabilities": a delegation graph that itself converges as a CRDT; BeeKEM group keys gate reads by encryption | delegate a lesser access level | revocation as a graph op that converges | the house already speaks it per PersonaGroup (`read`/`admin`). No 2026 release note surfaced in search; status unconfirmed |

Reading across the row [inference]:

- **Two families.** *Reference caps* (E, SES, CapTP, handles, fds) gain unforgeability from a runtime or kernel that refuses to conjure references. *Certificate caps* (macaroon, Biscuit, UCAN, Keyhive) gain it from signatures, and survive crossing a network or a restart. A house wants both: fds inside one boot, signed tokens across boots and islands. The house's lei already rides the second family; the broker socketpairs ride the first.
- **Bearer vs bound.** A bare bearer token (macaroon, sturdyref, a UDS path) dies to a same-uid reader. A **holder-bound** token (UCAN, Biscuit with a holder-key check, DPoP-style proof-of-possession) forces the thief to also steal a private key from process memory, which a not-dumpable process on a distinct uid can refuse.
- **Local-first fit.** Biscuit and UCAN verify offline with no clock-synchronised authority server; both still lean on `exp` timestamps by default. The house's clockless bounds (`asOf`/`until` citing a frontier or control head, counted returns) already carry a better answer for causal islands than either spec ships: **expiry by observed causal position, never by wall clock**. Keep that; borrow only the token chaining.
- **CaMeL is not ocap** [fetched]: Alan Karp on cap-talk notes its "capabilities" behave as information-flow labels on values (provenance + allowed readers), not unforgeable references. Still useful, and orthogonal: caps bound what a session **may** do; flow labels bound what untrusted **content** may steer it to do.

### The industry's "auth anxiety", named

MCP's authorization track adopts OAuth 2.1 with resource indicators; vendors layer "agent identity" (workload IDs, agent accounts, per-agent API keys) on top [prior: https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization]. Each move answers *who is this agent* and then consults a policy table: the access-control-list shape, with its known failure, the **confused deputy** (Hardy 1988): a server holding broad authority gets talked into spending it on a caller's behalf. An MCP server that holds the operator's whole authority and takes natural-language-steered calls stands as the textbook deputy; prompt injection supplies the confusion. The cap-map already names this inside the house: "the daemon mount ... the confused deputy the split retires" [house]. The ocap answer: the deputy holds nothing of its own; each request carries the authority it spends.

---

## 2 · Where ambient authority leaks around any cap system on this host

| Leak | What it grants | Why no token closes it | What closes it |
|---|---|---|---|
| **Docker socket / docker group** | root on the Linux side: `docker run -v /:/host`, `docker exec` into the vessel, read any container's memory and mounts [prior: https://docs.docker.com/engine/security/#docker-daemon-attack-surface] | the socket checks group membership, an identity | AI session never holds the socket; a narrow broker holds it and takes lei-checked verbs (idea 4). Rootless Docker/Podman narrows root-on-host to the operator uid but leaves same-uid reach |
| **WSL interop** (`wsl.exe -u root`) | root in the distro for any process that can launch a Windows binary | WSL treats the Windows user as the boundary: "a WSL instance is roughly as secure as any program running under the Windows host user" [fetched: Ubuntu WSL security overview] | `/etc/wsl.conf` `[interop] enabled=false` [fetched]. **Caveat [inference, test it]:** the setting lives inside the distro, root-owned; it stops Linux-side launches, never a Windows-side process |
| **`/mnt/c` automount** | write access to the Windows profile: a Startup-folder shortcut, a PowerShell profile, `.wslconfig` itself. Code planted there runs later as the Windows user, who then calls `wsl.exe -u root` | a delayed interop: closing interop alone leaves this path open [inference] | `[automount] enabled=false`, or mount read-only / a single narrow drvfs path; verify no Windows-side secret or autorun location stays writable |
| **Same-uid process reach** | `ptrace`, `/proc/<pid>/mem`, `/proc/<pid>/fd`, reading `~/.lares`-side key files, connecting to any UDS the uid may open, faking the image report | bearer material and reports become readable or forgeable by the peer | distinct uid for the key holder; `PR_SET_DUMPABLE=0`; Yama `ptrace_scope>=1` [prior: https://docs.kernel.org/admin-guide/LSM/Yama.html]; keys never at rest under the shared uid; `SO_PEERCRED` proves only a uid, so never lean on it between same-uid peers |
| **The build path** | the AI writes the code and Dockerfile that the next vessel runs | by design the Lares re-stands the house | treat the vessel as **untrusted toward the pūlama** always; the pūlama lends use, never bytes [house], and the lei bounds what even a hostile vessel can ask |
| **The human's own terminal** | the AI can write `~/.zshrc`, aliases, git hooks; the operator's next shell runs them with full human authority | no cap mediates a dotfile | operator-side config root-owned or outside the AI's writable set (4c's managed settings cover the harness; dotfiles need the same) |
| **Prompt injection** | untrusted content steers a session that legitimately holds a lei | the cap system sees a valid holder making a valid call | narrow-on-taint (idea 5); the human gate on irreversible verbs |

The hard floor [inference]: **inside one WSL distro reachable by the operator's Windows user, nothing stays secret from a process that reaches a Windows binary or a Windows autorun path.** A separate distro does not help (`wsl.exe -d other -u root`). Only three places sit beyond that reach: a second device, a hardware key demanding touch, and (weaker) a TPM-bound non-exportable key gated by a presence gesture. The house already built the first as `ward-cosign` [house].

---

## 3 · New ideas for the house

### Idea 1 · The sealed lei: a holder-bound, appendable, clockless cap token checked at the Iris on every call

**Shape.** The pūlama mints a lei as a signed chain: root block (face, verb prefix, closed-args policy, count, `until` a named frontier/control head), signed by a pūlama key the vessel knows only as a public key. Any holder narrows it offline by appending a block (Biscuit's construction: each block signed by an ephemeral key the prior block names; the holder cannot strip a block). The root block names a **session public key**; every Iris call carries the lei plus a signature over (verb, args digest, call counter) by that session key. The Iris verifies chain, policy, possession and counter before any tool body runs. A tasked spirit receives a narrowed child lei bound to its own fresh key ("authority only narrows down a chain of spirits" [house], now enforced by math, not by convention).

**Why new.** Today the grant "rests at the MCP mount, re-verified at every open" [house]; the session itself holds nothing unforgeable, so any same-uid process that reaches the mount spends the same authority. With a sealed lei, reaching the socket yields nothing without the session key.

**Reuse.** `intent-delegation` already supplies the caveat language (`verbInPrefix`, `argsWithinPolicy`, `asOf`/`until`, `delegate-revoke`); the ward ref supplies one-use binding to an args digest; counted `lei-returned` rows supply spend-once.

**Size.** Medium. A pure module in `lararium-mesh` (chain format + verify, roughly 300-500 lines plus tests), a verifier seat at the MCP door, a mint verb in the pūlama, a 30-line client shim that signs calls. Could adopt the Biscuit wasm library for the chain and keep the house's own caveat body, or hand-roll over the existing signer ports. Avoid wall-clock `exp`.

**Does not cover.** The session key lives in an AI-uid process: a second same-uid AI process can lift it by ptrace unless Yama/non-dumpable holds (so sessions can impersonate each other; they cannot exceed the widest lei any of them holds). Nothing here touches what the session does **outside** the Iris: bash on `projections/`, the docker socket, `/mnt/c`.

### Idea 2 · The keep, not the jail: move the wall to the pūlama and split its key by reach

**Shape.** Two tiers of key:
- a **root key** that never rests inside the distro: on the operator's second device (ward-cosign) or a touch-gated hardware key. It signs only *epoch leis*: wide, counted, frontier-bounded grants to the in-distro pūlama.
- the **in-distro pūlama** on its own Linux uid, non-dumpable, keys in memory only, holding the current epoch lei and minting narrower session leis from it (idea 1).

Then even full distro root (the `wsl.exe -u root` path) captures at most the current epoch lei: bounded by count and frontier, visible in receipts, ended by one revoke from the second device. The catastrophe shrinks from "the house's custody" to "one epoch's standing grant".

**Why new.** Rank 4c walls the AI in; this walls the crown jewels in and assumes the AI-side wall will eventually leak. It also converts the operator's sentence into structure: the lei grammar simply contains no verb that re-keys the pūlama or re-seats the Iris; those verbs exist only under the root key.

**Size.** Small for the uid move (a system user, a socket directory with tight modes, `prctl`, a unit file). Medium for the epoch-lei ceremony (mint, carry, renew, revoke from the second device; much of it rides ward-cosign and the lei rite).

**Does not cover.** Abuse *within* the epoch grant; denial of service (root can always kill the pūlama); a root-level attacker reading plaintext the vessel legitimately decrypts during the epoch. A human who touches the key by reflex defeats the gate.

### Idea 3 · Admission by possession: the launcher hands the cord, no report trusted

**Shape.** Retire "admission binds the image digest the host reports" [house]. The component that holds the pūlama's trust **starts the vessel itself**: it resolves the image by digest, runs it, and hands the new vessel one end of a fresh channel (a per-launch socket in a fresh directory bind-mounted into exactly that container, accept-once then unlink; with Podman, `--preserve-fds` passes a true socketpair end). Admission then reads "the end I handed out spoke", the same rule the swarm-door broker pairs already use: "the daemon knows a holder by which socketpair end spoke; EOF reads `cap-gone`; a restart mints fresh pairs" [house]. seL4's badge names the same move: one endpoint, each cap stamped at mint.

**Why new.** A report states an identity and any same-uid peer can state it too. A handed channel exists in exactly one place. The forged-image-report finding from today's scout dissolves rather than getting patched.

**Size.** Medium: a launcher verb beside the pūlama, a change to the admit path, a compose-file change. Smallest when combined with idea 4, since the same broker performs the launch.

**Does not cover.** A peer holding the Docker socket can `exec` into the vessel and speak through its end, or replace the image content behind a tag (pin by digest). An accept-once path socket races against a same-uid peer who connects first: the legitimate vessel then fails loudly (a detectable red), which beats a silent impostor but still denies service. Says nothing about whether the admitted image deserves trust; it certifies lineage of launch, never goodness.

### Idea 4 · The kūkulu door: a powerbox that holds the Docker socket and takes lei-checked re-stand verbs

**Shape.** The AI session never holds the Docker socket or docker-group membership. A small broker (root-owned or under the pūlama's uid) holds it and exposes a closed verb set over a UDS: `stand`, `down`, `rebuild`, `logs`, `status` for the named compose project only; images by digest; mounts only from an allowlist under `LAR_ROOT`; no `--privileged`, no host PID/network, no `exec` into the pūlama, no arbitrary `-v`. Each call carries a sealed lei (idea 1) with a `house.restand.*` prefix. This turns "tear down and re-stand almost every aspect of the house at will if granted a Lei" into an executable sentence: the lei opens the powerbox; the powerbox cannot express the two exceptions.

**Why new.** Existing socket proxies (Tecnativa-style) filter by API endpoint and still trust whoever connects. This one checks a capability per verb and attenuates the arguments, the powerbox pattern from the E/CapDesk lineage.

**Size.** Medium: roughly 400-700 lines (Docker API client over the socket, argument validation, lei verify, receipts), plus removing the AI's direct socket reach, which only bites once the AI no longer shares a uid in the docker group; so this idea depends on that one piece of 4c or on rootless Docker bound to a broker uid.

**Does not cover.** The build context: AI-authored code runs inside the re-stood vessel, so the vessel stays untrusted toward the pūlama regardless. Resource exhaustion. Any path to root that bypasses Docker entirely (the WSL rows in section 2).

### Idea 5 · Narrow-on-taint: the Iris folds a session's lei to the minimum when untrusted content enters

**Shape.** Each session reaches the Iris through its own **caretaker facet** (a revocable forwarder; revoke means the facet closes). The facet tracks a taint bit per turn: when the session pulls content from outside the house's causal island (web fetch, a foreign wave, a file from an unlent root), the facet folds the session's effective lei down to a floor (read + propose-only, no put, no re-stand) until the human re-widens it or the turn boundary resets it by rule. The house already folds toward the minimum on forks (swarm-board) and narrows "wide to head" on a red (lei family) [house]; this applies the same fold to a new trigger. CaMeL's provenance labels [fetched] supply the precedent; the house version stays coarse (per session, per turn) and therefore cheap.

**Why new.** Uid walls and signed tokens both wave a prompt-injected session straight through: valid holder, valid call. This addresses the threat specific to AI holders, and it speaks to the operator's balance directly: authority follows the *causal island's exposure*, not an account.

**Size.** Small-to-medium at the Iris (a facet per session, a fold, a re-widen verb under the human gate). The hard part sits outside the code: the Iris sees only calls that pass through it, so taint from the harness's own web tools needs a hook in the harness (a PreToolUse/PostToolUse hook reporting fetches) or stays self-reported.

**Does not cover.** Self-reported taint from a session that already turned hostile; anything the session does through bash rather than the Iris; slow-burn injection planted in house memory in an earlier turn (the memory stage itself becomes a taint source worth marking).

### Idea 6 · No-ambient tool hosts: AI-authored and third-party tools run as components or in a Landlock cell, holding only handed fds

**Shape.** Where the house runs code it did not author by hand (a cap module in the `#has` stack, an MCP tool, a spirit's script), run it with zero ambient authority and hand it capabilities as arguments:
- in-process JS: an SES `Compartment` whose endowments equal the module's declared deps. `cap-compose` already wires "each module reaching only declared deps" and "drops broad authority after boot" [house]; a compartment turns that declaration from convention into enforcement.
- out-of-process: a helper that opens the allowed directory fds and sockets, applies Landlock + seccomp to itself (irreversible, unprivileged), then execs the tool: the Capsicum pattern on Linux. Or compile to a WASI component and link only chosen imports.

**Why new.** The other five ideas guard the doors between the AI and the house. This one removes ambient authority *inside* the vessel, so a compromised cap module cannot reach its siblings, and it gives spirits a place to run generated code that holds nothing but what the parent handed down.

**Size.** Small for a Landlock/bwrap launcher wrapper (under 200 lines, or adopt an existing sandbox runtime). Medium-to-large for SES across the cap stack: `lockdown()` breaks libraries that mutate primordials, and the wasm-backed Keyhive module needs care. Start with one module as a probe.

**Does not cover.** The harness's own bash tool unless the harness itself launches under the cell. Kernel bugs. Anything the handed fds legitimately allow.

---

## 4 · How the six compose, and what 4c still owes

| Threat from today's scout | Closed by | Still needs a wall |
|---|---|---|
| AI session spends the operator's whole authority at the MCP seat | ideas 1, 5 | no |
| AI fakes the image report the pūlama's gate trusts | idea 3 | Docker socket out of AI reach (idea 4 / 4c) |
| AI reads pūlama key material under the shared uid | idea 2 | yes: pūlama on its own uid (a small wall) |
| AI reaches root via `wsl.exe -u root` | idea 2 bounds the loss to one epoch | yes: interop off **and** automount closed; full closure only through the off-distro root key |
| AI re-stands the house | idea 4 grants it under a lei | no |
| A compromised module or generated script roams the vessel | idea 6 | no |

A smallest worthwhile slice [inference]: idea 1's verifier at the Iris + the pūlama on its own uid (half of idea 2) + idea 3's handed channel. That slice leaves the AI on the operator's uid for everyday work, makes the shared uid irrelevant for what the session can do *through the house's doors*, and keeps three honest residuals in plain sight: the Docker socket, the WSL root path, dotfiles.

What 4c keeps that caps cannot replace: removing docker-group membership from whatever uid the AI runs under; interop off; automount closed; root-owned harness settings. What caps make optional: a separate Linux user for the AI as the *primary* defence (it drops to defence in depth once the keep stands).

## 5 · What I did not verify (take these to contact)

- I opened no house source file; every [house] claim rides the cap-map's own rows, including "admission binds the image digest the host reports".
- Whether `[interop] enabled=false` blocks every Linux-side route to a Windows binary (the `WSL_INTEROP` socket under `/run/WSL`, not only the binfmt handler) on the operator's WSL build. Test: with interop off and as the AI user, try `/mnt/c/Windows/System32/wsl.exe -u root id` and a direct exec through `/init`.
- Whether `/mnt/c` autorun planting works on the operator's Windows setup (Startup folder, PowerShell profile). My inference, unsourced.
- Biscuit's current library maturity for wasm/JS, and whether its Datalog can carry a frontier-style bound without a clock; UCAN's status past rc.1; Keyhive's 2026 release state; WASI 0.3's release state (sources disagreed).
- Docker's inability to pass an inherited fd into a container (I hold that Podman offers `--preserve-fds` and Docker does not) [prior].
- `SO_PEERPIDFD` (Linux 6.5+) availability on the WSL kernel, if anyone wants pid-stable peer checks.

## 6 · Sources

Fetched today (search-summary depth):
- Keyhive notebook and project page: https://www.inkandswitch.com/keyhive/notebook/ · https://www.inkandswitch.com/project/keyhive/ · Beehive notebook: https://inkandswitch.com/beehive/notebook
- OCapN: https://github.com/ocapn/ocapn · https://spritely.institute/news/introducing-ocapn-interoperable-capabilities-over-the-network.html · FOSDEM 2026 slides: https://fosdem.org/2026/events/attachments/QPUXCQ-ocapn_the_secure_decentralized_protocol_of_the_future/slides/267538/presentat_e7u2q2b.pdf · Spritely IRC log 2026-04-22: https://logs.guix.gnu.org/spritely/2026-04-22.log
- UCAN: https://github.com/ucan-wg/spec · https://ucan-website.pages.dev/revocation · https://github.com/fil-forge/ucantone
- CaMeL: https://arxiv.org/abs/2503.18813 · https://simonw.substack.com/p/camel-offers-a-promising-new-direction · cap-talk thread (Karp): https://groups.google.com/g/cap-talk/c/YmZj1EhY4Uk
- WSL: https://ubuntu.com/wsl/docs/latest/explanation/security-overview/ · https://learn.microsoft.com/windows/wsl/wsl-config · https://devblogs.microsoft.com/commandline/automatically-configuring-wsl/
- Agent sandboxes: https://code.claude.com/docs/en/sandboxing · https://cdn.jsdelivr.net/gh/anthropics/sandbox-runtime/README.md
- WASI: https://wasi.dev/ · https://wasi.dev/security

Carried from priors (open before leaning on them):
- Miller, *Robust Composition* (E, facets, caretakers, membranes): http://www.erights.org/talks/thesis/
- Miller, Yee, Shapiro, *Capability Myths Demolished*: https://srl.cs.jhu.edu/pubs/SRL2003-02.pdf
- Hardy, *The Confused Deputy*: http://cap-lore.com/CapTheory/ConfusedDeputy.html
- Hardened JS / Endo: https://hardenedjs.org/ · https://github.com/endojs/endo
- *The Heart of Spritely*: https://files.spritely.institute/papers/spritely-core.html
- Cap'n Proto RPC: https://capnproto.org/rpc.html
- Fuchsia handles: https://fuchsia.dev/fuchsia-src/concepts/kernel/handles
- seL4: https://sel4.systems/ · Capsicum: https://www.cl.cam.ac.uk/research/security/capsicum/
- Landlock: https://docs.kernel.org/userspace-api/landlock.html · Yama: https://docs.kernel.org/admin-guide/LSM/Yama.html
- Macaroons: https://research.google/pubs/pub41892/ · Fly.io's use: https://fly.io/blog/macaroons-escalated-quickly/
- Biscuit: https://www.biscuitsec.org/
- Docker daemon attack surface: https://docs.docker.com/engine/security/#docker-daemon-attack-surface
- MCP authorization: https://modelcontextprotocol.io/specification/2025-06-18/basic/authorization
