# Swarm read · the industry's containment and its "auth anxiety", against a local-first house

Sandbox-Seer: Lares (Tasked Spirit) · 2026-11-19 · a reading. Nothing edited in the repository, nothing run against Docker, `~/.lares` (beyond one `lares meme get`) or port 4321. Ground: `lar:///ha.ka.ba/kahua/memory/project/road-4l-4c` (walls W0-W3, slices C1-C6), web sources opened today, and a few read-only probes of this machine. Marks: **(opened)** = I read the primary page today; **(secondhand)** = search summaries of vendor blogs, unopened; **(measured)** = read off this machine today; **(inferred)** = reasoned, untested.

---

## 1 · Three findings that move the 4c plan (read these first)

**F1 · Claude Code's own docs call `/etc/claude-code` user-writable on WSL.** The managed-settings page says, in its ranking of admin sources: "On WSL, `/etc/claude-code` is user-writable as well, and the `wslInheritsWindowsSettings` entry says when the Windows documents stand above it." (opened) The vendor reaches the same conclusion the road plan reached (interop gives `wsl.exe -u root`), and offers a Windows-side seat for the policy: `C:\Program Files\ClaudeCode\managed-settings.json` or an HKLM registry value, inherited into WSL through `wslInheritsWindowsSettings`. W3 as planned (root-owned `/etc/claude-code/managed-settings.json`) holds only after W0; a Windows-side policy holds with interop on or off, since interop runs as the operator's unelevated Windows account and `Program Files`/HKLM ask elevation. See idea 3.

**F2 · The interop door stands as world-writable sockets, so a second Linux uid alone never closes it.** (measured) `/run/WSL/*_interop` read `srwxrwxrwx root`; `binfmt_misc/WSLInterop` reads `enabled`, interpreter `/init`, flags `PF`. Any uid in the distro connects. Claude Code's sandbox docs name the same mechanism: "On WSL2, launching Windows binaries goes over a Unix socket", and their optional seccomp filter blocks Unix sockets. So two cures exist, and the plan names only one: the distro-wide switch (W0, costs the operator `code`, `clip.exe`, the playwright bridge), or a **per-session** mount/seccomp wall that hides `/run/WSL` and blocks socket connects for the AI's process tree alone. See idea 2.

**F3 · The harness deny rules do not form a boundary, by the vendor's own words.** "A Bash rule matches the command text Claude writes ... It doesn't match the same program invoked in a different form, so a deny or ask rule covers the invocation Claude usually produces and isn't a security boundary around the program." (opened, permissions page) The docs route real enforcement to the sandbox ("For filesystem and network enforcement that doesn't depend on the command text, use sandboxing"). C5's `Bash(docker:*)` template therefore stays what the plan already calls it, the honest road; the kernel-level wall for the same intent comes from socket modes (W1) or a sandbox (idea 2). Also: MCP servers, hooks, the Read/Edit tools and status-line commands run outside the built-in Bash sandbox ("run with your full access"); only a whole-process wrap covers them.

Local primitives standing today (measured): `bwrap` and `socat` installed; kernel `6.18.58.1-microsoft-standard-WSL2` with `CONFIG_SECURITY_LANDLOCK=y` (Landlock leads `CONFIG_LSM`), `CONFIG_SECCOMP_FILTER=y`, `CONFIG_KVM=m`; `srt` absent; no `/etc/claude-code`.

---

## 2 · What the industry does (2025-2026)

### 2.1 Claude Code

- **Permission rules and modes.** Deny, then ask, then allow; "Permission rules are enforced by Claude Code, not by the model." Modes include manual prompting, plan, `dontAsk`, auto (a classifier reviews each action; "a per-action control, not an isolation boundary") and `bypassPermissions`. Managed settings rank above every other source and can lock modes off (`permissions.disableBypassPermissionsMode`, `disableAutoMode`), and `allowManagedPermissionRulesOnly`, `allowManagedHooksOnly`, `allowManagedMcpServersOnly` make the managed tier the only source of rules, hooks and MCP servers. (opened: [permissions](https://code.claude.com/docs/en/permissions), [managed settings](https://code.claude.com/docs/en/managed-settings.md))
- **Hooks.** A `PreToolUse` hook that blocks holds over allow rules; a hook's "allow" never overrides a deny. Hooks run as unsandboxed host processes. One caveat in the docs: without managed settings, a managed MCP file, or a Team/Enterprise login, an installed "mod" can approve calls a hook blocked and some a deny rule refuses, so a deny that must hold wants the managed tier. (opened)
- **Built-in Bash sandbox.** bubblewrap + socat on Linux/WSL2, Seatbelt on macOS; off by default; WSL1 unsupported. Defaults: writes confined to the working directory and temp, **reads open to the whole machine** ("including credential files such as `~/.ssh`" unless denied), network through a local proxy whose allowlist starts empty, a separate network namespace on Linux. Escape hatch `dangerouslyDisableSandbox`, closed by `sandbox.allowUnsandboxedCommands: false` + `failIfUnavailable: true`. "`docker` is incompatible with the sandbox"; the documented workaround excludes `docker compose *`, which then "runs with your full access". Stated limits: no TLS inspection (domain fronting), `allowUnixSockets` on `docker.sock` "effectively grants access to the host system", `enableWeakerNestedSandbox` and `allowNestedUserNamespaces` each break the boundary. (opened: [sandboxing](https://code.claude.com/docs/en/sandboxing))
- **Whole-process options.** `@anthropic-ai/sandbox-runtime` (`srt claude`) wraps the entire process, "including file tools, MCP servers, and hooks", in the same bwrap/Seatbelt wall; beta research preview; default-deny network and writes; on Linux the deny list builds once at launch. Then dev containers (reference image with a default-deny iptables firewall), custom containers, VMs/microVMs, Docker Sandboxes (a microVM with its own Docker daemon), and Anthropic-hosted cloud sessions where "a separate proxy holds your GitHub token outside the sandbox while issuing scoped credentials". The docs' own warning: "Any approach that allows network egress can still leak data the agent can read, and any approach that mounts your project directory writable can still modify that code." (opened: [sandbox environments](https://code.claude.com/docs/en/sandbox-environments.md))

### 2.2 Codex

- Two axes: `sandbox_mode` (`read-only`, `workspace-write`, `danger-full-access`) and `approval_policy` (`on-request`, `never`; `untrusted` retired), plus an `approvals_reviewer` that can route prompts to a reviewer agent ("doesn't change the sandbox boundary"). Linux and WSL2 require bubblewrap; macOS uses Seatbelt; Ubuntu 24.04 may need an AppArmor profile so `bwrap` can create user namespaces. Admin precedence: MDM requirements, then "Agent Security", then a device system requirements file. (opened: [Codex sandboxing](https://learn.chatgpt.com/docs/sandboxing.md), redirected from developers.openai.com)
- Landlock + seccomp under the Linux sandbox, `.git`/`.codex` protected paths, and network-off-by-default in `workspace-write`: (secondhand; the official page I opened names bubblewrap alone). The page says nothing on how MCP tool calls meet the sandbox; treat MCP servers as outside it until read otherwise.

### 2.3 Isolation tiers the industry stacks

| tier | wall | holds against | does not hold against |
|---|---|---|---|
| Landlock / seccomp / bwrap (per process) | kernel LSM + namespaces, same kernel | path writes, network, socket reach, by kernel rule | kernel bugs; anything the policy binds in |
| Container (devcontainer, Docker) | namespaces + cgroups, same kernel | filesystem and process view | kernel bugs; a mounted `docker.sock` (root-equivalent) |
| gVisor | user-space kernel intercepts syscalls | most kernel attack surface | its own bugs; I/O cost (secondhand) |
| Firecracker / Kata / Cloud Hypervisor microVM | own guest kernel under KVM | host kernel from guest code | hypervisor bugs; whatever the mounts and network hand in (secondhand for timings) |
| Docker Sandboxes | microVM + private Docker Engine + workspace sync | host Docker and host files | synced workspace content (opened via Claude docs; launch details secondhand) |
| Hosted cloud sessions | vendor VM + credential proxy | the operator's machine entirely | data sent there; a vendor account stands in the loop |

The common industry shape, 2026: **a default-deny egress proxy + a disposable machine + credentials held outside the sandbox by a proxy that mints scoped ones**. The house already holds the third piece in its own idiom: the pūlama holds the key, the vessel under the lend holds none.

### 2.4 MCP authorization

- The spec's own scope line: authorization "is OPTIONAL"; HTTP transports SHOULD follow it; "Implementations using an STDIO transport SHOULD NOT follow this specification, and instead retrieve credentials from the environment." (opened: [MCP authorization, draft](https://modelcontextprotocol.io/specification/draft/basic/authorization))
- For HTTP: OAuth 2.1 (still an IETF draft), the MCP server as resource server only, RFC 9728 protected-resource metadata (MUST), RFC 8707 resource indicators on every authorization and token request (MUST), RFC 9207 issuer check, Client ID Metadata Documents preferred, Dynamic Client Registration deprecated; "MCP servers MUST NOT accept or transit any other tokens" (no passthrough); step-up scopes via `insufficient_scope`. (opened)
- Critiques (secondhand, mostly vendors with wares to sell): scopes authorize the server, not a tool, a sequence, or a context (Teleport, P0 Security); a WorkOS post reports most deployed servers ride static keys and under a tenth use OAuth; a Semgrep post ("Security Like It's 1977") argues object capabilities with attenuation fit agents better than scopes. Links: [Teleport](https://goteleport.com/blog/complicating-mcp-enterprise/), [WorkOS](https://workos.com/blog/mcp-authorization-failures), [Semgrep](https://semgrep.dev/blog/2026/security-like-its-1977-capabilities-for-the-modern-agentic-web), [arXiv 2605.22333](https://arxiv.org/html/2605.22333v1).

### 2.5 Agent identity

(All secondhand; verify dates on the IETF datatracker and NIST before citing.) NIST's AI Agent Standards Initiative opened in 2026 with a concept paper on agent identity and authorization, asking whether OAuth, SPIFFE and OIDC stretch to agents. The working consensus: SPIFFE answers "which code runs here" (short-lived SVIDs), OAuth answers "what may it do now, for which user"; RFC 8693 token exchange with the `act` claim records one hop of delegation; an OAuth-SPIFFE client-auth draft and a WIMSE "AIMS" draft travel through the IETF. The named open problem: **multi-hop delegation** (agent spawns agent spawns agent) and tamper-evident logs across the hops. Sources: [WorkOS on NIST](https://workos.com/blog/nist-ai-agent-standards-initiative-explained), [standards tracker](https://nhimg.org/agent-identity-standards-tracker), [CSA framework draft](https://labs.cloudsecurityalliance.org/research/agentic-identity-governance-framework-v1/). My search surfaced nothing solid on "agent passports" or verifiable-credential schemes; I leave that slot empty instead of filling it from memory.

### 2.6 Prompt-injection containment

- **Lethal trifecta** (Willison, June 2025): private data + untrusted content + an outbound channel in one session yields exfiltration. **Agents Rule of Two** (Meta, Oct 2025): hold at most two of {untrusted input, sensitive access, state change / outbound communication} per session until detection works. Willison's review of "The Attacker Moves Second" carries the companion lesson: filter-style defenses fall to adaptive attackers. ([Willison, 2 Nov 2025](https://simonwillison.net/2025/Nov/2/new-prompt-injection-papers/); details secondhand)
- **CaMeL** (DeepMind, [arXiv 2503.18813](https://arxiv.org/abs/2503.18813); [Willison's read](https://simonwillison.net/2025/Apr/11/camel/)): a privileged planner writes a program from the trusted request; a quarantined model with no tools parses untrusted data; an interpreter tags every value with provenance and checks capability policy at each tool call, so untrusted data never steers control flow. Reported cost: 77% of AgentDojo tasks solved with the guarantee against 84% undefended, and somebody must write the policies. (secondhand summary of an opened-by-others paper)

---

## 3 · Where the industry pattern fights the house, and where it fits

**Fights**

1. **Accounts and a central issuer.** OAuth presumes an authorization server and registered clients; the house holds one operator, no issuer, and a web3-only law that keeps web2 ontology behind a causal-island boundary. The road plan already refused F-C2(c) (HTTP + token on 4321) on this ground, and the MCP spec itself agrees for the house's transport: stdio seats "SHOULD NOT" take the OAuth flow.
2. **Time-boxed tokens.** Expiry by clock presumes a shared now. The house's clockless lease model wants a grant that ends by count, by lease turn, or by the holder unlinking it.
3. **Identity as the unit.** The industry asks "who is this agent?" and builds passports. On a one-operator box every process wears the operator's uid; identity collapses, and only **what a process can reach** separates seats. That reads as a capability problem, which the house already speaks.
4. **Permission prompts as the safety layer.** Prompts move judgment to a tired human and the vendors themselves now replace them with classifiers and sandboxes. The house's version of the same fatigue: `pulama admit` on a terminal, which holds only while the terminal proves a human hand.
5. **Disposable machines.** Cloud sessions and microVM fleets presume the work lives in a remote repo. The house's work lives in the hearth; a disposable guest can hold a clone, never the house.
6. **Fleet policy delivery.** MDM, server-managed settings and Team logins presume an org. The one mechanism that transfers cleanly: a policy file the session's uid cannot write.

**Fits**

1. **Credentials outside the sandbox, scoped ones inside** (the cloud-session GitHub proxy) = the pūlama and the lend. The house stands ahead of most local setups here.
2. **Audience binding and no passthrough** (RFC 8707) = a grant names one door and dies anywhere else. C4's "the socket that accepted the line marks the seat" enacts it with file modes instead of tokens.
3. **Rule of Two** maps straight onto EYES and HANDS: a seat that reads untrusted bytes (logs, store bytes, the web) and holds diagnostic access should hold no custody verb and, ideally, no write on code the operator's Docker later runs.
4. **Default-deny egress** fits local-first by nature; the only required route out runs to the model API.
5. **Kernel walls over text rules** (Landlock, bwrap, socket modes) need no account, no clock, no issuer: the most local-first part of the whole industry kit.
6. **SPIFFE's core idea**, identity attested by the platform at the socket instead of claimed by the caller, = the plan's move from a forwarded `seat: "ai"` mark to a kernel-decided one.

---

## 4 · WSL2, specifically

- `wsl.conf` rides **per distro**: `[interop] enabled`, `appendWindowsPath`, `[automount] enabled/options`, `[user] default`. `.wslconfig` rides global: `networkingMode` (`nat`, `mirrored`, `none`, `consomme`), `firewall`, `isolateDistroCgroup` (default true), `nestedVirtualization` (default true), `safeMode`. (opened: [WSL config](https://learn.microsoft.com/en-us/windows/wsl/wsl-config))
- DrvFs `umask/fmask/dmask` "only apply when the Windows drive is mounted with metadata" per that page; the plan's `options="umask=077"` line wants a check against this sentence before the sitting (add `metadata`, or set `automount enabled=false` and mount by hand when wanted).
- All WSL2 distros share one utility VM and one kernel, and reportedly one network namespace, with separate mount/pid namespaces. (secondhand; Docker's ECI docs and community sources) So a second distro walls files and interop config, never the kernel and (inferred) never `localhost:4321`. Root inside any distro can see the VM's block devices (measured here: `sda..sdd` visible to an unprivileged `lsblk`); mounting a sibling distro's disk from root: (inferred, untested).
- Enterprise knobs exist for the Windows side (Intune/ADMX: `AllowDebugShell`, kernel and `.wslconfig` locks, distro allowlists); one operator can set the same registry policies by hand. ([Intune settings for WSL](https://learn.microsoft.com/en-us/windows/wsl/intune), secondhand summary)
- **WSL containers (`wslc.exe`)**: new in the WSL docs (page dated 2026-10-16): a container CLI and API with its own "session VM", its own VHDX, its own settings file; "`.wslconfig` settings don't apply". A separate session VM implies a kernel apart from the distro VM (inferred from the settings page; the overview page went unread). A candidate own-kernel guest with no Hyper-V Manager work. ([WSL container settings](https://learn.microsoft.com/en-us/windows/wsl/wsl-container-settings), opened)
- Windows Sandbox and a hand-built Hyper-V VM both give a true own-kernel wall; Windows Sandbox discards state on close, which suits a throwaway session and nothing else. (from general knowledge, unsourced today)
- KVM stands as a module in the WSL kernel (measured) with nested virtualization default-on, so a Firecracker or Cloud Hypervisor microVM **inside** the distro reads as possible (inferred; `/dev/kvm` access untested).

---

## 5 · New ideas for the house

Each idea names its cost and what it would not cover. None replaces the plan's honest limit: the session authors the code the image runs.

### Idea 1 · The eyes door: a diagnostic lens with a fixed verb catalog

Keep the AI's sight by building the read-only half as its own door, instead of leaving Docker in reach or cutting sight with it. A small operator-owned (or `lares-ops`-owned) daemon holds Docker and serves a closed catalog over a UDS the seat group may open: `logs <service> --tail N`, `inspect <service>` with env and mounts redacted, `ps`, `store-bytes <hash|allowlisted path>` read-only, image digest and labels. No exec, no archive, no arbitrary path, argv never passed through. The catalog grows by a reviewed commit, the same way a verb grows anywhere in the house.

Why not the off-the-shelf socket proxy: the Tecnativa-style proxies filter by URL path and method, and reports say `CONTAINERS=1` with `POST=0` still serves `GET /containers/{id}/archive`, export, top and logs (secondhand; an open issue dated 2026-08-15, unverified). A GET on `archive` against the pūlama's container would read its files. A purpose-built lens names services, not endpoints.

- **Cost:** one small daemon + its tests; one more socket in `LARES_HOUSE/run/`; redaction rules to keep true; each new diagnostic need costs a catalog entry (friction on the night of a novel fault).
- **Does not cover:** secrets that already leak into logs; the pūlama's memory (correctly out of sight); diagnosis that needs exec inside a container (the operator's hands, or a one-shot the operator runs and pastes); and the read channel itself as an injection path: log lines and store bytes arrive as untrusted text in the session's context (see idea 5).

### Idea 2 · Wall the session, not the distro: a launcher that wraps the whole harness in a mount/seccomp sandbox

Run each AI session as `srt claude` (or a house-owned `bwrap` + Landlock launcher, since Codex needs the same) with a policy that: binds no `/run/docker.sock`; hides `/run/WSL` and blocks Unix-socket connects except the seat socket and the eyes door (kills interop **for the session alone**, F2); binds no `/mnt/c`; denies read on `~/.lares/pulama`, `~/.ssh`, the operator's `gh` token; allows write on the checkout and the session's own `~/.claude`; egress allowlist = the model API plus the few hosts the work needs. The operator keeps interop, `code .`, `clip.exe` and the playwright bridge in their own shell. Managed settings (idea 3) carry `sandbox.enabled`, `failIfUnavailable`, `allowUnsandboxedCommands: false` so the inner Bash sandbox stays lit as a second ring.

This can stand **before** the seat-user sitting (W1) as a same-day wall, or **with** it as depth: the seat uid owns the files, the sandbox owns the sockets and mounts.

- **Cost:** `srt` reads as a beta research preview with a moving config schema; on Linux its deny list builds once at launch; Ubuntu's AppArmor userns restriction may need a profile; `docker`-touching dev flows (the e2e mesh) stop inside the session unless routed to CI or the operator; each harness (Claude Code, Codex, VS Code-hosted agents) needs its own launcher discipline, and a session started outside the launcher stands unwalled (C1's `lares home walls` could read "this session runs walled" from inside and print it).
- **Does not cover:** a kernel exploit (shared kernel); exfiltration of whatever the policy lets it read through the allowed model-API route; code the session writes into the checkout that the operator later runs with Docker (C3's installed shim still carries that joint); same-uid ptrace of processes it can still see, unless the launcher also unshares the pid namespace (bwrap can).

### Idea 3 · Seat the fence on the Windows side

Put the harness policy where no Linux uid and no unelevated Windows process can write it: `C:\Program Files\ClaudeCode\managed-settings.json` (or HKLM) with `wslInheritsWindowsSettings`, carrying the deny rules, `allowManagedPermissionRulesOnly`, `allowManagedHooksOnly`, `allowManagedMcpServersOnly`, `disableBypassPermissionsMode`, and the sandbox locks. Per F1 the vendor already treats `/etc/claude-code` on WSL as user-writable; the Windows seat holds whether interop stands on or off, because interop grants the operator's unelevated account and that path asks UAC elevation. A managed `PreToolUse` hook can also carry house law the rules cannot express (refuse any command line that names the shim, `wsl.exe`, `/run/WSL`, `docker.sock`).

- **Cost:** one elevated edit on Windows per policy change; the template (C5) gains a Windows twin and C1 a row that reads it; exact inheritance semantics want one test before reliance (I read the ranking page, not the `wslInheritsWindowsSettings` entry itself).
- **Does not cover:** Codex (its own managed/requirements mechanism, unread in detail today); anything a determined session does, since text rules "aren't a security boundary" (F3) and a hook sees only the command text; an operator account that clicks through UAC out of habit.

### Idea 4 · The guest house: the AI works in its own clone behind a git peer, in a second distro or an own-kernel guest

Give AI sessions a separate WSL distro (cheap) or a `wslc`/Hyper-V/microVM guest (own kernel), with `[interop] enabled=false` and `[automount] enabled=false` set **in that distro alone**, its own Claude Code and Codex installs, and its own **clone** of the repository. Work crosses to the operator's checkout only as commits through a git peer (the plan's D8) that the operator fetches and reviews; the seat socket and the eyes door cross as the only two live doors. This applies the house's own causal-island law to the AI seat: the session holds its own log and syncs by an explicit move, and the operator's Docker never runs a file the session wrote in place. It dissolves the group-writable checkout of F-C1(A) (`lares-cabal`, setgid, `core.sharedRepository`), and with it the "session writes the shim the operator runs" joint, at the root instead of by an install copy.

- **Cost:** the heaviest idea here: a second toolchain and `node_modules`, VHD disk (the WSL VHD law bites), memory, a fetch-and-review beat on every landing, and a way to carry the two sockets across (a shared `/mnt/wsl` tmpfs between distros, or a relay; both untested). The rank-4j "checkout as the cabal's working surface" binding changes shape.
- **Does not cover:** with a second **distro**: the shared kernel, the reportedly shared network namespace (so `localhost:4321` and any loopback listener stay reachable unless firewalled), and root-in-guest reaching sibling disks, so the guest user needs no `sudo` there either. With an own-kernel guest those close, and what remains: whatever the two doors expose, and the commits themselves (review still carries the authored-code joint).

### Idea 5 · Seats by capability, not by identity: per-session attenuated seat sockets, split into an eyes-seat and a hands-seat

Answer "agent identity" in the house's idiom. The operator (or the vessel on the operator's word) mints one socket per session, each a capability: its path designates and authorizes at once, its caveats attenuate (verb list, bag scope, read-only or not, a lease counted in turns or closed by unlink, never by wall clock), and revocation = `rm`. Two standing shapes, after the Rule of Two:

- **eyes-seat**: the eyes door (idea 1) + read verbs on the wiki; may read untrusted bytes; holds no write verb beyond its own notes bag and no write on the operator's checkout.
- **hands-seat**: write on its clone or the checkout and `kahua_propose`-class verbs; no eyes door, so raw logs and store bytes never enter its context; it receives a diagnosis as a short report the operator (or a narrow schema) passes over.

Sub-agents take a further-attenuated socket from their parent's, which gives the house a real answer to the industry's unsolved multi-hop delegation: each hop narrows, and the vessel logs which socket took each line. Every line's seat mark comes from the accepting socket (C4's proof), now per session instead of one mark for all AI.

- **Cost:** vessel-door work beyond C4 (a mint verb, a caveat check per line, a ledger of live seats); operator ceremony per session unless a launcher (idea 2) mints on start; the eyes/hands split slows the loop that found last night's root cause, where one session both read the logs and wrote the fix.
- **Does not cover:** a confused deputy inside the granted verbs; a hands-seat steered by a poisoned report (the report still reads as text; a fixed schema narrows it, nothing closes it); socket theft between sessions sharing a uid and a mount view, unless idea 2's namespace or W1's uid separates them.

### Idea 6 · Custody hears only what a session cannot say: reports signed where the session's hands never reach

Today's finding: a same-uid session could forge the `{digest, seed}` report the pūlama trusts. Uid separation (W1, W2) closes the easy road; this idea closes the class. The pūlama accepts an admit-class report only when it carries a signature from a key that lives outside every session's reach, in rising strength: (a) a key file owned by the installed shim's user, read by nothing in the seat group (free once W1 stands); (b) a hardware-backed key that asks a touch per signature, e.g. a FIDO2 `sk-` SSH key signing with `ssh-keygen -Y sign`, passed to WSL by usbipd, or a TPM-held key on the Windows side; (c) the plan's own attractor, a phone confirm keyed off the box. Better still, shrink what needs reporting: the pūlama (or a tiny root-owned helper) reads the image digest from the daemon itself, so the report carries a fact the kernel-side source attests instead of one a caller claims. This mirrors SPIFFE's lesson, attest at the platform, without importing SPIFFE.

- **Cost:** (a) nearly free after W1; (b) a hardware key, usbipd-win, and a touch on every rebuild (RD1 already asks one typed route per rebuild, so the beat exists); a helper holding Docker read access adds a small trusted piece to audit.
- **Does not cover:** an operator who touches the key for an image whose code a session wrote badly or hostilely (what you sign still equals what review let through); a touch prompt that fails to show the digest being admitted; denial of service (a session can still break things it may write).

---

## 6 · How the ideas meet the plan

| plan piece | reading after this research |
|---|---|
| W0 interop off | Still the simplest full close. Idea 2 offers a per-session close that spares the operator's conveniences; idea 3 makes W3 hold even while W0 waits. Check the `umask` line against the `metadata` sentence. |
| W1 seat user off Docker | Holds. F2 shows it never closes interop by itself. Idea 1 answers the blindness the walls would cost; idea 4 offers a stronger form of the same wall. |
| W3 managed denies | F1 + F3: move the seat to Windows (idea 3), add the managed sandbox and `allowManaged*Only` locks, and stop counting text denies as a wall. |
| C4 seat door | Fits the industry's best local-compatible patterns (audience-bound, kernel-attested). Idea 5 extends it from one AI mark to per-session attenuated seats. |
| "fake report" finding | Idea 6. |
| eyes vs hands tension | Ideas 1 + 5 (and the Rule of Two as the stated design budget). |

A cheap first step that commits to nothing: add three rows to C1's `lares home walls` instrument: `/run/WSL/*_interop` socket modes, whether the current process can connect to `docker.sock`, and whether it runs inside a mount/pid namespace apart from the operator's. The operator then sees each idea's wall as standing or absent before choosing among them.

## 7 · What I did not open (take these to contact before relying on them)

- Codex's Landlock/seccomp internals, its managed-requirements file format, and its handling of MCP servers under the sandbox.
- The `wslInheritsWindowsSettings` reference entry and the `wslc` overview page (isolation model of the session VM).
- Whether WSL2 distros share a network namespace on this machine, whether `/mnt/wsl` carries a Unix socket between distros, and whether an unprivileged process can still drive `/init` interop once `[interop] enabled=false` (test: after W0, connect to a `/run/WSL/*_interop` socket by hand).
- The Tecnativa issue, every NIST/IETF date, and all microVM timing numbers: search summaries only.
- CaMeL, the Rule of Two and "The Attacker Moves Second": read through Willison's summaries, not the papers.
