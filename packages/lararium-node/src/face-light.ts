/**
 * face-light — THE LIGHT WATCH, the vessel's half of each face's lifecycle over its custody.
 *
 * The watch sends messages to the face actors (`face-lifecycle`) and never waits on a face's work. On every custody event it reads
 * the served set: a lit face the lit set left out closes; one whose custody opening moved closes and lights again (one mailbox, so
 * the relight always lands under a fresh opening); a served face that stands dark lights, unless its pūlama closes it. A pūlama's
 * `closing` closes the face, its saves draining under its standing session, before the vessel answers `face.closed`.
 * Meme: lar:///ha.ka.ba/lararium/mesh/sealed-store#/the-lit-set
 */
import { faceWho } from "@lararium/mesh/face-who";
import type { FaceLives } from "@lararium/mesh/face-lifecycle";
import { unlitServedFaces } from "@lararium/mesh/joined-face-auth";

/** What the watch reads and asks of the vessel and its custody. */
export interface FaceLightPorts {
  readonly faceLife: Pick<FaceLives, "lit" | "close" | "custodyOf" | "state">;
  /** The ordinals the custody serves now (the lit set); a fault skips this sweep. */
  readonly served: () => Promise<number[]>;
  /** The custody ids the pūlama names closing now. */
  readonly closingAtSource: () => readonly string[];
  /** A face's custody id, kept from its light past its dark. */
  readonly custodyIdOf: (ordinal: number) => string | undefined;
  /** The ordinal whose kept custody id names `custodyId`, or undefined. */
  readonly ordinalOf?: (custodyId: string) => number | undefined;
  /** The custody opening a face stands under now, or null. */
  readonly custodyOpeningNow: (ordinal: number) => string | null;
  /** One face's standing at its custody, by ordinal or custody id; null where none reads. */
  readonly faceStanding: (face: { readonly ordinal: number } | { readonly custodyId: string }) => Promise<{ readonly ordinal: number; readonly custodyId: string; readonly unlocked: boolean } | null>;
  /** The second phase: this vessel's face actor reached closed; the pūlama locks once every session it told answered. */
  readonly faceClosed?: (custodyId: string, opening: string | null) => Promise<void>;
  readonly lightFace: (ordinal: number) => Promise<void>;
  readonly log: (line: string) => void;
}

/**
 * THE ISLAND'S FIRST OPEN ADOPTS A FACE IT LIT before any await: a pūlama's close landing in the custody read's gap finds the
 * actor (and closes it); the custody opening lands as its read does.
 */
export async function adoptFirstLit(faceLife: Pick<FaceLives, "adopt" | "noteCustody">, ordinal: number, atomKey: string | null, noteCustody: (ordinal: number) => Promise<string | null>): Promise<void> {
  faceLife.adopt(ordinal, { atomKey, custody: null });
  faceLife.noteCustody(ordinal, await noteCustody(ordinal));
}

/** One face an open of the island composed with: its ordinal, its atom key and the opening it stood lit under. */
export interface ComposedFace { readonly ordinal: number; readonly atomKey: string; readonly opening: string }

/**
 * THE ISLAND'S REFUSAL OF A MANIFEST FACE REACHES THAT FACE'S OWN LIFE (`daemon:face-settled`, op `composed`): the island
 * names the face by its atom key, and this maps it to the ordinal that open composed, under the opening it composed. A key the
 * open never carried changes nothing; a face that closed and lit again since lives under another opening, and its actor
 * hears nothing (`composeRefused`).
 */
export function composeRefusalHearing(manifest: readonly ComposedFace[], faceLife: Pick<FaceLives, "composeRefused">): (atomKey: string, reason: string) => void {
  const bare = (key: string): string => key.toLowerCase().replace(/^0x/, "");
  return (atomKey, reason) => {
    for (const face of manifest) if (bare(face.atomKey) === bare(atomKey)) faceLife.composeRefused(face.ordinal, reason, { opening: face.opening });
  };
}

/**
 * A FACE'S WAITING SAVES AT ITS TEARDOWN. A face that closed drained first, so what its documents still carry leaves memory
 * (`forget`). A face the island REFUSED never held a seat to drain under: nothing forgets its saves. They wait in memory as
 * plain Automerge bytes behind the face gate, unwritten (`keep`, which records each document's actor before it leaves the
 * Repo's cache), until the seat its next light stands books and seals them (`composeSealedRest.rebook`). Answers how many
 * dropped and how many stay held.
 */
export function settleFaceSaves(owned: readonly string[], why: "refused" | undefined, rest: { readonly forget: (documentIds: readonly string[]) => number; readonly keep: (documentIds: readonly string[]) => number }): { readonly dropped: number; readonly held: number } {
  if (why === "refused") return { dropped: 0, held: rest.keep(owned) };
  return { dropped: rest.forget(owned), held: 0 };
}

export interface FaceLight {
  /** Read the served set once and send each face its message. */
  sweep(): Promise<void>;
  /** A pūlama asks a lit face to close: close it through its actor, then answer `face.closed`. */
  closing(custodyId: string, opening: string | null): Promise<void>;
}

const why = (e: unknown): string => e instanceof Error ? e.message : String(e);

/**
 * Whether the custody opening a face lives under came AFTER `asked` (the opening a pūlama's close names): both read
 * `<boot nonce>:<n>` from one holder, so the same nonce orders them by `n`. Anything else reads not-newer.
 */
export function openingNewer(lives: string, asked: string): boolean {
  const at = (o: string): { nonce: string; n: number } | null => {
    const cut = o.lastIndexOf(":");
    const n = Number(o.slice(cut + 1));
    return cut > 0 && Number.isSafeInteger(n) ? { nonce: o.slice(0, cut), n } : null;
  };
  const a = at(lives), b = at(asked);
  return a !== null && b !== null && a.nonce === b.nonce && a.n > b.n;
}

export function faceLight(ports: FaceLightPorts): FaceLight {
  const { faceLife } = ports;
  return {
    async sweep() {
      let served: number[];
      try { served = await ports.served(); } catch { return; }
      const closingAtSource = new Set(ports.closingAtSource());
      for (const ordinal of faceLife.lit()) {
        if (!served.includes(ordinal)) { void faceLife.close(ordinal, "the lit set left it").catch(() => {}); continue; }
        const at = faceLife.custodyOf(ordinal), now = ports.custodyOpeningNow(ordinal);
        if (at !== null && now !== null && now !== at) {
          void faceLife.close(ordinal, "its custody opening moved").catch(() => {});
          void ports.lightFace(ordinal);
        }
      }
      for (const ordinal of unlitServedFaces(served, null, new Set(faceLife.lit()))) {
        const custodyId = ports.custodyIdOf(ordinal);
        if (custodyId !== undefined && closingAtSource.has(custodyId)) continue;
        if (faceLife.state(ordinal).kind !== "dark") continue;
        void ports.lightFace(ordinal).catch((e: unknown) => ports.log(`[lit-set] the served face ${faceWho(ordinal)} did not light: ${why(e)}`));
      }
    },
    async closing(custodyId, opening) {
      // THE FACE BY ITS KEPT CUSTODY ID FIRST, then the custody's read. A read that faults answers nothing: no `face.closed`
      // lands for a face this vessel could not name, so the key never locks over a life it may still hold.
      const ordinal = ports.ordinalOf?.(custodyId) ?? (await ports.faceStanding({ custodyId }))?.ordinal ?? null;
      if (ordinal !== null) {
        // A LIFE UNDER A LATER OPENING answers nothing: the close names a life other than the one this vessel holds, and its answer could
        // lock the key under the life it does. A life under the named opening, an earlier one or one unread closes whole.
        const lives = faceLife.custodyOf(ordinal);
        if (lives !== null && opening !== null && openingNewer(lives, opening)) {
          ports.log(`[lit-set] the pūlama's close of ${faceWho(ordinal)} names an opening before the one it lives under; no face.closed answers`);
          return;
        }
        // A drain that faults rejects here: the vessel answers no `face.closed`, so the key never locks over unsealed saves.
        await faceLife.close(ordinal, "the pūlama closes it");
      }
      await ports.faceClosed?.(custodyId, opening);
    },
  };
}
