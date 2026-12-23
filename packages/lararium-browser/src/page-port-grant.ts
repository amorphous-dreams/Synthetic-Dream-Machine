import type { PortGrant } from "@lararium/mesh/record-port";

/**
 * What a browser vessel lends its own page for one port: the page IS the person's surface, so a wiki island's port may edit the
 * default bag as the worn face (no explicit bag, no admin). The daemon's wiki takes a page's edits under a worn face alone, and its own island names the layers
 * they may land in (`fenced-port`). Every face of this vessel
 * stands as the same person's, and a lit face stands open to the others (lar:///ha.ka.ba/memory/rulings/the-lock-is-the-gate): a locked
 * face stands no island here, and the visit gate answers for another face's wiki. The vessel posts this grant; the page can neither
 * forge nor widen it.
 */
export function pagePortGrant(o: { binding: string; islandKey: string; faceId: string | null; daemonKey: string }): PortGrant {
  return { faceId: o.faceId ?? o.islandKey, actor: o.binding, edits: o.islandKey !== o.daemonKey || o.faceId !== null, bags: [], admin: false };
}
