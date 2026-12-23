/**
 * address-doors — THE SAME ADDRESSES AT EVERY DOOR (kina/the-house-speaks-part-of-the-address). One table: each word, the place and
 * the title it names, or the refusal it earns. Each door's own test reads this table and must agree: the parser
 * (`address-doors.test.ts`), the CLI and the stood-down reader (`lares-cli`), the glass (`lararium-web`), the wikitext
 * functions (`lararium-tw5`). A new form of address joins here once, and every door answers for it.
 */
export interface AddressAtDoors { readonly word: string; readonly place: { readonly realm: string | null; readonly who: string | null; readonly wiki: string | null }; readonly title: string }

const at = (word: string, title: string, place: Partial<AddressAtDoors["place"]> = {}): AddressAtDoors => ({ word, title, place: { realm: null, who: null, wiki: null, ...place } });

export const ADDRESSES: readonly AddressAtDoors[] = [
  at("lar:///ha.ka.ba/notes", "lar:///ha.ka.ba/notes"),
  at("lar:///engine.record.reads", "lar:///engine.record.reads"),
  at("lar:///notes/x", "lar:///notes/x"),
  at("lar:///two.terms/x", "lar:///two.terms/x"),
  at("lar:///a.b.c.d/x", "lar:///a.b.c.d/x"),
  at("lar://forge/ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { wiki: "forge" }),
  at("lar://default/ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { wiki: "default" }),
  at("lar://kahu@/ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { who: "kahu" }),
  at("lar://kahu@forge/ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { who: "kahu", wiki: "forge" }),
  at("elyncia:lar:///ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { realm: "elyncia" }),
  at("elyncia:lar://kahu@forge/ha.ka.ba/notes", "lar:///ha.ka.ba/notes", { realm: "elyncia", who: "kahu", wiki: "forge" }),
];

/** Words that read as an address and refuse, each by the parser's own name for why. */
export const REFUSED: readonly (readonly [word: string, refusal: string])[] = [
  ["lar://my.wiki/ha.ka.ba/x", "dotted-slug"], ["lar:lar:///ha.ka.ba/x", "owner-lar"], ["a:b:lar:///ha.ka.ba/x", "stacked-prefix"],
  ["lar://@/ha.ka.ba/x", "who-malformed"], ["lar://forge/ha.ka.ba//x", "empty-segment"], ["lar://forge/ha.ka.ba/../x", "dot-segment"], ["lar://forge/Bad..Root/x", "no-bearing-root"],
];

/** Words that name no address: a plain title at every door. */
export const PLAIN: readonly string[] = ["Room 4", "$:/config/x", "https://example.test/"];
