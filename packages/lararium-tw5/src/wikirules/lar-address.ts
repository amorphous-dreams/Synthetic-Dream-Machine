/*\
title: lar:///ha.ka.ba/lararium/tw5/wikirules/lar-address
type: application/javascript
module-type: wikirule
\*/
/**
 * lar-address — a bare `lar:///` address in prose draws as a TiddlyWiki link to the record it names, the way the core's `extlink`
 * draws a bare web address. The core's own `links[]` and `backlinks[]` then count it, and `relink/relink-address` carries it
 * through a rename. An address of another island draws as its own words, whole. `bare-address` says where one starts and ends.
 */
import { nextAddress } from "../bare-address.js";
import type { ParseTreeNode, RuleInstance, WikiParser } from "./lar-sigil-shared.js";

export const name  = "lar-address";
export const types = { inline: true };

export function init(this: RuleInstance, parser: WikiParser): void {
  this.parser = parser;
}

export function findNextMatch(this: RuleInstance, startPos: number): number | undefined {
  const found = nextAddress(this.parser!.source, startPos);
  if (!found) return undefined;
  this.matchPos = found.start;
  this.matchEnd = found.end;
  return found.start;
}

export function parse(this: RuleInstance): ParseTreeNode[] {
  const parser = this.parser!;
  const address = parser.source.slice(this.matchPos!, this.matchEnd!);
  parser.pos = this.matchEnd!;
  if (nextAddress(parser.source, this.matchPos!)?.address === undefined) return [{ type: "text", text: address }];
  return [{ type: "link", attributes: { to: { type: "string", value: address } }, children: [{ type: "text", text: address }] }];
}
