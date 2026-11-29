/**
 * island-protocol/floor-answer — the floor-answer and wiki-alert messages the daemon island sends the vessel.
 *
 * One cut of `island-protocol.ts`; the barrel re-exports it, so every importer keeps its address.
 *
 * Meme: lar:///ha.ka.ba/lararium/mesh/island-protocol-floor-answer
 */

/**
 * Island → vessel: one verb ANSWER the daemon island's floor store took (`floorAnswerStore`): an outcome, or the effect
 * index beside a done one, for an act a place answered with no readable control document. The vessel holds it in its own
 * floor store for the caller that waits on it; nothing rests.
 */
export interface DaemonMsg_FloorAnswer {
  type: "daemon:floor-answer";
  /** The answer record, under an outcome or effect title (the vessel's floor store refuses any other). */
  record: { tiddler: Record<string, unknown>; meta?: Record<string, unknown> };
  /**
   * True where `record` carries a WHOLE outcome for the vessel's answer ring (`control-home` `answerRingOf`): every
   * vessel's island hands each verb's whole answer across this way, floor or not, and the vessel holds it in memory for
   * the caller that waits. Absent, the record rides to the floor store as before.
   */
  answer?: true;
}

export function mkDaemonFloorAnswer(record: DaemonMsg_FloorAnswer["record"], answer?: true): DaemonMsg_FloorAnswer {
  return { type: "daemon:floor-answer", record, ...(answer ? { answer } : {}) };
}

/**
 * Island (daemon worker) → vessel: seed a reboot-pending alert into a live wiki's
 * temp. A reboot-requiring daemon change (recipe/oracle/active-marker edit — all in
 * bags the wiki island doesn't load) syncs but only applies on the wiki's next boot;
 * the daemon commands main to deliver a `system-alert` verb to the affected live
 * island so the operator sees it. Fire-and-forget (best-effort UX); main skips wikis
 * that aren't mounted. The daemon computes "affected by content"; main filters "live".
 */

export interface DaemonMsg_WikiAlert {
  type: "daemon:wiki-alert";
  /** The affected wiki's slug — main maps it to `${hostId}:${slug}` to find the island. */
  wikiSlug: string;
  /** Operator-facing message (e.g. "Recipe changed — reboot to apply"). */
  message: string;
  /** The verb that caused the change (audit/display). */
  cause?: string;
  /** Alert kind — selects the alert tiddler ("reboot-pending" default; "disk-ward" etc.). */
  kind?: string;
  /** One instance of a kind (a pending removal's carrier, say). A keyed alert stands at its own title, so two
   *  instances show two alerts. Absent = the kind's one coalescing alert. */
  key?: string;
  /** Remove the keyed alert: the condition it named stands resolved. */
  clear?: boolean;
}

export function mkDaemonWikiAlert(opts: {
  wikiSlug: string;
  message:  string;
  cause?:   string;
  kind?:    string;
  key?:     string;
  clear?:   boolean;
}): DaemonMsg_WikiAlert {
  const msg: DaemonMsg_WikiAlert = {
    type:     "daemon:wiki-alert",
    wikiSlug: opts.wikiSlug,
    message:  opts.message,
    ...(opts.kind ? { kind: opts.kind } : {}),
    ...(opts.key ? { key: opts.key } : {}),
    ...(opts.clear === true ? { clear: true } : {}),
  };
  if (opts.cause !== undefined) msg.cause = opts.cause;
  return msg;
}
