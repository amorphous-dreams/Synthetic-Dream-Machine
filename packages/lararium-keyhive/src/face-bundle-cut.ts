/**
 * face-bundle-cut — THE CUT: a standing vessel builds one face's backup bundle body behind its custody door.
 *
 * ── WHO DOES WHAT ──
 * The bundle key gets drawn and its routes bound by whoever asks. This module runs against the holder a person unlocked: it reads the
 * face's standing section off the sealed records, takes the face's circle off its hive and planes (`face-circle-part`), and seals the
 * whole body under that key. Ciphertext leaves; no record's plaintext does.
 *
 * ── ONE ORDER, TWO SHORES ──
 * Which records a face's backup takes, in what order, and what refuses, stands here once. Where a record rests belongs to the vessel, which
 * lends each reading by `CutShore`: a node its sealed files, a browser its keystore.
 *
 * ── THE TABLE PICKS THE RECORDS ──
 * The vessel's carrier table names every record a bundle carries (`CutShore.carriers`). The cut walks that list and runs one extractor per
 * record; a record the list names with no extractor here refuses the cut, and `BUNDLE_EXTRACTOR_CARRIERS` lets a test hold the two
 * sets equal. No hand picks a record.
 *
 * ── WHAT A CUT REFUSES ──
 * The cut reads its vessel's own edge shadow ONCE, at its entry, and refuses under it before any record opens
 * (`own-edge-shadowed`). The cut then refuses, by name: a face this vessel holds no root for (`face-not-held`); a face the
 * standing vessel does not wear, since the hive of the worn face alone stands open (`face-not-worn`); a board
 * that holds no whole key history for the face (`key-history-unread`); a face whose address secret stands nowhere
 * here (`no-address-secret`), since its restore could derive no face catalog document; and a
 * vessel that lacks a part of the face's circle (`circle-unread`). A cut that refuses seals nothing and answers nothing but the name.
 *
 * Canon: lar:///ha.ka.ba/lararium/mesh/custody#/the-cut
 */
import { hex } from "@lararium/mesh/crypto";
import {
  faceBundleBodyBytes,
  sealFaceBundleBody,
  type FaceBundleBody,
  type FaceBundleRecoveryContactSet,
} from "@lararium/mesh/face-bundle";
import type { IdentityAnchors } from "@lararium/mesh/anchor-store";
import { verifyPersonaKelFull, type PersonaKelEvent } from "@lararium/mesh/persona-kel";
import type { FaceCircleRead } from "./face-circle-part.js";

/** The names a cut refuses under (custody#/the-cut). */
export const CUT_REFUSALS = ["face-not-held", "face-not-worn", "own-edge-shadowed", "key-history-unread", "circle-unread", "no-address-secret"] as const;
export type CutRefusal = (typeof CUT_REFUSALS)[number];

/** A cut that refuses: nothing sealed, nothing answered but the name. */
export class BackupRefused extends Error {
  override readonly name = "BackupRefused";
  constructor(readonly reason: CutRefusal, message: string) { super(message); }
}

/** What the standing composition lends a bundle's cut. */
export interface BackupDoor {
  /** The face this composition wears, by handle-index: the one its island counts keys for. Null where no face stands lit. */
  readonly mountFace: () => number | null;
  /** This vessel's own reading of its edge on the mounted face's fleet: true under its own shadow. */
  readonly ownEdgeShadowed: () => Promise<boolean>;
  /** The worn face's circle for the backup (`face-circle-part`), or the name of the part this vessel lacks. */
  readonly circle: () => Promise<FaceCircleRead | { readonly lacks: string }>;
  /** The face's key event log as this vessel's board holds it, inception first; empty where the board holds none. */
  readonly kel: (prefix: string) => Promise<readonly PersonaKelEvent[]>;
}

/** A face's line on this vessel's roster: its place, and the key that names it. */
export type FaceLine = FaceBundleBody["rosterLine"];

/** Where this vessel keeps what a bundle carries: one reading per record. Each secret comes as a fresh copy, and the cut wipes it. */
export interface CutShore {
  /** The records this vessel's carrier table puts in a bundle. */
  carriers(): readonly string[];
  line(face: number): Promise<FaceLine | null>;
  /** The face's root seed, opened under the face's own ward (seat-harness#/the-ward). Null where the root rests with a keeper alone. */
  readonly root: ((face: number) => Promise<Uint8Array>) | null;
  proofKeys(face: number): Promise<readonly { readonly scope: string; readonly secret: Uint8Array }[]>;
  anchors(face: number): Promise<IdentityAnchors | null>;
  petname(face: number): Promise<string | null | undefined>;
  handle(face: number): Promise<string | null | undefined>;
  addressSecret(group: string): Promise<Uint8Array | null>;
  /** The recovery set this face's first enrolment committed, with the prefix it names. */
  recoveryContacts(face: number): Promise<(FaceBundleRecoveryContactSet & { readonly prefix: string }) | null>;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };
type Parts = Partial<Mutable<Omit<FaceBundleBody, "names" | "recoveryContactSet">>> & {
  names: { petname?: string; handle?: string };
  /** The face's recovery-contact-set record as this vessel holds it, with the prefix it names; the key history decides whether it rides. */
  recoveryContactRecord?: FaceBundleRecoveryContactSet & { readonly prefix: string };
};
type Extractor = (line: FaceLine, parts: Parts, shore: CutShore) => Promise<void>;

/** The seed a body carries where its root seals AT THE PŪLAMA: the vessel never holds it, so the keeper writes it in. */
export const ROOT_AT_THE_PULAMA = "0".repeat(64);

/** One extractor per record the table's `bundle` column names: what of that record one face's bundle carries. */
const EXTRACTORS: Readonly<Record<string, Extractor>> = {
  // whole: the face's root, the seed its lineage signs with. Where the root rests with a keeper alone, the body carries a placeholder and
  // the keeper writes the seed in as it seals.
  "persona-root": async ({ handleIndex, verifyingKey }, parts, shore) => {
    const seed = shore.root && await shore.root(handleIndex);
    try { parts.root = { signingKey: seed ? hex(seed) : ROOT_AT_THE_PULAMA, verifyingKey }; } finally { seed?.fill(0); }
  },
  // whole: each proof key this vessel holds for the face, under its scope's own name.
  "face-proof-key": async (line, parts, shore) => {
    const keys = await shore.proofKeys(line.handleIndex);
    try { parts.faceProofKeys = keys.map((k) => ({ scope: k.scope, secret: hex(k.secret) })); }
    finally { for (const k of keys) k.secret.fill(0); }
  },
  // lines: the fixed prefix and the signer's name. The veil tag, the device edge and the key group's ids name
  // one vessel's seat, and stay.
  "anchors": async (line, parts, shore) => {
    const anchors = await shore.anchors(line.handleIndex);
    if (!anchors?.signerDid || !anchors.personaKelPrefix) {
      throw new BackupRefused("face-not-worn", `the face at h${line.handleIndex} holds no anchors on this vessel: it never stood lit here, so nothing wears it`);
    }
    parts.anchors = { signerDid: anchors.signerDid, personaKelPrefix: anchors.personaKelPrefix };
  },
  // lines: the one line that names this face's root.
  "persona-roster": async (line, parts) => { parts.rosterLine = { handleIndex: line.handleIndex, verifyingKey: line.verifyingKey }; },
  // lines: this face's own pet-name.
  "persona-petnames": async (line, parts, shore) => { const petname = await shore.petname(line.handleIndex); if (petname) parts.names.petname = petname; },
  // lines: this face's declared Handle. The seat claim and the chair label name a seat on one node, and stay.
  "persona-declarations": async (line, parts, shore) => { const handle = await shore.handle(line.handleIndex); if (handle) parts.names.handle = handle; },
  // whole: the face's address secret, so the face restored elsewhere derives the catalog document it derives here.
  "face-address-secret": async (line, parts, shore) => {
    const group = (await shore.anchors(line.handleIndex))?.personaGroupId;
    const secret = group ? await shore.addressSecret(group) : null;
    if (!secret) {
      throw new BackupRefused("no-address-secret", `the face at h${line.handleIndex} holds no address secret on this vessel, so a restore could derive no face catalog document; no backup got cut`);
    }
    try { parts.addressSecret = hex(secret); } finally { secret.fill(0); }
  },
  // whole: the recovery contact set this face's typed first enrolment committed. It rides only where the face's key history,
  // as this vessel's board holds it, commits that very set (read after the history below); a record the head does
  // not show stands pending on this vessel and stays.
  "recovery-contact-set": async (line, parts, shore) => {
    const record = await shore.recoveryContacts(line.handleIndex);
    if (record) parts.recoveryContactRecord = record;
  },
};

/** The records this module extracts, for the test that holds them equal to the table's column. */
export const BUNDLE_EXTRACTOR_CARRIERS: readonly string[] = Object.freeze(Object.keys(EXTRACTORS));

/** What a cut answers: the sealed body, and the face it carries. Nothing secret. */
export interface FaceBundleCut {
  readonly sealedBody: Uint8Array;
  readonly face:       { readonly handleIndex: number; readonly verifyingKey: string };
  /** How many of each standing part the body carries, for the command's own words. `people` reads null where the face's names book has not reached this vessel. */
  readonly carries:    { readonly keyEvents: number; readonly faceProofKeys: number; readonly people: number | null; readonly petname: boolean; readonly handle: boolean; readonly recoveryContacts: number };
}

/** A cut's body before it seals: the body itself, the face, and what it carries. */
export interface FaceBundleBodyCut {
  readonly body:    FaceBundleBody;
  readonly face:    FaceBundleCut["face"];
  readonly carries: FaceBundleCut["carries"];
}

/**
 * Cut face `face`'s bundle body and seal it under `bundleKey`. The caller owns the key and zero-fills it.
 * Refuses `BackupRefused` by name; a custody refusal (`CustodyLocked`, `CustodyRecordUnavailable`) passes through.
 */
export async function cutFaceBundle(args: { readonly face: number; readonly bundleKey: Uint8Array; readonly door: BackupDoor | null; readonly shore: CutShore }): Promise<FaceBundleCut> {
  const cut = await cutFaceBundleBody(args);
  const bytes = faceBundleBodyBytes(cut.body);
  try { return { sealedBody: sealFaceBundleBody(bytes, args.bundleKey), face: cut.face, carries: cut.carries }; }
  finally { bytes.fill(0); }
}

/**
 * Cut face `face`'s bundle BODY.
 * Where the shore lends no root, it seals at the pūlama: the body carries `ROOT_AT_THE_PULAMA` where the seed would
 * stand, and the keeper writes the seed in and seals the body under a key this vessel never holds. Refuses as `cutFaceBundle` does.
 */
export async function cutFaceBundleBody(args: { readonly face: number; readonly door: BackupDoor | null; readonly shore: CutShore }): Promise<FaceBundleBodyCut> {
  const { face, door, shore } = args;
  // THE SHADOW, READ ONCE, AT THE ENTRY, and judged before any record opens: a vessel under its own shadow performs
  // no key act, whatever face the cut names. A raise this vessel counts while the cut runs binds its next act.
  const shadowed = door !== null && door.mountFace() !== null ? await door.ownEdgeShadowed() : false;
  if (shadowed) throw new BackupRefused("own-edge-shadowed", "this vessel reads a shadow over its own edge: a cut hands keys beyond the holder, and a vessel under its own shadow performs no key act");

  const line = await shore.line(face);
  if (!line) throw new BackupRefused("face-not-held", `this vessel holds no root at h${face}: a bundle carries a face's root, and only a vessel that holds it cuts one`);
  const worn = door?.mountFace() ?? null;
  if (door === null || worn !== face) {
    throw new BackupRefused("face-not-worn", worn === null
      ? `this vessel's composition mounts no face, so no island counts keys for h${face}: mount it (\`lares wear ${face}\`) on a standing vessel, and cut`
      : `this vessel's composition mounts h${worn}, so its island counts no key for h${face}: mount it (\`lares wear ${face}\`) on a standing vessel, and cut`);
  }

  const parts: Parts = { names: {} };
  for (const record of shore.carriers()) {
    const extract = EXTRACTORS[record];
    if (!extract) throw new Error(`face-bundle-cut: the carrier table puts "${record}" in a bundle and no extractor reads it; no backup got cut`);
    await extract(line, parts, shore);
  }

  // THE KEY HISTORY rides as this vessel's board holds it, and only where it verifies whole from its inception.
  const kel = [...await door.kel(parts.anchors!.personaKelPrefix)];
  const verified = kel.length > 0 && kel[0]!.prefix === parts.anchors!.personaKelPrefix ? await verifyPersonaKelFull(kel) : { ok: false, reason: "the board holds no event under the face's prefix" };
  if (!verified.ok) {
    throw new BackupRefused("key-history-unread", `this vessel's board holds no whole key history for the face at h${face} (${verified.reason ?? "it does not verify"}): a restore checks the root against that history, so no backup got cut`);
  }

  // THE CIRCLE rides whole or the cut refuses: a file without it could bring the root back and never the words.
  const read = await door.circle();
  if ("lacks" in read) throw new BackupRefused("circle-unread", `this vessel holds no ${read.lacks} for h${face}, and a restore could not rejoin the face's circle without it. No backup got cut.`);

  const { circle, people } = read;

  // THE RECOVERY CONTACT SET rides where the history's head commits it, under this face's own prefix.
  const head = kel[kel.length - 1]!;
  const record = parts.recoveryContactRecord;
  const recoveryContactSet: FaceBundleRecoveryContactSet | null = record && record.prefix === parts.anchors!.personaKelPrefix && head.nextRecoverySetHash === record.recoveryContactSetHash
    ? { recoveryContactSetHash: record.recoveryContactSetHash, threshold: record.threshold, recoveryContacts: record.recoveryContacts.map((g) => ({ slot: g.slot, label: g.label, recoveryPubKey: g.recoveryPubKey, confirmPhrase: g.confirmPhrase })) }
    : null;

  const body: FaceBundleBody = {
    root: parts.root!, rosterLine: parts.rosterLine!, anchors: parts.anchors!, kel,
    names: parts.names, faceProofKeys: parts.faceProofKeys ?? [], recoveryContactSet,
    addressSecret: parts.addressSecret!,
    personaGroup: circle,
  };
  return {
    body,
    face: { handleIndex: line.handleIndex, verifyingKey: line.verifyingKey },
    carries: {
      keyEvents: kel.length, faceProofKeys: body.faceProofKeys.length, people,
      petname: body.names.petname !== undefined, handle: body.names.handle !== undefined,
      recoveryContacts: body.recoveryContactSet?.recoveryContacts.length ?? 0,
    },
  };
}
