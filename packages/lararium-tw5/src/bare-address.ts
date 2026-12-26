/**
 * bare-address — where a local `lar:///` address stands bare in prose, and where it ends.
 *
 * One reading serves the drawing (`wikirules/lar-address`) and the rename (`relink/relink-address`), so a click, a backlink and a
 * rename agree on every address. It reads the LOCAL form alone: `realm:lar:///…` and `lar://wiki/…` name another island's record.
 *
 * Prose wraps an address: a full stop, a closing bracket the address never opened, or a run of wikitext marks (`''`, `//`, a
 * field's `!!`) ends it. A shape that names no single record reads as plain words: a pattern (`…`, `*`, `$(name)$`), a prefix ending in `/`,
 * and a template whose next mark opens a placeholder (`lar:///t/<pet>`).
 */
const BARE = /lar:\/\/\/[a-z0-9]+(?:[.-][a-z0-9]+)*(?:[/#][^\s`"<>[\]{}|\\^&]*)?/g;
/** What before an address joins it to another word: a letter, a realm's colon, a lone slash. Two slashes open slanted text. */
const JOINED = /[\w:~-]$|(?:^|[^/])\/$|:\/\/$/;
const EMPHASIS = /!!|''|\/\/|,,|__|~~/;

export interface BareAddress { readonly address: string; readonly start: number; readonly end: number }

/** The text up to the first closing bracket it never opened. */
function insideBrackets(text: string): string {
  let open = 0;
  for (let i = 0; i < text.length; i++) if (text[i] === "(") open++; else if (text[i] === ")" && --open < 0) return text.slice(0, i);
  return text;
}

/** The next bare address at or after `from`, or undefined. */
export function nextBareAddress(source: string, from: number): BareAddress | undefined {
  BARE.lastIndex = from;
  for (let match = BARE.exec(source); match !== null; match = BARE.exec(source)) {
    const start = match.index;
    if (JOINED.test(source.slice(Math.max(0, start - 3), start))) continue;
    if (/[<{[\\]/.test(source[BARE.lastIndex] ?? "")) continue;
    const head = "lar:///".length;
    const wrap = match[0].slice(head).search(EMPHASIS);
    const address = insideBrackets(wrap < 0 ? match[0] : match[0].slice(0, head + wrap)).replace(/['’]s$/, "").replace(/[.,;:!?'"”’]+$/, "");
    if (/[/#]$/.test(address) || /[…*]|\$\(/.test(address)) continue;
    return { address, start, end: start + address.length };
  }
  return undefined;
}

/** `to` written where a bare address stood: bare where it reads back whole, in link brackets where it cannot, null where neither holds it. */
export function writeAddress(to: string, before: string, after: string): string | null {
  const read = nextBareAddress(before + to + after, before.length);
  if (read?.start === before.length && read.address === to) return to;
  return /[[\]|]/.test(to) ? null : `[[${to}]]`;
}
