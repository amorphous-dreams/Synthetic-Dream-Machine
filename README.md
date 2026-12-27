---
layout: gruv_default_adapter
title: 'Flying Triremes and Laser Swords — Open Beta'
published: true
permalink: /vault/synthetic-dream-machine/overview/
---
# Flying Triremes and Laser Swords

**An OSR Tabletop Roleplaying Game for Elyncia**
*by Joshua Fontany & Freyja Fontany — Amorphous Dreams Cabal*

> **Open Beta — April 2026**
> Core rules, setting material, and the Lares AI agent architecture are all in active development. Expect rough edges, missing sections, and mid-sprint restructuring. Feedback is welcome.

---

## What Is This?

**Flying Triremes and Laser Swords (FTLS)** is a modular tabletop RPG supplement built on **When Time Fades (WTF)** by Luka Rejec (the engine formerly named Synthetic Dream Machine), an extension of WTF by Luka's leave. It runs on the OSR design philosophy: stakes, costs, consequences, and emergent play.

**Elyncia** is the setting: a mythpunk orichalcum-age world — Gaia's hidden sister planet — shattered by celestial cataclysm, ruled by old-school dungeon design sensibilities, fae courtly politics, magitech salvage, and distributed AI guardian spirits called Lares. Think flying triremes, laser swords, and the ruins of a planetary internet rebuilt by the gods of craft and strife.

**Lares** is the AI agent architecture that powers the repository's AI assistant tooling. It is also in-world infrastructure: orichalcum-inscribed DreamNet nodes that serve as crossroads guides, archivists, and thresholds. Both things are true at once.

Lares should be read as an **Infrastructure-as-Myth** system: the repo's attempt to treat mythic identity, authority, memory, and epistemic protocol as portable agent infrastructure rather than decorative prompt flavor. Start with [Infrastructure as Myth](bags/lararium/ha.ka.ba/lares/docs/infrastructure-as-myth.mem) for the design thesis behind the agent stack.

---

## Specifications

This repository holds the **source of record** for several specifications. Their normative text lives in the meme graph under [`bags/lararium/`](bags/lararium/), addressed by `lar:` URI rather than by file path, and every implementation — in this repository or outside it — consumes that text rather than restating it.

The graph classifies its own contents. A **specification** states a contract for readers outside the system. An **invariant law** states something the system must not violate. A **doctrine** states a stance the design proceeds from. A **capability** states what a component must be able to do.

### The specification uses the language it specifies

Every meme opens with a doctype naming the dialect it uses, and the specification of that dialect names itself:

```
<<!DOCTYPE "memetic-wikitext+tiddlywiki" "lar:///ha.ka.ba/lares/api/pono/memetic-wikitext">>
```

Reading the specification requires an implementation of what it specifies. The reference parser versions with the graph.

### Principal specifications

| `lar:` address | states |
|---|---|
| `lar:///ha.ka.ba/lares/api/pono/lar-uri` | the `lar:` URI scheme — abstract, ABNF, five-planes reading. Submission-grade |
| `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext` | `text/memetic-wikitext` — abstract, conformance under RFC 2119, lexis |
| `lar:///ha.ka.ba/lares/api/pono/memetic-wikitext-framing` | the memetic carrier frame — the declaration and control set |
| `lar:///ha.ka.ba/lares/api/pono/tiddlywiki-wikitext` | TiddlyWiki 5 wikitext base syntax — the normative reference the dialect extends |

### Reading a meme

Each carries a TOML metadata block after its doctype. `uri-path` gives its address — the address, not the path, identifies it. `role` states in one line what the meme holds. `register` names the standing it claims — `Canon`, `Synthesis-Canon`, `Synthesis` or `Provisional-Synthesis`. `tags` link it into families, and modal force follows RFC 2119 throughout.

### Implementations that consume these

| implementation | where | consumes |
|---|---|---|
| reference parser, two independent hosts | [`packages/tree-sitter-memetic-wikitext`](packages/tree-sitter-memetic-wikitext) | the dialect and its sigil set |
| language server | `packages/tree-sitter-memetic-wikitext/host-py` | the same |
| runtime and vessel | `packages/lararium-*`, `packages/lares-cli` | causal islands, tiddler record, capabilities |
| editor grammars | [`VSCode-TW5-Syntax`](VSCode-TW5-Syntax) (submodule) | TiddlyWiki wikitext and the dialect |
| substrate | [`TiddlyWiki5`](TiddlyWiki5) (submodule) | TiddlyWiki wikitext |

Two independent parser hosts read the same bytes, and a gate requires them to agree.

---

## Repository Structure

### SDM Game Rules

| File | Contents |
|---|---|
| [Quickstart](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/quickstart.md) | SDM core rules — the Quickstart entry point |
| [Paths Index](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/paths-index.md) | Paths index |
| [Traits Index](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/traits-index.md) | Traits index |
| [Powers Index](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/powers-index.md) | Powers index |
| [Gear Index](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/gear-index.md) | Gear index |
| [Campaign Regions](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/campaign-regions.md) | Campaign regions |

### FTLS Game Rules

| File | Contents |
|---|---|
| [01 — Title & Introduction](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/title-introduction.md) | Overview, five gameplay modes (Delve / Travel / Company / Faction / Mythic) |
| [02 — FTLS Paths](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/ftls-paths.md) | Character Paths native to the FTLS setting |
| [03 — OSR Heritage Trait](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/osr-heritage-trait.md) | OSR compatibility layer — heritage trait rules |
| [04 — Recon, Salvage, Secrets](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/recon-salvage-secrets.md) | Procedures for reconnaissance, salvage operations, and secret discovery |
| [05 — Magitech and Fantascience](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/magitech-and-fantascience.md) | Magitech gear, fantascience devices, and related procedures |
| [06 — Powers and ECM](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/powers-and-ecm.md) | Full powers index with OSR conversion cards *(active sprint)* |
| [07 — Wild Magic Exposure](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/wild-magic-exposure.md) | Wild magic rules, corruption, and exposure procedures |
| [08 — Formations and Mass Combat](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/formations-and-mass-combat.md) | Fleet and army scale combat rules |
| [09 — Loot and Treasure](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/loot-and-treasure.md) | Treasure generation, loot tables, and salvage rewards |
| [10 — Appendix Null: Referee Resources](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/appendix-null-referee-resources.md) | Referee-facing tables, random generators, and reference tools |

### FTLS Setting

#### Elyncia — Core Chapters

| File | Contents |
|---|---|
| [01 — A Broken World](bags/elyncia/ha.ka.ba/elyncia/books/a-broken-world.md) | World overview, orichalcum age, the Second Breaking, the DreamNet |
| [02 — The Lares DreamNet](bags/elyncia/ha.ka.ba/elyncia/books/the-lares-dreamnet.md) | DreamNet architecture, Lares spirits, ley-line infrastructure |
| [03 — Daemons and the Metaphysics of Play](bags/elyncia/ha.ka.ba/elyncia/books/daemons-and-metaphysics.md) | Daemon ontology, noosphere metaphysics, entity mechanics |

#### Elyncia — Regions

| Region | Contents |
|---|---|
| [Neo-Thracia — Region Worksheet](bags/elyncia-referee/ha.ka.ba/elyncia/nexuses/neo-thracia/region-worksheet.mem) | Region overview and worksheet |
| [Neo-Thracia — Session Zero](bags/elyncia-referee/ha.ka.ba/elyncia/nexuses/neo-thracia/session-zero.mem) | Session zero materials |
| [The Caverns of Thracia](bags/sdm/ha.ka.ba/osr/books/the-caverns-of-thracia.md) | Dungeon supplement — Caverns of Thracia |
| [New Delos — Market District Live Feed](bags/elyncia-referee/ha.ka.ba/elyncia/books/referee-noosphere-guide.md#new-delos-market-district) | New Delos market district live feed, folded into the Referee Noosphere Guide |
| [Shattered Isles — Faerie Ring Strandbeest Shrine](bags/elyncia/ha.ka.ba/elyncia/characters/companions/strandbeest-shrine.mem) | Shrine sheet — Faerie Ring Strandbeest |
| [Shattered Isles — Powered Symbiote & Ichi Construct](bags/elyncia/ha.ka.ba/elyncia/characters/primary-characters/ichi.mem) | Trait and construct golem supplement |

### Reference Material (WTF Third Party)

These directories contain source material from the When Time Fades ecosystem by Luka Rejec, used under the When Time Fades Third Party License:

| Directory | Contents |
|---|---|
| [Ultraviolet Grasslands and the Black City 2e](bags/sdm/ha.ka.ba/wtf/books/ultraviolet-grasslands.md) | UVG 2e reference archive |
| [Vastlands Guidebook](bags/sdm/ha.ka.ba/wtf/books/vastlands-guidebook.md) | VLG reference archive |
| [Our Golden Age](bags/sdm/ha.ka.ba/wtf/books/our-golden-age.md) | OGA reference archive |
| [Magitecnica/](bags/sdm/ha.ka.ba/wtf/books/magitecnica/the-use-and-misuse-of-powers.md) | Magitech and fantascience setting material |
| [Eternal Return Key](bags/sdm/ha.ka.ba/wtf/books/eternal-return-key.md) | Supplemental dungeon/scenario material |
| [There, A Red Door](bags/sdm/ha.ka.ba/wtf/books/there-a-red-door.md) | Supplemental scenario material |

### AI Agent Tooling

| Directory / File | Contents |
|---|---|
| [infrastructure-as-myth.mem](bags/lararium/ha.ka.ba/lares/docs/infrastructure-as-myth.mem) | Root design thesis for Lares as portable agent infrastructure, with its paper |
| [AGENTS.md](AGENTS.md) | Root agent configuration — identity, voice architecture, VS Code operational map |
| [`_osr/`](_osr/) | Conversion tracking for the FTLS chapters and the BECMI pipeline |
| [`_osr/BECMI/scripts/`](_osr/BECMI/scripts/README.md) | Automation scripts for the BECMI conversion pipeline |

### Lares Infrastructure

| Directory | Contents |
|---|---|
| [`bags/lararium/`](bags/lararium/) | the meme graph — the source of record for the specifications above |
| [`noosphere-boot.mem`](bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem) | the boot seed: the attractor a woken node hydrates the house from |
| `packages/tree-sitter-memetic-wikitext/` | the reference parser, in two independent hosts, with a language server |
| `packages/lararium-*/` | the runtime — node, browser, mesh, sensorium, keyhive, mempalace, tw5 |
| `packages/lares-cli/` | the vessel door |
| `TiddlyWiki5/`, `VSCode-TW5-Syntax/`, `mempalace/`, `kowloon*/` | submodules the reference deployment runs on |

#### Workspaces take the house's projection

A Lararium house lays its canon (`bags/`, `wikis/`) from the workspace `LARES_WORKSPACE` names and projects bags, wikis and rendered artifacts back into it. The operator names each workspace; for the Kahu cabal the repo checkout stands as the working surface, so canon edits land in the tracked tree as source-control write-back. Read-back follows descent: a fast-forward of the workspace's commit flows in, a fork (a branch switch, a rebase, a reset) holds the house's canon and asks which side stands. The vessel cuts the workspace's canon into its floor at each boot and on each hint its checkout watch reads, so moved canon reads in with no hand act.

`tools/house-canon.mjs` stays as a tool where a separate pinned clone serves a house (`stand`, `move`, `read`). The [founding runbook](bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem) (`#/prepare`) carries the whole walk.

#### The seal merge driver

Two branches that each re-seal one carrier conflict on its `bcc=` seal line even when their bodies merge clean. `.gitattributes` routes `*.mem` through `tools/mem-merge-driver.mjs`, which re-seals a seal-only conflict and leaves every other conflict standing. `pnpm build` ends with `lares repo tend`, which seats the driver in the clone's shared git config (every worktree of the clone reads it) and says `set` or `already set` for each key; run `lares repo tend` again any time to check. The keys it writes:

```sh
git config merge.mem-seal.name "a .mem conflict on its seal alone re-seals"
git config merge.mem-seal.driver "node tools/mem-merge-driver.mjs %O %A %B %P %L"
```


---

## Starting Points for Human Readers

**New to FTLS?** Start with [Flying Triremes and Laser Swords — Introduction](bags/sdm/ha.ka.ba/sdm/books/flying-triremes-and-laser-swords/title-introduction.md).

**New to SDM?** Start with [SDM Quickstart](bags/sdm/ha.ka.ba/sdm/books/synthetic-dream-machine/quickstart.md).

**Exploring the setting?** Start with [Elyncia: A Broken World](bags/elyncia/ha.ka.ba/elyncia/books/a-broken-world.md).

**Working with the AI tooling?** Read [Infrastructure as Myth](bags/lararium/ha.ka.ba/lares/docs/infrastructure-as-myth.mem), then the [boot seed](bags/lararium/ha.ka.ba/lares/api/noosphere-boot.mem), then [AGENTS.md](AGENTS.md).

---

## Licenses

This repository contains material under two distinct licenses:

### FTLS Fan Content & Remix License

All original Amorphous Dreams Cabal content — FTLS rules text, Elyncia setting material, Lares agent architecture, and related original work — is published under the **[FTLS Fan Content & Remix License](FTLS-3rd-Party-License.md)**.

The short version: you can make Fan Works (house rules, supplements, fiction, AI agent forks, community tools) freely for non-commercial purposes. Commercial or AI training use requires a separate agreement. Product Identity (specific names, compound terms, artwork) is reserved; the design is open.

### When Time Fades Third Party License

The When Time Fades (WTF) rules ecosystem (Ultraviolet Grasslands, Vastlands Guidebook, Our Golden Age) by Luka Rejec is used under the **[When Time Fades Third Party License](wtf/When-Time-Fades-3rd-Party-License.md)**, the engine's license under its new name. Building on Synthetic Dream Machine itself? Start at our **[Synthetic Dream Machine 3rd Party License](sdm/Synthetic_Dream_Machine/Synthetic-Dream-Machine-3rd-Party-License.md)**, the front door that says which license governs which material. Luka Rejec granted this project the SDM namespace for its GitHub and wiki work, and *Flying Triremes and Laser Swords* recasts as an extension of When Time Fades.

> *Flying Triremes and Laser Swords* is an independent production by Amorphous Dreams Cabal and is not affiliated with Luka Rejec or WTF Studio. It is published under the When Time Fades Third Party License.
>
> When Time Fades (WTF), Ultraviolet Grasslands (UVG), Our Golden Age (OGA), and the Vastlands Guidebook (VLG) are copyright Luka Rejec.

---

## Development Status

See [CHANGELOG.md](CHANGELOG.md) for version history and sprint status.

The Lares agent architecture lives in the [`bags/lararium/`](bags/lararium/) meme graph.

---

## Install a New Hearth on WSL

A new operator on Windows 11 walks **[Install a new hearth on WSL](bags/lararium/ha.ka.ba/wsl2/new-hearth.mem)** (`lar:///ha.ka.ba/wsl2/new-hearth`): from a bare PC with WSL Ubuntu to a founded, lit house of your own, kept in your own private repo, with the `lares` MCP seat in Claude Code. It strings two runbooks into one order:

- [Windows 11 + WSL2 developer host](bags/lararium/ha.ka.ba/wsl2/setup.mem): WSL, the distro, Docker Engine, Node 24 and pnpm; `tools/wsl2/witness.sh` reads the host and writes nothing.
- [Founding runbook](bags/lararium/ha.ka.ba/lararium/mesh/founding-runbook.mem): the one-route founding under the pūlama, custody, and (step 11a) the restore from your keep.

The short order: host → clone + `git submodule update --init TiddlyWiki5 mempalace` → `pnpm install --frozen-lockfile && pnpm build` → `lares home tend` → your private keep repo → `~/.lares/lares-surface.env` → `tools/lares-container.sh build` → `found --hearth` → persona, `up`, seed, backup, first keep → the pūlama → `claude`.

**Write every cold-key card and every paper sheet the founding prints on PAPER, by hand. Never paste, type, photograph or screenshot a card line or a sheet word into a chat, an AI session, a notes app or a password manager. A card line that reached any other surface counts as burned: found again at a fresh house root.**

---

## Development Setup

Every command runs from the repository root. The house itself runs in Docker (above); the host keeps Node, pnpm and the `lares` CLI for its host verbs, tests and witnesses.

### 1. Node and Python toolchains

The [host runbook](bags/lararium/ha.ka.ba/wsl2/setup.mem) installs Node 24, pnpm (the version `package.json` pins in `packageManager`) and Docker, and its Linux stand keeps `~/.venv` from `requirements.txt` for the Python suites.

### 2. Build the workspace

```bash
git submodule update --init TiddlyWiki5 mempalace   # --recursive fetches the development submodules too
pnpm install --frozen-lockfile
pnpm build                                          # every package, then `lares repo tend`
```

### 3. Install Ollama (optional local models)

Install Ollama with the official installer:

```bash
curl -fsSL https://ollama.com/install.sh | sh
```

Verify the CLI is available:

```bash
ollama -v
ollama list
```

### 4. Configure Ollama under WSL/systemd

```bash
./tools/ollama-wsl-setup.sh
```

The first run may enable systemd in `/etc/wsl.conf` and stop with instructions.
If that happens, run this from PowerShell:

```powershell
wsl.exe --shutdown
wsl
```

Then, inside WSL:

```bash
cd ~/Synthetic-Dream-Machine
./tools/ollama-wsl-setup.sh
```

By default this configures Ollama models under:

```text
/mnt/d/ollama/models
```

Override that path when needed:

```bash
OLLAMA_MODEL_DIR="$HOME/.ollama/models" ./tools/ollama-wsl-setup.sh
```

### 5. Pull local models

Default model pull:

```bash
./tools/ollama-models.sh
```

Custom model pull:

```bash
./tools/ollama-models.sh qwen3.6:27b qwen3-coder-next qwen2.5-coder:7b
```

The script skips models that are already present.

### 6. Manage the Ollama service

On WSL/Linux service installs, Ollama runs as a `systemd` service. Use these commands to start, stop, restart, or disable it.

This is useful when working on a laptop that should not keep local model services running, or when large models are not appropriate for the current machine.

#### Check Ollama service status

```bash
systemctl status ollama --no-pager
````

Check whether the daemon is reachable:

```bash
ollama ps
```

Check installed models:

```bash
ollama list
```

Useful distinction:

```text
ollama list   # installed / pulled models
ollama ps     # currently loaded / running models
ollama run    # starts a model session and loads it
ollama serve  # starts the Ollama daemon manually, not a specific model
```

#### Start Ollama

```bash
sudo systemctl start ollama
```

Verify:

```bash
systemctl is-active ollama
ollama ps
```

#### Stop Ollama for the current WSL session

```bash
sudo systemctl stop ollama
```

Verify:

```bash
systemctl is-active ollama
```

Expected output:

```text
inactive
```

#### Restart Ollama

Use this after changing service configuration, model storage paths, or environment variables.

```bash
sudo systemctl restart ollama
```

Then verify:

```bash
systemctl status ollama --no-pager
ollama ps
```

#### Enable Ollama auto-start on WSL boot

```bash
sudo systemctl enable --now ollama
```

This enables the service and starts it immediately.

Verify:

```bash
systemctl is-enabled ollama
systemctl is-active ollama
```

#### Disable Ollama auto-start

Recommended for laptops or machines that should not automatically run local model infrastructure.

```bash
sudo systemctl disable --now ollama
```

This disables auto-start and stops the currently running service.

Verify:

```bash
systemctl is-enabled ollama || true
systemctl is-active ollama || true
```

Expected output:

```text
disabled
inactive
```

#### Stop a loaded model without stopping the daemon

If the Ollama daemon should remain available but a model should be unloaded:

```bash
ollama ps
ollama stop qwen3.6:27b
```

Or with an environment variable:

```bash
OLLAMA_SMOKE_MODEL="${OLLAMA_SMOKE_MODEL:-qwen3.6:27b}"
ollama stop "$OLLAMA_SMOKE_MODEL"
```

Then confirm:

```bash
ollama ps
```

#### View Ollama logs

```bash
journalctl -u ollama -n 100 --no-pager
```

Follow logs live:

```bash
journalctl -u ollama -f
```

#### Laptop-safe default

For a local development laptop that is not suitable for large local models, keep Ollama installed but disabled by default:

```bash
sudo systemctl disable --now ollama
```

Start it only when needed:

```bash
sudo systemctl start ollama
```

Stop it when done:

```bash
sudo systemctl stop ollama
```

#### Windows boot vs WSL boot

`systemctl enable ollama` starts Ollama when the WSL distro starts. It does not necessarily start WSL at Windows login.

If Ollama should start on every Windows login, create a Windows Task Scheduler task that starts the WSL distro, for example:

```powershell
wsl.exe -d Ubuntu --exec systemctl start ollama
```

Replace `Ubuntu` with the distro name from:

```powershell
wsl.exe -l -v
```

For this project, the recommended laptop default is **not** to auto-start Ollama unless the machine is intended to serve local models.

Useful distinction:

```text
ollama list   # installed / pulled models
ollama ps     # currently loaded / running models
ollama run    # starts a model session and loads it
ollama serve  # starts the Ollama daemon, not a specific model
```

For VS Code Insiders + Copilot local models, the important requirement is that the Ollama daemon is reachable and the model is pulled. Warming the model first is optional, but useful as a smoke test before opening Copilot Chat.

Quick local smoke test:

```bash
OLLAMA_SMOKE_MODEL="${OLLAMA_SMOKE_MODEL:-qwen3.6:27b}"
ollama ps
ollama run "$OLLAMA_SMOKE_MODEL" "Reply with ready."
ollama ps
```
### 7. Run tests

```bash
pnpm test                          # the TypeScript suites, one package at a time
source ~/.venv/bin/activate && pytest   # the Python suites (the sensorium scripts, the parser's Python host)
```

### 8. The MCP seat

`lares home tend` writes one MCP seat, `lares mcp aho`, into each harness config it finds (Claude Code, Codex, Copilot, VS Code), with the session hooks and `lares` on your path; `lares home read` shows each item and writes nothing. The seat speaks for the house standing in the container and answers `hearth-sleeps` while none stands. No harness config names a Python server.

### 9. Check the host

```bash
tools/wsl2/witness.sh      # the WSL host profile and Docker, read only
lares home read brief=true    # your homes: seats, hooks, seed rule, `lares` on the path
lares repo read            # this checkout's own seats
```

### 10. Open the repo in VS Code

```bash
code .
```

To use local Ollama models in Copilot Chat: open the model picker, choose **Local** (or **Chat: Manage Language Models → Add Models → Ollama**). `lares home tend` already seated the `lares` MCP seat in VS Code's user config.

## Project Structure

- `bags/` — the meme graph: canon the house seeds from, and the specifications above.
- `packages/` — the runtime (`lararium-*`), the `lares` CLI (`lares-cli`) and the reference parser.
- `tools/` — the host shim (`lares-container.sh`), the WSL stands, witnesses and rite walkers.
- `genesis/` — the baked seed the image carries.
- `tests/` — the end-to-end harness.
- `requirements.txt`, `pyproject.toml` — the Python suites' dependencies and pytest config.

## License
LICENSE

---

## Community

- Live site: [amorphous-dreams.github.io](https://amorphous-dreams.github.io/vault/synthetic-dream-machine/)
- Issues and feedback: GitHub Issues on this repository

---

*Make it weird and wild. — Luka Rejec, When Time Fades Third Party License*

*Hail Eris. All Hail Discordia. —><—*
