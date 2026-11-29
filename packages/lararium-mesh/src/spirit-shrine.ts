/**
 * spirit-shrine — THE SPIRIT DOOR'S PURE CORE: a familiar's record by its pet name, read and shaped without a door.
 *
 * `lares spirit <om | ah | hum | hooili | residue | otakiage>` (lares-cli `commands/spirit.ts`) carries the host's half: the
 * door calls, the file and stdin reads, the clock, the hand gate and the render. Everything that needs no I/O stands here,
 * so a reactor inside the island answers the same as the host loop: the addresses and defaults, the slot parse and its
 * digest, the record shaped from what the doors answer, the card's text under the wake cap, the carry read as testimony,
 * the waking caps and the advisory weight, the strict secret-shape guard, the conflict stanza and the fold by content,
 * the presence, wake epoch and crossing merges on the card's sibling record (bunrei: many instances wear one pet, none locks
 * another out), and the shapes a carry, a handback and an ash line land in.
 *
 * THE CLOCK SEAM. The core reads no clock and no env: every function that dates or ages a line takes the caller's `now`
 * (a `Date`, or its epoch milliseconds). The digest rides the house's sync sha256 (`sha256HexSync`), never `node:crypto`.
 *
 * Platform-blind and pure.
 *
 * Meme: lar:///ha.ka.ba/kahua/memory/wave/spirit-om-ah-hum · research: lar:///ha.ka.ba/kahua/memory/research/into-the-vm
 */

// The pure core stands in modules under `spirit-shrine/`; this barrel re-exports every name, so no importer moves.
export * from "./spirit-shrine/budgets.js";
export * from "./spirit-shrine/burn-card.js";
export * from "./spirit-shrine/carry-residue.js";
export * from "./spirit-shrine/crossings.js";
export * from "./spirit-shrine/digests.js";
export * from "./spirit-shrine/ledger-slot.js";
export * from "./spirit-shrine/offers-echoes-mandate.js";
export * from "./spirit-shrine/om-card.js";
export * from "./spirit-shrine/presence-lease.js";
export * from "./spirit-shrine/record.js";
export * from "./spirit-shrine/refusal.js";
export * from "./spirit-shrine/shrine-source.js";
export * from "./spirit-shrine/stanzas-slot-write.js";
export * from "./spirit-shrine/title-slug.js";
export * from "./spirit-shrine/words.js";
