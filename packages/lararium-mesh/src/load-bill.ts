/**
 * load-bill — the herm's write door for the vessel's own landings.
 *
 * Meme: lar:///ha.ka.ba/shrine/sprite/agathodaemon
 */

/** The daemon island's verb door as the vessel asks it: a verb word and its args, answered by the daemon's own verb table. */
export type DaemonAsk = (verb: string, args: Record<string, unknown>) => Promise<unknown>;

/**
 * THE HERM'S WRITE DOOR for the vessel's own landings (the lei board, the restand proposal, the offerings): the daemon island's
 * `tiddler-put`, naming the herm wiki by its recipe slug, the road `lares put title=lar://herm/…` takes. EVERY wiki island, the herm
 * alike, serves the same table (the residency action reactors and `system-alert`, wiki-behavior.ts); the record verbs
 * (`tiddler-put` and its kin) ride the daemon island for every wiki, routed by `recipe`. A record landing placed onto a wiki
 * island's verb road answers `no handler for "tiddler-put"` there as on any wiki. The caller names the slug, so this module
 * imports no recipe table (wiki-recipe's graph reaches the engine).
 *
 * The put door reads its args as a call, never as a record: `title` and `text` stand bare, and every other field rides in
 * `fields`, so a record's own `bag` never reads as the layer the put writes into.
 */
export function hermPut(ask: DaemonAsk, recipe: string): (v: { readonly verb: "tiddler-put"; readonly args: Record<string, string> }) => Promise<unknown> {
  return (v) => {
    const { title, text, ...fields } = v.args;
    return ask(v.verb, { title, ...(text !== undefined ? { text } : {}), fields, recipe });
  };
}
