/**
 * console-lines — the lines the vessel worker answers at the console door
 * (lar:///ha.ka.ba/lares/docs/pono/browser-vessel-lift#/the-console-door).
 *
 * Each line carries the CLI's own argv path and answers public readings alone: a standing, a count, a name, a refusal. No line
 * takes an argument and none returns a key, a seed or a route. The host hands this module what it holds (`VesselConsoleCtx`),
 * so the lines read the live house and never a copy of it. A line answers a session that has not unlocked: a person reads what
 * the vessel waits on while it waits.
 *
 * `vessel read` (the node's `lares vessel read`, the vessel's own health reading): the place AID and whether its KEL stands
 * armed; the standing (floor, lighting or lit); the faces this store names, the faces joined here, and the face worn; the relay
 * this vessel dials and the crossing as it stands; the floor pin; every ask this tab's session still waits on, with its kind
 * and whether its ceremony window holds its port; custody at rest.
 *
 * `vault status` (the node's `lares vault status`): custody at rest for the place and for each face the store names, and what
 * this tab's session holds open. `vault lock` stands in no line: a browser vessel locks when its face's last tab leaves (each
 * tab holds its own unlock), and the door says so by name.
 *
 * `vessel end <wait>` stands one line per wait the vessel's wait board holds (`@lararium/mesh/nalu` waits.ts; the roads in
 * `vessel-waits.ts`): a teardown step another connection blocks (`teardown`), the daemon island's wake, asks or teardown
 * (`island`), a wiki island's wake, teardown ack or parked calls (`wiki <wiki>`), a seat grant on the intent door
 * (`seat <call>`). `vessel read` names each under `waits` with its blocker and its outcome, and the line ends it by the
 * person's word, never a clock; a wait that settles leaves the board and its line with it.
 *
 * `floor accept` (the node's `lares vessel floor accept`, a hand act: `floor-accept` in `custody.hand.admits`) runs at the glass
 * (rulings/2026-12-10-hand-acts-at-terminal-or-glass): the vessel raises a `hand` ask, the ceremony window takes the person's
 * password, the keeper proves it and mints one pass for this act, the accept runs, and the keeper admits the floor pin the
 * accept landed by spending that pass (`floor.admit`), in the same act. It takes no argument: it accepts the sole newest release.
 *
 * `vault rekey` (the node's `pulama rekey`, the glass twin) raises three `hand` asks painted `vault rekey`: the current
 * passphrase, the new one, and the new one again; the keeper proves the current one and moves every custody tree it opens to the
 * new one (`hand.rekey`). No route byte crosses this thread.
 *
 * WHAT A SESSION THAT HAS NOT UNLOCKED READS. Custody AT REST reaches it: how the place and each face rest (`reading`), the
 * roster, the seed's resting state. All of that rests in the clear in this browser's own store, so the door discloses nothing
 * a reader of that store lacks. What the vessel holds OPEN NOW does not reach it until its own unlock admits it: whether the
 * place or any face stands unlocked, the census of sessions and held keys, and the face the lit vessel wears. Each answer
 * names what it withholds (`withheld`), so the person reads why a field stands absent. The standing (floor, lighting, lit)
 * stays: the host already tells every session's hello its floor state.
 */
import {
  browserJoinedFaces, loadBrowserPlaceKel, readBrowserCustody, readBrowserVesselFaces, readFaceCustody,
  type BrowserVesselResult, type VesselHouse, type VesselSession,
} from "@lararium/browser";
import { didFromVerifyingKey } from "@lararium/mesh/lar-did";
import { waitWords, type WaitBoard } from "@lararium/mesh/nalu";
import type { CeremonyAskKind } from "../ceremony-protocol.js";
import { ConsoleRefused, type ConsoleVerbLine } from "../console-verbs.js";

/** An ask a session's ceremony door still holds: public words, and whether a ceremony window claimed its port. */
export interface StandingAsk { readonly askId: string; readonly kind: CeremonyAskKind; readonly act: string; readonly face: string | null; readonly ceremony: "unopened" | "open" }

/** What the host hands the lines: live readers over its own state, for the connection the call arrived on. */
export interface VesselConsoleCtx {
  /** The store this host stands over, or null before any tab's hello named one. */
  readonly idbName: () => string | null;
  /** The house over that store, or null where none stands (no hello yet, or the store refused this worker). */
  readonly house: () => Promise<VesselHouse<BrowserVesselResult> | null>;
  /** This connection's session, or null where it holds none. */
  readonly session: () => VesselSession | null;
  /** The lit vessel, or null at the floor. */
  readonly lit: () => BrowserVesselResult | null;
  /** Whether this connection's session stands admitted wearing the lit vessel's face. */
  readonly wearsLit: () => boolean;
  /** The asks this connection's ceremony door still holds. */
  readonly asks: () => readonly StandingAsk[];
  /** The relay the first hello named, or null for a local boot. */
  readonly relayUrl: () => string | null;
  /** The vessel's one wait board: every wait a person may end, and its end door. */
  readonly waits?: WaitBoard;
  /** The seed's resting state for a face (null: this browser itself), named and never its bytes. */
  readonly seedRest: (face: string | null) => Promise<{ readonly seedRest: string; readonly seedWrapClass?: string }>;
  /** The origin the page reads its hearth's porch at. */
  readonly readFace: string;
  /** THE GLASS'S FLOOR ACCEPT, a hand act: the ceremony's password proved at the keeper, the accept, and the keeper's admission of
   *  the pin it landed, in one act. Absent where this host seats no keeper (a host witness): the line then names why. */
  readonly floorAccept?: () => Promise<unknown>;
  /** THE PERSON'S TAKE of the canon the seeding peer offers: the waiting floor rests recorded, and the next boot mounts it. */
  readonly canonTake?: () => Promise<unknown>;
  /** GO BACK from this vessel's take: the next boot stands on the floor the take left, while that floor still rests in the store. */
  readonly canonBack?: () => Promise<unknown>;
  /** THE GLASS'S BUILD TAKE, a hand act: the ceremony's password proved at the keeper, which reads the waiting build and admits it to
   *  hold keys. The page moves to it after. Absent where this host seats no keeper. */
  readonly buildTake?: () => Promise<unknown>;
  /** ADMIT WHAT THIS PAGE RUNS, a hand act: its build, or the floor it mounts, each by a passphrase proved at the keeper, which read
   *  that build or that floor's manifest itself. Absent where this host seats no keeper. */
  readonly pulamaAdmit?: (root: "build" | "floor") => Promise<unknown>;
  /** THE GLASS'S REKEY, a hand act: the ceremony takes the current passphrase, then the new one twice, and the keeper moves every
   *  custody tree the current one opens. Absent where this host seats no keeper. */
  readonly rekey?: () => Promise<unknown>;
  /** The faces this browser's index holds, by ordinal: each stands a `vessel wear h<N>` line. */
  readonly faceOrdinals?: readonly number[];
  /** Every held face by ordinal, for the asking connection: `{faces: [{h, mine, lit?, worn?, name?}]}`, no id. */
  readonly faces?: () => Promise<unknown>;
  /** THE TAB'S CHOICE: tell this connection alone to load again under `h<ordinal>`. */
  readonly choose?: (ordinal: number) => Promise<unknown>;
  /** THE WEAR (B4): turn the lit vessel's worn face to `h<ordinal>`; `yes` turns over an unwritten shore. */
  readonly wear?: (ordinal: number, yes: boolean) => Promise<unknown>;
}

/** The house this call reads and its store, or the refusal that names why none stands. */
async function standing(ctx: VesselConsoleCtx): Promise<{ readonly house: VesselHouse<BrowserVesselResult>; readonly idbName: string }> {
  const house = await ctx.house();
  const idbName = ctx.idbName();
  if (!house || idbName === null) throw new ConsoleRefused("vessel-unstood", "this vessel worker stands no house yet: no tab's hello reached it, or another worker owns the store");
  return { house, idbName };
}

/** A custody reading as it rests: its `unlocked` flag (what stands open now) left out. */
const atRest = <T extends object>(reading: T): Omit<T, "unlocked"> => {
  const { unlocked: _open, ...rest } = reading as T & { unlocked?: unknown };
  return rest as Omit<T, "unlocked">;
};

/** A reading that names its own failure instead of failing the whole answer. */
const orWhy = <T>(read: Promise<T>): Promise<T | { readonly unread: string }> =>
  read.catch((err: unknown) => ({ unread: err instanceof Error ? err.message : String(err) }));

export function vesselConsoleLines(ctx: VesselConsoleCtx): ConsoleVerbLine[] {
  // EVERY WAIT ON THE BOARD stands its end as a line while it stands (clockless pattern P), and none other does: the person
  // ends it by name, its own end lands its own outcome, and the line leaves once the wait settles.
  const board = ctx.waits;
  const endLines: ConsoleVerbLine[] = (board?.standing() ?? []).map((wait) => ({
    path: ["vessel", "end", ...waitWords(wait.wait)],
    summary: `end ${wait.wait}, which waits on ${wait.waitsOn}${wait.blocker ? ` (${wait.blocker})` : ""}: ${wait.ends}`,
    run: async () => {
      const ended = board!.end(wait.wait, `a person ended ${wait.wait} at the console door`);
      if (!ended) throw new ConsoleRefused("wait-settled", `${wait.wait} settled before the person's end reached it`);
      return { ended: ended.wait, waitsOn: ended.waitsOn, blocker: ended.blocker, ends: ended.ends, outcome: ended.outcome };
    },
  }));
  return [
    ...endLines,
    {
      path: ["vessel", "read"],
      summary: "read this browser vessel: its place, standing, faces, relay, floor pin, pending asks, standing waits and custody at rest",
      run: async () => {
        const { house, idbName } = await standing(ctx);
        const session = ctx.session();
        const lit = ctx.lit();
        const worn = ctx.wearsLit();
        const face = session?.face ?? null;
        const admitted = session?.admission === "admitted";
        const [place, named, joined, custody, faceCustody, seed, floorPin] = await Promise.all([
          orWhy(loadBrowserPlaceKel(idbName).then((kel) => kel && kel.ok ? { aid: kel.aid, kel: "armed" as const } : { aid: null, kel: "unfounded" as const })),
          orWhy(readBrowserVesselFaces(idbName)),
          orWhy(browserJoinedFaces(idbName)),
          orWhy(readBrowserCustody(idbName).then((c) => c.reading === "sealed" ? { reading: c.reading, ...(admitted ? { unlocked: c.unlocked } : {}), slots: c.slots.length } : c)),
          face === null ? null : orWhy(readFaceCustody(idbName, face).then((c) => admitted ? c : atRest(c))),
          orWhy(ctx.seedRest(face)),
          // THE FLOOR ACCEPT rests in the place's daemon document, which this tab reads through the vessel it lit; an unlit tab names that.
          lit && worn
            ? orWhy(lit.floorStatus(ctx.readFace))
            : { ok: false as const, refusal: "floor-vessel-unlit", detail: "this tab lit no vessel, so it reads no floor accept: the accept rests in the place's daemon document, which the lit vessel reads" },
        ]);
        return {
          standing: house.floor(),
          place,
          session: session ? { admission: session.admission, admittedBy: session.admittedBy, face } : null,
          faces: { named, joined, ...(admitted ? { worn: lit ? lit.face : null, ...(lit && worn ? { siblings: lit.siblingSeals() } : {}) } : {}) },
          relay: { dials: ctx.relayUrl(), connection: lit && worn ? lit.connectionState.getSnapshot() : null },
          floorPin,
          asks: ctx.asks(),
          waits: ctx.waits?.standing() ?? [],
          custody: { place: custody, face: faceCustody, ...("unread" in seed ? { seed } : seed), ...(admitted ? { held: house.census() } : {}) },
          vessel: lit && worn ? { did: didFromVerifyingKey(lit.identity.verifyingKey), verifyingKey: lit.identity.verifyingKey, mountedWikiId: lit.activeWikiId, ...(lit.wikiAwaitsFace ? { wikiAwaits: lit.wikiAwaitsFace.message } : {}) } : null,
          withheld: admitted ? [] : ["faces.worn", "custody.place.unlocked", "custody.face.unlocked", "custody.held"],
        };
      },
    },
    ...(ctx.faces ? [{
      path: ["vessel", "faces"],
      summary: "read every face this browser holds by its short ordinal: which this tab wears, and, once unlocked, its pet name, which stand lit and which the vessel paints",
      run: () => ctx.faces!(),
    }] : []),
    ...(ctx.choose ? (ctx.faceOrdinals ?? []).map((ordinal): ConsoleVerbLine => ({
      path: ["vessel", "choose", `h${ordinal}`],
      summary: `choose h${ordinal} for this tab alone: the page loads again, and that face's own unlock admits it`,
      run: () => ctx.choose!(ordinal),
    })) : []),
    // THE WEAR (B4): one line per face this browser holds, plain and `yes=true`; a dark face refuses face-dark with the lit list.
    ...(ctx.wear ? (ctx.faceOrdinals ?? []).flatMap((ordinal): ConsoleVerbLine[] => [false, true].map((yes) => ({
      path: ["vessel", "wear", `h${ordinal}`, ...(yes ? ["yes=true"] : [])],
      summary: `wear h${ordinal}: the lit vessel stands again wearing it, with no ceremony and every key held${yes ? ", over an unwritten shore" : ""}`,
      run: () => ctx.wear!(ordinal, yes),
    }))) : []),
    {
      path: ["floor", "accept"],
      summary: "accept the newest floor release this vessel's hearth offers, as a hand act: the ceremony takes your passphrase, the keeper proves it, and admits the floor pin the accept lands",
      waits: () => ctx.floorAccept === undefined ? ["hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here"]
        : ctx.lit() === null || !ctx.wearsLit() ? ["floor-vessel-unlit", "this tab lit no vessel: the accept rests in the place's daemon document, which the lit vessel writes"] : null,
      run: async () => ctx.floorAccept!(),
    },
    {
      path: ["canon", "take"],
      summary: "take the canon this vessel's seeding peer offers: the waiting floor rests recorded, and the next boot mounts its engine and canon together; this boot keeps what it stands on",
      waits: () => ctx.canonTake === undefined || ctx.lit() === null ? ["floor-vessel-unlit", "this tab lit no vessel: the take rests in the place's daemon document, which the lit vessel writes"] : null,
      run: async () => ctx.canonTake!(),
    },
    {
      path: ["canon", "back"],
      summary: "go back from the canon this vessel took: the next boot stands on the floor the take left, engine and canon together, while that floor still rests in this browser",
      waits: () => ctx.canonBack === undefined || ctx.lit() === null ? ["floor-vessel-unlit", "this tab lit no vessel: the take rests in the place's daemon document, which the lit vessel writes"] : null,
      run: async () => ctx.canonBack!(),
    },
    {
      path: ["build", "take"],
      summary: "let the newer build of this page's code that waits here hold your keys, as a hand act: the ceremony takes your passphrase, and the keeper reads the build itself and admits it",
      waits: () => ctx.buildTake === undefined ? ["hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here"] : null,
      run: async () => ctx.buildTake!(),
    },
    ...(["build", "floor"] as const).map((root): ConsoleVerbLine => ({
      path: ["pulama", "admit", ...(root === "floor" ? ["floor"] : [])],
      summary: `let ${root === "floor" ? "the floor this page mounts" : "the build this page runs"} hold your keys, as a hand act: the ceremony takes your passphrase, and the keeper admits only what it read itself`,
      waits: () => ctx.pulamaAdmit === undefined ? ["hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here"] : null,
      run: async () => ctx.pulamaAdmit!(root),
    })),
    {
      path: ["vault", "rekey"],
      summary: "change this browser's passphrase, as a hand act: the ceremony takes your current passphrase and the new one twice, and the keeper moves every custody tree the current one opens",
      waits: () => ctx.rekey === undefined ? ["hand-needs-keeper", "this vessel seats no keeper, so no password proof stands behind a hand act here"] : null,
      run: async () => ctx.rekey!(),
    },
    {
      // The node's `lares vault status` answers `{custody, door}`: custody at rest, and what the standing vessel holds. The same two halves read here.
      path: ["vault", "status"],
      summary: "read custody: how this browser's place and each face it names rest (clear, sealed, bound), and what this tab's session holds open",
      run: async () => {
        const { house, idbName } = await standing(ctx);
        const session = ctx.session();
        const admitted = session?.admission === "admitted";
        const named = await orWhy(readBrowserVesselFaces(idbName));
        const faces = "unread" in named ? named : await Promise.all(named.map(async (face) => ({ face, ...(await orWhy(readFaceCustody(idbName, face).then((c) => admitted ? c : atRest(c)))) })));
        const place = await orWhy(readBrowserCustody(idbName).then((c) => c.reading === "sealed" ? { reading: c.reading, ...(admitted ? { unlocked: c.unlocked } : {}), slots: c.slots.map((slot) => slot.kinds) } : c));
        return {
          custody: { place, faces, seed: await orWhy(ctx.seedRest(session?.face ?? null)) },
          // The door's own `unlocked` names THIS session alone, so it reads at every admission.
          door: { standing: house.floor(), unlocked: admitted, admittedBy: session?.admittedBy ?? null, face: session?.face ?? null, ...(admitted ? { held: house.census() } : {}) },
          withheld: admitted ? [] : ["custody.place.unlocked", "custody.faces[].unlocked", "door.held"],
        };
      },
    },
  ];
}
