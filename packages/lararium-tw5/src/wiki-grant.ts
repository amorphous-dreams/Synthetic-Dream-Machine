/**
 * wiki-grant — THE GRANT THAT CROSSES TO A WIKI'S OWN ISLAND, computed.
 *
 * The daemon wiki decides who may act, and the wiki's own island runs the act. `wikiGrantOf` stands on the daemon's side. It starts
 * from the place: the place's verifier answers for each bag of the wiki's stack. One seat then lays its own answers above: a worn face,
 * beside its Kahu facts and the session's seat; with no face the Anon floor asks as the place. `wiki-granted-verbs` serves under the whole on the wiki island's side. Both vessels run this road.
 */
import type { WikiGrant, WikiGrantBags, WikiGrantFace, WikiGrantVerdict } from "@lararium/mesh/island-protocol";
import { isHouseCanonBag, type KahuReachSource } from "@lararium/mesh/kahu-canon-reach";
import { VerbRefusal } from "@lararium/mesh/verb-refusal";
import { hatWikiId, recipeFloorStack, wikiCanonOf, type WikiRecipe } from "@lararium/mesh/wiki-recipe";
import type { VerbContext } from "./verb-dispatcher.js";

type Cap = VerbContext["cap"];

/** The worn face as the daemon hands it: its bound cap, the mark that face's reach holds on the daemon's own Repo (`repoReach` by its atom key, null where
 *  none stands), and whether it stands locked. */
export interface WikiGrantFaceInput extends Pick<VerbContext, "worn"> {
  readonly group: string;
  readonly under: string | null;
  readonly locked: boolean;
  readonly presenter: string;
  readonly cap: Cap;
  readonly kahuReach?: KahuReachSource;
}

/** The wiki a grant opens: its slug, the bag a read gates on where no write layer stands, and every bag the grant asks about. */
export interface WikiGround { readonly wiki: string; readonly gate: string; readonly stack: readonly string[] }

/** The ground of a wiki that mounts by a recipe. A wiki no recipe names hands its own. */
export const groundOfRecipe = (recipe: WikiRecipe): WikiGround =>
  ({ wiki: recipe.wikiSlug, gate: wikiCanonOf(recipe), stack: recipeFloorStack(recipe) });

/** What a grant reads of an ask: who presents, over which cap and channel, and the act a refusal names. A page's port asks with no verb. */
export type WikiGrantAsk = Pick<VerbContext, "presenter" | "cap" | "local" | "worn" | "asker"> & { readonly invocation: Pick<VerbContext["invocation"], "action"> };

export interface WikiGrantInput extends Pick<VerbContext, "asker"> {
  readonly ground: WikiGround;
  /** The unworn hat whose own daemon wiki the grant opens; its island alone serves under it. */
  readonly hat?: string;
  /** The place's key, and the daemon's own answers where no worn face speaks: a bag a face holds answers no here. */
  readonly place: { readonly key: string; readonly cap: Cap };
  /** The face the verb is asked under. Absent, the grant holds the place's reach alone. */
  readonly face?: WikiGrantFaceInput;
  readonly faceRealms?: Readonly<Record<string, string>>;
  readonly realmLabels?: WikiGrant["realmLabels"];
}

const wordsOf = (fault: unknown): string => (fault instanceof Error ? fault.message : String(fault));

/** One bag's answer. A bag whose cap has not minted yet answers a second ask, as the door's own reach asks; a fault crosses as a fault.
 *  A dispatcher that holds no verifier answers every ask yes (`no-verifier`), and no such yes crosses: it names nobody's reach. */
async function verdictOf(cap: Cap, access: "read" | "admin", bag: string): Promise<WikiGrantVerdict> {
  try {
    const proof = await cap(access, bag);
    if (proof.ok && proof.reason === "no-verifier") return { ok: false, reason: "no verifier stands to answer for this bag" };
    return !proof.ok && proof.kind === "bag-not-registered" ? await cap(access, bag) : proof;
  } catch (fault) { return { ok: false, fault: true, reason: wordsOf(fault) }; }
}

async function bagsOf(cap: Cap, stack: readonly string[]): Promise<WikiGrantBags> {
  return Object.fromEntries(await Promise.all(stack.map(async (bag) => {
    const [read, admin] = await Promise.all([verdictOf(cap, "read", bag), verdictOf(cap, "admin", bag)]);
    return [bag, { read, admin }] as const;
  })));
}

/** The layer a worn face adds. A face that stands locked, or gives its reach under no standing mark, refuses the verb asked under it. */
async function faceLayer(face: WikiGrantFaceInput, wiki: string, stack: readonly string[]): Promise<WikiGrantFace> {
  if (face.locked) throw new VerbRefusal("face-locked", `face-locked: the face asking for wiki "${wiki}" stands locked, so it grants nothing; open it with \`lares wear\``);
  const { group, under, kahuReach, worn } = face;
  if (under === null) throw new VerbRefusal("wiki-grant-unread", `wiki-grant-unread: no reach stands under the worn face yet, so it grants nothing in wiki "${wiki}"; ask again once it stands`);
  const bags = await bagsOf(face.cap, stack);
  // The predicate reads its facts for house canon alone. A source that faults names its fault, never a stranger.
  const kahu = kahuReach && stack.some((bag) => isHouseCanonBag(bag))
    ? await Promise.resolve().then(kahuReach).then((facts) => facts && { ...facts, acts: [...facts.acts] }, (fault: unknown) => ({ fault: wordsOf(fault) }))
    : null;
  return { group, under, bags, kahu, ...(worn?.presenter !== undefined ? { worn } : {}) };
}

/** The island a grant runs in, by the id its pool holds it under: a hat's own, or the wiki's. */
export const islandOfGrant = ({ wiki, hat }: Pick<WikiGrant, "wiki" | "hat">): string => (hat === undefined ? wiki : hatWikiId(hat));

/** The grant for one asker in one wiki: the place's reach over the wiki's stack, and above it the worn face's. */
export async function wikiGrantOf(input: WikiGrantInput): Promise<WikiGrant> {
  const { ground: { wiki, gate, stack }, hat, place, asker, faceRealms, realmLabels } = input;
  const face = input.face ? await faceLayer(input.face, wiki, stack) : undefined;
  return {
    wiki, gate, ...(hat === undefined ? {} : { hat }),
    place: { key: place.key, bags: await bagsOf(place.cap, stack) },
    ...(face ? { face } : {}),
    presenter: input.face?.presenter ?? place.key,
    ...(asker ? { asker } : {}),
    ...(faceRealms ? { faceRealms } : {}),
    ...(realmLabels ? { realmLabels } : {}),
  };
}
