/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/nalu-core
type: application/javascript
module-type: startup
\*/
/**
 * nalu-core — the thin TW5 wrapper over the pure Nalu core (`@lararium/mesh/nalu`). It seats the two seats, the serial lane,
 * the servo and the wave board at `$tw.lares.nalu`, so any island carrying the house plugin seats its own roads in the VM.
 * It holds no road and starts nothing; `nalu-engine` keeps landing changes.
 */

import * as core from "@lararium/mesh/nalu";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";

export const name        = "lararium-nalu-core";
export const after       = ["startup"];
export const synchronous = true;

declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;

export function startup(): void {
  if (!$tw) return;
  ($tw.lares ??= {})["nalu"] = core;
}
