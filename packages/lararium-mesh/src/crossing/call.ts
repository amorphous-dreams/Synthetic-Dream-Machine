/**
 * crossing/call: ONE WIKI SAVES INTO ANOTHER BY A CALL, and hears the answer. A page, a terminal and a node's wiki speak the same words: the
 * put or delete card, the page's address, the whole tiddler, and the heads its reading stood at. The wiki the address names lands the
 * write at those heads, so its own store finds what moved and merges; nobody weighs two versions on the way.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * TIDDLYWIKIS TRADE WHOLE TIDDLERS (lar:///ha.ka.ba/course/one-channel-between-wikis): the writer's heads ride along as the only extra. Two
 * wikis sync by Automerge only where they share a bag on purpose.
 *
 * SENT TWICE, IT LANDS ONCE: `once` names this one save, the far change carries that word, and a second sending meets it there.
 *
 * DAM: pure. No clock, no wiki, no wire; the vessel that sends hands these words to its own door.
 */

/** What a call answers: the act's own answer, or a refusal by code with its words and its cure. */
export type CrossingAnswer =
  | { readonly status: "answered"; readonly answer: Record<string, unknown> }
  | { readonly status: "refused"; readonly reason: string; readonly detail?: string; readonly cure?: string };

/** The words of one call: the card's word and its named arguments. */
export interface CrossingCall { readonly word: "put" | "delete" | "rename"; readonly params: Readonly<Record<string, string>> }

/** Iris-Sprite's domain: the door a wiki hands its calls to; whatever stands behind it answers. */
export type CrossingDoor = (word: string, params: Readonly<Record<string, string>>) => Promise<CrossingAnswer>;

type Fields = Readonly<Record<string, string>>;

/** The reading a hand's save stands on: the heads its wiki stood at, or `after`, the word of the hand's own save just before, whose heads it never heard. */
export type Began = { readonly heads: readonly string[] } | { readonly after: string };
/** A page as a hand left it: its whole address, its whole tiddler, the word that names this one save, and the reading it stands on. */
export interface FarSave { readonly address: string; readonly once?: string; readonly fields: Fields; readonly began?: Began }

/** How the doors spell the heads of a reading. */
export const HEADS_WORD = "heads:";
export const baseWord = (heads: readonly string[]): string => `${HEADS_WORD}${heads.join(",")}`;
const beganWord = (began: Began): string => "after" in began ? `once:${began.after}` : baseWord(began.heads);

/** Iris-Sprite's domain: the call that carries a hand's save across, the tiddler whole. A page the hand never read lands only where none stands.
 *  It names no hand: a person signs by another id in each wiki, and this wiki's own id beside a far page would join the two. The far door signs. */
export const saveCall = ({ address, once, fields: { title: _address, modifier: _here, creator: _made, text, ...fields }, began }: FarSave): CrossingCall =>
  ({ word: "put", params: { title: address, ...(text === undefined ? {} : { text }), fields: JSON.stringify(fields), ...(began ? { whole: "true", base: beganWord(began) } : { create: "true" }), ...(once === undefined ? {} : { once }) } });

/** The fields a call lays, its text among them. */
export const wordsOf = ({ params: { text, fields } }: CrossingCall): Record<string, string> =>
  ({ ...(fields === undefined ? {} : JSON.parse(fields) as Record<string, string>), ...(text === undefined ? {} : { text }) });

/**
 * Iris-Sprite's domain: the call that takes a far page away as TiddlyWiki's own delete does, or hides it (`kapae`), from the reading it began at.
 * A hand that deletes a page means the page with its sections, so the call names the family; a page without sections reads that as nothing.
 */
export const leaveCall = (address: string, began?: Began, way?: "kapae", once?: string): CrossingCall =>
  ({ word: "delete", params: { title: address, family: "true", ...(began === undefined ? {} : { base: beganWord(began) }), ...(way === undefined ? {} : { way }), ...(once === undefined ? {} : { once }) } });

/** Iris-Sprite's domain: the call that asks a far wiki to rename its own page, as that wiki does at home: its links and the page's sections follow, and a forwarder stays. */
export const renameCall = (address: string, to: string, once: string): CrossingCall => ({ word: "rename", params: { title: address, to, once } });

/**
 * THE WORDS EACH CALL ABOVE CARRIES FOR THE FAR STORE, never for a reader: which save this is, which reading it stands on, and that it names the
 * whole. A person's house runs new code beside canon it accepted before, so a card may stand older than the calls written here. The door
 * takes these words whatever that card says (`modules/call.ts`, `bindCall`), and any other word a card lacks still refuses by name.
 * `way` stays off this list: it carries a person's choice, hide or delete, so a card that never learned it refuses out loud.
 */
export const CROSSING_MARKS: Readonly<Record<CrossingCall["word"], readonly string[]>> = {
  put: ["whole", "base", "once"], delete: ["family", "base", "once"], rename: ["once"],
};

/** Whether the words stand in the far wiki for good, so their writer may let its own copy go: a landing, or words already there, at rest. */
export const landed = (said: CrossingAnswer): boolean => said.status === "answered" && said.answer["rested"] !== false
  && ["put", "noop", "removed", "absent", "renamed"].includes(String(said.answer["decision"]));
