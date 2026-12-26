/*\
title: lar:///ha.ka.ba/lararium/tw5/modules/forge-passes
type: application/javascript
module-type: startup
\*/
import { isBenchSlot } from "@lararium/mesh/config-defaults";
import { talosPass, HEARD, TALOS_PASS } from "../talos-pass.js";
import { vulcanPass, BENCH_FACT, DISK, PROPOSAL, STREAMS, VULCAN_PASS } from "../vulcan-pass.js";
import { HOUSE_FACT, RAISE, TRUNK_FACTS } from "../raise/raise-proposal.ts";
import { kairosPass, KAIROS_HEARS, KAIROS_PASS } from "../kairos-pass.js";
import { KILO_POINTER } from "../kilo-place.js";
import * as gates from "../talos-gates.js";
import type { KiloPass } from "./kilo.js";
import type { LaresTw5Extension } from "../types/lares-globals.js";
import type { TW5Instance } from "../types/tiddlywiki.js";
declare const $tw: (Partial<TW5Instance> & LaresTw5Extension) | undefined;
export const forgePasses: KiloPass[] = [
  { name: TALOS_PASS, hears: (titles) => titles.some((t) => t === KILO_POINTER || isBenchSlot(t) || t.startsWith(HEARD)), run: (view) => { talosPass(view); } },
  { name: VULCAN_PASS, hears: (titles) => titles.some((t) => t === KILO_POINTER || t.startsWith(BENCH_FACT) || t.startsWith(PROPOSAL) || t.startsWith(DISK) || t.startsWith(STREAMS) || t.startsWith(TRUNK_FACTS) || t === HOUSE_FACT || t === RAISE), run: (view) => { vulcanPass(view); } },
  { name: KAIROS_PASS, hears: (titles) => titles.some((t) => t === KILO_POINTER || KAIROS_HEARS.some((root) => t.startsWith(root))), run: (view) => { kairosPass(view); } },
];
export const name = "lararium-forge-passes";
export const after = ["startup"];
export const synchronous = true;
export function startup(): void {
  if (!$tw) return;
  const lares = ($tw.lares ??= {});
  lares["talos"] = gates;
  const passes = (lares["kiloPasses"] ??= []) as KiloPass[];
  for (const pass of forgePasses) if (!passes.some((p) => p.name === pass.name)) passes.push(pass);
}
