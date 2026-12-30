/**
 * page-wiki-mount — THE VESSEL HANDS A PAGE ITS OWN WIKI: the worn face's daemon wiki, mounted in the page's own body.
 *
 * One session holds one page wiki. The vessel names the wiki's documents (its layers by the binding, its canon by the face), resolves
 * them into one surface recipe, and mounts that recipe on the pool with the page as the island's body. The page then opens those
 * documents and no other, and holds no key. A session that ends has lost its page, so its body
 * ends first and no close waits on a page that cannot answer; what the page sent before it left rests in the vessel already.
 *
 * Meme: lar:///ha.ka.ba/lararium/browser/page-island
 */
import { grantedReads, resolveSlotDocs, type BindingResolver, type GrantedVerbRoad, type SlotBindings } from "@lararium/tw5";
import { resolveSurfaceRecipe, type SurfaceRecipe, type SurfaceRecipeInput } from "@lararium/mesh/surface-recipe-door";
import { wikiBagUri, wikiCanonOf, type SlotUri } from "@lararium/mesh/wiki-recipe";
import type { BrowserVesselIslandPool } from "./browser-vessel-island-pool.js";
import { pageIslandBody, type PageIslandBody } from "./page-island.js";

/** What the vessel reads for one page's wiki: a face's daemon wiki, or the herm where no face stands open. */
export interface PageWikiFace {
  /** The wiki's own word. */
  readonly slug: string;
  /** The layers a place holds for a wiki every face shares (the herm); absent, the face's binding names them. */
  readonly layers?: () => Promise<SlotBindings>;
  /** The id its daemon wiki binds under (`daemon` for the booted face, the hat's own id for one lit beside it). */
  readonly wiki: string;
  /** The address the wiki's bindings key on. */
  readonly wikiUrl: string;
  /** The document of the face's own plane: the pool keys on it, and the page never opens it. */
  readonly facePlane: string;
  /** The face's daemon canon, where the vessel holds it; a face lit beside the booted one names its own through its binding. */
  readonly canon: { readonly bag: string; readonly url: string } | null;
  /** One record of the recipe planes, by the face's own catalog. */
  readonly read: SurfaceRecipeInput["planes"]["read"];
}

export interface PageWikiPorts {
  /** The vessel's Repo, whose grants and calls each page's wiki asks by. */
  readonly repo: object;
  readonly binding: BindingResolver;
  readonly pool: () => Pick<BrowserVesselIslandPool, "mountSurface" | "closeSession" | "placeWikiVerb" | "has">;
  readonly floorDocument: string;
  readonly floorCid: (slug: string) => Promise<string | null | undefined>;
  readonly plugins: (island: string) => SurfaceRecipeInput["plugins"];
}

/** Why a page got no wiki of its own, by name. */
export class PageWikiRefused extends Error {
  override readonly name = "PageWikiRefused";
  constructor(readonly refusal: string, detail: string) { super(`${refusal}: ${detail}`); }
}

/** What one face's page mounts: its layers, its canon and the floor, nothing the page may not open, and whom the face signs as there. */
export async function pageWikiMount(ports: PageWikiPorts, face: PageWikiFace): Promise<{ readonly recipe: SurfaceRecipe; readonly userId?: string }> {
  const { personalUrl, workingUrl, userId, hat } = await (face.layers?.() ?? resolveSlotDocs(ports.binding, { wikiSlug: face.wiki, wikiUrl: face.wikiUrl }));
  const layers: Record<string, string | null> = { personal: personalUrl, working: workingUrl };
  // A PAGE WITH NO WORKING LAYER SAVES NOWHERE, so it stands no wiki at all.
  if (workingUrl === null) throw new PageWikiRefused("working-layer-absent", `this vessel holds no working layer of ${face.slug} for this page yet`);
  const canon = hat?.canonBag && hat.canonUrl ? { bag: hat.canonBag, url: hat.canonUrl } : face.canon;
  if (canon === null) throw new PageWikiRefused("canon-absent", `the canon of ${face.slug} stands nowhere here yet`);
  const floorCid = await ports.floorCid(face.slug);
  const verdict = await resolveSurfaceRecipe({
    wikiSlug: face.slug, profile: "face",
    recipe: { wikiSlug: face.slug, ...(canon.bag === wikiCanonOf({ wikiSlug: face.slug }) ? {} : { canonBag: canon.bag as SlotUri, withheld: [wikiBagUri(face.slug)] }) },
    planes: {
      floorDocument: ports.floorDocument,
      read: (plane, title) => plane === "catalog" && title === canon.bag ? { tiddler: { title, text: canon.url } } as unknown as ReturnType<PageWikiFace["read"]> : face.read(plane, title),
    },
    // THE VESSEL'S OWN BAG STAYS THE VESSEL'S: its document carries floor accepts and seats, which no page opens.
    mayRead: () => true,
    face: { facePlaneId: face.facePlane, planes: [], slotDocument: (_wiki, kind) => layers[kind] ?? null },
    plugins: ports.plugins(face.wiki),
    ...(floorCid ? { floorCid } : {}),
  });
  if (!verdict.ok) throw new PageWikiRefused(verdict.refusal, verdict.detail);
  return { recipe: verdict.recipe, ...(userId ? { userId } : {}) };
}

/** Every page wiki this vessel stands, one per session. */
export function standPageWikis(ports: PageWikiPorts) {
  const standing = new Map<string, PageIslandBody>();
  /** Each stand of a session takes the next generation, so a page that asks again never meets its own earlier wiki. */
  const generations = new Map<string, number>();
  const left = new Set<string>();
  /** Where each session's wiki stands on the pool, once its engine answers. */
  const mounted = new Map<string, { readonly key: string; readonly generation: number }>();
  return {
    /** Mount this session's wiki in the page behind `port`; resolves once the page's engine stands, or rejects by name and frees the port. */
    async stand(session: string, face: PageWikiFace, port: MessagePort): Promise<void> {
      const body = pageIslandBody(port, ports.repo);
      try {
        if (left.has(session)) throw new PageWikiRefused("session-ended", "the page left before its wiki stood");
        if (standing.has(session)) throw new PageWikiRefused("page-wiki-stands", "this page already runs its wiki");
        standing.set(session, body);
        const generation = generations.get(session) ?? 0;
        generations.set(session, generation + 1);
        const key = await ports.pool().mountSurface({ sessionId: session, generation, surfaceId: face.slug, ...await pageWikiMount(ports, face), body }, { pinned: true });
        if (standing.get(session) === body) mounted.set(session, { key, generation });
      } catch (err) {
        // The page hears only that its island ended, so the reason speaks here.
        console.warn(`[page-wiki] ${face.slug} did not stand for its page: ${err instanceof Error ? err.message : String(err)}`);
        if (standing.get(session) === body) standing.delete(session);
        body.terminate();
        throw err;
      }
    },
    /** Run one verb in the wiki this session's page stands, under the grant it came with where a face asked. Rejects where the page left. */
    place(session: string, verb: string, args: Record<string, unknown>, granted?: Omit<Parameters<GrantedVerbRoad>[0], "verb" | "args">, signal?: AbortSignal): Promise<Record<string, unknown>> {
      const at = mounted.get(session);
      return at === undefined ? Promise.reject(new PageWikiRefused("session-ended", "no page wiki stands for this session"))
        : ports.pool().placeWikiVerb(at.key, { verb, args, requestedBy: "vessel", ...granted, reads: grantedReads(verb, args) }, { sessionId: session, generation: at.generation }, signal);
    },
    /** Whether the pool still holds this session's wiki: one whose island ended stands no more, whoever ended it. */
    stands: (session: string): boolean => { const at = mounted.get(session); return at !== undefined && ports.pool().has(at.key); },
    /** The session dropped, so its page answers nothing more: its body ends first, and the close waits on nobody. */
    async end(session: string, why: string): Promise<void> {
      left.add(session);
      const body = standing.get(session);
      standing.delete(session); generations.delete(session); mounted.delete(session);
      if (!body) return;
      body.left(why);
      await ports.pool().closeSession(session);
    },
  };
}
export type PageWikis = ReturnType<typeof standPageWikis>;
