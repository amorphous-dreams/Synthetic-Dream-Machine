/**
 * verb-gate — THE ONE GATE AHEAD OF A HOUSE'S VERBS: who may reach which verb, read from the faces lit here and no engine. The daemon
 * island stands it over its table, and a vessel over its own, so one ask meets one answer whichever table takes it.
 *
 * THE CONTENT FENCE DENIES BY DEFAULT. A verb runs on the MOUNTED face's resources (its content keys, its provider, mint and ledger, its
 * slot documents and catalog) whichever face's provider cleared the verify, so a presenter that is another face refuses by name before
 * any handler reads. The fence stands before EVERY verb on a table, except the ones `FACE_NEUTRAL_VERBS` names with their reasons.
 *
 * Meme: lar:///ha.ka.ba/lararium/keyhive/verb-gate
 */
import { faceWho } from "@lararium/mesh/face-who";
import { CROSS_FACE_READ_VERBS, CROSS_FACE_TARGET_VERBS } from "@lararium/mesh/cross-face-reach";
import { isPlaceWiki } from "@lararium/mesh/wiki-recipe";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { DAEMON_HAND_ONLY_CODES, LEAVE_FOR_FACE, VerbTable, type VerbFence } from "@lararium/tw5";
import { bareId } from "./bare-id.js";
import { FACE_LANE_VERBS } from "./face-lane.js";

/**
 * THE CONTENT FENCE'S OPEN LIST: the verbs that touch no mounted face's material, so a sibling face's session
 * reaches them. Every other verb on a gated table refuses a presenter that is not the mounted face
 * (`content-mounted-only`); a new verb stands fenced until it joins this list with its one-line reason.
 */
export const FACE_NEUTRAL_VERBS: Readonly<Record<string, string>> = Object.freeze({
  "ddate": "reads the house calendar off the date its arguments name; reads no clock and closes over no face's key, provider, mint or slot document",
  "realm-clock": "reads the realm's public lease slots off the vessel's daemon layer; closes over no face's key, provider, mint or slot document",
  "offer-list": "reads the Nexus's offer table, which every member reads, against house canon; closes over no face's key, provider, mint or slot document",
  "offer-show": "reads one offer of that same table against house canon, under the same reasons",
  "realm-feed": "rolls the presenter's own leaf slot on the vessel's daemon layer, its writer bound to the presenter by the face→leaf bond; closes over no face's key, provider, mint or slot document",
});

/**
 * THE INTENT ENTRIES A LIT SIBLING CLEARS: main's store-door entries that word and read a votum on the session face's own plane,
 * under that face's own atom (`intent-issue`, `intent-show`), and the card's read of that plane (`intent-view`). Where the fence reads a routed entry (one that addresses a wiki,
 * or rides off the local channel: the dispatcher's `admitRouted`), these clear for a lit sibling only while its door stands,
 * so only while its proven planes mount; every other face entry still meets the fence there. A routed entry the fence does not
 * read clears on its session alone, and main binds it to the session's worn face (`worn.ordinal`), never another face.
 */
export const FACE_INTENT_ENTRIES: ReadonlySet<string> = new Set(["intent-issue", "intent-show", "intent-view"]);

/** True for a claim that names a DID or a bare 32-byte key, false for a label that names no face. */
const namesADid = (claim: string): boolean => /^did:/i.test(claim.trim()) || /^[0-9a-f]{64}$/.test(bareId(claim));

/** The faces a gate reads, each by its bare atom key. */
export interface GatedHouse {
  /** The worn face, or null at the veil floor, where the gate checks nothing. */
  readonly worn: { readonly key: string; readonly handleIndex?: number | undefined } | null;
  /** The faces lit beside it, read live. */
  readonly siblings: () => ReadonlyMap<string, { readonly handleIndex?: number | undefined }>;
  /** Whether a face's own intent door stands. */
  readonly intents: (key: string) => boolean;
  /** A face's light that still runs, by its key and by its handle index. */
  readonly light?: (key: string) => Promise<void> | undefined;
  readonly lightOf?: (handleIndex: number) => Promise<void> | undefined;
  /** Why the last light of a face failed here, by its handle index; undefined where none did. */
  readonly refused?: (handleIndex: number) => string | undefined;
  /** Hold what a sibling's verb uses until that verb settles. */
  readonly span?: (key: string, run: () => Promise<Record<string, unknown>>) => Promise<Record<string, unknown>>;
}

/** The face an ask names as its `target`, by handle index, or null where it names none. */
function targetOf(args: unknown): number | null {
  const target = (args as Record<string, unknown> | undefined)?.["target"];
  return typeof target === "number" ? target : typeof target === "string" && /^h?(0|[1-9]\d*)$/.test(target) ? Number(target.replace(/^h/, "")) : null;
}

/** The fence one table stands (`VerbTable.fence`). */
export function verbGate(house: GatedHouse): VerbFence {
  return {
    open: FACE_NEUTRAL_VERBS,
    span: (context, run) => {
      const key = context.presenter === undefined ? undefined : bareId(context.presenter);
      return key === undefined || house.span === undefined || (house.worn && key === bareId(house.worn.key)) ? run() : house.span(key, run);
    },
    // THE FENCE READS A SETTLED HOUSE: an ask from a face still lighting, or one naming such a face as its target, waits on
    // that face's light; the check then reads it lit, or refuses it by what its light said.
    ready: async (_verb, context) => {
      if (context.presenter !== undefined) await house.light?.(bareId(context.presenter));
      const face = targetOf(context.invocation.args);
      if (face !== null) await house.lightOf?.(face);
    },
    check: (verb, context) => {
      const { worn } = house, siblings = house.siblings();
      if (worn === null && siblings.size === 0) return;   // no face stands open here, so no face's words stand behind any verb
      const mine = worn === null ? undefined : bareId(worn.key), key = context.presenter === undefined ? undefined : bareId(context.presenter);
      // A LIT FACE RECEIVES VISITS, AND ONLY READS: a tiddler door or meme verb naming another face as its `target` passes
      // the fence as a designated read to a lit face alone; a write naming another face refuses, and so does a shut target.
      // The visit itself answers from the target's cross-face view (`crossFaceReactor`), which checks again, private first.
      const face = CROSS_FACE_TARGET_VERBS.has(verb) ? targetOf(context.invocation.args) : null;
      if (face !== null) {
        const wears = key === undefined || key === mine ? worn?.handleIndex : siblings.get(key)?.handleIndex;
        if (face !== wears) {
          if (!CROSS_FACE_READ_VERBS.has(verb)) throw new VerbRefusal("cross-face-write-refused", `cross-face-write-refused: ${verb} names ${faceWho(face)}; a write through a target flag stays with the face it wears, and nothing moved; a put names the face's own realm, under its pet name, in its address (\`<realm>:lar:///<path>\`) and leaves the record in that face's working layer at once, a delete there removes it from that layer the same way, a rename there moves it inside that layer, and any other write there needs that face worn (\`lares wear <n>\`).`);
          const lit = face === worn?.handleIndex || [...siblings.values()].some((f) => f.handleIndex === face);
          const failed = lit ? undefined : house.refused?.(face);
          if (failed !== undefined) throw new VerbRefusal("face-light-refused", `face-light-refused: ${verb} — ${faceWho(face)} did not light on this house (${failed}), so nothing ran.`);
          if (!lit) throw new VerbRefusal("face-not-open", `face-not-open: ${verb} — ${faceWho(face)} stands shut on this island; a visit reads a lit face alone, and nothing ran.`);
        }
      }
      // The vessel's own channel pushes its surfaces under labels (`persona`, `disk-projector`…) that name no face: such a
      // call passes the fence and meets every cap check as the stranger it reads as. Any claim naming a DID other than the
      // mounted face's, a label off the channel (a synced summons), and a call naming no presenter refuse.
      if (context.local === true && context.presenter !== undefined && !namesADid(context.presenter)) return;
      // EACH HAT REACHED BY NAME: a lane verb from the vessel's own channel passes to its face lane (`face-lane`), which runs
      // it as the mount, on a lit sibling's own lane, or refuses a shut face `face-not-open`. A synced claim still refuses.
      // Only a DID naming one of this island's own faces (the mount, or a face joined beside it) reaches the lane: a
      // stranger's DID names no face here, so it meets the fence below and refuses `content-mounted-only`.
      // A sibling's DID reaches its lane only on a session the vessel's door bound (`invocation.face`): a one-shot with no bound
      // session never admits as a face other than the mount (Sol 407c H4).
      // EACH ACT MEETS THE FENCE BY ITS OWN NAME: a `call` passes as an envelope, and every verb it runs comes off this
      // same table (`VerbTable.get`), which asks this check again under that verb. An act outside the lane refuses there.
      if (context.local === true && key !== undefined
        // A `call` reads which act its word names (`wiki-carriers`) before that act runs, and a `:visit` asks each wiki its half
        // (`wiki-visited`), so both pass as the call did; each wiki's own grant then answers for the face that asks.
        && (verb === "call" || verb === "wiki-carriers" || verb === "wiki-visited" || verb === LEAVE_FOR_FACE || FACE_LANE_VERBS.has(verb))
        && (key === mine
          || (siblings.has(key) && (context.invocation as { face?: unknown } | undefined)?.face !== undefined))) return;
      // WHERE NO FACE STANDS MOUNTED, every verb of this table runs for the face that asks, so its bound session reaches them all. The
      // place's own key reads a wiki the place holds, and nothing else.
      if (worn === null && context.local === true && key !== undefined) {
        if (siblings.has(key) && (context.invocation as { face?: unknown } | undefined)?.face !== undefined) return;
        const at = (context.invocation.args as Record<string, unknown> | undefined)?.["recipe"];
        if (CROSS_FACE_READ_VERBS.has(verb) && typeof at === "string" && isPlaceWiki(at)) return;
      }
      // A LIT SIBLING WORDS AND READS ITS OWN VOTA: main's entries that issue and show a votum run as the session's face, over
      // that face's own proven plane and under its own atom. Where the fence reads the entry (a routed entry that addresses a
      // wiki or rides off the local channel), it clears for a sibling whose door stands (its planes mounted); an entry the fence
      // never reads binds in main to the session's worn face alone (`worn.ordinal`), so it reaches no other face's plane.
      if (context.local === true && key !== undefined && FACE_INTENT_ENTRIES.has(verb)
        && siblings.has(key) && house.intents(key)) return;
      // Only the vessel's own channel or a person's surface act wears the mounted face: an unsigned synced claim that
      // names the mounted atom stays a claim and refuses like any other.
      if (context.local !== true || key === undefined || key !== mine) {
        throw new VerbRefusal("content-mounted-only", `[daemon] ${verb}: this verb runs on the mounted face's content keys, mint and documents; a presenter that is not the mounted face holds none here.`);
      }
    },
  };
}

/** THE GATE WITH NO TABLE BEHIND IT, for a door that hands each admitted verb on: the hand codes, then the fence (`settled`, `admitRouted`). */
export function gateOf(house: GatedHouse): Pick<VerbTable, "settled" | "admitRouted"> {
  const gate = new VerbTable();
  gate.handOnly(DAEMON_HAND_ONLY_CODES);
  gate.fence(verbGate(house));
  return gate;
}
