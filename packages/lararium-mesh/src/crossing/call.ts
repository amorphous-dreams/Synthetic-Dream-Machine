/**
 * crossing/call: ONE WIKI SAVES INTO ANOTHER BY A CALL, and hears the answer. A page, a terminal and a node's wiki speak the same words: the
 * put or delete card, the page's address, the fields a hand moved, and the heads its reading stood at. The wiki the address names lands
 * the write at those heads, so its own store merges and nobody weighs two versions on the way.
 *
 * IRIS-SPRITE'S DOMAIN (lar:///ha.ka.ba/shrine/sprite/iris): messages passed between causal islands, or to and from the whole causal
 * island of the Lararium.
 *
 * WHAT CROSSES READS AS A HAND'S EDIT: the fields that moved since the copy the hand saw, and the names of those that left. A field another
 * hand changed meanwhile never rides back as it stood.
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
export interface CrossingCall { readonly word: "put" | "delete"; readonly params: Readonly<Record<string, string>> }

/** Iris-Sprite's domain: the door a wiki hands its calls to; whatever stands behind it answers. */
export type CrossingDoor = (word: string, params: Readonly<Record<string, string>>) => Promise<CrossingAnswer>;

type Fields = Readonly<Record<string, string>>;

/** A page as a hand left it: its whole address, its fields now, the word that names this one save, and the copy the hand began
 * from: with the heads that copy stood at, or `after`, the word of the hand's own save just before, whose heads it never heard. */
export interface FarSave { readonly address: string; readonly once?: string; readonly fields: Fields; readonly began?: Began }
export type Began = { readonly fields: Fields } & ({ readonly heads: readonly string[] } | { readonly after: string });

/** How the doors spell the heads of a reading. */
export const HEADS_WORD = "heads:";
export const baseWord = (heads: readonly string[]): string => `${HEADS_WORD}${heads.join(",")}`;
const beganWord = (began: Began): string => "after" in began ? `once:${began.after}` : baseWord(began.heads);
/** What a landing writes for itself: a page's own stamps never cross. */
const STAMPS: ReadonlySet<string> = new Set(["title", "created", "creator", "modified", "modifier", "bag", "revision"]);
const words = (fields: Fields): Record<string, string> => Object.fromEntries(Object.entries(fields).filter(([name]) => !STAMPS.has(name)));

/** Iris-Sprite's domain: the call that carries a hand's save across, or null where the hand moved nothing. A page the hand never read goes whole, made only where none stands. */
export function saveCall({ address, once, fields, began }: FarSave): CrossingCall | null {
  const now = words(fields), before = words(began?.fields ?? {});
  const moved = Object.entries(now).filter(([name, value]) => before[name] !== value), left = Object.keys(before).filter((name) => !Object.hasOwn(now, name));
  if (began && moved.length === 0 && left.length === 0) return null;
  const { text, ...rest } = Object.fromEntries(moved) as Record<string, string>;
  return { word: "put", params: { title: address, ...(text === undefined ? {} : { text }), ...(Object.keys(rest).length === 0 ? {} : { fields: JSON.stringify(rest) }),
    ...(left.length === 0 ? {} : { unset: left.join(" ") }), ...(began ? { base: beganWord(began) } : { create: "true" }), ...(once === undefined ? {} : { once }) } };
}

/** The fields a call lays, its text among them. */
export const wordsOf = ({ params: { text, fields } }: CrossingCall): Record<string, string> =>
  ({ ...(fields === undefined ? {} : JSON.parse(fields) as Record<string, string>), ...(text === undefined ? {} : { text }) });

/** Iris-Sprite's domain: the call that takes a far page away as TiddlyWiki's own delete does, or hides it (`kapae`), from the reading it began at. */
export const leaveCall = (address: string, stood?: readonly string[] | { readonly after: string }, way?: "kapae", once?: string): CrossingCall =>
  ({ word: "delete", params: { title: address, ...(stood === undefined ? {} : { base: "after" in stood ? `once:${stood.after}` : baseWord(stood) }), ...(way === undefined ? {} : { way }), ...(once === undefined ? {} : { once }) } });

/** Whether the words stand in the far wiki for good, so their writer may let its own copy go: a landing, or words already there, at rest. */
export const landed = (said: CrossingAnswer): boolean => said.status === "answered" && said.answer["rested"] !== false
  && ["put", "noop", "removed", "absent"].includes(String(said.answer["decision"]));
