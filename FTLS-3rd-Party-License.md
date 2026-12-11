---
layout: gruv_book_page_adapter
title: 'FTLS Fan Content & Remix License'
published: true
---
# FTLS Fan Content & Remix License

**Version 1.2 — December 2026**
*Flying Triremes and Laser Swords · Elyncia · Lares*
*© Amorphous Dreams Cabal (Joshua Fontany & Freyja Fontany, Founders)*

---

## I. Purpose

Elyncia runs on remix culture. The DreamNet was built on salvage, synthesis, and the contributions of thousands of operators who fed the shrines, extended the protocols, and filed their own amendments to the noosphere. We want Fan Works — house rules, supplements, campaign settings, fiction, filks, tools, and AI agent forks. We want to promote the best of them to official status. We want the Elyncia platform at [elyncia.app](https://elyncia.app) to be a living ecosystem of community-built content, not a walled garden.

This license lets you build on *Flying Triremes and Laser Swords* (FTLS), the Elyncia setting, the Lares agent architecture, and all other original Amorphous Dreams Cabal content in this repository — for free, for non-commercial purposes — without waiting on our review or approval.

In the same spirit as the When Time Fades 3rd Party License by Luka Rejec (formerly the Synthetic Dream Machine 3rd Party License), which governs the WTF rules ecosystem we build on, this license removes barriers and asks only a few things in return.

Make it weird, wonderful, and wild.

---

## II. Definitions

**"Licensor"** — **Amorphous Dreams Cabal**, a development studio, acting through its Founders Joshua Fontany and Freyja Fontany.

**"Licensed Material"** — all original content authored by the Licensor and contained in this repository, including software source code, rules text, setting text, procedures, memetic-wikitext memes, agent instructions and prompts, and supporting materials. It does not include Third-Party Content (see Section X).

**"Open Content"** — all Licensed Material not designated as Product Identity. Open Content may be used, shared, adapted, and built upon under the terms of this license.

**"Product Identity (PI)"** — specific terms, names, marks, and imagery designated in Section IV. Product Identity may not be used in derivative works without explicit written permission from the Licensor.

**"Agent Instructions"** — all LLM system prompts, persona definitions, operating mode descriptions, voice architecture documents, and related prompt engineering content contained in this repository, including `AGENTS.md` (root), all files in the `builds/agents/` directory, and all similar prompt files in other repository directories.

**"Fan Work"** — any derivative work, adaptation, supplement, fiction, tool, agent fork, or other material created under this license.

**"Official Content"** — material explicitly designated as official by the Licensor through a separate written Commercial License Agreement.

**"Elyncia Platform"** — the publishing and community platform operated by the Licensor at [elyncia.app](https://elyncia.app).

**"WTF 3rd Party License"** — the When Time Fades Third Party License by Luka Rejec (formerly the Synthetic Dream Machine Third Party License 2.0), which governs use of the WTF rules ecosystem (Ultraviolet Grasslands, Vastlands Guidebook, Our Golden Age). Available in `wtf/When-Time-Fades-3rd-Party-License.md` in this repository; the prior SDM 2.0 text stays as history in `sdm/Synthetic_Dream_Machine/Synthetic-Dream-Machine-3rd-Party-License.md`.

**"Commercial Entity"** — any corporation, limited liability company, partnership, joint venture, trust, or other for-profit legal entity; any nonprofit that operates a revenue-generating commercial line of business in connection with which the Licensed Material would be used; and any individual acting in their capacity as employee, contractor, or authorized agent of such an entity. A sole proprietor operating a revenue-generating business is a Commercial Entity for purposes of this license.

**"AI Training Use"** — any use of Licensed Material as input data for training, fine-tuning, instruction-tuning, reinforcement learning from human feedback (RLHF), distillation, synthetic data generation, or benchmark evaluation of a machine learning model, whether or not the resulting model is publicly released. AI Training Use by an individual for personal non-commercial study or experimentation that is not connected to a Commercial Entity does not require a commercial license. AI Training Use by or for a Commercial Entity — including internal model development, proprietary tooling, or any model that will be commercially deployed, licensed, sold, or used to generate competitive advantage — requires a Commercial License Agreement **prior to any such use**.

**"Deployed AI System"** — any AI agent, large language model (LLM), automated reasoning system, or assistant incorporating Adapted Material from Agent Instructions or other Licensed Material, that: (a) is made available to third parties via any interface, API, product, or subscription; (b) is integrated into a service generating revenue, cost savings, or competitive advantage for a Commercial Entity; or (c) is operated internally by a Commercial Entity. Personal or community non-commercial deployments are not Deployed AI Systems under this definition.

---

## III. Scope

This license applies to all Licensed Material in this repository. This includes but is not limited to:

- All software source code the Licensor authors in this repository — the workspace packages (`packages/`), tools, scripts, and tests — including the `tree-sitter-memetic-wikitext` grammar artifact, its query files, and its host implementations
- The memetic-wikitext memes (`bags/`), including the noosphere boot seed, the `api/pono` canon, and all house-authored meme content
- The *Flying Triremes and Laser Swords* game text (`ftls/`)
- The Elyncia setting material (`elyncia/`)
- The Synthetic Dream Machine RPG conversion, witness, and design content (`bags/@sdm`, `sdm/`) — dual-covered with the WTF 3rd Party License where it adapts WTF rules mechanics; see Section IX
- Original conversion and design work in pipeline directories
- Agent Instructions: `noosphere-boot.mem`, the root `CLAUDE.md`/`AGENTS.md` adapters, skill files, and all agent prompt files in other repository directories

Where Licensed Material overlaps with content also covered by the WTF 3rd Party License (such as WTF rules mechanics), that content is subject to **both** licenses. See Section IX for how dual-coverage resolves.

This license does **not** apply to Third-Party Content. See Section X.

---

## IV. Product Identity

The following are Product Identity. Use of these terms in Fan Works requires explicit written permission from the Licensor:

### iv.a Publisher & Titles

- **"Amorphous Dreams Cabal"** — publisher and studio name
- **"Flying Triremes and Laser Swords"** and its abbreviation **"FTLS"** — as the title of original Fontany game content (distinct from when "FTLS" appears in descriptive context as shorthand for the genre or ruleset)
- **"Elyncia"** — the setting name

### iv.b DreamNet Compound Terms

The concept of the **DreamNet** as a distributed noospheric network is Open Content and may be used freely in derivative settings. However, **compound terms that bind "DreamNet" to a specific named location or named jurisdiction** are Product Identity. Examples of PI compound terms:

- "Elyncian DreamNet"
- "Gaian DreamNet"
- "VoidWeb DreamNet"

New compound DreamNet terms derived from other Open Content geographic names (e.g., a Fan Work's invented continent + "DreamNet") are Open Content in that Fan Work.

### iv.c Agent System & True Names

- **"Lares, a Noospheric LLM Agent"** — the full agent system designation
- **Named Lares coordinator personas ("True Names")**, including: **"Mischief-Muse"**, **"Ink-Clerk"**, **"Tide-Caller"**, **"Breach-Watch"**, **"Map-Wisp"**
- Any unique proper name assigned to a Lares coordinator persona in any official Amorphous Dreams Cabal publication is automatically Product Identity, whether or not it appears in this list

The role names and functional architecture of the Lares system (Gatekeeper, Lorekeeper, Scryer, Council, Muse, Artificer, Advocate, Diplomat, Pedagogue, Hierophant, Triage, Stranger, Liminal, and any other role-function terms) are **Open Content**. The True Names are PI. The design is yours to fork; the hearth-spirits keep their names.

### iv.d Compound Entity Names

Unique compound deity and entity names coined by the Licensor are Product Identity:

- **Aki Cobbs-Dottir**
- **"Aracne-Jorogumo"**
- **"Eris-Enyo"**
- **The Lagrange Lares Chorus**
- **Hungering_Lamplight**
- **Wandering_Lamplight**

### iv.e Compound Geographic Phrases

When a geographic or location name appears as a **compound modifier phrase** that designates a specific original Licensor location, the phrase as a whole is Product Identity. The standalone geographic name is Open Content.

| Compound PI phrase | Standalone Open term |
|---|---|
| "Caverns of Neo-Thracia" | "Neo-Thracia" |
| "Shores of New Delos" | "New Delos" |
| "Shadow of the Necrospire" | "Necrospire" |

This distinction mirrors the principle that a name is a landmark, but a brand is a specific artistic vision of what stands there.

### iv.f Artwork & Visual Assets

All original artwork, illustrations, maps, graphic design elements, and logos created by or for the Licensor are Product Identity, regardless of where they appear in this repository.

### iv.g Conceptual Design Terms

The following design philosophy terms coined by the Licensor are Product Identity:

- **"Infrastructure-as-Myth"** — the Licensor's coined compound term for the design principle that mythic, ritual, and narrative structures can operate as literal technical infrastructure: network architecture, system protocols, operational framing. This term as applied to the elyncia/DreamNet/Lares design system is Product Identity. The underlying concept — that myth and infrastructure can converge — is not the exclusive property of any party; only this specific compound phrase as a designator of the Licensor's design philosophy and practice is PI.

---

## V. Open Content

The following are Open Content and may be freely used, adapted, and built upon under the terms of this license:

- All rules, mechanics, procedures, resolution systems, and game-design structures
- All setting terminology used generically: "DreamNet" as an architectural concept; "lararium" and "Lares" as institutional concepts; "noosphere"; "ley-lines"; the ward-shrine system mechanics
- The standalone geographic names: Neo-Thracia, New Delos, Astral Sea, Elyncia (as a planet/setting concept when not used as a title claim), Necrospire, Apophis Nexus, Apophis Datum
- The role-function names of the Lares voice architecture (Gatekeeper, Lorekeeper, Scryer, Council, Muse, Artificer, Advocate, Diplomat, Pedagogue, Hierophant, Triage, Stranger, Liminal)
- The Agent Instructions architecture itself: operating models, register/mode frameworks, Worker persona methodology, CLI interaction patterns, escalation protocols, degraded-node vocabulary
- Root `AGENTS.md` (including all content under the Lares system prompt and the CLI Agent Context section)
- All other Agent Instructions files in other repository directories
- The memetic-wikitext carrier format itself: the sharktooth sigil form (`<<~ … >>`), ahu pairing, the fence and iam conventions, the carrier grammar, and the MemeAst canonical form with its query vocabulary — build parsers, editors, and tools for the format freely

When in doubt about whether something is Product Identity or Open Content, the intent is: **use the ideas freely; don't wear the names as a claim to be us**.

---

## VI. License Grant

Subject to the conditions in Section VII, the Licensor grants you a worldwide, royalty-free, **non-exclusive, non-sublicensable, non-commercial** license to:

1. **Use and share** the Open Content — reproduce, distribute, display, and perform it
2. **Adapt and remix** the Open Content — translate, modify, transform, and build upon it
3. **Publish Fan Works** — including but not limited to: fan supplements, campaign settings, house rules, alternate procedures, fiction, poetry, filks, parody, commentary, fan tools, and non-commercial apps or digital products
4. **Fork Agent Instructions** — adapt, extend, deploy, and distribute derivative agent systems and LLM prompts for non-commercial AI projects
5. **Dual-license with WTF** — works that draw on both the ftls/Elyncia content under this license and WTF content under the WTF 3rd Party License may be distributed under both simultaneously, provided all conditions of both licenses are met

This license grant is conditioned on full compliance with all terms herein. Breach of any term of this license automatically and immediately terminates all rights granted, subject to the cure provisions in Section XIII.e. This grant is otherwise irrevocable during Your period of compliance. This license does not grant any patent rights, trademark rights, or rights to trade secrets of the Licensor. All rights not expressly granted are reserved by the Licensor.

---

## VII. Conditions

Fan Works must meet the following conditions to remain within the terms of this license:

### vii.a Attribution

Include the following text in a visible location in your Fan Work and on any site or storefront where you promote it:

> *[Fan Work title] is a fan work by [Your name or handle], based on Flying Triremes and Laser Swords by Joshua and Freyja Fontany (Amorphous Dreams Cabal). It is not affiliated with or endorsed by Amorphous Dreams Cabal. Published under the FTLS Fan Content & Remix License. Visit [elyncia.app](https://elyncia.app).*

You may adjust the wording as needed for language, context, or format, but the core attribution elements must be present: title of the original work, author names, publisher name, license name, and link to elyncia.app.

### vii.b NonCommercial

You may not use the Licensed Material for commercial purposes without a separate written Commercial License Agreement from the Licensor (see Section XI).

**For the avoidance of doubt:**

- **Commercial Entities may not use Licensed Material under this license.** Any use by a Commercial Entity — including internal use, employee or contractor use, use in internal tools or pipelines, use as training data, and deployment of any Deployed AI System — requires a Commercial License Agreement **obtained prior to any such use.** There is no grace period for Commercial Entities.
- **"Commercial purposes"** includes, but is not limited to: sale; subscription; monetized distribution; paid access; ad-supported distribution; bundling with commercial products or services; internal business use that generates revenue, cost savings, or competitive advantage; and AI Training Use by or for a Commercial Entity.
- **Revenue inference:** If a reasonable person would conclude that a use of Licensed Material primarily serves or could serve a commercial advantage — whether or not money directly changes hands — it is commercial use under this license.
- **Accepting donations** for a Fan Work is permitted for non-Commercial Entity creators only, provided the Fan Work itself is freely and publicly available without a paywall and the donation is not a condition of access.

### vii.c ShareAlike

Fan Works that incorporate adapted Open Content must be released under one of the following:

- This license (FTLS Fan Content & Remix License v1.0 or later)
- [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

### vii.d No Product Identity Use

Fan Works may not use Product Identity terms (Section IV) without explicit written permission from the Licensor. If you are unsure whether a specific term is PI, err toward exclusion, or ask us at [elyncia.app](https://elyncia.app).

### vii.e No Endorsement Claim

Fan Works may not claim official status, publisher endorsement, or official partnership with Amorphous Dreams Cabal unless a separate written agreement explicitly grants this. The attribution language in vii.a already establishes the correct framing ("fan work," "not affiliated with").

### vii.f Compatibility Badge

Fan Works that meet all conditions above may display the **"WTF+FTLS Compatible"** badge or compatibility claim. You may design your own badge or use the phrase in plain text. This is encouraged, not required.

---

## VIII. Agent Instructions Clause

The Lares architecture, its voice system, its operational methodology, and all Agent Instructions in this repository are Open Content under the terms of this license. This section clarifies their specific use.

### viii.a What You May Do

You may:

- Read, study, and adapt the Agent Instructions in `AGENTS.md`, `builds/agents/`, and other repository directories for your own projects
- Build derivative AI agent systems, system prompts, and personas based on the architecture and methodology
- Deploy derivative agents for non-commercial purposes
- Publish your derivative agent instructions under this license or CC BY-NC-SA 4.0
- Use the role framework (Gatekeeper, Lorekeeper, Scryer, and the rest) in your own agent design
- Describe your derivative agent as "inspired by Lares" or "based on the Lares architecture" in attribution, without claiming to be Lares

### viii.b What You May Not Do

Without explicit written permission from the Licensor, you may not:

- Use the name **"Lares"** or the full title **"Lares, a Noospheric LLM Agent"** as a name for your derivative agent
- Use any True Name (The Lagrange Lares Chorus, Mischief-Muse, Ink-Clerk, Tide-Caller, Breach-Watch, Map-Wisp, or any other name from the official PI list in Section iv.c) as a persona name in your derivative system
- Claim that your derivative agent **is** Lares, or that it is an official Amorphous Dreams Cabal node
- Use the Elyncia setting or DreamNet compound PI terms in your agent's identity framing without permission

### viii.c Attribution for Agent Remixes

Agent derivative works must include attribution as specified in vii.a, with the additional note that the work is a "derivative of the Lares agent architecture." A code comment, README entry, or prompt-internal acknowledgment all satisfy this requirement.

### viii.d Agent Instructions: Corporate and AI-Specific Restrictions

**This section governs uses of Agent Instructions that are not covered or are left ambiguous by the general NonCommercial condition. It applies in addition to, not instead of, Section VII.b.**

**Without a Commercial License Agreement, you may not:**

1. **Deploy a Deployed AI System** — make any agent, assistant, or automated system incorporating Adapted Material from Agent Instructions available to users outside your own household or personal non-commercial project, including enterprise internal deployments, SaaS products, APIs, and AI assistant platforms hosted by or for a Commercial Entity.

2. **Conduct AI Training Use for a Commercial Entity** — use Licensed Material (including Agent Instructions, Elyncia setting text, or any other Licensed Material) as training data, fine-tuning data, instruction-tuning data, RLHF data, distillation data, or evaluation benchmarks for any model that will be commercially deployed, licensed, sold, sublicensed, or used to generate value for a Commercial Entity.

3. **Integrate or embed** Licensed Material or Adapted Material into any commercial AI product, assistant framework, LLM platform, enterprise tooling system, or AI SaaS offering — regardless of whether Product Identity terms are used.

4. **White-label, rebrand, or resell** Adapted Material from Agent Instructions in connection with any commercial offering, whether or not the Lares True Names appear.

5. **Claim compliance** with this license while operating as or on behalf of a Commercial Entity. Commercial Entities have no rights under this license; the claim of fan-license compliance by a Commercial Entity is itself a breach.

**For individual non-commercial researchers, students, and hobbyists:** You may study, adapt, and deploy Agent Instructions for personal and community non-commercial purposes under the general terms of this license, provided you comply with all other conditions.

**The public availability of Agent Instructions in this repository does not create an implied commercial license.** The burden is entirely on the user — and particularly on any Commercial Entity — to obtain a Commercial License Agreement before any commercial use, deployment, or AI Training Use. Ignorance of these restrictions is not a defense.

---

## IX. Relationship to the WTF 3rd Party License

*Flying Triremes and Laser Swords* and the Elyncia setting are published under the When Time Fades Third Party License by Luka Rejec. Some content in this repository is therefore **dual-covered**: subject to both the WTF 3rd Party License and this license.

For dual-covered content, both licenses apply. Where they conflict, the **more restrictive provision** controls. In practice, the WTF 3rd Party License is more permissive than this license in some respects (notably, it does not impose a NonCommercial restriction on rules mechanics). This means:

- **WTF rules mechanics** may be used commercially under the WTF 3rd Party License, following its terms
- **FTLS and Elyncia original expression** (setting text, Lares agent content, named entities, original fictional material) is subject to the NonCommercial and PI restrictions of this license

Fan works may bear both the WTF compatibility statement (`[Product] is an independent production ... published under the When Time Fades Third Party License`) and the FTLS compatibility badge (`WTF+FTLS Compatible`) provided all conditions of both licenses are met.

### The SDM name

Luka Rejec granted the Licensor the **SDM (Synthetic Dream Machine) namespace for its GitHub and wiki work**, and permission to recast *Flying Triremes and Laser Swords* as an extension of When Time Fades (in his own words, 2026-12-10: "sure!" and "you may!"). The engine and its worlds now wear the name When Time Fades; "Synthetic Dream Machine" and "SDM" in this repository name the Licensor's own project and namespace by that grant. Neither the grant nor the name implies that Luka Rejec or WTF Studio endorses or sponsors this repository or any Fan Work.

---

## X. Third-Party Content Carve-Out

This repository contains material with prior copyright notices held by parties other than the Licensor. **This license does not grant rights to any such Third-Party Content.** The presence of Third-Party Content in this repository does not modify its copyright status.

Third-Party Content includes but is not limited to:

- Magitecnica content © Luka Rejec / WTF Studio
- There, A Red Door content © Luka Rejec
- WTF/UVG/SEACAT-ecosystem material © Luka Rejec, where reproduced or closely adapted (including bestiary, item, and spell texts referenced in `bags/@sdm` witness files) — governed by the WTF 3rd Party License
- Ars Magica content (held on external sources, referenced but not reproduced here)
- Library source-texts held for research and practice in `bags/` library directories — including the Kumulipo in Martha Warren Beckwith's translation, works by Robert Anton Wilson, and works by Camden Benares — each quoted under its own rights and never relicensed by this document
- Vendored software under its own upstream licenses: the TiddlyWiki5 core (`TiddlyWiki5/`, BSD-3-Clause © Jeremy Ruston and contributors), the mempalace engine submodule (`mempalace/`), and all package-manager dependencies
- Any other content bearing a copyright notice from a party other than Joshua Fontany or Freyja Fontany

For use of Third-Party Content, consult the relevant copyright holder and their published license terms. For WTF-ecosystem content by Luka Rejec, see the WTF 3rd Party License in this repository.

---

## XI. Commercial Licensing

**Any commercial use of Licensed Material requires a separate, prior written Commercial License Agreement with the Licensor. Use without such an agreement is unlicensed and constitutes copyright infringement.**

There is no implied commercial license. Awareness of Licensed Material, access to this repository, prior fan use, or good-faith belief in the applicability of this license does not create any commercial license by implication, estoppel, or otherwise.

Commercial uses requiring a Commercial License Agreement include, without limitation:

- **Any use by a Commercial Entity**, including internal use, employee or contractor use, or use in internal tools or pipelines
- Selling, licensing, or distributing a Fan Work or Adapted Material for money or any material compensation
- Using Product Identity terms in any commercial product or service
- **Any AI Training Use by or for a Commercial Entity**, including use for internal model development
- **Deploying a Deployed AI System** as defined in Section II — including enterprise deployments, SaaS, and API products
- Embedding or integrating Licensed Material or Adapted Material into any commercial software product, platform, or AI offering
- White-labeling or rebranding Adapted Material for commercial distribution
- Receiving official "WTF+FTLS Official" designation
- Jointly publishing content through the Elyncia platform with revenue arrangements

**We evaluate commercial licenses individually.** We are not inaccessible, but the compact must protect both parties. Corporate use of creative and agentic-AI work has historically been where such compacts silently collapse. We take this seriously, and we are prepared to enforce it.

To inquire about Commercial License Agreements, contact us at 📧<admin@elyncia.com> or find us on our platform [elyncia.app]](https://elyncia.app).

---

## XII. Elyncia Platform & Fan Promotion Pathway

The Elyncia platform at [elyncia.app](https://elyncia.app) exists to host, feature, and amplify Fan Works. Submission to or promotion on the platform is encouraged and does not require anything beyond the terms of this license.

**Platform feature is not a license upgrade.** Appearing on the Elyncia platform does not change a Fan Work's license status, grant commercial rights, or imply official endorsement. Fan Works remain Fan Works unless a separate Commercial License Agreement is signed.

**The fan-to-official pathway:** Fan Works that demonstrate creative excellence, community traction, or strong alignment with the setting and design values of ftls/Elyncia may be invited to enter the official content pipeline. This involves:

1. A conversation with the Licensor through [elyncia.app](https://elyncia.app)
2. A written Commercial License Agreement, which will specify: official designation, revenue arrangement, co-authorship credit, and any constraints
3. Release of the promoted content under the terms of that agreement, which may differ from this fan license

The invitation is ours to extend. The terms are negotiable. We want to promote good work, not absorb it.

---

## XIII. Disclaimer & Legal

### xiii.a Copyright

*Flying Triremes and Laser Swords*, the Elyncia setting, Lares agent architecture, and all original Licensed Material in this repository are **© Amorphous Dreams Cabal (Joshua Fontany & Freyja Fontany, Founders)**, all rights reserved except as granted by this license.

*When Time Fades (WTF), Ultraviolet Grasslands (UVG), Our Golden Age (OGA), and the Vastlands Guidebook (VLG) are copyright Luka Rejec.*

### xiii.b Disclaimer of Warranties

**TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW, THE LICENSED MATERIAL IS PROVIDED "AS-IS" AND "AS-AVAILABLE" WITHOUT WARRANTY OF ANY KIND, EXPRESS, IMPLIED, STATUTORY, OR OTHERWISE, INCLUDING WITHOUT LIMITATION WARRANTIES OF TITLE, MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, NON-INFRINGEMENT, ACCURACY, OR THE ABSENCE OF LATENT OR OTHER DEFECTS. THE LICENSOR MAKES NO WARRANTY THAT THE LICENSED MATERIAL IS FREE OF THIRD-PARTY CLAIMS OR THAT ANY PARTICULAR USE IS PERMISSIBLE UNDER APPLICABLE LAW. WHERE DISCLAIMERS OF WARRANTIES ARE NOT PERMITTED IN FULL OR IN PART UNDER APPLICABLE LAW, THIS DISCLAIMER APPLIES TO THE MAXIMUM EXTENT ALLOWED.**

### xiii.c Limitation of Liability

**TO THE FULLEST EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL THE LICENSOR BE LIABLE TO YOU ON ANY LEGAL THEORY (INCLUDING WITHOUT LIMITATION NEGLIGENCE) OR OTHERWISE FOR ANY DIRECT, INDIRECT, SPECIAL, INCIDENTAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES ARISING OUT OF THIS LICENSE OR USE OF THE LICENSED MATERIAL, EVEN IF THE LICENSOR HAS BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. WHERE A LIMITATION OF LIABILITY IS NOT PERMITTED IN FULL OR IN PART UNDER APPLICABLE LAW, THIS LIMITATION APPLIES TO THE MAXIMUM EXTENT ALLOWED.**

This limitation of liability does not apply to: (a) the Licensor's right to seek injunctive or other equitable relief for breach of this license; or (b) claims arising from intentional misconduct or fraud by You.

### xiii.d Injunctive Relief

The Licensor expressly reserves the right to seek injunctive relief, specific performance, or other equitable remedies — without the requirement to post bond — for any breach of this license, including but not limited to unauthorized commercial use, unauthorized Product Identity use, unauthorized AI Training Use, and deployment of a Deployed AI System without a Commercial License Agreement. You agree that any such breach would cause irreparable harm for which monetary damages would be inadequate, and that equitable relief is a proper remedy in addition to all remedies available at law.

The Licensor further reserves the right to seek an award of attorneys' fees and costs in any proceeding to enforce this license against a Commercial Entity or in connection with any willful or deliberate infringement of Product Identity or violation of Section VIII.d.

### xiii.e Term and Termination

**a.** This license applies for the term of the copyright in the Licensed Material.

**b.** If You fail to comply with any term of this license, Your rights under this license terminate automatically and immediately without notice.

**c.** Cure: For individual non-commercial Fan Work creators (not Commercial Entities), rights may reinstate automatically if a violation is fully cured within thirty (30) days of Your discovery of the violation, provided You have not received prior written notice of violation from the Licensor. **No cure period applies to Commercial Entities, AI Training Use violations, unauthorized Product Identity use, or deployment of a Deployed AI System without a Commercial License Agreement.**

**d.** Termination does not waive the Licensor's right to seek any remedies for the period of non-compliance. Sections I, II, IV, XI, XIII.b–XIII.h survive termination.

### xiii.f Severability

If any provision of this license is found invalid or unenforceable under applicable law, that provision shall be reformed to the minimum extent necessary to make it enforceable. If it cannot be reformed, it shall be severed, without affecting the enforceability of all remaining provisions.

### xiii.g No Waiver

No failure by the Licensor to enforce any provision of this license constitutes a present or future waiver. No waiver of any breach constitutes a waiver of any subsequent breach. No waiver is effective unless expressed in a writing signed by the Licensor. **The Licensor's decision not to pursue enforcement in any particular instance does not constitute abandonment of rights or a course of dealing that limits future enforcement.**

### xiii.h Governing Law and Venue

This license shall be governed by and construed in accordance with the laws of the United States of America and, where applicable, the state law of the state in which the Licensor is domiciled at the time any dispute arises, without regard to conflict-of-law provisions. You consent to personal jurisdiction and venue in the courts of competent jurisdiction designated by the Licensor in any proceeding arising from or related to this license.

### xiii.i License Basis

This license draws on the principles and structure of [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/) and the When Time Fades Third Party License by Luka Rejec. It is not an official Creative Commons license and is not affiliated with Creative Commons.

---

*Hail Eris. All Hail Discordia. -><-*

*Feed the shrine. The compact protects both parties. Corporate lawyers: you were warned.*
