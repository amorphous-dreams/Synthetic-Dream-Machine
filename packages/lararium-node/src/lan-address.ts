/**
 * lan-address — derive the reach-faces a vessel actually answers on.
 *
 * The server binds `0.0.0.0`, so it answers on EVERY interface the host holds. A banner that names
 * only `localhost` therefore under-reports the vessel: the operator standing at a phone reads a name
 * that resolves, on that phone, to the phone itself. The vessel knows its own interfaces; it says them.
 *
 * Everything here stays PURE — it takes the interface table as an argument and returns strings. The IO
 * (calling `os.networkInterfaces()`, printing the banner) lives at the boot shore in main.ts. That split
 * lets the whole derivation run under a fixed interface table in a test, with no host to depend on.
 *
 * A declared reach face (`declaredReachFace`, house-config-read) leads: it names the RELAY reachability
 * the OPERATOR made (a tunnel, a reverse proxy, a name in DNS), which the interface table cannot see and
 * must never override. The Web page and the read-face share it unless the house's settings name another origin for one.
 *
 * Meme: lar:///ha.ka.ba/lararium/node/lan-address
 */

import { WEB_ORIGIN_TITLE } from "@lararium/mesh/config-defaults";

/** The shape `os.networkInterfaces()` yields, narrowed to the two fields the ranking reads. */
export interface InterfaceAddress {
  address:  string;
  family?:  string | number;
  internal: boolean;
}
export type InterfaceTable = Record<string, InterfaceAddress[] | undefined>;

/** An IPv4 address ranks by REACHABILITY from a phone on the same house network. */
function rankIPv4(addr: string): number {
  if (addr.startsWith("192.168.")) return 0;                        // the household router's own range
  if (addr.startsWith("10."))      return 1;                        // the larger private block
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(addr)) return 2;            // the middle private block
  if (addr.startsWith("169.254."))             return 4;            // self-assigned — carries last, never dropped
  return 3;                                                          // anything else routable
}

/** Read the IPv4 family off an entry — node reports `"IPv4"` on current releases and `4` on older tables. */
function isIPv4(a: InterfaceAddress): boolean {
  return a.family === "IPv4" || a.family === 4;
}

/**
 * Collect the non-internal IPv4 addresses a host answers on, most-reachable first.
 *
 * Loopback drops out (`internal`) because `localhost` already names it, and IPv6 drops out because an
 * operator types these by thumb. Ties hold the interface table's own order, so the banner reads the same
 * way twice in an entry on an unchanged host.
 */
export function lanIPv4Addresses(interfaces: InterfaceTable): string[] {
  const found: string[] = [];
  for (const entries of Object.values(interfaces)) {
    for (const a of entries ?? []) {
      if (a.internal || !isIPv4(a) || !a.address) continue;
      if (!found.includes(a.address)) found.push(a.address);
    }
  }
  return found
    .map((address, i) => ({ address, i, rank: rankIPv4(address) }))
    .sort((x, y) => x.rank - y.rank || x.i - y.i)
    .map((e) => e.address);
}

/** One face the vessel answers on. `origin` carries an http origin; `host` carries the bare authority. */
export interface ReachFace {
  /** `declared` names the relay reach face (`$:/config/lares/mesh/reach-face`), `loopback` names localhost, `lan` names an interface address. */
  kind:   "declared" | "loopback" | "lan";
  host:   string;
  origin: string;
}

/**
 * Derive every http origin this vessel answers on, in the order an operator reads them.
 *
 * A declared URL leads (the operator's own truth about reachability), loopback follows (the face the
 * operator's own machine uses), then each LAN address. Duplicate origins collapse — a declared URL that
 * already names an interface address prints once.
 */
export function deriveReachFaces(opts: {
  port:         number;
  declaredUrl?: string | null;
  interfaces:   InterfaceTable;
}): ReachFace[] {
  const faces: ReachFace[] = [];
  const push = (kind: ReachFace["kind"], host: string, origin: string): void => {
    if (faces.some((f) => f.origin === origin)) return;
    faces.push({ kind, host, origin });
  };
  const declared = opts.declaredUrl?.trim();
  if (declared) {
    let host = declared.replace(/^\w+:\/\//, "").replace(/\/.*$/, "");
    try { host = new URL(declared).host; } catch { /* a non-URL declaration still yields its authority */ }
    push("declared", host, declared.replace(/\/+$/, ""));
  }
  push("loopback", `localhost:${opts.port}`, `http://localhost:${opts.port}`);
  for (const ip of lanIPv4Addresses(opts.interfaces)) {
    push("lan", `${ip}:${opts.port}`, `http://${ip}:${opts.port}`);
  }
  return faces;
}

/** Turn an http origin into the `/ws` relay URL a leaf dials. `https` carries to `wss`. */
export function wsUrlForOrigin(origin: string): string {
  return origin.replace(/^http/, "ws").replace(/\/+$/, "") + "/ws";
}

/**
 * The standing an origin composition answers for. A lararium serves relay, read (flow), and Web; a herm
 * is a waystone that carries for peers and informs readers, so it serves relay and read and no Web surface.
 */
export type OriginStanding = "lararium" | "herm";

/** Explicit origin composition supplied by the operator or deployment recipe. */
export interface ExplicitOriginComposition {
  /** The Web page's own origin; absent, the page shares the relay face's. A herm refuses one. */
  readonly webOrigin?: string | null;
  /** The read-face's own origin; absent, it shares the relay face's. */
  readonly flowOrigin?: string | null;
}

/** A lararium's three reachability strings; the values carry no cap, identity, document, or merge decisions. */
export interface FaceOriginComposition {
  readonly webOrigin: string;
  readonly relayOrigin: string;
  readonly flowOrigin: string;
}

/** A herm's two reachability strings. The Web origin is absent by law: a waystone serves no arrival page. */
export interface WaystoneOriginComposition {
  readonly webOrigin?: never;
  readonly relayOrigin: string;
  readonly flowOrigin: string;
}

/** Either standing's composition; `webOrigin` stands present exactly when the standing serves a Web surface. */
export type StandingOriginComposition = FaceOriginComposition | WaystoneOriginComposition;

/** The legible refusal a herm-standing boot raises before listen when handed a Web origin or a Pronaos input. */
export class OriginCustodyRefusal extends Error {
  override readonly name = "OriginCustodyRefusal";
}

const WAYSTONE_REFUSAL = "a waystone serves no arrival page; light a Pronaos on a lararium";

function waystoneRefusal(input: string): OriginCustodyRefusal {
  return new OriginCustodyRefusal(`[origin custody] herm standing refuses ${input}: ${WAYSTONE_REFUSAL}`);
}

function declaresWeb(declaration: ExplicitOriginComposition): boolean {
  return Boolean(declaration.webOrigin?.trim());
}

/**
 * Refuse, for a herm, every input that would hand it origin custody: a declared Web origin
 * (`$:/config/lares/origins/web`) or any `LAR_PRONAOS_*` input carrying a value. A lararium passes
 * untouched. The caller runs this before listen, so a refused waystone never answers a request.
 * Owed and unbuilt: a declared Pronaos cap served on its own origin, apart from any vessel.
 */
export function assertWaystoneCustody(
  standing: OriginStanding,
  declaration: ExplicitOriginComposition,
  env: Readonly<Record<string, string | undefined>>,
): void {
  if (standing !== "herm") return;
  if (declaresWeb(declaration)) throw waystoneRefusal(WEB_ORIGIN_TITLE);
  const pronaos = Object.keys(env).filter((key) => key.startsWith("LAR_PRONAOS_") && env[key] !== undefined).sort();
  if (pronaos.length > 0) throw waystoneRefusal(pronaos.join(", "));
}

const bareOrigin = (value: string | null | undefined): string | null => value?.trim().replace(/\/+$/, "") || null;

/**
 * A face's origins for the vessel's standing. One server answers every surface, so a surface shares the relay face's origin
 * unless the house's settings name another for it. A lararium composes relay, read (flow) and Web; a herm composes relay and
 * read, and a herm handed a Web origin refuses with the waystone message.
 */
export function originCompositionForFace(face: ReachFace, declaration: ExplicitOriginComposition, standing: "herm"): WaystoneOriginComposition;
export function originCompositionForFace(face: ReachFace, declaration: ExplicitOriginComposition, standing: "lararium"): FaceOriginComposition;
export function originCompositionForFace(face: ReachFace, declaration: ExplicitOriginComposition, standing: OriginStanding): StandingOriginComposition;
export function originCompositionForFace(face: ReachFace, declaration: ExplicitOriginComposition, standing: OriginStanding): StandingOriginComposition {
  if (standing === "herm" && declaresWeb(declaration)) throw waystoneRefusal("a Web origin");
  const relayOrigin = bareOrigin(face.origin);
  if (relayOrigin === null) throw new Error("[origin composition] a reach face names no origin");
  const flowOrigin = bareOrigin(declaration.flowOrigin) ?? relayOrigin;
  return standing === "herm" ? { relayOrigin, flowOrigin } : { webOrigin: bareOrigin(declaration.webOrigin) ?? relayOrigin, relayOrigin, flowOrigin };
}

/**
 * The page a device opens to cross: the web origin, and nothing else. No query string names the relay (the page asks its own
 * origin's arrival descriptor, and dials that origin's relay) and no fragment carries the floor card (the fragment stays the
 * wiki's own permalink; the card travels by the carriage door, `floorCarriageBannerLines`). The URL names no gate key: a fresh
 * device stands at the floor, and a face joined to it by the fleet-join door carries the full sovereign pin inside the root's
 * signature.
 */
export function crossingUrl(opts: { webOrigin: string }): string {
  return `${opts.webOrigin.replace(/\/+$/, "")}/`;
}

/**
 * The floor's carriage lines: the hearth's floor card as the one-line file a person carries to the page's carriage door (paste it,
 * save it as a file, or show it as a QR), and the place AID on a line of its own, conveyed apart (the card never anchors itself).
 * A hearth that stands no floor gate at a Nexus yields no line.
 */
export function floorCarriageBannerLines(floor: { readonly cardFile: string; readonly aid: string } | null): string[] {
  if (floor === null) return [];
  return [
    "floor card — carry this one line to the page's carriage door (paste, file or QR):",
    `  ${floor.cardFile}`,
    `floor anchor: ${floor.aid}   (carry it to the same door by its own act, apart from the card; the card never anchors itself)`,
  ];
}

/**
 * The crossing banner's lines — one page URL per face, tagged with the face's kind. Only a lararium
 * speaks them: a herm serves no Web surface for a leaf to open, so a herm (or any composition without a
 * Web origin) yields no line.
 */
export function crossingBannerLines(
  standing: OriginStanding,
  entries: readonly { readonly face: ReachFace; readonly composition: StandingOriginComposition }[],
): string[] {
  if (standing !== "lararium") return [];
  const lines: string[] = [];
  for (const { face, composition } of entries) {
    if (composition.webOrigin === undefined) continue;
    lines.push(`${crossingUrl({ webOrigin: composition.webOrigin })}   (${face.kind})`);
  }
  return lines;
}
