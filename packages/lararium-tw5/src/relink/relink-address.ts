/*\
title: lar:///ha.ka.ba/lararium/tw5/relink/relink-address
type: application/javascript
module-type: relinkwikitextrule
\*/
/**
 * relink-address — a bare `lar:///` address follows a rename. Relink extends the wikitext rule of the same name
 * (`wikirules/lar-address`) with this report and this relink. An address with a fragment names its section and the record over
 * it, so it follows either one. Inert where Relink stands absent: only Relink reads this module type.
 *
 * Meme: lar:///ha.ka.ba/lararium/tw5/heleuma/relink
 */
import { writeAddress } from "../bare-address.js";
import { localRecordOf } from "../relink-sigil-core.js";

interface WalkedRule { parser: { source: string; pos: number }; matchPos?: number; matchEnd?: number }

const take = (rule: WalkedRule): { address: string; start: number; end: number } => {
  const start = rule.matchPos!, end = rule.matchEnd!;
  rule.parser.pos = end;
  return { address: rule.parser.source.slice(start, end), start, end };
};

export const name = "lar-address";

export function report(this: WalkedRule, _text: string, callback: (title: string, blurb: string) => void): void {
  const { address } = take(this);
  callback(address, address);
  const record = localRecordOf(address)!;
  if (record !== address) callback(record, address);
}

export function relink(this: WalkedRule, _text: string, fromTitle: string, toTitle: string): { output?: string; impossible?: true } | undefined {
  const { address, start, end } = take(this);
  const { source } = this.parser;
  if (address !== fromTitle && localRecordOf(address) !== fromTitle) return undefined;
  const output = writeAddress(toTitle + address.slice(fromTitle.length), source.slice(Math.max(0, start - 1), start), source.slice(end, end + 2));
  return output === null ? { impossible: true } : { output };
}
