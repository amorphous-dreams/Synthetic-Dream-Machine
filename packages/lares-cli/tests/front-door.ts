/**
 * The put a breath command's plan reaches, for a suite that fakes the vessel. THE FRONT DOOR READS WHOSE WIKI AN ADDRESS NAMES, the side
 * door never does: a `call` of the put carrier reads here as the put it runs, in the wiki its address names, and takes the card's own words
 * alone. A bare `tiddler-put` whose title opens on a face's name throws, since the vessel would keep the whole address as a title.
 */
export const heard = (verb: string, args: Record<string, unknown>): { verb: string; args: Record<string, unknown> } => {
  if (verb === "call" && args["verb"] === "lar:///engine.record.puts") {
    const { "tag-add": tagsAdd, title: spoken, ...said } = args["params"] as Record<string, unknown>;
    for (const name of ["tagsAdd", "recipe"]) if (name in said) throw new Error(`param-unknown: engine.record.puts takes no param "${name}"`);
    const at = /^lar:\/\/([^/]+)\/(.*)$/s.exec(String(spoken));
    return { verb: "tiddler-put", args: { recipe: at?.[1] ?? "default", title: at === null ? spoken : `lar:///${at[2]!}`, ...said, ...(tagsAdd === undefined ? {} : { tagsAdd }) } };
  }
  if (verb === "tiddler-put" && /^[a-z0-9-]+:lar:/.test(String(args["title"]))) throw new Error(`a bare tiddler-put takes ${String(args["title"])} for a title on the worn face`);
  return { verb, args };
};
