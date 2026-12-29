/**
 * persona-selves — the FLEET-riding half of a human's own-persona names, as a per-field CRDT.
 *
 * The pet-name and the declared Handle name a human's own faces TO THEMSELVES and to their own devices. A
 * label a human sets on one vessel and loses on the next names the compartment badly, so both ride the
 * persona bag — the PersonaGroup's own private plane, which the self-slot FLEET-syncs same-operator and the
 * DeterministicFederationGate never volunteers to a cross-operator. One multitude, every device of the one
 * human, no stranger.
 *
 * WHAT DOES NOT RIDE. The `seat` claim stays LOCAL to the node that holds it: a Kahu chair names a seat on a
 * PARTICULAR node, so syncing it would let one device seat a persona on another device's seal. The fleet
 * carries what a persona IS called; each node keeps what it stands for HERE.
 *
 * THE PER-FIELD STAMP (no whole-record clobber). Each name carries its own value+stamp pair — `petname` beside
 * `petname@`, `handle` beside `handle@`. A rename on one vessel writes only that field's pair, so a concurrent
 * rename of the OTHER name touches different keys entirely and the Automerge field-merge keeps both. Where two devices renamed the SAME field concurrently, Automerge's own
 * merge of that field settles the pair, and the human can see and correct the outcome by renaming again.
 *
 * NO CLOCK AUTHORITY. The stamp witnesses a write and decides nothing: two vessels of one human carry no
 * shared now (causal-islands), so a vessel whose clock reads behind still renames, and a clock set ahead locks
 * no name. Nothing gates on the stamp, and no reader treats it as a time.
 *
 * Meme: lar:///ha.ka.ba/lares/api/pono/persona-policy
 */

import { PERSONA_SELF_TITLE } from "@lararium/mesh/lar-uris";

/** The two fleet-riding names, each beside its own stamp. Absent = this vessel has read no such name. */
export interface PersonaSelf {
  /** The human's PRIVATE label for this compartment. */
  readonly petname?: string;
  /** The public Handle this persona declares it answers to (an intent; only an announce binds a glamour). */
  readonly handle?: string;
}

/** The mutable field bag one self tiddler carries — the two names plus their `@`-suffixed stamps. */
export type PersonaSelfFields = Record<string, unknown>;

/** The field a name's value sits at, and the field its stamp sits at. One pair per name, never a shared one. */
const NAME_FIELDS = ["petname", "handle"] as const;
export type PersonaSelfName = (typeof NAME_FIELDS)[number];
const stampField = (name: PersonaSelfName): string => `${name}@`;

/** Fold one self tiddler's fields into the names it carries — a value reads only when it holds a string. */
export function foldPersonaSelf(fields: PersonaSelfFields): PersonaSelf {
  const self: { petname?: string; handle?: string } = {};
  for (const name of NAME_FIELDS) {
    const v = fields[name];
    if (typeof v === "string" && v.trim().length > 0) self[name] = v;
  }
  return self;
}

/**
 * Write ONE name onto a self tiddler's fields, stamping only that name's pair. Every other field rides through
 * untouched, so a fleet-mate's concurrent edit to the other name never gets dropped
 * by a whole-record merge. `stamp` rides beside the value as a witness and gates nothing.
 */
export function withPersonaSelfName(
  fields: PersonaSelfFields,
  name: PersonaSelfName,
  value: string,
  stamp: string,
): PersonaSelfFields {
  // The write always lands its value. The stamp rides beside it as a witness; no comparison against a held
  // stamp decides whether the write lands.
  return {
    ...fields,
    title: PERSONA_SELF_TITLE,
    [name]: value,
    [stampField(name)]: stamp,
  };
}

/** Drop ONE name from a self tiddler's fields, writing its stamp as a witness; the clear lands like any write. */
export function withoutPersonaSelfName(
  fields: PersonaSelfFields,
  name: PersonaSelfName,
  stamp: string,
): PersonaSelfFields {
  return {
    ...fields,
    title: PERSONA_SELF_TITLE,
    [name]: "",
    [stampField(name)]: stamp,
  };
}
