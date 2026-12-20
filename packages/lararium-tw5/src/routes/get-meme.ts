/*\
title: lar:///ha.ka.ba/lararium/tw5/routes/get-meme
type: application/javascript
module-type: route
\*/
/**
 * GET /bags/:bag/memes/:scheme/:path — the whole meme as text, children recomposed inline.
 * `recipes` reads the same (the native read/write pair); the path grammar lives in `MEME_PATH`.
 *
 * The read half of the PUT contract: the `ETag` carries the canonical hash of what the records
 * render now, and a writer hands it back as `If-Match` so the gate can tell an edit over a stale
 * read from a clean one; `Repr-Digest` (RFC 9530) carries the same hash in the standard field.
 * 404 when the wiki holds no record under the URI.
 *
 * `:bag` names a container the server resolves. `default` names THE HOST'S ANCHOR — the one wiki on a
 * plain server; daemon-plane on a lares island. Any other recipe or bag answers 404 with a one-line body.
 *
 * ── A RECIPE READS ITS STACK ────────────────────────────────────────────────────────────────────
 * On a plain server the wiki IS the stack: `recipes/default` reads the one wiki, top to bottom, and
 * that is the whole recipe. On an island a recipe is a stack of bags (canon ← working ← draft ←
 * temp), and `lares get title=lar://<wiki>/… meme=true` reads it the same way — top-down, the first live record
 * wins — while `lares put title=… recipe=<slug>` lands through the wiki's own engine in its write layer. The two doors
 * answer the same bytes and the same `canonicalHash` for the same recipe; `tests/e2e/recipe-parity`
 * witnesses it over a live fork server and a staged island.
 */

import { holdsUnreadPointer, POINTER_BODY_CODE, readMeme, wikiMemeSink, MEME_PATH, memeUriOfParams } from "../place-meme.js";
import { containerRefusal, digestHeaders, refuseContainer } from "./plain-server.js";
import type { TW5Wiki } from "../types/tiddlywiki.js";

interface RouteState {
  readonly wiki: TW5Wiki;
  readonly params: readonly string[];
}

interface RouteResponse {
  writeHead(status: number, headers: Record<string, string>): void;
  end(body?: string): void;
}

/** The marker the handler threads for a pointer whose body this wiki holds none of. */
const POINTER = "unread-pointer" as const;

export const methods = ["GET"];

export const path = MEME_PATH;

export const info = { priority: 100 };

export function handler(_request: unknown, response: RouteResponse, state: RouteState): void {
  const refusal = containerRefusal(state.params);
  if (refusal !== null) {
    refuseContainer(response, refusal);
    return;
  }
  const uri = memeUriOfParams(state.params);
  if (uri === null) {
    response.writeHead(400, { "Content-Type": "text/plain" });
    response.end("malformed meme path");
    return;
  }
  const sink = wikiMemeSink(state.wiki);
  // A pointer whose body never reached this wiki holds no text to serve: the door says so by name.
  const read = async (): Promise<typeof POINTER | Awaited<ReturnType<typeof readMeme>>> =>
    (await holdsUnreadPointer(uri, sink)) ? POINTER : readMeme(uri, sink);
  read().then((meme) => {
    if (meme === POINTER) {
      response.writeHead(422, { "Content-Type": "text/plain" });
      response.end(`${POINTER_BODY_CODE}: ${uri} holds a pointer whose body rests in the content tier; this door reads no pointer body`);
      return;
    }
    if (!meme) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end();
      return;
    }
    response.writeHead(200, {
      "Content-Type": "text/memetic-wikitext+tiddlywiki; charset=utf-8",
      ...digestHeaders(meme.canonicalHash),
    });
    response.end(meme.text);
  }, (err: unknown) => {
    response.writeHead(500, { "Content-Type": "text/plain" });
    response.end(err instanceof Error ? err.message : String(err));
  });
}
