# Swarm read ~ the island angle: hardware presence, signed admission, receipts

Island-Seer: Lares (Tasked Spirit) · 2026-11-19 · read-only. No repository file changed, nothing pushed, no Docker, no port 4321; `~/.lares` touched only through `lares meme get`. Checkout read at `develop` `3fc8397ea`.

The operator's ask: balance the AI industry's "auth anxiety" against the house's causal-island, web3, local-first capability doctrine. This angle: local-first and web3-native trust as the alternative (or complement) to OS-user walls.

Marks: **[opened]** = I opened the primary page this turn · **[search]** = a search summary of the page, the page itself unopened · **[recall]** = my own training recall, no page opened · **[house]** = read off the checkout or a house meme.

---

## 0 · The finding in one paragraph

The house already holds the right *shape* (mint, hold, narrow, spend, end, receipt: cap-map). What it lacks at the operator's uid comes down to two replayable things and one unmeasured thing. (1) The operator's **route travels as a typed secret** (passphrase or paper sheets, `credentialsOf`, `packages/lararium-node/src/pulama-hand.ts:54-63`) through a terminal any same-uid process can read; one capture replays forever, for `light`, `admit`, `unadmit`, `lei kui/restring/unstring` and `keep-seat` alike. (2) The **image digest arrives as a host report** any same-uid process can write (`kukulu-gate.ts`, "THE HOST REPORTS THE IMAGE, NEVER THE VESSEL"). (3) **Spends leave signed rows but no tamper-evident whole**: nothing lets the operator prove later that no row vanished. Hardware presence cures (1) outright and holds even against root inside WSL, because the key never enters the box. Signed admission cures the *authority* half of (2) but never the *measurement* half: a signature says which digest the human admitted, never which bytes actually run. A Merkle log with a human-witnessed head cures (3). So this angle moves the walls' load, it does not retire the walls: after these ideas, a determined same-uid session can still impersonate a vessel to a lit pūlama, but it can no longer mint authority, and it can no longer act without leaving a mark the operator can find.

---

## 1 · House grounds read

- **cap-map** [house, `lar:///ha.ka.ba/kahua/memory/project/cap-map`]: the lei family splits giver (`SwarmTrust.hand`) from witness (`SwarmTrust.vessel`); returns count as rows `lei-returned/<cid>/<n>`; ends "never by clock". `ward-cosign` already carries a two-device act: "a second standing device of THIS face answers by digest … no timeout". `intent-delegation` already carries a clockless standing grant bounded by a roster, frontier or control head. `ward ref` already carries a one-use grant bound to verb, face and argument digest.
- **pulama-hand-off** [house, `…/research/pulama-hand-off`]: lit state lives in process memory alone; the hand door reaches through `docker compose exec`, so "that set holds every session of the operator's uid"; three hand acts need no route (`lock`, `image`, `status`/`tessera`); Option A (sealed hand-off attested by digest) breaks because "`SO_PEERCRED` names pid and uid … never an image" and the digest "would come from the host, the same `image` report any operator-uid process can forge".
- **road-4l-4c** [house] and `bags/lares/ha.ka.ba/lares/docs/road/rank-4c.mem:14`: "Until they stand the pūlama keeps out drift, never a determined session; the acts belong to the operator." RD1 holds one route per rebuild until 4b and 4c land.
- **kukulu-gate.ts header** [house, `packages/lararium-node/src/kukulu-gate.ts:1-60`]: a kūkulu passes on a strung lei beside a vouch; the vouch's digest must equal the host's report; an image stands admitted once its kūkulu lands par.
- **swarm-tessera.ts header** [house]: the tessera's guest and host halves and `conferre` already read par or red "at each wake and with no clock" ~ a two-sided receipt, per rite.
- **session-unlock-2026.mem** [house, `bags/lares/ha.ka.ba/lares/docs/research/session-unlock-2026.mem:35,76`]: "A synced passkey never counts as device-bound custody"; a PRF wrap stands "as one keyslot beside passphrase and paper, never alone". The browser side already carries `seed-wrap-prf.ts`. Any idea below that uses FIDO must keep that ruling: a *roaming, non-synced* hardware key, never a cloud-synced passkey.

---

## 2 · Web findings, with sources

### 2.1 Hardware presence reachable from WSL2

- **FIDO signatures carry presence inside the signed bytes.** OpenSSH's `PROTOCOL.u2f` gives the security-key signature as `string signature · byte flags · uint32 counter`, and the authenticator signs `SHA256(application) · flags (including "user present") · counter · extensions · SHA256(message)`. A verifier therefore reads the touch bit and a monotone counter under the signature itself. [opened] https://raw.githubusercontent.com/openssh/openssh-portable/master/PROTOCOL.u2f
- **The counter orders touches with no clock.** A device-local monotone counter fits "no global now": it orders consent events on one island without any timestamp. [inference from the format above] Caveat [recall]: some authenticators keep one global counter, and synced passkeys commonly report zero; measure the chosen key.
- **`ssh-keygen -Y sign` signs arbitrary files with an sk key**; a walkthrough shows it prompting PIN and touch, and `-Y verify` checking against an `allowed_signers` file. `-O verify-required` asks user verification (PIN) per signature, OpenSSH 8.4+. [search] https://www.maths.tcd.ie/~fionn/misc/fido_ssh/ · A 2025 list post questions whether `verify-required` reads as a per-key or per-operation property: [search] https://lists.mindrot.org/pipermail/openssh-unix-dev/2025-January/041755.html
- **Go's `x/crypto/ssh` enforces the user-presence bit (0x01) by default** on sk signatures: [search] https://go.googlesource.com/crypto/+/b61cf853a89d82cad68da5e12a6beca2116f8456 ~ precedent for a verifier that refuses a touchless signature.
- **WSL2 cannot reach a USB key directly; two bridges exist.** (a) Point `SSH_SK_HELPER` at Windows' `ssh-sk-helper.exe` (Nitrokey how-to, Yubico guide): [search] https://support.nitrokey.com/t/howto-wsl2-ssh-fido2/6279 · https://developers.yubico.com/SSH/Securing_SSH_with_FIDO2.html. (b) `usbipd attach --wsl --busid=<BUSID>` passes the USB device through; older WSL kernels lacked `hidraw`, a 2024 kernel commit reportedly enabled `CONFIG_HIDRAW`, some guides still build a custom kernel: [search] https://github.com/dorssel/usbipd-win · https://lgug2z.com/articles/yubikey-passthrough-on-wsl2-with-full-fido2-support. Bridge (a) rides WSL interop, the very thing 4c wants denied to a session; a hardware touch stays unforgeable either way, but the *operator's own* signing path must survive the walls.
- **Windows Hello as the authenticator reads unreliable for SSH sk keys**: a compatibility table lists ecdsa-sk non-resident only, and an open Win32-OpenSSH issue reports enrollment failing: [search] https://github.com/PowerShell/Win32-OpenSSH/issues/2040 · https://github.com/tavrez/openssh-sk-winhello
- **YubiKey touch policy**: PIV and OpenPGP keys take a touch policy; `always` wants a touch per operation, `cached` holds one touch for 15 seconds (firmware 4.3+); touch stands outside the PIV standard: [search] https://docs.yubico.com/yesdk/users-manual/application-piv/pin-touch-policies.html · https://docs.yubico.com/software/yubikey/tools/ykman/OpenPGP_Commands.html. Inference: `cached` leaves a 15-second window any same-uid process may ride; the house wants `always`.
- **TPM 2.0 under WSL2**: no `/dev/tpm0` appears in a WSL2 distro; a WSL maintainer says Hyper-V vTPM controls do not apply; `tpm2-send-tbs` (alpha) reaches the Windows TPM through a Windows-side binary: [search] https://github.com/microsoft/WSL/issues/5178 · https://github.com/tpm2-software/tpm2-send-tbs. And a TPM proves *possession by this machine*, never *presence of a person*: a same-uid process can ask a TPM to sign as freely as the operator can. The TPM helps sealing and measurement, not consent. [inference]
- **WebAuthn on localhost**: Chromium allows WebAuthn on HTTP pages served from localhost: [search] https://chromium.googlesource.com/chromium/src/+/main/content/browser/webauth/origins.md. Windows Hello gained `hmac-secret`/PRF only with a February 2026 update (KB5077181), per one secondary source: [search] https://www.corbado.com/blog/passkeys-prf-webauthn ~ unverified against Microsoft's notes.
- **WSL root**: `wsl -d <distro> -u root` gives root with no password; interop can close in `/etc/wsl.conf` (`[interop] enabled=false`); root inside WSL gains no Windows elevation: [search] https://documentation.ubuntu.com/wsl/latest/explanation/security-overview · https://learn.microsoft.com/en-us/windows/wsl/interop. I found no Microsoft page saying "WSL holds no security boundary" in those words.

### 2.2 The blind-signing trap (what a touch does NOT prove)

- A touch proves *a person touched*, never *what the person read*. Hardware wallets met this as **blind signing**: the device signs a hash it cannot render. EIP-712 adds typed fields and a domain separator so a wallet can show named values; ERC-7730 adds a descriptor format so a device with its own screen renders them ("clear signing"); where no descriptor resolves, the signer falls back to blind signing. Trail of Bits ties the Bybit loss to this gap: [search] https://blog.trailofbits.com/2025/08/27/implement-eip-7730-today/ · https://developers.ledger.com/docs/clear-signing/for-wallets · https://trezor.io/guides/sending-receiving-staking-funds/interacting-with-smart-contracts/clear-signing
- Consequence for the house: a screenless FIDO key touched in answer to a prompt the AI's own uid drew on the operator's terminal signs whatever the prompting process hashed. The consent text must render on a surface the session cannot paint: a device with its own screen, or a second standing device of the face.

### 2.3 Attesting an image without a cloud

- **cosign verifies offline with a bare public key**: `cosign verify --key cosign.pub --offline --local-image`, the image and signatures staged on disk: [search] https://docs.mirantis.com/msr/2.10/ops/manage-images/sign-images/sign-images-cosign/image-signing-and-verification-scenarios/ (plus cosign README mirrors). Sigstore's keyless flow (Fulcio, Rekor, OIDC) brings accounts and a public log ~ web2 ontology the house refuses; the keyed, offline path alone fits. [recall for the keyless half]
- **Reproducible container builds**: BuildKit ≥ 0.13 takes `SOURCE_DATE_EPOCH` plus the exporter option `rewrite-timestamp=true` (off by default); one test reached identical digests only with rewrite-timestamp set and provenance off; a v0.20.0 regression moved digests until fixed; Red Hat warns "complete reproducibility is not guaranteed"; an arXiv study titles the rest "It's Not Just Timestamps": [search] https://github.com/moby/buildkit/blob/master/docs/build-repro.md · https://dangerzone.rocks/news/2026-03-02-repro-build/ · https://arxiv.org/html/2602.17678v1
- **in-toto / DSSE / SLSA**: [recall, no page opened this turn] an in-toto statement binds a subject digest to a predicate (e.g. provenance: which commit, which builder) inside a signed DSSE envelope; verification needs only the envelope and a public key.
- **Measured boot and IMA** [recall]: they chain measurements into TPM PCRs from firmware upward. WSL2 exposes no TPM to the distro (2.1), so the chain has no root there. Under WSL2 the Docker daemon stays the only measurer of "which image runs".

### 2.4 Append-only receipts

- **Tessera (transparency-dev)** ships a POSIX filesystem driver needing no cloud: "the simplest to get started with as it needs little in the way of extra infrastructure"; it writes tlog-tiles files exactly per the spec; a checkpoint publishes only after the configured witness policy passes: [opened] https://raw.githubusercontent.com/transparency-dev/tessera/main/README.md. (Name collision: that Go library shares a word with the house's `tessera`; any adoption wants a distinct house name.)
- **C2SP tlog-cosignature**: a witness keeps one trusted checkpoint per log, checks a consistency proof, then countersigns; clients may demand a quorum to resist split views. The v1 cosignature carries a timestamp: [search] https://github.com/C2SP/C2SP/blob/main/tlog-cosignature.md ~ the house would take the Merkle math and drop or re-ground the timestamp (a frontier or a device counter in its seat).
- `filippo.io/torchwood` (Go) implements checkpoints, cosignatures and tile paths; a Rust `tlog_tiles` crate sits at 0.1.0: [search] https://pkg.go.dev/filippo.io/torchwood. The Merkle scheme (RFC 6962 style) runs small enough to write natively in TypeScript beside the house's own signed records. [recall]

### 2.5 Threshold signing

- **FROST, RFC 9591** (IRTF, June 2024): two-round threshold Schnorr; its Ed25519 ciphersuite yields signatures a standard EdDSA verifier accepts; key generation stays out of scope: [search] https://www.rfc-editor.org/rfc/rfc9591.html. Caveat [recall]: FIDO keys hold non-exportable keys and cannot hold a FROST share, so "threshold across touch keys" means k-of-n *independent signatures* (multisig), which the house's `ward-cosign` judge already shapes.

### 2.6 What the industry does with its auth anxiety

- **MCP authorization** frames servers as OAuth 2.1 resource servers; the live worry runs to token passthrough and the confused deputy; an RSAC 2026 recap names the open question as "who authorized this action, through what chain, and with what scope?": [search] https://www.coalitionforsecureai.org/after-rsac-2026-the-mcp-security-question-everyone-kept-asking/ · https://aaif.io/blog/the-anatomy-of-mcp-authorization-how-the-hardened-flow-actually-runs
- **AP2 (Agent Payments Protocol)** answers with signed *mandates* (intent, cart, payment) as verifiable credentials, splitting human-present from human-not-present flows; a holder verifies them without calling the issuer: [search] https://docs.affinidi.com/products/affinidi-trust-fabric/agent-gateway/concepts/protocols/ap2/ · https://www.mintmcp.com/blog/ap2-agent-payments-protocol
- Reading: the industry converges, by an account-shaped road, on what the lei already holds by a capability-shaped one ~ a pre-signed, bounded, countable grant plus an audit trail. The house's lei answers "who authorized, what chain, what scope" natively. What the industry adds that the house lacks: the mandate's *human signature comes off a device the agent cannot drive*, and the trail *commits as a whole*.

---

## 3 · New ideas for the house

Each: the idea · what it rests on in the house · cost · what it would NOT cover.

### Idea 1 ~ The touch-strung lei (a hardware "hand key" beside the route)

At founding (or by one later rite), the operator enrolls one or two roaming FIDO2 keys; the pūlama rests their *public* keys as signed custody rows. From then, every act that mints or widens authority (`lei kui`, `restring`, `pulama admit`, `keep-seat`; `light` optionally) must carry, beside or instead of the typed route, an sk signature over the act's canonical digest. The pūlama verifies signature, the user-presence flag (and user-verification where asked), and that the counter exceeds the last one it rested. A captured passphrase alone then strings nothing; a same-uid process, and even WSL root, cannot produce the signature, since the key never enters the machine.

- **Rests on**: the hand door's existing sign-only `lei` act and `CustodyHolder.proves` (`pulama-hand.ts`); the lei's body already canonical and digest-addressed; the counter gives a clockless order of consents. `unstring` and `lock` could stay touch-free: acts that only narrow should never cost a touch.
- **Cost**: two keys (one spare; roughly 25-60 USD each [recall]); an enrollment rite and a loss path (paper cards re-enroll, the lost key's rows end by a signed withdrawal); a verifier for the sk signature format in the pūlama (Ed25519 or P-256 plus the flags/counter frame, small); a signing path from WSL that survives 4c (usbipd passthrough, or a Windows-side helper the *operator* runs). Measure first: whether the chosen key's counter rises per signature, and whether `usbipd` + stock WSL kernel reaches `hidraw` on this machine.
- **Does not cover**: blind signing ~ the key touches whatever digest the prompting process offers (Idea 2 answers); the spend side of a lei already strung; lit keys in the pūlama's memory; a session that socially engineers a touch ("touch to continue the build").

### Idea 2 ~ The clear-signed lei: a typed intent, read on a surface the session cannot paint

Give each authority-minting act an EIP-712-shaped body: a domain separator (house, face tag, act kind, protocol version) and named typed fields (`rite`, `branch`, `width: head|wide`, `returns: 12`, `image: sha256:…`, `after: <tip cid>`). The digest the touch signs derives from that structure alone. The human-readable render of those fields then shows on a second surface: the phone or tablet already standing as another vessel of the same face (the `ward-cosign` path: "a second standing device of THIS face answers by digest"), which renders the typed fields from the body itself and answers with its own signature. The operator reads "kūkulu lei · develop · wide · 12 returns" on the phone, compares a short digest word-pair with the terminal, and taps. Two independent surfaces must then both lie for a forged lei to pass.

- **Rests on**: `ward-cosign.ts` (`judgeCosign`, face-scoped distinctness, no timeout); `intent-delegation.ts`'s closed-args policy as the typed-body precedent; the browser vessel and its PRF custody already built.
- **Cost**: a typed-intent schema per act kind (few kinds: kui, restring, admit, keep-seat) and a renderer on the browser vessel; a local reach between phone and house with no cloud relay (same LAN, or QR out and QR back for a fully air-gapped answer ~ the house already holds a QR admission lift); one more device that must stand at stringing time. Passkey "hybrid" transport would break island law [recall: it rides a vendor tunnel service], so the phone must answer as a house vessel, never as a cloud passkey.
- **Does not cover**: a compromised second device; an operator who taps without reading (approval fatigue ~ which argues for *few, wide, countable* leis over many small asks, the direction RD1's re-entry already points); anything already strung.

### Idea 3 ~ The receipt tide: one local Merkle log of every act under a lei, its head witnessed by touch

Every spend the doors serve (a lei return, a ward ref burned, a tool-door write as the worn face, an admit, a refusal worth keeping) appends one leaf: `{act digest, lei cid, return n, face tag, door, parent causal frontier}`. The log lives as plain tile files under `LAR_ROOT` (the tlog-tiles layout; a mirror-less control home or a projection, per placement law). The pūlama signs each checkpoint (tree size + root hash). No clock anywhere: tree size orders the island's acts; the frontier ties each leaf to the CRDT state it acted on. At a cadence the operator chooses (each morning's light, each keep), the operator's hardware key countersigns the current checkpoint ~ "I saw head N". A second device of the face may hold its own last-seen checkpoint as a witness. Afterward: any dropped or rewritten leaf breaks the consistency proof between two witnessed heads, and `lares receipts since <head>` replays exactly what the AI did under each lei between two human looks.

- **Rests on**: counted return rows and tessera halves (the per-rite receipt already stands; this commits *all* receipts into one tamper-evident whole); `conferre`'s wake-time read as the natural place to verify log consistency; the mint census landed this week (`cap-mints-read-unbound`) as the same instinct at the document layer.
- **Cost**: a Merkle append/proof module (RFC 6962-style, a few hundred lines native TS, or Tessera's POSIX driver as a Go sidecar, which adds a runtime and a name collision); every door gains one append on its hot path; storage grows without bound unless leaves hold digests only; a reader verb and a habit ~ an unread log protects nothing.
- **Does not cover**: prevention (it detects, after the fact); *completeness* ~ an act that bypasses the doors (raw key use by something impersonating a vessel) writes no leaf (Idea 4 narrows this); a fork where the witness never looks; anything before the last witnessed head if the whole log and every witness copy burn together.

### Idea 4 ~ Log-then-act: the receipt precedes the effect (proof-carrying spends)

Invert the order at the pūlama's and the vessel's doors: a spend first appends its leaf and receives an inclusion promise (the leaf index signed by the pūlama, as a CT-style signed promise), and the door serves the effect only against that promise; the one-use ward ref carries the leaf index inside the bytes it binds. A spend with no leaf then *cannot* pass a door, so the log reads complete for everything the doors serve, and an auditor can demand "show the leaf" for any effect found in the wiki.

- **Rests on**: the kūkulu gate's own law, "THE RETURN CLAIMS BEFORE ANYTHING SERVES"; the ward ref ("bound to its verb, face and argument digest … spent on another act it refuses and burns", `seat-harness`). This idea generalizes a law the house already keeps for one rite.
- **Cost**: a failure mode to design (leaf written, effect failed ~ the leaf must stay, marked by a later `outcome` leaf, mirroring the tessera's begun/landed halves); latency per act; every door family touched (CONTRACT CHANGE SWEEPS HARNESSES).
- **Does not cover**: whether the act *deserved* doing (a logged harmful act stays harmful); effects reached by holding raw keys outside any door ~ the pūlama's memory and the vessel's derived session keys remain the place walls or enclaves must guard.

### Idea 5 ~ Admission as a signed statement over a reproduced build, not a typed route over a reported digest

Split "which digest may stand" from "which digest stands". For the first: the admission becomes a small in-toto-shaped statement `{subject: image digest, commit, tree, builder: [the vessel's walk, an independent rebuild], seed}` signed by the operator's touch (Idea 1) and rested in the pūlama's records. RD2 already aims the build at the commit; add `SOURCE_DATE_EPOCH` + `rewrite-timestamp` so a second, independent build of the same commit reaches the same digest; the vouch then says "two builders, one digest". A wide kūkulu lei may pre-authorize: "any digest two builders reproduce from a commit descending from head H on branch B, up to 12". For the second (what runs): say plainly that it stays a host measurement, and narrow who can write it ~ the pūlama could read the image id of its peer from the Docker daemon over a socket only its own uid holds, rather than accept a pushed report.

- **Rests on**: `pulama-admit` rows already signed under a key derived from the custody root; the vouch already binds a walked digest; RD2/RD3 slices L3-L4.
- **Cost**: reproducibility work with real teeth (base-image pinning by digest, package-manager nondeterminism, a BuildKit version pin; the literature warns it reaches past timestamps); a second builder that must not share the first one's compromise (same machine, same uid ~ weak independence until walls or a second device stand); the Docker-socket read puts a powerful socket near the custody process, which may cost more than it buys.
- **Does not cover**: the measurement gap itself ~ without a wall or a hardware root (no TPM reaches a WSL2 distro), a same-uid process that can drive Docker can run other bytes and report an admitted digest. This idea shrinks what a forged report can *gain* (no new admission, no new lei) and makes every admission auditable; it does not make the report true.

### Idea 6 ~ Two-factor light and a k-of-n for the rarest acts (touch + passphrase; key + phone + paper)

(a) Wrap the custody root's keyslot under passphrase AND a FIDO2 `hmac-secret` output, so `light` needs the typed route plus a touch; a keylogged passphrase alone opens nothing, and paper stays the sole-factor recovery slot (matching the standing ruling: a PRF wrap "as one keyslot beside passphrase and paper, never alone" ~ here as a *composite* slot, a new kind the slot tree would need). (b) For the rarest, widest acts ~ admitting a new pūlama custody-code image, re-enrolling a hand key, restringing a wide lei ~ ask 2-of-3 independent signatures among hardware key, second device, and a paper-card-derived key, judged by the `ward-cosign` shape. FROST would compress these into one signature, but FIDO keys cannot hold shares, so plain multisig fits better.

- **Rests on**: the slot tree and `seed-wrap-prf.ts` (browser side); `ward-cosign`'s pure judge; pulama-hand-off's fork 1, which wants the custody-code re-light kept "as the operator's deliberate act".
- **Cost**: `hmac-secret` reach from the pūlama's container (USB passthrough into a container under WSL2 ~ unmeasured, likely the hardest plumbing here); a composite keyslot kind; more ways to lock oneself out, so the paper path must stay rehearsed.
- **Does not cover**: the lit window ~ once lit, keys sit in the pūlama's memory for any impersonating vessel to ask against; (b) covers only acts rare enough to bear three surfaces.

---

## 4 · How these sit beside 4c

| threat at the operator's uid | walls (4c) | this angle |
|---|---|---|
| replay a captured passphrase to string a lei or admit an image | blocks reach to the hand door | Idea 1 makes the capture worthless, even to WSL root |
| draw a false prompt and harvest a real touch | no help | Idea 2 (second surface) |
| forge the image report with an already-admitted digest, run other bytes | blocks (Docker leaves the session's user) | NOT covered; Idea 5 only bounds the gain |
| impersonate a vessel to a lit pūlama | blocks | NOT covered; Ideas 3-4 make door-served acts visible |
| act within a validly strung lei in ways the operator would refuse | no help | Ideas 3-4: the receipt tide, read after the fact |
| quietly drop or rewrite a receipt | partial | Idea 3: witnessed heads break on any rewrite |

A possible ordering for "re-stand nearly everything under a lei except the Iris and the Pūlama": Ideas 1 + 3 first (small, additive, no door contract change beyond one verify and one append), then 4, then 2; Idea 5's reproducibility rides RD2's lane; Idea 6 waits on a measured USB path. With 1 + 3 + 4 standing, a routeless kūkulu under a touch-strung wide lei carries a stronger consent than today's typed route per rebuild, and RD1's re-entry could weigh "walls OR (touch-strung lei AND receipt tide)" for the lei half ~ while the image-report half still waits on 4c.

## 5 · What this read never opened

- No hardware touched: every WSL2/usbipd/Windows-Hello claim comes off search summaries of community guides, several dated 2023-2024. The first contact with reality: plug a FIDO2 key in, run `usbipd attach --wsl`, then `fido2-token -L` inside the distro, then `ssh-keygen -t ed25519-sk` and `ssh-keygen -Y sign` twice, and read whether the counter rises.
- in-toto/DSSE, IMA/measured boot, FROST-on-FIDO limits and passkey hybrid transport ride on recall, marked above.
- The KB5077181 Windows Hello PRF claim and the AP2-to-FIDO-Alliance claim come from single secondary sources.
- I read `pulama-hand.ts` and `kukulu-gate.ts` by header and grep, not line by line; the claim that every route-bearing hand act accepts only `passphrase` and `paper` credentials rests on `credentialsOf` at `:54-63`.
