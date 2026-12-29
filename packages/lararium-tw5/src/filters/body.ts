/*\
title: lar:///ha.ka.ba/lararium/tw5/filters/body
type: application/javascript
module-type: filteroperator
\*/
/**
 * `[<title>lar.body[]]` answers where a page's body stands in this engine: the page itself where it holds its own words or names a source,
 * else the tiddler that holds the body its hash names (`bodies-by-cid.ts`). A body that has not come answers nothing, and the wiki asks for it.
 * So `[<title>lar.body[]get[text]]` reads a long text, and `[<title>lar.body[]get[_canonical_uri]]` an address a stylesheet can load.
 */
import { BODY_PREFIX, bodyCid, standingBody, type BodyWiki } from "../bodies-by-cid.js";

type Source = (callback: (tiddler: unknown, title: string) => void) => void;

function body(source: Source, _operator: unknown, { wiki }: { readonly wiki: BodyWiki }): string[] {
  const out: string[] = [];
  source((_tiddler, title) => {
    const fields = wiki.getTiddler(title)?.fields, cid = fields ? bodyCid(fields) : null;
    if (cid === null) out.push(title);
    else if (standingBody(wiki, title, cid, String(fields!["type"] ?? "")) !== null) out.push(BODY_PREFIX + cid);
  });
  return out;
}

export { body as "lar.body" };
